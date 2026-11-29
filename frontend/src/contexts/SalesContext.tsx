/**
 * Sales Context
 * Manages all sales documents (invoices, estimates, delivery notes, credit notes, divers)
 * Unified interface for the Sales page
 */

import React, { createContext, useContext, ReactNode, useMemo } from 'react';
import i18n from '@/i18n/config';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { invoicesService, InvoiceWithItems } from '@/services/invoices.service';
import { estimatesService, EstimateWithItems } from '@/services/estimates.service';
import { deliveryNotesService, DeliveryNoteWithItems } from '@/services/delivery-notes.service';
import { prelevementsService, PrelevementWithItems } from '@/services/prelevements.service';
import { creditNotesService, CreditNoteWithItems } from '@/services/credit-notes.service';
import { treasuryService } from '@/services/treasury.service';
import { productsService } from '@/services/products.service';
import {
  mapInvoiceStatus,
  mapInvoiceStatusToUI,
  mapEstimateStatus,
  mapEstimateStatusToUI,
  mapDeliveryNoteStatus,
  mapDeliveryNoteStatusToUI,
  mapCreditNoteStatus,
  mapCreditNoteStatusToUI
} from '@/lib/status-mapper';
import { useToast } from '@/hooks/use-toast';
import { UIContact } from './ContactsContext';
import { useProducts } from './ProductsContext';
import { generateDocumentNumber } from '@/lib/document-number-generator';

// UI-friendly Sales Document interface (matches Sales page)
export interface SalesItem {
  id: string;
  productId?: string;
  description: string;
  quantity: number;
  unit?: string;     // Unit of measure (e.g. Piece, kg, litre) — optional
  unitPrice: number;
  total: number;
}

export interface SalesDocument {
  id: string; // document_id
  documentId: string; // document_id (alias)
  client: string; // client name or ID
  clientData?: UIContact;
  date: string;
  items: SalesItem[];
  total: number;        // TTC (tax-inclusive total)
  subtotal?: number;    // HT (tax-exclusive subtotal) — populated for invoices
  status: string;
  type: 'delivery_note' | 'divers' | 'invoice' | 'estimate' | 'credit_note' | 'statement' | 'prelevement';
  /** When the document was created / last edited (used for the 60-day archive) */
  createdAt?: string;
  updatedAt?: string;
  paymentMethod?: 'cash' | 'check' | 'bank_transfer';
  checkNumber?: string;
  bankAccountId?: string; // For invoices with check/bank_transfer payment
  bankAccountData?: {
    id: string;
    name: string;
    bank: string;
    accountNumber: string;
  };
  dueDate?: string;
  note?: string;
  amount_paid?: number; // For invoices
  taxEnabled?: boolean; // For divers documents
  paymentWarehouseId?: string; // For cash payments to warehouse
  warehouseId?: string; // For delivery notes and divers
  clientPoNumber?: string; // Bon de commande client (BL only)
  /** Linked BLs for invoices created from Bons de Livraison */
  linked_bls?: { id: string; document_id: string; date: string; items?: { id: string; description: string; quantity: number; unit?: string; unit_price: number; total: number }[] }[];
  // Additional fields for internal use
  _internalId?: string; // database ID
  /** Billing status for delivery notes: 'not_invoiced' | 'invoiced' (from migration 016) */
  billing_status?: 'not_invoiced' | 'invoiced';
  /** UUID of the linked invoice, if this BL has been invoiced */
  invoice_id?: string | null;
  /** Global discount applied to the document */
  discountType?: 'percentage' | 'fixed';
  discountValue?: number;
  /** For credit notes: reference to the original invoice ID */
  originalInvoice?: string;
}

interface SalesContextType {
  // Documents by type
  invoices: SalesDocument[];
  estimates: SalesDocument[];
  deliveryNotes: SalesDocument[];
  allDeliveryNotes: SalesDocument[];
  divers: SalesDocument[];
  creditNotes: SalesDocument[];

  // Loading state
  isLoading: boolean;

  // CRUD operations
  createInvoice: (data: Omit<SalesDocument, 'id' | 'type'>) => Promise<any>;
  updateInvoice: (id: string, data: Partial<SalesDocument>) => Promise<void>;
  deleteInvoice: (id: string) => Promise<void>;

  createEstimate: (data: Omit<SalesDocument, 'id' | 'type'>) => Promise<any>;
  updateEstimate: (id: string, data: Partial<SalesDocument>) => Promise<void>;
  deleteEstimate: (id: string) => Promise<void>;

  createDeliveryNote: (data: Omit<SalesDocument, 'id' | 'type'>) => Promise<any>;
  updateDeliveryNote: (id: string, data: Partial<SalesDocument>) => Promise<void>;
  deleteDeliveryNote: (id: string) => Promise<void>;

  createDivers: (data: Omit<SalesDocument, 'id' | 'type'>) => Promise<any>;
  updateDivers: (id: string, data: Partial<SalesDocument>) => Promise<void>;
  deleteDivers: (id: string) => Promise<void>;

  createCreditNote: (data: Omit<SalesDocument, 'id' | 'type'>) => Promise<any>;
  updateCreditNote: (id: string, data: Partial<SalesDocument>) => Promise<void>;
  deleteCreditNote: (id: string) => Promise<void>;

  prelevements: SalesDocument[];
  createPrelevement: (data: Omit<SalesDocument, 'id' | 'type'>) => Promise<any>;
  updatePrelevement: (id: string, data: Partial<SalesDocument>) => Promise<void>;
  deletePrelevement: (id: string) => Promise<void>;

  // Refresh data
  refreshAll: () => Promise<void>;

  // Grouped BL → Invoice creation
  createInvoiceFromBLs: (payload: {
    bl_ids: string[];
    date: string;
    due_date?: string;
    payment_method?: 'cash' | 'check' | 'bank_transfer';
    check_number?: string;
    bank_account_id?: string;
    note?: string;
  }) => Promise<any>;
}

const SalesContext = createContext<SalesContextType | undefined>(undefined);

// Helper to convert invoice to SalesDocument
const invoiceToSalesDocument = (invoice: InvoiceWithItems): SalesDocument => {
  const clientData: UIContact | undefined = invoice.client ? {
    id: invoice.client.id,
    name: invoice.client.name,
    company: invoice.client.company || '',
    email: invoice.client.email || '',
    phone: invoice.client.phone || '',
    city: (invoice.client as any).city || '',
    address: (invoice.client as any).address || undefined,
    ice: invoice.client.ice || '',
    ifNumber: invoice.client.if_number || '',
    rc: invoice.client.rc || '',
    status: 'active',
    totalTransactions: 0
  } : undefined;

  return {
    id: invoice.document_id,
    documentId: invoice.document_id,
    client: invoice.client?.name || invoice.client?.company || '',
    clientData,
    date: invoice.date,
    items: invoice.items.map(item => ({
      id: item.id,
      productId: item.product_id || undefined,
      description: item.description,
      quantity: item.quantity,
      unit: (item as any).unit || undefined,
      unitPrice: item.unit_price,
      total: item.total,
    })),
    total: invoice.total,
    subtotal: (invoice as any).subtotal,
    amount_paid: invoice.amount_paid,
    status: mapInvoiceStatusToUI(invoice.status),
    type: 'invoice',
    createdAt: (invoice as { created_at?: string }).created_at,
    updatedAt: (invoice as { updated_at?: string }).updated_at,
    paymentMethod: invoice.payment_method || undefined,
    checkNumber: (invoice as any).check_number || (invoice as any).checkNumber || undefined,
    bankAccountId: (invoice as any).bank_account_id || undefined,
    bankAccountData: (invoice as any).bank_account ? {
      id: (invoice as any).bank_account.id,
      name: (invoice as any).bank_account.name,
      bank: (invoice as any).bank_account.bank,
      accountNumber: (invoice as any).bank_account.account_number,
    } : undefined,
    dueDate: invoice.due_date || undefined,
    note: invoice.note || undefined,
    linked_bls: (invoice as any).linked_bls || undefined,
    _internalId: invoice.id,
    discountType: (invoice as any).discount_type as 'percentage' | 'fixed' | undefined,
    discountValue: (invoice as any).discount_value ? Number((invoice as any).discount_value) : undefined,
  };
};

// Helper to convert estimate to SalesDocument
const estimateToSalesDocument = (estimate: EstimateWithItems): SalesDocument => {
  const clientData: UIContact | undefined = estimate.client ? {
    id: estimate.client.id,
    name: estimate.client.name,
    company: estimate.client.company || '',
    email: estimate.client.email || '',
    phone: estimate.client.phone || '',
    city: '',
    ice: estimate.client.ice || '',
    ifNumber: estimate.client.if_number || '',
    rc: estimate.client.rc || '',
    status: 'active',
    totalTransactions: 0
  } : undefined;

  return {
    id: estimate.document_id,
    documentId: estimate.document_id,
    client: estimate.client?.name || estimate.client?.company || '',
    clientData,
    date: estimate.date,
    items: estimate.items.map(item => ({
      id: item.id,
      productId: item.product_id || undefined,
      description: item.description,
      quantity: item.quantity,
      unit: (item as any).unit || undefined,
      unitPrice: item.unit_price,
      total: item.total,
    })),
    total: estimate.total,
    status: mapEstimateStatusToUI(estimate.status),
    type: 'estimate',
    createdAt: (estimate as { created_at?: string }).created_at,
    updatedAt: (estimate as { updated_at?: string }).updated_at,
    note: estimate.note || undefined,
    _internalId: estimate.id,
    discountType: (estimate as any).discount_type as 'percentage' | 'fixed' | undefined,
    discountValue: (estimate as any).discount_value ? Number((estimate as any).discount_value) : undefined,
  };
};

// Helper to convert delivery note to SalesDocument
const deliveryNoteToSalesDocument = (deliveryNote: DeliveryNoteWithItems): SalesDocument => {
  const contact = deliveryNote.client || deliveryNote.supplier;
  const clientData: UIContact | undefined = contact ? {
    id: contact.id,
    name: contact.name,
    company: contact.company || '',
    email: contact.email || '',
    phone: contact.phone || '',
    city: '',
    ice: contact.ice || '',
    ifNumber: contact.if_number || '',
    rc: contact.rc || '',
    status: 'active',
    totalTransactions: 0
  } : undefined;

  return {
    id: deliveryNote.document_id,
    documentId: deliveryNote.document_id,
    client: deliveryNote.client?.name || deliveryNote.client?.company || deliveryNote.supplier?.name || deliveryNote.supplier?.company || '',
    clientData,
    date: deliveryNote.date,
    items: deliveryNote.items.map(item => ({
      id: item.id,
      productId: item.product_id || undefined,
      description: item.description,
      quantity: item.quantity,
      unit: (item as any).unit || undefined,
      unitPrice: item.unit_price,
      total: item.total,
    })),
    total: deliveryNote.subtotal, // Delivery notes use subtotal
    status: mapDeliveryNoteStatusToUI(deliveryNote.status),
    type: deliveryNote.document_type === 'divers' ? 'divers' : 'delivery_note',
    createdAt: (deliveryNote as { created_at?: string }).created_at,
    updatedAt: (deliveryNote as { updated_at?: string }).updated_at,
    note: deliveryNote.note || undefined,
    _internalId: deliveryNote.id,
    // Tax flag — DB column defaults to true; undefined/null also treated as true
    taxEnabled: (deliveryNote as any).tax_enabled !== false,
    clientPoNumber: deliveryNote.client_po_number || undefined,
    // Billing tracking fields (from migration 016)
    billing_status: deliveryNote.billing_status ?? 'not_invoiced',
    invoice_id: deliveryNote.invoice_id ?? null,
    discountType: (deliveryNote as any).discount_type as 'percentage' | 'fixed' | undefined,
    discountValue: (deliveryNote as any).discount_value ? Number((deliveryNote as any).discount_value) : undefined,
  };
};

// Helper to convert credit note to SalesDocument
const creditNoteToSalesDocument = (creditNote: CreditNoteWithItems): SalesDocument => {
  const clientData: UIContact | undefined = creditNote.client ? {
    id: creditNote.client.id,
    name: creditNote.client.name,
    company: creditNote.client.company || '',
    email: creditNote.client.email || '',
    phone: creditNote.client.phone || '',
    city: '',
    ice: creditNote.client.ice || '',
    ifNumber: creditNote.client.if_number || '',
    rc: creditNote.client.rc || '',
    status: 'active',
    totalTransactions: 0
  } : undefined;

  return {
    id: creditNote.document_id,
    documentId: creditNote.document_id,
    client: creditNote.client?.name || creditNote.client?.company || '',
    clientData,
    date: creditNote.date,
    items: creditNote.items.map(item => ({
      id: item.id,
      productId: item.product_id || undefined,
      description: item.description,
      quantity: item.quantity,
      unit: (item as any).unit || undefined,
      unitPrice: item.unit_price,
      total: item.total,
    })),
    total: creditNote.total,
    status: mapCreditNoteStatusToUI(creditNote.status),
    type: 'credit_note',
    createdAt: (creditNote as { created_at?: string }).created_at,
    updatedAt: (creditNote as { updated_at?: string }).updated_at,
    note: creditNote.note || undefined,
    _internalId: creditNote.id,
    originalInvoice: (creditNote as any).invoice_document_id || undefined,
  };
};

// Helper to convert prelevement to SalesDocument
const prelevementToSalesDocument = (prelevement: PrelevementWithItems): SalesDocument => {
  const clientData: UIContact | undefined = prelevement.client ? {
    id: prelevement.client.id,
    name: prelevement.client.name,
    company: prelevement.client.company || '',
    email: prelevement.client.email || '',
    phone: prelevement.client.phone || '',
    city: '',
    ice: prelevement.client.ice || '',
    ifNumber: prelevement.client.if_number || '',
    rc: prelevement.client.rc || '',
    status: 'active',
    totalTransactions: 0
  } : undefined;

  return {
    id: prelevement.document_id,
    documentId: prelevement.document_id,
    client: prelevement.client?.name || prelevement.client?.company || '',
    clientData,
    date: prelevement.date,
    items: prelevement.items.map(item => ({
      id: item.id,
      productId: item.product_id || undefined,
      description: item.description,
      quantity: item.quantity,
      unit: (item as any).unit || undefined,
      unitPrice: item.unit_price,
      total: item.total,
    })),
    total: prelevement.subtotal,
    status: prelevement.status, // Use status directly or map if needed
    type: 'prelevement',
    createdAt: (prelevement as { created_at?: string }).created_at,
    updatedAt: (prelevement as { updated_at?: string }).updated_at,
    note: prelevement.note || undefined,
    _internalId: prelevement.id,
  };
};

export const SalesProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { validateStockItems } = useProducts();

  // Fetch invoices
  const { data: invoicesData = [], isLoading: isLoadingInvoices } = useQuery({
    queryKey: ['sales', 'invoices'],
    queryFn: () => invoicesService.getAll(),
    staleTime: 0,
  });

  // Fetch estimates
  const { data: estimatesData = [], isLoading: isLoadingEstimates } = useQuery({
    queryKey: ['sales', 'estimates'],
    queryFn: () => estimatesService.getAll(),
    staleTime: 0,
  });

  // Fetch delivery notes (includes both delivery_note and divers)
  const { data: deliveryNotesData = [], isLoading: isLoadingDeliveryNotes } = useQuery({
    queryKey: ['sales', 'deliveryNotes'],
    queryFn: () => deliveryNotesService.getAll(),
    staleTime: 0,
  });

  // Fetch credit notes
  const { data: creditNotesData = [], isLoading: isLoadingCreditNotes } = useQuery({
    queryKey: ['sales', 'creditNotes'],
    queryFn: () => creditNotesService.getAll(),
    staleTime: 0,
  });

  // Fetch prelevements
  const { data: prelevementsData = [], isLoading: isLoadingPrelevements } = useQuery({
    queryKey: ['sales', 'prelevements'],
    queryFn: () => prelevementsService.getAll(),
    staleTime: 0,
  });

  const isLoading = isLoadingInvoices || isLoadingEstimates || isLoadingDeliveryNotes || isLoadingCreditNotes || isLoadingPrelevements;

  // Convert to SalesDocument format
  const invoices: SalesDocument[] = useMemo(
    () => invoicesData.map(invoiceToSalesDocument),
    [invoicesData]
  );

  const estimates: SalesDocument[] = useMemo(
    () => estimatesData.map(estimateToSalesDocument),
    [estimatesData]
  );

  const allDeliveryNotes: SalesDocument[] = useMemo(
    () => deliveryNotesData
      .filter(dn => !dn.supplier_id) // Exclude purchase delivery notes
      .map(deliveryNoteToSalesDocument),
    [deliveryNotesData]
  );

  const deliveryNotes: SalesDocument[] = useMemo(
    () => allDeliveryNotes.filter(doc => doc.type === 'delivery_note'),
    [allDeliveryNotes]
  );

  const divers: SalesDocument[] = useMemo(
    () => allDeliveryNotes.filter(doc => doc.type === 'divers'),
    [allDeliveryNotes]
  );

  const creditNotes: SalesDocument[] = useMemo(
    () => creditNotesData.map(creditNoteToSalesDocument),
    [creditNotesData]
  );

  const prelevements: SalesDocument[] = useMemo(
    () => prelevementsData.map(prelevementToSalesDocument),
    [prelevementsData]
  );

  // Helper to validate stock before document creation
  const checkStockAvailability = async (items: SalesItem[]) => {
    const { isValid, warnings } = validateStockItems(
      items.map(item => ({ productId: item.productId, quantity: item.quantity }))
    );

    if (!isValid) {
      throw new Error(
        `Insufficient stock for the following items: ${warnings.join(', ')}. Creation blocked to prevent stock falling below minimum levels.`
      );
    }
  };

  // Mutations for invoices
  const createInvoiceMutation = useMutation({
    mutationFn: async (data: Omit<SalesDocument, 'id' | 'type'>) => {
      // Validate stock levels first
      await checkStockAvailability(data.items);

      // Validate and get client UUID
      const clientId = data.clientData?.id || (typeof data.client === 'string' ? data.client : null);

      if (!clientId) {
        throw new Error('Client is required');
      }

      // Validate UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(clientId)) {
        throw new Error(`Invalid client ID format. Expected UUID, got: ${clientId}. Please select a valid client from the database.`);
      }

      return invoicesService.create({
        document_id: data.documentId,
        client_id: clientId,
        date: data.date,
        due_date: data.dueDate,
        payment_method: data.paymentMethod,
        check_number: data.paymentMethod === 'check' ? data.checkNumber : undefined,
        bank_account_id: data.bankAccountId,
        note: data.note,
        payment_warehouse_id: data.paymentWarehouseId,
        discount_type: data.discountType,
        discount_value: data.discountValue,
        items: data.items.map(item => ({
          product_id: item.productId && uuidRegex.test(item.productId) ? item.productId : null,
          description: item.description,
          quantity: item.quantity,
          unit: item.unit || undefined,
          unit_price: item.unitPrice,
        })),
      });
    },
    onSuccess: async (invoice: InvoiceWithItems, variables: Omit<SalesDocument, 'id' | 'type'>) => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.invoiceCreatedSuccessfully'), variant: 'success' });
    },
    onError: (error: Error) => {
      // Check if it's a duplicate key error
      if (error.message.includes('duplicate key') || error.message.includes('document_id_key')) {
        toast({
          title: i18n.t('texts.errorCreatingInvoice'),
          description: i18n.t('texts.aDocumentWithThisNumberAlreadyExists'),
          variant: 'destructive'
        });
        queryClient.invalidateQueries({ queryKey: ['sales', 'invoices'] });
      } else {
        toast({ title: i18n.t('texts.errorCreatingInvoice'), description: error.message, variant: 'destructive' });
      }
    },
  });

  const updateInvoiceMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<SalesDocument> }) => {
      const invoice = invoices.find(inv => inv.id === id || inv._internalId === id);
      if (!invoice?._internalId) {
        throw new Error('Invoice not found');
      }
      const paymentMethod = data.paymentMethod ?? invoice.paymentMethod;
      const checkNumber =
        paymentMethod && paymentMethod !== 'check'
          ? null
          : data.checkNumber !== undefined
            ? data.checkNumber
            : invoice.checkNumber;

      // Allow renaming the document number; only send it when it actually changed
      // (backend validates uniqueness — FK links use the UUID so this is safe).
      const newDocumentId = data.documentId && data.documentId !== invoice.documentId
        ? data.documentId
        : undefined;

      const updatedInvoice = await invoicesService.update(invoice._internalId, {
        document_id: newDocumentId,
        date: data.date,
        status: data.status ? mapInvoiceStatus(data.status) : undefined,
        payment_method: paymentMethod,
        check_number: checkNumber,
        amount_paid: data.amount_paid,
        note: data.note,
        items: data.items?.map(item => ({
          product_id: item.productId,
          description: item.description,
          quantity: item.quantity,
          unit: item.unit || undefined,
          unit_price: item.unitPrice,
        })),
      });

      // Sync with treasury payment
      try {
        const existingPayment = await treasuryService.getPaymentByInvoiceNumber(invoice.documentId || invoice.id, 'sales');
        if (existingPayment) {
          // Update treasury payment with new invoice data
          const clientName = data.clientData?.company || data.clientData?.name || invoice.client || 'Unknown Client';
          const paymentMethod = data.paymentMethod || invoice.paymentMethod || existingPayment.paymentMethod || 'cash';
          const checkNumberForTreasury =
            paymentMethod !== 'check'
              ? null
              : data.checkNumber !== undefined
                ? data.checkNumber
                : existingPayment.checkNumber;

          // Map invoice status to treasury payment status
          // Invoice status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled'
          // Treasury payment status: 'in-hand' | 'pending_bank' | 'cleared'
          let paymentStatus: 'in-hand' | 'pending_bank' | 'cleared' = existingPayment.status;

          // Use the updated invoice status from the database response
          const invoiceStatus = updatedInvoice.status;
          if (invoiceStatus === 'paid') {
            // When invoice is marked as paid, mark payment as cleared
            paymentStatus = 'cleared';
          } else if (invoiceStatus === 'sent' || invoiceStatus === 'overdue') {
            // When invoice is sent/overdue, update payment status based on payment method
            if (paymentMethod === 'bank_transfer' && existingPayment.status === 'in-hand') {
              paymentStatus = 'pending_bank';
            }
            // Otherwise keep current status
          } else if (invoiceStatus === 'cancelled') {
            // If cancelled, reset to in-hand
            paymentStatus = 'in-hand';
          } else if (invoiceStatus === 'draft') {
            // If back to draft, keep as in-hand
            paymentStatus = 'in-hand';
          }

          await treasuryService.updatePayment(existingPayment.id, {
            entity: clientName,
            amount: updatedInvoice.total,
            payment_method: paymentMethod,
            check_number: checkNumberForTreasury,
            payment_date: updatedInvoice.date,
            status: paymentStatus,
            // Keep the treasury reference in sync if the invoice number was changed
            invoice_number: updatedInvoice.document_id,
            notes: `Auto-updated from invoice ${updatedInvoice.document_id} (Status: ${updatedInvoice.status})`,
          });

          queryClient.invalidateQueries({ queryKey: ['treasury', 'payments'] });
        }
      } catch (treasuryError) {
        // Log error but don't fail the invoice update
        console.error('Error updating treasury payment:', treasuryError);
      }

      return updatedInvoice;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.invoiceUpdatedSuccessfully'), variant: 'success' });
    },
    onError: (error: Error) => {
      toast({ title: i18n.t('texts.errorUpdatingInvoice'), description: error.message, variant: 'destructive' });
    },
  });

  const deleteInvoiceMutation = useMutation({
    mutationFn: async (id: string) => {
      const invoice = invoices.find(inv => inv.id === id || inv._internalId === id);
      if (!invoice?._internalId) {
        throw new Error('Invoice not found');
      }

      const invoiceNumber = invoice.documentId || invoice.id;

      // Delete treasury payment first
      try {
        await treasuryService.deletePaymentByInvoiceNumber(invoiceNumber, 'sales');
        queryClient.invalidateQueries({ queryKey: ['treasury', 'payments'] });
      } catch (treasuryError) {
        // Log error but continue with invoice deletion
        console.error('Error deleting treasury payment:', treasuryError);
      }

      return invoicesService.delete(invoice._internalId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices'] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'deliveryNotes'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.invoiceDeletedSuccessfully'), variant: 'success' });
    },
    onError: (error: Error) => {
      toast({ title: i18n.t('texts.errorDeletingInvoice'), description: error.message, variant: 'destructive' });
    },
  });

  // Mutations for estimates
  const createEstimateMutation = useMutation({
    mutationFn: async (data: Omit<SalesDocument, 'id' | 'type'>) => {
      // Validate stock levels first
      await checkStockAvailability(data.items);

      // Validate and get client UUID
      const clientId = data.clientData?.id || (typeof data.client === 'string' ? data.client : null);

      if (!clientId) {
        throw new Error('Client is required');
      }

      // Validate UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(clientId)) {
        throw new Error(`Invalid client ID format. Expected UUID, got: ${clientId}. Please select a valid client from the database.`);
      }

      return estimatesService.create({
        document_id: data.documentId,
        client_id: clientId,
        date: data.date,
        note: data.note,
        discount_type: data.discountType,
        discount_value: data.discountValue,
        items: data.items.map(item => ({
          product_id: item.productId && uuidRegex.test(item.productId) ? item.productId : null,
          description: item.description,
          quantity: item.quantity,
          unit: item.unit || undefined,
          unit_price: item.unitPrice,
        })),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'estimates'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.estimateCreatedSuccessfully'), variant: 'success' });
    },
    onError: (error: Error) => {
      if (error.message.includes('duplicate key') || error.message.includes('document_id_key')) {
        toast({
          title: i18n.t('texts.errorCreatingEstimate'),
          description: i18n.t('texts.aDocumentWithThisNumberAlreadyExists'),
          variant: 'destructive'
        });
        queryClient.invalidateQueries({ queryKey: ['sales', 'estimates'] });
      } else {
        toast({ title: i18n.t('texts.errorCreatingEstimate'), description: error.message, variant: 'destructive' });
      }
    },
  });

  const updateEstimateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<SalesDocument> }) => {
      const estimate = estimates.find(est => est.id === id || est._internalId === id);
      if (!estimate?._internalId) {
        throw new Error('Estimate not found');
      }

      return estimatesService.update(estimate._internalId, {
        date: data.date,
        status: data.status ? mapEstimateStatus(data.status) : undefined,
        note: data.note,
        discount_type: data.discountType,
        discount_value: data.discountValue,
        items: data.items?.map(item => ({
          product_id: item.productId,
          description: item.description,
          quantity: item.quantity,
          unit: item.unit || undefined,
          unit_price: item.unitPrice,
        })),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'estimates'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.estimateUpdatedSuccessfully'), variant: 'success' });
    },
    onError: (error: Error) => {
      toast({ title: i18n.t('texts.errorUpdatingEstimate'), description: error.message, variant: 'destructive' });
    },
  });

  const deleteEstimateMutation = useMutation({
    mutationFn: async (id: string) => {
      const estimate = estimates.find(est => est.id === id || est._internalId === id);
      if (!estimate?._internalId) {
        throw new Error('Estimate not found');
      }
      return estimatesService.delete(estimate._internalId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'estimates'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.estimateDeletedSuccessfully'), variant: 'success' });
    },
    onError: (error: Error) => {
      toast({ title: i18n.t('texts.errorDeletingEstimate'), description: error.message, variant: 'destructive' });
    },
  });

  // Mutations for delivery notes
  const createDeliveryNoteMutation = useMutation({
    mutationFn: async (data: Omit<SalesDocument, 'id' | 'type'>) => {
      // Validate stock levels first
      await checkStockAvailability(data.items);

      // Validate and get client UUID
      const clientId = data.clientData?.id || (typeof data.client === 'string' ? data.client : null);

      if (!clientId) {
        throw new Error('Client is required');
      }

      // Validate UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(clientId)) {
        throw new Error(`Invalid client ID format. Expected UUID, got: ${clientId}. Please select a valid client from the database.`);
      }

      return deliveryNotesService.create({
        document_id: data.documentId,
        client_id: clientId,
        date: data.date,
        document_type: 'delivery_note',
        note: data.note,
        client_po_number: data.clientPoNumber,
        warehouse_id: data.warehouseId,
        discount_type: data.discountType,
        discount_value: data.discountValue,
        tax_enabled: data.taxEnabled,
        items: data.items.map(item => ({
          product_id: item.productId && uuidRegex.test(item.productId) ? item.productId : null,
          description: item.description,
          quantity: item.quantity,
          unit: (item as any).unit || null,
          unit_price: item.unitPrice,
        })),
      });
    },
    onSuccess: (result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices'] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'deliveryNotes'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['stockItems'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.deliveryNoteCreatedSuccessfully'), variant: 'success' });
    },
    onError: (error: Error) => {
      if (error.message.includes('duplicate key') || error.message.includes('document_id_key')) {
        toast({
          title: i18n.t('texts.errorCreatingDeliveryNote'),
          description: i18n.t('texts.aDocumentWithThisNumberAlreadyExists'),
          variant: 'destructive'
        });
        queryClient.invalidateQueries({ queryKey: ['sales', 'deliveryNotes'] });
      } else {
        toast({ title: i18n.t('texts.errorCreatingDeliveryNote'), description: error.message, variant: 'destructive' });
      }
    },
  });

  const updateDeliveryNoteMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<SalesDocument> }) => {
      const deliveryNote = deliveryNotes.find(dn => dn.id === id || dn._internalId === id);
      if (!deliveryNote?._internalId) {
        throw new Error('Delivery note not found');
      }

      return deliveryNotesService.update(deliveryNote._internalId, {
        date: data.date,
        status: data.status ? mapDeliveryNoteStatus(data.status) : undefined,
        note: data.note,
        tax_enabled: data.taxEnabled,
        items: data.items?.map(item => ({
          product_id: item.productId,
          description: item.description,
          quantity: item.quantity,
          unit: item.unit || undefined,
          unit_price: item.unitPrice,
        })),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'deliveryNotes'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['stockItems'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.deliveryNoteUpdatedSuccessfully'), variant: 'success' });
    },
    onError: (error: Error) => {
      toast({ title: i18n.t('texts.errorUpdatingDeliveryNote'), description: error.message, variant: 'destructive' });
    },
  });

  const deleteDeliveryNoteMutation = useMutation({
    mutationFn: async (id: string) => {
      const deliveryNote = deliveryNotes.find(dn => dn.id === id || dn._internalId === id);
      if (!deliveryNote?._internalId) {
        throw new Error('Delivery note not found');
      }
      return deliveryNotesService.delete(deliveryNote._internalId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'deliveryNotes'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['stockItems'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.deliveryNoteDeletedSuccessfully'), variant: 'success' });
    },
    onError: (error: Error) => {
      toast({ title: i18n.t('texts.errorDeletingDeliveryNote'), description: error.message, variant: 'destructive' });
    },
  });

  // Mutations for divers (same as delivery notes but with document_type='divers')
  const createDiversMutation = useMutation({
    mutationFn: async (data: Omit<SalesDocument, 'id' | 'type'>) => {
      // Validate stock levels first
      await checkStockAvailability(data.items);

      // Validate and get client UUID
      const clientId = data.clientData?.id || (typeof data.client === 'string' ? data.client : null);

      if (!clientId) {
        throw new Error('Client is required');
      }

      // Validate UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(clientId)) {
        throw new Error(`Invalid client ID format. Expected UUID, got: ${clientId}. Please select a valid client from the database.`);
      }

      return deliveryNotesService.create({
        document_id: data.documentId,
        client_id: clientId,
        date: data.date,
        document_type: 'divers',
        note: data.note,
        client_po_number: data.clientPoNumber,
        warehouse_id: data.warehouseId,
        tax_enabled: data.taxEnabled,
        items: data.items.map(item => ({
          product_id: item.productId && uuidRegex.test(item.productId) ? item.productId : null,
          description: item.description,
          quantity: item.quantity,
          unit: (item as any).unit || null,
          unit_price: item.unitPrice,
        })),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'deliveryNotes'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['stockItems'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.diversDocumentCreatedSuccessfully'), variant: 'success' });
    },
    onError: (error: Error) => {
      if (error.message.includes('duplicate key') || error.message.includes('document_id_key')) {
        toast({
          title: i18n.t('texts.errorCreatingDiversDocument'),
          description: i18n.t('texts.aDocumentWithThisNumberAlreadyExists'),
          variant: 'destructive'
        });
        queryClient.invalidateQueries({ queryKey: ['sales', 'deliveryNotes'] });
      } else {
        toast({ title: i18n.t('texts.errorCreatingDiversDocument'), description: error.message, variant: 'destructive' });
      }
    },
  });

  const updateDiversMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<SalesDocument> }) => {
      const diversDoc = divers.find(div => div.id === id || div._internalId === id);
      if (!diversDoc?._internalId) {
        throw new Error('Divers document not found');
      }

      return deliveryNotesService.update(diversDoc._internalId, {
        date: data.date,
        status: data.status ? mapDeliveryNoteStatus(data.status) : undefined,
        note: data.note,
        tax_enabled: data.taxEnabled,
        items: data.items?.map(item => ({
          product_id: item.productId,
          description: item.description,
          quantity: item.quantity,
          unit_price: item.unitPrice,
        })),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'deliveryNotes'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['stockItems'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.diversDocumentUpdatedSuccessfully') });
    },
    onError: (error: Error) => {
      toast({ title: i18n.t('texts.errorUpdatingDiversDocument'), description: error.message, variant: 'destructive' });
    },
  });

  const deleteDiversMutation = useMutation({
    mutationFn: async (id: string) => {
      const diversDoc = divers.find(div => div.id === id || div._internalId === id);
      if (!diversDoc?._internalId) {
        throw new Error('Divers document not found');
      }
      return deliveryNotesService.delete(diversDoc._internalId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'deliveryNotes'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['stockItems'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.diversDocumentDeletedSuccessfully') });
    },
    onError: (error: Error) => {
      toast({ title: i18n.t('texts.errorDeletingDiversDocument'), description: error.message, variant: 'destructive' });
    },
  });

  // Mutations for credit notes
  const createCreditNoteMutation = useMutation({
    mutationFn: async (data: Omit<SalesDocument, 'id' | 'type'>) => {
      // Validate and get client UUID
      const clientId = data.clientData?.id || (typeof data.client === 'string' ? data.client : null);

      if (!clientId) {
        throw new Error('Client is required');
      }

      // Validate UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(clientId)) {
        throw new Error(`Invalid client ID format. Expected UUID, got: ${clientId}. Please select a valid client from the database.`);
      }

      // Resolve original invoice document_id → internal UUID for FK
      let invoiceUUID: string | undefined;
      const originalInvoiceRef = (data as any).originalInvoice as string | undefined;
      if (originalInvoiceRef) {
        const matchedInv = invoicesData.find((inv: any) => inv.document_id === originalInvoiceRef);
        invoiceUUID = matchedInv?.id;
      }

      return creditNotesService.create({
        document_id: data.documentId,
        client_id: clientId,
        invoice_id: invoiceUUID || undefined,
        date: data.date,
        note: data.note,
        items: data.items.map(item => ({
          product_id: item.productId && uuidRegex.test(item.productId) ? item.productId : null,
          description: item.description,
          quantity: item.quantity,
          unit_price: item.unitPrice,
        })),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'creditNotes'] });
      queryClient.invalidateQueries({ queryKey: ['credit_notes'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.creditNoteCreatedSuccessfully') });
    },
    onError: (error: Error) => {
      if (error.message.includes('duplicate key') || error.message.includes('document_id_key')) {
        toast({
          title: i18n.t('texts.errorCreatingCreditNote'),
          description: i18n.t('texts.aDocumentWithThisNumberAlreadyExists'),
          variant: 'destructive'
        });
        queryClient.invalidateQueries({ queryKey: ['sales', 'creditNotes'] });
      } else {
        toast({ title: i18n.t('texts.errorCreatingCreditNote'), description: error.message, variant: 'destructive' });
      }
    },
  });

  const updateCreditNoteMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<SalesDocument> }) => {
      const creditNote = creditNotes.find(cn => cn.id === id || cn._internalId === id);
      if (!creditNote?._internalId) {
        throw new Error('Credit note not found');
      }

      return creditNotesService.update(creditNote._internalId, {
        date: data.date,
        status: data.status ? mapCreditNoteStatus(data.status) : undefined,
        note: data.note,
        items: data.items?.map(item => ({
          product_id: item.productId,
          description: item.description,
          quantity: item.quantity,
          unit_price: item.unitPrice,
        })),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'creditNotes'] });
      queryClient.invalidateQueries({ queryKey: ['credit_notes'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.creditNoteUpdatedSuccessfully') });
    },
    onError: (error: Error) => {
      toast({ title: i18n.t('texts.errorUpdatingCreditNote'), description: error.message, variant: 'destructive' });
    },
  });

  const deleteCreditNoteMutation = useMutation({
    mutationFn: async (id: string) => {
      const creditNote = creditNotes.find(cn => cn.id === id || cn._internalId === id);
      if (!creditNote?._internalId) {
        throw new Error('Credit note not found');
      }
      return creditNotesService.delete(creditNote._internalId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'creditNotes'] });
      queryClient.invalidateQueries({ queryKey: ['credit_notes'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.creditNoteDeletedSuccessfully') });
    },
    onError: (error: Error) => {
      toast({ title: i18n.t('texts.errorDeletingCreditNote'), description: error.message, variant: 'destructive' });
    },
  });

  // Mutations for prelevements
  const createPrelevementMutation = useMutation({
    mutationFn: async (data: Omit<SalesDocument, 'id' | 'type'>) => {
      return prelevementsService.create({
        document_id: data.documentId,
        client_id: data.clientData?.id,
        date: data.date,
        note: data.note,
        items: data.items.map(item => ({
          product_id: item.productId,
          description: item.description,
          quantity: item.quantity,
          unit_price: item.unitPrice,
        })),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'prelevements'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.prelevementCreatedSuccessfully'), variant: 'success' });
    },
    onError: (error: Error) => {
      if (error.message.includes('duplicate key') || error.message.includes('document_id_key')) {
        toast({
          title: i18n.t('texts.errorCreatingPrelevement'),
          description: i18n.t('texts.aDocumentWithThisNumberAlreadyExists'),
          variant: 'destructive'
        });
        queryClient.invalidateQueries({ queryKey: ['sales', 'prelevements'] });
      } else {
        toast({ title: i18n.t('texts.errorCreatingPrelevement'), description: error.message, variant: 'destructive' });
      }
    },
  });

  const updatePrelevementMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<SalesDocument> }) => {
      const prelevement = prelevements.find(p => p.id === id || p._internalId === id);
      if (!prelevement?._internalId) {
        throw new Error('Prelevement not found');
      }

      return prelevementsService.update(prelevement._internalId, {
        date: data.date,
        status: data.status as any,
        note: data.note,
        items: data.items?.map(item => ({
          product_id: item.productId,
          description: item.description,
          quantity: item.quantity,
          unit_price: item.unitPrice,
        })),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'prelevements'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.prelevementUpdatedSuccessfully'), variant: 'success' });
    },
    onError: (error: Error) => {
      toast({ title: i18n.t('texts.errorUpdatingPrelevement'), description: error.message, variant: 'destructive' });
    },
  });

  const deletePrelevementMutation = useMutation({
    mutationFn: async (id: string) => {
      const prelevement = prelevements.find(p => p.id === id || p._internalId === id);
      if (!prelevement?._internalId) {
        throw new Error('Prelevement not found');
      }
      return prelevementsService.delete(prelevement._internalId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'prelevements'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({ title: i18n.t('texts.prelevementDeletedSuccessfully'), variant: 'success' });
    },
    onError: (error: Error) => {
      toast({ title: i18n.t('texts.errorDeletingPrelevement'), description: error.message, variant: 'destructive' });
    },
  });

  // Refresh all data
  const refreshAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices'] }),
      queryClient.invalidateQueries({ queryKey: ['sales', 'estimates'] }),
      queryClient.invalidateQueries({ queryKey: ['sales', 'deliveryNotes'] }),
      queryClient.invalidateQueries({ queryKey: ['sales', 'creditNotes'] }),
      queryClient.invalidateQueries({ queryKey: ['sales', 'prelevements'] }),
    ]);
  };

  // ── Mutation: Create invoice from selected BLs (grouped invoicing) ──────
  const createInvoiceFromBLsMutation = useMutation({
    mutationFn: async (payload: {
      bl_ids: string[];
      date: string;
      due_date?: string;
      payment_method?: 'cash' | 'check' | 'bank_transfer';
      check_number?: string;
      bank_account_id?: string;
      note?: string;
    }) => {
      return invoicesService.createFromBLs(payload);
    },
    onSuccess: (invoice) => {
      queryClient.invalidateQueries({ queryKey: ['sales', 'invoices'] });
      queryClient.invalidateQueries({ queryKey: ['sales', 'deliveryNotes'] });
      queryClient.invalidateQueries({ queryKey: ['treasury'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast({
        title: 'Facture créée avec succès',
        description: `Facture ${invoice.document_id} générée.`,
        variant: 'success',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Erreur lors de la création de la facture',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const value: SalesContextType = {
    invoices,
    estimates,
    deliveryNotes,
    allDeliveryNotes,
    divers,
    creditNotes,
    isLoading,
    createInvoice: async (data) => { return await createInvoiceMutation.mutateAsync(data); },
    updateInvoice: async (id, data) => { await updateInvoiceMutation.mutateAsync({ id, data }); },
    deleteInvoice: async (id) => { await deleteInvoiceMutation.mutateAsync(id); },
    createEstimate: async (data) => { return await createEstimateMutation.mutateAsync(data); },
    updateEstimate: async (id, data) => { await updateEstimateMutation.mutateAsync({ id, data }); },
    deleteEstimate: async (id) => { await deleteEstimateMutation.mutateAsync(id); },
    createDeliveryNote: async (data) => { return await createDeliveryNoteMutation.mutateAsync(data); },
    updateDeliveryNote: async (id, data) => { await updateDeliveryNoteMutation.mutateAsync({ id, data }); },
    deleteDeliveryNote: async (id) => { await deleteDeliveryNoteMutation.mutateAsync(id); },
    createDivers: async (data) => { return await createDiversMutation.mutateAsync(data); },
    updateDivers: async (id, data) => { await updateDiversMutation.mutateAsync({ id, data }); },
    deleteDivers: async (id) => { await deleteDiversMutation.mutateAsync(id); },
    createCreditNote: async (data) => { return await createCreditNoteMutation.mutateAsync(data); },
    updateCreditNote: async (id, data) => { await updateCreditNoteMutation.mutateAsync({ id, data }); },
    deleteCreditNote: async (id) => { await deleteCreditNoteMutation.mutateAsync(id); },
    prelevements,
    createPrelevement: async (data) => { return await createPrelevementMutation.mutateAsync(data); },
    updatePrelevement: async (id, data) => { await updatePrelevementMutation.mutateAsync({ id, data }); },
    deletePrelevement: async (id) => { await deletePrelevementMutation.mutateAsync(id); },
    refreshAll,
    createInvoiceFromBLs: async (payload) => { return await createInvoiceFromBLsMutation.mutateAsync(payload); },
  };

  return <SalesContext.Provider value={value}>{children}</SalesContext.Provider>;
};

export const useSales = () => {
  const context = useContext(SalesContext);
  if (context === undefined) {
    throw new Error('useSales must be used within a SalesProvider');
  }
  return context;
};

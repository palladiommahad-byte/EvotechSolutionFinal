import React, { useState, useEffect, useMemo } from 'react';
import { Plus, ShoppingCart, FileText, Download, Package, Receipt, FileCheck, Trash2, Edit, Check, TrendingUp, Copy, ChevronDown, FileSpreadsheet } from 'lucide-react';
import './documents.css';
import { exportStyledExcel } from '@/lib/styled-export';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { StatCard } from '@/components/ui/StatCard';
import { isPurchaseArchived } from '@/lib/sales-archive';
import { PurchaseDocType, purchaseDocTypeFromSlug, DEFAULT_PURCHASE_DOC_TYPE } from '@/lib/purchase-routes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { formatDate } from '@/lib/utils';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatMADFull, VAT_RATE, calculateInvoiceTotals } from '@/lib/moroccan-utils';
import { ProductSearch } from '@/components/ui/product-search';
import { Product } from '@/lib/products';
import { useProducts } from '@/contexts/ProductsContext';
import { CurrencyDisplay } from '@/components/ui/CurrencyDisplay';
import { useContacts } from '@/contexts/ContactsContext';
import { usePurchases, PurchaseDocument, PurchaseItem } from '@/contexts/PurchasesContext';
import { PurchasesPageProvider, type PurchasesPageContextValue } from './purchases/PurchasesPageContext';
import { useTreasury } from '@/contexts/TreasuryContext';
import { useCompany } from '@/contexts/CompanyContext';
import { useWarehouse } from '@/contexts/WarehouseContext';
import { useToast } from '@/hooks/use-toast';
// PDF (react-pdf, jsPDF, html2canvas: ~2 MB) and Excel (xlsx) code is only
// downloaded when the user actually exports or prints, not when Achats opens.
const loadPdfGenerator = () => import('@/lib/pdf-generator');
const loadPdfTemplateGenerator = () => import('@/lib/pdf-template-generator');
const loadExcelGenerator = () => import('@/lib/excel-generator');
import {
  generateDocumentCSV,
  generateBulkDocumentsCSV,
} from '@/lib/csv-generator';


// PurchaseItem and PurchaseDocument interfaces are imported from PurchasesContext

// Mock data removed - all data now comes from database via PurchasesContext

// Per-type sections live in ./purchases/ and are downloaded only when opened.
const PurchaseOrderSection = React.lazy(() => import('./purchases/PurchaseOrderSection'));
const PurchaseDeliveryNoteSection = React.lazy(() => import('./purchases/PurchaseDeliveryNoteSection'));
const PurchaseInvoiceSection = React.lazy(() => import('./purchases/PurchaseInvoiceSection'));
const PurchaseStatementSection = React.lazy(() => import('./purchases/PurchaseStatementSection'));
const SectionLoader = () => (
  <div className="flex items-center justify-center py-16">
    <div className="h-6 w-6 animate-spin rounded-full border-4 border-primary border-t-transparent" />
  </div>
);

export const Purchases = () => {
  const { t } = useTranslation();
  const { suppliers, getSupplierById } = useContacts();
  const { products = [] } = useProducts();
  const { companyInfo } = useCompany();
  const { warehouses } = useWarehouse();
  const { toast } = useToast();
  const {
    purchaseOrders,
    purchaseInvoices,
    deliveryNotes,
    allDeliveryNotes,
    isLoading: isLoadingPurchases,
    createPurchaseOrder,
    updatePurchaseOrder,
    deletePurchaseOrder,
    createPurchaseInvoice,
    updatePurchaseInvoice,
    deletePurchaseInvoice,
    createDeliveryNote,
    updateDeliveryNote,
    deleteDeliveryNote,
    createPurchaseInvoiceFromBLs,
  } = usePurchases();

  // Statements feature removed - no database table yet
  const [documentType, setDocumentType] = useState<'purchase_order' | 'delivery_note' | 'invoice' | 'statement'>('purchase_order');
  // The document type comes from the URL (/purchases/bons-commande, /purchases/factures...),
  // chosen from the "Achats" group in the sidebar.
  const { docType: docTypeSlug } = useParams();
  const activeTab: PurchaseDocType = purchaseDocTypeFromSlug(docTypeSlug) ?? DEFAULT_PURCHASE_DOC_TYPE;
  const [items, setItems] = useState<PurchaseItem[]>([
    { id: '1', description: '', quantity: 1, unitPrice: 0, total: 0 },
  ]);
  const [formDiscountType, setFormDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [formDiscountValue, setFormDiscountValue] = useState<number>(0);
  const [formSupplier, setFormSupplier] = useState('');
  const [formWarehouse, setFormWarehouse] = useState('');
  const [formDate, setFormDate] = useState(new Date().toISOString().split('T')[0]);
  const [formPaymentMethod, setFormPaymentMethod] = useState<'cash' | 'check' | 'bank_transfer'>('cash');
  const [formDueDate, setFormDueDate] = useState('');
  const [formNote, setFormNote] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedDocuments, setSelectedDocuments] = useState<Set<string>>(new Set());
  const [viewingDocument, setViewingDocument] = useState<PurchaseDocument | null>(null);
  const [editingDocument, setEditingDocument] = useState<PurchaseDocument | null>(null);
  const [isDuplicating, setIsDuplicating] = useState<boolean>(false);
  const [editFormData, setEditFormData] = useState<Partial<PurchaseDocument>>({});
  const [editItems, setEditItems] = useState<any[]>([]);
  const [deletingDocument, setDeletingDocument] = useState<PurchaseDocument | null>(null);
  const [selectedStatementDocs, setSelectedStatementDocs] = useState<Set<string>>(new Set());
  // Relevé filters
  const [stmtDateFrom, setStmtDateFrom] = useState('');
  const [stmtDateTo, setStmtDateTo] = useState('');
  const [stmtSupplierFilter, setStmtSupplierFilter] = useState('all');
  const [stmtTypeFilter, setStmtTypeFilter] = useState<'all' | 'debit' | 'credit'>('all');
  const [stmtSupplierOpen, setStmtSupplierOpen] = useState(false);
  const [stmtSupplierSearch, setStmtSupplierSearch] = useState('');

  // Créer Facture from BLs modal state
  const [showCreateInvoiceModal, setShowCreateInvoiceModal] = useState(false);
  const [invoiceModalDate, setInvoiceModalDate] = useState(new Date().toISOString().split('T')[0]);
  const [invoiceModalDueDate, setInvoiceModalDueDate] = useState('');
  const [invoiceModalPaymentMethod, setInvoiceModalPaymentMethod] = useState<'cash' | 'check' | 'bank_transfer'>('cash');
  const [invoiceModalBankAccount, setInvoiceModalBankAccount] = useState('');
  const [invoiceModalNote, setInvoiceModalNote] = useState('');
  const [isCreatingInvoice, setIsCreatingInvoice] = useState(false);

  // File upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Manual Document ID state
  const [manualDocumentId, setManualDocumentId] = useState('');
  const [isManualId, setIsManualId] = useState(false);

  // Sync isManualId with company settings
  React.useEffect(() => {
    if (companyInfo?.autoNumberDocuments === false) {
      setIsManualId(true);
    } else {
      setIsManualId(false);
    }
  }, [companyInfo?.autoNumberDocuments]);

  // Check number state
  const [formCheckNumber, setFormCheckNumber] = useState('');

  // Bank account state
  const [formBankAccount, setFormBankAccount] = useState('');

  // Reference BL state for invoice
  const [formReferenceBL, setFormReferenceBL] = useState('');
  const [blSearchOpen, setBlSearchOpen] = useState(false);
  const [blSearchQuery, setBlSearchQuery] = useState('');

  // Reference BC state for delivery note
  const [formReferenceBC, setFormReferenceBC] = useState('');
  const [bcSearchOpen, setBcSearchOpen] = useState(false);
  const [bcSearchQuery, setBcSearchQuery] = useState('');
  const { bankAccounts } = useTreasury();

  // Helper to get current documents based on activeTab
  const getCurrentDocuments = (): PurchaseDocument[] => {
    switch (activeTab) {
      case 'purchase_order':
        return purchaseOrders;
      case 'delivery_note':
        return deliveryNotes;
      case 'invoice':
        return purchaseInvoices;
      case 'statement':
        return []; // Statements not implemented yet
      default:
        return [];
    }
  };

  // Auto-populate items when BC is selected in BL form
  useEffect(() => {
    if (formReferenceBC && activeTab === 'delivery_note') {
      const selectedBC = purchaseOrders.find(bc => bc.id === formReferenceBC);
      if (selectedBC && selectedBC.items && selectedBC.items.length > 0) {
        // Copy items from the selected purchase order
        const newItems = selectedBC.items.map((item, index) => ({
          id: `${Date.now()}-${index}`,
          productId: item.productId,
          description: item.description,
          // Parse as number, handling formatted strings (e.g. "1,000.00")
          // Parse as number, handling formatted strings (e.g. "1,000.00")
          quantity: typeof (item.quantity as any) === 'string'
            ? parseFloat((item.quantity as any).toString().replace(/,/g, '')) || 0
            : Number(item.quantity) || 0,
          unitPrice: typeof (item.unitPrice as any) === 'string'
            ? parseFloat((item.unitPrice as any).toString().replace(/,/g, '')) || 0
            : Number(item.unitPrice) || 0,
          total: item.total,
        }));
        setItems(newItems);
      }
    }
  }, [formReferenceBC, activeTab, purchaseOrders]);

  // Auto-populate items when BL is selected in Invoice form
  useEffect(() => {
    if (formReferenceBL && activeTab === 'invoice') {
      const selectedBL = deliveryNotes.find(bl => bl.id === formReferenceBL) || allDeliveryNotes.find(bl => bl.id === formReferenceBL);
      if (selectedBL && selectedBL.items && selectedBL.items.length > 0) {
        // Copy items from the selected delivery note
        const newItems = selectedBL.items.map((item, index) => ({
          id: `${Date.now()}-${index}`,
          productId: item.productId,
          description: item.description,
          // Parse as number, handling formatted strings (e.g. "1,000.00")
          // Parse as number, handling formatted strings (e.g. "1,000.00")
          quantity: typeof (item.quantity as any) === 'string'
            ? parseFloat((item.quantity as any).toString().replace(/,/g, '')) || 0
            : Number(item.quantity) || 0,
          unitPrice: typeof (item.unitPrice as any) === 'string'
            ? parseFloat((item.unitPrice as any).toString().replace(/,/g, '')) || 0
            : Number(item.unitPrice) || 0,
          total: item.total,
        }));
        setItems(newItems);
      }
    }
  }, [formReferenceBL, activeTab, deliveryNotes, allDeliveryNotes]);

  const toggleDocumentSelection = (docId: string) => {
    const newSelected = new Set(selectedDocuments);
    if (newSelected.has(docId)) {
      newSelected.delete(docId);
    } else {
      newSelected.add(docId);
    }
    setSelectedDocuments(newSelected);
  };

  // ── Relevé filtered list ─────────────────────────────────────────────────
  const filteredStatementInvoices = useMemo(() => {
    return purchaseInvoices
      .filter(inv => {
        if (stmtSupplierFilter !== 'all' && inv.supplier !== stmtSupplierFilter) return false;
        if (stmtDateFrom && inv.date < stmtDateFrom) return false;
        if (stmtDateTo && inv.date > stmtDateTo) return false;
        const paid = (inv as any).amount_paid || 0;
        if (stmtTypeFilter === 'debit') return (inv.total - paid) > 0;
        if (stmtTypeFilter === 'credit') return paid > 0;
        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [purchaseInvoices, stmtSupplierFilter, stmtDateFrom, stmtDateTo, stmtTypeFilter]);

  const statementSuppliers = useMemo(() => {
    const seen = new Set<string>();
    return purchaseInvoices
      .map(inv => ({ name: inv.supplier, data: inv.supplierData }))
      .filter(s => { if (!s.name || seen.has(s.name)) return false; seen.add(s.name); return true; });
  }, [purchaseInvoices]);

  const toggleSelectAllStatementDocs = () => {
    if (filteredStatementInvoices.length === 0) return;
    const allSelected = filteredStatementInvoices.every(inv => selectedStatementDocs.has(inv.id));
    if (allSelected) {
      setSelectedStatementDocs(new Set());
    } else {
      setSelectedStatementDocs(new Set(filteredStatementInvoices.map(inv => inv.id)));
    }
  };

  const handleStatementDocSelection = (id: string) => {
    const newSelected = new Set(selectedStatementDocs);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedStatementDocs(newSelected);
  };

  const handleExportSelected = () => {
    if (selectedStatementDocs.size === 0) return;
    const selectedInvoices = filteredStatementInvoices.filter(inv => selectedStatementDocs.has(inv.id));
    exportStyledExcel({
      title: 'Relevé des Achats',
      type: 'purchases',
      items: selectedInvoices.map(inv => ({
        date: inv.date,
        number: inv.id,
        entity: inv.supplier,
        total: inv.total,
        paid: (inv as any).amount_paid || 0,
        balance: inv.total - ((inv as any).amount_paid || 0),
        status: inv.status
      }))
    });
  };

  const getBillingStatusBadge = (doc: PurchaseDocument) => {
    if (doc.type !== 'delivery_note') return null;
    if ((doc as any).billing_status === 'invoiced') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
          Facturé
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
        Non facturé
      </span>
    );
  };

  const handleCreateInvoiceFromSelection = async () => {
    const selectedDocIds = Array.from(selectedDocuments);
    if (selectedDocIds.length === 0) return;

    // Map document_id strings to internal UUIDs
    const internalUUIDs = selectedDocIds
      .map(docId => deliveryNotes.find(bl => bl.id === docId)?._internalId)
      .filter((id): id is string => !!id);

    if (internalUUIDs.length === 0) return;

    setIsCreatingInvoice(true);
    try {
      await createPurchaseInvoiceFromBLs({
        bl_ids: internalUUIDs,
        date: invoiceModalDate,
        due_date: invoiceModalDueDate || undefined,
        payment_method: invoiceModalPaymentMethod,
        bank_account_id: (invoiceModalPaymentMethod === 'bank_transfer' && invoiceModalBankAccount) ? invoiceModalBankAccount : undefined,
        note: invoiceModalNote || undefined,
      });
      setShowCreateInvoiceModal(false);
      setSelectedDocuments(new Set());
      setInvoiceModalNote('');
      setInvoiceModalDueDate('');
      setInvoiceModalBankAccount('');
      setInvoiceModalPaymentMethod('cash');
    } catch {
      // Error handled by context toast
    } finally {
      setIsCreatingInvoice(false);
    }
  };

  const handleExportStatementPDF = async () => {
    if (selectedStatementDocs.size === 0) return;
    const { exportRelevePDF } = await loadPdfGenerator();
    const selectedInvoices = filteredStatementInvoices.filter(inv => selectedStatementDocs.has(inv.id));
    const supplierName = stmtSupplierFilter !== 'all' ? stmtSupplierFilter : undefined;
    const supplierData = selectedInvoices.find(inv => inv.supplierData)?.supplierData;
    exportRelevePDF({
      invoices: selectedInvoices.map(inv => ({
        id: inv.id,
        date: inv.date,
        total: inv.total,
        subtotal: (inv as any).subtotal,
        amount_paid: (inv as any).amount_paid || 0,
        status: inv.status,
        client: inv.supplier,
        clientData: supplierData ? {
          ice: supplierData.ice || '',
          city: (supplierData as any).city || '',
          address: (supplierData as any).address || '',
        } : undefined,
      })),
      clientName: supplierName,
      clientData: supplierData ? {
        ice: supplierData.ice || '',
        city: (supplierData as any).city || '',
        address: (supplierData as any).address || '',
      } : undefined,
      companyInfo: companyInfo as any,
    });
  };

  const handleDeleteDocument = (doc: PurchaseDocument) => {
    setDeletingDocument(doc);
  };

  const confirmDeleteDocument = async () => {
    if (!deletingDocument) return;

    const documentTypeNames: Record<string, string> = {
      'purchase_order': 'Purchase Order',
      'delivery_note': 'Delivery Note',
      'invoice': 'Purchase Invoice',
      'statement': 'Statement',
    };

    try {
      // Delete from database (except statements which are mock)
      switch (deletingDocument.type) {
        case 'purchase_order':
          await deletePurchaseOrder(deletingDocument.id);
          break;
        case 'delivery_note':
          await deleteDeliveryNote(deletingDocument.id);
          break;
        case 'invoice':
          await deletePurchaseInvoice(deletingDocument.id);
          break;
        case 'statement':
          // Statements feature not implemented
          break;
          break;
      }

      setSelectedDocuments(prev => {
        const newSet = new Set(prev);
        newSet.delete(deletingDocument.id);
        return newSet;
      });

      const docTypeName = documentTypeNames[deletingDocument.type] || 'Document';
      setDeletingDocument(null);
    } catch (error) {
      console.error('Error deleting document:', error);
      // Error toast is handled by the context
    }
  };
  const handleBulkDuplicate = async () => {
    if (selectedDocuments.size === 0) return;

    if (selectedDocuments.size > 1) {
      toast({
        title: t('texts.multipleSelection'),
        description: t('texts.pleaseSelectOnlyOneDocumentToDuplicate'),
        variant: 'destructive',
      });
      return;
    }

    const doc = getCurrentDocuments().find(d => selectedDocuments.has(d.id));
    if (!doc) return;

    setIsDuplicating(true);
    setEditingDocument(doc);

    const docItems = Array.isArray(doc.items) && doc.items.length > 0
      ? doc.items.map(item => ({
          ...item,
          id: crypto.randomUUID(),
          quantity: parseFloat(String(item.quantity)) || 0,
          unitPrice: parseFloat(String(item.unitPrice || (item as { unit_price?: number }).unit_price)) || 0,
          total: parseFloat(String(item.total)) || 0,
        }))
      : [{ id: `new-${Date.now()}`, description: '', quantity: 1, unitPrice: 0, total: 0 }];

    setEditItems(docItems);
    setEditFormData({
      supplier: doc.supplier,
      date: new Date().toISOString().split('T')[0],
      status: doc.type === 'invoice' || doc.type === 'purchase_order' ? 'draft' : 'pending',
      amount_paid: 0,
    });
  };;

  const handleBulkDelete = async () => {
    if (selectedDocuments.size === 0) return;

    const documentTypeNames: Record<string, string> = {
      'purchase_order': t('documents.purchaseOrder'),
      'delivery_note': t('documents.deliveryNote'),
      'invoice': t('documents.purchaseInvoice', { defaultValue: 'Purchase Invoices' }),
      'statement': t('documents.statement'),
    };

    try {
      const documentsToDelete = getCurrentDocuments().filter(d => selectedDocuments.has(d.id));

      // Delete all selected documents
      await Promise.all(
        documentsToDelete.map(async (doc) => {
          switch (doc.type) {
            case 'purchase_order':
              await deletePurchaseOrder(doc.id);
              break;
            case 'delivery_note':
              await deleteDeliveryNote(doc.id);
              break;
            case 'invoice':
              await deletePurchaseInvoice(doc.id);
              break;
            case 'statement':
              // Statements feature not implemented
              break;
              break;
          }
        })
      );

      const count = selectedDocuments.size;
      const docTypeName = documentTypeNames[activeTab] || t('documents.document');
      setSelectedDocuments(new Set());

      toast({
        title: t('documents.documentsDeleted', { defaultValue: 'Documents Deleted' }),
        description: t('documents.documentsDeletedDescription', { count, docTypeName, defaultValue: `${count} ${docTypeName} have been deleted successfully.` }),
        variant: "destructive",
      });
    } catch (error) {
      console.error('Error deleting documents:', error);
      // Error toast is handled by the context
    }
  };

  const handleViewDocument = (doc: PurchaseDocument) => {
    setViewingDocument(doc);
  };

  // Format document ID with French prefix based on document type
  const formatDocumentId = (id: string, docType: string): string => {
    // If ID already has a standard prefix (PREFIX-MM/YY/NNNN), return as is
    if (id.match(/^[A-Z]{2,3}-\d{2}\/\d{2}\/\d{4}$/)) {
      return id;
    }

    const prefixes: Record<string, string> = {
      purchase_order: 'BC',
      purchase_invoice: 'FA',
      delivery_note: 'BL',
    };

    // Replace English database prefixes with French ones for legacy support
    if (id.startsWith('PO-')) return id.replace('PO-', 'BC-');
    if (id.startsWith('PI-')) return id.replace('PI-', 'FA-');
    if (id.startsWith('DN-')) return id.replace('DN-', 'BL-');

    const prefix = prefixes[docType] || 'DOC';

    // If ID already has any uppercase prefix, return as is
    if (id.match(/^[A-Z]{2,4}-/)) {
      return id;
    }

    // Otherwise, add the prefix
    return `${prefix}-${id}`;
  };

  // Get supplier display name from document
  const getSupplierDisplayName = (doc: PurchaseDocument): string => {
    if (doc.supplierData) {
      return doc.supplierData.company || doc.supplierData.name || doc.supplier || t('common.unknownSupplier');
    }
    // Fallback: try to look up from contacts
    const supplier = suppliers.find(s => s.id === doc.supplier);
    return supplier ? (supplier.company || supplier.name) : doc.supplier || t('common.unknownSupplier');
  };

  const addEditItem = () => {
    setEditItems([...editItems, { id: crypto.randomUUID(), description: '', quantity: 1, unitPrice: 0, total: 0 }]);
  };

  const removeEditItem = (id: string) => {
    if (editItems.length > 1) {
      setEditItems(editItems.filter(item => item.id !== id));
    }
  };

  const updateEditItem = (id: string, field: string, value: any) => {
    setEditItems(editItems.map(item => {
      if (item.id === id) {
        const updated = { ...item, [field]: value };
        if (field === 'quantity' || field === 'unitPrice') {
          updated.total = (parseFloat(updated.quantity) || 0) * (parseFloat(updated.unitPrice) || 0);
        }
        return updated;
      }
      return item;
    }));
  };

  const handleEditProductSelect = (id: string, product: any) => {
    setEditItems(editItems.map(item => {
      if (item.id === id) {
        if (!product) return { ...item, productId: '' };
        const qty = parseFloat(item.quantity) || 1;
        const updated = {
          ...item,
          productId: product.id,
          description: product.name,
          unitPrice: product.purchasePrice || product.price || 0,
          quantity: qty,
        };
        updated.total = qty * updated.unitPrice;
        return updated;
      }
      return item;
    }));
  };

  const editItemsSubtotal = editItems.reduce((sum, item) => sum + (item.total || 0), 0);

  const handleEditDocument = (doc: PurchaseDocument) => {
    setEditingDocument(doc);
    setEditFormData({
      supplier: doc.supplier,
      date: doc.date,
      status: doc.status,
      paymentMethod: doc.paymentMethod,
    });
    setEditItems(
      (doc.items || []).map((item: any) => ({
        ...item,
        id: item.id || crypto.randomUUID(),
      }))
    );
    toast({
      title: t('texts.documentLoaded'),
      description: t('texts.documentDetailsLoadedForEditing'),
      variant: "success",
    });
  };

  const handleSaveDocument = async () => {
    if (!editingDocument) return;

    try {
      const updateData: Partial<PurchaseDocument> = {
        ...editFormData,
        items: editItems,
      };

      // Update in database (except statements which are mock)
      if (isDuplicating) {
        const createData: Omit<PurchaseDocument, 'id' | 'type'> = {
          ...editingDocument,
          ...updateData,
          documentId: '', // Auto-generate
          status: updateData.status || 'draft',
          delivery_note_id: undefined,
          amount_paid: updateData.amount_paid || 0,
        };

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        delete (createData as any)._internalId;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        delete (createData as any).id;

        switch (editingDocument.type) {
          case 'purchase_order':
            await createPurchaseOrder(createData);
            break;
          case 'delivery_note':
            await createDeliveryNote(createData);
            break;
          case 'invoice':
            await createPurchaseInvoice(createData);
            break;
        }

        toast({
          title: t('texts.documentDuplicated'),
          description: t('texts.successfullyDuplicatedTheDocument'),
          variant: 'success',
        });
        setSelectedDocuments(new Set());
      } else {
        switch (editingDocument.type) {
          case 'purchase_order':
            await updatePurchaseOrder(editingDocument.id, updateData);
            break;
          case 'delivery_note':
            await updateDeliveryNote(editingDocument.id, updateData);
            break;
          case 'invoice':
            await updatePurchaseInvoice(editingDocument.id, updateData);
            break;
          case 'statement':
            // Statements feature not implemented
            break;
        }
      }

      setEditingDocument(null);
      setIsDuplicating(false);
      setEditFormData({});
    } catch (error) {
      console.error('Error updating document:', error);
      // Error toast is handled by the context
    }
  };

  const handleDownloadPDF = async (doc: PurchaseDocument & { items?: any }) => {
    try {
      const docType = doc.type || activeTab;

      // If supplierData is missing, try to find it from CRM using supplier ID
      let docWithSupplierData = { ...doc };
      if (!docWithSupplierData.supplierData && docWithSupplierData.supplier) {
        console.log('Looking up supplier:', docWithSupplierData.supplier);
        console.log('Available suppliers:', suppliers.length);
        // Try to find supplier by ID (supplier field stores the UUID)
        const foundSupplier = suppliers.find(s => s.id === docWithSupplierData.supplier);
        if (foundSupplier) {
          console.log('Found supplier:', foundSupplier.company || foundSupplier.name);
          docWithSupplierData.supplierData = {
            id: foundSupplier.id,
            name: foundSupplier.name,
            company: foundSupplier.company || '',
            email: foundSupplier.email || '',
            phone: foundSupplier.phone || '',
            ice: foundSupplier.ice || null,
            if_number: foundSupplier.ifNumber || null,
            rc: foundSupplier.rc || null,
          };
        } else {
          console.warn('Supplier not found in CRM. Supplier ID:', docWithSupplierData.supplier);
        }
      } else if (docWithSupplierData.supplierData) {
        console.log('Supplier data already present:', docWithSupplierData.supplierData.company || docWithSupplierData.supplierData.name);
      }

      // Prepare document data with items if available
      const docWithItems = {
        ...docWithSupplierData,
        items: docWithSupplierData.items || (typeof docWithSupplierData.items === 'number' ? docWithSupplierData.items : 0),
      };

      const {
        generatePurchaseOrderPDF,
        generatePurchaseInvoicePDF,
        generatePurchaseDeliveryNotePDF,
        generateStatementPDF,
      } = await loadPdfGenerator();

      switch (docType) {
        case 'purchase_order':
          await generatePurchaseOrderPDF({ ...docWithItems as any, companyInfo });
          break;
        case 'delivery_note':
          await generatePurchaseDeliveryNotePDF({ ...docWithItems as any, companyInfo });
          break;
        case 'invoice':
          await generatePurchaseInvoicePDF({ ...docWithItems as any, companyInfo });
          break;
        case 'statement':
          generateStatementPDF(doc);
          break;
      }
    } catch (error) {
      console.error('Error generating PDF:', error);
      toast({
        title: t('common.error', { defaultValue: 'Error' }),
        description: t('documents.errorGeneratingPDF', { defaultValue: 'Error generating PDF. Please check the console for details.' }),
        variant: "destructive",
      });
    }
  };

  const handlePrintPDF = async (doc: PurchaseDocument & { items?: any }) => {
    try {
      const docType = doc.type || activeTab;

      // If supplierData is missing, try to find it from CRM using supplier ID
      let docWithSupplierData = { ...doc };
      if (!docWithSupplierData.supplierData && docWithSupplierData.supplier) {
        // Try to find supplier by ID (supplier field stores the UUID)
        const foundSupplier = suppliers.find(s => s.id === docWithSupplierData.supplier);
        if (foundSupplier) {
          docWithSupplierData.supplierData = {
            id: foundSupplier.id,
            name: foundSupplier.name,
            company: foundSupplier.company || '',
            email: foundSupplier.email || '',
            phone: foundSupplier.phone || '',
            ice: foundSupplier.ice || null,
            if_number: foundSupplier.ifNumber || null,
            rc: foundSupplier.rc || null,
          };
        }
      }

      // Prepare document data with items if available
      const docWithItems = {
        ...docWithSupplierData,
        items: Array.isArray(docWithSupplierData.items) ? docWithSupplierData.items : [],
      };

      const items = Array.isArray(docWithItems.items)
        ? docWithItems.items
        : []; // Use actual items from document, no mock items

      // Create PDF document using company info from context
      let pdfType: string = docType;
      if (docType === 'invoice') pdfType = 'purchase_invoice';
      if (docType === 'delivery_note') pdfType = 'purchase_delivery_note';

      const { generatePDFBlobFromTemplate } = await loadPdfTemplateGenerator();
      const blob = await generatePDFBlobFromTemplate({
        type: pdfType as any,
        documentId: docWithItems.id,
        date: docWithItems.date,
        supplier: docWithItems.supplier,
        supplierData: docWithItems.supplierData,
        items: items,
        paymentMethod: docWithItems.paymentMethod as 'cash' | 'check' | 'bank_transfer' | undefined,
        dueDate: docWithItems.dueDate,
        note: docWithItems.note,
        companyInfo: companyInfo as any,
      });
      const url = URL.createObjectURL(blob);

      // Open PDF in new window and trigger print dialog
      const printWindow = window.open(url, '_blank');
      if (printWindow) {
        printWindow.onload = () => {
          setTimeout(() => {
            printWindow.print();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }, 500);
        };
      } else {
        // Fallback: download if popup blocked
        const link = document.createElement('a');
        link.href = url;
        link.download = `${docType}_${docWithItems.id}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toast({
          title: t('texts.pdfReady'),
          description: t('texts.pdfDownloadedPleaseOpenAndPrintManually'),
        });
      }
    } catch (error) {
      console.error('Error printing PDF:', error);
      toast({
        title: t('texts.printError'),
        description: t('texts.errorGeneratingPdfForPrintingPleaseTry'),
        variant: "destructive",
      });
    }
  };

  const handleBulkExportPDF = async () => {
    try {
      const currentDocuments = getCurrentDocuments();
      const documentsToExport = currentDocuments.filter(doc => selectedDocuments.has(doc.id));

      if (documentsToExport.length === 0) {
        toast({
          title: t('common.error'),
          description: t('documents.noDocumentsSelected'),
          variant: "destructive",
        });
        return;
      }

      // Get document title based on active tab
      let titleKey = 'documents.allPurchaseOrders';
      if (activeTab === 'delivery_note') titleKey = 'documents.allDeliveryNotes';
      if (activeTab === 'invoice') titleKey = 'documents.allPurchaseInvoices';

      // Map documents to the format expected by the generator
      const formattedDocs = documentsToExport.map(doc => ({
        date: doc.date || new Date().toISOString(),
        number: doc.id || 'DOC-0000',
        // Resolve supplier/client name
        tier: doc.supplierData?.company || doc.supplierData?.name || doc.supplier || '-',
        itemsCount: Array.isArray(doc.items) ? doc.items.length : (typeof doc.items === 'number' ? doc.items : 0),
        total: doc.total || 0,
        status: doc.status || 'pending' // Fallback to pending if status is missing to prevent crash
      }));

      // Generate the list PDF
      const { generateDocumentsListPDF } = await loadPdfGenerator();
      await generateDocumentsListPDF(
        formattedDocs,
        {
          title: t(titleKey),
          companyInfo,
          filters: { status: statusFilter !== 'all' ? statusFilter : undefined }
        }
      );

      toast({
        title: t('common.success'),
        description: t('documents.exportSuccess'),
        variant: "success",
      });
    } catch (error) {
      console.error('Export Error:', error);
      toast({
        title: t('common.error'),
        description: t('documents.exportFailed'),
        variant: "destructive",
      });
    }
  };

  const handleDownloadExcel = async (doc: PurchaseDocument) => {
    const docType = doc.type || activeTab;
    const { generateDocumentExcel } = await loadExcelGenerator();
    generateDocumentExcel({
      ...doc,
      items: Array.isArray(doc.items) ? doc.items.length : 0,
    }, docType);
  };

  const handleBulkExportExcel = async () => {
    const currentDocuments = getCurrentDocuments();
    const documentsToExport = currentDocuments.filter(doc => selectedDocuments.has(doc.id));

    if (documentsToExport.length === 0) return;

    const titleMap: Record<string, string> = {
      'purchase_order': t('documents.purchaseOrder'),
      'delivery_note': t('documents.deliveryNote'),
      'invoice': t('documents.purchaseInvoice')
    };

    await exportStyledExcel({
      title: titleMap[activeTab] || 'Documents',
      type: 'purchases',
      items: documentsToExport.map(doc => ({
        date: doc.date,
        number: doc.id,
        entity: doc.supplierData?.company || doc.supplierData?.name || doc.supplier || '',
        total: doc.total,
        paid: 0,
        balance: 0,
        status: doc.status
      }))
    });
  };

  const handleDownloadCSV = (doc: PurchaseDocument) => {
    const docType = doc.type || activeTab;
    const docForExport = {
      ...doc,
      items: Array.isArray(doc.items) ? doc.items.length : (typeof doc.items === 'number' ? doc.items : 0),
    };
    generateDocumentCSV(docForExport as any, docType);
  };

  const handleBulkExportCSV = () => {
    const currentDocuments = getCurrentDocuments();
    const documentsToExport = currentDocuments
      .filter(doc => selectedDocuments.has(doc.id))
      .map(doc => ({
        ...doc,
        items: Array.isArray(doc.items) ? doc.items.length : (typeof doc.items === 'number' ? doc.items : 0),
      }));
    if (documentsToExport.length > 0) {
      generateBulkDocumentsCSV(documentsToExport as any, activeTab);
    }
  };

  const addItem = () => {
    setItems([...items, { id: Date.now().toString(), description: '', quantity: 1, unitPrice: 0, total: 0 }]);
  };

  const removeItem = (id: string) => {
    if (items.length > 1) {
      setItems(items.filter(item => item.id !== id));
    }
  };

  const updateItem = (id: string, field: keyof PurchaseItem, value: string | number) => {
    setItems(items.map(item => {
      if (item.id === id) {
        // Parse value if it is quantity or unitPrice
        let parsedValue = value;
        if (field === 'quantity' || field === 'unitPrice') {
          // Remove any commas if they exist, then parse
          const stringVal = value.toString().replace(/,/g, '');
          parsedValue = parseFloat(stringVal) || 0;
        }

        const updated = { ...item, [field]: parsedValue };
        updated.total = Number(updated.quantity) * Number(updated.unitPrice);
        return updated;
      }
      return item;
    }));
  };

  const handleProductSelect = (itemId: string, product: Product | null) => {
    if (product) {
      setItems(items.map(item => {
        if (item.id === itemId) {
          const updated = {
            ...item,
            productId: product.id,
            description: product.name,
            unitPrice: product.price,
          };
          updated.total = updated.quantity * updated.unitPrice;
          return updated;
        }
        return item;
      }));
    } else {
      setItems(items.map(item => {
        if (item.id === itemId) {
          return { ...item, productId: undefined };
        }
        return item;
      }));
    }
  };

  const totals = calculateInvoiceTotals(items, formDiscountType, formDiscountValue);

  const renderSummaryTotals = (titleHT: string, showTax: boolean) => (
    <div className="doc-totals space-y-3 overflow-visible">
      <div className="space-y-2 py-2 border-b border-border">
        {(totals.discountAmount || 0) > 0 && (
        <div className="flex justify-between gap-4 overflow-visible">
          <span className="text-muted-foreground flex-shrink-0">{titleHT} (Initial)</span>
          <span className="font-medium break-words overflow-visible whitespace-normal text-right min-w-0">
            <CurrencyDisplay amount={totals.initialSubtotal ?? totals.subtotal} />
          </span>
        </div>
        )}
        
        <div className="flex justify-between items-center gap-2 overflow-visible">
          <div className="flex items-center gap-2 flex-1">
            <span className="text-muted-foreground text-sm font-medium">Remise:</span>
            <Select value={formDiscountType} onValueChange={(val: any) => setFormDiscountType(val)}>
              <SelectTrigger className="h-8 w-[80px] text-xs font-medium">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="percentage">%</SelectItem>
                <SelectItem value="fixed">DH</SelectItem>
              </SelectContent>
            </Select>
            <Input 
              type="number" 
              min="0" 
              value={formDiscountValue || ''} 
              onChange={(e) => setFormDiscountValue(parseFloat(e.target.value) || 0)}
              className="h-8 w-[80px] text-xs text-right font-medium"
              placeholder="0"
            />
          </div>
          {(totals.discountAmount || 0) > 0 && (
            <span className="font-medium text-destructive break-words overflow-visible whitespace-normal text-right min-w-0">
              -<CurrencyDisplay amount={totals.discountAmount || 0} />
            </span>
          )}
        </div>

        <div className="flex justify-between gap-4 pt-2 border-t border-border/10 overflow-visible">
          <span className="text-muted-foreground font-medium flex-shrink-0">{titleHT} {((totals.discountAmount || 0) > 0) ? '(Net)' : ''}</span>
          <span className="font-medium break-words overflow-visible whitespace-normal text-right min-w-0">
            <CurrencyDisplay amount={totals.subtotal} />
          </span>
        </div>
      </div>
      
      {showTax && (
        <>
          <div className="flex justify-between py-2 border-b border-border gap-4 overflow-visible">
            <span className="text-muted-foreground flex-shrink-0">{t('purchases.vat')} ({VAT_RATE * 100}%)</span>
            <span className="font-medium break-words overflow-visible whitespace-normal text-right min-w-0">
              <CurrencyDisplay amount={totals.vat} />
            </span>
          </div>
          <div className="doc-total flex justify-between py-3 text-lg gap-4 overflow-visible">
            <span className="font-semibold text-foreground flex-shrink-0">{t('purchases.totalTTC')}</span>
            <span className="font-heading font-bold text-primary break-words overflow-visible whitespace-normal text-right min-w-0">
              <CurrencyDisplay amount={totals.total} />
            </span>
          </div>
        </>
      )}
      {!showTax && (
        <div className="doc-total flex justify-between py-3 text-lg gap-4 overflow-visible">
          <span className="font-semibold text-foreground flex-shrink-0">{t('purchases.total')}</span>
          <span className="font-heading font-bold text-primary break-words overflow-visible whitespace-normal text-right min-w-0">
            <CurrencyDisplay amount={totals.subtotal} />
          </span>
        </div>
      )}
    </div>
  );

  const handleCreateDocument = async () => {
    if (items.length === 0 || items.every(item => !item.description || item.quantity === 0 || item.unitPrice === 0)) {
      toast({
        title: t('common.error', { defaultValue: 'Error' }),
        description: t('documents.addValidLineItem', { defaultValue: 'Please add at least one valid line item before creating the document.' }),
        variant: "destructive",
      });
      return;
    }

    if (!formSupplier) {
      toast({
        title: t('common.error', { defaultValue: 'Error' }),
        description: t('documents.selectSupplier', { defaultValue: 'Please select a supplier.' }),
        variant: "destructive",
      });
      return;
    }

    // Get full supplier data from CRM
    const supplierData = getSupplierById(formSupplier);
    if (!supplierData) {
      toast({
        title: t('common.error', { defaultValue: 'Error' }),
        description: t('documents.supplierNotFound', { defaultValue: 'Supplier not found. Please select a valid supplier.' }),
        variant: "destructive",
      });
      return;
    }

    // Collect all existing documents to ensure unique document number
    const allExistingDocuments = [
      ...purchaseOrders,
      ...allDeliveryNotes,
      ...purchaseInvoices,
    ];

    // Generate unique document number using database function or use manual input
    let documentNumber: string | undefined;

    // Use manual document ID if provided
    if (isManualId) {
      if (!manualDocumentId.trim()) {
        toast({
          title: t('common.error', { defaultValue: 'Error' }),
          description: t('documents.enterDocumentNumber', { defaultValue: 'Please enter a document number.' }),
          variant: "destructive",
        });
        return;
      }

      // Check for uniqueness
      const idExists = allExistingDocuments.some(doc => doc.id === manualDocumentId.trim() || doc.documentId === manualDocumentId.trim());
      if (idExists) {
        toast({
          title: t('common.error', { defaultValue: 'Error' }),
          description: t('documents.idAlreadyExists', { defaultValue: 'This document ID already exists. Please use a unique ID.' }),
          variant: "destructive",
        });
        return;
      }

      documentNumber = manualDocumentId.trim();
    } else {
      // Auto-generation handled by backend
      documentNumber = undefined;
    }

    // Handle File Upload - Disabled for local backend
    let attachmentUrl: string | null = null;
    if (selectedFile && documentType === 'invoice') {
      toast({
        title: t('texts.info'),
        description: t('texts.fileUploadToLocalBackendNotYet'),
      });
    }

    // Calculate total based on document type — always include TVA 20% for all types
    let documentTotal: number;
    documentTotal = totals.total; // Always includes TVA 20%

    try {
      const newDocumentData: any = {
        documentId: documentNumber,
        supplier: supplierData.id,
        attachment_url: attachmentUrl,
        supplierData: {
          id: supplierData.id,
          name: supplierData.name,
          company: supplierData.company || '',
          email: supplierData.email || '',
          phone: supplierData.phone || '',
          ice: supplierData.ice || null,
          if_number: supplierData.ifNumber || null,
          rc: supplierData.rc || null,
        },
        date: formDate,
        items: items.map(item => ({
          id: item.id,
          productId: item.productId,
          description: item.description,
          // Ensure strictly numbers are sent to backend
          // Ensure strictly numbers are sent to backend
          quantity: typeof (item.quantity as any) === 'string'
            ? parseFloat((item.quantity as any).toString().replace(/,/g, '')) || 0
            : Number(item.quantity) || 0,
          unitPrice: typeof (item.unitPrice as any) === 'string'
            ? parseFloat((item.unitPrice as any).toString().replace(/,/g, '')) || 0
            : Number(item.unitPrice) || 0,
          total: item.total,
        })),
        total: documentTotal,
        status: 'draft',
        paymentMethod: documentType === 'invoice' ? formPaymentMethod : undefined,
        bankAccountId: documentType === 'invoice' && formBankAccount ? formBankAccount : undefined,
        checkNumber: documentType === 'invoice' && formPaymentMethod === 'check' ? (formCheckNumber || undefined) : undefined,
        dueDate: formDueDate || undefined,
        note: formNote || undefined,
        warehouseId: formWarehouse || undefined,
        delivery_note_id: documentType === 'invoice' && formReferenceBL ? formReferenceBL : undefined,
      };

      // Create in database (except statements which are mock)
      // Create in database (except statements which are mock)
      let createdDoc: any;
      switch (documentType) {
        case 'purchase_order':
          createdDoc = await createPurchaseOrder(newDocumentData);
          break;
        case 'delivery_note':
          createdDoc = await createDeliveryNote(newDocumentData);
          break;
        case 'invoice':
          createdDoc = await createPurchaseInvoice(newDocumentData);
          break;
        case 'statement':
          // Statements feature not implemented yet
          toast({
            title: t('texts.featureNotAvailable'),
            description: t('texts.statementsFeatureIsNotYetImplemented'),
            variant: "destructive",
          });
          return;
      }

      // Reset form
      setItems([{ id: '1', description: '', quantity: 1, unitPrice: 0, total: 0 }]);
      setFormSupplier('');
      setFormDate(new Date().toISOString().split('T')[0]);
      setFormPaymentMethod('cash');
      setFormCheckNumber('');
      setFormBankAccount('');
      setFormDueDate('');
      setFormNote('');
      setFormDiscountType('percentage');
      setFormDiscountValue(0);
      setManualDocumentId('');
      setIsManualId(false);
      setSelectedFile(null);
      setFilePreview(null);
      setIsUploading(false);
      setFormReferenceBL('');
      setBlSearchQuery('');
      setFormReferenceBC('');
      setBcSearchQuery('');
    } catch (error: any) {
      console.error('Error creating document:', error);
      // Try to extract message from API error response
      let errorMessage = error.response?.data?.message || error.message || t('common.errorOccurred');

      if (error.response?.data?.errorCode === 'DUPLICATE_INVOICE_FROM_BL') {
        errorMessage = t('documents.duplicateInvoiceFromBL', { documentId: error.response.data.existingDocumentId });
      }

      toast({
        title: t('common.error'),
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handlePreviewPDF = async () => {
    if (!formSupplier) {
      toast({
        title: t('common.error', { defaultValue: 'Error' }),
        description: t('documents.selectSupplier', { defaultValue: 'Please select a supplier.' }),
        variant: "destructive",
      });
      return;
    }

    // Get full supplier data from CRM
    const supplierData = getSupplierById(formSupplier);

    const previewDocument: PurchaseDocument & { items?: any } = {
      id: 'PREVIEW',
      documentId: 'PREVIEW',
      supplier: supplierData?.company || supplierData?.name || formSupplier,
      supplierData: supplierData ? {
        id: supplierData.id,
        name: supplierData.name,
        company: supplierData.company || '',
        email: supplierData.email || '',
        phone: supplierData.phone || '',
        ice: supplierData.ice || null,
        if_number: supplierData.ifNumber || null,
        rc: supplierData.rc || null,
      } : undefined,
      date: formDate,
      items: items,
      total: totals.total, // Always includes TVA 20%
      status: 'draft',
      type: documentType,
      paymentMethod: documentType === 'invoice' ? formPaymentMethod : undefined,
      dueDate: formDueDate || undefined,
      note: formNote || undefined,
    };

    await handleDownloadPDF(previewDocument);
  };

  const getDocumentTitle = () => {
    switch (documentType) {
      case 'purchase_order': return t('documents.purchaseOrder');
      case 'delivery_note': return t('documents.deliveryNote');
      case 'invoice': return t('documents.purchaseInvoice');
      case 'statement': return t('documents.statement');
    }
  };

  const getDocumentIcon = () => {
    switch (documentType) {
      case 'purchase_order': return <ShoppingCart className="w-5 h-5 text-primary" />;
      case 'delivery_note': return <Package className="w-5 h-5 text-primary" />;
      case 'invoice': return <Receipt className="w-5 h-5 text-primary" />;
      case 'statement': return <FileCheck className="w-5 h-5 text-primary" />;
    }
  };

  const formatPaymentMethod = (method?: string) => {
    if (!method) return '-';
    switch (method) {
      case 'cash': return t('paymentMethods.cash');
      case 'check': return t('paymentMethods.check');
      case 'bank_transfer': return t('paymentMethods.bankTransfer');
      default: return method;
    }
  };

  const getStatusBadge = (status: string) => {
    const formatStatus = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace('_', ' ');

    switch (status) {
      case 'paid':
        return <StatusBadge status="success">{t('status.paid')}</StatusBadge>;
      case 'delivered':
        return <StatusBadge status="success">{t('status.delivered')}</StatusBadge>;
      case 'approved':
        return <StatusBadge status="success">{t('status.approved')}</StatusBadge>;
      case 'received':
        return <StatusBadge status="success">{t('status.received')}</StatusBadge>;
      case 'current':
        return <StatusBadge status="success">{t('status.current')}</StatusBadge>;
      case 'accepted':
        return <StatusBadge status="success">{t('status.accepted')}</StatusBadge>;

      case 'pending':
        return <StatusBadge status="warning">{t('status.pending')}</StatusBadge>;
      case 'draft':
        return <StatusBadge status="warning">{t('status.draft')}</StatusBadge>;
      case 'partially_paid':
        return <StatusBadge status="warning">{t('texts.partiallyPaid')}</StatusBadge>;

      case 'in_transit':
        return <StatusBadge status="info">{t('status.inTransit')}</StatusBadge>;
      case 'sent':
        return <StatusBadge status="info">{t('status.sent')}</StatusBadge>;
      case 'shipped':
        return <StatusBadge status="info">{t('status.shipped')}</StatusBadge>;

      case 'overdue':
        return <StatusBadge status="danger">{t('status.overdue')}</StatusBadge>;
      case 'cancelled':
        return <StatusBadge status="danger">{t('status.cancelled')}</StatusBadge>;
      case 'expired':
        return <StatusBadge status="danger">{t('status.expired')}</StatusBadge>;

      default:
        return <StatusBadge status="default">{t(`status.${status}`, { defaultValue: formatStatus(status) })}</StatusBadge>;
    }
  };

  const getAvailableStatuses = (docType: string): string[] => {
    switch (docType) {
      case 'purchase_order':
        return ['pending', 'shipped', 'received', 'cancelled'];
      case 'delivery_note':
        return ['pending', 'in_transit', 'delivered', 'cancelled'];
      case 'invoice':
        return ['pending', 'paid', 'overdue', 'cancelled'];
      case 'statement':
        return ['draft', 'current', 'overdue', 'paid'];
      default:
        return [];
    }
  };

  const handleStatusChange = async (docId: string, newStatus: string, docType: string) => {
    try {
      const updateData: Partial<PurchaseDocument> = {
        status: newStatus,
      };

      // Update in database (except statements which are mock)
      switch (docType) {
        case 'purchase_order':
          await updatePurchaseOrder(docId, updateData);
          break;
        case 'delivery_note':
          await updateDeliveryNote(docId, updateData);
          break;
        case 'invoice':
          await updatePurchaseInvoice(docId, updateData);
          break;
        case 'statement':
          // Statements feature not implemented
          break;
      }
    } catch (error) {
      console.error('Error updating document status:', error);
      // Error toast is handled by the context
    }
  };

  const renderStatusSelect = (doc: PurchaseDocument) => {
    const availableStatuses = getAvailableStatuses(doc.type);
    return (
      <div className="flex items-center justify-center">
        <Select
          value={doc.status}
          onValueChange={(newStatus) => handleStatusChange(doc.id, newStatus, doc.type)}
        >
          <SelectTrigger className="w-[140px] h-auto py-1 px-2 text-xs border-transparent bg-transparent hover:bg-transparent shadow-none p-0 [&>span]:w-full">
            <div className="w-full flex items-center justify-center">
              {getStatusBadge(doc.status)}
            </div>
          </SelectTrigger>
          <SelectContent>
            {availableStatuses.map((status) => {
              const isSelected = doc.status === status;
              return (
                <SelectItem
                  key={status}
                  value={status}
                  className="cursor-pointer py-2.5 pl-3 pr-8 hover:bg-muted/50 [&>span:first-child]:hidden"
                >
                  <div className="flex items-center justify-between w-full gap-2">
                    <div className="flex items-center flex-1">
                      {getStatusBadge(status)}
                    </div>
                    {isSelected && (
                      <Check className="h-4 w-4 text-primary flex-shrink-0" />
                    )}
                  </div>
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
      </div>
    );
  };

  const getAllDocuments = () => {
    return getCurrentDocuments();
  };

  const filteredDocuments = getAllDocuments().filter(doc => {
    // Finished documents older than 60 days move to this page's "Archives" tab
    if (isPurchaseArchived(doc)) return false;
    const matchesSearch = doc.supplier.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.id.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || doc.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // This page's archived documents (finished, not created/edited for 60 days), for its "Archives" tab
  const archivedDocuments = getAllDocuments().filter(doc => {
    if (!isPurchaseArchived(doc)) return false;
    const q = searchQuery.toLowerCase();
    return doc.supplier.toLowerCase().includes(q) || doc.id.toLowerCase().includes(q);
  });

  const toggleSelectAll = () => {
    if (selectedDocuments.size === filteredDocuments.length) {
      setSelectedDocuments(new Set());
    } else {
      setSelectedDocuments(new Set(filteredDocuments.map(doc => doc.id)));
    }
  };

  // When the document type changes (sidebar link), reset per-type state the
  // same way switching tabs used to.
  useEffect(() => {
    setDocumentType(activeTab);
    setSearchQuery('');
    setStatusFilter('all');
    setSelectedDocuments(new Set()); // Clear selection when switching type
    // Reset manual ID state when switching type
    setIsManualId(false);
    setManualDocumentId('');
  }, [activeTab]);

  const totalPending = purchaseOrders
    .filter(o => o.status === 'pending' || o.status === 'shipped')
    .reduce((sum, o) => {
      const amount = typeof o.total === 'number' ? o.total : parseFloat(o.total as any) || 0;
      return sum + amount;
    }, 0);

  // Purchase Invoice Statistics Calculations
  const purchaseInvoiceStats = {
    totalInvoices: purchaseInvoices.length,
    paidInvoices: purchaseInvoices.filter(inv => inv.status === 'paid').length,
    unpaidInvoices: purchaseInvoices.filter(inv => inv.status !== 'paid' && inv.status !== 'cancelled').length,
    overdueInvoices: purchaseInvoices.filter(inv => inv.status === 'overdue').length,
    draftInvoices: purchaseInvoices.filter(inv => inv.status === 'draft').length,
    cancelledInvoices: purchaseInvoices.filter(inv => inv.status === 'cancelled').length,
    totalAmount: purchaseInvoices.reduce((sum, inv) => sum + (Number(inv.total) || 0), 0),
    paidAmount: purchaseInvoices.filter(inv => inv.status === 'paid').reduce((sum, inv) => sum + (Number(inv.total) || 0), 0),
    unpaidAmount: purchaseInvoices.filter(inv => inv.status !== 'paid' && inv.status !== 'cancelled').reduce((sum, inv) => sum + (Number(inv.total) || 0), 0),
    overdueAmount: purchaseInvoices.filter(inv => inv.status === 'overdue').reduce((sum, inv) => sum + (Number(inv.total) || 0), 0),
    paymentMethodBreakdown: {
      cash: purchaseInvoices.filter(inv => inv.paymentMethod === 'cash').reduce((sum, inv) => sum + (Number(inv.total) || 0), 0),
      check: purchaseInvoices.filter(inv => inv.paymentMethod === 'check').reduce((sum, inv) => sum + (Number(inv.total) || 0), 0),
      bank_transfer: purchaseInvoices.filter(inv => inv.paymentMethod === 'bank_transfer').reduce((sum, inv) => sum + (Number(inv.total) || 0), 0),
    },
    supplierBreakdown: purchaseInvoices.reduce((acc, inv) => {
      const supplier = inv.supplier;
      if (!acc[supplier]) {
        acc[supplier] = { total: 0, paid: 0, unpaid: 0, count: 0, paidCount: 0, unpaidCount: 0 };
      }
      acc[supplier].total += (Number(inv.total) || 0);
      acc[supplier].count += 1;
      if (inv.status === 'paid') {
        acc[supplier].paid += (Number(inv.total) || 0);
        acc[supplier].paidCount += 1;
      } else if (inv.status !== 'cancelled') {
        acc[supplier].unpaid += (Number(inv.total) || 0);
        acc[supplier].unpaidCount += 1;
      }
      return acc;
    }, {} as Record<string, { total: number; paid: number; unpaid: number; count: number; paidCount: number; unpaidCount: number }>),
  };

  // Stat cards: purchase orders over the last 6 months
  const purchaseStats = useMemo(() => {
    const now = new Date();
    const keys = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });
    const inMonth = (k: string) => purchaseOrders.filter(o => String(o.date).slice(0, 7) === k);
    const orderCountTrend = keys.map(k => inMonth(k).length);
    const orderValueTrend = keys.map(k => inMonth(k).reduce((sum, o) => sum + (Number(o.total) || 0), 0));
    return { orderCountTrend, orderValueTrend, ordersThisMonth: orderCountTrend[5] };
  }, [purchaseOrders]);

  // Shared with the per-type sections in ./purchases/ (see PurchasesPageContext)
  const purchasesPageContext: PurchasesPageContextValue = {
    archivedDocuments,
    items, addItem, removeItem, updateItem, handleProductSelect, formSupplier, setFormSupplier, formDate,
    setFormDate, formDueDate, setFormDueDate, formNote, setFormNote, formWarehouse, setFormWarehouse, formPaymentMethod,
    setFormPaymentMethod, formBankAccount, setFormBankAccount, formCheckNumber, setFormCheckNumber, formReferenceBC, setFormReferenceBC, bcSearchOpen,
    setBcSearchOpen, bcSearchQuery, setBcSearchQuery, formReferenceBL, setFormReferenceBL, blSearchOpen, setBlSearchOpen, blSearchQuery,
    setBlSearchQuery, selectedFile, setSelectedFile, filePreview, setFilePreview, isManualId, setIsManualId, manualDocumentId,
    setManualDocumentId, renderSummaryTotals, handleCreateDocument, handlePreviewPDF, getDocumentTitle, getDocumentIcon, filteredDocuments, searchQuery,
    setSearchQuery, statusFilter, setStatusFilter, selectedDocuments, setSelectedDocuments, toggleDocumentSelection, toggleSelectAll, renderStatusSelect,
    getBillingStatusBadge, formatPaymentMethod, setShowCreateInvoiceModal, handleViewDocument, handleEditDocument, handleDeleteDocument, handleDownloadPDF, handlePrintPDF,
    handleBulkDuplicate, handleBulkDelete, handleBulkExportPDF, handleBulkExportExcel, handleBulkExportCSV, purchaseInvoiceStats, getStatusBadge, filteredStatementInvoices,
    statementSuppliers, selectedStatementDocs, handleStatementDocSelection, toggleSelectAllStatementDocs, handleExportSelected, handleExportStatementPDF, stmtDateFrom, setStmtDateFrom,
    stmtDateTo, setStmtDateTo, stmtSupplierFilter, setStmtSupplierFilter, stmtTypeFilter, setStmtTypeFilter, stmtSupplierOpen, setStmtSupplierOpen,
    stmtSupplierSearch, setStmtSupplierSearch,
  };

  /** Excel report of the document type shown on this page (statements export the invoices). */
  const handleStyledExport = async () => {
    try {
      const token = localStorage.getItem('auth_token');
      if (!token) {
        toast({ title: t('texts.error'), description: t('texts.authenticationRequired'), variant: 'destructive' });
        return;
      }
      const reportType = activeTab === 'purchase_order' ? 'purchases-purchase_order'
        : activeTab === 'delivery_note' ? 'purchases-delivery_note' : 'purchases-invoice';
      const res = await fetch(`/api/reports/export?type=${reportType}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Export failed');

      const url = window.URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = `${reportType}_Report_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      toast({ title: t('texts.success'), description: t('texts.reportDownloadedSuccessfully'), variant: 'success' });
    } catch (e) {
      console.error(e);
      toast({ title: t('texts.error'), description: t('texts.failedToDownloadReport'), variant: 'destructive' });
    }
  };

  return (
    <div className="doc-page space-y-6">
      {/* Header: page name with Export on its right, on every screen size */}
      <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('purchases.title')}</p>
          <div className="flex items-center justify-between gap-3">
          <h1 className="page-title min-w-0">
            {{
              purchase_order: t('documents.purchaseOrder'),
              delivery_note: t('documents.deliveryNote'),
              invoice: t('documents.purchaseInvoice'),
              statement: t('documents.statement'),
            }[activeTab]}
          </h1>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="default" className="shrink-0 gap-2 px-3 sm:px-[18px]">
                  <Download className="w-4 h-4" />
                  {t('common.export')}
                  <ChevronDown className="w-3 h-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleStyledExport}>
                  <FileSpreadsheet className="w-4 h-4 mr-2 text-primary" />
                  {t('texts.styledExport')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <p className="page-subtitle">{t('purchases.description')}</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label={t('documents.purchaseOrder')}
          value={purchaseOrders.length}
          delta={purchaseStats.ordersThisMonth > 0 ? `+${purchaseStats.ordersThisMonth}` : undefined}
          deltaTone="positive"
          trend={purchaseStats.orderCountTrend}
        />
        <StatCard
          label={t('status.pending')}
          value={purchaseOrders.filter(o => o.status === 'pending').length}
        />
        <StatCard
          label={t('documents.allDeliveryNotes')}
          value={deliveryNotes.length}
        />
        <StatCard
          label={t('purchases.pendingValue')}
          value={formatMADFull(totalPending)}
          money
          trend={purchaseStats.orderValueTrend}
        />
      </div>

      {/* Document type is chosen from the "Achats" group in the sidebar (one URL per type) */}
      <PurchasesPageProvider value={purchasesPageContext}>
      <Tabs value={activeTab} className="space-y-6">

        {/* Purchase Order Tab */}
        <TabsContent value="purchase_order" className="space-y-6">
          <React.Suspense fallback={<SectionLoader />}>
            <PurchaseOrderSection />
          </React.Suspense>
        </TabsContent>

        {/* Delivery Note Tab */}
        <TabsContent value="delivery_note" className="space-y-6">
          <React.Suspense fallback={<SectionLoader />}>
            <PurchaseDeliveryNoteSection />
          </React.Suspense>
        </TabsContent>

        {/* ═══ Créer Facture Achat Modal ═══════════════════════════════════════ */}
        <Dialog open={showCreateInvoiceModal} onOpenChange={setShowCreateInvoiceModal}>
          <DialogContent className="sm:max-w-[480px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-emerald-600" />
                Créer une Facture Achat
              </DialogTitle>
              <DialogDescription>
                {selectedDocuments.size === 1
                  ? `Créer une facture pour 1 BL sélectionné.`
                  : `Créer une facture groupée pour ${selectedDocuments.size} BLs sélectionnés.`}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="pi-modal-date">Date de facturation</Label>
                <Input
                  id="pi-modal-date"
                  type="date"
                  value={invoiceModalDate}
                  onChange={(e) => setInvoiceModalDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pi-modal-due-date">Échéance (optionnel)</Label>
                <Input
                  id="pi-modal-due-date"
                  type="date"
                  value={invoiceModalDueDate}
                  onChange={(e) => setInvoiceModalDueDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Mode de paiement</Label>
                <Select
                  value={invoiceModalPaymentMethod}
                  onValueChange={(v) => setInvoiceModalPaymentMethod(v as 'cash' | 'check' | 'bank_transfer')}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">{t('paymentMethods.cash')}</SelectItem>
                    <SelectItem value="check">{t('paymentMethods.check')}</SelectItem>
                    <SelectItem value="bank_transfer">{t('paymentMethods.bankTransfer')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {invoiceModalPaymentMethod === 'bank_transfer' && (
                <div className="space-y-1.5">
                  <Label>Compte bancaire</Label>
                  <Select value={invoiceModalBankAccount} onValueChange={setInvoiceModalBankAccount}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner un compte" />
                    </SelectTrigger>
                    <SelectContent>
                      {bankAccounts.map((acc) => (
                        <SelectItem key={acc.id} value={acc.id}>
                          {acc.name} — {acc.bank}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="pi-modal-note">Note (optionnel)</Label>
                <Textarea
                  id="pi-modal-note"
                  placeholder="Note interne ou mention sur la facture..."
                  value={invoiceModalNote}
                  onChange={(e) => setInvoiceModalNote(e.target.value)}
                  rows={2}
                  className="resize-none"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShowCreateInvoiceModal(false)}
                disabled={isCreatingInvoice}
              >
                Annuler
              </Button>
              <Button
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                onClick={handleCreateInvoiceFromSelection}
                disabled={isCreatingInvoice || !invoiceModalDate}
              >
                {isCreatingInvoice ? (
                  <>Création en cours…</>
                ) : (
                  <>
                    <Receipt className="w-4 h-4" />
                    Créer la Facture
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Invoice Tab */}
        <TabsContent value="invoice" className="space-y-6">
          <React.Suspense fallback={<SectionLoader />}>
            <PurchaseInvoiceSection />
          </React.Suspense>
        </TabsContent>

        {/* Statement Tab */}
        <TabsContent value="statement" className="space-y-6">
          <React.Suspense fallback={<SectionLoader />}>
            <PurchaseStatementSection />
          </React.Suspense>
        </TabsContent>
      </Tabs>
      </PurchasesPageProvider>

      {/* View Document Dialog */}
      <Dialog open={!!viewingDocument} onOpenChange={() => setViewingDocument(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {viewingDocument && (
            <>
              <DialogHeader>
                <DialogTitle>{t('texts.documentDetails', { type: getDocumentTitle() })}</DialogTitle>
                <DialogDescription>Document #{formatDocumentId(viewingDocument.id, viewingDocument.type)}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-muted-foreground">{t('texts.supplier')}</Label>
                    <p className="font-medium">{getSupplierDisplayName(viewingDocument)}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Date</Label>
                    <p className="font-medium">{formatDate(viewingDocument.date)}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">{t('texts.items')}</Label>
                    <p className="font-medium">
                      {t('texts.itemCount', { count: Array.isArray(viewingDocument.items) ? viewingDocument.items.length : (viewingDocument.items ? 1 : 0) })}
                    </p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">{t('texts.status')}</Label>
                    <div className="mt-1">{getStatusBadge(viewingDocument.status)}</div>
                  </div>
                  {viewingDocument.type === 'invoice' && (
                    <div>
                      <Label className="text-muted-foreground">{t('texts.paymentMethod')}</Label>
                      <p className="font-medium">{formatPaymentMethod(viewingDocument.paymentMethod)}</p>
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <Label className="text-muted-foreground">Total</Label>
                    <p className="text-2xl font-bold text-primary">{formatMADFull(viewingDocument.total)}</p>
                  </div>
                </div>
                {/* Items List */}
                {Array.isArray(viewingDocument.items) && viewingDocument.items.length > 0 && (
                  <div className="mt-6">
                    <Label className="text-muted-foreground mb-3 block">{t('texts.itemDetails')}</Label>
                    <div className="border border-border rounded-lg overflow-hidden">
                      <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="whitespace-nowrap">Description</TableHead>
                            <TableHead className="text-right whitespace-nowrap">{t('texts.quantity')}</TableHead>
                            <TableHead className="text-right whitespace-nowrap">{t('texts.unitPrice')}</TableHead>
                            <TableHead className="text-right whitespace-nowrap">Total</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {viewingDocument.items.map((item: any, index: number) => (
                            <TableRow key={item.id || index}>
                              <TableCell>{item.description}</TableCell>
                              <TableCell className="text-right">{item.quantity}</TableCell>
                              <TableCell className="text-right">{formatMADFull(item.unitPrice)}</TableCell>
                              <TableCell className="text-right font-medium">{formatMADFull(item.total || item.quantity * item.unitPrice)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setViewingDocument(null)}>{t('texts.close')}</Button>
                <Button onClick={() => {
                  setViewingDocument(null);
                  handleEditDocument(viewingDocument);
                }}>{t('texts.edit')}</Button>
                <Button variant="outline" className="gap-2" onClick={() => handleDownloadPDF(viewingDocument)}>
                  <Download className="w-4 h-4" />
                  {t('texts.downloadPdf')}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Document Dialog */}
      <Dialog open={!!editingDocument} onOpenChange={(open) => { if (!open) { setEditingDocument(null); setIsDuplicating(false); setEditFormData({}); setEditItems([]); } }}>
        <DialogContent className="doc-fields max-w-4xl max-h-[92vh] overflow-y-auto">
          {editingDocument && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {isDuplicating ? <Copy className="w-5 h-5 text-primary" /> : <Edit className="w-5 h-5 text-primary" />}
                  {t(isDuplicating ? 'texts.duplicateDocument' : 'texts.editDocument', { type: getDocumentTitle() })}
                </DialogTitle>
                <DialogDescription>{isDuplicating ? t('texts.newDocument') : `Document #${editingDocument.id}`}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{t('texts.supplier')}</Label>
                    {/* The supplier of a saved document cannot be changed; it can when duplicating */}
                    <Input
                      disabled={!isDuplicating}
                      value={editFormData.supplier || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, supplier: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Date</Label>
                    <Input
                      type="date"
                      value={String(editFormData.date || '').slice(0, 10)}
                      onChange={(e) => setEditFormData({ ...editFormData, date: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t('texts.status')}</Label>
                    <Select
                      value={editFormData.status || editingDocument.status}
                      onValueChange={(value) => setEditFormData({ ...editFormData, status: value as PurchaseDocument['status'] })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">{t('texts.pending')}</SelectItem>
                        <SelectItem value="shipped">Shipped</SelectItem>
                        <SelectItem value="received">Received</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {editingDocument.type === 'invoice' && (
                    <div className="space-y-2">
                      <Label>{t('texts.paymentMethod')}</Label>
                      <Select
                        value={editFormData.paymentMethod || editingDocument.paymentMethod || 'cash'}
                        onValueChange={(value) => setEditFormData({ ...editFormData, paymentMethod: value as PurchaseDocument['paymentMethod'] })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="cash">{t('texts.cash')}</SelectItem>
                          <SelectItem value="check">{t('texts.check')}</SelectItem>
                          <SelectItem value="bank_transfer">{t('texts.bankTransfer')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {editingDocument.type === 'invoice' && (
                    <>
                      <div className="space-y-2">
                        <Label>{t('invoice.amount_paid')}</Label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          max={editingDocument.total}
                          value={editFormData.amount_paid !== undefined ? editFormData.amount_paid : (editingDocument as any).amount_paid || 0}
                          onChange={(e) => {
                            const amountPaid = parseFloat(e.target.value) || 0;
                            const total = editItemsSubtotal || editingDocument.total;
                            let autoStatus = editFormData.status || editingDocument.status;

                            if (amountPaid >= total) autoStatus = 'paid';
                            else if (amountPaid > 0 && amountPaid < total) autoStatus = 'partially_paid';
                            else if (amountPaid === 0) autoStatus = 'received';

                            setEditFormData({
                              ...editFormData,
                              amount_paid: amountPaid,
                              status: autoStatus
                            });
                          }}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>{t('invoice.balance_due')}</Label>
                        <div className="p-2 bg-muted rounded-md">
                          <CurrencyDisplay
                            amount={
                              (editItemsSubtotal || editingDocument.total) -
                              (editFormData.amount_paid !== undefined
                                ? editFormData.amount_paid
                                : (editingDocument as any).amount_paid || 0)
                            }
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* ── Items Editor ───────────────────────────────────────── */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-foreground flex items-center gap-2">
                      <Package className="w-4 h-4 text-primary" />
                      Articles ({editItems.length})
                    </h4>
                    <Button
                      variant="default"
                      size="sm"
                      onClick={addEditItem}
                      className="gap-2 h-8 text-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Ajouter un article
                    </Button>
                  </div>

                  <div className="border border-border rounded-lg overflow-hidden">
                    <div className="hidden sm:grid sm:grid-cols-[1fr_80px_110px_110px] bg-muted/50 border-b border-border text-xs font-semibold text-muted-foreground uppercase tracking-wide px-3 py-2">
                      <div>Description</div>
                      <div className="text-center">Qté</div>
                      <div className="text-right">Prix unit.</div>
                      <div className="text-right">Total HT</div>
                    </div>
                    <div className="divide-y divide-border">
                      {editItems.map((item, idx) => (
                        <div key={item.id} className="hover:bg-muted/10 transition-colors">
                          <div className="flex items-center gap-2 px-2 pt-2 pb-1">
                            <div className="flex-1 min-w-0">
                              <ProductSearch
                                products={products}
                                value={item.productId}
                                onSelect={(product) => handleEditProductSelect(item.id, product)}
                                placeholder="🔍 Rechercher un produit du stock..."
                              />
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 flex-shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                              onClick={() => removeEditItem(item.id)}
                              disabled={editItems.length <= 1}
                              title="Supprimer l'article"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                          <div className="grid grid-cols-3 items-end gap-y-2 pb-2 sm:grid-cols-[1fr_80px_110px_110px] sm:items-center sm:gap-y-0">
                            <div className="col-span-3 px-2 sm:col-span-1">
                              <Input
                                className="h-8 text-sm border bg-background sm:border-0 sm:bg-transparent focus-visible:ring-1 focus-visible:ring-primary/40 placeholder:text-muted-foreground/50"
                                placeholder={`Description article ${idx + 1}`}
                                value={item.description}
                                onChange={(e) => updateEditItem(item.id, 'description', e.target.value)}
                              />
                            </div>
                            <div className="px-2">
                              <span className="block pl-1 text-[11px] font-medium uppercase text-muted-foreground sm:hidden">Qté</span>
                              <Input
                                type="number"
                                min="0"
                                step="1"
                                className="h-8 text-sm text-center border bg-background sm:border-0 sm:bg-transparent focus-visible:ring-1 focus-visible:ring-primary/40"
                                value={item.quantity}
                                onChange={(e) => updateEditItem(item.id, 'quantity', parseFloat(e.target.value) || 0)}
                              />
                            </div>
                            <div className="px-2">
                              <span className="block pl-1 text-[11px] font-medium uppercase text-muted-foreground sm:hidden">Prix unit.</span>
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                className="h-8 text-sm text-right border bg-background sm:border-0 sm:bg-transparent focus-visible:ring-1 focus-visible:ring-primary/40"
                                value={item.unitPrice}
                                onChange={(e) => updateEditItem(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                              />
                            </div>
                            <div className="px-2 pb-1.5 text-right sm:px-3 sm:pb-0">
                              <span className="block pl-1 text-[11px] font-medium uppercase text-muted-foreground sm:hidden">Total HT</span>
                              <span className="text-sm font-semibold text-foreground">{formatMADFull(item.total)}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="bg-muted/30 border-t border-border px-3 py-2 flex flex-wrap justify-between items-center gap-x-3 gap-y-1">
                      <span className="text-sm text-muted-foreground">
                        {editItems.length} article{editItems.length > 1 ? 's' : ''}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-muted-foreground">Sous-total HT :</span>
                        <span className="text-sm font-bold text-foreground">
                          {formatMADFull(editItemsSubtotal)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => {
                  setEditingDocument(null);
                  setIsDuplicating(false);
                  setEditFormData({});
                  setEditItems([]);
                }}>{t('texts.cancel')}</Button>
                <Button className="btn-primary-gradient" onClick={handleSaveDocument}>{t('texts.saveChanges')}</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deletingDocument} onOpenChange={(open) => !open && setDeletingDocument(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('texts.deleteDocument', { type: getDocumentTitle() })}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('texts.confirmDeleteDocBefore')} <strong>{getDocumentTitle()} #{deletingDocument?.id}</strong> {t('texts.confirmDeleteDocFor')} <strong>{deletingDocument?.supplier}</strong> ?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('texts.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteDocument}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t('texts.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Search, TrendingUp, FileText, Download, Users, Package, Receipt, FileCheck, Calculator, Trash2, Send, FileX, Eye, Edit, Check, FileSpreadsheet, ChevronDown, Printer, CheckSquare, ArrowRightLeft, Copy, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

import { cn, formatDate } from '@/lib/utils';
import { ToastAction } from '@/components/ui/toast';

import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatMADFull, VAT_RATE, calculateInvoiceTotals } from '@/lib/moroccan-utils';
import { ProductSearch } from '@/components/ui/product-search';
import { Product } from '@/lib/products';
import { useProducts } from '@/contexts/ProductsContext';
import { CurrencyDisplay } from '@/components/ui/CurrencyDisplay';
import { useContacts, UIContact } from '@/contexts/ContactsContext';
import { useSales } from '@/contexts/SalesContext';
import { useTreasury } from '@/contexts/TreasuryContext';
import { useCompany } from '@/contexts/CompanyContext';
import { useWarehouse } from '@/contexts/WarehouseContext';
import { useToast } from '@/hooks/use-toast';
import { generateDocumentNumber } from '@/lib/document-number-generator';
import {
  generateInvoicePDF,
  generateEstimatePDF,
  generateDeliveryNotePDF,
  generateCreditNotePDF,
  generateStatementPDF,
  generatePrelevementPDF,
  generateDocumentsListPDF,
  exportRelevePDF,
} from '@/lib/pdf-generator';
import { generatePDFBlobFromTemplate, createFallbackItems } from '@/lib/pdf-template-generator';
import {
  generateDocumentExcel,
  generateBulkDocumentsExcel,
} from '@/lib/excel-generator';
import { PrelevementForm } from '@/components/sales/PrelevementForm';
import {
  generateDocumentCSV,
  generateBulkDocumentsCSV,
} from '@/lib/csv-generator';
import { exportStyledExcel } from '@/lib/styled-export';

// Local interfaces removed in favor of imports from SalesContext
import { SalesDocument as ContextSalesDocument, SalesItem as ContextSalesItem } from '@/contexts/SalesContext';
type SalesDocument = ContextSalesDocument;
type SalesItem = ContextSalesItem;

// Mock data removed - all data now comes from database via SalesContext

export const Sales = () => {
  const { t } = useTranslation();
  const { clients, getClientById } = useContacts();
  const { products = [] } = useProducts();
  const { companyInfo } = useCompany();
  const { warehouses } = useWarehouse();
  const { toast } = useToast();
  const {
    invoices,
    estimates,
    deliveryNotes,
    allDeliveryNotes,
    divers,
    prelevements,
    creditNotes,
    isLoading: isLoadingSales,
    createInvoice,
    updateInvoice,
    deleteInvoice,
    createEstimate,
    updateEstimate,
    deleteEstimate,
    createDeliveryNote,
    updateDeliveryNote,
    deleteDeliveryNote,
    createDivers,
    updateDivers,
    deleteDivers,
    createPrelevement, // We actually only need deletePrelevement here for main logic, create is used in Form
    updatePrelevement,
    deletePrelevement,
    createCreditNote,
    updateCreditNote,
    deleteCreditNote,
    createInvoiceFromBLs,
  } = useSales();

  // Get bank accounts from Treasury context
  const { bankAccounts } = useTreasury();

  // Statements feature removed - no database table yet
  const [documentType, setDocumentType] = useState<'delivery_note' | 'divers' | 'invoice' | 'estimate' | 'credit_note' | 'statement' | 'prelevement'>('delivery_note');
  const [activeTab, setActiveTab] = useState<'delivery_note' | 'divers' | 'invoice' | 'estimate' | 'credit_note' | 'statement' | 'prelevement'>('delivery_note');
  const [formTaxEnabled, setFormTaxEnabled] = useState<boolean>(true); // Tax ON by default — user can disable
  const [items, setItems] = useState<SalesItem[]>([
    { id: '1', description: '', quantity: 1, unitPrice: 0, total: 0 },
  ]);
  const [formClient, setFormClient] = useState('');
  const [formWarehouse, setFormWarehouse] = useState('marrakech');
  const [formDate, setFormDate] = useState(new Date().toISOString().split('T')[0]);
  const [formPaymentMethod, setFormPaymentMethod] = useState<'cash' | 'check' | 'bank_transfer'>('cash');
  const [formBankAccount, setFormBankAccount] = useState('');
  const [formClientPoNumber, setFormClientPoNumber] = useState('');
  const [formDueDate, setFormDueDate] = useState('');
  const [formNote, setFormNote] = useState('');
  const [formDiscountType, setFormDiscountType] = useState<'percentage' | 'fixed'>('fixed');
  const [formDiscountValue, setFormDiscountValue] = useState<number>(0);
  const [formOriginalInvoice, setFormOriginalInvoice] = useState('');

  // Auto-populate credit note items when an original invoice is selected
  useEffect(() => {
    if (!formOriginalInvoice) return;
    const originalInv = invoices.find(inv => inv.id === formOriginalInvoice);
    if (!originalInv) return;

    // Populate client if not already set
    if (!formClient && originalInv.clientData?.id) {
      setFormClient(originalInv.clientData.id);
    }

    // Populate items from the original invoice
    if (originalInv.items && originalInv.items.length > 0) {
      setItems(originalInv.items.map((item, idx) => ({
        id: `cn-${idx}-${Date.now()}`,
        productId: item.productId || '',
        description: item.description || '',
        quantity: Number(item.quantity) || 1,
        unit: item.unit || '',
        unitPrice: Number(item.unitPrice) || 0,
        total: Number(item.total) || 0,
      })));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formOriginalInvoice, invoices]);

  const [selectedStatementDocs, setSelectedStatementDocs] = useState<Set<string>>(new Set());
  // Relevé filters
  const [stmtDateFrom, setStmtDateFrom] = useState('');
  const [stmtDateTo, setStmtDateTo] = useState('');
  const [stmtClientFilter, setStmtClientFilter] = useState('all');
  const [stmtTypeFilter, setStmtTypeFilter] = useState<'all' | 'debit' | 'credit'>('all');
  const [stmtClientOpen, setStmtClientOpen] = useState(false);
  const [stmtClientSearch, setStmtClientSearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedDocuments, setSelectedDocuments] = useState<Set<string>>(new Set());
  /* Duplicate declarations removed */

  const [viewingDocument, setViewingDocument] = useState<SalesDocument | null>(null);
  const [editingDocument, setEditingDocument] = useState<SalesDocument | null>(null);
  const [isDuplicating, setIsDuplicating] = useState<boolean>(false);
  const [editFormData, setEditFormData] = useState<Partial<SalesDocument>>({});
  const [editItems, setEditItems] = useState<SalesItem[]>([]);
  const [deletingDocument, setDeletingDocument] = useState<SalesDocument | null>(null);

  const [highlightedDocId, setHighlightedDocId] = useState<string | null>(null);

  // Tab State Control for Smart Redirection
  const [deliveryNoteTab, setDeliveryNoteTab] = useState("create");
  const [invoiceTab, setInvoiceTab] = useState("create");
  const [creditNoteTab, setCreditNoteTab] = useState("create");

  // Manual Document ID state
  const [manualDocumentId, setManualDocumentId] = useState('');
  const [isManualId, setIsManualId] = useState(false);

  // ── Créer Facture modal state ─────────────────────────────
  const [showCreateInvoiceModal, setShowCreateInvoiceModal] = useState(false);
  const [invoiceModalDate, setInvoiceModalDate] = useState(new Date().toISOString().split('T')[0]);
  const [invoiceModalDueDate, setInvoiceModalDueDate] = useState('');
  const [invoiceModalPaymentMethod, setInvoiceModalPaymentMethod] = useState<'cash' | 'check' | 'bank_transfer'>('cash');
  const [invoiceModalBankAccount, setInvoiceModalBankAccount] = useState('');
  const [invoiceModalNote, setInvoiceModalNote] = useState('');
  const [isCreatingInvoice, setIsCreatingInvoice] = useState(false);

  // Sync isManualId with company settings
  React.useEffect(() => {
    if (companyInfo?.autoNumberDocuments === false) {
      setIsManualId(true);
    } else {
      setIsManualId(false);
    }
  }, [companyInfo?.autoNumberDocuments]);


  // Helper to find linked document (BL <-> Invoice) based on naming convention
  const findLinkedDocument = (doc: SalesDocument): SalesDocument | undefined => {
    // 1. Try to match by explicit document ID (e.g., BL-123 <-> FC-123)
    let linked: SalesDocument | undefined;

    if (doc.type === 'delivery_note') {
      const idBase = doc.id.replace('BL-', '').replace('FC-', '');
      // Try finding Invoice with FC- prefix
      linked = invoices.find(inv => inv.id === `FC-${idBase}` || inv.documentId === `FC-${idBase}`);

      // Fallback: Check if there's an invoice explicitly linked in DB (if we had that field in frontend model)
      // Since we don't strictly have the new column in frontend types yet, trust the ID convention first
    } else if (doc.type === 'invoice') {
      const idBase = doc.id.replace('FC-', '').replace('BL-', '');
      linked = deliveryNotes.find(bl => bl.id === `BL-${idBase}` || bl.documentId === `BL-${idBase}`);
    }

    return linked;
  };

  /** Find credit note that was created from a given invoice */
  const findLinkedCreditNote = (invoice: SalesDocument): SalesDocument | undefined => {
    if (invoice.type !== 'invoice') return undefined;
    return creditNotes.find(cn => cn.originalInvoice === invoice.id || cn.originalInvoice === invoice.documentId);
  };

  /** Switch to credit_note tab and highlight the linked avoir */
  const handleSwitchToAvoir = (invoice: SalesDocument) => {
    const creditNote = findLinkedCreditNote(invoice);
    if (!creditNote) return;
    setActiveTab('credit_note');
    setDocumentType('credit_note');
    setCreditNoteTab('list');
    setSearchQuery(creditNote.id);
    setHighlightedDocId(creditNote.id);
    setTimeout(() => setHighlightedDocId(null), 2000);
    toast({
      title: "Avoir trouvé",
      description: `Navigué vers l'avoir ${creditNote.id}`,
      variant: "success",
    });
  };

  /** Find invoice that a credit note was generated from */
  const findLinkedInvoiceForCreditNote = (creditNote: SalesDocument): SalesDocument | undefined => {
    if (creditNote.type !== 'credit_note' || !creditNote.originalInvoice) return undefined;
    return invoices.find(inv => inv.id === creditNote.originalInvoice || inv.documentId === creditNote.originalInvoice);
  };

  /** Switch to invoice tab and highlight the original invoice */
  const handleSwitchToOriginalInvoice = (creditNote: SalesDocument) => {
    const invoice = findLinkedInvoiceForCreditNote(creditNote);
    if (!invoice) return;
    setActiveTab('invoice');
    setDocumentType('invoice');
    setInvoiceTab('list');
    setSearchQuery(invoice.id);
    setHighlightedDocId(invoice.id);
    setTimeout(() => setHighlightedDocId(null), 2000);
    toast({
      title: "Facture trouvée",
      description: `Navigué vers la facture ${invoice.id}`,
      variant: "success",
    });
  };

  /** Billing status badge — shown in BL list rows */
  const getBillingStatusBadge = (doc: SalesDocument) => {
    const billingStatus = doc.billing_status;
    if (billingStatus === 'invoiced') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
          <Receipt className="w-3 h-3" />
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

    // selectedDocuments holds document_id strings (e.g. "BL-04/26/0023")
    // but the backend expects internal database UUIDs (_internalId)
    const internalUUIDs = selectedDocIds
      .map(docId => deliveryNotes.find(bl => bl.id === docId)?._internalId)
      .filter((id): id is string => !!id);

    if (internalUUIDs.length === 0) return;

    setIsCreatingInvoice(true);
    try {
      await createInvoiceFromBLs({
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

  const handleSwitchView = (doc: SalesDocument) => {
    const linkedDoc = findLinkedDocument(doc);
    if (linkedDoc) {
      setActiveTab(linkedDoc.type);
      setDocumentType(linkedDoc.type);

      // Smart Redirection: Switch inner tab to list
      if (linkedDoc.type === 'delivery_note') {
        setDeliveryNoteTab('list');
      } else if (linkedDoc.type === 'invoice') {
        setInvoiceTab('list');
      }

      // Smart Redirection: Filter to show only this document
      setSearchQuery(linkedDoc.id);

      // Visual Highlight: Trigger glow effect
      setHighlightedDocId(linkedDoc.id);
      setTimeout(() => setHighlightedDocId(null), 2000); // Clear after animation

      toast({
        title: "Switched View",
        description: `Navigated to ${linkedDoc.type === 'invoice' ? 'Invoice' : 'Delivery Note'} ${linkedDoc.id}`,
        variant: "success",
      });
    } else {
      toast({
        title: "Not Found",
        description: "Linked document not found.",
        variant: "destructive"
      });
    }
  };

  // Helper to get current documents based on activeTab
  const getCurrentDocuments = (): SalesDocument[] => {
    switch (activeTab) {
      case 'delivery_note':
        return deliveryNotes;
      case 'divers':
        return divers;
      case 'invoice':
        return invoices;
      case 'estimate':
        return estimates;
      case 'credit_note':
        return creditNotes;
      case 'prelevement':
        return prelevements;
      case 'statement':
        return []; // Statements not implemented yet
      default:
        return [];
    }
  };

  const toggleDocumentSelection = (docId: string) => {
    const newSelected = new Set(selectedDocuments);
    if (newSelected.has(docId)) {
      newSelected.delete(docId);
    } else {
      newSelected.add(docId);
    }
    setSelectedDocuments(newSelected);
  };

  const handleDeleteDocument = (doc: SalesDocument) => {
    setDeletingDocument(doc);
  };

  const confirmDeleteDocument = async () => {
    if (!deletingDocument) return;

    const documentTypeNames: Record<string, string> = {
      'delivery_note': 'Delivery Note',
      'divers': 'Divers',
      'invoice': 'Invoice',
      'estimate': 'Estimate',
      'credit_note': 'Credit Note',
      'prelevement': 'Prélèvement',
      'statement': 'Statement',
    };

    try {
      // Delete from database (except statements which are mock)
      switch (deletingDocument.type) {
        case 'delivery_note':
          await deleteDeliveryNote(deletingDocument.id);
          break;
        case 'divers':
          await deleteDivers(deletingDocument.id);
          break;
        case 'invoice':
          await deleteInvoice(deletingDocument.id);
          break;
        case 'estimate':
          await deleteEstimate(deletingDocument.id);
          break;
        case 'credit_note':
          await deleteCreditNote(deletingDocument.id);
          break;
        case 'prelevement':
          await deletePrelevement(deletingDocument.id);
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
        title: 'Sélection multiple',
        description: 'Veuillez sélectionner un seul document à dupliquer pour pouvoir le modifier.',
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
          unitPrice: parseFloat(String(item.unitPrice || item.unit_price)) || 0,
          total: parseFloat(String(item.total)) || 0,
        }))
      : [{ id: `new-${Date.now()}`, description: '', quantity: 1, unitPrice: 0, total: 0 }];

    setEditItems(docItems);
    setEditFormData({
      client: doc.client,
      date: new Date().toISOString().split('T')[0],
      status: doc.type === 'invoice' || doc.type === 'estimate' ? 'draft' : 'pending',
      paymentMethod: doc.paymentMethod,
      taxEnabled: doc.taxEnabled,
      amount_paid: 0,
    });
  };

  const handleBulkDelete = async () => {
    if (selectedDocuments.size === 0) return;

    const documentTypeNames: Record<string, string> = {
      'delivery_note': 'Delivery Notes',
      'divers': 'Divers',
      'invoice': 'Invoices',
      'estimate': 'Estimates',
      'credit_note': 'Credit Notes',
      'prelevement': 'Prélèvements',
      'statement': 'Statements',
    };

    try {
      const documentsToDelete = getCurrentDocuments().filter(d => selectedDocuments.has(d.id));

      // Delete all selected documents
      await Promise.all(
        documentsToDelete.map(async (doc) => {
          switch (doc.type) {
            case 'delivery_note':
              await deleteDeliveryNote(doc.id);
              break;
            case 'divers':
              await deleteDivers(doc.id);
              break;
            case 'invoice':
              await deleteInvoice(doc.id);
              break;
            case 'estimate':
              await deleteEstimate(doc.id);
              break;
            case 'credit_note':
              await deleteCreditNote(doc.id);
              break;
            case 'prelevement':
              await deletePrelevement(doc.id);
              break;
            case 'statement':
              // Statements feature not implemented
              break;
              break;
          }
        })
      );

      const count = selectedDocuments.size;
      const docTypeName = documentTypeNames[activeTab] || 'Documents';
      setSelectedDocuments(new Set());

      toast({
        title: "Documents Deleted",
        description: `${count} ${docTypeName} have been deleted successfully.`,
        variant: "destructive",
      });
    } catch (error) {
      console.error('Error deleting documents:', error);
      // Error toast is handled by the context
    }
  };

  // Format document ID with French prefix based on document type
  const formatDocumentId = (id: string, docType: string): string => {
    // If ID already has a standard prefix (PREFIX-MM/YY/NNNN), return as is
    if (id.match(/^[A-Z]{2,3}-\d{2}\/\d{2}\/\d{4}$/)) {
      return id;
    }

    const prefixes: Record<string, string> = {
      invoice: 'FC',
      estimate: 'DV',
      delivery_note: 'BL',
      divers: 'BL',
      credit_note: 'AV',
      statement: 'RL',
    };

    // Replace English database prefixes with French ones for legacy support
    if (id.startsWith('INV-')) return id.replace('INV-', 'FC-');
    if (id.startsWith('EST-')) return id.replace('EST-', 'DV-');
    if (id.startsWith('DN-')) return id.replace('DN-', 'BL-');
    if (id.startsWith('DIV-')) return id.replace('DIV-', 'BL-');
    if (id.startsWith('CN-')) return id.replace('CN-', 'AV-');
    if (id.startsWith('ST-')) return id.replace('ST-', 'RL-');

    const prefix = prefixes[docType] || 'DOC';

    // If ID already has any uppercase prefix, return as is
    if (id.match(/^[A-Z]{2,4}-/)) {
      return id;
    }

    // Otherwise, add the prefix
    return `${prefix}-${id}`;
  };

  // Get client display name from document
  const getClientDisplayName = (doc: SalesDocument): string => {
    if (doc.clientData) {
      return doc.clientData.company || doc.clientData.name || doc.client || 'Unknown Client';
    }
    // Fallback: try to look up from contacts
    const client = clients.find(c => c.id === doc.client);
    return client ? (client.company || client.name) : doc.client || 'Unknown Client';
  };

  const handleViewDocument = (doc: SalesDocument) => {
    setViewingDocument(doc);
  };

  const handleEditDocument = (doc: SalesDocument) => {
    setEditingDocument(doc);
    // Load existing items for editing
    const docItems = Array.isArray(doc.items) && doc.items.length > 0
      ? doc.items.map(item => ({ ...item }))
      : [{ id: `new-${Date.now()}`, description: '', quantity: 1, unitPrice: 0, total: 0 }];
    setEditItems(docItems);
    setEditFormData({
      client: doc.client,
      date: doc.date,
      status: doc.status,
      paymentMethod: doc.paymentMethod,
      checkNumber: doc.checkNumber,
      taxEnabled: doc.taxEnabled,
    });
  };

  // ── Edit Items helpers ────────────────────────────────────────────────────
  const addEditItem = () => {
    setEditItems(prev => [
      ...prev,
      { id: `new-${Date.now()}`, description: '', quantity: 1, unitPrice: 0, total: 0 },
    ]);
  };

  const removeEditItem = (itemId: string) => {
    if (editItems.length <= 1) return;
    setEditItems(prev => prev.filter(item => item.id !== itemId));
  };

  const updateEditItem = (itemId: string, field: keyof SalesItem, value: string | number) => {
    setEditItems(prev =>
      prev.map(item => {
        if (item.id !== itemId) return item;
        const updated = { ...item, [field]: value };
        if (field === 'quantity' || field === 'unitPrice') {
          updated.total = Number(updated.quantity) * Number(updated.unitPrice);
        }
        return updated;
      })
    );
  };

  // Auto-fill from inventory product selection in edit modal
  const handleEditProductSelect = (itemId: string, product: Product | null) => {
    setEditItems(prev => prev.map(item => {
      if (item.id !== itemId) return item;
      if (product) {
        const qty = item.quantity || 1;
        return {
          ...item,
          productId: product.id,
          description: product.name,
          unitPrice: product.price,
          unit: product.unit || '',
          total: Math.round(qty * product.price * 100) / 100,
        };
      }
      return { ...item, productId: undefined };
    }));
  };

  const editItemsSubtotal = editItems.reduce((sum, item) => sum + (item.total || 0), 0);

  const handleSaveDocument = async () => {
    if (!editingDocument) return;

    // Validate items — at least one item with a description
    const validItems = editItems.filter(item => item.description.trim() !== '');
    if (validItems.length === 0) {
      toast({
        title: 'Items Required',
        description: 'Please add at least one item with a description.',
        variant: 'destructive',
      });
      return;
    }

    try {
      const resolvedPaymentMethod = editFormData.paymentMethod || editingDocument.paymentMethod;
      const updateData: Partial<SalesDocument> = {
        ...editFormData,
        items: validItems,
        checkNumber: resolvedPaymentMethod === 'check' ? editFormData.checkNumber : '',
      };

      // Add amount_paid for invoices
      if (editingDocument.type === 'invoice' && editFormData.amount_paid !== undefined) {
        updateData.amount_paid = editFormData.amount_paid;
      }

      // Update in database (except statements which are mock)
      if (isDuplicating) {
        const createData: Omit<SalesDocument, 'id' | 'type'> = {
          ...editingDocument,
          ...updateData,
          documentId: '',
          status: updateData.status || 'draft',
          invoice_id: null,
          linked_bls: [],
          billing_status: 'not_invoiced',
        };

        if (!updateData.amount_paid) createData.amount_paid = 0;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        delete (createData as any)._internalId;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        delete (createData as any).id;

        switch (editingDocument.type) {
          case 'delivery_note':
            await createDeliveryNote(createData);
            break;
          case 'divers':
            await createDivers(createData);
            break;
          case 'invoice':
            await createInvoice(createData);
            break;
          case 'estimate':
            await createEstimate(createData);
            break;
          case 'credit_note':
            await createCreditNote(createData);
            break;
          case 'prelevement':
            await createPrelevement(createData);
            break;
        }

        toast({
          title: t('documents.documentsDuplicated') || 'Document Duplicated',
          description: t('documents.duplicatedSuccessfully') || 'Successfully duplicated the document.',
          variant: 'success',
        });
        setSelectedDocuments(new Set());
      } else {
        switch (editingDocument.type) {
          case 'delivery_note':
            await updateDeliveryNote(editingDocument.id, updateData);
            break;
          case 'divers':
            await updateDivers(editingDocument.id, updateData);
            break;
          case 'invoice':
            await updateInvoice(editingDocument.id, updateData);
            break;
          case 'estimate':
            await updateEstimate(editingDocument.id, updateData);
            break;
          case 'credit_note':
            await updateCreditNote(editingDocument.id, updateData);
            break;
          case 'statement':
            // Statements feature not implemented
            break;
        }
      }

      setEditingDocument(null);
      setIsDuplicating(false);
      setEditFormData({});
      setEditItems([]);
    } catch (error) {
      console.error('Error updating document:', error);
      // Error toast is handled by the context
    }
  };

  const handleDownloadPDF = async (doc: SalesDocument) => {
    try {
      const docType = doc.type || activeTab;

      // If clientData is missing, try to find it from CRM using client ID
      const docWithClientData = { ...doc };
      if (!docWithClientData.clientData && docWithClientData.client) {
        console.log('Looking up client:', docWithClientData.client);
        console.log('Available clients:', clients.length);
        // Try to find client by ID (client field stores the UUID)
        const foundClient = clients.find(c => c.id === docWithClientData.client);
        if (foundClient) {
          console.log('Found client:', foundClient.company || foundClient.name);
          docWithClientData.clientData = foundClient;
        } else {
          console.warn('Client not found in CRM. Client ID:', docWithClientData.client);
        }
      } else if (docWithClientData.clientData) {
        console.log('Client data already present:', docWithClientData.clientData.company || docWithClientData.clientData.name);
      }

      // Prepare document data with items if available
      const docWithItems = {
        ...docWithClientData,
        items: docWithClientData.items || (typeof docWithClientData.items === 'number' ? docWithClientData.items : 0),
      };

      console.log('Passing to PDF generator:', {
        hasClientData: !!docWithItems.clientData,
        clientDataName: docWithItems.clientData?.company || docWithItems.clientData?.name,
        clientField: docWithItems.client
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const d = docWithItems as any;
      switch (docType) {
        case 'invoice':
          await generateInvoicePDF({ ...d, companyInfo, linkedBLs: d.linked_bls });
          break;
        case 'estimate':
          await generateEstimatePDF({ ...d, companyInfo });
          break;
        case 'delivery_note':
          await generateDeliveryNotePDF({ ...d, companyInfo });
          break;
        case 'divers':
          await generateDeliveryNotePDF({ ...d, type: 'divers', companyInfo });
          break;
        case 'prelevement':
          await generatePrelevementPDF({ ...d, companyInfo });
          break;
        case 'credit_note':
          await generateCreditNotePDF({ ...d, companyInfo, originalInvoice: d.originalInvoice || d.original_invoice });
          break;
        case 'statement':
          generateStatementPDF(doc);
          break;
      }
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Error generating PDF. Please check the console for details.');
    }
  };

  const handlePrintPDF = async (doc: SalesDocument) => {
    try {
      const docType = doc.type || activeTab;

      const docWithClientData = { ...doc };
      if (!docWithClientData.clientData && docWithClientData.client) {
        const foundClient = clients.find(c => c.id === docWithClientData.client);
        if (foundClient) {
          docWithClientData.clientData = foundClient;
        }
      }

      const rawItems = Array.isArray(docWithClientData.items) ? docWithClientData.items : [];
      const items = rawItems.length > 0
        ? rawItems
        : createFallbackItems(
            typeof docWithClientData.items === 'number' ? docWithClientData.items : 0,
            docWithClientData.total
          );

      // Use docType directly as 'divers' is explicitly supported
      const pdfType = docType;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const dPrint = docWithClientData as any;
      const blob = await generatePDFBlobFromTemplate({
        type: pdfType as Parameters<typeof generatePDFBlobFromTemplate>[0]['type'],
        documentId: dPrint.id,
        date: dPrint.date,
        client: dPrint.client,
        clientData: dPrint.clientData,
        items,
        paymentMethod: dPrint.paymentMethod,
        dueDate: dPrint.dueDate,
        note: dPrint.note,
        taxEnabled: dPrint.taxEnabled,
        clientPoNumber: dPrint.clientPoNumber,
        linkedBLs: dPrint.linked_bls,
        companyInfo: dPrint.companyInfo ?? companyInfo,
        discountType: dPrint.discountType,
        discountValue: dPrint.discountValue,
        originalInvoice: dPrint.originalInvoice || dPrint.original_invoice,
      });

      const url = URL.createObjectURL(blob);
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
        link.download = `${pdfType}_${docWithClientData.id}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toast({
          title: "PDF Ready",
          description: "PDF downloaded. Please open and print manually.",
        });
      }
    } catch (error) {
      console.error('Error printing PDF:', error);
      toast({
        title: "Print Error",
        description: "Error generating PDF for printing. Please try downloading instead.",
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

      // Title mapping
      const titleKeys: Record<string, string> = {
        'delivery_note': 'documents.allDeliveryNotes',
        'divers': 'documents.allBo',
        'invoice': 'documents.allInvoices',
        'estimate': 'documents.allEstimates',
        'credit_note': 'documents.allCreditNotes',
        'prelevement': 'documents.allPrelevements',
      };

      const titleKey = titleKeys[activeTab] || 'documents.documentList';

      // Map documents to the format expected by the generator
      const formattedDocs = documentsToExport.map(doc => ({
        date: doc.date || new Date().toISOString(),
        number: doc.id || 'DOC-0000',
        // Resolve client name using helper
        tier: getClientDisplayName(doc),
        itemsCount: Array.isArray(doc.items) ? doc.items.length : (typeof doc.items === 'number' ? doc.items : 0),
        total: doc.total || 0,
        status: doc.status || 'pending'
      }));

      // Generate the list PDF
      await generateDocumentsListPDF(
        formattedDocs,
        {
          title: t(titleKey, { defaultValue: 'Document List' }),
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

  const handleBulkExportCSV = () => {
    const currentDocuments = getCurrentDocuments();
    const documentsToExport = currentDocuments
      .filter(doc => selectedDocuments.has(doc.id))
      .map(doc => ({
        id: doc.id,
        client: doc.client,
        supplier: (doc as SalesDocument & { supplier?: string }).supplier,
        date: doc.date,
        items: typeof doc.items === 'number' ? doc.items : (Array.isArray(doc.items) ? doc.items.length : 0),
        total: doc.total,
        paymentMethod: doc.paymentMethod as string,
        status: doc.status,
        type: doc.type
      }));
    generateBulkDocumentsCSV(documentsToExport, documentType);
  };

  const handleBulkExportExcel = async () => {
    try {
      const currentDocuments = getCurrentDocuments();
      const documentsToExport = currentDocuments.filter(doc => selectedDocuments.has(doc.id));

      if (documentsToExport.length === 0) return;

      const titleMap: Record<string, string> = {
        'delivery_note': t('documents.deliveryNote'),
        'divers': t('documents.divers'),
        'invoice': t('documents.invoice'),
        'estimate': t('documents.estimate'),
        'credit_note': t('documents.creditNote'),
        'prelevement': t('documents.prelevement'),
      };

      await exportStyledExcel({
        title: titleMap[activeTab] || 'Documents',
        type: 'sales',
        items: documentsToExport.map(doc => ({
          date: doc.date,
          number: doc.id,
          entity: getClientDisplayName(doc),
          total: doc.total,
          paid: doc.amount_paid || 0,
          balance: doc.total - (doc.amount_paid || 0),
          status: doc.status
        }))
      });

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

  const handleDownloadExcel = (doc: SalesDocument) => {
    const docType = doc.type || activeTab;
    const itemsCount = Array.isArray(doc.items) ? doc.items.length : (doc.items || 0);
    generateDocumentExcel({ ...doc, items: itemsCount }, docType);
  };

  const handleDownloadCSV = (doc: SalesDocument) => {
    const docType = doc.type || activeTab;
    const itemsCount = Array.isArray(doc.items) ? doc.items.length : (doc.items || 0);
    generateDocumentCSV({ ...doc, items: itemsCount }, docType);
  };


  const handleTabChange = (value: string) => {
    const tabValue = value as 'delivery_note' | 'divers' | 'invoice' | 'estimate' | 'credit_note' | 'statement';
    setActiveTab(tabValue);
    setDocumentType(tabValue);
    setSelectedDocuments(new Set()); // Clear selection when switching tabs
    setFormTaxEnabled(true); // Reset tax toggle to ON (default) when switching tabs
  };

  const addItem = () => {
    setItems([...items, { id: Date.now().toString(), description: '', quantity: 1, unit: '', unitPrice: 0, total: 0 }]);
  };

  const removeItem = (id: string) => {
    if (items.length > 1) {
      setItems(items.filter(item => item.id !== id));
    }
  };

  const updateItem = (id: string, field: keyof SalesItem, value: string | number) => {
    setItems(items.map(item => {
      if (item.id === id) {
        const updated = { ...item, [field]: value };
        // Round to 2 decimal places to avoid floating point precision issues
        updated.total = Math.round((updated.quantity * updated.unitPrice) * 100) / 100;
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
            unit: product.unit || '',   // ← auto-fill unit from product catalogue
          };
          // Round to 2 decimal places to avoid floating point precision issues
          updated.total = Math.round((updated.quantity * updated.unitPrice) * 100) / 100;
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
    <div className="space-y-3 overflow-visible">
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
            <Select value={formDiscountType} onValueChange={(val) => setFormDiscountType(val as 'percentage' | 'fixed')}>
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
            <span className="text-muted-foreground flex-shrink-0">{t('documents.vat')} ({VAT_RATE * 100}%)</span>
            <span className="font-medium break-words overflow-visible whitespace-normal text-right min-w-0">
              <CurrencyDisplay amount={totals.vat} />
            </span>
          </div>
          <div className="flex justify-between py-3 text-lg gap-4 overflow-visible">
            <span className="font-semibold text-foreground flex-shrink-0">{t('documents.totalTTC')}</span>
            <span className="font-heading font-bold text-primary break-words overflow-visible whitespace-normal text-right min-w-0">
              <CurrencyDisplay amount={totals.total} />
            </span>
          </div>
        </>
      )}
      {!showTax && (
        <div className="flex justify-between py-3 text-lg gap-4 overflow-visible">
          <span className="font-semibold text-foreground flex-shrink-0">{t('documents.total')}</span>
          <span className="font-heading font-bold text-primary break-words overflow-visible whitespace-normal text-right min-w-0">
            <CurrencyDisplay amount={totals.subtotal} />
          </span>
        </div>
      )}
    </div>
  );

  const handleCreateDocument = async () => {
    if (items.length === 0 || items.every(item => !item.description || item.quantity === 0 || item.unitPrice === 0)) {
      alert('Please add at least one valid line item before creating the document.');
      return;
    }

    if (!formClient) {
      alert('Please select a client.');
      return;
    }

    // Get full client data from CRM
    const clientData = getClientById(formClient);
    if (!clientData) {
      alert('Client not found. Please select a valid client.');
      return;
    }

    // Generate unique document number using client-side generator with all existing documents
    // This ensures uniqueness by checking against all documents in state
    const allExistingDocuments = [
      ...allDeliveryNotes,
      ...invoices,
      ...estimates,
      ...creditNotes,
    ];

    let documentNumber: string | undefined;

    // Use manual document ID if provided
    if (isManualId) {
      if (!manualDocumentId.trim()) {
        toast({
          title: "Error",
          description: t('documents.enterDocumentNumber'),
          variant: "destructive",
        });
        return;
      }

      // Check for uniqueness
      const idExists = allExistingDocuments.some(doc => doc.id === manualDocumentId.trim() || doc.documentId === manualDocumentId.trim());
      if (idExists) {
        toast({
          title: "Error",
          description: t('documents.idAlreadyExists'),
          variant: "destructive",
        });
        return;
      }

      documentNumber = manualDocumentId.trim();
    } else {
      // Auto-generation handled by backend
      documentNumber = undefined;
    }

    // Calculate total based on document type and tax settings
    let documentTotal: number;
    if (documentType === 'invoice' || documentType === 'estimate') {
      documentTotal = totals.total; // Always includes tax
    } else if (documentType === 'divers' || documentType === 'delivery_note') {
      documentTotal = formTaxEnabled ? totals.total : totals.subtotal; // Tax optional
    } else {
      documentTotal = totals.subtotal; // No tax
    }

    try {
      const newDocumentData: Record<string, unknown> = {
        documentId: documentNumber,
        client: clientData.id,
        clientData: {
          id: clientData.id,
          name: clientData.name,
          company: clientData.company || '',
          email: clientData.email || '',
          phone: clientData.phone || '',
          // Use UIContact properties
          city: clientData.city || '',
          address: clientData.address || '',
          ice: clientData.ice || '',
          ifNumber: clientData.ifNumber || '',
          rc: clientData.rc || '',
          status: clientData.status || 'active',
          totalTransactions: clientData.totalTransactions || 0,
        },
        date: formDate,
        items: items.map(item => ({
          id: item.id,
          productId: item.productId,
          description: item.description,
          quantity: item.quantity,
          unit: item.unit || undefined,
          unitPrice: item.unitPrice,
          total: item.total,
        })),
        total: documentTotal,
        status: 'draft',
        paymentMethod: (documentType === 'invoice' || documentType === 'delivery_note') ? formPaymentMethod : undefined,
        bankAccountId: ((documentType === 'invoice' || documentType === 'delivery_note') && formBankAccount && formPaymentMethod !== 'cash') ? formBankAccount : undefined,
        paymentWarehouseId: ((documentType === 'invoice' || documentType === 'delivery_note') && formWarehouse && formPaymentMethod === 'cash') ? formWarehouse : undefined,
        dueDate: formDueDate || undefined,
        note: formNote || undefined,
        taxEnabled: (documentType === 'divers' || documentType === 'delivery_note') ? formTaxEnabled : undefined,
        discountType: formDiscountType,
        discountValue: formDiscountValue || 0,
        clientPoNumber: (documentType === 'delivery_note' || documentType === 'divers') ? (formClientPoNumber || undefined) : undefined,
        warehouseId: formWarehouse,
        originalInvoice: documentType === 'credit_note' ? (formOriginalInvoice || undefined) : undefined,
      };

      // Create in database (except statements which are mock)
      let createdDoc: SalesDocument | undefined;
      switch (documentType) {
        case 'delivery_note':
          createdDoc = await createDeliveryNote(newDocumentData);
          break;
        case 'divers':
          createdDoc = await createDivers(newDocumentData);
          break;
        case 'invoice':
          createdDoc = await createInvoice(newDocumentData);
          break;
        case 'estimate':
          createdDoc = await createEstimate(newDocumentData);
          break;
        case 'credit_note':
          createdDoc = await createCreditNote(newDocumentData);
          break;
        case 'statement':
          // Statements feature not implemented yet
          toast({
            title: t('common.featureNotAvailable'),
            description: t('documents.statementsFeatureSoon'),
            variant: "destructive",
          });
          break;
      }

      // If document was auto-generated by backend, update documentNumber for the success message
      if (!documentNumber && createdDoc) {
        documentNumber = createdDoc.document_id || createdDoc.documentId || createdDoc.id;
      }

      // Reset form
      setItems([{ id: '1', description: '', quantity: 1, unitPrice: 0, total: 0 }]);
      setFormClient('');
      setFormDate(new Date().toISOString().split('T')[0]);
      setFormPaymentMethod('cash');
      setFormBankAccount('');
      setFormClientPoNumber('');
      setFormDueDate('');
      setFormNote('');
      setFormTaxEnabled(true);
      setIsManualId(false);
      setManualDocumentId('');

      const documentTypeNames: Record<string, string> = {
        'delivery_note': 'Delivery Note',
        'divers': 'Divers',
        'invoice': 'Invoice',
        'estimate': 'Estimate',
        'credit_note': 'Credit Note',
        'statement': 'Statement',
      };

      toast({
        title: "Document Created",
        description: `${documentTypeNames[documentType] || 'Document'} "${documentNumber}" has been created successfully.`,
        variant: "success",
      });
    } catch (error) {
      console.error('Error creating document:', error);

      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      // Check if it's a stock validation error
      if (errorMessage.includes('Insufficient stock')) {
        toast({
          title: "Stock Validation Error",
          description: errorMessage,
          variant: "destructive",
          duration: Infinity, // Persistent
          action: <ToastAction altText="OK">OK</ToastAction>,
        });
      } else {
        toast({
          title: "Error",
          description: `Failed to create document: ${errorMessage}`,
          variant: "destructive",
        });
      }
    }
  };

  const handlePreviewPDF = async () => {
    if (!formClient) {
      alert('Please select a client.');
      return;
    }

    // Get full client data from CRM
    const clientData = getClientById(formClient);

    // Calculate total based on document type and tax settings
    let previewTotal: number;
    if (documentType === 'invoice' || documentType === 'estimate') {
      previewTotal = totals.total; // Always includes tax
    } else if (documentType === 'divers' || documentType === 'delivery_note') {
      previewTotal = formTaxEnabled ? totals.total : totals.subtotal; // Tax optional
    } else {
      previewTotal = totals.subtotal; // No tax
    }

    const previewDocument: SalesDocument = {
      id: 'PREVIEW',
      documentId: 'PREVIEW',
      client: clientData?.company || clientData?.name || formClient,
      clientData: clientData,
      date: formDate,
      discountType: formDiscountType,
      discountValue: formDiscountValue,
      items: items,
      total: previewTotal,
      status: 'draft',
      type: documentType,
      paymentMethod: documentType === 'invoice' ? formPaymentMethod : undefined,
      dueDate: formDueDate || undefined,
      note: formNote || undefined,
      taxEnabled: (documentType === 'divers' || documentType === 'delivery_note') ? formTaxEnabled : undefined,
      clientPoNumber: (documentType === 'delivery_note' || documentType === 'divers') ? (formClientPoNumber || undefined) : undefined,
    };

    await handleDownloadPDF(previewDocument);
  };

  const getDocumentTitle = () => {
    switch (documentType) {
      case 'delivery_note': return t('documents.deliveryNote');
      case 'divers': return t('documents.divers');
      case 'invoice': return t('documents.invoice');
      case 'estimate': return t('documents.estimate');
      case 'credit_note': return t('documents.creditNote');
      case 'statement': return t('documents.statement');
    }
  };

  const getDocumentIcon = () => {
    switch (documentType) {
      case 'delivery_note': return <Package className="w-5 h-5 text-primary" />;
      case 'divers': return <FileText className="w-5 h-5 text-primary" />;
      case 'invoice': return <Receipt className="w-5 h-5 text-primary" />;
      case 'estimate': return <FileText className="w-5 h-5 text-primary" />;
      case 'credit_note': return <FileX className="w-5 h-5 text-primary" />;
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
    const dot = (dotCls: string, bgCls: string, label: string) => (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${bgCls}`}>
        <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${dotCls}`} />
        {label}
      </span>
    );

    switch (status) {
      case 'paid':      return dot('bg-emerald-500', 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800', t('status.paid'));
      case 'delivered': return dot('bg-emerald-500', 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800', t('status.delivered'));
      case 'approved':  return dot('bg-emerald-500', 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800', t('status.approved'));
      case 'received':  return dot('bg-emerald-500', 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800', t('status.received'));
      case 'current':   return dot('bg-emerald-500', 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800', t('status.current'));
      case 'accepted':  return dot('bg-emerald-500', 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800', t('status.accepted'));

      case 'pending': return dot('bg-amber-500', 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800', t('status.pending'));
      case 'draft':   return dot('bg-amber-500', 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800', t('status.draft'));

      case 'in_transit': return dot('bg-sky-500', 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800', t('status.inTransit'));
      case 'sent':       return dot('bg-sky-500', 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800', t('status.sent'));
      case 'shipped':    return dot('bg-sky-500', 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800', t('status.shipped'));

      case 'overdue':   return dot('bg-red-500', 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800', t('status.overdue'));
      case 'cancelled': return dot('bg-red-500', 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800', t('status.cancelled'));
      case 'expired':   return dot('bg-red-500', 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800', t('status.expired'));

      default: return dot('bg-slate-400', 'text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700', formatStatus(status));
    }
  };

  const getAvailableStatuses = (docType: string): string[] => {
    switch (docType) {
      case 'delivery_note':
        return ['pending', 'in_transit', 'delivered', 'cancelled'];
      case 'divers':
        return ['draft', 'sent', 'delivered', 'cancelled'];
      case 'invoice':
        return ['draft', 'pending', 'paid', 'overdue', 'cancelled'];
      case 'estimate':
        return ['draft', 'sent', 'accepted', 'expired', 'cancelled'];
      case 'credit_note':
        return ['draft', 'pending', 'approved', 'cancelled'];
      case 'prelevement':
        return ['draft', 'generated', 'cancelled'];
      case 'statement':
        return ['draft', 'current', 'overdue', 'paid'];
      default:
        return [];
    }
  };

  const handleStatusChange = async (docId: string, newStatus: string, docType: string) => {
    try {
      const updateData = { status: newStatus };

      switch (docType) {
        case 'delivery_note':
          await updateDeliveryNote(docId, updateData);
          break;
        case 'divers':
          await updateDivers(docId, updateData);
          break;
        case 'invoice':
          await updateInvoice(docId, updateData);
          break;
        case 'estimate':
          await updateEstimate(docId, updateData);
          break;
        case 'credit_note':
          await updateCreditNote(docId, updateData);
          break;
        case 'prelevement':
          await updatePrelevement(docId, updateData);
          break;
        case 'statement':
          // Statements feature not implemented
          break;
      }
    } catch (error) {
      console.error('Error updating status:', error);
      // Error toast is handled by the context
    }
  };

  const renderStatusSelect = (doc: SalesDocument) => {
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

  const filteredDocuments = getCurrentDocuments().filter(doc => {
    const matchesSearch = doc.client.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.id.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || doc.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const toggleSelectAll = () => {
    if (selectedDocuments.size === filteredDocuments.length) {
      setSelectedDocuments(new Set());
    } else {
      setSelectedDocuments(new Set(filteredDocuments.map(doc => doc.id)));
    }
  };

  const handleStatementDocSelection = (docId: string) => {
    const newSelected = new Set(selectedStatementDocs);
    if (newSelected.has(docId)) {
      newSelected.delete(docId);
    } else {
      newSelected.add(docId);
    }
    setSelectedStatementDocs(newSelected);
  };

  const toggleSelectAllStatementDocs = () => {
    if (filteredStatementInvoices.length === 0) return;
    const allSelected = filteredStatementInvoices.every(inv => selectedStatementDocs.has(inv.id));
    if (allSelected) {
      setSelectedStatementDocs(new Set());
    } else {
      setSelectedStatementDocs(new Set(filteredStatementInvoices.map(inv => inv.id)));
    }
  };

  const handleExportSelected = () => {
    if (selectedStatementDocs.size === 0) return;
    const selectedInvoices = filteredStatementInvoices.filter(inv => selectedStatementDocs.has(inv.id));
    exportStyledExcel({
      title: 'Relevé des Ventes',
      type: 'sales',
      items: selectedInvoices.map(inv => ({
        date: inv.date,
        number: inv.id,
        entity: inv.client,
        total: inv.total,
        paid: inv.status === 'paid' ? inv.total : (inv.amount_paid || 0),
        balance: inv.status === 'paid' ? 0 : (inv.total - (inv.amount_paid || 0)),
        status: inv.status
      }))
    });
  };

  const handleExportStatementPDF = () => {
    if (selectedStatementDocs.size === 0) return;
    const selectedInvoices = filteredStatementInvoices.filter(inv => selectedStatementDocs.has(inv.id));
    const clientName = stmtClientFilter !== 'all' ? stmtClientFilter : undefined;
    const clientData = selectedInvoices.find(inv => inv.clientData)?.clientData;
    exportRelevePDF({
      invoices: selectedInvoices.map(inv => ({
        id: inv.id,
        date: inv.date,
        total: inv.total,
        subtotal: inv.subtotal,
        amount_paid: inv.status === 'paid' ? inv.total : (inv.amount_paid || 0),
        status: inv.status,
        client: inv.client,
        clientData: inv.clientData,
      })),
      clientName,
      clientData,
      companyInfo: companyInfo ?? undefined,
    });
  };

  // ── Avoir-aware invoice dataset (used by relevé + stats) ─────────────────
  // Exclude invoices replaced by an avoir, then add the avoirs as paid entries
  const invoicesForStats = useMemo(() => {
    const invoicesWithoutAvoirs = invoices.filter(inv => !findLinkedCreditNote(inv));
    const linkedAvoirs = creditNotes.filter(cn => cn.originalInvoice && cn.status !== 'cancelled');
    return [
      ...invoicesWithoutAvoirs,
      ...linkedAvoirs.map(cn => {
        const origInv = invoices.find(inv => inv.id === cn.originalInvoice || inv.documentId === cn.originalInvoice);
        return { ...cn, type: 'invoice' as const, status: 'paid' as const, paymentMethod: origInv?.paymentMethod || 'cash' };
      }),
    ];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoices, creditNotes]);

  // ── Relevé filtered list ─────────────────────────────────────────────────
  const filteredStatementInvoices = useMemo(() => {
    return invoicesForStats
      .filter(inv => {
        if (stmtClientFilter !== 'all' && inv.client !== stmtClientFilter) return false;
        if (stmtDateFrom && inv.date < stmtDateFrom) return false;
        if (stmtDateTo && inv.date > stmtDateTo) return false;
        const paid = inv.amount_paid || 0;
        if (stmtTypeFilter === 'debit') return (inv.total - paid) > 0;
        if (stmtTypeFilter === 'credit') return paid > 0;
        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [invoicesForStats, stmtClientFilter, stmtDateFrom, stmtDateTo, stmtTypeFilter]);

  const statementClients = useMemo(() => {
    const seen = new Set<string>();
    return invoicesForStats
      .map(inv => ({ name: inv.client, data: inv.clientData }))
      .filter(c => { if (!c.name || seen.has(c.name)) return false; seen.add(c.name); return true; });
  }, [invoicesForStats]);

  const totalRevenue = [...invoicesForStats, ...deliveryNotes].reduce((sum, o) => {
    const amount = typeof o.total === 'number' ? o.total : parseFloat(String(o.total)) || 0;
    return sum + amount;
  }, 0);

  const pendingRevenue = invoicesForStats
    .filter(o => o.status !== 'paid')
    .reduce((sum, o) => {
      const amount = typeof o.total === 'number' ? o.total : parseFloat(String(o.total)) || 0;
      return sum + amount;
    }, 0);

  // Invoice Statistics Calculations (uses invoicesForStats defined above)
  const invoiceStats = {
    totalInvoices: invoicesForStats.length,
    paidInvoices: invoicesForStats.filter(inv => inv.status === 'paid').length,
    unpaidInvoices: invoicesForStats.filter(inv => inv.status !== 'paid' && inv.status !== 'cancelled').length,
    overdueInvoices: invoicesForStats.filter(inv => inv.status === 'overdue').length,
    draftInvoices: invoicesForStats.filter(inv => inv.status === 'draft').length,
    cancelledInvoices: invoicesForStats.filter(inv => inv.status === 'cancelled').length,
    totalAmount: invoicesForStats.reduce((sum, inv) => sum + (Number(inv.total) || 0), 0),
    paidAmount: invoicesForStats.filter(inv => inv.status === 'paid').reduce((sum, inv) => sum + (Number(inv.total) || 0), 0),
    unpaidAmount: invoicesForStats.filter(inv => inv.status !== 'paid' && inv.status !== 'cancelled').reduce((sum, inv) => sum + (Number(inv.total) || 0), 0),
    overdueAmount: invoicesForStats.filter(inv => inv.status === 'overdue').reduce((sum, inv) => sum + (Number(inv.total) || 0), 0),
    paymentMethodBreakdown: {
      cash: invoicesForStats.filter(inv => inv.paymentMethod === 'cash').reduce((sum, inv) => sum + (Number(inv.total) || 0), 0),
      check: invoicesForStats.filter(inv => inv.paymentMethod === 'check').reduce((sum, inv) => sum + (Number(inv.total) || 0), 0),
      bank_transfer: invoicesForStats.filter(inv => inv.paymentMethod === 'bank_transfer').reduce((sum, inv) => sum + (Number(inv.total) || 0), 0),
    },
    clientBreakdown: invoicesForStats.reduce((acc, inv) => {
      const client = inv.client;
      if (!acc[client]) {
        acc[client] = { total: 0, paid: 0, unpaid: 0, count: 0, paidCount: 0, unpaidCount: 0 };
      }
      acc[client].total += (Number(inv.total) || 0);
      acc[client].count += 1;
      if (inv.status === 'paid') {
        acc[client].paid += (Number(inv.total) || 0);
        acc[client].paidCount += 1;
      } else if (inv.status !== 'cancelled') {
        acc[client].unpaid += (Number(inv.total) || 0);
        acc[client].unpaidCount += 1;
      }
      return acc;
    }, {} as Record<string, { total: number; paid: number; unpaid: number; count: number; paidCount: number; unpaidCount: number }>),
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">{t('sales.title')}</h1>
          <p className="text-muted-foreground">{t('sales.description')}</p>
        </div>
        <div className="flex gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2">
                <Download className="w-4 h-4" />
                {t('common.export')}
                <ChevronDown className="w-3 h-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={async () => {
                try {
                  const token = localStorage.getItem('auth_token');
                  if (!token) {
                    toast({ title: 'Error', description: 'Authentication required', variant: 'destructive' });
                    return;
                  }

                  // Map activeTab to report type
                  const docType = activeTab === 'invoice' ? 'sales-invoice' :
                    activeTab === 'estimate' ? 'sales-estimate' :
                      activeTab === 'delivery_note' ? 'sales-delivery_note' :
                        activeTab === 'divers' ? 'sales-divers' :
                          activeTab === 'credit_note' ? 'sales-credit_note' : 'sales-invoice';

                  const res = await fetch(`/api/reports/export?type=${docType}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                  });

                  if (!res.ok) throw new Error('Export failed');

                  const blob = await res.blob();
                  const url = window.URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${docType}_Report_${new Date().toISOString().split('T')[0]}.xlsx`;
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                  window.URL.revokeObjectURL(url);

                  toast({ title: 'Success', description: 'Report downloaded successfully', variant: 'success' });
                } catch (e) {
                  console.error(e);
                  toast({ title: 'Error', description: 'Failed to download report', variant: 'destructive' });
                }
              }}>
                <FileSpreadsheet className="w-4 h-4 mr-2 text-primary" />
                Styled Export (Beta)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1 — Monthly Revenue (emerald) */}
        <div className="relative rounded-xl border border-border/80 bg-card p-5 shadow-sm hover:shadow-md transition-all duration-200 hover:border-emerald-200/70 dark:hover:border-emerald-800/40 group">
          <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-emerald-500 rounded-l-xl" />
          <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-emerald-500/[0.04] to-transparent pointer-events-none" />
          <div className="flex items-center gap-3 pl-2">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 group-hover:bg-emerald-500/[0.15] transition-colors shrink-0">
              <TrendingUp className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xl sm:text-2xl font-heading font-bold text-foreground break-words overflow-visible whitespace-normal leading-tight">
                {formatMADFull(
                  [...invoices]
                    .filter(inv => {
                      const invDate = new Date(inv.date);
                      const now = new Date();
                      return invDate.getMonth() === now.getMonth() && invDate.getFullYear() === now.getFullYear();
                    })
                    .reduce((sum, o) => {
                      const amount = typeof o.total === 'number' ? o.total : parseFloat(String(o.total)) || 0;
                      return sum + amount;
                    }, 0)
                )}
              </p>
              <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground line-clamp-1" title={t('sales.monthlyRevenue')}>{t('sales.monthlyRevenue')}</p>
            </div>
          </div>

          {/* Warehouse Breakdown Tooltip/Dropdown */}
          <div className="absolute top-full left-0 mt-2 w-64 bg-popover text-popover-foreground rounded-lg shadow-lg border border-border p-3 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
            <p className="text-xs font-semibold mb-2 pb-1 border-b border-border">Répartition par Ville</p>
            <div className="space-y-1">
              {Object.entries(
                [...invoices]
                  .filter(inv => {
                    const invDate = new Date(inv.date);
                    const now = new Date();
                    return invDate.getMonth() === now.getMonth() && invDate.getFullYear() === now.getFullYear();
                  })
                  .reduce((acc, inv) => {
                    // Get city from client data or fallback to 'Unknown'
                    const city = inv.clientData?.city ||
                      (clients.find(c => c.id === inv.client)?.city) ||
                      'Autre';
                    // Normalize city name matching warehouse logic if possible
                    const normalizedCity = city.trim();

                    acc[normalizedCity] = (acc[normalizedCity] || 0) + (Number(inv.total) || 0);
                    return acc;
                  }, {} as Record<string, number>)
              ).map(([city, amount]) => (
                <div key={city} className="flex justify-between text-xs">
                  <span className="text-muted-foreground">{city}</span>
                  <span className="font-mono font-medium">{formatMADFull(amount)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Card 2 — Invoice Count (blue) */}
        <div className="relative overflow-hidden rounded-xl border border-border/80 bg-card p-5 shadow-sm hover:shadow-md transition-all duration-200 hover:border-blue-200/70 dark:hover:border-blue-800/40 group">
          <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-blue-500 rounded-l-xl" />
          <div className="absolute inset-0 bg-gradient-to-br from-blue-500/[0.04] to-transparent pointer-events-none" />
          <div className="flex items-center gap-3 pl-2">
            <div className="p-2.5 rounded-xl bg-blue-500/10 group-hover:bg-blue-500/[0.15] transition-colors shrink-0">
              <FileText className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xl sm:text-2xl font-heading font-bold text-foreground break-words overflow-visible whitespace-normal leading-tight">{invoices.length}</p>
              <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground line-clamp-1" title={t('documents.invoice')}>{t('documents.invoice')}</p>
            </div>
          </div>
        </div>

        {/* Card 3 — Pending Revenue (amber) */}
        <div className="relative overflow-hidden rounded-xl border border-border/80 bg-card p-5 shadow-sm hover:shadow-md transition-all duration-200 hover:border-amber-200/70 dark:hover:border-amber-800/40 group">
          <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-amber-500 rounded-l-xl" />
          <div className="absolute inset-0 bg-gradient-to-br from-amber-500/[0.04] to-transparent pointer-events-none" />
          <div className="flex items-center gap-3 pl-2">
            <div className="p-2.5 rounded-xl bg-amber-500/10 group-hover:bg-amber-500/[0.15] transition-colors shrink-0">
              <TrendingUp className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xl sm:text-2xl font-heading font-bold text-foreground break-words overflow-visible whitespace-normal leading-tight">{formatMADFull(pendingRevenue)}</p>
              <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground line-clamp-1" title={t('sales.pendingRevenue')}>{t('sales.pendingRevenue')}</p>
            </div>
          </div>
        </div>

        {/* Card 4 — Active Clients (violet) */}
        <div className="relative overflow-hidden rounded-xl border border-border/80 bg-card p-5 shadow-sm hover:shadow-md transition-all duration-200 hover:border-violet-200/70 dark:hover:border-violet-800/40 group">
          <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-violet-500 rounded-l-xl" />
          <div className="absolute inset-0 bg-gradient-to-br from-violet-500/[0.04] to-transparent pointer-events-none" />
          <div className="flex items-center gap-3 pl-2">
            <div className="p-2.5 rounded-xl bg-violet-500/10 group-hover:bg-violet-500/[0.15] transition-colors shrink-0">
              <Users className="w-5 h-5 text-violet-600 dark:text-violet-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xl sm:text-2xl font-heading font-bold text-foreground break-words overflow-visible whitespace-normal leading-tight">
                {new Set([...invoices, ...deliveryNotes, ...estimates].map(o => o.client)).size}
              </p>
              <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground line-clamp-1" title={t('sales.activeClients')}>{t('sales.activeClients')}</p>
            </div>
          </div>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
        <TabsList className="flex overflow-x-auto bg-muted/20 border border-border/60 rounded-2xl w-full p-1.5 gap-1 h-auto">
          <TabsTrigger
            value="delivery_note"
            className="flex-1 min-w-[120px] gap-2 rounded-xl whitespace-nowrap py-2 text-sm font-medium
                       text-muted-foreground hover:text-foreground transition-all
                       data-[state=active]:bg-sky-600 data-[state=active]:text-white data-[state=active]:shadow-sm data-[state=active]:font-semibold"
          >
            <Package className="w-4 h-4 shrink-0" />
            {t('documents.deliveryNote')}
          </TabsTrigger>
          <TabsTrigger
            value="divers"
            className="flex-1 min-w-[100px] gap-2 rounded-xl whitespace-nowrap py-2 text-sm font-medium
                       text-muted-foreground hover:text-foreground transition-all
                       data-[state=active]:bg-indigo-600 data-[state=active]:text-white data-[state=active]:shadow-sm data-[state=active]:font-semibold"
          >
            <FileText className="w-4 h-4 shrink-0" />
            {t('documents.divers')}
          </TabsTrigger>
          <TabsTrigger
            value="prelevement"
            className="flex-1 min-w-[120px] gap-2 rounded-xl whitespace-nowrap py-2 text-sm font-medium
                       text-muted-foreground hover:text-foreground transition-all
                       data-[state=active]:bg-violet-600 data-[state=active]:text-white data-[state=active]:shadow-sm data-[state=active]:font-semibold"
          >
            <ArrowRightLeft className="w-4 h-4 shrink-0" />
            Prélèvement
          </TabsTrigger>
          <TabsTrigger
            value="invoice"
            className="flex-1 min-w-[100px] gap-2 rounded-xl whitespace-nowrap py-2 text-sm font-medium
                       text-muted-foreground hover:text-foreground transition-all
                       data-[state=active]:bg-emerald-600 data-[state=active]:text-white data-[state=active]:shadow-sm data-[state=active]:font-semibold"
          >
            <Receipt className="w-4 h-4 shrink-0" />
            {t('documents.invoice')}
          </TabsTrigger>
          <TabsTrigger
            value="estimate"
            className="flex-1 min-w-[100px] gap-2 rounded-xl whitespace-nowrap py-2 text-sm font-medium
                       text-muted-foreground hover:text-foreground transition-all
                       data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=active]:shadow-sm data-[state=active]:font-semibold"
          >
            <Calculator className="w-4 h-4 shrink-0" />
            {t('documents.estimate')}
          </TabsTrigger>
          <TabsTrigger
            value="credit_note"
            className="flex-1 min-w-[100px] gap-2 rounded-xl whitespace-nowrap py-2 text-sm font-medium
                       text-muted-foreground hover:text-foreground transition-all
                       data-[state=active]:bg-orange-600 data-[state=active]:text-white data-[state=active]:shadow-sm data-[state=active]:font-semibold"
          >
            <FileX className="w-4 h-4 shrink-0" />
            {t('documents.creditNote')}
          </TabsTrigger>
          <TabsTrigger
            value="statement"
            className="flex-1 min-w-[100px] gap-2 rounded-xl whitespace-nowrap py-2 text-sm font-medium
                       text-muted-foreground hover:text-foreground transition-all
                       data-[state=active]:bg-slate-700 data-[state=active]:text-white data-[state=active]:shadow-sm data-[state=active]:font-semibold"
          >
            <FileCheck className="w-4 h-4 shrink-0" />
            {t('documents.statement')}
          </TabsTrigger>
        </TabsList>

        {/* Delivery Note Tab */}
        <TabsContent value="delivery_note" className="space-y-6">
          <Tabs value={deliveryNoteTab} onValueChange={setDeliveryNoteTab} className="space-y-6">
            <TabsList className="bg-section border border-border rounded-lg p-1.5 gap-1.5">
              <TabsTrigger
                value="create"
                className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
              >
                <Plus className="w-4 h-4" />
                {t('documents.createDeliveryNote')}
              </TabsTrigger>
              <TabsTrigger
                value="list"
                className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
              >
                <FileText className="w-4 h-4" />
                {t('documents.allDeliveryNotes')}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="create" className="space-y-6 animate-fade-in">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                  <div className="card-elevated p-6">
                    <h3 className="font-heading font-semibold text-foreground mb-4">Client Information</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>{t('documents.selectClient')}</Label>
                        <Select value={formClient} onValueChange={setFormClient}>
                          <SelectTrigger>
                            <SelectValue placeholder={t('documents.chooseClient')} />
                          </SelectTrigger>
                          <SelectContent>
                            {clients.map((client) => (
                              <SelectItem key={client.id} value={client.id}>
                                {client.company || client.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>{t('common.date')}</Label>
                        <Input type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label>{documentType === 'divers' ? t('documents.divers') + ' ' + t('documents.documentNumber') : t('documents.deliveryNote') + ' ' + t('documents.documentNumber')}</Label>
                          {isManualId ? (
                            companyInfo?.autoNumberDocuments !== false && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setIsManualId(false);
                                  setManualDocumentId('');
                                }}
                                className="h-6 text-xs text-muted-foreground hover:text-foreground"
                              >
                                {t('common.autoGenerate')}
                              </Button>
                            )
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setIsManualId(true)}
                              className="h-7 text-xs gap-1"
                            >
                              <Edit className="w-3 h-3" />
                              {t('common.manualEntry')}
                            </Button>
                          )}
                        </div>
                        {isManualId ? (
                          <Input
                            placeholder={t('documents.enterDocumentNumber')}
                            value={manualDocumentId}
                            onChange={(e) => setManualDocumentId(e.target.value)}
                            className="bg-background"
                          />
                        ) : (
                          <Input placeholder={t('common.autoGenerated')} disabled />
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label>{t('documents.inventorySource')} ({t('common.warehouse')})</Label>
                        <Select value={formWarehouse} onValueChange={setFormWarehouse}>
                          <SelectTrigger>
                            <SelectValue placeholder={t('common.selectWarehouse')} />
                          </SelectTrigger>
                          <SelectContent>
                            {warehouses.map((w) => (
                              <SelectItem key={w.id} value={w.id}>{w.city} ({w.name})</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>{t('documents.dueDate')}</Label>
                        <Input type="date" value={formDueDate} onChange={(e) => setFormDueDate(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label>{t('documents.paymentMethod')}</Label>
                        <Select
                          value={formPaymentMethod}
                          onValueChange={(value) => {
                            const method = value as 'cash' | 'check' | 'bank_transfer';
                            setFormPaymentMethod(method);
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder={t('documents.selectPaymentMethod')} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="cash">{t('paymentMethods.cash')}</SelectItem>
                            <SelectItem value="check">{t('paymentMethods.check')}</SelectItem>
                            <SelectItem value="bank_transfer">{t('paymentMethods.bankTransfer')}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>{t('documents.bankAccount')}</Label>
                        <Select value={formBankAccount} onValueChange={setFormBankAccount}>
                          <SelectTrigger>
                            <SelectValue placeholder={t('documents.selectBankAccount')} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">{t('common.none')}</SelectItem>
                            {bankAccounts.map((account) => (
                              <SelectItem key={account.id} value={account.id}>
                                {account.name} - {account.bank} ({account.accountNumber})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Bon de commande client</Label>
                        <Input
                          placeholder="N° bon de commande client..."
                          value={formClientPoNumber}
                          onChange={(e) => setFormClientPoNumber(e.target.value)}
                        />
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <Label>{t('documents.paymentTerms')}</Label>
                        <Select onValueChange={(value) => {
                          const date = new Date(formDate);
                          if (value === 'net15') date.setDate(date.getDate() + 15);
                          if (value === 'net30') date.setDate(date.getDate() + 30);
                          if (value === 'net60') date.setDate(date.getDate() + 60);
                          if (value === 'cod') date.setDate(date.getDate()); // Cash on delivery = same day
                          setFormDueDate(date.toISOString().split('T')[0]);
                        }}>
                          <SelectTrigger>
                            <SelectValue placeholder={t('documents.selectPaymentTerms')} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="net15">{t('documents.net15')}</SelectItem>
                            <SelectItem value="net30">{t('documents.net30')}</SelectItem>
                            <SelectItem value="net60">{t('documents.net60')}</SelectItem>
                            <SelectItem value="cod">{t('documents.cashOnDelivery')}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {(documentType === 'divers' || documentType === 'delivery_note') && (
                        <div className="space-y-2">
                          <div className="flex items-center space-x-2 pt-6">
                            <Checkbox
                              id="bl-tax-enabled-create"
                              checked={formTaxEnabled}
                              onCheckedChange={(checked) => setFormTaxEnabled(checked === true)}
                            />
                            <Label
                              htmlFor="divers-tax-enabled-create"
                              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                            >
                              {t('documents.calculateTax', { rate: VAT_RATE * 100 })}
                            </Label>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="card-elevated p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-heading font-semibold text-foreground">{t('documents.items')}</h3>
                      <Button variant="outline" size="sm" onClick={addItem} className="gap-2">
                        <Plus className="w-4 h-4" />
                        {t('documents.addItem')}
                      </Button>
                    </div>
                    <div className="space-y-4">
                      {items.map((item) => (
                        <div key={item.id} className="p-4 border border-border rounded-lg space-y-4 bg-card">
                          <div className="grid grid-cols-12 gap-4">
                            <div className="col-span-5">
                              <Label className="text-xs font-medium mb-1.5 block">{t('documents.productOptional')}</Label>
                              <ProductSearch
                                products={products}
                                value={item.productId}
                                onSelect={(product) => handleProductSelect(item.id, product)}
                                placeholder={t('documents.searchProduct')}
                              />
                            </div>
                            <div className="col-span-7">
                              <Label className="text-xs font-medium mb-1.5 block">{t('common.description')}</Label>
                              <Input
                                placeholder={t('documents.itemDescription')}
                                value={item.description}
                                onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                                className="w-full"
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-12 gap-4 items-end">
                            <div className="col-span-2">
                              <Label className="text-xs font-medium mb-1.5 block">{t('common.quantity')}</Label>
                              <Input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) => updateItem(item.id, 'quantity', parseInt(e.target.value) || 0)}
                                className="w-full"
                              />
                            </div>
                            <div className="col-span-2">
                              <Label className="text-xs font-medium mb-1.5 block">Unité</Label>
                              <Input
                                placeholder="pcs, kg..."
                                value={item.unit || ''}
                                onChange={(e) => updateItem(item.id, 'unit', e.target.value)}
                                className="w-full"
                              />
                            </div>
                            <div className="col-span-3">
                              <Label className="text-xs font-medium mb-1.5 block">{t('documents.unitPriceMAD')}</Label>
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.unitPrice}
                                onChange={(e) => updateItem(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                                className="w-full"
                              />
                            </div>
                            <div className="col-span-3">
                              <Label className="text-xs font-medium mb-1.5 block">{t('documents.totalMAD')}</Label>
                              <Input value={formatMADFull(item.total)} disabled className="w-full font-medium" />
                            </div>
                            <div className="col-span-2 flex justify-end">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10 h-10 w-10"
                                onClick={() => removeItem(item.id)}
                                disabled={items.length === 1}
                                title={t('documents.removeItem')}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Note Section */}
                  <div className="card-elevated p-6">
                    <div className="space-y-2">
                      <Label>{t('documents.noteOptional')}</Label>
                      <Textarea
                        placeholder={t('documents.addNotes')}
                        value={formNote}
                        onChange={(e) => setFormNote(e.target.value)}
                        rows={3}
                        className="resize-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="card-elevated p-6 sticky top-6">
                    <div className="flex items-center gap-2 mb-4">
                      {documentType === 'delivery_note' ? <Package className="w-5 h-5 text-primary" /> : <FileText className="w-5 h-5 text-primary" />}
                      <h3 className="font-heading font-semibold text-foreground text-lg sm:text-base leading-tight">{t('documents.documentSummary', { documentType: getDocumentTitle() })}</h3>
                    </div>
{renderSummaryTotals(t('documents.subtotalHT'), formTaxEnabled)}
                    <div className="mt-6 space-y-2">
                      <Button className="w-full gap-2 btn-primary-gradient" onClick={handleCreateDocument}>
                        <Send className="w-4 h-4" />
                        {documentType === 'divers' ? t('documents.createDivers') : t('documents.createDeliveryNote')}
                      </Button>
                      <Button variant="outline" className="w-full gap-2" onClick={handlePreviewPDF}>
                        <Download className="w-4 h-4" />
                        {t('documents.downloadPDF')}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="list" className="animate-fade-in">
              <div className="space-y-4">
                <div className="card-elevated p-4">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        placeholder={t('documents.searchByClientOrDocument', { entity: t('documents.client') })}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="w-[150px]">
                        <SelectValue placeholder={t('common.status')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{t('documents.allStatuses')}</SelectItem>
                        <SelectItem value="in_transit">{t('status.inTransit')}</SelectItem>
                        <SelectItem value="delivered">{t('status.delivered')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {selectedDocuments.size > 0 && (
                  <div className="card-elevated p-4 flex items-center justify-between">
                    <span className="text-sm font-medium text-foreground">
                      {selectedDocuments.size} BL{selectedDocuments.size > 1 ? 's' : ''} sélectionné{selectedDocuments.size > 1 ? 's' : ''}
                    </span>
                    <div className="flex items-center gap-2">
                      {/* Créer Facture — only shown on the BL list tab */}
                      <Button
                        id="btn-creer-facture"
                        variant="default"
                        size="sm"
                        className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                        onClick={() => setShowCreateInvoiceModal(true)}
                      >
                        <Receipt className="w-4 h-4" />
                        Créer Facture
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleBulkDuplicate} className="gap-2">
                        <Copy className="w-4 h-4" />
                        Duplicate Selected
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleBulkDelete} className="gap-2">
                        <Trash2 className="w-4 h-4" />
                        Delete Selected
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="gap-2">
                            <Download className="w-4 h-4" />
                            Export Selected
                            <ChevronDown className="w-3 h-3" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={handleBulkExportPDF} disabled={selectedDocuments.size === 0}>
                            <FileText className="w-4 h-4 mr-2" />
                            Export as PDF
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={handleBulkExportExcel} disabled={selectedDocuments.size === 0}>
                            <FileSpreadsheet className="w-4 h-4 mr-2" />
                            Export as Excel
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={handleBulkExportCSV} disabled={selectedDocuments.size === 0}>
                            <FileSpreadsheet className="w-4 h-4 mr-2" />
                            Export as CSV
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                )}


                <div className="card-elevated overflow-hidden">
                  <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                  <Table className="min-w-[700px]">
                    <TableHeader>
                    <TableRow className="bg-muted/30 hover:bg-muted/30 border-b border-border">
                        <TableHead className="w-[70px] min-w-[70px] px-3 text-center py-2">
                          <div className="flex items-center justify-center w-full">
                            <Checkbox
                              checked={filteredDocuments.length > 0 && selectedDocuments.size === filteredDocuments.length}
                              onCheckedChange={toggleSelectAll}
                              aria-label="Select all"
                            />
                          </div>
                        </TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('documents.noteNumber')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('documents.client')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('common.date')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('documents.items')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-right">{t('documents.totalTTC')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('common.status')}</TableHead>
                        {activeTab === 'delivery_note' && (
                          <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">Facturation</TableHead>
                        )}
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('common.actions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredDocuments.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={8} className="text-center py-8 text-muted-foreground" align="center">
                            No documents found
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredDocuments.map((doc) => (
                          <TableRow
                            key={doc.id}
                            className={cn(
                              "hover:bg-muted/20 transition-colors",
                              selectedDocuments.has(doc.id) && "bg-primary/5"
                            )}
                          >
                            <TableCell className="w-[70px] min-w-[70px] px-3 text-center py-2.5">
                              <div className="flex items-center justify-center w-full">
                                <Checkbox
                                  checked={selectedDocuments.has(doc.id)}
                                  onCheckedChange={() => {
                                    // Disable selecting already-invoiced BLs on the BL tab
                                    const isInvoiced = activeTab === 'delivery_note' && doc.billing_status === 'invoiced';
                                    if (!isInvoiced) toggleDocumentSelection(doc.id);
                                  }}
                                  disabled={activeTab === 'delivery_note' && doc.billing_status === 'invoiced'}
                                  aria-label={`Select ${doc.id}`}
                                />
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[160px] py-2.5" title={doc.id}>
                              <div className="flex items-center gap-1.5">
                                <span className="inline-block bg-muted/60 border border-border/50 rounded px-2 py-0.5 font-mono text-xs text-foreground/80 truncate">{doc.id}</span>
                                {activeTab === 'invoice' && findLinkedCreditNote(doc) && (
                                  <button
                                    onClick={() => handleSwitchToAvoir(doc)}
                                    title={`Voir l'avoir lié: ${findLinkedCreditNote(doc)?.id}`}
                                    className="flex-shrink-0 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-orange-100 text-orange-700 hover:bg-orange-200 dark:bg-orange-900/40 dark:text-orange-400 dark:hover:bg-orange-900/60 transition-colors cursor-pointer"
                                  >
                                    AV
                                  </button>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[200px] truncate py-2.5 font-medium text-sm" title={doc.client}>{doc.client}</TableCell>
                            <TableCell className="max-w-[120px] truncate py-2.5 text-sm text-muted-foreground" title={formatDate(doc.date)}>{formatDate(doc.date)}</TableCell>
                            <TableCell className="text-center number-cell py-2.5 text-sm">
                              {Array.isArray(doc.items) ? doc.items.length : doc.items}
                            </TableCell>
                            <TableCell className="text-right font-semibold number-cell py-2.5 text-sm">
                              <CurrencyDisplay amount={doc.total} />
                            </TableCell>
                            <TableCell className="text-center py-2.5">
                              {renderStatusSelect(doc)}
                            </TableCell>
                            {/* Billing status column — BL tab only */}
                            {activeTab === 'delivery_note' && (
                              <TableCell className="text-center py-2.5">
                                {getBillingStatusBadge(doc)}
                              </TableCell>
                            )}
                            <TableCell className="w-[220px] py-2.5">
                              <div className="flex items-center justify-center gap-0.5">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-sky-500 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                                  onClick={() => handleViewDocument(doc)}
                                  title="View"
                                >
                                  <Eye className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                  onClick={() => handleEditDocument(doc)}
                                  title="Edit"
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-slate-500 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                                  onClick={() => handleDownloadPDF(doc)}
                                  title="Download PDF"
                                >
                                  <Download className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-slate-500 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                                  onClick={() => handlePrintPDF(doc)}
                                  title="Print"
                                >
                                  <Printer className="w-4 h-4" />
                                </Button>
                                {/* Créer Facture — single BL shortcut */}
                                {activeTab === 'delivery_note' && doc.billing_status !== 'invoiced' && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
                                    title="Créer Facture pour ce BL"
                                    onClick={() => {
                                      setSelectedDocuments(new Set([doc.id]));
                                      setShowCreateInvoiceModal(true);
                                    }}
                                  >
                                    <Receipt className="w-4 h-4" />
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                                  onClick={() => handleDeleteDocument(doc)}
                                  title={t('common.delete')}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                                {findLinkedDocument(doc) && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                                    onClick={() => handleSwitchView(doc)}
                                    title="View Associated Invoice"
                                  >
                                    <Receipt className="w-4 h-4" />
                                  </Button>
                                )}
                                {/* Credit note → original invoice link */}
                                {activeTab === 'credit_note' && findLinkedInvoiceForCreditNote(doc) && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-orange-600 hover:text-orange-700 hover:bg-orange-50 dark:hover:bg-orange-900/20"
                                    onClick={() => handleSwitchToOriginalInvoice(doc)}
                                    title={`Voir la facture d'origine: ${doc.originalInvoice}`}
                                  >
                                    <RotateCcw className="w-4 h-4" />
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* ═══ Créer Facture Modal ═══════════════════════════════════════ */}
            <Dialog open={showCreateInvoiceModal} onOpenChange={setShowCreateInvoiceModal}>
              <DialogContent className="sm:max-w-[480px]">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <Receipt className="w-5 h-5 text-emerald-600" />
                    Créer une Facture
                  </DialogTitle>
                  <DialogDescription>
                    {selectedDocuments.size === 1
                      ? `Créer une facture pour 1 BL sélectionné.`
                      : `Créer une facture groupée pour ${selectedDocuments.size} BLs sélectionnés.`}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="invoice-modal-date">Date de facturation</Label>
                    <Input
                      id="invoice-modal-date"
                      type="date"
                      value={invoiceModalDate}
                      onChange={(e) => setInvoiceModalDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="invoice-modal-due-date">Échéance (optionnel)</Label>
                    <Input
                      id="invoice-modal-due-date"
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
                      <SelectTrigger id="invoice-modal-payment-method">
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
                        <SelectTrigger id="invoice-modal-bank-account">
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
                    <Label htmlFor="invoice-modal-note">Note (optionnel)</Label>
                    <Textarea
                      id="invoice-modal-note"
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
                    id="btn-confirm-creer-facture"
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

          </Tabs>
        </TabsContent>

        {/* Divers Tab */}
        <TabsContent value="divers" className="space-y-6">
          <Tabs defaultValue="create" className="space-y-6">
            <TabsList className="bg-section border border-border rounded-lg p-1.5 gap-1.5">
              <TabsTrigger
                value="create"
                className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
              >
                <Plus className="w-4 h-4" />
                {t('documents.createDivers')}
              </TabsTrigger>
              <TabsTrigger
                value="list"
                className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
              >
                <FileText className="w-4 h-4" />
                {t('documents.allDivers')}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="create" className="space-y-6 animate-fade-in">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                  <div className="card-elevated p-6">
                    <h3 className="font-heading font-semibold text-foreground mb-4">{t('documents.clientInformation')}</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>{t('documents.selectClient')}</Label>
                        <Select value={formClient} onValueChange={setFormClient}>
                          <SelectTrigger>
                            <SelectValue placeholder={t('documents.chooseClient')} />
                          </SelectTrigger>
                          <SelectContent>
                            {clients.map((client) => (
                              <SelectItem key={client.id} value={client.id}>
                                {client.company || client.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>{t('common.date')}</Label>
                        <Input type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label>{t('documents.diversNumber')}</Label>
                          {isManualId ? (
                            companyInfo?.autoNumberDocuments !== false && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setIsManualId(false);
                                  setManualDocumentId('');
                                }}
                                className="h-6 text-xs text-muted-foreground hover:text-foreground"
                              >
                                {t('common.autoGenerate')}
                              </Button>
                            )
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setIsManualId(true)}
                              className="h-7 text-xs gap-1"
                            >
                              <Edit className="w-3 h-3" />
                              {t('common.manualEntry')}
                            </Button>
                          )}
                        </div>
                        {isManualId ? (
                          <Input
                            placeholder={t('documents.enterDocumentNumber')}
                            value={manualDocumentId}
                            onChange={(e) => setManualDocumentId(e.target.value)}
                            className="bg-background"
                          />
                        ) : (
                          <Input placeholder={t('common.autoGenerated')} disabled />
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label>Inventory Source ({t('common.warehouse')})</Label>
                        <Select value={formWarehouse} onValueChange={setFormWarehouse}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select Warehouse" />
                          </SelectTrigger>
                          <SelectContent>
                            {warehouses.map((w) => (
                              <SelectItem key={w.id} value={w.id}>{w.city} ({w.name})</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center space-x-2 pt-6">
                          <Checkbox
                            id="divers-tax-enabled"
                            checked={formTaxEnabled}
                            onCheckedChange={(checked) => setFormTaxEnabled(checked === true)}
                          />
                          <Label
                            htmlFor="divers-tax-enabled"
                            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                          >
                            {t('documents.calculateTax', { rate: VAT_RATE * 100 })}
                          </Label>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="card-elevated p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-heading font-semibold text-foreground">{t('documents.lineItems')}</h3>
                      <Button variant="outline" size="sm" onClick={addItem} className="gap-2">
                        <Plus className="w-4 h-4" />
                        {t('documents.addItem')}
                      </Button>
                    </div>
                    <div className="space-y-4">
                      {items.map((item) => (
                        <div key={item.id} className="p-4 border border-border rounded-lg space-y-4 bg-card">
                          <div className="grid grid-cols-12 gap-4">
                            <div className="col-span-5">
                              <Label className="text-xs font-medium mb-1.5 block">Product (Optional)</Label>
                              <ProductSearch
                                products={products}
                                value={item.productId}
                                onSelect={(product) => handleProductSelect(item.id, product)}
                                placeholder="Search product..."
                              />
                            </div>
                            <div className="col-span-7">
                              <Label className="text-xs font-medium mb-1.5 block">Description</Label>
                              <Input
                                placeholder="Product or service description"
                                value={item.description}
                                onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                                className="w-full"
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-12 gap-4 items-end">
                            <div className="col-span-2">
                              <Label className="text-xs font-medium mb-1.5 block">Quantity</Label>
                              <Input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) => updateItem(item.id, 'quantity', parseInt(e.target.value) || 0)}
                                className="w-full"
                              />
                            </div>
                            <div className="col-span-4">
                              <Label className="text-xs font-medium mb-1.5 block">Unit Price (MAD)</Label>
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.unitPrice}
                                onChange={(e) => updateItem(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                                className="w-full"
                              />
                            </div>
                            <div className="col-span-4">
                              <Label className="text-xs font-medium mb-1.5 block">Total (MAD)</Label>
                              <Input value={formatMADFull(item.total)} disabled className="w-full font-medium" />
                            </div>
                            <div className="col-span-2 flex justify-end">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10 h-10 w-10"
                                onClick={() => removeItem(item.id)}
                                disabled={items.length === 1}
                                title="Remove item"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Note Section */}
                  <div className="card-elevated p-6">
                    <div className="space-y-2">
                      <Label>Note (Optional)</Label>
                      <Textarea
                        placeholder="Add any additional notes or comments..."
                        value={formNote}
                        onChange={(e) => setFormNote(e.target.value)}
                        rows={3}
                        className="resize-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="card-elevated p-6 sticky top-6">
                    <div className="flex items-center gap-2 mb-4">
                      <FileText className="w-5 h-5 text-primary" />
                      <h3 className="font-heading font-semibold text-foreground">Divers Summary</h3>
                    </div>
{renderSummaryTotals('Subtotal (HT)', formTaxEnabled)}
                    <div className="mt-6 space-y-2">
                      <Button className="w-full gap-2 btn-primary-gradient" onClick={handleCreateDocument}>
                        <Send className="w-4 h-4" />
                        Create Divers
                      </Button>
                      <Button variant="outline" className="w-full gap-2" onClick={handlePreviewPDF}>
                        <Download className="w-4 h-4" />
                        Download PDF
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="list" className="animate-fade-in">
              <div className="space-y-4">
                <div className="card-elevated p-4">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        placeholder="Search by divers # or client..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="w-[150px]">
                        <SelectValue placeholder="Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Status</SelectItem>
                        <SelectItem value="draft">Draft</SelectItem>
                        <SelectItem value="sent">Sent</SelectItem>
                        <SelectItem value="delivered">Delivered</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {selectedDocuments.size > 0 && (
                  <div className="card-elevated p-4 flex items-center justify-between">
                    <span className="text-sm font-medium text-foreground">
                      {selectedDocuments.size} document{selectedDocuments.size > 1 ? 's' : ''} selected
                    </span>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={handleBulkDuplicate} className="gap-2">
                        <Copy className="w-4 h-4" />
                        Duplicate Selected
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleBulkDelete} className="gap-2">
                        <Trash2 className="w-4 h-4" />
                        Delete Selected
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="gap-2">
                            <Download className="w-4 h-4" />
                            Export Selected
                            <ChevronDown className="w-3 h-3" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={handleBulkExportPDF} disabled={selectedDocuments.size === 0}>
                            <FileText className="w-4 h-4 mr-2" />
                            Export as PDF
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={handleBulkExportExcel} disabled={selectedDocuments.size === 0}>
                            <FileSpreadsheet className="w-4 h-4 mr-2" />
                            Export as Excel
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={handleBulkExportCSV} disabled={selectedDocuments.size === 0}>
                            <FileSpreadsheet className="w-4 h-4 mr-2" />
                            Export as CSV
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                )}

                <div className="card-elevated overflow-hidden">
                  <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                  <Table className="min-w-[700px]">
                    <TableHeader>
                      <TableRow className="bg-muted/30 hover:bg-muted/30 border-b border-border">
                        <TableHead className="w-[70px] min-w-[70px] px-3 text-center py-2">
                          <div className="flex items-center justify-center w-full">
                            <Checkbox
                              checked={filteredDocuments.length > 0 && selectedDocuments.size === filteredDocuments.length}
                              onCheckedChange={toggleSelectAll}
                              aria-label="Select all"
                            />
                          </div>
                        </TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('documents.documentNumber')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('documents.client')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('common.date')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-right">{t('documents.items')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-right">{t('documents.totalMAD')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('common.status')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('common.actions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredDocuments.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={9} className="text-center py-8 text-muted-foreground" align="center">
                            No documents found
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredDocuments.map((doc) => (
                          <TableRow
                            key={doc.id}
                            className={cn(
                              "hover:bg-muted/20 transition-colors",
                              selectedDocuments.has(doc.id) && "bg-primary/5",
                              highlightedDocId === doc.id && "animate-highlight-glow"
                            )}
                          >
                            <TableCell className="w-[70px] min-w-[70px] px-3 text-center py-2.5">
                              <div className="flex items-center justify-center w-full">
                                <Checkbox
                                  checked={selectedDocuments.has(doc.id)}
                                  onCheckedChange={() => toggleDocumentSelection(doc.id)}
                                  aria-label={`Select ${doc.id}`}
                                />
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[130px] py-2.5" title={formatDocumentId(doc.id, doc.type)}>
                              <span className="inline-block bg-muted/60 border border-border/50 rounded px-2 py-0.5 font-mono text-xs text-foreground/80 truncate">{formatDocumentId(doc.id, doc.type)}</span>
                            </TableCell>
                            <TableCell className="max-w-[200px] truncate py-2.5 font-medium text-sm" title={getClientDisplayName(doc)}>{getClientDisplayName(doc)}</TableCell>
                            <TableCell className="max-w-[120px] truncate py-2.5 text-sm text-muted-foreground" title={formatDate(doc.date)}>{formatDate(doc.date)}</TableCell>
                            <TableCell className="text-right number-cell py-2.5 text-sm">
                              {Array.isArray(doc.items) ? doc.items.length : doc.items}
                            </TableCell>
                            <TableCell className="text-right font-semibold number-cell py-2.5 text-sm">
                              <CurrencyDisplay amount={doc.total} />
                            </TableCell>
                            <TableCell className="text-center py-2.5">
                              {doc.taxEnabled ? (
                                <span className="text-xs font-medium text-success">Yes</span>
                              ) : (
                                <span className="text-xs font-medium text-muted-foreground">No</span>
                              )}
                            </TableCell>
                            <TableCell className="text-center py-2.5">
                              {renderStatusSelect(doc)}
                            </TableCell>
                            <TableCell className="w-[220px] py-2.5">
                              <div className="flex items-center justify-center gap-0.5">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-sky-500 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                                  onClick={() => handleViewDocument(doc)}
                                  title="View"
                                >
                                  <Eye className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                  onClick={() => handleEditDocument(doc)}
                                  title="Edit"
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-slate-500 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                                  onClick={() => handleDownloadPDF(doc)}
                                  title="Download PDF"
                                >
                                  <Download className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-slate-500 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                                  onClick={() => handlePrintPDF(doc)}
                                  title="Print"
                                >
                                  <Printer className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                                  onClick={() => handleDeleteDocument(doc)}
                                  title={t('common.delete')}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                                {findLinkedDocument(doc) && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-primary hover:text-primary hover:bg-primary/10"
                                    onClick={() => handleSwitchView(doc)}
                                    title="View Linked Invoice"
                                  >
                                    <ArrowRightLeft className="w-4 h-4" />
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </TabsContent>


        {/* Prélèvement Tab */}
        <TabsContent value="prelevement" className="space-y-6">
          <Tabs defaultValue="create" className="space-y-6">
            <TabsList className="bg-section border border-border rounded-lg p-1.5 gap-1.5">
              <TabsTrigger
                value="create"
                className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
              >
                <Plus className="w-4 h-4" />
                Create Prélèvement
              </TabsTrigger>
              <TabsTrigger
                value="list"
                className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
              >
                <FileText className="w-4 h-4" />
                All Prélèvements
              </TabsTrigger>
            </TabsList>

            <TabsContent value="create" className="space-y-6 animate-fade-in">
              <PrelevementForm clients={clients} products={products} />
            </TabsContent>

            <TabsContent value="list" className="animate-fade-in">
              <div className="space-y-4">
                <div className="card-elevated p-4">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        placeholder="Search by prélèvement # or client..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    {/* Status filter if applicable, for now simplified or same as others */}
                  </div>
                </div>

                {selectedDocuments.size > 0 && (
                  <div className="card-elevated p-4 flex items-center justify-between">
                    <span className="text-sm font-medium text-foreground">
                      {selectedDocuments.size} document{selectedDocuments.size > 1 ? 's' : ''} selected
                    </span>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={handleBulkDuplicate} className="gap-2">
                        <Copy className="w-4 h-4" />
                        Duplicate Selected
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleBulkDelete} className="gap-2">
                        <Trash2 className="w-4 h-4" />
                        Delete Selected
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="gap-2">
                            <Download className="w-4 h-4" />
                            Export Selected
                            <ChevronDown className="w-3 h-3" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={handleBulkExportPDF} disabled={selectedDocuments.size === 0}>
                            <FileText className="w-4 h-4 mr-2" />
                            Export as PDF
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={handleBulkExportCSV} disabled={selectedDocuments.size === 0}>
                            <FileText className="w-4 h-4 mr-2" />
                            Export as CSV
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={handleBulkExportExcel} disabled={selectedDocuments.size === 0}>
                            <FileText className="w-4 h-4 mr-2" />
                            Export as Excel
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                )}

                <div className="card-elevated overflow-hidden border border-border">
                  <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                  <Table className="min-w-[700px]">
                    <TableHeader>
                      <TableRow className="bg-muted/30 hover:bg-muted/30 border-b border-border">
                        <TableHead className="w-[50px] py-2">
                          <Checkbox
                            checked={filteredDocuments.length > 0 && selectedDocuments.size === filteredDocuments.length}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedDocuments(new Set(filteredDocuments.map(d => d.id)));
                              } else {
                                setSelectedDocuments(new Set());
                              }
                            }}
                          />
                        </TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Numéro</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Client</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Date</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Total</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">Statut</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredDocuments.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                            No prélèvements found.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredDocuments.map((doc) => (
                          <TableRow key={doc.id} className="hover:bg-muted/20 transition-colors">
                            <TableCell className="py-2.5">
                              <Checkbox
                                checked={selectedDocuments.has(doc.id)}
                                onCheckedChange={() => toggleDocumentSelection(doc.id)}
                              />
                            </TableCell>
                            <TableCell className="max-w-[160px] py-2.5" title={doc.id}>
                              <span className="inline-block bg-muted/60 border border-border/50 rounded px-2 py-0.5 font-mono text-xs text-foreground/80 truncate">{formatDocumentId(doc.id, doc.type)}</span>
                            </TableCell>
                            <TableCell className="max-w-[200px] truncate py-2.5 font-medium text-sm" title={getClientDisplayName(doc)}>{getClientDisplayName(doc)}</TableCell>
                            <TableCell className="py-2.5 text-sm text-muted-foreground">{formatDate(doc.date)}</TableCell>
                            <TableCell className="py-2.5 font-semibold">
                              <CurrencyDisplay amount={doc.total} />
                            </TableCell>
                            <TableCell className="text-center py-2.5">
                              {renderStatusSelect(doc)}
                            </TableCell>
                            <TableCell className="w-[220px] py-2.5">
                              <div className="flex items-center justify-center gap-0.5">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-sky-500 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                                  onClick={() => handleViewDocument(doc)}
                                  title="View Details"
                                >
                                  <Eye className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                  onClick={() => handleEditDocument(doc)}
                                  title="Edit"
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-slate-500 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                                  onClick={() => handleDownloadPDF(doc)}
                                  title="Download PDF"
                                >
                                  <Download className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-slate-500 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                                  onClick={() => handlePrintPDF(doc)}
                                  title="Print"
                                >
                                  <Printer className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                                  onClick={() => handleDeleteDocument(doc)}
                                  title="Delete"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="invoice" className="space-y-6">
          <Tabs value={invoiceTab} onValueChange={setInvoiceTab} className="space-y-6">
            <TabsList className="bg-section border border-border rounded-lg p-1.5 gap-1.5">
              <TabsTrigger
                value="create"
                className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
              >
                <Plus className="w-4 h-4" />
                {t('documents.createInvoice')}
              </TabsTrigger>
              <TabsTrigger
                value="list"
                className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
              >
                <FileText className="w-4 h-4" />
                {t('documents.allInvoices')}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="create" className="space-y-6 animate-fade-in">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                  <div className="card-elevated p-6">
                    <h3 className="font-heading font-semibold text-foreground mb-4">Client Information</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Select Client</Label>
                        <Select value={formClient} onValueChange={setFormClient}>
                          <SelectTrigger>
                            <SelectValue placeholder="Choose a client" />
                          </SelectTrigger>
                          <SelectContent>
                            {clients.map((client) => (
                              <SelectItem key={client.id} value={client.id}>
                                {client.company || client.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>{t('documents.invoiceDate')}</Label>
                        <Input type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label>{t('documents.invoiceNumber')}</Label>
                          {isManualId ? (
                            companyInfo?.autoNumberDocuments !== false && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setIsManualId(false);
                                  setManualDocumentId('');
                                }}
                                className="h-6 text-xs text-muted-foreground hover:text-foreground"
                              >
                                {t('common.autoGenerate')}
                              </Button>
                            )
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setIsManualId(true)}
                              className="h-7 text-xs gap-1"
                            >
                              <Edit className="w-3 h-3" />
                              {t('common.manualEntry')}
                            </Button>
                          )}
                        </div>
                        {isManualId ? (
                          <Input
                            placeholder={t('documents.enterDocumentNumber')}
                            value={manualDocumentId}
                            onChange={(e) => setManualDocumentId(e.target.value)}
                            className="bg-background"
                          />
                        ) : (
                          <Input placeholder={t('common.autoGenerated')} disabled />
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label>{t('documents.dueDate')}</Label>
                        <Input type="date" value={formDueDate} onChange={(e) => setFormDueDate(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label>{t('documents.paymentMethod')}</Label>
                        <Select
                          value={formPaymentMethod}
                          onValueChange={(value) => {
                            const method = value as 'cash' | 'check' | 'bank_transfer';
                            setFormPaymentMethod(method);
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder={t('documents.selectPaymentMethod')} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="cash">{t('paymentMethods.cash')}</SelectItem>
                            <SelectItem value="check">{t('paymentMethods.check')}</SelectItem>
                            <SelectItem value="bank_transfer">{t('paymentMethods.bankTransfer')}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      {/* Bank Account Selection - For all payment methods */}
                      <div className="space-y-2">
                        <Label>{t('documents.bankAccount', { defaultValue: 'Bank Account' })}</Label>
                        <Select value={formBankAccount} onValueChange={setFormBankAccount}>
                          <SelectTrigger>
                            <SelectValue placeholder={t('documents.selectBankAccount', { defaultValue: 'Select bank account' })} />
                          </SelectTrigger>
                          <SelectContent>
                            {bankAccounts.map((account) => (
                              <SelectItem key={account.id} value={account.id}>
                                {account.bank} - {account.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <Label>{t('documents.paymentTerms')}</Label>
                        <Select>
                          <SelectTrigger>
                            <SelectValue placeholder={t('documents.selectPaymentTerms')} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="net15">{t('documents.net15')}</SelectItem>
                            <SelectItem value="net30">{t('documents.net30')}</SelectItem>
                            <SelectItem value="net60">{t('documents.net60')}</SelectItem>
                            <SelectItem value="cod">{t('documents.cashOnDelivery')}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  <div className="card-elevated p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-heading font-semibold text-foreground">{t('documents.invoiceItems')}</h3>
                      <Button variant="outline" size="sm" onClick={addItem} className="gap-2">
                        <Plus className="w-4 h-4" />
                        {t('documents.addItem')}
                      </Button>
                    </div>
                    <div className="space-y-4">
                      {items.map((item) => (
                        <div key={item.id} className="p-4 border border-border rounded-lg space-y-4 bg-card">
                          <div className="grid grid-cols-12 gap-4">
                            <div className="col-span-5">
                              <Label className="text-xs font-medium mb-1.5 block">Product (Optional)</Label>
                              <ProductSearch
                                products={products}
                                value={item.productId}
                                onSelect={(product) => handleProductSelect(item.id, product)}
                                placeholder="Search product..."
                              />
                            </div>
                            <div className="col-span-7">
                              <Label className="text-xs font-medium mb-1.5 block">Description</Label>
                              <Input
                                placeholder="Product or service description"
                                value={item.description}
                                onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                                className="w-full"
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-12 gap-4 items-end">
                            <div className="col-span-2">
                              <Label className="text-xs font-medium mb-1.5 block">Quantity</Label>
                              <Input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) => updateItem(item.id, 'quantity', parseInt(e.target.value) || 0)}
                                className="w-full"
                              />
                            </div>
                            <div className="col-span-2">
                              <Label className="text-xs font-medium mb-1.5 block">Unité</Label>
                              <Input
                                placeholder="pcs, kg..."
                                value={item.unit || ''}
                                onChange={(e) => updateItem(item.id, 'unit', e.target.value)}
                                className="w-full"
                              />
                            </div>
                            <div className="col-span-3">
                              <Label className="text-xs font-medium mb-1.5 block">Unit Price (MAD)</Label>
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.unitPrice}
                                onChange={(e) => updateItem(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                                className="w-full"
                              />
                            </div>
                            <div className="col-span-3">
                              <Label className="text-xs font-medium mb-1.5 block">Total (MAD)</Label>
                              <Input value={formatMADFull(item.total)} disabled className="w-full font-medium" />
                            </div>
                            <div className="col-span-2 flex justify-end">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10 h-10 w-10"
                                onClick={() => removeItem(item.id)}
                                disabled={items.length === 1}
                                title="Remove item"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Note Section */}
                  <div className="card-elevated p-6">
                    <div className="space-y-2">
                      <Label>Note (Optional)</Label>
                      <Textarea
                        placeholder="Add any additional notes or comments..."
                        value={formNote}
                        onChange={(e) => setFormNote(e.target.value)}
                        rows={3}
                        className="resize-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="card-elevated p-6 sticky top-6">
                    <div className="flex items-center gap-2 mb-4">
                      <Receipt className="w-5 h-5 text-primary" />
                      <h3 className="font-heading font-semibold text-foreground">{t('documents.invoiceSummary')}</h3>
                    </div>
{renderSummaryTotals(t('documents.subtotalHT'), true)}
                    <div className="mt-6 space-y-2">
                      <Button className="w-full gap-2 btn-primary-gradient" onClick={handleCreateDocument}>
                        <Send className="w-4 h-4" />
                        {t('documents.createAndSendInvoice')}
                      </Button>
                      <Button variant="outline" className="w-full gap-2" onClick={handlePreviewPDF}>
                        <Download className="w-4 h-4" />
                        {t('documents.downloadPDF')}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="list" className="animate-fade-in">
              <div className="space-y-4">
                <div className="card-elevated p-4">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        placeholder={t('documents.searchByInvoiceOrClient')}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="w-[150px]">
                        <SelectValue placeholder={t('common.status')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{t('documents.allStatus')}</SelectItem>
                        <SelectItem value="pending">{t('status.pending')}</SelectItem>
                        <SelectItem value="paid">{t('status.paid')}</SelectItem>
                        <SelectItem value="overdue">{t('status.overdue')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {selectedDocuments.size > 0 && (
                  <div className="card-elevated p-4 flex items-center justify-between">
                    <span className="text-sm font-medium text-foreground">
                      {selectedDocuments.size} document{selectedDocuments.size > 1 ? 's' : ''} selected
                    </span>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={handleBulkDuplicate} className="gap-2">
                        <Copy className="w-4 h-4" />
                        Duplicate Selected
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleBulkDelete} className="gap-2">
                        <Trash2 className="w-4 h-4" />
                        Delete Selected
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="gap-2">
                            <Download className="w-4 h-4" />
                            Export Selected
                            <ChevronDown className="w-3 h-3" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={handleBulkExportPDF} disabled={selectedDocuments.size === 0}>
                            <FileText className="w-4 h-4 mr-2" />
                            Export as PDF
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={handleBulkExportExcel} disabled={selectedDocuments.size === 0}>
                            <FileSpreadsheet className="w-4 h-4 mr-2" />
                            Export as Excel
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={handleBulkExportCSV} disabled={selectedDocuments.size === 0}>
                            <FileSpreadsheet className="w-4 h-4 mr-2" />
                            Export as CSV
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                )}

                <div className="card-elevated overflow-hidden">
                  <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                  <Table className="min-w-[700px]">
                    <TableHeader>
                      <TableRow className="bg-muted/30 hover:bg-muted/30 border-b border-border">
                        <TableHead className="w-[70px] min-w-[70px] px-3 text-center py-2">
                          <div className="flex items-center justify-center w-full">
                            <Checkbox
                              checked={filteredDocuments.length > 0 && selectedDocuments.size === filteredDocuments.length}
                              onCheckedChange={toggleSelectAll}
                              aria-label="Select all"
                            />
                          </div>
                        </TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('documents.invoiceNumber')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('documents.client')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('common.date')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('documents.items')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-right">{t('documents.totalTTC')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('documents.paymentMethod')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('common.status')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('common.actions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredDocuments.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={9} className="text-center py-8 text-muted-foreground" align="center">
                            No documents found
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredDocuments.map((doc) => (
                          <TableRow
                            key={doc.id}
                            className={cn(
                              "hover:bg-muted/20 transition-colors",
                              selectedDocuments.has(doc.id) && "bg-primary/5",
                              highlightedDocId === doc.id && "animate-highlight-glow"
                            )}
                          >
                            <TableCell className="w-[70px] min-w-[70px] px-3 text-center py-2.5">
                              <div className="flex items-center justify-center w-full">
                                <Checkbox
                                  checked={selectedDocuments.has(doc.id)}
                                  onCheckedChange={() => toggleDocumentSelection(doc.id)}
                                  aria-label={`Select ${doc.id}`}
                                />
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[160px] py-2.5" title={doc.id}>
                              <div className="flex items-center gap-1.5">
                                <span className="inline-block bg-muted/60 border border-border/50 rounded px-2 py-0.5 font-mono text-xs text-foreground/80 truncate">{doc.id}</span>
                                {findLinkedCreditNote(doc) && (
                                  <button
                                    onClick={() => handleSwitchToAvoir(doc)}
                                    title={`Voir l'avoir lié: ${findLinkedCreditNote(doc)?.id}`}
                                    className="flex-shrink-0 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-orange-100 text-orange-700 hover:bg-orange-200 dark:bg-orange-900/40 dark:text-orange-400 dark:hover:bg-orange-900/60 transition-colors cursor-pointer"
                                  >
                                    AV
                                  </button>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[200px] truncate py-2.5 font-medium text-sm" title={doc.client}>{doc.client}</TableCell>
                            <TableCell className="max-w-[120px] truncate py-2.5 text-sm text-muted-foreground" title={formatDate(doc.date)}>{formatDate(doc.date)}</TableCell>
                            <TableCell className="text-center number-cell py-2.5 text-sm">
                              {Array.isArray(doc.items) ? doc.items.length : (doc.items ? 1 : 0)}
                            </TableCell>
                            <TableCell className="text-right font-semibold number-cell py-2.5">{formatMADFull(doc.total)}</TableCell>
                            <TableCell className="text-center py-2.5">
                              <span className="text-sm text-muted-foreground">{formatPaymentMethod(doc.paymentMethod)}</span>
                            </TableCell>
                            <TableCell className="text-center py-2.5">
                              {renderStatusSelect(doc)}
                            </TableCell>
                            <TableCell className="w-[220px] py-2.5">
                              <div className="flex items-center justify-center gap-0.5">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-sky-500 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                                  onClick={() => handleViewDocument(doc)}
                                  title="View"
                                >
                                  <Eye className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                  onClick={() => handleEditDocument(doc)}
                                  title="Edit"
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-slate-500 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                                  onClick={() => handleDownloadPDF(doc)}
                                  title="Download PDF"
                                >
                                  <Download className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-slate-500 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                                  onClick={() => handlePrintPDF(doc)}
                                  title="Print"
                                >
                                  <Printer className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                                  onClick={() => handleDeleteDocument(doc)}
                                  title={t('common.delete')}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                                {findLinkedDocument(doc) && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-purple-600 hover:text-purple-700 hover:bg-purple-50"
                                    onClick={() => handleSwitchView(doc)}
                                    title="View Associated Delivery Note"
                                  >
                                    <Package className="w-4 h-4" />
                                  </Button>
                                )}
                                {findLinkedCreditNote(doc) && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-orange-600 hover:text-orange-700 hover:bg-orange-50 dark:hover:bg-orange-900/20"
                                    onClick={() => handleSwitchToAvoir(doc)}
                                    title={`Voir l'avoir: ${findLinkedCreditNote(doc)?.id}`}
                                  >
                                    <RotateCcw className="w-4 h-4" />
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="estimate" className="space-y-6">
          <Tabs defaultValue="create" className="space-y-6">
            <TabsList className="bg-section border border-border rounded-lg p-1.5 gap-1.5">
              <TabsTrigger
                value="create"
                className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
              >
                <Plus className="w-4 h-4" />
                {t('documents.createEstimate')}
              </TabsTrigger>
              <TabsTrigger
                value="list"
                className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
              >
                <FileText className="w-4 h-4" />
                {t('documents.allEstimates')}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="create" className="space-y-6 animate-fade-in">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                  <div className="card-elevated p-6">
                    <h3 className="font-heading font-semibold text-foreground mb-4">Client Information</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Select Client</Label>
                        <Select value={formClient} onValueChange={setFormClient}>
                          <SelectTrigger>
                            <SelectValue placeholder="Choose a client" />
                          </SelectTrigger>
                          <SelectContent>
                            {clients.map((client) => (
                              <SelectItem key={client.id} value={client.id}>
                                {client.company || client.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>{t('documents.estimateDate')}</Label>
                        <Input type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label>{t('documents.estimateNumberLabel')}</Label>
                          {isManualId ? (
                            companyInfo?.autoNumberDocuments !== false && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setIsManualId(false);
                                  setManualDocumentId('');
                                }}
                                className="h-6 text-xs text-muted-foreground hover:text-foreground"
                              >
                                {t('common.autoGenerate')}
                              </Button>
                            )
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setIsManualId(true)}
                              className="h-7 text-xs gap-1"
                            >
                              <Edit className="w-3 h-3" />
                              {t('common.manualEntry')}
                            </Button>
                          )}
                        </div>
                        {isManualId ? (
                          <Input
                            placeholder={t('documents.enterDocumentNumber')}
                            value={manualDocumentId}
                            onChange={(e) => setManualDocumentId(e.target.value)}
                            className="bg-background"
                          />
                        ) : (
                          <Input placeholder={t('common.autoGenerated')} disabled />
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label>{t('documents.validUntil')}</Label>
                        <Input type="date" value={formDueDate} onChange={(e) => setFormDueDate(e.target.value)} />
                      </div>
                    </div>
                  </div>

                  <div className="card-elevated p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-heading font-semibold text-foreground">{t('documents.estimateItems')}</h3>
                      <Button variant="outline" size="sm" onClick={addItem} className="gap-2">
                        <Plus className="w-4 h-4" />
                        {t('documents.addItem')}
                      </Button>
                    </div>
                    <div className="space-y-4">
                      {items.map((item) => (
                        <div key={item.id} className="p-4 border border-border rounded-lg space-y-4 bg-card">
                          <div className="grid grid-cols-12 gap-4">
                            <div className="col-span-5">
                              <Label className="text-xs font-medium mb-1.5 block">Product (Optional)</Label>
                              <ProductSearch
                                products={products}
                                value={item.productId}
                                onSelect={(product) => handleProductSelect(item.id, product)}
                                placeholder="Search product..."
                              />
                            </div>
                            <div className="col-span-7">
                              <Label className="text-xs font-medium mb-1.5 block">Description</Label>
                              <Input
                                placeholder="Product or service description"
                                value={item.description}
                                onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                                className="w-full"
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-12 gap-4 items-end">
                            <div className="col-span-2">
                              <Label className="text-xs font-medium mb-1.5 block">Quantity</Label>
                              <Input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) => updateItem(item.id, 'quantity', parseInt(e.target.value) || 0)}
                                className="w-full"
                              />
                            </div>
                            <div className="col-span-2">
                              <Label className="text-xs font-medium mb-1.5 block">Unité</Label>
                              <Input
                                placeholder="pcs, kg..."
                                value={item.unit || ''}
                                onChange={(e) => updateItem(item.id, 'unit', e.target.value)}
                                className="w-full"
                              />
                            </div>
                            <div className="col-span-3">
                              <Label className="text-xs font-medium mb-1.5 block">Unit Price (MAD)</Label>
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.unitPrice}
                                onChange={(e) => updateItem(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                                className="w-full"
                              />
                            </div>
                            <div className="col-span-3">
                              <Label className="text-xs font-medium mb-1.5 block">Total (MAD)</Label>
                              <Input value={formatMADFull(item.total)} disabled className="w-full font-medium" />
                            </div>
                            <div className="col-span-2 flex justify-end">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10 h-10 w-10"
                                onClick={() => removeItem(item.id)}
                                disabled={items.length === 1}
                                title="Remove item"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Note Section */}
                  <div className="card-elevated p-6">
                    <div className="space-y-2">
                      <Label>Note (Optional)</Label>
                      <Textarea
                        placeholder="Add any additional notes or comments..."
                        value={formNote}
                        onChange={(e) => setFormNote(e.target.value)}
                        rows={3}
                        className="resize-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="card-elevated p-6 sticky top-6">
                    <div className="flex items-center gap-2 mb-4">
                      <FileText className="w-5 h-5 text-primary" />
                      <h3 className="font-heading font-semibold text-foreground">Estimate Summary</h3>
                    </div>
{renderSummaryTotals('Subtotal (HT)', true)}
                    <div className="mt-6 space-y-2">
                      <Button className="w-full gap-2 btn-primary-gradient" onClick={handleCreateDocument}>
                        <Send className="w-4 h-4" />
                        Create & Send Estimate
                      </Button>
                      <Button variant="outline" className="w-full gap-2" onClick={handlePreviewPDF}>
                        <Download className="w-4 h-4" />
                        Download PDF
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="list" className="animate-fade-in">
              <div className="space-y-4">
                <div className="card-elevated p-4">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        placeholder={t('documents.searchByEstimateOrClient')}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="w-[150px]">
                        <SelectValue placeholder={t('common.status')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{t('documents.allStatus')}</SelectItem>
                        <SelectItem value="draft">{t('status.draft')}</SelectItem>
                        <SelectItem value="sent">{t('status.sent')}</SelectItem>
                        <SelectItem value="accepted">{t('status.accepted')}</SelectItem>
                        <SelectItem value="expired">{t('status.expired')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {selectedDocuments.size > 0 && (
                  <div className="card-elevated p-4 flex items-center justify-between">
                    <span className="text-sm font-medium text-foreground">
                      {selectedDocuments.size} document{selectedDocuments.size > 1 ? 's' : ''} selected
                    </span>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={handleBulkDuplicate} className="gap-2">
                        <Copy className="w-4 h-4" />
                        Duplicate Selected
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleBulkDelete} className="gap-2">
                        <Trash2 className="w-4 h-4" />
                        Delete Selected
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="gap-2">
                            <Download className="w-4 h-4" />
                            Export Selected
                            <ChevronDown className="w-3 h-3" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={handleBulkExportPDF} disabled={selectedDocuments.size === 0}>
                            <FileText className="w-4 h-4 mr-2" />
                            Export as PDF
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={handleBulkExportExcel} disabled={selectedDocuments.size === 0}>
                            <FileSpreadsheet className="w-4 h-4 mr-2" />
                            Export as Excel
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={handleBulkExportCSV} disabled={selectedDocuments.size === 0}>
                            <FileSpreadsheet className="w-4 h-4 mr-2" />
                            Export as CSV
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                )}

                <div className="card-elevated overflow-hidden">
                  <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                  <Table className="min-w-[700px]">
                    <TableHeader>
                      <TableRow className="bg-muted/30 hover:bg-muted/30 border-b border-border">
                        <TableHead className="w-[70px] min-w-[70px] px-3 text-center py-2">
                          <div className="flex items-center justify-center w-full">
                            <Checkbox
                              checked={filteredDocuments.length > 0 && selectedDocuments.size === filteredDocuments.length}
                              onCheckedChange={toggleSelectAll}
                              aria-label="Select all"
                            />
                          </div>
                        </TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('documents.estimateNumber')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('documents.client')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('common.date')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('documents.items')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-right">{t('documents.totalTTC')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('common.status')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('common.actions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredDocuments.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={8} className="text-center py-8 text-muted-foreground" align="center">
                            No documents found
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredDocuments.map((doc) => (
                          <TableRow
                            key={doc.id}
                            className={cn(
                              "hover:bg-muted/20 transition-colors",
                              selectedDocuments.has(doc.id) && "bg-primary/5"
                            )}
                          >
                            <TableCell className="w-[70px] min-w-[70px] px-3 text-center py-2.5">
                              <div className="flex items-center justify-center w-full">
                                <Checkbox
                                  checked={selectedDocuments.has(doc.id)}
                                  onCheckedChange={() => toggleDocumentSelection(doc.id)}
                                  aria-label={`Select ${doc.id}`}
                                />
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[160px] py-2.5" title={doc.id}>
                              <span className="inline-block bg-muted/60 border border-border/50 rounded px-2 py-0.5 font-mono text-xs text-foreground/80 truncate">{doc.id}</span>
                            </TableCell>
                            <TableCell className="max-w-[200px] truncate py-2.5 font-medium text-sm" title={doc.client}>{doc.client}</TableCell>
                            <TableCell className="max-w-[120px] truncate py-2.5 text-sm text-muted-foreground" title={formatDate(doc.date)}>{formatDate(doc.date)}</TableCell>
                            <TableCell className="text-center number-cell py-2.5 text-sm">
                              {Array.isArray(doc.items) ? doc.items.length : doc.items}
                            </TableCell>
                            <TableCell className="text-right font-semibold number-cell py-2.5">
                              <CurrencyDisplay amount={doc.total} />
                            </TableCell>
                            <TableCell className="text-center py-2.5">
                              {renderStatusSelect(doc)}
                            </TableCell>
                            <TableCell className="w-[220px] py-2.5">
                              <div className="flex items-center justify-center gap-0.5">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-sky-500 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                                  onClick={() => handleViewDocument(doc)}
                                  title="View"
                                >
                                  <Eye className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                  onClick={() => handleEditDocument(doc)}
                                  title="Edit"
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-slate-500 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                                  onClick={() => handleDownloadPDF(doc)}
                                  title="Download PDF"
                                >
                                  <Download className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-slate-500 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                                  onClick={() => handlePrintPDF(doc)}
                                  title="Print"
                                >
                                  <Printer className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                                  onClick={() => handleDeleteDocument(doc)}
                                  title={t('common.delete')}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </TabsContent>
        <TabsContent value="credit_note" className="space-y-6">
          <Tabs value={creditNoteTab} onValueChange={setCreditNoteTab} className="space-y-6">
            <TabsList className="bg-section border border-border rounded-lg p-1.5 gap-1.5">
              <TabsTrigger
                value="create"
                className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
              >
                <Plus className="w-4 h-4" />
                {t('documents.createCreditNote')}
              </TabsTrigger>
              <TabsTrigger
                value="list"
                className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
              >
                <FileText className="w-4 h-4" />
                {t('documents.allCreditNotes')}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="create" className="space-y-6 animate-fade-in">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                  <div className="card-elevated p-6">
                    <h3 className="font-heading font-semibold text-foreground mb-4">Client Information</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Select Client</Label>
                        <Select value={formClient} onValueChange={setFormClient}>
                          <SelectTrigger>
                            <SelectValue placeholder="Choose a client" />
                          </SelectTrigger>
                          <SelectContent>
                            {clients.map((client) => (
                              <SelectItem key={client.id} value={client.id}>
                                {client.company || client.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Credit Note Date</Label>
                        <Input type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label>Credit Note #</Label>
                          {isManualId ? (
                            companyInfo?.autoNumberDocuments !== false && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setIsManualId(false);
                                  setManualDocumentId('');
                                }}
                                className="h-6 text-xs text-muted-foreground hover:text-foreground"
                              >
                                {t('common.autoGenerate')}
                              </Button>
                            )
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setIsManualId(true)}
                              className="h-7 text-xs gap-1"
                            >
                              <Edit className="w-3 h-3" />
                              {t('common.manualEntry')}
                            </Button>
                          )}
                        </div>
                        {isManualId ? (
                          <Input
                            placeholder={t('documents.enterDocumentNumber')}
                            value={manualDocumentId}
                            onChange={(e) => setManualDocumentId(e.target.value)}
                            className="bg-background"
                          />
                        ) : (
                          <Input placeholder={t('common.autoGenerated')} disabled />
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label>{t('documents.originalInvoice')}</Label>
                        <Select value={formOriginalInvoice} onValueChange={setFormOriginalInvoice} disabled={!formClient}>
                          <SelectTrigger>
                            <SelectValue placeholder={t('documents.selectOriginalInvoice') || "Select original invoice"} />
                          </SelectTrigger>
                          <SelectContent>
                            {invoices
                              .filter(inv => !formClient || inv.clientData?.id === formClient || inv.client === formClient)
                              .map((inv) => (
                                <SelectItem key={inv.id} value={inv.id}>
                                  {inv.documentId || inv.id} — {inv.client}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  <div className="card-elevated p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-heading font-semibold text-foreground">Items to Credited</h3>
                      <Button variant="outline" size="sm" onClick={addItem} className="gap-2">
                        <Plus className="w-4 h-4" />
                        {t('documents.addItem')}
                      </Button>
                    </div>
                    <div className="space-y-4">
                      {items.map((item) => (
                        <div key={item.id} className="p-4 border border-border rounded-lg space-y-4 bg-card">
                          <div className="grid grid-cols-12 gap-4">
                            <div className="col-span-5">
                              <Label className="text-xs font-medium mb-1.5 block">Product (Optional)</Label>
                              <ProductSearch
                                products={products}
                                value={item.productId}
                                onSelect={(product) => handleProductSelect(item.id, product)}
                                placeholder="Search product..."
                              />
                            </div>
                            <div className="col-span-7">
                              <Label className="text-xs font-medium mb-1.5 block">Description</Label>
                              <Input
                                placeholder="Reason for credit"
                                value={item.description}
                                onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                                className="w-full"
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-12 gap-4 items-end">
                            <div className="col-span-2">
                              <Label className="text-xs font-medium mb-1.5 block">Quantity</Label>
                              <Input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) => updateItem(item.id, 'quantity', parseInt(e.target.value) || 0)}
                                className="w-full"
                              />
                            </div>
                            <div className="col-span-4">
                              <Label className="text-xs font-medium mb-1.5 block">Unit Price (MAD)</Label>
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.unitPrice}
                                onChange={(e) => updateItem(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                                className="w-full"
                              />
                            </div>
                            <div className="col-span-4">
                              <Label className="text-xs font-medium mb-1.5 block">Total (MAD)</Label>
                              <Input value={formatMADFull(item.total)} disabled className="w-full font-medium" />
                            </div>
                            <div className="col-span-2 flex justify-end">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10 h-10 w-10"
                                onClick={() => removeItem(item.id)}
                                disabled={items.length === 1}
                                title="Remove item"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Note Section */}
                  <div className="card-elevated p-6">
                    <div className="space-y-2">
                      <Label>Internal Note (Optional)</Label>
                      <Textarea
                        placeholder="Add reason for credit note..."
                        value={formNote}
                        onChange={(e) => setFormNote(e.target.value)}
                        rows={3}
                        className="resize-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="card-elevated p-6 sticky top-6">
                    <div className="flex items-center gap-2 mb-4">
                      <FileText className="w-5 h-5 text-primary" />
                      <h3 className="font-heading font-semibold text-foreground">Refund Summary</h3>
                    </div>
                    {renderSummaryTotals('Subtotal (HT)', true)}
                    <div className="mt-6 space-y-2">
                      <Button className="w-full gap-2 btn-primary-gradient" onClick={handleCreateDocument}>
                        <Send className="w-4 h-4" />
                        Create Credit Note
                      </Button>
                      <Button variant="outline" className="w-full gap-2" onClick={handlePreviewPDF}>
                        <Download className="w-4 h-4" />
                        Download PDF
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="list" className="animate-fade-in">
              <div className="space-y-4">
                <div className="card-elevated p-4">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        placeholder="Search credit notes..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="w-[150px]">
                        <SelectValue placeholder={t('common.status')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{t('documents.allStatus')}</SelectItem>
                        <SelectItem value="draft">{t('status.draft')}</SelectItem>
                        <SelectItem value="sent">{t('status.sent')}</SelectItem>
                        <SelectItem value="paid">{t('status.paid')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {selectedDocuments.size > 0 && (
                  <div className="card-elevated p-4 flex items-center justify-between">
                    <span className="text-sm font-medium text-foreground">
                      {selectedDocuments.size} document{selectedDocuments.size > 1 ? 's' : ''} selected
                    </span>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={handleBulkDuplicate} className="gap-2">
                        <Copy className="w-4 h-4" />
                        Duplicate Selected
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleBulkDelete} className="gap-2">
                        <Trash2 className="w-4 h-4" />
                        Delete Selected
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="gap-2">
                            <Download className="w-4 h-4" />
                            Export Selected
                            <ChevronDown className="w-3 h-3" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={handleBulkExportPDF} disabled={selectedDocuments.size === 0}>
                            <FileText className="w-4 h-4 mr-2" />
                            Export as PDF
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={handleBulkExportExcel} disabled={selectedDocuments.size === 0}>
                            <FileSpreadsheet className="w-4 h-4 mr-2" />
                            Export as Excel
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={handleBulkExportCSV} disabled={selectedDocuments.size === 0}>
                            <FileSpreadsheet className="w-4 h-4 mr-2" />
                            Export as CSV
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                )}

                <div className="card-elevated overflow-hidden">
                  <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                  <Table className="min-w-[700px]">
                    <TableHeader>
                      <TableRow className="bg-muted/30 hover:bg-muted/30 border-b border-border">
                        <TableHead className="w-[70px] min-w-[70px] px-3 text-center py-2">
                          <div className="flex items-center justify-center w-full">
                            <Checkbox
                              checked={filteredDocuments.length > 0 && selectedDocuments.size === filteredDocuments.length}
                              onCheckedChange={toggleSelectAll}
                              aria-label="Select all"
                            />
                          </div>
                        </TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Credit Note #</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('documents.client')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('common.date')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-right">{t('documents.amountTTC')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('common.status')}</TableHead>
                        <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('common.actions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredDocuments.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8 text-muted-foreground" align="center">
                            No documents found
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredDocuments.map((doc) => (
                          <TableRow
                            key={doc.id}
                            className={cn(
                              "hover:bg-muted/20 transition-colors",
                              selectedDocuments.has(doc.id) && "bg-primary/5",
                              highlightedDocId === doc.id && "animate-highlight-glow"
                            )}
                          >
                            <TableCell className="w-[70px] min-w-[70px] px-3 text-center py-2.5">
                              <div className="flex items-center justify-center w-full">
                                <Checkbox
                                  checked={selectedDocuments.has(doc.id)}
                                  onCheckedChange={() => toggleDocumentSelection(doc.id)}
                                  aria-label={`Select ${doc.id}`}
                                />
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[160px] py-2.5" title={doc.id}>
                              <div className="flex flex-col gap-0.5">
                                <span className="inline-block bg-muted/60 border border-border/50 rounded px-2 py-0.5 font-mono text-xs text-foreground/80 truncate">{doc.id}</span>
                                {doc.originalInvoice && (
                                  <span className="text-[10px] text-muted-foreground truncate pl-0.5">
                                    Réf: {doc.originalInvoice}
                                  </span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[200px] truncate py-2.5 font-medium text-sm" title={doc.client}>{doc.client}</TableCell>
                            <TableCell className="max-w-[120px] truncate py-2.5 text-sm text-muted-foreground" title={formatDate(doc.date)}>{formatDate(doc.date)}</TableCell>
                            <TableCell className="text-right font-semibold number-cell py-2.5">
                              <CurrencyDisplay amount={doc.total} />
                            </TableCell>
                            <TableCell className="text-center py-2.5">
                              {renderStatusSelect(doc)}
                            </TableCell>
                            <TableCell className="w-[240px] py-2.5">
                              <div className="flex items-center justify-center gap-0.5">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-sky-500 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                                  onClick={() => handleViewDocument(doc)}
                                  title="View"
                                >
                                  <Eye className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                  onClick={() => handleEditDocument(doc)}
                                  title="Edit"
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-slate-500 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                                  onClick={() => handleDownloadPDF(doc)}
                                  title="Download PDF"
                                >
                                  <Download className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-slate-500 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                                  onClick={() => handlePrintPDF(doc)}
                                  title="Print"
                                >
                                  <Printer className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                                  onClick={() => handleDeleteDocument(doc)}
                                  title={t('common.delete')}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                                {findLinkedInvoiceForCreditNote(doc) && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-orange-600 hover:text-orange-700 hover:bg-orange-50 dark:hover:bg-orange-900/20"
                                    onClick={() => handleSwitchToOriginalInvoice(doc)}
                                    title={`Voir la facture d'origine: ${doc.originalInvoice}`}
                                  >
                                    <RotateCcw className="w-4 h-4" />
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </TabsContent>
        <TabsContent value="statement" className="space-y-6">
          <Tabs defaultValue="statistics" className="space-y-6">
            <TabsList className="bg-section border border-border rounded-lg p-1.5 gap-1.5">
              <TabsTrigger
                value="statistics"
                className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
              >
                <TrendingUp className="w-4 h-4" />
                {t('sales.invoiceStatistics')}
              </TabsTrigger>
              <TabsTrigger
                value="list"
                className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
              >
                <FileText className="w-4 h-4" />
                {t('documents.allStatements')}
              </TabsTrigger>
            </TabsList>

            {/* Sales Invoice Statistics Tab */}
            <TabsContent value="statistics" className="space-y-6 animate-fade-in">
              {/* Statistics KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="kpi-card">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/10">
                      <Receipt className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-xl sm:text-2xl font-heading font-bold text-foreground break-words overflow-visible whitespace-normal leading-tight">
                        {invoiceStats.totalInvoices}
                      </p>
                      <p className="text-sm text-muted-foreground">{t('sales.totalInvoices')}</p>
                    </div>
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-success/10">
                      <CheckSquare className="w-5 h-5 text-success" />
                    </div>
                    <div>
                      <p className="text-xl sm:text-2xl font-heading font-bold text-foreground break-words overflow-visible whitespace-normal leading-tight">
                        {invoiceStats.paidInvoices}
                      </p>
                      <p className="text-sm text-muted-foreground">{t('sales.paidInvoices')}</p>
                    </div>
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-warning/10">
                      <FileX className="w-5 h-5 text-warning" />
                    </div>
                    <div>
                      <p className="text-xl sm:text-2xl font-heading font-bold text-foreground break-words overflow-visible whitespace-normal leading-tight">
                        {invoiceStats.unpaidInvoices}
                      </p>
                      <p className="text-sm text-muted-foreground">{t('sales.unpaidInvoices')}</p>
                    </div>
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-destructive/10">
                      <TrendingUp className="w-5 h-5 text-destructive" />
                    </div>
                    <div>
                      <p className="text-xl sm:text-2xl font-heading font-bold text-foreground break-words overflow-visible whitespace-normal leading-tight">
                        {invoiceStats.overdueInvoices}
                      </p>
                      <p className="text-sm text-muted-foreground">{t('sales.overdueInvoices')}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Amount Statistics */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="card-elevated p-6">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm text-muted-foreground">{t('sales.totalAmount')}</p>
                    <TrendingUp className="w-4 h-4 text-primary" />
                  </div>
                  <p className="text-2xl font-heading font-bold text-foreground">
                    <CurrencyDisplay amount={invoiceStats.totalAmount} />
                  </p>
                </div>
                <div className="card-elevated p-6">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm text-muted-foreground">{t('sales.paidAmount')}</p>
                    <CheckSquare className="w-4 h-4 text-success" />
                  </div>
                  <p className="text-2xl font-heading font-bold text-success">
                    <CurrencyDisplay amount={invoiceStats.paidAmount} />
                  </p>
                </div>
                <div className="card-elevated p-6">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm text-muted-foreground">{t('sales.unpaidAmount')}</p>
                    <FileX className="w-4 h-4 text-warning" />
                  </div>
                  <p className="text-2xl font-heading font-bold text-warning">
                    <CurrencyDisplay amount={invoiceStats.unpaidAmount} />
                  </p>
                </div>
                <div className="card-elevated p-6">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm text-muted-foreground">{t('sales.overdueAmount')}</p>
                    <TrendingUp className="w-4 h-4 text-destructive" />
                  </div>
                  <p className="text-2xl font-heading font-bold text-destructive">
                    <CurrencyDisplay amount={invoiceStats.overdueAmount} />
                  </p>
                </div>
              </div>

              {/* Payment Method Breakdown */}
              <div className="card-elevated p-6">
                <h3 className="font-heading font-semibold text-foreground mb-4">{t('documents.paymentMethodBreakdown')}</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 bg-section rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm text-muted-foreground">{t('paymentMethods.cash')}</p>
                      <span className="text-xs font-medium text-muted-foreground">
                        {invoicesForStats.filter(inv => inv.paymentMethod === 'cash').length} {t('documents.invoices')}
                      </span>
                    </div>
                    <p className="text-xl font-heading font-bold text-foreground">
                      <CurrencyDisplay amount={invoiceStats.paymentMethodBreakdown.cash} />
                    </p>
                  </div>
                  <div className="p-4 bg-section rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm text-muted-foreground">{t('paymentMethods.check')}</p>
                      <span className="text-xs font-medium text-muted-foreground">
                        {invoicesForStats.filter(inv => inv.paymentMethod === 'check').length} {t('documents.invoices')}
                      </span>
                    </div>
                    <p className="text-xl font-heading font-bold text-foreground">
                      <CurrencyDisplay amount={invoiceStats.paymentMethodBreakdown.check} />
                    </p>
                  </div>
                  <div className="p-4 bg-section rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm text-muted-foreground">{t('paymentMethods.bankTransfer')}</p>
                      <span className="text-xs font-medium text-muted-foreground">
                        {invoicesForStats.filter(inv => inv.paymentMethod === 'bank_transfer').length} {t('documents.invoices')}
                      </span>
                    </div>
                    <p className="text-xl font-heading font-bold text-foreground">
                      <CurrencyDisplay amount={invoiceStats.paymentMethodBreakdown.bank_transfer} />
                    </p>
                  </div>
                </div>
              </div>

              {/* Invoice Breakdown Table */}
              <div className="card-elevated overflow-hidden">
                <div className="p-6 border-b border-border">
                  <h3 className="font-heading font-semibold text-foreground">{t('sales.invoiceBreakdownByStatus')}</h3>
                  <p className="text-sm text-muted-foreground mt-1">{t('sales.detailedViewInvoices')}</p>
                </div>
                <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="data-table-header hover:bg-section">
                      <TableHead className="whitespace-nowrap">{t('documents.invoiceNumber')}</TableHead>
                      <TableHead className="whitespace-nowrap">{t('documents.client')}</TableHead>
                      <TableHead className="whitespace-nowrap">{t('common.date')}</TableHead>
                      <TableHead className="text-right whitespace-nowrap">{t('documents.amountMAD')}</TableHead>
                      <TableHead className="whitespace-nowrap">{t('documents.paymentMethod')}</TableHead>
                      <TableHead className="text-center whitespace-nowrap">{t('common.status')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoicesForStats.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground" align="center">
                          {t('documents.noDocumentsFound')}
                        </TableCell>
                      </TableRow>
                    ) : (
                      invoicesForStats.map((inv) => (
                        <TableRow key={inv.id} className="hover:bg-section/50">
                          <TableCell className="font-mono flex items-center gap-1.5">
                            {inv.id}
                            {inv.originalInvoice && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-orange-100 text-orange-700">AV</span>
                            )}
                          </TableCell>
                          <TableCell>{inv.client}</TableCell>
                          <TableCell>{formatDate(inv.date)}</TableCell>
                          <TableCell className="text-right font-medium">
                            <CurrencyDisplay amount={inv.total} />
                          </TableCell>
                          <TableCell>{inv.paymentMethod ? t(`paymentMethods.${inv.paymentMethod}`) : '—'}</TableCell>
                          <TableCell className="text-center">
                            {getStatusBadge(inv.status)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
                </div>
              </div>

              {/* Client Breakdown Table */}
              <div className="card-elevated overflow-hidden">
                <div className="p-6 border-b border-border">
                  <h3 className="font-heading font-semibold text-foreground">{t('sales.invoiceBreakdownByClient')}</h3>
                  <p className="text-sm text-muted-foreground mt-1">{t('sales.summaryInvoicesPerClient')}</p>
                </div>
                <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="data-table-header hover:bg-section">
                      <TableHead>{t('documents.client')}</TableHead>
                      <TableHead className="text-right">{t('sales.totalInvoices')}</TableHead>
                      <TableHead className="text-right">{t('documents.paid')}</TableHead>
                      <TableHead className="text-right">{t('documents.unpaid')}</TableHead>
                      <TableHead className="text-right">{t('sales.totalAmount')}</TableHead>
                      <TableHead className="text-right">{t('sales.paidAmount')}</TableHead>
                      <TableHead className="text-right">{t('sales.unpaidAmount')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Object.entries(invoiceStats.clientBreakdown).length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8 text-muted-foreground" align="center">
                          {t('sales.noClientDataAvailable')}
                        </TableCell>
                      </TableRow>
                    ) : (
                      Object.entries(invoiceStats.clientBreakdown)
                        .sort((a, b) => b[1].total - a[1].total)
                        .map(([client, stats]) => (
                          <TableRow key={client} className="hover:bg-section/50">
                            <TableCell className="font-medium">{client}</TableCell>
                            <TableCell className="text-right">{stats.count}</TableCell>
                            <TableCell className="text-right">
                              <span className="text-success font-medium">{stats.paidCount}</span>
                            </TableCell>
                            <TableCell className="text-right">
                              <span className="text-warning font-medium">{stats.unpaidCount}</span>
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              <CurrencyDisplay amount={stats.total} />
                            </TableCell>
                            <TableCell className="text-right">
                              <span className="text-success">
                                <CurrencyDisplay amount={stats.paid} />
                              </span>
                            </TableCell>
                            <TableCell className="text-right">
                              <span className="text-warning">
                                <CurrencyDisplay amount={stats.unpaid} />
                              </span>
                            </TableCell>
                          </TableRow>
                        ))
                    )}
                  </TableBody>
                </Table>
                </div>
              </div>

              {/* Summary Sections */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="card-elevated p-6">
                  <h3 className="font-heading font-semibold text-foreground mb-4">{t('sales.statusSummary')}</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckSquare className="w-4 h-4 text-success" />
                        <span className="text-sm text-muted-foreground">{t('status.paid')}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-sm font-medium">{invoiceStats.paidInvoices}</span>
                        <span className="text-sm font-medium text-success">
                          <CurrencyDisplay amount={invoiceStats.paidAmount} />
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <FileX className="w-4 h-4 text-warning" />
                        <span className="text-sm text-muted-foreground">{t('status.pending')}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-sm font-medium">{invoiceStats.unpaidInvoices}</span>
                        <span className="text-sm font-medium text-warning">
                          <CurrencyDisplay amount={invoiceStats.unpaidAmount} />
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-destructive" />
                        <span className="text-sm text-muted-foreground">{t('status.overdue')}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-sm font-medium">{invoiceStats.overdueInvoices}</span>
                        <span className="text-sm font-medium text-destructive">
                          <CurrencyDisplay amount={invoiceStats.overdueAmount} />
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="card-elevated p-6">
                  <h3 className="font-heading font-semibold text-foreground mb-4">{t('sales.paymentSummary')}</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between py-2 border-b border-border">
                      <span className="text-sm text-muted-foreground">{t('sales.totalInvoiceAmount')}</span>
                      <span className="text-lg font-heading font-bold text-foreground">
                        <CurrencyDisplay amount={invoiceStats.totalAmount} />
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-border">
                      <span className="text-sm text-muted-foreground">{t('sales.paidAmount')}</span>
                      <span className="text-lg font-heading font-bold text-success">
                        <CurrencyDisplay amount={invoiceStats.paidAmount} />
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-border">
                      <span className="text-sm text-muted-foreground">{t('sales.outstandingAmount')}</span>
                      <span className="text-lg font-heading font-bold text-warning">
                        <CurrencyDisplay amount={invoiceStats.unpaidAmount} />
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-3 text-lg border-t-2 border-border mt-2">
                      <span className="font-semibold text-foreground">{t('sales.paymentRate')}</span>
                      <span className="font-heading font-bold text-primary">
                        {invoiceStats.totalAmount > 0
                          ? ((invoiceStats.paidAmount / invoiceStats.totalAmount) * 100).toFixed(1)
                          : 0}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="list" className="animate-fade-in">
              <div className="space-y-4">

                {/* ── Smart Filters ─────────────────────────────────────────── */}
                <div className="card-elevated p-4 space-y-3">
                  <h4 className="text-sm font-semibold text-foreground">Filtres</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Date début</Label>
                      <Input
                        type="date"
                        value={stmtDateFrom}
                        onChange={e => setStmtDateFrom(e.target.value)}
                        className="h-8 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Date fin</Label>
                      <Input
                        type="date"
                        value={stmtDateTo}
                        onChange={e => setStmtDateTo(e.target.value)}
                        className="h-8 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Client</Label>
                      <Popover open={stmtClientOpen} onOpenChange={setStmtClientOpen}>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full h-8 text-sm font-normal justify-between px-3"
                          >
                            <span className="truncate">
                              {stmtClientFilter === 'all' ? 'Tous les clients' : stmtClientFilter}
                            </span>
                            <ChevronDown className="w-3.5 h-3.5 opacity-50 shrink-0 ml-1" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-64 p-0" align="start">
                          <div className="p-2 border-b">
                            <Input
                              placeholder="Rechercher un client..."
                              value={stmtClientSearch}
                              onChange={e => setStmtClientSearch(e.target.value)}
                              className="h-7 text-sm"
                              autoFocus
                            />
                          </div>
                          <div className="max-h-52 overflow-y-auto">
                            {['all', ...statementClients
                              .filter(c => c.name.toLowerCase().includes(stmtClientSearch.toLowerCase()))
                              .map(c => c.name)
                            ].map(val => (
                              <div
                                key={val}
                                className={cn(
                                  'px-3 py-2 text-sm cursor-pointer hover:bg-accent',
                                  stmtClientFilter === val && 'bg-primary/10 font-medium'
                                )}
                                onClick={() => {
                                  setStmtClientFilter(val);
                                  setStmtClientOpen(false);
                                  setStmtClientSearch('');
                                }}
                              >
                                {val === 'all' ? 'Tous les clients' : val}
                              </div>
                            ))}
                            {stmtClientSearch && statementClients.filter(c =>
                              c.name.toLowerCase().includes(stmtClientSearch.toLowerCase())
                            ).length === 0 && (
                              <p className="px-3 py-4 text-sm text-muted-foreground text-center">Aucun client trouvé</p>
                            )}
                          </div>
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Type de mouvement</Label>
                      <Select value={stmtTypeFilter} onValueChange={(v) => setStmtTypeFilter(v)}>
                        <SelectTrigger className="h-8 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Débit &amp; Crédit</SelectItem>
                          <SelectItem value="debit">Débit uniquement</SelectItem>
                          <SelectItem value="credit">Crédit uniquement</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {(stmtDateFrom || stmtDateTo || stmtClientFilter !== 'all' || stmtTypeFilter !== 'all') && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs h-7 text-muted-foreground"
                      onClick={() => { setStmtDateFrom(''); setStmtDateTo(''); setStmtClientFilter('all'); setStmtTypeFilter('all'); }}
                    >
                      Réinitialiser les filtres
                    </Button>
                  )}
                </div>

                {/* ── Summary Cards (reflect filtered results) ─────────────── */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="card-elevated p-6">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm text-muted-foreground">{t('ledger.totalDebit')}</p>
                      <TrendingUp className="w-4 h-4 text-primary" />
                    </div>
                    <p className="text-2xl font-heading font-bold text-foreground">
                      <CurrencyDisplay amount={filteredStatementInvoices.reduce((s, inv) => s + inv.total, 0)} />
                    </p>
                  </div>
                  <div className="card-elevated p-6">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm text-muted-foreground">{t('ledger.totalCredit')}</p>
                      <CheckSquare className="w-4 h-4 text-success" />
                    </div>
                    <p className="text-2xl font-heading font-bold text-success">
                      <CurrencyDisplay amount={filteredStatementInvoices.reduce((s, inv) => s + (inv.status === 'paid' ? inv.total : (inv.amount_paid || 0)), 0)} />
                    </p>
                  </div>
                  <div className="card-elevated p-6">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm text-muted-foreground">{t('ledger.outstandingBalance')}</p>
                      <FileX className="w-4 h-4 text-warning" />
                    </div>
                    <p className="text-2xl font-heading font-bold text-warning">
                      <CurrencyDisplay amount={filteredStatementInvoices.reduce((s, inv) => s + (inv.status === 'paid' ? 0 : (inv.total - (inv.amount_paid || 0))), 0)} />
                    </p>
                  </div>
                </div>

                {/* ── Grand Livre Table ─────────────────────────────────────── */}
                <div className="card-elevated overflow-hidden">
                  <div className="p-4 border-b border-border flex flex-wrap justify-between items-center gap-3">
                    <div>
                      <h3 className="font-heading font-semibold text-foreground">{t('ledger.globalLedger')}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {filteredStatementInvoices.length} facture{filteredStatementInvoices.length !== 1 ? 's' : ''}
                        {selectedStatementDocs.size > 0 && ` · ${selectedStatementDocs.size} sélectionnée${selectedStatementDocs.size !== 1 ? 's' : ''}`}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleExportStatementPDF}
                        disabled={selectedStatementDocs.size === 0}
                        className="gap-2"
                      >
                        <FileText className="w-4 h-4" />
                        Exporter PDF
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleExportSelected}
                        disabled={selectedStatementDocs.size === 0}
                        className="gap-2"
                      >
                        <FileSpreadsheet className="w-4 h-4" />
                        Exporter Excel
                      </Button>
                    </div>
                  </div>
                  <div className="overflow-x-auto overflow-y-auto max-h-[600px]">
                    <Table>
                      <TableHeader className="sticky top-0 z-10 bg-background">
                        <TableRow className="data-table-header hover:bg-section">
                          <TableHead className="text-center px-4 whitespace-nowrap" style={{ width: '52px', minWidth: '52px' }}>
                            <div className="flex items-center justify-center">
                              <Checkbox
                                checked={filteredStatementInvoices.length > 0 && filteredStatementInvoices.every(inv => selectedStatementDocs.has(inv.id))}
                                onCheckedChange={toggleSelectAllStatementDocs}
                              />
                            </div>
                          </TableHead>
                          <TableHead>{t('common.date')}</TableHead>
                          <TableHead>{t('documents.client')}</TableHead>
                          <TableHead>{t('documents.invoiceNumber')}</TableHead>
                          <TableHead className="text-right font-bold">{t('ledger.debit')} (TTC)</TableHead>
                          <TableHead className="text-right">Total HT</TableHead>
                          <TableHead className="text-right">{t('ledger.credit')}</TableHead>
                          <TableHead className="text-right">{t('ledger.balance')}</TableHead>
                          <TableHead className="text-center">{t('common.status')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredStatementInvoices.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={9} className="text-center py-8 text-muted-foreground" align="center">
                              {t('documents.noDocumentsFound')}
                            </TableCell>
                          </TableRow>
                        ) : (
                          filteredStatementInvoices.map((inv) => {
                            // If status is fully paid, treat credit = total regardless of stored amount_paid
                            const amountPaid = inv.status === 'paid'
                              ? inv.total
                              : (inv.amount_paid || 0);
                            const balance = inv.total - amountPaid;
                            const ht = inv.subtotal != null ? Number(inv.subtotal) : inv.total / 1.2;
                            const isSelected = selectedStatementDocs.has(inv.id);
                            return (
                              <TableRow key={inv.id} className={`hover:bg-section/50 ${isSelected ? 'bg-primary/5' : ''}`}>
                                <TableCell className="text-center" style={{ width: '52px', minWidth: '52px' }}>
                                  <div className="flex items-center justify-center">
                                    <Checkbox
                                      checked={isSelected}
                                      onCheckedChange={() => handleStatementDocSelection(inv.id)}
                                    />
                                  </div>
                                </TableCell>
                                <TableCell>{formatDate(inv.date)}</TableCell>
                                <TableCell className="font-medium">{inv.client}</TableCell>
                                <TableCell className="font-mono text-sm">{inv.id}</TableCell>
                                <TableCell className="text-right font-bold text-foreground">
                                  <CurrencyDisplay amount={inv.total} />
                                </TableCell>
                                <TableCell className="text-right text-muted-foreground text-sm">
                                  <CurrencyDisplay amount={ht} />
                                </TableCell>
                                <TableCell className="text-right text-success font-medium">
                                  <CurrencyDisplay amount={amountPaid} />
                                </TableCell>
                                <TableCell className={`text-right font-medium ${balance > 0 ? 'text-destructive' : 'text-success'}`}>
                                  <CurrencyDisplay amount={balance} />
                                </TableCell>
                                <TableCell className="text-center">
                                  {getStatusBadge(inv.status)}
                                </TableCell>
                              </TableRow>
                            );
                          })
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </TabsContent>
      </Tabs>

      {/* View Document Dialog */}
      < Dialog open={!!viewingDocument} onOpenChange={() => setViewingDocument(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {viewingDocument && (
            <>
              <DialogHeader>
                <DialogTitle>{getDocumentTitle()} Details</DialogTitle>
                <DialogDescription>Document #{formatDocumentId(viewingDocument.id, viewingDocument.type)}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-muted-foreground">Client</Label>
                    <p className="font-medium">{getClientDisplayName(viewingDocument)}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Date</Label>
                    <p className="font-medium">{formatDate(viewingDocument.date)}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Items</Label>
                    <p className="font-medium">
                      {Array.isArray(viewingDocument.items) ? viewingDocument.items.length : (viewingDocument.items ? 1 : 0)} item(s)
                    </p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Status</Label>
                    <div className="mt-1">{getStatusBadge(viewingDocument.status)}</div>
                  </div>
                  {viewingDocument.type === 'invoice' && (
                    <div>
                      <Label className="text-muted-foreground">Payment Method</Label>
                      <p className="font-medium">{formatPaymentMethod(viewingDocument.paymentMethod)}</p>
                    </div>
                  )}
                  {viewingDocument.type === 'invoice' && viewingDocument.paymentMethod === 'check' && viewingDocument.checkNumber && (
                    <div>
                      <Label className="text-muted-foreground">Check Serial Number</Label>
                      <p className="font-medium break-all">{viewingDocument.checkNumber}</p>
                    </div>
                  )}
                  <div className="col-span-2">
                    <Label className="text-muted-foreground">Total</Label>
                    <p className="text-2xl font-bold text-primary">{formatMADFull(viewingDocument.total)}</p>
                  </div>
                </div>
                {/* Items List */}
                {Array.isArray(viewingDocument.items) && viewingDocument.items.length > 0 && (
                  <div className="mt-6">
                    <Label className="text-muted-foreground mb-3 block">Item Details</Label>
                    <div className="border border-border rounded-lg overflow-hidden">
                      <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="whitespace-nowrap">Description</TableHead>
                            <TableHead className="text-right whitespace-nowrap">Quantity</TableHead>
                            <TableHead className="text-right whitespace-nowrap">Unit Price</TableHead>
                            <TableHead className="text-right whitespace-nowrap">Total</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {viewingDocument.items.map((item, index) => (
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
                {/* Linked BLs section — shown when viewing an invoice */}
                {viewingDocument.type === 'invoice' && (viewingDocument.linked_bls?.length ?? 0) > 0 && (
                  <div className="mt-6">
                    <Label className="text-muted-foreground mb-3 block flex items-center gap-1">
                      <Receipt className="w-3.5 h-3.5" />
                      BLs liés ({viewingDocument.linked_bls?.length})
                    </Label>
                    <div className="border border-border rounded-lg overflow-hidden">
                      <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="whitespace-nowrap">N° BL</TableHead>
                            <TableHead className="whitespace-nowrap">Date</TableHead>
                            <TableHead className="text-right whitespace-nowrap">Montant HT</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {(viewingDocument.linked_bls ?? []).map((bl) => (
                            <TableRow key={bl.id}>
                              <TableCell className="font-mono font-medium">{bl.document_id}</TableCell>
                              <TableCell>{formatDate(bl.date)}</TableCell>
                              <TableCell className="text-right font-medium">{formatMADFull((bl as { subtotal?: number }).subtotal ?? 0)}</TableCell>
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
                <Button variant="outline" onClick={() => setViewingDocument(null)}>Close</Button>
                <Button onClick={() => {
                  setViewingDocument(null);
                  handleEditDocument(viewingDocument);
                }}>Edit</Button>
                <Button variant="outline" className="gap-2" onClick={() => handleDownloadPDF(viewingDocument)}>
                  <Download className="w-4 h-4" />
                  Download PDF
                </Button>
                <Button variant="outline" className="gap-2" onClick={() => handlePrintPDF(viewingDocument)}>
                  <Printer className="w-4 h-4" />
                  Print
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog >

      {/* Edit Document Dialog */}
      <Dialog open={!!editingDocument} onOpenChange={(open) => { if (!open) { setEditingDocument(null); setIsDuplicating(false); setEditFormData({}); setEditItems([]); } }}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto">
          {editingDocument && (
            <>
              <DialogHeader className="pb-2 border-b border-border">
                <DialogTitle className="flex items-center gap-2 text-lg">
                  {isDuplicating ? <Copy className="w-5 h-5 text-primary" /> : <Edit className="w-5 h-5 text-primary" />}
                  {isDuplicating ? 'Dupliquer' : 'Modifier'} {getDocumentTitle()}
                </DialogTitle>
                <DialogDescription className="font-mono text-sm">{isDuplicating ? 'Nouveau Document' : `Document #${editingDocument.id}`}</DialogDescription>
              </DialogHeader>

              <div className="space-y-6 py-4">

                {/* ── Editable document number (invoices only, not when duplicating) ── */}
                {editingDocument.type === 'invoice' && !isDuplicating && (
                  <div className="space-y-2">
                    <Label className="font-medium">Numéro de document</Label>
                    <Input
                      value={editFormData.documentId ?? editingDocument.id}
                      onChange={(e) => setEditFormData({ ...editFormData, documentId: e.target.value })}
                      placeholder={editingDocument.id}
                      className="font-mono"
                    />
                    <p className="text-xs text-muted-foreground">
                      Modifiez le numéro de la facture. Il doit rester unique.
                    </p>
                  </div>
                )}

                {/* ── Header Fields ─────────────────────────────────────── */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label className="font-medium">Client</Label>
                    <Select
                      value={editFormData.client || editingDocument.clientData?.id || editingDocument.client || ''}
                      onValueChange={(val) => {
                        const found = clients.find(c => c.id === val);
                        setEditFormData({
                          ...editFormData,
                          client: val,
                          clientData: found ?? editFormData.clientData,
                        });
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choisir un client" />
                      </SelectTrigger>
                      <SelectContent>
                        {clients.map(c => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.company || c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="font-medium">Date</Label>
                    <Input
                      type="date"
                      value={editFormData.date || editingDocument.date || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, date: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="font-medium">Statut</Label>
                    <Select
                      value={editFormData.status || editingDocument.status}
                      onValueChange={(value) => setEditFormData({ ...editFormData, status: value as SalesDocument['status'] })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">En attente</SelectItem>
                        <SelectItem value="paid">Payé</SelectItem>
                        <SelectItem value="partially_paid">Partiel</SelectItem>
                        <SelectItem value="sent">Envoyé</SelectItem>
                        <SelectItem value="delivered">Livré</SelectItem>
                        <SelectItem value="overdue">En retard</SelectItem>
                        <SelectItem value="draft">Brouillon</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* ── Invoice-specific fields ────────────────────────────── */}
                {editingDocument.type === 'invoice' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-muted/30 rounded-lg border border-border">
                    <div className="space-y-2">
                      <Label className="font-medium">{t('invoice.amount_paid')}</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        value={editFormData.amount_paid !== undefined ? editFormData.amount_paid : editingDocument.amount_paid || 0}
                        onChange={(e) => {
                          const amountPaid = parseFloat(e.target.value) || 0;
                          const total = editItemsSubtotal || editingDocument.total;
                          let autoStatus: SalesDocument['status'] = editFormData.status || editingDocument.status as SalesDocument['status'];
                          if (amountPaid >= total) autoStatus = 'paid';
                          else if (amountPaid > 0) autoStatus = 'partially_paid';
                          else autoStatus = 'sent';
                          setEditFormData({ ...editFormData, amount_paid: amountPaid, status: autoStatus });
                        }}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="font-medium">{t('invoice.balance_due')}</Label>
                      <div className="h-10 flex items-center px-3 bg-background border border-border rounded-md font-semibold text-warning">
                        <CurrencyDisplay
                          amount={
                            (editItemsSubtotal || editingDocument.total) -
                            (editFormData.amount_paid !== undefined ? editFormData.amount_paid : editingDocument.amount_paid || 0)
                          }
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="font-medium">Méthode de paiement</Label>
                      <Select
                        value={editFormData.paymentMethod || editingDocument.paymentMethod || 'cash'}
                        onValueChange={(value) => {
                          const method = value as SalesDocument['paymentMethod'];
                          setEditFormData({
                            ...editFormData,
                            paymentMethod: method,
                            checkNumber: method === 'check' ? (editFormData.checkNumber || editingDocument.checkNumber) : undefined,
                          });
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="cash">Espèces</SelectItem>
                          <SelectItem value="check">Chèque</SelectItem>
                          <SelectItem value="bank_transfer">Virement bancaire</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {(editFormData.paymentMethod || editingDocument.paymentMethod) === 'check' && (
                      <div className="space-y-2">
                        <Label className="font-medium">Numéro de chèque</Label>
                        <Input
                          placeholder="Entrer le numéro de chèque"
                          value={editFormData.checkNumber || ''}
                          onChange={(e) => setEditFormData({ ...editFormData, checkNumber: e.target.value })}
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* ── Items Editor ───────────────────────────────────────── */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-foreground flex items-center gap-2">
                      <Package className="w-4 h-4 text-primary" />
                      Articles ({editItems.length})
                    </h4>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={addEditItem}
                      className="gap-2 h-8 text-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Ajouter un article
                    </Button>
                  </div>

                  {/* Items Table */}
                  <div className="border border-border rounded-lg overflow-hidden">
                    {/* Header */}
                    <div className="grid bg-muted/50 border-b border-border text-xs font-semibold text-muted-foreground uppercase tracking-wide px-3 py-2"
                      style={{ gridTemplateColumns: '1fr 80px 110px 110px' }}>
                      <div>Description</div>
                      <div className="text-center">Qté</div>
                      <div className="text-right">Prix unit.</div>
                      <div className="text-right">Total HT</div>
                    </div>

                    {/* Rows — each item has 2 lines: product search + data row */}
                    <div className="divide-y divide-border">
                      {editItems.map((item, idx) => (
                        <div key={item.id} className="hover:bg-muted/10 transition-colors">

                          {/* Line 1: Product search + remove button */}
                          <div className="flex items-center gap-2 px-2 pt-2 pb-1">
                            <div className="flex-1">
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

                          {/* Line 2: Description | Qty | Unit Price | Total */}
                          <div
                            className="grid items-center pb-2"
                            style={{ gridTemplateColumns: '1fr 80px 110px 110px' }}
                          >
                            <div className="px-2">
                              <Input
                                className="h-8 text-sm border-0 bg-transparent focus-visible:ring-1 focus-visible:ring-primary/40 placeholder:text-muted-foreground/50"
                                placeholder={`Description article ${idx + 1}`}
                                value={item.description}
                                onChange={(e) => updateEditItem(item.id, 'description', e.target.value)}
                              />
                            </div>
                            <div className="px-2">
                              <Input
                                type="number"
                                min="0"
                                step="1"
                                className="h-8 text-sm text-center border-0 bg-transparent focus-visible:ring-1 focus-visible:ring-primary/40"
                                value={item.quantity}
                                onChange={(e) => updateEditItem(item.id, 'quantity', parseFloat(e.target.value) || 0)}
                              />
                            </div>
                            <div className="px-2">
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                className="h-8 text-sm text-right border-0 bg-transparent focus-visible:ring-1 focus-visible:ring-primary/40"
                                value={item.unitPrice}
                                onChange={(e) => updateEditItem(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                              />
                            </div>
                            <div className="px-3 text-right">
                              <span className="text-sm font-semibold text-foreground">{formatMADFull(item.total)}</span>
                            </div>
                          </div>

                        </div>
                      ))}
                    </div>

                    {/* Totals footer */}
                    <div className="bg-muted/30 border-t border-border px-3 py-2 flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">
                        {editItems.length} article{editItems.length > 1 ? 's' : ''}
                      </span>
                      <div className="flex items-center gap-4">
                        <span className="text-sm text-muted-foreground">Sous-total HT :</span>
                        <span className="font-semibold text-foreground">{formatMADFull(editItemsSubtotal)}</span>
                      </div>
                    </div>
                  </div>
                </div>

              </div>{/* end space-y-6 */}

              <DialogFooter className="border-t border-border pt-4 mt-2">
                <Button variant="outline" onClick={() => {
                  setEditingDocument(null);
                  setIsDuplicating(false);
                  setEditFormData({});
                  setEditItems([]);
                }}>
                  Annuler
                </Button>
                <Button className="btn-primary-gradient gap-2" onClick={handleSaveDocument}>
                  <Check className="w-4 h-4" />
                  Enregistrer les modifications
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      < AlertDialog open={!!deletingDocument} onOpenChange={(open) => !open && setDeletingDocument(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {getDocumentTitle()}</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{getDocumentTitle()} #{deletingDocument?.id}</strong> for <strong>{deletingDocument?.client}</strong>?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteDocument}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog >
    </div >
  );
};

export default Sales;
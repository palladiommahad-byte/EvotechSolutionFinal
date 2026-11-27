import { createContext, useContext, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { SalesDocument, SalesItem } from '@/contexts/SalesContext';
import type { Product } from '@/lib/products';
import type { SalesDocType } from '@/lib/sales-routes';

export type PaymentMethod = 'cash' | 'check' | 'bank_transfer';

type Breakdown = { total: number; paid: number; unpaid: number; count: number; paidCount: number; unpaidCount: number };

/** Invoice statistics shown on the Relevé page (computed by the Sales page) */
export interface SalesInvoiceStats {
  totalInvoices: number;
  paidInvoices: number;
  unpaidInvoices: number;
  overdueInvoices: number;
  draftInvoices: number;
  cancelledInvoices: number;
  totalAmount: number;
  paidAmount: number;
  unpaidAmount: number;
  overdueAmount: number;
  paymentMethodBreakdown: { cash: number; check: number; bank_transfer: number };
  clientBreakdown: Record<string, Breakdown>;
}

/**
 * State and actions the Sales page shares with its per-type sections
 * (Devis, Facture, ...). The Sales page owns everything; each section lives in
 * its own file and is downloaded only when its type is opened.
 *
 * Add members here as more sections move out of Sales.tsx.
 */
export interface SalesPageContextValue {
  // Create form
  items: SalesItem[];
  addItem: () => void;
  removeItem: (id: string) => void;
  updateItem: (id: string, field: keyof SalesItem, value: string | number) => void;
  handleProductSelect: (itemId: string, product: Product | null) => void;
  formClient: string;
  setFormClient: Dispatch<SetStateAction<string>>;
  formDate: string;
  setFormDate: Dispatch<SetStateAction<string>>;
  formDueDate: string;
  setFormDueDate: Dispatch<SetStateAction<string>>;
  formNote: string;
  setFormNote: Dispatch<SetStateAction<string>>;
  formWarehouse: string;
  setFormWarehouse: Dispatch<SetStateAction<string>>;
  formTaxEnabled: boolean;
  setFormTaxEnabled: Dispatch<SetStateAction<boolean>>;
  formPaymentMethod: PaymentMethod;
  setFormPaymentMethod: Dispatch<SetStateAction<PaymentMethod>>;
  formBankAccount: string;
  setFormBankAccount: Dispatch<SetStateAction<string>>;
  /** Avoir: the invoice it cancels */
  formOriginalInvoice: string;
  setFormOriginalInvoice: Dispatch<SetStateAction<string>>;
  isManualId: boolean;
  setIsManualId: Dispatch<SetStateAction<boolean>>;
  manualDocumentId: string;
  setManualDocumentId: Dispatch<SetStateAction<string>>;
  renderSummaryTotals: (titleHT: string, showTax: boolean) => ReactNode;
  handleCreateDocument: () => Promise<void>;
  handlePreviewPDF: () => Promise<void>;

  // Document list
  filteredDocuments: SalesDocument[];
  /** This page's documents that moved to its "Archives" tab (see lib/sales-archive) */
  archivedDocuments: SalesDocument[];
  searchQuery: string;
  setSearchQuery: Dispatch<SetStateAction<string>>;
  statusFilter: string;
  setStatusFilter: Dispatch<SetStateAction<string>>;
  selectedDocuments: Set<string>;
  setSelectedDocuments: Dispatch<SetStateAction<Set<string>>>;
  toggleDocumentSelection: (docId: string) => void;
  toggleSelectAll: () => void;
  renderStatusSelect: (doc: SalesDocument) => ReactNode;
  highlightedDocId: string | null;
  formatDocumentId: (id: string, docType: string) => string;
  getClientDisplayName: (doc: SalesDocument) => string;
  /** Linked document (e.g. the invoice a BL/Divers was billed into) and the jump to it */
  findLinkedDocument: (doc: SalesDocument) => SalesDocument | undefined;
  handleSwitchView: (doc: SalesDocument) => void;
  /** Facture <-> Avoir links */
  findLinkedCreditNote: (invoice: SalesDocument) => SalesDocument | undefined;
  handleSwitchToAvoir: (invoice: SalesDocument) => void;
  findLinkedInvoiceForCreditNote: (creditNote: SalesDocument) => SalesDocument | undefined;
  handleSwitchToOriginalInvoice: (creditNote: SalesDocument) => void;
  formatPaymentMethod: (method?: string) => string;

  // Create/list sub-tab of the types whose tab the page switches itself
  // (e.g. jumping from a facture to its avoir opens the avoir list)
  invoiceTab: string;
  setInvoiceTab: Dispatch<SetStateAction<string>>;
  creditNoteTab: string;
  setCreditNoteTab: Dispatch<SetStateAction<string>>;
  deliveryNoteTab: string;
  setDeliveryNoteTab: Dispatch<SetStateAction<string>>;

  // Bon de livraison
  activeTab: SalesDocType;
  documentType: SalesDocType;
  getDocumentTitle: () => string;
  formClientPoNumber: string;
  setFormClientPoNumber: Dispatch<SetStateAction<string>>;
  getBillingStatusBadge: (doc: SalesDocument) => ReactNode;
  /** "Create an invoice from the selected BLs" dialog */
  showCreateInvoiceModal: boolean;
  setShowCreateInvoiceModal: Dispatch<SetStateAction<boolean>>;
  invoiceModalDate: string;
  setInvoiceModalDate: Dispatch<SetStateAction<string>>;
  invoiceModalDueDate: string;
  setInvoiceModalDueDate: Dispatch<SetStateAction<string>>;
  invoiceModalPaymentMethod: PaymentMethod;
  setInvoiceModalPaymentMethod: Dispatch<SetStateAction<PaymentMethod>>;
  invoiceModalBankAccount: string;
  setInvoiceModalBankAccount: Dispatch<SetStateAction<string>>;
  invoiceModalNote: string;
  setInvoiceModalNote: Dispatch<SetStateAction<string>>;
  isCreatingInvoice: boolean;
  handleCreateInvoiceFromSelection: () => Promise<void>;

  // Relevé (statement) and invoice statistics
  invoicesForStats: SalesDocument[];
  invoiceStats: SalesInvoiceStats;
  getStatusBadge: (status: string) => ReactNode;
  filteredStatementInvoices: SalesDocument[];
  statementClients: { name: string; data: SalesDocument['clientData'] }[];
  selectedStatementDocs: Set<string>;
  handleStatementDocSelection: (docId: string) => void;
  toggleSelectAllStatementDocs: () => void;
  handleExportSelected: () => void;
  handleExportStatementPDF: () => Promise<void>;
  stmtDateFrom: string;
  setStmtDateFrom: Dispatch<SetStateAction<string>>;
  stmtDateTo: string;
  setStmtDateTo: Dispatch<SetStateAction<string>>;
  stmtClientFilter: string;
  setStmtClientFilter: Dispatch<SetStateAction<string>>;
  stmtTypeFilter: 'all' | 'debit' | 'credit';
  setStmtTypeFilter: Dispatch<SetStateAction<'all' | 'debit' | 'credit'>>;
  stmtClientOpen: boolean;
  setStmtClientOpen: Dispatch<SetStateAction<boolean>>;
  stmtClientSearch: string;
  setStmtClientSearch: Dispatch<SetStateAction<string>>;

  // Document actions
  handleViewDocument: (doc: SalesDocument) => void;
  handleEditDocument: (doc: SalesDocument) => void;
  handleDeleteDocument: (doc: SalesDocument) => void;
  handleDownloadPDF: (doc: SalesDocument) => Promise<void>;
  handlePrintPDF: (doc: SalesDocument) => Promise<void>;

  // Bulk actions on the selected documents
  handleBulkDuplicate: () => Promise<void>;
  handleBulkDelete: () => Promise<void>;
  handleBulkExportPDF: () => Promise<void>;
  handleBulkExportExcel: () => Promise<void>;
  handleBulkExportCSV: () => void;
}

const SalesPageContext = createContext<SalesPageContextValue | null>(null);

export const SalesPageProvider = SalesPageContext.Provider;

export const useSalesPage = (): SalesPageContextValue => {
  const value = useContext(SalesPageContext);
  if (!value) throw new Error('useSalesPage must be used inside the Sales page');
  return value;
};

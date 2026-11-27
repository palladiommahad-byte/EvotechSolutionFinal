import { createContext, useContext, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { PurchaseDocument, PurchaseItem } from '@/contexts/PurchasesContext';
import type { Product } from '@/lib/products';

type State<T> = Dispatch<SetStateAction<T>>;
export type PaymentMethod = 'cash' | 'check' | 'bank_transfer';

type Breakdown = { total: number; paid: number; unpaid: number; count: number; paidCount: number; unpaidCount: number };

/** Purchase invoice statistics shown on the Relevé page (computed by the Purchases page) */
export interface PurchaseInvoiceStats {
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
  supplierBreakdown: Record<string, Breakdown>;
}

/**
 * State and actions the Achats (Purchases) page shares with its per-type
 * sections (Bon de commande, BL, Facture d'achat, Relevé). The Purchases page
 * owns everything; each section lives in its own file and is downloaded only
 * when its type is opened.
 */
export interface PurchasesPageContextValue {
  // Create form
  items: PurchaseItem[];
  addItem: () => void;
  removeItem: (id: string) => void;
  updateItem: (id: string, field: keyof PurchaseItem, value: string | number) => void;
  handleProductSelect: (itemId: string, product: Product | null) => void;
  formSupplier: string;
  setFormSupplier: State<string>;
  formDate: string;
  setFormDate: State<string>;
  formDueDate: string;
  setFormDueDate: State<string>;
  formNote: string;
  setFormNote: State<string>;
  formWarehouse: string;
  setFormWarehouse: State<string>;
  formPaymentMethod: PaymentMethod;
  setFormPaymentMethod: State<PaymentMethod>;
  formBankAccount: string;
  setFormBankAccount: State<string>;
  formCheckNumber: string;
  setFormCheckNumber: State<string>;
  /** BL: the purchase order (BC) it comes from, and its search box */
  formReferenceBC: string;
  setFormReferenceBC: State<string>;
  bcSearchOpen: boolean;
  setBcSearchOpen: State<boolean>;
  bcSearchQuery: string;
  setBcSearchQuery: State<string>;
  /** Facture d'achat: the BL it comes from, and its search box */
  formReferenceBL: string;
  setFormReferenceBL: State<string>;
  blSearchOpen: boolean;
  setBlSearchOpen: State<boolean>;
  blSearchQuery: string;
  setBlSearchQuery: State<string>;
  /** Facture d'achat: attached supplier invoice file */
  selectedFile: File | null;
  setSelectedFile: State<File | null>;
  filePreview: string | null;
  setFilePreview: State<string | null>;
  isManualId: boolean;
  setIsManualId: State<boolean>;
  manualDocumentId: string;
  setManualDocumentId: State<string>;
  renderSummaryTotals: (titleHT: string, showTax: boolean) => ReactNode;
  handleCreateDocument: () => Promise<void>;
  handlePreviewPDF: () => Promise<void>;
  getDocumentTitle: () => string;
  getDocumentIcon: () => ReactNode;

  // Document list
  filteredDocuments: PurchaseDocument[];
  /** This page's documents that moved to its "Archives" tab (see lib/sales-archive) */
  archivedDocuments: PurchaseDocument[];
  searchQuery: string;
  setSearchQuery: State<string>;
  statusFilter: string;
  setStatusFilter: State<string>;
  selectedDocuments: Set<string>;
  setSelectedDocuments: State<Set<string>>;
  toggleDocumentSelection: (docId: string) => void;
  toggleSelectAll: () => void;
  renderStatusSelect: (doc: PurchaseDocument) => ReactNode;
  getBillingStatusBadge: (doc: PurchaseDocument) => ReactNode;
  formatPaymentMethod: (method?: string) => string;
  /** Opens the "create an invoice from the selected BLs" dialog */
  setShowCreateInvoiceModal: State<boolean>;

  // Document actions
  handleViewDocument: (doc: PurchaseDocument) => void;
  handleEditDocument: (doc: PurchaseDocument) => void;
  handleDeleteDocument: (doc: PurchaseDocument) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handleDownloadPDF: (doc: PurchaseDocument & { items?: any }) => Promise<void>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handlePrintPDF: (doc: PurchaseDocument & { items?: any }) => Promise<void>;

  // Bulk actions on the selected documents
  handleBulkDuplicate: () => Promise<void>;
  handleBulkDelete: () => Promise<void>;
  handleBulkExportPDF: () => Promise<void>;
  handleBulkExportExcel: () => Promise<void>;
  handleBulkExportCSV: () => void;

  // Relevé (statement) and invoice statistics
  purchaseInvoiceStats: PurchaseInvoiceStats;
  getStatusBadge: (status: string) => ReactNode;
  filteredStatementInvoices: PurchaseDocument[];
  statementSuppliers: { name: string; data: PurchaseDocument['supplierData'] }[];
  selectedStatementDocs: Set<string>;
  handleStatementDocSelection: (id: string) => void;
  toggleSelectAllStatementDocs: () => void;
  handleExportSelected: () => void;
  handleExportStatementPDF: () => Promise<void>;
  stmtDateFrom: string;
  setStmtDateFrom: State<string>;
  stmtDateTo: string;
  setStmtDateTo: State<string>;
  stmtSupplierFilter: string;
  setStmtSupplierFilter: State<string>;
  stmtTypeFilter: 'all' | 'debit' | 'credit';
  setStmtTypeFilter: State<'all' | 'debit' | 'credit'>;
  stmtSupplierOpen: boolean;
  setStmtSupplierOpen: State<boolean>;
  stmtSupplierSearch: string;
  setStmtSupplierSearch: State<string>;
}

const PurchasesPageContext = createContext<PurchasesPageContextValue | null>(null);

export const PurchasesPageProvider = PurchasesPageContext.Provider;

export const usePurchasesPage = (): PurchasesPageContextValue => {
  const value = useContext(PurchasesPageContext);
  if (!value) throw new Error('usePurchasesPage must be used inside the Purchases page');
  return value;
};

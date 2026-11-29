import { useTranslation } from 'react-i18next';
import { ChevronDown, Copy, Download, Edit, Eye, FileSpreadsheet, FileText, Package, Plus, Printer, Receipt, RotateCcw, Search, Send, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ProductSearch } from '@/components/ui/product-search';
import { CurrencyDisplay } from '@/components/ui/CurrencyDisplay';
import { cn, formatDate } from '@/lib/utils';
import { formatMADFull, VAT_RATE } from '@/lib/moroccan-utils';
import { useContacts } from '@/contexts/ContactsContext';
import { useProducts } from '@/contexts/ProductsContext';
import { useCompany } from '@/contexts/CompanyContext';
import { useTreasury } from '@/contexts/TreasuryContext';
import { useWarehouse } from '@/contexts/WarehouseContext';
import { useSalesPage } from './SalesPageContext';
import { ArchiveList, ArchiveTabTrigger } from './ArchiveList';

/**
 * Bon de livraison: create form, list, and the "create an invoice from the
 * selected BLs" dialog. Moved out of Sales.tsx so it is only downloaded when
 * /sales/bons-livraison is opened. State and actions come from the Sales page
 * through useSalesPage().
 */
export const DeliveryNoteSection = () => {
  const { t } = useTranslation();
  const { clients } = useContacts();
  const { products = [] } = useProducts();
  const { companyInfo } = useCompany();
  const { bankAccounts } = useTreasury();
  const { warehouses } = useWarehouse();
  const {
    activeTab, documentType, getDocumentTitle,
    items, addItem, removeItem, updateItem, handleProductSelect,
    formClient, setFormClient, formDate, setFormDate, formDueDate, setFormDueDate, formNote, setFormNote,
    formClientPoNumber, setFormClientPoNumber,
    formWarehouse, setFormWarehouse, formTaxEnabled, setFormTaxEnabled,
    formPaymentMethod, setFormPaymentMethod, formBankAccount, setFormBankAccount,
    isManualId, setIsManualId, manualDocumentId, setManualDocumentId,
    renderSummaryTotals, handleCreateDocument, handlePreviewPDF,
    deliveryNoteTab, setDeliveryNoteTab,
    filteredDocuments, searchQuery, setSearchQuery, statusFilter, setStatusFilter,
    selectedDocuments, setSelectedDocuments, toggleDocumentSelection, toggleSelectAll, renderStatusSelect,
    getBillingStatusBadge, findLinkedDocument, handleSwitchView,
    findLinkedCreditNote, handleSwitchToAvoir, findLinkedInvoiceForCreditNote, handleSwitchToOriginalInvoice,
    handleViewDocument, handleEditDocument, handleDeleteDocument, handleDownloadPDF, handlePrintPDF,
    handleBulkDuplicate, handleBulkDelete, handleBulkExportPDF, handleBulkExportExcel, handleBulkExportCSV,
    showCreateInvoiceModal, setShowCreateInvoiceModal,
    invoiceModalDate, setInvoiceModalDate, invoiceModalDueDate, setInvoiceModalDueDate,
    invoiceModalPaymentMethod, setInvoiceModalPaymentMethod, invoiceModalBankAccount, setInvoiceModalBankAccount,
    invoiceModalNote, setInvoiceModalNote, isCreatingInvoice, handleCreateInvoiceFromSelection,
  } = useSalesPage();

  return (
    <Tabs value={deliveryNoteTab} onValueChange={setDeliveryNoteTab} className="space-y-6">
      <TabsList className="doc-tabs bg-section border border-border rounded-lg p-1.5 gap-1.5">
        <TabsTrigger
          value="create"
          className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
        >
          <Plus className="w-4 h-4" />
          <span className="sm:hidden">{t('documents.tabCreate')}</span>
          <span className="hidden sm:inline">{t('documents.createDeliveryNote')}</span>
        </TabsTrigger>
        <TabsTrigger
          value="list"
          className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
        >
          <FileText className="w-4 h-4" />
          <span className="sm:hidden">{t('documents.tabList')}</span>
          <span className="hidden sm:inline">{t('documents.allDeliveryNotes')}</span>
        </TabsTrigger>
        <ArchiveTabTrigger />
      </TabsList>

      <TabsContent value="create" className="space-y-6 animate-fade-in">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="card-elevated doc-card p-6">
              <h3 className="font-heading font-semibold text-foreground mb-4">{t('ui.clientInformation')}</h3>
              <div className="doc-grid-3 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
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
                  <Label>{t('ui.clientPo')}</Label>
                  <Input
                    placeholder={t('ui.clientPoPlaceholder')}
                    value={formClientPoNumber}
                    onChange={(e) => setFormClientPoNumber(e.target.value)}
                  />
                </div>
                <div className="space-y-2 md:col-span-2 xl:col-span-1">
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
                    <div className="doc-check flex items-center space-x-2">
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

            <div className="card-elevated doc-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h3 className="font-heading font-semibold text-foreground">{t('documents.items')}</h3>
                <Button variant="default" size="sm" onClick={addItem} className="gap-2">
                  <Plus className="w-4 h-4" />
                  {t('documents.addItem')}
                </Button>
              </div>
              <div className="space-y-4">
                {items.map((item) => (
                  <div key={item.id} className="doc-item p-4 border border-border rounded-lg space-y-4 bg-card">
                    <div className="grid grid-cols-2 sm:grid-cols-12 gap-3 sm:gap-4">
                      <div className="col-span-2 sm:col-span-5">
                        <Label className="text-xs font-medium mb-1.5 block">{t('documents.productOptional')}</Label>
                        <ProductSearch
                          products={products}
                          value={item.productId}
                          onSelect={(product) => handleProductSelect(item.id, product)}
                          placeholder={t('documents.searchProduct')}
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-7">
                        <Label className="text-xs font-medium mb-1.5 block">{t('common.description')}</Label>
                        <Input
                          placeholder={t('documents.itemDescription')}
                          value={item.description}
                          onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                          className="w-full"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-12 gap-3 sm:gap-4 items-end">
                      <div className="col-span-1 sm:col-span-2">
                        <Label className="text-xs font-medium mb-1.5 block">{t('common.quantity')}</Label>
                        <Input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) => updateItem(item.id, 'quantity', parseInt(e.target.value) || 0)}
                          className="w-full"
                        />
                      </div>
                      <div className="col-span-1 sm:col-span-2">
                        <Label className="text-xs font-medium mb-1.5 block">{t('ui.unit')}</Label>
                        <Input
                          placeholder={t('ui.unitExample')}
                          value={item.unit || ''}
                          onChange={(e) => updateItem(item.id, 'unit', e.target.value)}
                          className="w-full"
                        />
                      </div>
                      <div className="col-span-1 sm:col-span-3">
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
                      <div className="col-span-1 sm:col-span-3">
                        <Label className="text-xs font-medium mb-1.5 block">{t('documents.totalMAD')}</Label>
                        <Input value={formatMADFull(item.total)} disabled className="w-full font-medium" />
                      </div>
                      <div className="col-span-2 sm:col-span-2 flex justify-end">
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
            <div className="card-elevated doc-card p-6">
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
            <div className="card-elevated doc-summary p-6 sticky top-6">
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
          <div className="card-elevated doc-filter p-4">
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
                <SelectTrigger className="w-full sm:w-[150px]">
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
            <div className="card-elevated doc-selection p-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-medium text-foreground">
                {t('ui.notesSelected', { count: selectedDocuments.size })}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {/* Créer Facture — only shown on the BL list tab */}
                <Button
                  id="btn-creer-facture"
                  variant="default"
                  size="sm"
                  className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => setShowCreateInvoiceModal(true)}
                >
                  <Receipt className="w-4 h-4" />
                  {t('ui.createInvoice')}
                </Button>
                <Button variant="outline" size="sm" onClick={handleBulkDuplicate} className="gap-2">
                  <Copy className="w-4 h-4" />
                  {t('ui.duplicateSelected')}
                </Button>
                <Button variant="outline" size="sm" onClick={handleBulkDelete} className="gap-2">
                  <Trash2 className="w-4 h-4" />
                  {t('ui.deleteSelected')}
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="default" size="sm" className="gap-2">
                      <Download className="w-4 h-4" />
                      {t('ui.exportSelected')}
                      <ChevronDown className="w-3 h-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={handleBulkExportPDF} disabled={selectedDocuments.size === 0}>
                      <FileText className="w-4 h-4 mr-2" />
                      {t('ui.exportPdf')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleBulkExportExcel} disabled={selectedDocuments.size === 0}>
                      <FileSpreadsheet className="w-4 h-4 mr-2" />
                      {t('ui.exportExcel')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleBulkExportCSV} disabled={selectedDocuments.size === 0}>
                      <FileSpreadsheet className="w-4 h-4 mr-2" />
                      {t('ui.exportCsv')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          )}


          <div className="card-elevated doc-list overflow-hidden">
            <div className="overflow-x-auto lg:max-h-[560px] lg:overflow-y-auto">
            <Table className="min-w-[700px]">
              <TableHeader>
              <TableRow className="bg-muted/30 hover:bg-muted/30 border-b border-border">
                  <TableHead className="w-[70px] min-w-[70px] px-3 text-center py-2">
                    <div className="flex items-center justify-center w-full">
                      <Checkbox
                        checked={filteredDocuments.length > 0 && selectedDocuments.size === filteredDocuments.length}
                        onCheckedChange={toggleSelectAll}
                        aria-label={t('texts.selectAll')}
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
                    <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('ui.billing')}</TableHead>
                  )}
                  <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDocuments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground" align="center">
                      {t('ui.noDocuments')}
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
                      <TableCell className="py-2.5">
                        <div className="flex items-center justify-center gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-sky-500 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                            onClick={() => handleViewDocument(doc)}
                            title={t('ui.view')}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                            onClick={() => handleEditDocument(doc)}
                            title={t('ui.edit')}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-500 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                            onClick={() => handleDownloadPDF(doc)}
                            title={t('ui.downloadPdf')}
                          >
                            <Download className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-500 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                            onClick={() => handlePrintPDF(doc)}
                            title={t('ui.print')}
                          >
                            <Printer className="w-4 h-4" />
                          </Button>
                          {/* Créer Facture — single BL shortcut */}
                          {activeTab === 'delivery_note' && doc.billing_status !== 'invoiced' && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
                              title={t('ui.createInvoiceForNote')}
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
                              title={t('ui.viewInvoice')}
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
              {t('ui.newInvoiceTitle')}
            </DialogTitle>
            <DialogDescription>
              {selectedDocuments.size === 1
                ? `Créer une facture pour 1 BL sélectionné.`
                : `Créer une facture groupée pour ${selectedDocuments.size} BLs sélectionnés.`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="invoice-modal-date">{t('ui.invoiceDate')}</Label>
              <Input
                id="invoice-modal-date"
                type="date"
                value={invoiceModalDate}
                onChange={(e) => setInvoiceModalDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invoice-modal-due-date">{t('ui.dueDateOptional')}</Label>
              <Input
                id="invoice-modal-due-date"
                type="date"
                value={invoiceModalDueDate}
                onChange={(e) => setInvoiceModalDueDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('ui.paymentMethod')}</Label>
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
                <Label>{t('ui.bankAccount')}</Label>
                <Select value={invoiceModalBankAccount} onValueChange={setInvoiceModalBankAccount}>
                  <SelectTrigger id="invoice-modal-bank-account">
                    <SelectValue placeholder={t('ui.selectAccount')} />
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
              <Label htmlFor="invoice-modal-note">{t('ui.noteOptional')}</Label>
              <Textarea
                id="invoice-modal-note"
                placeholder={t('ui.invoiceNotePlaceholder')}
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
              {t('ui.cancel')}
            </Button>
            <Button
              id="btn-confirm-creer-facture"
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
              onClick={handleCreateInvoiceFromSelection}
              disabled={isCreatingInvoice || !invoiceModalDate}
            >
              {isCreatingInvoice ? (
                <>{t('ui.creating')}</>
              ) : (
                <>
                  <Receipt className="w-4 h-4" />
                  {t('ui.createTheInvoice')}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TabsContent value="archive" className="animate-fade-in">
        <ArchiveList />
      </TabsContent>
    </Tabs>
  );
};

export default DeliveryNoteSection;

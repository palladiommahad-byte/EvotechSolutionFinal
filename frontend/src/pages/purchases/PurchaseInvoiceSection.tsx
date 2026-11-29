import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, ChevronsUpDown, Copy, Download, Edit, Eye, FileSpreadsheet, FileText, FileX, Package, Paperclip, Plus, Printer, Receipt, Search, Send, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { ProductSearch } from '@/components/ui/product-search';
import { cn, formatDate } from '@/lib/utils';
import { formatMADFull } from '@/lib/moroccan-utils';
import { useContacts } from '@/contexts/ContactsContext';
import { useProducts } from '@/contexts/ProductsContext';
import { useCompany } from '@/contexts/CompanyContext';
import { useTreasury } from '@/contexts/TreasuryContext';
import { usePurchases } from '@/contexts/PurchasesContext';
import { usePurchasesPage } from './PurchasesPageContext';
import { ArchiveList, ArchiveTabTrigger } from './ArchiveList';

/**
 * Facture d'achat (supplier invoices): create form, attached file + list.
 * Moved out of Purchases.tsx so it is only downloaded when /purchases/factures is
 * opened. State and actions come from the Purchases page through usePurchasesPage().
 */
export const PurchaseInvoiceSection = () => {
  const { t } = useTranslation();
  const { suppliers } = useContacts();
  const { products = [] } = useProducts();
  const { companyInfo } = useCompany();
  const { bankAccounts } = useTreasury();
  const { deliveryNotes } = usePurchases();
  const {
    items, addItem, removeItem, updateItem, handleProductSelect, isManualId, setIsManualId, manualDocumentId, setManualDocumentId, renderSummaryTotals, handleCreateDocument, handlePreviewPDF,
    formSupplier, setFormSupplier, formDate, setFormDate, formDueDate, setFormDueDate,
    formPaymentMethod, setFormPaymentMethod, formBankAccount, setFormBankAccount, formCheckNumber, setFormCheckNumber,
    formReferenceBL, setFormReferenceBL, blSearchOpen, setBlSearchOpen, blSearchQuery, setBlSearchQuery,
    selectedFile, setSelectedFile, filePreview, setFilePreview,
    filteredDocuments, searchQuery, setSearchQuery, statusFilter, setStatusFilter, selectedDocuments, toggleDocumentSelection, toggleSelectAll, renderStatusSelect, formatPaymentMethod,
    handleViewDocument, handleEditDocument, handleDeleteDocument, handleDownloadPDF, handlePrintPDF,
    handleBulkDuplicate, handleBulkDelete, handleBulkExportPDF, handleBulkExportExcel, handleBulkExportCSV,
  } = usePurchasesPage();

  return (
    <Tabs defaultValue="create" className="space-y-6">
      <TabsList className="doc-tabs bg-section border border-border rounded-lg p-1.5 gap-1.5">
        <TabsTrigger
          value="create"
          className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
        >
          <Plus className="w-4 h-4" />
          <span className="sm:hidden">{t('documents.tabCreate')}</span>
          <span className="hidden sm:inline">{t('documents.createPurchaseInvoice')}</span>
        </TabsTrigger>
        <TabsTrigger
          value="list"
          className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
        >
          <FileText className="w-4 h-4" />
          <span className="sm:hidden">{t('documents.tabList')}</span>
          <span className="hidden sm:inline">{t('documents.allPurchaseInvoices')}</span>
        </TabsTrigger>
        <ArchiveTabTrigger />
      </TabsList>

      <TabsContent value="create" className="space-y-6 animate-fade-in">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="card-elevated doc-card p-6">
              <h3 className="font-heading font-semibold text-foreground mb-4">{t('purchases.invoiceInformation')}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t('purchases.selectSupplier')}</Label>
                  <Select value={formSupplier} onValueChange={setFormSupplier}>
                    <SelectTrigger>
                      <SelectValue placeholder={t('documents.chooseSupplier')} />
                    </SelectTrigger>
                    <SelectContent>
                      {suppliers.map((supplier) => (
                        <SelectItem key={supplier.id} value={supplier.id}>
                          {supplier.company || supplier.name}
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
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setIsManualId(false);
                            setManualDocumentId('');
                          }}
                          className="h-6 text-xs"
                        >
                          {t('common.autoGenerate')}
                        </Button>
                      )
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setIsManualId(true)}
                        className="h-6 text-xs text-muted-foreground hover:text-foreground"
                      >
                        {t('common.manualEntry')}
                      </Button>
                    )}
                  </div>
                  {isManualId ? (
                    <Input
                      placeholder={t('documents.enterInvoiceNumber')}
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
                  <Select value={formPaymentMethod} onValueChange={(value) => setFormPaymentMethod(value as 'cash' | 'check' | 'bank_transfer')}>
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
                {formPaymentMethod === 'check' && (
                  <div className="space-y-2 md:col-span-2 p-4 bg-muted/40 rounded-lg border border-border">
                    <Label className="font-medium flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-primary" />
                      {t('documents.checkNumber')}
                    </Label>
                    <Input
                      placeholder={t('documents.enterCheckNumber', { defaultValue: 'Entrer le numéro du chèque' })}
                      value={formCheckNumber}
                      onChange={(e) => setFormCheckNumber(e.target.value)}
                      className="bg-background"
                    />
                  </div>
                )}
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
                  <Label>{t('purchases.referenceDocuments')}</Label>
                  <Popover open={blSearchOpen} onOpenChange={setBlSearchOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={blSearchOpen}
                        className="w-full justify-between relative"
                      >
                        {formReferenceBL ? (
                          <div className="flex items-center gap-2 flex-1 min-w-0 pr-6">
                            <Package className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                            <span className="truncate">
                              {deliveryNotes.find(bl => bl.id === formReferenceBL)?.id || formReferenceBL}
                            </span>
                            <span className="text-xs text-muted-foreground ml-auto flex-shrink-0">
                              {formatMADFull(deliveryNotes.find(bl => bl.id === formReferenceBL)?.total || 0)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">{t('purchases.linkToPOOrDN')}</span>
                        )}
                        {formReferenceBL && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5 absolute right-8 hover:bg-destructive/10 hover:text-destructive z-10"
                            onClick={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              setFormReferenceBL('');
                              setBlSearchQuery('');
                            }}
                            type="button"
                            title={t('common.clear')}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        )}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[min(400px,calc(100vw-2rem))] p-0" align="start" collisionPadding={12}>
                      <Command>
                        <CommandInput
                          placeholder={t('purchases.searchBL', { defaultValue: 'Rechercher un BL...' })}
                          value={blSearchQuery}
                          onValueChange={setBlSearchQuery}
                        />
                        <CommandList>
                          <CommandEmpty>
                            {t('purchases.noBLFound', { defaultValue: 'Aucun BL trouvé.' })}
                          </CommandEmpty>
                          <CommandGroup>
                            {formReferenceBL && (
                              <CommandItem
                                value="__clear__"
                                onSelect={() => {
                                  setFormReferenceBL('');
                                  setBlSearchOpen(false);
                                  setBlSearchQuery('');
                                }}
                                className="text-muted-foreground"
                              >
                                <X className="h-4 w-4 mr-2" />
                                {t('common.clearSelection', { defaultValue: 'Effacer la sélection' })}
                              </CommandItem>
                            )}
                            {deliveryNotes
                              .filter(bl => {
                                // Filter by selected supplier if one is chosen
                                if (formSupplier) {
                                  const supplierMatch = bl.supplierData?.id === formSupplier || bl.supplier === formSupplier;
                                  if (!supplierMatch) return false;
                                }
                                // Filter by search query
                                if (blSearchQuery) {
                                  const query = blSearchQuery.toLowerCase();
                                  return (
                                    bl.id.toLowerCase().includes(query) ||
                                    bl.supplier.toLowerCase().includes(query) ||
                                    (bl.supplierData?.company || '').toLowerCase().includes(query) ||
                                    formatDate(bl.date).toLowerCase().includes(query)
                                  );
                                }
                                return true;
                              })
                              .map((bl) => (
                                <CommandItem
                                  key={bl.id}
                                  value={bl.id}
                                  onSelect={() => {
                                    setFormReferenceBL(bl.id);
                                    setBlSearchOpen(false);
                                    setBlSearchQuery('');
                                  }}
                                  className="flex items-start gap-2.5 rounded-none border-b border-border px-2.5 py-2.5 last:border-b-0 data-[selected=true]:shadow-[inset_3px_0_0_hsl(var(--primary))]"
                                >
                                  <Check
                                    className={cn(
                                      "h-4 w-4 mt-0.5 flex-shrink-0",
                                      formReferenceBL === bl.id ? "opacity-100" : "opacity-0"
                                    )}
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                      <span className="font-medium text-sm truncate font-mono">
                                        {bl.id}
                                      </span>
                                      <span className="text-xs text-muted-foreground flex-shrink-0">
                                        {formatDate(bl.date)}
                                      </span>
                                    </div>
                                    <p className="break-words text-xs text-slate-600">{bl.supplierData?.company || bl.supplier}</p>
                                    <p className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                                      <span className="whitespace-nowrap text-sm font-bold text-primary">{formatMADFull(bl.total)}</span>
                                      <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                                        {bl.items?.length || 0} {t('documents.items', { defaultValue: 'articles' })}
                                      </span>
                                    </p>
                                  </div>
                                </CommandItem>
                              ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="space-y-2 md:col-span-2 p-4 bg-muted/40 rounded-lg border border-border">
                  <Label className="font-medium flex items-center gap-2 mb-2">
                    <Paperclip className="w-4 h-4 text-primary" />
                    {t('common.attachment')}{' '}{t('ui.imageOrPdf')}
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      key={selectedFile ? 'file-selected' : 'file-empty'}
                      type="file"
                      accept="image/*,application/pdf"
                      className="cursor-pointer bg-background"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setSelectedFile(file);
                          if (file.type.startsWith('image/')) {
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setFilePreview(reader.result as string);
                            };
                            reader.readAsDataURL(file);
                          } else {
                            setFilePreview(null);
                          }
                        }
                      }}
                    />
                    {selectedFile && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setSelectedFile(null);
                          setFilePreview(null);
                        }}
                        className="text-destructive hover:text-destructive shrink-0"
                      >
                        <FileX className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                  {selectedFile && (
                    <div className="mt-2 text-sm text-muted-foreground flex items-start gap-3 p-2 bg-background rounded-md border border-border shadow-sm">
                      {filePreview ? (
                        <img src={filePreview} alt={t('texts.preview')} className="h-12 w-12 object-cover rounded-md border" />
                      ) : (
                        <div className="h-12 w-12 bg-muted rounded-md border flex items-center justify-center shrink-0">
                          <FileText className="w-6 h-6 text-muted-foreground" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-medium truncate text-foreground" title={selectedFile.name}>{selectedFile.name}</p>
                        <p className="text-xs text-muted-foreground">{(selectedFile.size / 1024).toFixed(2)} KB</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="card-elevated doc-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h3 className="font-heading font-semibold text-foreground">{t('documents.invoiceItems')}</h3>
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
                      <div className="col-span-1 sm:col-span-4">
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
                      <div className="col-span-1 sm:col-span-4">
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
          </div>

          <div className="space-y-6">
            <div className="card-elevated doc-summary p-6 sticky top-6">
              <div className="flex items-center gap-2 mb-4">
                <Receipt className="w-5 h-5 text-primary" />
                <h3 className="font-heading font-semibold text-foreground">{t('documents.documentSummary', { documentType: t('documents.purchaseInvoice') })}</h3>
              </div>
{renderSummaryTotals(t('documents.subtotalHT'), true)}
              <div className="mt-6 space-y-2">
                <Button className="w-full gap-2 btn-primary-gradient" onClick={handleCreateDocument}>
                  <Send className="w-4 h-4" />
                  {t('purchases.createAndRecordInvoice')}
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
                  placeholder={t('purchases.searchByInvoiceOrSupplier')}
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
                  <SelectItem value="all">{t('documents.allStatus')}</SelectItem>
                  <SelectItem value="pending">{t('status.pending')}</SelectItem>
                  <SelectItem value="paid">{t('status.paid')}</SelectItem>
                  <SelectItem value="overdue">{t('status.overdue')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {selectedDocuments.size > 0 && (
            <div className="card-elevated doc-selection p-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-medium text-foreground">
                {t('documents.documentsSelected', { count: selectedDocuments.size })}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleBulkDuplicate} className="gap-2">
                  <Copy className="w-4 h-4" />
                  {t('documents.duplicateSelected') || 'Duplicate Selected'}
                </Button>
                <Button variant="outline" size="sm" onClick={handleBulkDelete} className="gap-2">
                  <Trash2 className="w-4 h-4" />
                  {t('documents.deleteSelected')}
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="default" size="sm" className="gap-2">
                      <Download className="w-4 h-4" />
                      {t('documents.exportSelected')}
                      <ChevronDown className="w-3 h-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={handleBulkExportPDF} disabled={selectedDocuments.size === 0}>
                      <FileText className="w-4 h-4 mr-2" />
                      {t('documents.exportAsPDF')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleBulkExportExcel} disabled={selectedDocuments.size === 0}>
                      <FileSpreadsheet className="w-4 h-4 mr-2" />
                      {t('documents.exportAsExcel')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleBulkExportCSV} disabled={selectedDocuments.size === 0}>
                      <FileSpreadsheet className="w-4 h-4 mr-2" />
                      {t('documents.exportAsCSV')}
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
                        aria-label={t('documents.selectAll')}
                      />
                    </div>
                  </TableHead>
                  <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('documents.invoiceNumber')}</TableHead>
                  <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('documents.supplier')}</TableHead>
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
                      {t('documents.noDocumentsFound')}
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
                            aria-label={t('documents.selectAll')}
                          />
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[160px] py-2.5" title={doc.id}>
                        <span className="inline-block bg-muted/60 border border-border/50 rounded px-2 py-0.5 font-mono text-xs text-foreground/80 truncate">{doc.id}</span>
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate py-2.5 font-medium text-sm" title={doc.supplier}>{doc.supplier}</TableCell>
                      <TableCell className="max-w-[120px] truncate py-2.5 text-sm text-muted-foreground" title={formatDate(doc.date)}>{formatDate(doc.date)}</TableCell>
                      <TableCell className="text-center number-cell py-2.5 text-sm">{Array.isArray(doc.items) ? doc.items.length : 0}</TableCell>
                      <TableCell className="text-right font-semibold number-cell py-2.5">{formatMADFull(doc.total)}</TableCell>
                      <TableCell className="text-center py-2.5">
                        <span className="text-sm text-muted-foreground">{formatPaymentMethod(doc.paymentMethod)}</span>
                      </TableCell>
                      <TableCell className="text-center py-2.5">
                        {renderStatusSelect(doc)}
                      </TableCell>
                      <TableCell className="py-2.5">
                        <div className="flex items-center justify-center gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-sky-500 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                            onClick={() => handleViewDocument(doc)}
                            title={t('common.view')}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                            onClick={() => handleEditDocument(doc)}
                            title={t('common.edit')}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-500 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                            onClick={() => handleDownloadPDF(doc)}
                            title={t('documents.downloadPDF')}
                          >
                            <Download className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-500 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                            onClick={() => handlePrintPDF(doc)}
                            title={t('common.print', { defaultValue: 'Print' })}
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
      <TabsContent value="archive" className="animate-fade-in">
        <ArchiveList />
      </TabsContent>
    </Tabs>
  );
};

export default PurchaseInvoiceSection;

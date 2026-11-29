import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, ChevronsUpDown, Copy, Download, Edit, Eye, FileSpreadsheet, FileText, Package, Plus, Printer, Receipt, Search, Send, ShoppingCart, Trash2, X } from 'lucide-react';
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
import { CurrencyDisplay } from '@/components/ui/CurrencyDisplay';
import { cn, formatDate } from '@/lib/utils';
import { formatMADFull } from '@/lib/moroccan-utils';
import { useContacts } from '@/contexts/ContactsContext';
import { useProducts } from '@/contexts/ProductsContext';
import { useCompany } from '@/contexts/CompanyContext';
import { useWarehouse } from '@/contexts/WarehouseContext';
import { usePurchases } from '@/contexts/PurchasesContext';
import { usePurchasesPage } from './PurchasesPageContext';
import { ArchiveList, ArchiveTabTrigger } from './ArchiveList';

/**
 * Bon de livraison (supplier delivery notes): create form + list.
 * Moved out of Purchases.tsx so it is only downloaded when /purchases/bons-livraison is
 * opened. State and actions come from the Purchases page through usePurchasesPage().
 */
export const PurchaseDeliveryNoteSection = () => {
  const { t } = useTranslation();
  const { suppliers } = useContacts();
  const { products = [] } = useProducts();
  const { companyInfo } = useCompany();
  const { warehouses } = useWarehouse();
  const { purchaseOrders } = usePurchases();
  const {
    items, addItem, removeItem, updateItem, handleProductSelect, isManualId, setIsManualId, manualDocumentId, setManualDocumentId, renderSummaryTotals, handleCreateDocument,
    formSupplier, setFormSupplier, formDate, setFormDate, formWarehouse, setFormWarehouse,
    formReferenceBC, setFormReferenceBC, bcSearchOpen, setBcSearchOpen, bcSearchQuery, setBcSearchQuery,
    filteredDocuments, searchQuery, setSearchQuery, statusFilter, setStatusFilter, selectedDocuments, toggleDocumentSelection, toggleSelectAll, renderStatusSelect, setSelectedDocuments, getBillingStatusBadge, setShowCreateInvoiceModal,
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
              <h3 className="font-heading font-semibold text-foreground mb-4">{t('purchases.deliveryInformation')}</h3>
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
                  <Label>{t('common.date')}</Label>
                  <Input type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>{t('documents.deliveryNoteNumber')}</Label>
                    {isManualId ? (
                      companyInfo?.autoNumberDocuments !== false && (
                        <Button
                          variant="ghost"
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
                      placeholder={t('documents.enterDNNumber')}
                      value={manualDocumentId}
                      onChange={(e) => setManualDocumentId(e.target.value)}
                      className="bg-background"
                    />
                  ) : (
                    <Input placeholder={t('common.autoGenerated')} disabled />
                  )}
                </div>
                <div className="space-y-2">
                  <Label>{t('documents.referencePurchaseOrder')}</Label>
                  <Popover open={bcSearchOpen} onOpenChange={setBcSearchOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={bcSearchOpen}
                        className="w-full justify-between relative"
                      >
                        {formReferenceBC ? (
                          <div className="flex items-center gap-2 flex-1 min-w-0 pr-6">
                            <ShoppingCart className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                            <span className="truncate">
                              {purchaseOrders.find(bc => bc.id === formReferenceBC)?.id || formReferenceBC}
                            </span>
                            <span className="text-xs text-muted-foreground ml-auto flex-shrink-0">
                              {formatMADFull(purchaseOrders.find(bc => bc.id === formReferenceBC)?.total || 0)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">{t('purchases.linkToPOOrDN')}</span>
                        )}
                        {formReferenceBC && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5 absolute right-8 hover:bg-destructive/10 hover:text-destructive z-10"
                            onClick={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              setFormReferenceBC('');
                              setBcSearchQuery('');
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
                          placeholder={t('purchases.searchBC', { defaultValue: 'Rechercher un BC...' })}
                          value={bcSearchQuery}
                          onValueChange={setBcSearchQuery}
                        />
                        <CommandList>
                          <CommandEmpty>
                            {t('purchases.noBCFound', { defaultValue: 'Aucun BC trouvé.' })}
                          </CommandEmpty>
                          <CommandGroup>
                            {formReferenceBC && (
                              <CommandItem
                                value="__clear__"
                                onSelect={() => {
                                  setFormReferenceBC('');
                                  setBcSearchOpen(false);
                                  setBcSearchQuery('');
                                }}
                                className="text-muted-foreground"
                              >
                                <X className="h-4 w-4 mr-2" />
                                {t('common.clearSelection', { defaultValue: 'Effacer la sélection' })}
                              </CommandItem>
                            )}
                            {purchaseOrders
                              .filter(bc => {
                                // Filter by selected supplier if one is chosen
                                if (formSupplier) {
                                  const supplierMatch = bc.supplierData?.id === formSupplier || bc.supplier === formSupplier;
                                  if (!supplierMatch) return false;
                                }
                                // Filter by search query
                                if (bcSearchQuery) {
                                  const query = bcSearchQuery.toLowerCase();
                                  return (
                                    bc.id.toLowerCase().includes(query) ||
                                    bc.supplier.toLowerCase().includes(query) ||
                                    (bc.supplierData?.company || '').toLowerCase().includes(query) ||
                                    formatDate(bc.date).toLowerCase().includes(query)
                                  );
                                }
                                return true;
                              })
                              .map((bc) => (
                                <CommandItem
                                  key={bc.id}
                                  value={bc.id}
                                  onSelect={() => {
                                    setFormReferenceBC(bc.id);
                                    setBcSearchOpen(false);
                                    setBcSearchQuery('');
                                  }}
                                  className="flex items-start gap-2.5 rounded-none border-b border-border px-2.5 py-2.5 last:border-b-0 data-[selected=true]:shadow-[inset_3px_0_0_hsl(var(--primary))]"
                                >
                                  <Check
                                    className={cn(
                                      "h-4 w-4 mt-0.5 flex-shrink-0",
                                      formReferenceBC === bc.id ? "opacity-100" : "opacity-0"
                                    )}
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                      <span className="font-medium text-sm truncate font-mono">
                                        {bc.id}
                                      </span>
                                      <span className="text-xs text-muted-foreground flex-shrink-0">
                                        {formatDate(bc.date)}
                                      </span>
                                    </div>
                                    <p className="break-words text-xs text-slate-600">{bc.supplierData?.company || bc.supplier}</p>
                                    <p className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                                      <span className="whitespace-nowrap text-sm font-bold text-primary">{formatMADFull(bc.total)}</span>
                                      <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                                        {bc.items?.length || 0} {t('documents.items', { defaultValue: 'articles' })}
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
                <div className="space-y-2 md:col-span-2">
                  <Label>{t('settings.warehouses')}</Label>
                  <Select value={formWarehouse} onValueChange={setFormWarehouse}>
                    <SelectTrigger>
                      <SelectValue placeholder={t('settings.activeWarehouse')} />
                    </SelectTrigger>
                    <SelectContent>
                      {warehouses.map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          {w.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="card-elevated doc-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h3 className="font-heading font-semibold text-foreground">{t('purchases.receivedItems', { defaultValue: 'Received Items' })}</h3>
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
                <Package className="w-5 h-5 text-primary" />
                <h3 className="font-heading font-semibold text-foreground">{t('documents.documentSummary', { documentType: t('documents.deliveryNote') })}</h3>
              </div>
{renderSummaryTotals(t('documents.subtotalHT'), true)}
              <div className="mt-6 space-y-2">
                <Button className="w-full gap-2 btn-primary-gradient" onClick={handleCreateDocument}>
                  <Send className="w-4 h-4" />
                  {t('documents.createDeliveryNote')}
                </Button>
                <Button variant="outline" className="w-full gap-2">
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
                  placeholder={t('purchases.searchByNoteOrSupplier', { defaultValue: 'Search by note # or supplier...' })}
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
                {/* Créer Facture Achat */}
                <Button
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
                  <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('documents.noteNumber')}</TableHead>
                  <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('documents.supplier')}</TableHead>
                  <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('common.date')}</TableHead>
                  <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('documents.items')}</TableHead>
                  <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-right">{t('documents.totalTTC')}</TableHead>
                  <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('common.status')}</TableHead>
                  <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('ui.billing')}</TableHead>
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
                  filteredDocuments.map((doc) => {
                    const isInvoiced = (doc as any).billing_status === 'invoiced';
                    return (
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
                            disabled={isInvoiced}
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
                      <TableCell className="text-right font-semibold number-cell py-2.5">
                        <CurrencyDisplay amount={doc.total} />
                      </TableCell>
                      <TableCell className="text-center py-2.5">
                        {renderStatusSelect(doc)}
                      </TableCell>
                      <TableCell className="text-center py-2.5">
                        {getBillingStatusBadge(doc)}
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
                          {/* Single BL → Facture shortcut */}
                          {!isInvoiced && (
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
                        </div>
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
      <TabsContent value="archive" className="animate-fade-in">
        <ArchiveList />
      </TabsContent>
    </Tabs>
  );
};

export default PurchaseDeliveryNoteSection;

import { useTranslation } from 'react-i18next';
import { ChevronDown, Copy, Download, Edit, Eye, FileText, Plus, Printer, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { CurrencyDisplay } from '@/components/ui/CurrencyDisplay';
import { PrelevementForm } from '@/components/sales/PrelevementForm';
import { formatDate } from '@/lib/utils';
import { useContacts } from '@/contexts/ContactsContext';
import { useProducts } from '@/contexts/ProductsContext';
import { useSalesPage } from './SalesPageContext';
import { ArchiveList, ArchiveTabTrigger } from './ArchiveList';

/**
 * Prélèvement: create form (PrelevementForm) + list. Moved out of Sales.tsx so
 * it is only downloaded when /sales/prelevements is opened. State and actions
 * come from the Sales page through useSalesPage().
 */
export const PrelevementSection = () => {
  const { t } = useTranslation();
  const { clients } = useContacts();
  const { products = [] } = useProducts();
  const {
    filteredDocuments, searchQuery, setSearchQuery,
    selectedDocuments, setSelectedDocuments, toggleDocumentSelection, renderStatusSelect,
    formatDocumentId, getClientDisplayName,
    handleViewDocument, handleEditDocument, handleDeleteDocument, handleDownloadPDF, handlePrintPDF,
    handleBulkDuplicate, handleBulkDelete, handleBulkExportPDF, handleBulkExportExcel, handleBulkExportCSV,
  } = useSalesPage();

  return (
    <Tabs defaultValue="create" className="space-y-6">
      <TabsList className="doc-tabs bg-section border border-border rounded-lg p-1.5 gap-1.5">
        <TabsTrigger
          value="create"
          className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
        >
          <Plus className="w-4 h-4" />
          <span className="sm:hidden">{t('documents.tabCreate')}</span>
          <span className="hidden sm:inline">{t('ui.createPrelevement')}</span>
        </TabsTrigger>
        <TabsTrigger
          value="list"
          className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
        >
          <FileText className="w-4 h-4" />
          <span className="sm:hidden">{t('documents.tabList')}</span>
          <span className="hidden sm:inline">{t('ui.allPrelevements')}</span>
        </TabsTrigger>
        <ArchiveTabTrigger />
      </TabsList>

      <TabsContent value="create" className="space-y-6 animate-fade-in">
        <PrelevementForm clients={clients} products={products} />
      </TabsContent>

      <TabsContent value="list" className="animate-fade-in">
        <div className="space-y-4">
          <div className="card-elevated doc-filter p-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder={t('ui.searchPrelevements')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              {/* Status filter if applicable, for now simplified or same as others */}
            </div>
          </div>

          {selectedDocuments.size > 0 && (
            <div className="card-elevated doc-selection p-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-medium text-foreground">
                {t('ui.documentsSelected', { count: selectedDocuments.size })}
              </span>
              <div className="flex flex-wrap items-center gap-2">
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
                    <DropdownMenuItem onClick={handleBulkExportCSV} disabled={selectedDocuments.size === 0}>
                      <FileText className="w-4 h-4 mr-2" />
                      {t('ui.exportCsv')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleBulkExportExcel} disabled={selectedDocuments.size === 0}>
                      <FileText className="w-4 h-4 mr-2" />
                      {t('ui.exportExcel')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          )}

          <div className="card-elevated doc-list overflow-hidden border border-border">
            <div className="overflow-x-auto lg:max-h-[560px] lg:overflow-y-auto">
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
                  <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('ui.number')}</TableHead>
                  <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('ui.client')}</TableHead>
                  <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('ui.date')}</TableHead>
                  <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('ui.total')}</TableHead>
                  <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('ui.status')}</TableHead>
                  <TableHead className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground text-center">{t('ui.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDocuments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                      {t('ui.noPrelevements')}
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
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                            onClick={() => handleDeleteDocument(doc)}
                            title={t('ui.delete')}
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

export default PrelevementSection;

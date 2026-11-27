import { useTranslation } from 'react-i18next';
import { Archive, Download, Edit, Eye, Printer, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TabsTrigger } from '@/components/ui/tabs';
import { formatDate } from '@/lib/utils';
import { formatMADFull } from '@/lib/moroccan-utils';
import { ARCHIVE_AFTER_DAYS, lastActivityDate } from '@/lib/sales-archive';
import { useSalesPage } from './SalesPageContext';

/**
 * "Archives" tab of a Ventes page: that page's finished documents not created
 * or edited for ARCHIVE_AFTER_DAYS days (rule in lib/sales-archive). Each page
 * (Factures, Devis, BL...) shows only its own archive. Editing a document
 * refreshes its last-edit date, which moves it back to the page's list.
 */
export const ArchiveList = () => {
  const { t } = useTranslation();
  const {
    archivedDocuments, searchQuery, setSearchQuery,
    formatDocumentId, getClientDisplayName, getStatusBadge,
    handleViewDocument, handleEditDocument, handleDownloadPDF, handlePrintPDF,
  } = useSalesPage();

  // Same name as the page's own list: only Divers and Prélèvement show the company name
  const clientName = (doc: (typeof archivedDocuments)[number]) =>
    doc.type === 'divers' || doc.type === 'prelevement' ? getClientDisplayName(doc) : doc.client;

  const rows = [...archivedDocuments].sort(
    (a, b) => (lastActivityDate(b)?.getTime() ?? 0) - (lastActivityDate(a)?.getTime() ?? 0),
  );

  return (
    <div className="space-y-4">
      <div className="card-elevated p-4 flex items-start gap-3">
        <Archive className="w-5 h-5 text-primary mt-0.5 shrink-0" />
        <p className="text-sm text-muted-foreground">{t('salesArchive.explanation', { days: ARCHIVE_AFTER_DAYS })}</p>
      </div>

      <div className="card-elevated p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder={t('salesArchive.search')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <div className="card-elevated overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('salesArchive.number')}</TableHead>
              <TableHead>{t('salesArchive.client')}</TableHead>
              <TableHead>{t('salesArchive.date')}</TableHead>
              <TableHead>{t('salesArchive.lastActivity')}</TableHead>
              <TableHead className="text-right">{t('salesArchive.total')}</TableHead>
              <TableHead>{t('salesArchive.status')}</TableHead>
              <TableHead className="text-right">{t('salesArchive.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                  {t('salesArchive.empty', { days: ARCHIVE_AFTER_DAYS })}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((doc) => {
                const last = lastActivityDate(doc);
                return (
                  <TableRow key={doc.id}>
                    <TableCell className="py-2.5" title={formatDocumentId(doc.id, doc.type)}>
                      <span className="inline-block bg-muted/60 border border-border/50 rounded px-2 py-0.5 font-mono text-xs text-foreground/80">
                        {formatDocumentId(doc.id, doc.type)}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-[220px] truncate text-sm font-medium" title={clientName(doc)}>
                      {clientName(doc)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(doc.date)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{last ? formatDate(last.toISOString()) : '—'}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">{formatMADFull(Number(doc.total) || 0)}</TableCell>
                    <TableCell>{getStatusBadge(String(doc.status))}</TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" title={t('salesArchive.view')} onClick={() => handleViewDocument(doc)}>
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" title={t('salesArchive.edit')} onClick={() => handleEditDocument(doc)}>
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" title="PDF" onClick={() => handleDownloadPDF(doc)}>
                          <Download className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" title={t('salesArchive.print')} onClick={() => handlePrintPDF(doc)}>
                          <Printer className="w-4 h-4" />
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
  );
};

/** The "Archives (n)" tab button, placed in a Ventes page's TabsList next to the list tab */
export const ArchiveTabTrigger = () => {
  const { t } = useTranslation();
  const { archivedDocuments } = useSalesPage();
  return (
    <TabsTrigger
      value="archive"
      className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
    >
      <Archive className="w-4 h-4" />
      {t('salesArchive.tab')}
      {archivedDocuments.length > 0 && <span className="text-xs opacity-70">({archivedDocuments.length})</span>}
    </TabsTrigger>
  );
};

import { useTranslation } from 'react-i18next';
import { CheckSquare, ChevronDown, FileSpreadsheet, FileText, FileX, Receipt, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CurrencyDisplay } from '@/components/ui/CurrencyDisplay';
import { cn, formatDate } from '@/lib/utils';
import { usePurchases } from '@/contexts/PurchasesContext';
import { usePurchasesPage } from './PurchasesPageContext';

/**
 * Relevé: purchase invoice statistics + supplier statement (filters, selection, export).
 * Moved out of Purchases.tsx so it is only downloaded when /purchases/releves is
 * opened. State and actions come from the Purchases page through usePurchasesPage().
 */
export const PurchaseStatementSection = () => {
  const { t } = useTranslation();
  const { purchaseInvoices } = usePurchases();
  const {
    purchaseInvoiceStats, getStatusBadge, formatPaymentMethod,
    filteredStatementInvoices, statementSuppliers,
    selectedStatementDocs, handleStatementDocSelection, toggleSelectAllStatementDocs,
    handleExportSelected, handleExportStatementPDF,
    stmtDateFrom, setStmtDateFrom, stmtDateTo, setStmtDateTo,
    stmtSupplierFilter, setStmtSupplierFilter, stmtTypeFilter, setStmtTypeFilter,
    stmtSupplierOpen, setStmtSupplierOpen, stmtSupplierSearch, setStmtSupplierSearch,
  } = usePurchasesPage();

  return (
    <Tabs defaultValue="statistics" className="space-y-6">
      <TabsList className="bg-section border border-border rounded-lg p-1.5 gap-1.5">
        <TabsTrigger
          value="statistics"
          className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
        >
          <TrendingUp className="w-4 h-4" />
          {t('purchases.invoiceStatistics')}
        </TabsTrigger>
        <TabsTrigger
          value="list"
          className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md transition-all"
        >
          <FileText className="w-4 h-4" />
          {t('documents.allStatements')}
        </TabsTrigger>
      </TabsList>

      {/* Purchase Invoice Statistics Tab */}
      <TabsContent value="statistics" className="space-y-6 animate-fade-in">
        {/* Statistics KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="kpi-card">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Receipt className="w-5 h-5 text-primary" />
              </div>
              <div className="stat-text">
                <p className="stat-value text-foreground">
                  {purchaseInvoiceStats.totalInvoices}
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
              <div className="stat-text">
                <p className="stat-value text-foreground">
                  {purchaseInvoiceStats.paidInvoices}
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
              <div className="stat-text">
                <p className="stat-value text-foreground">
                  {purchaseInvoiceStats.unpaidInvoices}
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
              <div className="stat-text">
                <p className="stat-value text-foreground">
                  {purchaseInvoiceStats.overdueInvoices}
                </p>
                <p className="text-sm text-muted-foreground">{t('sales.overdueInvoices')}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Amount Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="card-elevated p-6 stat-box">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">{t('sales.totalAmount')}</p>
              <TrendingUp className="w-4 h-4 text-primary" />
            </div>
            <p className="stat-value stat-value-money text-foreground">
              <CurrencyDisplay amount={purchaseInvoiceStats.totalAmount} />
            </p>
          </div>
          <div className="card-elevated p-6 stat-box">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">{t('sales.paidAmount')}</p>
              <CheckSquare className="w-4 h-4 text-success" />
            </div>
            <p className="stat-value stat-value-money text-success">
              <CurrencyDisplay amount={purchaseInvoiceStats.paidAmount} />
            </p>
          </div>
          <div className="card-elevated p-6 stat-box">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">{t('sales.unpaidAmount')}</p>
              <FileX className="w-4 h-4 text-warning" />
            </div>
            <p className="stat-value stat-value-money text-warning">
              <CurrencyDisplay amount={purchaseInvoiceStats.unpaidAmount} />
            </p>
          </div>
          <div className="card-elevated p-6 stat-box">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-muted-foreground">{t('sales.overdueAmount')}</p>
              <TrendingUp className="w-4 h-4 text-destructive" />
            </div>
            <p className="stat-value stat-value-money text-destructive">
              <CurrencyDisplay amount={purchaseInvoiceStats.overdueAmount} />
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
                  {purchaseInvoices.filter(inv => inv.paymentMethod === 'cash').length} {t('documents.invoices')}
                </span>
              </div>
              <p className="text-xl font-heading font-bold text-foreground">
                <CurrencyDisplay amount={purchaseInvoiceStats.paymentMethodBreakdown.cash} />
              </p>
            </div>
            <div className="p-4 bg-section rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-muted-foreground">{t('paymentMethods.check')}</p>
                <span className="text-xs font-medium text-muted-foreground">
                  {purchaseInvoices.filter(inv => inv.paymentMethod === 'check').length} {t('documents.invoices')}
                </span>
              </div>
              <p className="text-xl font-heading font-bold text-foreground">
                <CurrencyDisplay amount={purchaseInvoiceStats.paymentMethodBreakdown.check} />
              </p>
            </div>
            <div className="p-4 bg-section rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-muted-foreground">{t('paymentMethods.bankTransfer')}</p>
                <span className="text-xs font-medium text-muted-foreground">
                  {purchaseInvoices.filter(inv => inv.paymentMethod === 'bank_transfer').length} {t('documents.invoices')}
                </span>
              </div>
              <p className="text-xl font-heading font-bold text-foreground">
                <CurrencyDisplay amount={purchaseInvoiceStats.paymentMethodBreakdown.bank_transfer} />
              </p>
            </div>
          </div>
        </div>

        {/* Invoice Breakdown Table */}
        <div className="card-elevated overflow-hidden">
          <div className="p-6 border-b border-border">
            <h3 className="font-heading font-semibold text-foreground">{t('purchases.invoiceBreakdownByStatus')}</h3>
            <p className="text-sm text-muted-foreground mt-1">{t('purchases.detailedViewPurchaseInvoices')}</p>
          </div>
          <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow className="data-table-header hover:bg-section">
                <TableHead className="whitespace-nowrap">{t('documents.invoiceNumber')}</TableHead>
                <TableHead className="whitespace-nowrap">{t('documents.supplier')}</TableHead>
                <TableHead className="whitespace-nowrap">{t('common.date')}</TableHead>
                <TableHead className="text-right whitespace-nowrap">{t('documents.amountMAD')}</TableHead>
                <TableHead className="whitespace-nowrap">{t('documents.paymentMethod')}</TableHead>
                <TableHead className="text-center whitespace-nowrap">{t('common.status')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {purchaseInvoices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    {t('documents.noDocumentsFound')}
                  </TableCell>
                </TableRow>
              ) : (
                purchaseInvoices.map((invoice) => (
                  <TableRow key={invoice.id} className="hover:bg-section/50">
                    <TableCell className="font-mono font-medium">{invoice.id}</TableCell>
                    <TableCell>{invoice.supplier}</TableCell>
                    <TableCell>{formatDate(invoice.date)}</TableCell>
                    <TableCell className="text-right font-medium">
                      <CurrencyDisplay amount={invoice.total} />
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">{formatPaymentMethod(invoice.paymentMethod)}</span>
                    </TableCell>
                    <TableCell className="text-center">
                      {getStatusBadge(invoice.status)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          </div>
        </div>

        {/* Supplier Breakdown */}
        <div className="card-elevated overflow-hidden">
          <div className="p-6 border-b border-border">
            <h3 className="font-heading font-semibold text-foreground">{t('purchases.invoiceBreakdownBySupplier', { defaultValue: 'Invoice Breakdown by Supplier' })}</h3>
            <p className="text-sm text-muted-foreground mt-1">{t('purchases.summaryInvoicesPerSupplier', { defaultValue: 'Summary of invoices per supplier with paid/unpaid amounts' })}</p>
          </div>
          <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow className="data-table-header hover:bg-section">
                <TableHead className="whitespace-nowrap">{t('documents.supplier')}</TableHead>
                <TableHead className="text-right whitespace-nowrap">{t('sales.totalInvoices')}</TableHead>
                <TableHead className="text-right whitespace-nowrap">{t('documents.paid')}</TableHead>
                <TableHead className="text-right whitespace-nowrap">{t('documents.unpaid')}</TableHead>
                <TableHead className="text-right whitespace-nowrap">{t('sales.totalAmount')}</TableHead>
                <TableHead className="text-right whitespace-nowrap">{t('sales.paidAmount')}</TableHead>
                <TableHead className="text-right whitespace-nowrap">{t('sales.unpaidAmount')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Object.entries(purchaseInvoiceStats.supplierBreakdown).length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    {t('purchases.noSupplierDataAvailable', { defaultValue: 'No supplier data available' })}
                  </TableCell>
                </TableRow>
              ) : (
                Object.entries(purchaseInvoiceStats.supplierBreakdown)
                  .sort((a, b) => b[1].total - a[1].total)
                  .map(([supplier, stats]) => (
                    <TableRow key={supplier} className="hover:bg-section/50">
                      <TableCell className="font-medium">{supplier}</TableCell>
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

        {/* Status Summary */}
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
                  <span className="text-sm font-medium">{purchaseInvoiceStats.paidInvoices}</span>
                  <span className="text-sm font-medium text-success">
                    <CurrencyDisplay amount={purchaseInvoiceStats.paidAmount} />
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileX className="w-4 h-4 text-warning" />
                  <span className="text-sm text-muted-foreground">{t('sales.unpaidPending')}</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm font-medium">
                    {purchaseInvoiceStats.unpaidInvoices - purchaseInvoiceStats.overdueInvoices}
                  </span>
                  <span className="text-sm font-medium text-warning">
                    <CurrencyDisplay amount={purchaseInvoiceStats.unpaidAmount - purchaseInvoiceStats.overdueAmount} />
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-destructive" />
                  <span className="text-sm text-muted-foreground">{t('status.overdue')}</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm font-medium">{purchaseInvoiceStats.overdueInvoices}</span>
                  <span className="text-sm font-medium text-destructive">
                    <CurrencyDisplay amount={purchaseInvoiceStats.overdueAmount} />
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">{t('status.draft')}</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm font-medium">{purchaseInvoiceStats.draftInvoices}</span>
                  <span className="text-sm font-medium text-muted-foreground">-</span>
                </div>
              </div>
              {purchaseInvoiceStats.cancelledInvoices > 0 && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileX className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">{t('status.cancelled')}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-medium">{purchaseInvoiceStats.cancelledInvoices}</span>
                    <span className="text-sm font-medium text-muted-foreground">-</span>
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="card-elevated p-6">
            <h3 className="font-heading font-semibold text-foreground mb-4">{t('sales.paymentSummary')}</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between py-2 border-b border-border">
                <span className="text-sm text-muted-foreground">{t('purchases.totalInvoiceAmount', { defaultValue: 'Total Invoice Amount' })}</span>
                <span className="text-lg font-heading font-bold text-foreground">
                  <CurrencyDisplay amount={purchaseInvoiceStats.totalAmount} />
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-border">
                <span className="text-sm text-muted-foreground">{t('sales.paidAmount')}</span>
                <span className="text-lg font-heading font-bold text-success">
                  <CurrencyDisplay amount={purchaseInvoiceStats.paidAmount} />
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-border">
                <span className="text-sm text-muted-foreground">{t('purchases.outstandingAmount', { defaultValue: 'Outstanding Amount' })}</span>
                <span className="text-lg font-heading font-bold text-warning">
                  <CurrencyDisplay amount={purchaseInvoiceStats.unpaidAmount} />
                </span>
              </div>
              <div className="flex items-center justify-between py-3 text-lg border-t-2 border-border mt-2">
                <span className="font-semibold text-foreground">{t('purchases.paymentRate', { defaultValue: 'Payment Rate' })}</span>
                <span className="font-heading font-bold text-primary">
                  {purchaseInvoiceStats.totalAmount > 0
                    ? ((purchaseInvoiceStats.paidAmount / purchaseInvoiceStats.totalAmount) * 100).toFixed(1)
                    : 0}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </TabsContent>

      <TabsContent value="list" className="animate-fade-in">
        <div className="space-y-4">

          {/* ── Smart Filters ──────────────────────────────────────────── */}
          <div className="card-elevated p-4 space-y-3">
            <h4 className="text-sm font-semibold text-foreground">Filtres</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Date début</Label>
                <Input type="date" value={stmtDateFrom} onChange={e => setStmtDateFrom(e.target.value)} className="h-8 text-sm" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Date fin</Label>
                <Input type="date" value={stmtDateTo} onChange={e => setStmtDateTo(e.target.value)} className="h-8 text-sm" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Fournisseur</Label>
                <Popover open={stmtSupplierOpen} onOpenChange={setStmtSupplierOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="w-full h-8 text-sm font-normal justify-between px-3">
                      <span className="truncate">{stmtSupplierFilter === 'all' ? 'Tous les fournisseurs' : stmtSupplierFilter}</span>
                      <ChevronDown className="w-3.5 h-3.5 opacity-50 shrink-0 ml-1" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-64 p-0" align="start">
                    <div className="p-2 border-b">
                      <Input
                        placeholder="Rechercher un fournisseur..."
                        value={stmtSupplierSearch}
                        onChange={e => setStmtSupplierSearch(e.target.value)}
                        className="h-7 text-sm"
                        autoFocus
                      />
                    </div>
                    <div className="max-h-52 overflow-y-auto">
                      {['all', ...statementSuppliers
                        .filter(s => s.name.toLowerCase().includes(stmtSupplierSearch.toLowerCase()))
                        .map(s => s.name)
                      ].map(val => (
                        <div
                          key={val}
                          className={cn('px-3 py-2 text-sm cursor-pointer hover:bg-accent', stmtSupplierFilter === val && 'bg-primary/10 font-medium')}
                          onClick={() => { setStmtSupplierFilter(val); setStmtSupplierOpen(false); setStmtSupplierSearch(''); }}
                        >
                          {val === 'all' ? 'Tous les fournisseurs' : val}
                        </div>
                      ))}
                      {stmtSupplierSearch && statementSuppliers.filter(s => s.name.toLowerCase().includes(stmtSupplierSearch.toLowerCase())).length === 0 && (
                        <p className="px-3 py-4 text-sm text-muted-foreground text-center">Aucun fournisseur trouvé</p>
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Type de mouvement</Label>
                <Select value={stmtTypeFilter} onValueChange={(v: any) => setStmtTypeFilter(v)}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Débit &amp; Crédit</SelectItem>
                    <SelectItem value="debit">Débit uniquement</SelectItem>
                    <SelectItem value="credit">Crédit uniquement</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {(stmtDateFrom || stmtDateTo || stmtSupplierFilter !== 'all' || stmtTypeFilter !== 'all') && (
              <Button variant="ghost" size="sm" className="text-xs h-7 text-muted-foreground"
                onClick={() => { setStmtDateFrom(''); setStmtDateTo(''); setStmtSupplierFilter('all'); setStmtTypeFilter('all'); }}>
                Réinitialiser les filtres
              </Button>
            )}
          </div>

          {/* ── Summary Cards (filtered) ──────────────────────────────── */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card-elevated p-6">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-muted-foreground">{t('ledger.debit')} (Total)</p>
                <TrendingUp className="w-4 h-4 text-primary" />
              </div>
              <p className="text-2xl font-heading font-bold text-foreground">
                <CurrencyDisplay amount={filteredStatementInvoices.reduce((s, inv) => s + inv.total, 0)} />
              </p>
            </div>
            <div className="card-elevated p-6">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-muted-foreground">{t('ledger.credit')} (Versé)</p>
                <CheckSquare className="w-4 h-4 text-success" />
              </div>
              <p className="text-2xl font-heading font-bold text-success">
                <CurrencyDisplay amount={filteredStatementInvoices.reduce((s, inv) => s + ((inv as any).amount_paid || 0), 0)} />
              </p>
            </div>
            <div className="card-elevated p-6">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-muted-foreground">Solde (Reste)</p>
                <FileX className="w-4 h-4 text-destructive" />
              </div>
              <p className="text-2xl font-heading font-bold text-destructive">
                <CurrencyDisplay amount={filteredStatementInvoices.reduce((s, inv) => s + (inv.total - ((inv as any).amount_paid || 0)), 0)} />
              </p>
            </div>
          </div>

          {/* ── Grand Livre Table ──────────────────────────────────────── */}
          <div className="card-elevated overflow-hidden">
            <div className="p-4 border-b border-border flex flex-wrap justify-between items-center gap-3">
              <div>
                <h3 className="font-heading font-semibold text-foreground">{t('ledger.title')}</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {filteredStatementInvoices.length} facture{filteredStatementInvoices.length !== 1 ? 's' : ''}
                  {selectedStatementDocs.size > 0 && ` · ${selectedStatementDocs.size} sélectionnée${selectedStatementDocs.size !== 1 ? 's' : ''}`}
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleExportStatementPDF} disabled={selectedStatementDocs.size === 0} className="gap-2">
                  <FileText className="w-4 h-4" />
                  Exporter PDF
                </Button>
                <Button variant="outline" size="sm" onClick={handleExportSelected} disabled={selectedStatementDocs.size === 0} className="gap-2">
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
                    <TableHead>{t('documents.supplier')}</TableHead>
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
                      <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                        {t('documents.noDocumentsFound')}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredStatementInvoices.map((inv) => {
                      const amountPaid = (inv as any).amount_paid || 0;
                      const balance = inv.total - amountPaid;
                      const ht = (inv as any).subtotal != null ? Number((inv as any).subtotal) : inv.total / 1.2;
                      const isSelected = selectedStatementDocs.has(inv.id);
                      return (
                        <TableRow key={inv.id} className={`hover:bg-section/50 ${isSelected ? 'bg-primary/5' : ''}`}>
                          <TableCell className="text-center" style={{ width: '52px', minWidth: '52px' }}>
                            <div className="flex items-center justify-center">
                              <Checkbox checked={isSelected} onCheckedChange={() => handleStatementDocSelection(inv.id)} />
                            </div>
                          </TableCell>
                          <TableCell>{formatDate(inv.date)}</TableCell>
                          <TableCell className="max-w-[200px] truncate font-medium" title={inv.supplier}>{inv.supplier}</TableCell>
                          <TableCell className="font-mono text-sm">{inv.id}</TableCell>
                          <TableCell className="text-right font-bold"><CurrencyDisplay amount={inv.total} /></TableCell>
                          <TableCell className="text-right text-muted-foreground text-sm"><CurrencyDisplay amount={ht} /></TableCell>
                          <TableCell className="text-right text-success"><CurrencyDisplay amount={amountPaid} /></TableCell>
                          <TableCell className={`text-right font-medium ${balance > 0 ? 'text-destructive' : 'text-success'}`}><CurrencyDisplay amount={balance} /></TableCell>
                          <TableCell className="text-center">{getStatusBadge(inv.status)}</TableCell>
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
  );
};

export default PurchaseStatementSection;

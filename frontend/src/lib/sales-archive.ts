import type { SalesDocument } from '@/contexts/SalesContext';
import type { PurchaseDocument } from '@/contexts/PurchasesContext';

/**
 * Archive rule for Ventes and Achats.
 *
 * A document moves to its page's "Archives" tab once it is finished AND has not
 * been created or edited for ARCHIVE_AFTER_DAYS days. Editing a document
 * refreshes its last-edit date, so it comes back to the page's list.
 *
 * Unpaid / overdue invoices (sales and purchase) are never archived: money
 * still owed stays visible. Archiving only hides documents from the lists;
 * statistics and statements (Relevé) still count them.
 */
export const ARCHIVE_AFTER_DAYS = 60;

/** UI statuses (after status-mapper) that mean a sales document is finished */
const SALES_FINISHED: Partial<Record<SalesDocument['type'], string[]>> = {
  invoice: ['paid', 'cancelled'],
  estimate: ['accepted', 'expired', 'cancelled'],
  delivery_note: ['delivered', 'cancelled'],
  divers: ['delivered', 'cancelled'],
  credit_note: ['approved', 'cancelled'],
  prelevement: ['generated', 'cancelled'],
};

/** UI statuses that mean a purchase document is finished */
const PURCHASE_FINISHED: Partial<Record<PurchaseDocument['type'], string[]>> = {
  purchase_order: ['received', 'cancelled'],
  delivery_note: ['delivered', 'cancelled'],
  invoice: ['paid', 'cancelled'],
};

type Dated = { createdAt?: string; updatedAt?: string; date?: string };

/** Latest of creation / last edit (falls back to the document date) */
export const lastActivityDate = (doc: Dated): Date | null => {
  const times = [doc.updatedAt, doc.createdAt, doc.date]
    .filter(Boolean)
    .map((d) => new Date(d as string).getTime())
    .filter((t) => !Number.isNaN(t));
  return times.length ? new Date(Math.max(...times)) : null;
};

const isFinishedAndStale = (doc: Dated & { status: string }, finished: string[] | undefined, now: Date) => {
  if (!finished || !finished.includes(String(doc.status))) return false;
  const last = lastActivityDate(doc);
  if (!last) return false;
  return (now.getTime() - last.getTime()) / 86_400_000 > ARCHIVE_AFTER_DAYS;
};

export const isArchived = (doc: SalesDocument, now: Date = new Date()): boolean =>
  isFinishedAndStale(doc, SALES_FINISHED[doc.type], now);

export const isPurchaseArchived = (doc: PurchaseDocument, now: Date = new Date()): boolean =>
  isFinishedAndStale(doc, PURCHASE_FINISHED[doc.type], now);

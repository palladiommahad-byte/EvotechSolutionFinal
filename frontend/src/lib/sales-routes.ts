// URL slugs for each sales document type. Each type has its own page under
// /sales/<slug>, reached from the "Ventes" group in the sidebar.

export type SalesDocType =
  | 'delivery_note'
  | 'divers'
  | 'prelevement'
  | 'invoice'
  | 'estimate'
  | 'credit_note'
  | 'statement';

export const SALES_DOC_SLUGS: Record<SalesDocType, string> = {
  delivery_note: 'bons-livraison',
  divers: 'divers',
  prelevement: 'prelevements',
  invoice: 'factures',
  estimate: 'devis',
  credit_note: 'avoirs',
  statement: 'releves',
};

export const DEFAULT_SALES_DOC_TYPE: SalesDocType = 'delivery_note';

export const salesDocPath = (type: SalesDocType) => `/sales/${SALES_DOC_SLUGS[type]}`;

export const salesDocTypeFromSlug = (slug: string | undefined): SalesDocType | undefined =>
  (Object.keys(SALES_DOC_SLUGS) as SalesDocType[]).find((type) => SALES_DOC_SLUGS[type] === slug);

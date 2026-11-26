// URL slugs for each purchase document type. Each type has its own page under
// /purchases/<slug>, reached from the "Achats" group in the sidebar.

export type PurchaseDocType = 'purchase_order' | 'delivery_note' | 'invoice' | 'statement';

export const PURCHASE_DOC_SLUGS: Record<PurchaseDocType, string> = {
  purchase_order: 'bons-commande',
  delivery_note: 'bons-livraison',
  invoice: 'factures',
  statement: 'releves',
};

export const DEFAULT_PURCHASE_DOC_TYPE: PurchaseDocType = 'purchase_order';

export const purchaseDocPath = (type: PurchaseDocType) => `/purchases/${PURCHASE_DOC_SLUGS[type]}`;

export const purchaseDocTypeFromSlug = (slug: string | undefined): PurchaseDocType | undefined =>
  (Object.keys(PURCHASE_DOC_SLUGS) as PurchaseDocType[]).find((type) => PURCHASE_DOC_SLUGS[type] === slug);

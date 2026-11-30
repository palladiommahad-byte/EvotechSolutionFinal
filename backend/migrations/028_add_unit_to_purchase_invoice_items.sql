-- The "Facture Achat from BL(s)" flow writes a unit per line.
-- Existing databases created before this column was introduced are upgraded safely.
ALTER TABLE purchase_invoice_items
    ADD COLUMN IF NOT EXISTS unit VARCHAR(50);

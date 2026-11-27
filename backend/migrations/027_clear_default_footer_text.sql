-- footer_text is shown as the city ("Lieu") on documents. Older versions filled it
-- with a default thank-you sentence, which then printed as the place. Clear only
-- that exact sentence; anything the user typed is kept.
UPDATE company_settings
SET footer_text = ''
WHERE footer_text = 'Merci pour votre confiance. Paiement à 30 jours. TVA 20%.';

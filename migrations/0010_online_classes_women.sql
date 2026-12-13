-- The online classes in the December 2026 brochure are for women only (confirmed by the centre, 13 Dec 2026).
UPDATE classes SET audience = 'Women' WHERE place = 'ഓൺലൈൻ' AND title = 'ഓൺലൈൻ ക്ലാസ്' AND audience IS NULL;

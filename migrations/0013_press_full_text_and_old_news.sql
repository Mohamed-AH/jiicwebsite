-- The Malayalam News now publishes at themalayalamnews.com; the tie-up covers both addresses.
INSERT OR IGNORE INTO papers (name, host, tie_up, rules) VALUES
  ('The Malayalam News', 'themalayalamnews.com', 1, '{"dropImages":["/uploads/Ads/"]}');

-- The October to December 2026 press stories come from papers with a tie-up, so they show the
-- paper's own report and photo with credit. The site reads each report after this runs
-- (src/lib/news/fill.ts); until then, and if a page can't be read, the summary stays.
UPDATE news SET permission = 'granted', updated_by = 'press-fill'
WHERE kind = 'press' AND updated_by = 'press-import' AND body_html IS NULL;

-- Old news from the previous website (2015 to 2020) is taken off; its old addresses now open the news page.
DELETE FROM news WHERE year < 2026;

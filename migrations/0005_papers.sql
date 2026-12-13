-- Papers with a tie-up. Imports from these default to full text with credit.
-- The rules are read by the news importer (src/lib/news/extract.ts).
INSERT OR IGNORE INTO papers (name, host, tie_up, rules) VALUES
  ('Pravasi Pathram', 'pravasipathram.com', 1, '{"dropImages":["/uploads/Ads/"],"dateText":true}'),
  ('Madhyamam', 'madhyamam.com', 1, '{"dropSelectors":["[id^=div-gpt-ad]","[class*=advert]","[class*=ad-slot]","[class*=adslot]"]}'),
  ('The Malayalam News', 'malayalamnewsdaily.com', 1, '{"dropImages":["/uploads/Ads/"]}');

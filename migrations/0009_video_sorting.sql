-- Sorting the video library: each video gets a programme, up to two topics, its year and (for the Madrasa) its academic year.
-- programme/topics/year/season/sort_how are filled by the site's rules (src/lib/videos/sorting.ts) and redone whenever
-- sorted_v is older than the rules. programme_set/topics_set are an editor's choice and always win. topics are stored ",fiqh,aqeedah,".
ALTER TABLE videos ADD COLUMN programme TEXT;
ALTER TABLE videos ADD COLUMN sort_how TEXT;
ALTER TABLE videos ADD COLUMN topics TEXT;
ALTER TABLE videos ADD COLUMN year INTEGER;
ALTER TABLE videos ADD COLUMN season TEXT;
ALTER TABLE videos ADD COLUMN sorted_v INTEGER;
ALTER TABLE videos ADD COLUMN programme_set TEXT;
ALTER TABLE videos ADD COLUMN topics_set TEXT;
ALTER TABLE shelves ADD COLUMN programme TEXT;
CREATE INDEX IF NOT EXISTS videos_sorted ON videos (sorted_v);
CREATE INDEX IF NOT EXISTS videos_prog ON videos (hidden, programme, published_at DESC);
-- The old single filter becomes the editor's programme where it maps cleanly; Classes and Events are left to the new rules,
-- because they could mean several programmes. The old filter columns stay, unused, so nothing is lost.
UPDATE videos SET programme_set = CASE filter WHEN 'Q&A' THEN 'qa' WHEN 'Speeches' THEN 'talks' WHEN 'Kids' THEN 'madrasa' END WHERE filter IS NOT NULL AND programme_set IS NULL;
UPDATE shelves SET programme = CASE filter WHEN 'Q&A' THEN 'qa' WHEN 'Speeches' THEN 'talks' WHEN 'Kids' THEN 'madrasa' END WHERE filter IS NOT NULL AND programme IS NULL;

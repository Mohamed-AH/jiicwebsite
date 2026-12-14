-- Video series: a shelf with series_page = 1 shows on the Series page (/videos/series/), in a group, with its parts in order.
-- grp is one of ramadan, daily, family, talks, other (src/lib/videos/series-core.ts). part_order is oldest (part 1 is the
-- first one published), playlist (YouTube's own order) or newest. series_sort orders series inside their group.
-- description and description_ml are optional; without them the page shows the playlist's own YouTube description.
ALTER TABLE shelves ADD COLUMN grp TEXT;
ALTER TABLE shelves ADD COLUMN description TEXT;
ALTER TABLE shelves ADD COLUMN description_ml TEXT;
ALTER TABLE shelves ADD COLUMN part_order TEXT NOT NULL DEFAULT 'oldest';
ALTER TABLE shelves ADD COLUMN series_sort INTEGER NOT NULL DEFAULT 0;
-- The channel's ten teaching playlists, as listed on YouTube in December 2026. Arts Day, Sports Day and the clip playlists stay out.
-- visible = 0 keeps them off the old rows at the foot of the Videos page; the Series page is their place.
-- A playlist that already has a shelf keeps it, and only gains the series details.
INSERT INTO shelves (kind, playlist_id, slug, title, title_ml, sort, visible, series_page, grp, series_sort)
  SELECT 'playlist', 'PLxOj64bOrt0WF3A2i2wa4blHHjyULIUZ0', 'rayyan-gate', 'Rayyan Gate', 'റയ്യാൻ കവാടം', 0, 0, 1, 'ramadan', 10
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE playlist_id = 'PLxOj64bOrt0WF3A2i2wa4blHHjyULIUZ0' OR slug = 'rayyan-gate');
INSERT INTO shelves (kind, playlist_id, slug, title, title_ml, sort, visible, series_page, grp, series_sort)
  SELECT 'playlist', 'PLxOj64bOrt0XytXVu03SHf4yfaHL0Hg3b', 'ibad-ar-rahman', 'Ibad ar-Rahman', 'ഇബാദു റഹ്മാൻ', 0, 0, 1, 'ramadan', 20
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE playlist_id = 'PLxOj64bOrt0XytXVu03SHf4yfaHL0Hg3b' OR slug = 'ibad-ar-rahman');
INSERT INTO shelves (kind, playlist_id, slug, title, title_ml, sort, visible, series_page, grp, series_sort)
  SELECT 'playlist', 'PLxOj64bOrt0VE29si960QSXa8JqUYFzMW', 'ayat-al-kursi-and-al-mulk', 'Ayat al-Kursi and Surat al-Mulk', 'ആയത്തുൽ കുർസി, സൂറതുൽ മുൽക്', 0, 0, 1, 'ramadan', 30
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE playlist_id = 'PLxOj64bOrt0VE29si960QSXa8JqUYFzMW' OR slug = 'ayat-al-kursi-and-al-mulk');
INSERT INTO shelves (kind, playlist_id, slug, title, title_ml, sort, visible, series_page, grp, series_sort)
  SELECT 'playlist', 'PLxOj64bOrt0Vbl-zitIuTi-IrRP_lycLM', 'amal-al-yawm-wal-laylah', 'Deeds of the Day and Night', 'عمل اليوم والليلة', 0, 0, 1, 'daily', 10
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE playlist_id = 'PLxOj64bOrt0Vbl-zitIuTi-IrRP_lycLM' OR slug = 'amal-al-yawm-wal-laylah');
INSERT INTO shelves (kind, playlist_id, slug, title, title_ml, sort, visible, series_page, grp, series_sort)
  SELECT 'playlist', 'PLxOj64bOrt0WkmMUTQA4RWGLxR6cwLtXb', 'usratun-hasanah', 'Usratun Hasanah', 'ഉസ്റതുൻ ഹസന', 0, 0, 1, 'family', 10
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE playlist_id = 'PLxOj64bOrt0WkmMUTQA4RWGLxR6cwLtXb' OR slug = 'usratun-hasanah');
INSERT INTO shelves (kind, playlist_id, slug, title, title_ml, sort, visible, series_page, grp, series_sort)
  SELECT 'playlist', 'PLxOj64bOrt0Wg7_PcPOgoPKPIp_D3ZgCu', 'islamic-parenting', 'Islamic Parenting', 'ഇസ്‌ലാമിക് പാരന്റിംഗ്', 0, 0, 1, 'family', 20
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE playlist_id = 'PLxOj64bOrt0Wg7_PcPOgoPKPIp_D3ZgCu' OR slug = 'islamic-parenting');
INSERT INTO shelves (kind, playlist_id, slug, title, title_ml, sort, visible, series_page, grp, series_sort, part_order)
  SELECT 'playlist', 'PLxOj64bOrt0UcFQmMqp7f6DfsSrzJJeTf', 'talks', 'Talks', 'പ്രഭാഷണങ്ങൾ', 0, 0, 1, 'talks', 10, 'newest'
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE playlist_id = 'PLxOj64bOrt0UcFQmMqp7f6DfsSrzJJeTf' OR slug = 'talks');
INSERT INTO shelves (kind, playlist_id, slug, title, title_ml, sort, visible, series_page, grp, series_sort)
  SELECT 'playlist', 'PLxOj64bOrt0VXcGFiY3uxvdfdFavaTlCw', 'debates', 'Debates', 'സംവാദങ്ങൾ', 0, 0, 1, 'talks', 20
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE playlist_id = 'PLxOj64bOrt0VXcGFiY3uxvdfdFavaTlCw' OR slug = 'debates');
INSERT INTO shelves (kind, playlist_id, slug, title, title_ml, sort, visible, series_page, grp, series_sort)
  SELECT 'playlist', 'PLxOj64bOrt0Uuzll-AaZ9yaq4AZQs2lWV', 'questions-and-answers', 'Questions and answers', 'ചോദ്യോത്തരങ്ങൾ', 0, 0, 1, 'talks', 30
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE playlist_id = 'PLxOj64bOrt0Uuzll-AaZ9yaq4AZQs2lWV' OR slug = 'questions-and-answers');
INSERT INTO shelves (kind, playlist_id, slug, title, title_ml, sort, visible, series_page, grp, series_sort)
  SELECT 'playlist', 'PLxOj64bOrt0Xmai2DF4p2Xo3G63M9ExO-', 'face-to-face', 'Face to face', 'മുഖാമുഖം', 0, 0, 1, 'talks', 40
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE playlist_id = 'PLxOj64bOrt0Xmai2DF4p2Xo3G63M9ExO-' OR slug = 'face-to-face');
UPDATE shelves SET series_page = 1,
  grp = CASE playlist_id
    WHEN 'PLxOj64bOrt0WF3A2i2wa4blHHjyULIUZ0' THEN 'ramadan' WHEN 'PLxOj64bOrt0XytXVu03SHf4yfaHL0Hg3b' THEN 'ramadan' WHEN 'PLxOj64bOrt0VE29si960QSXa8JqUYFzMW' THEN 'ramadan'
    WHEN 'PLxOj64bOrt0Vbl-zitIuTi-IrRP_lycLM' THEN 'daily'
    WHEN 'PLxOj64bOrt0WkmMUTQA4RWGLxR6cwLtXb' THEN 'family' WHEN 'PLxOj64bOrt0Wg7_PcPOgoPKPIp_D3ZgCu' THEN 'family'
    ELSE 'talks' END
  WHERE grp IS NULL AND playlist_id IN ('PLxOj64bOrt0WF3A2i2wa4blHHjyULIUZ0', 'PLxOj64bOrt0XytXVu03SHf4yfaHL0Hg3b', 'PLxOj64bOrt0VE29si960QSXa8JqUYFzMW',
    'PLxOj64bOrt0Vbl-zitIuTi-IrRP_lycLM', 'PLxOj64bOrt0WkmMUTQA4RWGLxR6cwLtXb', 'PLxOj64bOrt0Wg7_PcPOgoPKPIp_D3ZgCu', 'PLxOj64bOrt0UcFQmMqp7f6DfsSrzJJeTf',
    'PLxOj64bOrt0VXcGFiY3uxvdfdFavaTlCw', 'PLxOj64bOrt0Uuzll-AaZ9yaq4AZQs2lWV', 'PLxOj64bOrt0Xmai2DF4p2Xo3G63M9ExO-');

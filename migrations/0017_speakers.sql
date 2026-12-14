-- Speakers: who gives each talk, found from the names in video titles.
-- The starting list of speakers and their spellings lives in src/lib/videos/speakers-seed.ts and is added on first
-- use; editors change names, spellings and merges on the Desk. A video's speakers are kept as ",3,7," like topics.

CREATE TABLE IF NOT EXISTS speakers (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  name_ml TEXT,
  spellings TEXT,                         -- one per line; NULL means the starting list's spellings
  hidden INTEGER NOT NULL DEFAULT 0,
  merged_into INTEGER,                    -- set when an editor merges this speaker into another
  edited INTEGER NOT NULL DEFAULT 0,      -- 1 once an editor changes the names, so the starting list leaves them
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

ALTER TABLE videos ADD COLUMN speakers_auto TEXT;
ALTER TABLE videos ADD COLUMN speakers_set TEXT;
ALTER TABLE videos ADD COLUMN speakers_v INTEGER;

INSERT OR IGNORE INTO settings (key, value) VALUES ('speakers_rev', '1');

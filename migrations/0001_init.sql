-- JIIC website database (Cloudflare D1). Applied automatically on first request
-- (src/lib/db.ts) and also usable with `cf d1 migrations apply`.

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by TEXT
);

-- Notices and posters: admissions, events, exams, general
CREATE TABLE IF NOT EXISTS notices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL DEFAULT 'general' CHECK (type IN ('admission','event','exam','general')),
  title TEXT NOT NULL,
  title_ml TEXT,
  caption TEXT,
  poster_text TEXT,           -- the poster's key facts as text, for screen readers and search
  image_key TEXT,             -- R2 key in the media bucket
  image_alt TEXT,
  image_w INTEGER,
  image_h INTEGER,
  pdf_key TEXT,
  link_url TEXT,
  link_label TEXT,
  programme TEXT,             -- madrasa | al-fitrah | tahfeez | summer-class
  show_from TEXT NOT NULL,    -- YYYY-MM-DD, Jeddah time
  show_until TEXT,            -- YYYY-MM-DD inclusive; NULL = until removed
  pinned INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft','published','archived')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by TEXT
);
CREATE INDEX IF NOT EXISTS notices_live ON notices (status, show_from, show_until);

-- Weekly timetable (recurring)
CREATE TABLE IF NOT EXISTS classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  title_lang TEXT NOT NULL DEFAULT 'en',  -- en | ml | ar
  category TEXT,                          -- quran | hadith | madrasa | tahfeez | talk | family | kids
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6), -- 0 = Sunday
  start_time TEXT NOT NULL,               -- HH:MM
  end_time TEXT,
  teacher TEXT,
  place TEXT,
  online_url TEXT,
  audience TEXT,                          -- Men | Women | Families | Children
  language TEXT,                          -- Malayalam | Arabic | English
  notes TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by TEXT
);
-- One-off changes for a given date ("this week only")
CREATE TABLE IF NOT EXISTS class_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  on_date TEXT NOT NULL,                  -- YYYY-MM-DD
  status TEXT NOT NULL CHECK (status IN ('cancelled','changed')),
  start_time TEXT,
  place TEXT,
  teacher TEXT,
  note TEXT,
  UNIQUE (class_id, on_date)
);

-- News, reports, activities and imported newspaper articles
CREATE TABLE IF NOT EXISTS news (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  year INTEGER NOT NULL,
  kind TEXT NOT NULL DEFAULT 'announcement' CHECK (kind IN ('press','announcement','report','activity')),
  title TEXT NOT NULL,
  title_lang TEXT NOT NULL DEFAULT 'en',
  forwarded_headline TEXT,
  excerpt TEXT,
  body_html TEXT,                         -- sanitised allow-list HTML
  body_lang TEXT NOT NULL DEFAULT 'en',
  lead_image_key TEXT,
  lead_image_alt TEXT,
  lead_image_caption TEXT,
  author TEXT,
  publisher TEXT,                         -- newspaper name for press items
  source_url TEXT,                        -- original article
  permission TEXT NOT NULL DEFAULT 'own' CHECK (permission IN ('granted','not_granted','own')),
  summary TEXT,                           -- JIIC-written summary when permission is not granted
  also_covered_by TEXT,                   -- JSON [{publisher, url}]
  event_date TEXT,                        -- for activities
  event_place TEXT,
  video_id TEXT,                          -- related YouTube video
  published_at TEXT,                      -- paper's publish date or JIIC's
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  legacy_url TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by TEXT,
  UNIQUE (year, slug)
);
CREATE INDEX IF NOT EXISTS news_pub ON news (status, published_at DESC);
CREATE INDEX IF NOT EXISTS news_source ON news (source_url);

-- Newspapers with a tie-up: imports from these default to full text with credit
CREATE TABLE IF NOT EXISTS papers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  host TEXT NOT NULL UNIQUE,
  tie_up INTEGER NOT NULL DEFAULT 1,
  rules TEXT                              -- JSON site rules for the importer
);

-- YouTube mirror (filled by the scheduled sync)
CREATE TABLE IF NOT EXISTS videos (
  id TEXT PRIMARY KEY,                    -- YouTube video id
  title TEXT NOT NULL,
  description TEXT,
  published_at TEXT,
  duration_s INTEGER,
  is_short INTEGER NOT NULL DEFAULT 0,
  live_state TEXT,                        -- none | upcoming | live | completed
  scheduled_start TEXT,
  actual_start TEXT,
  thumb_url TEXT,
  view_count INTEGER,
  hidden INTEGER NOT NULL DEFAULT 0,      -- hidden from the site by an editor
  filter TEXT,                            -- Speeches | Classes | Q&A | Events | Kids (override)
  news_id INTEGER,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS videos_pub ON videos (hidden, is_short, published_at DESC);
CREATE TABLE IF NOT EXISTS playlists (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  item_count INTEGER,
  thumb_url TEXT,
  published_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS playlist_items (
  playlist_id TEXT NOT NULL,
  video_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  PRIMARY KEY (playlist_id, video_id)
);
-- Editor-arranged shelves on the Videos page
CREATE TABLE IF NOT EXISTS shelves (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL DEFAULT 'playlist' CHECK (kind IN ('playlist','collection')),
  playlist_id TEXT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  title_ml TEXT,
  filter TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1,
  series_page INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS collection_items (
  shelf_id INTEGER NOT NULL REFERENCES shelves(id) ON DELETE CASCADE,
  video_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  PRIMARY KEY (shelf_id, video_id)
);

-- Exams and results (private; looked up one record at a time)
CREATE TABLE IF NOT EXISTS exams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  title_ml TEXT,
  academic_year TEXT,
  mode TEXT NOT NULL DEFAULT 'lookup' CHECK (mode IN ('lookup','roll_only','pdf','link')),
  second_field TEXT,                      -- dob | mobile (for lookup mode)
  subjects TEXT,                          -- JSON [name]
  pdf_key TEXT,
  link_url TEXT,
  publish_at TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by TEXT
);
CREATE TABLE IF NOT EXISTS results (
  exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  roll TEXT NOT NULL,
  name TEXT NOT NULL,
  check_value TEXT,                       -- normalised dob (YYYY-MM-DD) or last 9 digits of mobile
  class_name TEXT,
  marks TEXT,                             -- JSON {subject: mark}
  total TEXT,
  grade TEXT,
  rank TEXT,
  PRIMARY KEY (exam_id, roll)
);

-- Related organisations
CREATE TABLE IF NOT EXISTS affiliations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  name_ml TEXT,
  logo_key TEXT,
  url TEXT,
  description TEXT,
  relationship TEXT NOT NULL DEFAULT 'partner' CHECK (relationship IN ('parent','wing','partner')),
  show_about INTEGER NOT NULL DEFAULT 1,
  show_footer INTEGER NOT NULL DEFAULT 0,
  show_menu INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','retired')),
  legacy_path TEXT,
  sort INTEGER NOT NULL DEFAULT 0
);

-- Who changed what, when
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL DEFAULT (datetime('now')),
  who TEXT,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  detail TEXT
);

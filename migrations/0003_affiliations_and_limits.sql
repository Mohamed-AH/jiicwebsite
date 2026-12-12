-- The groups shown on the old About page. JIIC can change or add to these in the Desk.
INSERT INTO affiliations (name, name_ml, url, description, relationship, show_about, sort, legacy_path)
SELECT 'Niche of Truth', 'നിച്ച് ഓഫ് ട്രൂത്ത്', 'http://nicheoftruthonline.com/', 'Dawah work that introduces Islam to people of other faiths.', 'partner', 1, 1, NULL
WHERE NOT EXISTS (SELECT 1 FROM affiliations WHERE name = 'Niche of Truth');
INSERT INTO affiliations (name, name_ml, url, description, relationship, show_about, sort)
SELECT 'MSM Jeddah', 'എം.എസ്.എം ജിദ്ദ', 'https://www.facebook.com/msm-jeddah-104052734353554', 'The students'' wing in Jeddah.', 'wing', 1, 2
WHERE NOT EXISTS (SELECT 1 FROM affiliations WHERE name = 'MSM Jeddah');
INSERT INTO affiliations (name, name_ml, url, description, relationship, show_about, sort)
SELECT 'MGM Jeddah', 'എം.ജി.എം ജിദ്ദ', NULL, 'The women''s wing in Jeddah.', 'wing', 1, 3
WHERE NOT EXISTS (SELECT 1 FROM affiliations WHERE name = 'MGM Jeddah');

-- Failed result lookups per visitor (hashed address) per ten-minute window.
CREATE TABLE IF NOT EXISTS lookup_limits (
  key TEXT NOT NULL,
  window TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (key, window)
);

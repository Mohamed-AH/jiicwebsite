-- Classes tied to a prayer ("after Isha") keep start_time as a rough clock time for calendars,
-- and time_rel says which prayer. The timetable shows the words and works out the time for each date.
ALTER TABLE classes ADD COLUMN time_rel TEXT;

-- Take out the sample classes that previews added, and their one-off changes, so the real timetable replaces them.
DELETE FROM class_changes WHERE class_id IN (SELECT id FROM classes WHERE teacher IN ('Teacher name', 'Guest speaker', 'Madrasa staff'));
DELETE FROM classes WHERE teacher IN ('Teacher name', 'Guest speaker', 'Madrasa staff');

-- The weekly Quran and Hadith classes from the centre's December 2026 brochure.
-- Each is added only if a class with the same name, day and place is not already there.
INSERT INTO classes (title, title_lang, category, weekday, start_time, time_rel, teacher, place, audience, language, sort)
SELECT v.column1, 'ml', v.column2, v.column3, v.column4, v.column5, v.column6, v.column7, v.column8, 'Malayalam', v.column9
FROM (VALUES
  ('ഖുർആൻ പഠനക്ലാസ്', 'quran', 5, '11:00', NULL, 'ഫിറോസ് കൊയിലാണ്ടി', 'JIIC ഓഡിറ്റോറിയം', NULL, 1),
  ('ഖുർആൻ പഠനക്ലാസ്', 'quran', 5, '13:05', 'after_jumuah', 'ശിഹാബ് സലഫി എടക്കര', 'അൽ-ഹനാൻ പോളി ക്ലിനിക്, വസീരിയ്യ', 'WomenWelcome', 2),
  ('ഹദീസ് പഠന ക്ലാസ്സ്', 'hadith', 5, '17:15', 'before_maghrib_30', 'ഇസ്സുദ്ദീൻ സ്വലാഹി', 'JIIC ഓഡിറ്റോറിയം', NULL, 3),
  ('പ്രതിവാര പ്രഭാഷണം', 'talk', 5, '18:00', 'after_maghrib', 'പ്രമുഖ പണ്ഡിതന്മാർ', 'JIIC ഓഡിറ്റോറിയം', 'WomenWelcome', 4),
  ('ഖുർആൻ പഠനക്ലാസ്', 'quran', 1, '19:30', 'after_isha', 'ഇസ്സുദ്ദീൻ സ്വലാഹി', 'ന്യൂ ഗുലൈൽ പോളി ക്ലിനിക്, മഹ്ജർ', NULL, 5),
  ('ഖുർആനിലെ പ്രാർത്ഥനകൾ', 'quran', 2, '19:30', 'after_isha', 'ശിഹാബ് സലഫി എടക്കര', 'തൈസീർ ജാലിയാത്ത്', NULL, 6),
  ('ഖുർആൻ പഠനക്ലാസ്', 'quran', 3, '19:30', 'after_isha', 'ശിഹാബ് സലഫി എടക്കര', 'അൽ റയാൻ പോളി ക്ലിനിക്, ഷറഫിയ', 'WomenWelcome', 7),
  ('ഖുർആൻ പഠനക്ലാസ്', 'quran', 4, '22:30', NULL, 'ഇസ്സുദ്ദീൻ സ്വലാഹി', 'JIIC ഓഡിറ്റോറിയം', 'WomenWelcome', 8),
  ('ഖുർആൻ പഠനക്ലാസ്', 'quran', 2, '19:00', NULL, NULL, 'ബാഗ്ദാദിയ', 'Women', 9),
  ('ഖുർആൻ പഠനക്ലാസ്', 'quran', 4, '19:15', NULL, NULL, 'JIIC ഓഡിറ്റോറിയം', 'Women', 10),
  ('ഓൺലൈൻ ക്ലാസ്', NULL, 6, '16:30', NULL, NULL, 'ഓൺലൈൻ', NULL, 11),
  ('ഓൺലൈൻ ക്ലാസ്', NULL, 1, '16:30', NULL, NULL, 'ഓൺലൈൻ', NULL, 12),
  ('ഓൺലൈൻ ക്ലാസ്', NULL, 2, '16:30', NULL, NULL, 'ഓൺലൈൻ', NULL, 13),
  ('ഓൺലൈൻ ക്ലാസ്', NULL, 3, '16:30', NULL, NULL, 'ഓൺലൈൻ', NULL, 14),
  ('ഓൺലൈൻ ക്ലാസ്', NULL, 3, '19:00', NULL, NULL, 'ഓൺലൈൻ', NULL, 15)
) AS v
WHERE NOT EXISTS (
  SELECT 1 FROM classes c WHERE c.title = v.column1 AND c.weekday = v.column3 AND c.start_time = v.column4 AND c.place = v.column7
);

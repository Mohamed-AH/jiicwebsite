-- Two current notices taken from JIIC's own Facebook posts (13 Dec 2026), replacing the sample notices.
-- Text only: the Al-Fitrah poster shows 055 627 8966, which is closed, so the poster image is not used.
-- The Malayalam lines are JIIC's own wording from the post.
INSERT INTO notices (type, title, title_ml, caption, poster_text, programme, show_from, pinned, link_url, link_label, updated_by)
SELECT 'general',
  'Ahlul Quran: learn the Quran at any age',
  'അഹ്‌ലുൽ ഖുർആൻ',
  'ഖുർആൻ പഠിക്കാം | പാരായണം ശുദ്ധീകരിക്കാം | ഹിഫ്‌ള് ഭദ്രമാക്കാം. പുരുഷന്മാർക്കും സ്ത്രീകൾക്കും കുട്ടികൾക്കും മുതിർന്നവർക്കും ഒരുപോലെ പങ്കെടുക്കാം.',
  'Ahlul Quran, a Quran learning programme of Jeddah Indian Islahi Center. Basic study from the Arabic letters to reading the Quran; correcting recitation with the rules of tajweed; hifz revision for those who have memorised; live hifz classes for adults and children. Open to men, women and children, with separate arrangements for women. Started on 4 December 2026. Register with the online form, or call 055 729 5962, 012 653 2022 or 055 627 4590.',
  'tahfeez', '2026-12-13', 1,
  'https://forms.gle/7f5dzyV5XJMuM2ns6', 'രജിസ്ട്രേഷൻ · Register', 'facebook-import'
WHERE NOT EXISTS (SELECT 1 FROM notices WHERE title = 'Ahlul Quran: learn the Quran at any age');

INSERT INTO notices (type, title, title_ml, caption, poster_text, programme, show_from, pinned, link_url, updated_by)
SELECT 'admission',
  'Jeddah Al-Fitrah admissions 2026–27',
  'അൽ ഫിത്റ അഡ്മിഷൻ 2026–27',
  'A three-year integrated programme for children aged 3 to 4.',
  'Jeddah Al-Fitrah, admissions open for a new batch in 2026–27. A three-year integrated programme for children aged 3 to 4: Quran memorisation (1 to 2 juz), complete recitation with tajweed, hadith and seerah. Preparation to join Class 1, a mothers'' programme, teaching in Arabic and English, and support for the mother tongue and national language. Email jeddahalfitrah@gmail.com or call 012 653 2022.',
  'al-fitrah', '2026-12-13', 0,
  '/admissions/', 'facebook-import'
WHERE NOT EXISTS (SELECT 1 FROM notices WHERE title = 'Jeddah Al-Fitrah admissions 2026–27');

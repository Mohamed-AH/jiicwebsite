-- Theme series: talks gathered from across the channel by words in their titles (parenting, the hereafter and so on).
-- A theme is a hand-picked shelf (kind 'collection') with theme = 1. Its talks are every video whose title holds one of
-- theme_words (one per line), plus any videos listed by hand, minus theme_skip (words or YouTube links, one per line).
-- theme_words NULL means the suggested words for that slug in src/lib/videos/series-core.ts (THEME_WORDS).
ALTER TABLE shelves ADD COLUMN theme INTEGER NOT NULL DEFAULT 0;
ALTER TABLE shelves ADD COLUMN theme_words TEXT;
ALTER TABLE shelves ADD COLUMN theme_skip TEXT;
-- Ten themes to start with. They list newest first, as separate talks rather than numbered parts.
INSERT INTO shelves (kind, slug, title, title_ml, sort, visible, series_page, grp, series_sort, part_order, theme, description, description_ml)
  SELECT 'collection', 'parenting', 'Parenting', 'സന്താന പരിപാലനം', 0, 0, 1, 'family', 30, 'newest', 1, 'Talks on raising children, gathered from across the years.', 'മക്കളെ വളർത്തുന്നതിനെക്കുറിച്ച് പല വർഷങ്ങളിലായി നടന്ന ക്ലാസുകൾ ഒരിടത്ത്.'
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE slug = 'parenting');
INSERT INTO shelves (kind, slug, title, title_ml, sort, visible, series_page, grp, series_sort, part_order, theme, description, description_ml)
  SELECT 'collection', 'marriage-and-family', 'Marriage and family life', 'ദാമ്പത്യവും കുടുംബവും', 0, 0, 1, 'family', 40, 'newest', 1, 'Talks on marriage, husband and wife, and keeping the family close.', 'വിവാഹം, ദാമ്പത്യം, കുടുംബബന്ധങ്ങൾ എന്നിവയെക്കുറിച്ചുള്ള ക്ലാസുകൾ ഒരിടത്ത്.'
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE slug = 'marriage-and-family');
INSERT INTO shelves (kind, slug, title, title_ml, sort, visible, series_page, grp, series_sort, part_order, theme, description, description_ml)
  SELECT 'collection', 'women', 'Women in Islam', 'ഇസ്‌ലാമിലെ സ്ത്രീ', 0, 0, 1, 'family', 50, 'newest', 1, 'Talks on the place and rights of women in Islam.', 'ഇസ്‌ലാമിൽ സ്ത്രീയുടെ സ്ഥാനവും അവകാശങ്ങളും വിശദീകരിക്കുന്ന ക്ലാസുകൾ.'
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE slug = 'women');
INSERT INTO shelves (kind, slug, title, title_ml, sort, visible, series_page, grp, series_sort, part_order, theme, description, description_ml)
  SELECT 'collection', 'tawheed-and-belief', 'Tawheed and belief', 'തൗഹീദും വിശ്വാസവും', 0, 0, 1, 'faith', 10, 'newest', 1, 'Talks on tawheed, faith and keeping clear of shirk.', 'തൗഹീദ്, ഈമാൻ, ശിർക്കിൽ നിന്നുള്ള അകൽച്ച എന്നിവയെക്കുറിച്ചുള്ള ക്ലാസുകൾ.'
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE slug = 'tawheed-and-belief');
INSERT INTO shelves (kind, slug, title, title_ml, sort, visible, series_page, grp, series_sort, part_order, theme, description, description_ml)
  SELECT 'collection', 'prayer-and-worship', 'Prayer and worship', 'നമസ്കാരവും ആരാധനയും', 0, 0, 1, 'faith', 20, 'newest', 1, 'Talks on prayer, dhikr, dua, zakat, Hajj and other acts of worship.', 'നമസ്കാരം, ദിക്ർ, ദുആ, സകാത്ത്, ഹജ്ജ് തുടങ്ങിയ ആരാധനകളെക്കുറിച്ചുള്ള ക്ലാസുകൾ.'
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE slug = 'prayer-and-worship');
INSERT INTO shelves (kind, slug, title, title_ml, sort, visible, series_page, grp, series_sort, part_order, theme, description, description_ml)
  SELECT 'collection', 'understanding-the-quran', 'Understanding the Quran', 'ഖുർആൻ പഠനം', 0, 0, 1, 'faith', 30, 'newest', 1, 'Talks that explain the Quran and its surahs.', 'ഖുർആനും അതിലെ സൂറത്തുകളും വിശദീകരിക്കുന്ന ക്ലാസുകൾ.'
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE slug = 'understanding-the-quran');
INSERT INTO shelves (kind, slug, title, title_ml, sort, visible, series_page, grp, series_sort, part_order, theme, description, description_ml)
  SELECT 'collection', 'death-and-hereafter', 'Death and the hereafter', 'മരണവും പരലോകവും', 0, 0, 1, 'faith', 40, 'newest', 1, 'Talks on death, the grave, the Day of Judgement, Paradise and Hell.', 'മരണം, ഖബ്ർ, ഖിയാമത്ത് നാൾ, സ്വർഗം, നരകം എന്നിവയെക്കുറിച്ചുള്ള ക്ലാസുകൾ.'
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE slug = 'death-and-hereafter');
INSERT INTO shelves (kind, slug, title, title_ml, sort, visible, series_page, grp, series_sort, part_order, theme, description, description_ml)
  SELECT 'collection', 'life-of-the-prophet', 'Life of the Prophet ﷺ', 'പ്രവാചക ജീവിതം', 0, 0, 1, 'seerah', 10, 'newest', 1, 'Talks on the life and example of the Prophet ﷺ.', 'പ്രവാചകന്റെ ﷺ ജീവിതവും മാതൃകയും വിശദീകരിക്കുന്ന ക്ലാസുകൾ.'
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE slug = 'life-of-the-prophet');
INSERT INTO shelves (kind, slug, title, title_ml, sort, visible, series_page, grp, series_sort, part_order, theme, description, description_ml)
  SELECT 'collection', 'companions', 'The Companions', 'സ്വഹാബികൾ', 0, 0, 1, 'seerah', 20, 'newest', 1, 'Talks on the lives of the Companions.', 'സ്വഹാബികളുടെ ജീവിതം പറയുന്ന ക്ലാസുകൾ.'
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE slug = 'companions');
INSERT INTO shelves (kind, slug, title, title_ml, sort, visible, series_page, grp, series_sort, part_order, theme, description, description_ml)
  SELECT 'collection', 'heart-and-character', 'Heart and character', 'ഹൃദയവും സ്വഭാവവും', 0, 0, 1, 'daily', 20, 'newest', 1, 'Talks on sincerity, patience, gratitude and good character.', 'ഇഖ്‌ലാസ്, ക്ഷമ, നന്ദി, നല്ല സ്വഭാവം എന്നിവയെക്കുറിച്ചുള്ള ക്ലാസുകൾ.'
  WHERE NOT EXISTS (SELECT 1 FROM shelves WHERE slug = 'heart-and-character');

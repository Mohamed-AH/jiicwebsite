import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanDescription, orderParts, totalTime } from "../src/lib/videos/series-core.ts";

const parts = [
  { id: "c", position: 0, published_at: "2025-03-03T10:00:00Z" },
  { id: "a", position: 1, published_at: "2025-03-01T10:00:00Z" },
  { id: "b", position: 2, published_at: "2025-03-02T10:00:00Z", actual_start: "2025-03-02T16:00:00Z" },
  { id: "x", position: 3, published_at: null },
];

test("oldest first puts part 1 first even when YouTube lists newest first", () => {
  assert.deepEqual(orderParts(parts, "oldest").map((p) => p.id), ["a", "b", "c", "x"]);
});

test("newest first and playlist order", () => {
  assert.deepEqual(orderParts(parts, "newest").map((p) => p.id), ["c", "b", "a", "x"]);
  assert.deepEqual(orderParts(parts, "playlist").map((p) => p.id), ["c", "a", "b", "x"]);
});

test("ties keep the playlist order", () => {
  const same = [
    { id: "two", position: 1, published_at: "2025-01-01" },
    { id: "one", position: 0, published_at: "2025-01-01" },
  ];
  assert.deepEqual(orderParts(same, "oldest").map((p) => p.id), ["one", "two"]);
});

test("descriptions drop links, contacts and hashtags and stay short", () => {
  const d = "Ramadan lessons on the gate of Rayyan, one a day. #ramadan\nhttps://example.com/x\nCall 0551234567\n\nSecond paragraph.";
  assert.equal(cleanDescription(d), "Ramadan lessons on the gate of Rayyan, one a day.");
  assert.equal(cleanDescription("https://only.link\n"), null);
  assert.equal(cleanDescription(null), null);
  const long = Array.from({ length: 60 }, (_, i) => `Sentence ${i}.`).join(" ");
  const out = cleanDescription(long)!;
  assert.ok(out.length <= 281 && out.endsWith("."));
});

test("total time", () => {
  assert.deepEqual(totalTime([{ duration_s: 3600 }, { duration_s: 1500 }, { duration_s: null }]), { h: 1, m: 25 });
});

import { THEME_WORDS, parseWords, themeMatcher, themeSkipWords } from "../src/lib/videos/series-core.ts";

test("themes match parts of words, either Malayalam spelling, any case, and honour words to leave out", () => {
  const m = themeMatcher(["മക്കൾ", "Parenting"], ["promo"]);
  assert.equal(m("നമ്മുടെ മക്കളുടെ ഭാവി"), true); // the chillu folds, so മക്കൾ finds മക്കളുടെ
  assert.equal(m("നമ്മുടെ മക്കൾ നമ്മുടേതാവാൻ"), true);
  assert.equal(m("നമ്മുടെ മക്കള്‍ നമ്മുടേതാവാൻ"), true); // old-style chillu
  assert.equal(m("New gen PARENTING - Dr. Ali Akbar"), true);
  assert.equal(m("Parenting promo"), false);
  assert.equal(m("സംസം: ചരിത്രവും യഥാർഥ്യവും"), false);
});

test("parseWords splits lines and commas, drops one-letter words and repeats, and gives null for nothing", () => {
  assert.deepEqual(parseWords(" മരണ \nഖബ്ർ, death\nx\nമരണ"), ["മരണ", "ഖബ്ർ", "death"]);
  assert.equal(parseWords("  \n "), null);
  assert.ok(Object.values(THEME_WORDS).every((w) => w.length > 0));
});

test("themes leave out titles that only hold a theme word inside another word or a speaker's name", () => {
  const theme = (slug: string) => themeMatcher(THEME_WORDS[slug], themeSkipWords(slug, []));
  assert.equal(theme("women")("SLEEP & WIN - ഉറക്കിന്റെ ശാസ്ത്രീയതയും"), false);
  assert.equal(theme("women")("ഇസ്‌ലാം മുസ്‌ലിമിന്റെ അഭിമാനം"), false);
  assert.equal(theme("women")("പീസ് സ്‌കൂൾ പാഠ്യ പദ്ധതിയിൽ മത സ്പർദ്ധയോ ?"), false);
  assert.equal(theme("women")("സ്ത്രീ കുടുംബത്തിലും സമൂഹത്തിലും"), true);
  assert.equal(theme("life-of-the-prophet")("അടങ്ങി ഇരിക്കുക ആരാധനകളുമായി : നസീറുദ്ദീൻ റഹ്‌മാനി"), false);
  assert.equal(theme("companions")("റമദാനിനോടൊപ്പം പാപരഹിതരാവാം - അബൂബക്കർ ഫാറൂഖി"), false);
  assert.equal(theme("death-and-hereafter")("ദൈവസ്മരണ പ്രാധാന്യവും പ്രസക്തിയും"), false);
  assert.equal(theme("death-and-hereafter")("മരണ സ്‌മരണ - മമ്മുട്ടി മുസ്‌ലിയാർ"), true);
  assert.equal(theme("understanding-the-quran")("ലേൺ ദി ഖുർആൻ: സംഗമവും സമ്മാന ദാനവും"), false);
});

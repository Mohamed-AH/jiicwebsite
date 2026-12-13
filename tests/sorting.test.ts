// Run with: npm test
// Titles here are made up in the style of the channel's, so no real titles need to sit in this public repository.
import { test } from "node:test";
import assert from "node:assert/strict";
import { sortVideo, isFridayClass, academicYear, topicsOf, packTopics, unpackTopics } from "../src/lib/videos/sorting.ts";

const v = (title: string, start: string | null, duration_s: number | null = 3600, extra: Partial<{ is_short: number; live_state: string }> = {}) => ({
  title, published_at: start, actual_start: start, duration_s, is_short: 0, live_state: "completed", ...extra,
});

test("a Friday stream after Maghrib in Jeddah is a Friday class", () => {
  // 18 December 2026 is a Friday; Maghrib in Jeddah is about 17:46, so 18:05 local is 15:05 UTC.
  assert.equal(sortVideo(v("Tawheed: Shihab Salafi Edakkara", "2026-12-18T15:05:00Z")).programme, "friday_class");
  assert.equal(sortVideo(v("Tawheed: Shihab Salafi Edakkara", "2026-12-18T15:05:00Z")).how, "friday");
});

test("Friday before Maghrib, another day, or a short recording is not a Friday class", () => {
  assert.equal(isFridayClass(v("Hadith class", "2026-12-18T14:15:00Z")), false); // 17:15 local, half an hour before Maghrib
  assert.equal(isFridayClass(v("A talk", "2026-12-17T15:05:00Z")), false); // Thursday
  assert.equal(isFridayClass(v("A clip", "2026-12-18T15:05:00Z", 600)), false); // ten minutes
  assert.equal(isFridayClass(v("A short", "2026-12-18T15:05:00Z", 50, { is_short: 1 })), false);
});

test("a Friday evening after midnight UTC still counts by Jeddah time", () => {
  // 21:30 UTC on Friday is 00:30 Saturday in Jeddah, so it is not a Friday class.
  assert.equal(isFridayClass(v("Late talk", "2026-12-18T21:30:00Z")), false);
  // 20:30 UTC Friday is 23:30 Friday in Jeddah.
  assert.equal(isFridayClass(v("Late talk", "2026-12-18T20:30:00Z")), true);
});

test("event titles win over the Friday rule", () => {
  assert.equal(sortVideo(v("JIIC Madrasa Arts Day 2024-25 Part 2", "2025-02-21T15:30:00Z")).programme, "madrasa");
  assert.equal(sortVideo(v("Al-Fitrah Graduation 2026", "2026-05-01T15:30:00Z")).programme, "al_fitrah");
  assert.equal(sortVideo(v("Rayyan Gate episode 4", "2026-02-20T15:30:00Z", 300)).programme, "seasonal");
});

test("titles in Malayalam and English find their programme", () => {
  assert.equal(sortVideo(v("ISM കാമ്പയിൻ ഉദ്ഘാടനം", "2026-03-02T16:00:00Z")).programme, "campaign");
  assert.equal(sortVideo(v("Learn the Quran 10th stage syllabus launch", "2025-09-02T16:00:00Z")).programme, "learn_quran");
  assert.equal(sortVideo(v("പുതിയ ഓഫീസ് ഉദ്ഘാടനം", "2025-09-02T16:00:00Z")).programme, "inauguration");
  assert.equal(sortVideo(v("Usrathun Hasanah 12", "2024-09-02T16:00:00Z", 900)).programme, "family");
  assert.equal(sortVideo(v("Q&A session", "2024-09-02T16:00:00Z")).programme, "qa");
});

test("Hajj talks are seasonal unless given as a Friday class", () => {
  assert.equal(sortVideo(v("Hajj in the Prophet's way", "2026-05-12T16:00:00Z")).programme, "seasonal");
  assert.equal(sortVideo(v("Hajj in the Prophet's way", "2026-05-15T16:10:00Z")).programme, "friday_class");
});

test("short videos with no rule are clips, and other talks fall back to talks", () => {
  assert.equal(sortVideo(v("Sayyid al-Istighfar", "2025-01-01T10:00:00Z", 55, { is_short: 1 })).programme, "clips");
  const r = sortVideo(v("Speaker name, some title", "2025-01-06T16:00:00Z"));
  assert.equal(r.programme, "talks");
  assert.equal(r.how, "fallback");
});

test("topics come from the title, at most two, in the order they appear", () => {
  assert.deepEqual(topicsOf("Zakat and fasting in Ramadan"), ["fiqh"]);
  assert.deepEqual(topicsOf("Tawheed and the Prophet's life"), ["aqeedah", "seerah"]);
  assert.deepEqual(topicsOf("നമസ്കാരം: ശ്രദ്ധിക്കേണ്ട കാര്യങ്ങൾ"), ["fiqh"]);
  assert.deepEqual(topicsOf("Swalahi speaks"), []); // a speaker's name is not the prayer
  assert.deepEqual(sortVideo(v("Arts Day 2023-24 fiqh quiz", "2024-02-01T10:00:00Z")).topics, []); // no topics on events
});

test("Madrasa videos use the academic year, everything else the calendar year", () => {
  assert.equal(academicYear("Arts Day 2024-25", null), "2024-25");
  assert.equal(academicYear("Arts Day 2024 - 2025", null), "2024-25");
  assert.equal(academicYear("Sports Day", "2026-02-10T10:00:00Z"), "2025-26");
  assert.equal(academicYear("Sports Day", "2026-09-10T10:00:00Z"), "2026-27");
  const r = sortVideo(v("Madrasa Arts Day", "2026-02-10T10:00:00Z"));
  assert.equal(r.season, "2025-26");
  assert.equal(r.year, 2026);
  assert.equal(sortVideo(v("A talk", "2025-12-31T22:30:00Z")).year, 2026); // already 1 January in Jeddah
});

test("topics pack into a form that LIKE can search", () => {
  assert.equal(packTopics(["fiqh", "aqeedah"]), ",fiqh,aqeedah,");
  assert.equal(packTopics([]), "");
  assert.deepEqual(unpackTopics(",fiqh,bogus,"), ["fiqh"]);
});

test("Malayalam typed with zero-width characters or old-style letters still matches", () => {
  assert.equal(sortVideo(v("അഹ്\u200cലുൽ ഖുർആൻ: ഇസ്സുദ്ദീൻ സ്വലാഹി", "2026-12-18T15:05:00Z")).programme, "learn_quran");
  assert.equal(sortVideo(v("ഉദ്\u200cഘാടനം", "2025-09-02T16:00:00Z")).programme, "inauguration");
  assert.equal(sortVideo(v("അഹ്ലുല്\u200d ഖുര്\u200dആന്\u200d", "2025-09-02T16:00:00Z")).programme, "learn_quran");
});

test("talks given in Ramadan go with the season, Friday classes stay Friday classes", () => {
  // Ramadan 1447 runs from about 18 February to 19 March 2026.
  const r = sortVideo(v("സ്വർഗ്ഗകവാടങ്ങൾ തുറക്കപ്പെടുന്നു", "2026-03-11T17:00:00Z"));
  assert.equal(r.programme, "seasonal");
  assert.equal(r.how, "ramadan");
  assert.deepEqual(r.topics, ["hereafter"]);
  assert.equal(sortVideo(v("A Friday talk", "2026-03-06T16:00:00Z")).programme, "friday_class");
  assert.equal(sortVideo(v("A talk in April", "2026-04-11T17:00:00Z")).programme, "talks");
});

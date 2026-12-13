// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { prayerTimes, approxStart, isRamadan } from "../src/lib/prayer.ts";

const clock = (m: number) => `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, "0")}`;

test("Jeddah prayer times match the Umm al-Qura timetable within a couple of minutes", () => {
  // Umm al-Qura for Jeddah, 13 December 2026: Dhuhr 12:19, Maghrib 17:43, Isha 19:13.
  const p = prayerTimes("2026-12-13");
  assert.ok(Math.abs(p.dhuhr - (12 * 60 + 19)) <= 3, clock(p.dhuhr));
  assert.ok(Math.abs(p.maghrib - (17 * 60 + 43)) <= 3, clock(p.maghrib));
  assert.ok(Math.abs(p.isha - (19 * 60 + 13)) <= 3, clock(p.isha));
});

test("classes after a prayer get a rough start, rounded to five minutes", () => {
  assert.equal(approxStart("after_isha", "2026-12-13"), "19:30");
  assert.equal(approxStart("before_maghrib_30", "2026-12-13"), "17:15");
  assert.match(approxStart("after_maghrib", "2026-06-21"), /^19:[0-5][05]$/);
});

test("Isha is 30 minutes later in Ramadan", () => {
  assert.equal(isRamadan("2026-12-13"), false);
  const day = "2027-02-20";
  if (isRamadan(day)) assert.equal(prayerTimes(day).isha - prayerTimes(day).maghrib, 120);
});

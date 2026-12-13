import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldSync } from "../src/lib/youtube/schedule.ts";

test("syncs every 30 minutes on other days", () => {
  assert.equal(shouldSync(new Date("2026-12-13T10:00:00Z")), true); // Sunday
  assert.equal(shouldSync(new Date("2026-12-13T10:30:00Z")), true);
  assert.equal(shouldSync(new Date("2026-12-13T10:05:00Z")), false);
  assert.equal(shouldSync(new Date("2026-12-13T10:55:00Z")), false);
});

test("syncs every run on Fridays", () => {
  assert.equal(shouldSync(new Date("2026-12-18T10:05:00Z")), true);
  assert.equal(shouldSync(new Date("2026-12-18T10:55:00Z")), true);
});

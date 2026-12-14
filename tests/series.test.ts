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

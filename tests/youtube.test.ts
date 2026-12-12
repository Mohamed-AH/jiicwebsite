import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDuration, toRow, videoIdOf } from "../src/lib/youtube/sync.ts";

test("reads YouTube durations", () => {
  assert.equal(parseDuration("PT1H2M3S"), 3723);
  assert.equal(parseDuration("PT45S"), 45);
  assert.equal(parseDuration("P1DT1M"), 86460);
  assert.equal(parseDuration("P0D"), 0);
  assert.equal(parseDuration(undefined), null);
  assert.equal(parseDuration("nonsense"), null);
});

test("finds the video id in the links people paste", () => {
  for (const link of [
    "dQw4w9WgXcQ",
    "https://youtu.be/dQw4w9WgXcQ?si=abc",
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s",
    "https://m.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://youtube.com/shorts/dQw4w9WgXcQ",
    "https://www.youtube.com/live/dQw4w9WgXcQ?feature=share",
  ]) assert.equal(videoIdOf(link), "dQw4w9WgXcQ", link);
  assert.equal(videoIdOf("https://example.com/watch?v=dQw4w9WgXcQ"), null);
  assert.equal(videoIdOf("not a link"), null);
});

test("turns an API video into a row, with live states", () => {
  const base = { id: "abcdefghijk", snippet: { title: "Talk", publishedAt: "2026-01-01T00:00:00Z", thumbnails: { medium: { url: "m" }, high: { url: "h" } } }, contentDetails: { duration: "PT10M" } };
  assert.deepEqual([toRow(base, "now").live_state, toRow(base, "now").thumb_url, toRow(base, "now").duration_s], ["none", "h", 600]);
  const upcoming = { ...base, snippet: { ...base.snippet, liveBroadcastContent: "upcoming" }, liveStreamingDetails: { scheduledStartTime: "2026-12-18T09:00:00Z" } };
  assert.equal(toRow(upcoming, "now").live_state, "upcoming");
  assert.equal(toRow(upcoming, "now").scheduled_start, "2026-12-18T09:00:00Z");
  const ended = { ...base, snippet: { ...base.snippet, liveBroadcastContent: "none" }, liveStreamingDetails: { actualStartTime: "2026-12-11T09:00:00Z", actualEndTime: "2026-12-11T10:00:00Z" } };
  assert.equal(toRow(ended, "now").live_state, "completed");
  assert.equal(toRow(ended, "now").published_at, "2026-12-11T09:00:00Z");
});

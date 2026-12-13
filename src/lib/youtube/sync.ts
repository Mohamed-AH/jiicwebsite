/**
 * Mirrors the JIIC YouTube channel into D1: videos, playlists and their order.
 * YouTube stays the source; editors only arrange (src/pages/desk/videos).
 *
 * Each run makes a fixed number of outgoing requests (a Worker on the free plan may make 50),
 * so a full pass over about 1,000 videos is spread over a few runs and picks up where it stopped.
 * Every run also checks the newest uploads and any live or upcoming stream.
 */
import { ensureSorted } from "../videos/store.ts";

const DEFAULT_API = "https://www.googleapis.com/youtube/v3/";
const STATE_KEY = "youtube_sync";
const FULL_EVERY_HOURS = 24;

export type SyncConfig = { db: D1Database; key: string; channelId: string; apiBase?: string; budget?: number; checkShorts?: boolean };
export type SyncState = {
  uploads?: string;
  stage: "uploads" | "playlists" | "playlist_items" | "done";
  page?: string | null;
  queue?: string[];
  cycle_started?: string | null;
  finished_at?: string | null;
  last_run?: string;
  last_error?: string | null;
  calls?: number;
};
export type SyncReport = { checked: number; added: number; stage: SyncState["stage"]; calls: number; error: string | null };

class OutOfBudget extends Error {}

export function parseDuration(iso: string | undefined | null): number | null {
  const m = iso?.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return null;
  const [, d, h, mi, s] = m.map((x) => Number(x ?? 0));
  return d * 86400 + h * 3600 + mi * 60 + s;
}

/** One API video as a row of the videos table. */
export function toRow(v: any, now: string) {
  const sn = v.snippet ?? {};
  const live = v.liveStreamingDetails;
  const state = live?.actualEndTime ? "completed" : sn.liveBroadcastContent === "live" ? "live" : sn.liveBroadcastContent === "upcoming" ? "upcoming" : live ? "completed" : "none";
  const th = sn.thumbnails ?? {};
  return {
    id: String(v.id),
    title: String(sn.title ?? "").normalize("NFC").slice(0, 300),
    description: sn.description ? String(sn.description).normalize("NFC").slice(0, 2000) : null,
    published_at: live?.actualStartTime ?? live?.scheduledStartTime ?? sn.publishedAt ?? null,
    duration_s: parseDuration(v.contentDetails?.duration),
    live_state: state,
    scheduled_start: live?.scheduledStartTime ?? null,
    actual_start: live?.actualStartTime ?? null,
    thumb_url: (th.high ?? th.medium ?? th.default)?.url ?? null,
    view_count: v.statistics?.viewCount != null ? Number(v.statistics.viewCount) : null,
    last_seen: now,
  };
}

export async function readState(db: D1Database): Promise<SyncState> {
  const row = await db.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(STATE_KEY).first<{ value: string }>();
  try { return row ? { stage: "done", ...JSON.parse(row.value) } : { stage: "done" }; } catch { return { stage: "done" }; }
}

async function saveState(db: D1Database, s: SyncState) {
  await db.prepare(`INSERT INTO settings (key, value, updated_at, updated_by) VALUES (?1, ?2, datetime('now'), 'youtube sync') ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`)
    .bind(STATE_KEY, JSON.stringify(s)).run();
}

export async function syncYouTube(cfg: SyncConfig): Promise<SyncReport> {
  const { db } = cfg;
  const base = cfg.apiBase ?? DEFAULT_API;
  let left = cfg.budget ?? 40;
  const now = new Date().toISOString().replace("T", " ").slice(0, 19);
  const state = await readState(db);
  let checked = 0, added = 0;
  let shortChecks = cfg.checkShorts === false ? 0 : 8;

  const api = async (path: string, params: Record<string, string>) => {
    if (left <= 0) throw new OutOfBudget();
    left--;
    const q = new URLSearchParams({ ...params, key: cfg.key });
    const res = await fetch(`${base}${path}?${q}`, { signal: AbortSignal.timeout(15000) });
    const body: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      const reason = body?.error?.errors?.[0]?.reason ?? body?.error?.status ?? res.status;
      throw new Error(`YouTube answered ${res.status} (${reason})`);
    }
    return body;
  };

  async function isShort(id: string, duration: number | null): Promise<number> {
    if (duration === null || duration > 180) return 0;
    if (shortChecks > 0 && left > 0) {
      shortChecks--; left--;
      try {
        const r = await fetch(`https://www.youtube.com/shorts/${id}`, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(8000) });
        if (r.status === 200) return 1;
        if (r.status >= 300 && r.status < 400) return 0;
      } catch {}
    }
    return duration <= 60 ? 1 : 0;
  }

  /** Fetches details for up to 50 ids and saves them. */
  async function saveVideos(ids: string[]) {
    const unique = [...new Set(ids)].filter(Boolean).slice(0, 50);
    if (!unique.length) return;
    const data = await api("videos", { part: "snippet,contentDetails,liveStreamingDetails,statistics", id: unique.join(","), maxResults: "50" });
    const items: any[] = data.items ?? [];
    const known = new Set(
      (await db.prepare(`SELECT id FROM videos WHERE id IN (${unique.map((_, i) => `?${i + 1}`).join(",")})`).bind(...unique).all<{ id: string }>()).results.map((r) => r.id),
    );
    const stmts: D1PreparedStatement[] = [];
    for (const v of items) {
      const r = toRow(v, now);
      const isNew = !known.has(r.id);
      const short = isNew ? await isShort(r.id, r.duration_s) : null;
      if (isNew) added++;
      checked++;
      stmts.push(
        db.prepare(
          `INSERT INTO videos (id, title, description, published_at, duration_s, is_short, live_state, scheduled_start, actual_start, thumb_url, view_count, last_seen, updated_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, datetime('now'))
           ON CONFLICT(id) DO UPDATE SET title = excluded.title, description = excluded.description, published_at = excluded.published_at,
             duration_s = excluded.duration_s, live_state = excluded.live_state, scheduled_start = excluded.scheduled_start,
             actual_start = excluded.actual_start, thumb_url = excluded.thumb_url, view_count = excluded.view_count,
             last_seen = excluded.last_seen, updated_at = excluded.updated_at, sorted_v = NULL,
             hidden = CASE WHEN videos.hidden = 2 THEN 0 ELSE videos.hidden END`,
        ).bind(r.id, r.title, r.description, r.published_at, r.duration_s, short ?? 0, r.live_state, r.scheduled_start, r.actual_start, r.thumb_url, r.view_count, r.last_seen),
      );
    }
    if (stmts.length) await db.batch(stmts);
  }

  async function playlistPage(playlistId: string, page?: string | null) {
    const data = await api("playlistItems", { part: "contentDetails,snippet", playlistId, maxResults: "50", ...(page ? { pageToken: page } : {}) });
    const items = (data.items ?? []).map((it: any) => ({ id: it.contentDetails?.videoId ?? it.snippet?.resourceId?.videoId, position: it.snippet?.position ?? 0 }))
      .filter((x: any) => x.id) as { id: string; position: number }[];
    return { items, next: (data.nextPageToken as string | undefined) ?? null };
  }

  let error: string | null = null;
  try {
    if (!state.uploads) {
      const ch = await api("channels", { part: "contentDetails", id: cfg.channelId });
      state.uploads = ch.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
      if (!state.uploads) throw new Error("The YouTube channel wasn't found. Check YOUTUBE_CHANNEL_ID.");
    }
    // 1. The newest uploads, and any stream that is live or scheduled.
    const first = await playlistPage(state.uploads);
    await saveVideos(first.items.map((x) => x.id));
    const { results: liveRows } = await db.prepare(`SELECT id FROM videos WHERE live_state IN ('live','upcoming') LIMIT 50`).all<{ id: string }>();
    const fresh = new Set(first.items.map((x) => x.id));
    const stale = liveRows.map((r) => r.id).filter((id) => !fresh.has(id));
    if (stale.length) {
      await saveVideos(stale);
      // A stream that YouTube no longer returns was removed or made private.
      await db.prepare(`UPDATE videos SET live_state = 'none' WHERE live_state IN ('live','upcoming') AND (last_seen IS NULL OR last_seen < ?1)`).bind(now).run();
    }

    // Videos an editor put on a hand-picked shelf that the site doesn't have yet (from another channel, say).
    const { results: picked } = await db.prepare(`SELECT DISTINCT c.video_id AS id FROM collection_items c LEFT JOIN videos v ON v.id = c.video_id WHERE v.id IS NULL LIMIT 50`).all<{ id: string }>();
    if (picked.length) await saveVideos(picked.map((r) => r.id));

    // 2. The full pass, a few pages per run.
    const due = !state.finished_at || Date.parse(state.finished_at.replace(" ", "T") + "Z") < Date.now() - FULL_EVERY_HOURS * 3600_000;
    if (state.stage === "done" && due) Object.assign(state, { stage: "uploads", page: null, queue: [], cycle_started: now });
    while (state.stage !== "done" && left >= 3) {
      if (state.stage === "uploads") {
        const p = await playlistPage(state.uploads, state.page);
        await saveVideos(p.items.map((x) => x.id));
        state.page = p.next;
        if (!p.next) Object.assign(state, { stage: "playlists", page: null });
      } else if (state.stage === "playlists") {
        const data = await api("playlists", { part: "snippet,contentDetails", channelId: cfg.channelId, maxResults: "50", ...(state.page ? { pageToken: state.page } : {}) });
        const lists: any[] = data.items ?? [];
        if (lists.length) {
          await db.batch(lists.map((p) => {
            const th = p.snippet?.thumbnails ?? {};
            return db.prepare(
              `INSERT INTO playlists (id, title, description, item_count, thumb_url, published_at, last_seen, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, datetime('now'))
               ON CONFLICT(id) DO UPDATE SET title = excluded.title, description = excluded.description, item_count = excluded.item_count,
                 thumb_url = excluded.thumb_url, published_at = excluded.published_at, last_seen = excluded.last_seen, updated_at = excluded.updated_at`,
            ).bind(p.id, String(p.snippet?.title ?? "").normalize("NFC"), p.snippet?.description?.slice(0, 2000) ?? null, p.contentDetails?.itemCount ?? null,
              (th.high ?? th.medium ?? th.default)?.url ?? null, p.snippet?.publishedAt ?? null, now);
          }));
        }
        state.queue = [...(state.queue ?? []), ...lists.map((p) => String(p.id))];
        state.page = data.nextPageToken ?? null;
        if (!state.page) state.stage = "playlist_items";
      } else if (state.stage === "playlist_items") {
        const pid = state.queue?.[0];
        if (!pid) {
          // Hand-picked videos outside the channel's uploads and playlists: refresh them before judging what's gone.
          const { results: extra } = await db.prepare(`SELECT DISTINCT c.video_id AS id FROM collection_items c JOIN videos v ON v.id = c.video_id
            WHERE v.last_seen IS NULL OR v.last_seen < ?1 LIMIT 50`).bind(state.cycle_started ?? now).all<{ id: string }>();
          if (extra.length) await saveVideos(extra.map((r) => r.id));
          // Pass complete: anything not seen in it has gone from YouTube.
          await db.batch([
            db.prepare(`UPDATE videos SET hidden = 2 WHERE hidden = 0 AND (last_seen IS NULL OR last_seen < ?1)`).bind(state.cycle_started ?? now),
            db.prepare(`DELETE FROM playlist_items WHERE playlist_id IN (SELECT id FROM playlists WHERE last_seen IS NULL OR last_seen < ?1)`).bind(state.cycle_started ?? now),
            db.prepare(`DELETE FROM playlists WHERE last_seen IS NULL OR last_seen < ?1`).bind(state.cycle_started ?? now),
          ]);
          Object.assign(state, { stage: "done", page: null, finished_at: now });
          break;
        }
        const p = await playlistPage(pid, state.page);
        const stmts = [
          ...(state.page ? [] : [db.prepare(`DELETE FROM playlist_items WHERE playlist_id = ?1`).bind(pid)]),
          ...p.items.map((x) => db.prepare(`INSERT OR REPLACE INTO playlist_items (playlist_id, video_id, position) VALUES (?1, ?2, ?3)`).bind(pid, x.id, x.position)),
        ];
        await db.batch(stmts);
        // Playlists can hold videos from other channels: fetch any this pass hasn't seen in the uploads.
        const ids = p.items.map((x) => x.id);
        if (ids.length && left >= 2) {
          const seen = new Set((await db.prepare(`SELECT id FROM videos WHERE id IN (${ids.map((_, i) => `?${i + 2}`).join(",")}) AND last_seen >= ?1`)
            .bind(state.cycle_started ?? now, ...ids).all<{ id: string }>()).results.map((r) => r.id));
          const unseen = ids.filter((id) => !seen.has(id));
          if (unseen.length) await saveVideos(unseen);
        }
        state.page = p.next;
        if (!p.next) state.queue = state.queue!.slice(1);
      }
    }
  } catch (e) {
    if (!(e instanceof OutOfBudget)) error = (e as Error).message ?? String(e);
  }
  const calls = (cfg.budget ?? 40) - left;
  Object.assign(state, { last_run: now, last_error: error, calls });
  await saveState(db, state);
  return { checked, added, stage: state.stage, calls, error };
}

/** Called by "Check YouTube now" on the Desk (and by a cron trigger, if one is added). Needs the YOUTUBE_API_KEY secret. */
export async function runSync(db: D1Database, envVars: Record<string, unknown>, channelId: string, budget = 40): Promise<SyncReport> {
  const key = typeof envVars.YOUTUBE_API_KEY === "string" ? envVars.YOUTUBE_API_KEY.trim() : "";
  if (!key) {
    const state = await readState(db);
    const error = "The YouTube API key isn't set yet (YOUTUBE_API_KEY).";
    await saveState(db, { ...state, last_run: new Date().toISOString().replace("T", " ").slice(0, 19), last_error: error, calls: 0 });
    return { checked: 0, added: 0, stage: state.stage, calls: 0, error };
  }
  const apiBase = typeof envVars.YOUTUBE_API_BASE === "string" && envVars.YOUTUBE_API_BASE ? envVars.YOUTUBE_API_BASE : undefined;
  const id = typeof envVars.YOUTUBE_CHANNEL_ID === "string" && envVars.YOUTUBE_CHANNEL_ID ? envVars.YOUTUBE_CHANNEL_ID : channelId;
  const report = await syncYouTube({ db, key, channelId: id, apiBase, budget, checkShorts: !apiBase });
  // New and changed videos are sorted into programmes, topics and years straight away.
  await ensureSorted(db);
  return report;
}

/** A YouTube video id from a link or a bare id, or null. */
export function videoIdOf(input: string): string | null {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^(www|m|music)\./, "");
    if (host === "youtu.be") return u.pathname.slice(1, 12).match(/^[\w-]{11}$/)?.[0] ?? null;
    if (host === "youtube.com" || host === "youtube-nocookie.com") {
      const v = u.searchParams.get("v");
      if (v && /^[\w-]{11}$/.test(v)) return v;
      return u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/)?.[1] ?? null;
    }
  } catch {}
  return null;
}

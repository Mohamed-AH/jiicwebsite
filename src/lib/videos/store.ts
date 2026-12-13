// Applies the sorting rules to the videos table. Runs after each YouTube check, when an editor changes a shelf's programme,
// and once on the first visit to the Videos page after the rules change.
import { SORT_VERSION, isProgramme, packTopics, sortVideo, type Programme, type SortInput } from "./sorting.ts";

const CHUNK = 250;

/** How many videos still wait for the current rules. */
export async function pendingCount(db: D1Database): Promise<number> {
  const r = await db.prepare(`SELECT count(*) AS n FROM videos WHERE sorted_v IS NULL OR sorted_v < ?1`).bind(SORT_VERSION).first<{ n: number }>();
  return r?.n ?? 0;
}

/** Each video's programme from the first shelf (in shelf order) that has one and holds the video. */
async function shelfProgrammes(db: D1Database): Promise<Map<string, Programme>> {
  const { results } = await db
    .prepare(
      `SELECT video_id, programme FROM (
         SELECT pi.video_id, s.programme, s.sort, s.id FROM shelves s JOIN playlist_items pi ON pi.playlist_id = s.playlist_id WHERE s.programme IS NOT NULL
         UNION ALL
         SELECT ci.video_id, s.programme, s.sort, s.id FROM shelves s JOIN collection_items ci ON ci.shelf_id = s.id WHERE s.programme IS NOT NULL
       ) ORDER BY sort DESC, id DESC`,
    )
    .all<{ video_id: string; programme: string }>();
  const m = new Map<string, Programme>();
  // Ordered last-first, so the first shelf overwrites the rest.
  for (const r of results) if (isProgramme(r.programme)) m.set(r.video_id, r.programme);
  return m;
}

/** Sorts up to `limit` videos that wait for the current rules, a few hundred to a statement. Returns how many it sorted. */
export async function sortPending(db: D1Database, limit = 2000): Promise<number> {
  const { results } = await db
    .prepare(`SELECT id, title, published_at, actual_start, duration_s, is_short, live_state FROM videos WHERE sorted_v IS NULL OR sorted_v < ?1 LIMIT ?2`)
    .bind(SORT_VERSION, limit)
    .all<SortInput & { id: string }>();
  if (!results.length) return 0;
  const shelves = await shelfProgrammes(db);
  const rows = results.map((v) => {
    const s = sortVideo(v, shelves.get(v.id));
    return { id: v.id, p: s.programme, h: s.how, t: packTopics(s.topics), y: s.year, s: s.season };
  });
  const stmts: D1PreparedStatement[] = [];
  for (let i = 0; i < rows.length; i += CHUNK) {
    stmts.push(
      db
        .prepare(
          `UPDATE videos SET programme = json_extract(j.value, '$.p'), sort_how = json_extract(j.value, '$.h'), topics = json_extract(j.value, '$.t'),
             year = json_extract(j.value, '$.y'), season = json_extract(j.value, '$.s'), sorted_v = ?2
           FROM json_each(?1) AS j WHERE videos.id = json_extract(j.value, '$.id')`,
        )
        .bind(JSON.stringify(rows.slice(i, i + CHUNK)), SORT_VERSION),
    );
  }
  await db.batch(stmts);
  return rows.length;
}

/** Marks every video to be sorted again, then sorts them. Used when a shelf's programme changes. */
export async function resortAll(db: D1Database): Promise<number> {
  await db.prepare(`UPDATE videos SET sorted_v = NULL`).run();
  return sortPending(db);
}

/** Sorts anything waiting, but never lets a failure stop the page that asked. */
export async function ensureSorted(db: D1Database): Promise<void> {
  try {
    if (await pendingCount(db)) await sortPending(db);
  } catch (err) {
    console.warn("Video sorting failed; the Videos page shows what is already sorted", err);
  }
}

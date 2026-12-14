// Speakers: who gives each talk. The site finds names in titles (speakers-core.ts), keeps the result on each video
// as ",3,7,", and an editor's choice for a single video always wins.
import { getDB } from "../db";
import { SEED_SPEAKERS, SEED_VERSION } from "./speakers-seed.ts";
import { detectSpeakers, packIds, parseSpellings, type SpeakerSpelling } from "./speakers-core.ts";

export type SpeakerRow = {
  id: number; slug: string; name: string; name_ml: string | null; spellings: string | null;
  hidden: number; merged_into: number | null; edited: number;
};
export type Speaker = { id: number; slug: string; name: string; name_ml: string | null; hidden: boolean; n: number; first: string | null; last: string | null; latest: string | null };

/** The speakers on a video: the editor's choice if there is one, otherwise what the titles gave. */
export const SPEAKERS_SQL = `COALESCE(v.speakers_set, v.speakers_auto)`;
/** Videos a visitor can see in a speaker's list: talks, not Shorts or upcoming streams. */
const LISTED = `v.hidden = 0 AND v.is_short = 0 AND (v.live_state IS NULL OR v.live_state IN ('none','completed'))`;
const WHEN = `substr(COALESCE(v.actual_start, v.published_at), 1, 4)`;

const SEED_BY_SLUG = new Map(SEED_SPEAKERS.map((s) => [s.slug, s]));

/** A speaker's spellings: the editor's list if they changed it, otherwise the starting list's, plus both names. */
export function spellingsOf(s: Pick<SpeakerRow, "slug" | "name" | "name_ml" | "spellings">): string[] {
  const own = parseSpellings(s.spellings);
  const base = own.length ? own : parseSpellings((SEED_BY_SLUG.get(s.slug)?.spell ?? []).join("\n"));
  return [...new Set([...base, ...parseSpellings(`${s.name}\n${s.name_ml ?? ""}`)])];
}

/** The text an editor sees in the spellings box: their own list, or the starting list. */
export function spellingsText(s: Pick<SpeakerRow, "slug" | "spellings">): string {
  return s.spellings ?? (SEED_BY_SLUG.get(s.slug)?.spell ?? []).join("\n");
}

async function setting(db: D1Database, key: string): Promise<string | null> {
  const r = await db.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(key).first<{ value: string }>();
  return r?.value ?? null;
}

/** Adds speakers from the starting list once per version. Names an editor has changed, and merged speakers, stay as they are. */
async function seed(db: D1Database): Promise<void> {
  if (Number(await setting(db, "speakers_seed_v")) >= SEED_VERSION) return;
  await db.batch([
    ...SEED_SPEAKERS.map((s) =>
      db.prepare(`INSERT INTO speakers (slug, name, name_ml) VALUES (?1, ?2, ?3)
        ON CONFLICT(slug) DO UPDATE SET name = excluded.name, name_ml = excluded.name_ml WHERE speakers.edited = 0 AND speakers.merged_into IS NULL`).bind(s.slug, s.name, s.ml),
    ),
    db.prepare(`INSERT INTO settings (key, value) VALUES ('speakers_seed_v', ?1) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(String(SEED_VERSION)),
  ]);
}

/** Tells the site to read every title again, after an editor changes a speaker. */
export async function speakersChanged(db: D1Database): Promise<void> {
  await db.prepare(`INSERT INTO settings (key, value) VALUES ('speakers_rev', '2')
    ON CONFLICT(key) DO UPDATE SET value = CAST(CAST(settings.value AS INTEGER) + 1 AS TEXT)`).run();
  await ensureSpeakers(db);
}

/** All speakers that were not merged away, with their spellings. */
export async function speakerRows(db: D1Database): Promise<SpeakerRow[]> {
  const { results } = await db.prepare(`SELECT id, slug, name, name_ml, spellings, hidden, merged_into, edited FROM speakers WHERE merged_into IS NULL ORDER BY name`).all<SpeakerRow>();
  return results;
}

/** Reads the titles of new videos (or all of them, after a change to the speakers) and stores who speaks in each. */
export async function ensureSpeakers(db: D1Database): Promise<void> {
  try {
    await seed(db);
    const stamp = SEED_VERSION * 100000 + Number((await setting(db, "speakers_rev")) ?? 1);
    const { results } = await db.prepare(`SELECT id, title FROM videos WHERE speakers_v IS NULL OR speakers_v != ?1`).bind(stamp).all<{ id: string; title: string }>();
    if (!results.length) return;
    const list: SpeakerSpelling[] = (await speakerRows(db)).map((s) => ({ id: s.id, spellings: spellingsOf(s) }));
    const rows = results.map((v) => ({ id: v.id, s: packIds(detectSpeakers(v.title, list)) || null }));
    const stmts: D1PreparedStatement[] = [];
    for (let i = 0; i < rows.length; i += 250) {
      stmts.push(
        db.prepare(`UPDATE videos SET speakers_auto = json_extract(j.value, '$.s'), speakers_v = ?2 FROM json_each(?1) AS j WHERE videos.id = json_extract(j.value, '$.id')`)
          .bind(JSON.stringify(rows.slice(i, i + 250)), stamp),
      );
    }
    await db.batch(stmts);
  } catch (err) {
    console.warn("Finding speakers failed; pages show what was found before", err);
  }
}

/** Every speaker with at least one talk a visitor can see, most talks first. `where` narrows the talks counted. */
export async function listSpeakers(opts: { includeHidden?: boolean; where?: { sql: string; args: (string | number)[] } } = {}): Promise<Speaker[]> {
  const db = await getDB();
  await ensureSpeakers(db);
  const w = opts.where ?? { sql: LISTED, args: [] };
  const { results } = await db
    .prepare(
      `SELECT s.id, s.slug, s.name, s.name_ml, s.hidden, count(v.id) AS n, min(${WHEN}) AS first, max(COALESCE(v.actual_start, v.published_at)) AS last_at, v.id AS latest
       FROM speakers s JOIN videos v ON ${SPEAKERS_SQL} LIKE '%,' || s.id || ',%'
       WHERE s.merged_into IS NULL ${opts.includeHidden ? "" : "AND s.hidden = 0"} AND ${w.sql}
       GROUP BY s.id ORDER BY n DESC, s.name`,
    )
    .bind(...w.args)
    .all<Omit<Speaker, "hidden" | "last"> & { hidden: number; last_at: string | null }>();
  // SQLite gives the bare v.id from the row with the newest date, so `latest` is the speaker's newest talk.
  return results.map(({ last_at, ...r }) => ({ ...r, last: last_at ? last_at.slice(0, 4) : null, hidden: Boolean(r.hidden) }));
}

/** One speaker by slug. A merged speaker's old address gives the speaker it was merged into. */
export async function speakerBySlug(slug: string): Promise<{ speaker: SpeakerRow | null; movedTo: string | null }> {
  const db = await getDB();
  await ensureSpeakers(db);
  const s = await db.prepare(`SELECT id, slug, name, name_ml, spellings, hidden, merged_into, edited FROM speakers WHERE slug = ?1`).bind(slug).first<SpeakerRow>();
  if (!s) return { speaker: null, movedTo: null };
  if (s.merged_into) {
    const to = await db.prepare(`SELECT slug FROM speakers WHERE id = ?1`).bind(s.merged_into).first<{ slug: string }>();
    return { speaker: null, movedTo: to?.slug ?? null };
  }
  return { speaker: s, movedTo: null };
}

export type SpeakerVideo = { id: string; title: string; thumb_url: string | null; duration_s: number | null; published_at: string | null; actual_start: string | null; is_short: number };

/** A speaker's talks, newest first. */
export async function speakerVideos(id: number): Promise<SpeakerVideo[]> {
  const db = await getDB();
  const { results } = await db
    .prepare(`SELECT v.id, v.title, v.thumb_url, v.duration_s, v.published_at, v.actual_start, v.is_short FROM videos v
      WHERE ${LISTED} AND ${SPEAKERS_SQL} LIKE ?1 ORDER BY COALESCE(v.actual_start, v.published_at) DESC LIMIT 1000`)
    .bind(`%,${id},%`)
    .all<SpeakerVideo>();
  return results;
}

/** Names for a set of speaker ids, for the links under video cards. */
export async function speakerNames(ids: number[]): Promise<Map<number, { slug: string; name: string; name_ml: string | null }>> {
  const want = [...new Set(ids)].filter((n) => Number.isInteger(n));
  if (!want.length) return new Map();
  const db = await getDB();
  const { results } = await db
    .prepare(`SELECT id, slug, name, name_ml FROM speakers WHERE hidden = 0 AND merged_into IS NULL AND id IN (SELECT value FROM json_each(?1))`)
    .bind(JSON.stringify(want))
    .all<{ id: number; slug: string; name: string; name_ml: string | null }>();
  return new Map(results.map((r) => [r.id, r]));
}

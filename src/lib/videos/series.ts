// Series: playlists (or hand-made collections) shown on /videos/series/ with their parts in order.
import { getDB } from "../db";
import type { Video } from "../data";
import { GROUPS, THEME_MIN_PARTS, THEME_MIN_SECONDS, THEME_SKIP_PROGRAMMES, THEME_WORDS, cleanDescription, isGroup, isPartOrder, orderParts, parseWords, themeMatcher, themeSkipWords, totalTime, type Group, type PartOrder } from "./series-core";
import { videoIdOf } from "../youtube/sync";

export { GROUPS, type Group } from "./series-core";

type SeriesRow = {
  id: number; kind: string; playlist_id: string | null; slug: string; title: string; title_ml: string | null;
  grp: string | null; description: string | null; description_ml: string | null; part_order: string | null; series_sort: number;
  theme: number; theme_words: string | null; theme_skip: string | null;
  pl_title: string | null; pl_description: string | null; pl_thumb: string | null;
};

export type Part = Video & { n: number; position: number };

export type Series = {
  id: number; slug: string; kind: string; playlistId: string | null; theme: boolean;
  title: string; titleMl: string | null; group: Group; order: PartOrder;
  /** The editor's description in each language, else the playlist's own, cleaned (in whatever language it was written). */
  description: string | null; descriptionMl: string | null;
  cover: string | null; count: number; time: { h: number; m: number };
  first: Part | null; latest: string | null;
};

const SELECT = `SELECT s.id, s.kind, s.playlist_id, s.slug, s.title, s.title_ml, s.grp, s.description, s.description_ml, s.part_order, s.series_sort, s.theme, s.theme_words, s.theme_skip,
  p.title AS pl_title, p.description AS pl_description, p.thumb_url AS pl_thumb
  FROM shelves s LEFT JOIN playlists p ON p.id = s.playlist_id`;

/** The words a theme looks for: the editor's own, else the suggested ones for its web address. */
export function themeWords(s: { slug: string; theme_words: string | null }): string[] {
  return parseWords(s.theme_words) ?? THEME_WORDS[s.slug] ?? [];
}

/** What a theme leaves out: words, and videos given by link or id. */
export function themeSkip(text: string | null): { words: string[]; ids: Set<string> } {
  const lines = parseWords(text) ?? [];
  const ids = new Set<string>();
  const words: string[] = [];
  for (const l of lines) {
    const id = /^https?:|youtu/.test(l) || (/^[\w-]{11}$/.test(l) && /[0-9A-Z_-]/.test(l)) ? videoIdOf(l) : null;
    if (id) ids.add(id);
    else words.push(l);
  }
  return { words, ids };
}

const LIVE_OK = `(v.live_state IS NULL OR v.live_state NOT IN ('upcoming', 'live'))`;

/** Every talk a theme may draw from: public, not a Short, long enough, and not an event programme. */
async function themePool(): Promise<Video[]> {
  const db = await getDB();
  const skip = THEME_SKIP_PROGRAMMES.map((p) => `'${p}'`).join(", ");
  const { results } = await db.prepare(`SELECT v.* FROM videos v WHERE v.hidden = 0 AND v.is_short = 0 AND ${LIVE_OK}
      AND COALESCE(v.duration_s, 0) >= ?1 AND COALESCE(v.programme_set, v.programme, '') NOT IN (${skip})`).bind(THEME_MIN_SECONDS).all<Video>();
  return results;
}

async function partsFor(rows: SeriesRow[]): Promise<Part[][]> {
  if (!rows.length) return [];
  const db = await getDB();
  const res = await db.batch(
    rows.map((s) =>
      s.kind === "collection"
        ? db.prepare(`SELECT v.*, c.position AS position FROM collection_items c JOIN videos v ON v.id = c.video_id
            WHERE c.shelf_id = ?1 AND v.hidden = 0 AND v.is_short = 0 ORDER BY c.position`).bind(s.id)
        : db.prepare(`SELECT v.*, pi.position AS position FROM playlist_items pi JOIN videos v ON v.id = pi.video_id
            WHERE pi.playlist_id = ?1 AND v.hidden = 0 AND ${LIVE_OK}
            ORDER BY pi.position`).bind(s.playlist_id),
    ),
  );
  const pool = rows.some((s) => s.theme) ? await themePool() : [];
  return rows.map((s, i) => {
    let list = (res[i].results ?? []) as (Video & { position: number })[];
    if (s.theme) {
      const skip = themeSkip(s.theme_skip);
      const match = themeMatcher(themeWords(s), themeSkipWords(s.slug, skip.words));
      const seen = new Set(list.map((v) => v.id));
      const found = pool.filter((v) => !seen.has(v.id) && match(v.title)).map((v) => ({ ...v, position: 0 }));
      list = [...list, ...found].filter((v) => !skip.ids.has(v.id));
    }
    return orderParts(list, orderOf(s)).map((v, k) => ({ ...v, n: k + 1 }));
  });
}

function orderOf(s: SeriesRow): PartOrder {
  if (s.theme) return isPartOrder(s.part_order) ? s.part_order : "newest";
  if (s.kind === "collection") return "playlist";
  return isPartOrder(s.part_order) ? s.part_order : "oldest";
}

function build(s: SeriesRow, parts: Part[]): Series {
  const auto = cleanDescription(s.pl_description);
  const dates = parts.map((p) => p.actual_start ?? p.published_at).filter(Boolean) as string[];
  return {
    id: s.id, slug: s.slug, kind: s.kind, playlistId: s.playlist_id, theme: Boolean(s.theme),
    title: s.title, titleMl: s.title_ml,
    group: isGroup(s.grp) ? s.grp : "other",
    order: orderOf(s),
    description: s.description || auto, descriptionMl: s.description_ml || s.description || auto,
    cover: s.pl_thumb || parts[0]?.thumb_url || null,
    count: parts.length, time: totalTime(parts),
    first: parts[0] ?? null,
    latest: dates.length ? dates.reduce((a, b) => (a > b ? a : b)) : null,
  };
}

/** Every series on the Series page, in group order, then the editor's order. Series with no parts yet are left out. */
export async function listSeries(): Promise<Series[]> {
  const db = await getDB();
  const { results } = await db.prepare(`${SELECT} WHERE s.series_page = 1 ORDER BY s.series_sort, s.id`).all<SeriesRow>();
  const parts = await partsFor(results);
  const rank = (g: Group) => GROUPS.indexOf(g);
  return results
    .map((s, i) => build(s, parts[i]))
    .filter((s) => s.count >= (s.theme ? THEME_MIN_PARTS : 1))
    .sort((a, b) => rank(a.group) - rank(b.group));
}

/** One series and all of its parts, or null when it is not on the Series page. */
export async function getSeries(slug: string): Promise<{ series: Series; parts: Part[] } | null> {
  const db = await getDB();
  const row = await db.prepare(`${SELECT} WHERE s.series_page = 1 AND s.slug = ?1`).bind(slug).first<SeriesRow>();
  if (!row) return null;
  const [parts] = await partsFor([row]);
  return { series: build(row, parts), parts };
}

/** The talks a series holds today, for the Desk, whether or not it is on the Series page yet. */
export async function partsOfShelf(id: number): Promise<Part[]> {
  const db = await getDB();
  const row = await db.prepare(`${SELECT} WHERE s.id = ?1`).bind(id).first<SeriesRow>();
  if (!row) return [];
  const [parts] = await partsFor([row]);
  return parts;
}

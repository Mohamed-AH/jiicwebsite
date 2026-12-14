// Series: playlists (or hand-made collections) shown on /videos/series/ with their parts in order.
import { getDB } from "../db";
import type { Video } from "../data";
import { GROUPS, cleanDescription, isGroup, isPartOrder, orderParts, totalTime, type Group, type PartOrder } from "./series-core";

export { GROUPS, type Group } from "./series-core";

type SeriesRow = {
  id: number; kind: string; playlist_id: string | null; slug: string; title: string; title_ml: string | null;
  grp: string | null; description: string | null; description_ml: string | null; part_order: string | null; series_sort: number;
  pl_title: string | null; pl_description: string | null; pl_thumb: string | null;
};

export type Part = Video & { n: number; position: number };

export type Series = {
  id: number; slug: string; kind: string; playlistId: string | null;
  title: string; titleMl: string | null; group: Group; order: PartOrder;
  /** The editor's description in each language, else the playlist's own, cleaned (in whatever language it was written). */
  description: string | null; descriptionMl: string | null;
  cover: string | null; count: number; time: { h: number; m: number };
  first: Part | null; latest: string | null;
};

const SELECT = `SELECT s.id, s.kind, s.playlist_id, s.slug, s.title, s.title_ml, s.grp, s.description, s.description_ml, s.part_order, s.series_sort,
  p.title AS pl_title, p.description AS pl_description, p.thumb_url AS pl_thumb
  FROM shelves s LEFT JOIN playlists p ON p.id = s.playlist_id`;

async function partsFor(rows: SeriesRow[]): Promise<Part[][]> {
  if (!rows.length) return [];
  const db = await getDB();
  const res = await db.batch(
    rows.map((s) =>
      s.kind === "collection"
        ? db.prepare(`SELECT v.*, c.position AS position FROM collection_items c JOIN videos v ON v.id = c.video_id
            WHERE c.shelf_id = ?1 AND v.hidden = 0 AND v.is_short = 0 ORDER BY c.position`).bind(s.id)
        : db.prepare(`SELECT v.*, pi.position AS position FROM playlist_items pi JOIN videos v ON v.id = pi.video_id
            WHERE pi.playlist_id = ?1 AND v.hidden = 0 AND (v.live_state IS NULL OR v.live_state NOT IN ('upcoming', 'live'))
            ORDER BY pi.position`).bind(s.playlist_id),
    ),
  );
  return rows.map((s, i) => {
    const list = (res[i].results ?? []) as (Video & { position: number })[];
    const how: PartOrder = s.kind === "collection" ? "playlist" : isPartOrder(s.part_order) ? s.part_order : "oldest";
    return orderParts(list, how).map((v, k) => ({ ...v, n: k + 1 }));
  });
}

function build(s: SeriesRow, parts: Part[]): Series {
  const auto = cleanDescription(s.pl_description);
  const dates = parts.map((p) => p.actual_start ?? p.published_at).filter(Boolean) as string[];
  return {
    id: s.id, slug: s.slug, kind: s.kind, playlistId: s.playlist_id,
    title: s.title, titleMl: s.title_ml,
    group: isGroup(s.grp) ? s.grp : "other",
    order: s.kind === "collection" ? "playlist" : isPartOrder(s.part_order) ? s.part_order : "oldest",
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
    .filter((s) => s.count > 0)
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

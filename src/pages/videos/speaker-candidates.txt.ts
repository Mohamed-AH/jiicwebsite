// TEMPORARY: lists the name-like endings of video titles with counts, to build the speaker list. Remove before merging.
import type { APIRoute } from "astro";
import { getDB } from "../../lib/db";
import { foldTitle } from "../../lib/videos/sorting";
import { ensureSpeakers, listSpeakers } from "../../lib/videos/speakers";
import { getSeries } from "../../lib/videos/series";

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const db = await getDB();
  const { results } = await db.prepare(`SELECT title, substr(COALESCE(actual_start, published_at), 1, 4) AS y FROM videos WHERE hidden = 0 AND is_short = 0`).all<{ title: string; y: string | null }>();
  const mode = url.searchParams.get("m") ?? "c";
  const txt = (b: string) => new Response(b, { headers: { "content-type": "text/plain; charset=utf-8" } });
  if (mode === "s") {
    await ensureSpeakers(db);
    const sp = await listSpeakers({ includeHidden: true });
    const { results: none } = await db.prepare(`SELECT title, substr(COALESCE(actual_start, published_at), 1, 4) AS y FROM videos v WHERE hidden = 0 AND is_short = 0 AND COALESCE(duration_s, 0) >= 300 AND COALESCE(speakers_set, speakers_auto) IS NULL ORDER BY y`).all<{ title: string; y: string }>();
    const { results: multi } = await db.prepare(`SELECT title, COALESCE(speakers_set, speakers_auto) AS s FROM videos v WHERE hidden = 0 AND is_short = 0 AND COALESCE(speakers_set, speakers_auto) LIKE ',%,%,%'`).all<{ title: string; s: string }>();
    return txt(`${sp.length} speakers\n` + sp.map((x) => `${x.n}\t${x.first}-${x.last}\t${x.id}\t${x.slug}`).join("\n") + `\n\nMULTI ${multi.length}\n` + multi.map((m) => `${m.s} ${m.title}`).join("\n") + `\n\nNONE ${none.length}\n` + none.map((r) => `${r.y} ${r.title}`).join("\n"));
  }
  if (mode === "th") {
    const f = await getSeries(url.searchParams.get("slug") ?? "");
    return txt(f ? `${f.parts.length}\n` + f.parts.map((p) => p.title).join("\n") : "none");
  }
  if (mode === "t") {
    const q = (url.searchParams.get("q") ?? "").toLowerCase();
    const lines = results.filter((r) => !q || foldTitle(r.title).toLowerCase().includes(q)).map((r) => `${r.y ?? "----"} ${r.title}`).sort();
    return new Response(`${lines.length}\n${lines.join("\n")}`, { headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const tally = new Map<string, { n: number; lo: string; hi: string }>();
  for (const r of results) {
    const t = foldTitle(r.title).replace(/[*"“”✍️🎙️🎤|]/gu, "|").replace(/\s[-–—:]\s?|\s?[-–—:]\s/g, "|");
    const parts = t.split("|").map((p) => p.replace(/[\p{Extended_Pictographic}️]/gu, "").replace(/\s+/g, " ").trim()).filter((p) => p.length > 2);
    const last = parts.length > 1 ? parts[parts.length - 1] : null;
    if (!last) continue;
    const k = last.toLowerCase();
    const e = tally.get(k) ?? { n: 0, lo: "9999", hi: "0000" };
    e.n++;
    if (r.y && r.y < e.lo) e.lo = r.y;
    if (r.y && r.y > e.hi) e.hi = r.y;
    tally.set(k, e);
  }
  const rows = [...tally].sort((a, b) => b[1].n - a[1].n).filter(([, e]) => e.n >= Number(url.searchParams.get("min") ?? 2));
  const body = `${results.length} videos, ${rows.length} endings\n` + rows.map(([k, e]) => `${e.n}\t${e.lo}-${e.hi}\t${k}`).join("\n");
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
};

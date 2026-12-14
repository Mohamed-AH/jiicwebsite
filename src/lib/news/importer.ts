import { extractArticle, langOf, resolveShort, type PaperRules } from "./extract";
import { tidyUrl } from "./forward";
import { slugify } from "../desk/form";
import { copyRemoteImage } from "../desk/media";
import { mediaUrl } from "../db";
import { nowInJeddah } from "../dates";
import type { Editor } from "../desk/auth";

export type Paper = { id: number; name: string; host: string; tie_up: number; rules: string | null };

/** Most links a single import reads, so a request stays within the Worker's limit on outgoing requests. */
export const IMPORT_BATCH = 5;
/** Body pictures copied per article (the lead picture is copied as well). */
const BODY_IMAGES = 2;

export async function papers(db: D1Database): Promise<Paper[]> {
  const { results } = await db.prepare(`SELECT * FROM papers ORDER BY name`).all<Paper>();
  return results;
}

/** The paper a host belongs to, matching subdomains too (m.madhyamam.com is Madhyamam). */
export function paperFor(list: Paper[], host: string): Paper | null {
  const h = host.toLowerCase().replace(/^www\./, "");
  return list.find((p) => h === p.host || h.endsWith("." + p.host)) ?? null;
}

export function rulesOf(p: Paper | null): PaperRules {
  try { return p?.rules ? (JSON.parse(p.rules) as PaperRules) : {}; } catch { return {}; }
}

export async function uniqueSlug(db: D1Database, year: number, base: string, exceptId?: number): Promise<string> {
  const root = slugify(base) || `story-${crypto.randomUUID().slice(0, 6)}`;
  for (let i = 1; i < 50; i++) {
    const slug = i === 1 ? root : `${root.slice(0, 74)}-${i}`;
    const hit = await db.prepare(`SELECT id FROM news WHERE year = ?1 AND slug = ?2`).bind(year, slug).first<{ id: number }>();
    if (!hit || hit.id === exceptId) return slug;
  }
  return `${root.slice(0, 70)}-${crypto.randomUUID().slice(0, 6)}`;
}

/** Imported already? Looks at each item's own source and the papers listed under "also covered by". */
export async function alreadyImported(db: D1Database, url: string): Promise<{ id: number; title: string } | null> {
  return db
    .prepare(`SELECT id, title FROM news WHERE source_url = ?1 OR (also_covered_by IS NOT NULL AND instr(also_covered_by, ?2) > 0) LIMIT 1`)
    .bind(url, JSON.stringify(url))
    .first<{ id: number; title: string }>();
}

/** Short links point somewhere else; follow them so duplicates and papers are recognised. */
export async function finalUrl(url: string, short: boolean): Promise<string> {
  if (!short) return url;
  const to = await resolveShort(url);
  return tidyUrl(to)?.href ?? to;
}

/**
 * Copies an article's main photo and a couple of its other pictures into the media bucket,
 * so the story keeps working if the paper moves or removes them. Returns the text with the
 * copied pictures' new addresses, and drops the pictures it didn't copy.
 */
export async function copyArticlePictures(
  got: { leadImage: string | null; images: string[]; bodyHtml: string },
  name: string,
): Promise<{ leadKey: string | null; body: string; notes: string[] }> {
  const notes: string[] = [];
  let leadKey: string | null = null;
  if (got.leadImage) {
    const stored = await copyRemoteImage(got.leadImage, "news", name);
    if (stored) leadKey = stored.key;
    else notes.push("The main photo couldn't be copied.");
  }
  let body = got.bodyHtml;
  let copied = 0;
  for (const src of got.images) {
    const esc = src.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    const tag = new RegExp(`<img src="${esc.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>`, "g");
    if (src === got.leadImage) { body = body.replace(tag, ""); continue; } // shown above the text already
    if (copied >= BODY_IMAGES) { body = body.replace(tag, ""); notes.push("Some pictures in the article were left out."); continue; }
    const stored = await copyRemoteImage(src, "news", name);
    if (stored) { copied++; body = body.replace(tag, (m) => m.replace(`src="${esc}"`, `src="${mediaUrl(stored.key)}"`)); }
    else body = body.replace(tag, "");
  }
  body = body.replace(/<figure>\s*<\/figure>\n?|<p>\s*<\/p>\n?/g, "").trim();
  return { leadKey, body, notes };
}

export type ImportResult = { id: number; title: string; complete: boolean; notes: string[] };

/**
 * Reads one article and saves it as a draft news item. When the page can't be read,
 * it still saves a draft with the link and headline, for the editor to finish by hand.
 */
export async function importArticle(
  db: D1Database,
  editor: Editor,
  link: { url: string; headline: string | null },
  paperList: Paper[],
): Promise<ImportResult> {
  const host = new URL(link.url).hostname.replace(/^www\./, "");
  const paper = paperFor(paperList, host);
  const got = await extractArticle(link.url, rulesOf(paper));
  const notes: string[] = [];
  const today = nowInJeddah().date;

  if ("error" in got) {
    const title = link.headline ?? `Article from ${paper?.name ?? host}`;
    const year = Number(today.slice(0, 4));
    const slug = await uniqueSlug(db, year, slugify(title) ? title : `${paper?.name ?? host} ${today}`);
    const r = await db
      .prepare(
        `INSERT INTO news (slug, year, kind, title, title_lang, forwarded_headline, body_lang, publisher, source_url, permission, status, updated_by)
         VALUES (?1, ?2, 'press', ?3, ?4, ?5, ?4, ?6, ?7, ?8, 'draft', ?9)`,
      )
      .bind(slug, year, title, langOf(title), link.headline, paper?.name ?? null, link.url, paper?.tie_up ? "granted" : "not_granted", editor.email)
      .run();
    return { id: Number(r.meta.last_row_id), title, complete: false, notes: [`${got.error} Please copy the text in by hand.`] };
  }

  const name = got.title ?? link.headline ?? host;
  const pics = await copyArticlePictures(got, name);
  const leadKey = pics.leadKey;
  const body = pics.body;
  notes.push(...pics.notes);
  if (got.notes.length) notes.push(...got.notes);
  if (leadKey && !got.leadAlt) notes.push("Please describe the main photo.");

  const published = got.publishedAt ?? today;
  const year = Number(published.slice(0, 4));
  const title = got.title ?? link.headline ?? `Article from ${paper?.name ?? host}`;
  // Malayalam titles make no slug, so those use the paper's name and the date instead.
  const slug = await uniqueSlug(db, year, slugify(title) ? title : `${paper?.name ?? got.publisher ?? host} ${published}`);
  const r = await db
    .prepare(
      `INSERT INTO news (slug, year, kind, title, title_lang, forwarded_headline, excerpt, body_html, body_lang, lead_image_key, lead_image_alt,
                         author, publisher, source_url, permission, published_at, status, updated_by)
       VALUES (?1, ?2, 'press', ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, 'draft', ?16)`,
    )
    .bind(
      slug, year, title, got.titleLang, link.headline && link.headline !== title ? link.headline : null, got.excerpt, body || null, got.bodyLang,
      leadKey, got.leadAlt, got.author, paper?.name ?? got.publisher, got.url, paper?.tie_up ? "granted" : "not_granted",
      published, editor.email,
    )
    .run();
  if (!paper?.tie_up) notes.push("This paper isn't on the tie-up list, so the site will show your summary, not the full text.");
  return { id: Number(r.meta.last_row_id), title, complete: !!body, notes: [...new Set(notes)] };
}

import { parseHTML } from "linkedom";
import { Readability } from "@mozilla/readability";
import { sanitize, plainText, type DropRule } from "./html";
import { decodeEntities, cleanLine } from "./forward";

/** Site rules for a paper, kept as JSON in papers.rules. */
export type PaperRules = {
  dropImages?: string[];    // picture addresses containing any of these are dropped (ads)
  dropSelectors?: string[]; // elements matching these are dropped
  dateText?: boolean;       // read a visible "Month D, YYYY" date when the page has no machine date
};

export type Extracted = {
  url: string;              // the address after redirects, tidied
  host: string;
  title: string | null;
  titleLang: "ml" | "en";
  publisher: string | null;
  author: string | null;
  publishedAt: string | null; // YYYY-MM-DD
  bodyHtml: string;
  bodyLang: "ml" | "en";
  excerpt: string | null;
  images: string[];
  leadImage: string | null;
  leadAlt: string | null;
  method: "wordpress" | "readability" | "details-only";
  notes: string[];
};

const UA = "Mozilla/5.0 (compatible; JIIC-Desk/1.0; +https://islahicenter.org)";
const MAX_HTML = 4 * 1024 * 1024;
const GENERIC_DROP = /(^|[\s_-])(ads?|advert\w*|sponsor\w*|share\w*|social|related|newsletter|subscribe|comments?|breadcrumbs?)([\s_-]|$)/i;
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

export function langOf(s: string | null | undefined): "ml" | "en" {
  if (!s) return "en";
  const letters = s.replace(/[^\p{L}]/gu, "");
  if (!letters) return "en";
  const ml = (letters.match(/[ഀ-ൿ]/g) ?? []).length;
  return ml / letters.length > 0.3 ? "ml" : "en";
}

function isoDate(v: string | null | undefined): string | null {
  if (!v) return null;
  const m = v.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

/** "March 5, 2025" or "5 March 2025" in visible text. */
export function visibleDate(text: string): string | null {
  const months = MONTHS.join("|") + "|" + MONTHS.map((m) => m.slice(0, 3)).join("|");
  const a = text.match(new RegExp(`\\b(${months})\\.?\\s+(\\d{1,2}),?\\s+(20\\d{2})\\b`, "i"));
  const b = text.match(new RegExp(`\\b(\\d{1,2})\\s+(${months})\\.?,?\\s+(20\\d{2})\\b`, "i"));
  const hit = a ? { mon: a[1], day: a[2], year: a[3] } : b ? { mon: b[2], day: b[1], year: b[3] } : null;
  if (!hit) return null;
  const mi = MONTHS.findIndex((m) => m.startsWith(hit.mon.toLowerCase().slice(0, 3)));
  if (mi < 0) return null;
  return `${hit.year}-${String(mi + 1).padStart(2, "0")}-${hit.day.padStart(2, "0")}`;
}

async function getText(url: string, accept: string): Promise<{ text: string; url: string; type: string } | string> {
  let res: Response;
  try {
    res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(15000), headers: { "user-agent": UA, accept } });
  } catch (e) {
    return (e as Error)?.name === "TimeoutError" ? "The site took too long to answer." : "The site couldn't be reached.";
  }
  if (!res.ok) return `The site answered with an error (${res.status}).`;
  const type = (res.headers.get("content-type") ?? "").toLowerCase();
  const buf = await res.arrayBuffer();
  if (buf.byteLength > MAX_HTML) return "The page is too large to read.";
  const charset = type.match(/charset=([\w-]+)/)?.[1] ?? "utf-8";
  let text: string;
  try { text = new TextDecoder(charset).decode(buf); } catch { text = new TextDecoder().decode(buf); }
  return { text, url: res.url || url, type };
}

/** Follows a short link (bit.ly and the like) to the address it points at. */
export async function resolveShort(url: string): Promise<string> {
  try {
    const res = await fetch(url, { redirect: "follow", method: "GET", signal: AbortSignal.timeout(10000), headers: { "user-agent": UA } });
    res.body?.cancel();
    return res.url || url;
  } catch { return url; }
}

function meta(doc: Document, ...names: string[]): string | null {
  for (const n of names) {
    const el = doc.querySelector(`meta[property="${n}"], meta[name="${n}"], meta[itemprop="${n}"]`);
    const v = el?.getAttribute("content")?.trim();
    if (v) return decodeEntities(v);
  }
  return null;
}

function jsonLd(doc: Document): Record<string, any> | null {
  for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const data = JSON.parse(s.textContent ?? "");
      const list: any[] = Array.isArray(data) ? data : data?.["@graph"] ?? [data];
      const art = list.find((d) => /Article|BlogPosting|Report/i.test(String(d?.["@type"] ?? "")));
      if (art) return art;
    } catch {}
  }
  return null;
}

function dropRules(rules: PaperRules): DropRule[] {
  const out: DropRule[] = [
    (el) => GENERIC_DROP.test(`${el.getAttribute("class") ?? ""} ${el.getAttribute("id") ?? ""}`),
  ];
  for (const sel of rules.dropSelectors ?? []) out.push((el) => { try { return el.matches(sel); } catch { return false; } });
  const bad = rules.dropImages ?? [];
  if (bad.length) out.push((el) => el.tagName === "IMG" && bad.some((b) => (el.getAttribute("src") ?? el.getAttribute("data-src") ?? "").includes(b)));
  return out;
}

async function fromWordPress(doc: Document, pageUrl: URL, rules: PaperRules): Promise<Partial<Extracted> | null> {
  if (!doc.querySelector('link[rel="https://api.w.org/"]')) return null;
  // The page usually links its own post as JSON; otherwise look the post up by its slug.
  let api = doc.querySelector('link[rel="alternate"][type="application/json"]')?.getAttribute("href") ?? null;
  if (api && !/\/wp-json\/wp\/v2\/posts\/\d+/.test(api)) api = null;
  const slug = decodeURIComponent(pageUrl.pathname.split("/").filter(Boolean).pop() ?? "");
  const target = api
    ? new URL(api, pageUrl).href + (api.includes("?") ? "&" : "?") + "_embed=1"
    : slug ? `${pageUrl.origin}/wp-json/wp/v2/posts?slug=${encodeURIComponent(slug)}&_embed=1` : null;
  if (!target) return null;
  const got = await getText(target, "application/json");
  if (typeof got === "string") return null;
  let post: any;
  try { post = JSON.parse(got.text); } catch { return null; }
  if (Array.isArray(post)) post = post[0];
  if (!post?.content?.rendered) return null;
  const clean = sanitize(post.content.rendered, pageUrl.href, dropRules(rules));
  const media = post._embedded?.["wp:featuredmedia"]?.[0];
  return {
    title: cleanLine(decodeEntities(String(post.title?.rendered ?? "").replace(/<[^>]+>/g, ""))) || null,
    author: post._embedded?.author?.[0]?.name ?? null,
    publishedAt: isoDate(post.date),
    bodyHtml: clean.html,
    images: clean.images,
    leadImage: typeof media?.source_url === "string" ? media.source_url : null,
    leadAlt: media?.alt_text || null,
    excerpt: post.excerpt?.rendered ? plainText(decodeEntities(post.excerpt.rendered)) : null,
    method: "wordpress",
  };
}

/** Reads one article page. Returns what it found, or a plain-language reason it couldn't. */
export async function extractArticle(url: string, rules: PaperRules = {}): Promise<Extracted | { error: string }> {
  const got = await getText(url, "text/html,application/xhtml+xml");
  if (typeof got === "string") return { error: got };
  if (!/html|xml/.test(got.type) && got.type) return { error: "That link isn't a web page." };
  const pageUrl = new URL(got.url);
  const { document } = parseHTML(got.text);
  const doc = document as unknown as Document;
  const notes: string[] = [];

  const ld = jsonLd(doc);
  const metaTitle = meta(doc, "og:title", "twitter:title") ?? ld?.headline ?? doc.querySelector("title")?.textContent ?? null;
  const metaDate =
    isoDate(meta(doc, "article:published_time", "datePublished", "pubdate", "date", "DC.date.issued")) ??
    isoDate(ld?.datePublished) ??
    isoDate(doc.querySelector("time[datetime]")?.getAttribute("datetime"));
  const metaImage = meta(doc, "og:image", "twitter:image") ?? (typeof ld?.image === "string" ? ld.image : ld?.image?.url ?? null);
  const publisher = meta(doc, "og:site_name") ?? ld?.publisher?.name ?? null;
  const author = (Array.isArray(ld?.author) ? ld.author[0]?.name : ld?.author?.name) ?? meta(doc, "author");

  let found: Partial<Extracted> | null = await fromWordPress(doc, pageUrl, rules);
  if (!found) {
    // Readability changes the document, so give it its own copy.
    const { document: copy } = parseHTML(got.text);
    const drops = dropRules(rules);
    for (const el of [...copy.querySelectorAll("body *")]) if (el.isConnected && drops.some((d) => d(el as unknown as Element))) el.remove();
    const art = new Readability(copy as unknown as Document, { charThreshold: 250, keepClasses: true }).parse();
    if (art?.content && (art.textContent ?? "").trim().length > 150) {
      const clean = sanitize(art.content, pageUrl.href, dropRules(rules));
      found = {
        title: art.title ? cleanLine(art.title) : null,
        author: art.byline && !visibleDate(art.byline) && art.byline.length < 80 ? art.byline : null,
        publishedAt: isoDate(art.publishedTime),
        bodyHtml: clean.html,
        images: clean.images,
        excerpt: art.excerpt ? plainText(art.excerpt) : null,
        method: "readability",
      };
    }
  }
  if (!found) notes.push("The article text couldn't be found on the page, so only its details were read.");

  let publishedAt = found?.publishedAt ?? metaDate;
  if (!publishedAt && rules.dateText) publishedAt = visibleDate(doc.body?.textContent ?? "");
  if (!publishedAt) notes.push("No date was found; please add the paper's date.");

  // Paper names in og:title often trail the headline ("Headline | Paper").
  let title: string | null = found?.title ?? (metaTitle ? cleanLine(metaTitle) : null);
  if (title && publisher) title = title.replace(new RegExp(`\\s*[|–—-]\\s*${publisher.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i"), "").trim();

  const bad = rules.dropImages ?? [];
  const abs = (src: string | null | undefined) => { try { return src ? new URL(src, pageUrl).href : null; } catch { return null; } };
  const okImage = (src: string | null) => !!src && /^https?:/.test(src) && !bad.some((b) => src.includes(b));
  const lead = [found?.leadImage, metaImage, ...(found?.images ?? [])].map(abs).find(okImage) ?? null;
  let bodyHtml = found?.bodyHtml ?? "";
  // Drop a heading that only repeats the title.
  if (title) {
    const first = bodyHtml.match(/^<h[234]>([\s\S]*?)<\/h[234]>\n?/);
    if (first && plainText(first[1], 1000) === title) bodyHtml = bodyHtml.slice(first[0].length);
  }
  const bodyText = plainText(bodyHtml, 100000);

  return {
    url: pageUrl.href,
    host: pageUrl.hostname.replace(/^www\./, "").toLowerCase(),
    title,
    titleLang: langOf(title),
    publisher,
    author: found?.author ? cleanLine(found.author) : author ? cleanLine(author) : null,
    publishedAt,
    bodyHtml,
    bodyLang: langOf(bodyText || title),
    excerpt: found?.excerpt ?? meta(doc, "og:description", "description") ?? (bodyText ? plainText(bodyHtml) : null),
    images: (found?.images ?? []).filter(okImage),
    leadImage: lead,
    leadAlt: found?.leadAlt ?? null,
    method: (found?.method as Extracted["method"]) ?? "details-only",
    notes,
  };
}

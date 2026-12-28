import { SINGLE_LANGUAGE } from "../lib/chrome";
import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { newsList } from "../lib/data";
import { listSeries } from "../lib/videos/series";
import { listSpeakers } from "../lib/videos/speakers";
import { site } from "../lib/site";
import { lp, LANGS } from "../lib/i18n";

export const prerender = false;

const x = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Every public page in Malayalam (the plain address) and English (/en), with each page's other-language twin. */
export const GET: APIRoute = async () => {
  const paths = ["/", "/classes/", "/activities/", "/news/", "/learn/", "/videos/", "/videos/series/", "/videos/speakers/", "/results/", "/admissions/", "/about/", "/contact/"];
  for (const p of await getCollection("programmes")) paths.push(`/learn/${p.id}/`);
  try {
    // Press articles shown in full point search engines at the paper's own page, so they stay out
    for (const n of await newsList({ limit: 1000, kinds: ["announcement", "report", "activity"] })) paths.push(`/news/${n.year}/${encodeURIComponent(n.slug)}/`);
  } catch {}
  try {
    for (const s of await listSeries()) paths.push(`/videos/series/${s.slug}/`);
  } catch {}
  try {
    for (const s of await listSpeakers()) paths.push(`/videos/speakers/${s.slug}/`);
  } catch {}
  const url = (lang: "ml" | "en", p: string) => x(new URL(lp(lang, p), site.url).href);
  const entries = SINGLE_LANGUAGE ? paths.map((p) => `<url><loc>${url("ml", p)}</loc></url>`) : paths.flatMap((p) =>
    LANGS.map(
      (l) => `<url><loc>${url(l, p)}</loc>${LANGS.map((a) => `<xhtml:link rel="alternate" hreflang="${a}" href="${url(a, p)}"/>`).join("")}<xhtml:link rel="alternate" hreflang="x-default" href="${url("ml", p)}"/></url>`,
    ),
  );
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join("\n")}
</urlset>`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
};

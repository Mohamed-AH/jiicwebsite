import type { APIRoute } from "astro";
import { newsList } from "../../lib/data";
import { site } from "../../lib/site";

export const prerender = false;

const x = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const GET: APIRoute = async () => {
  const items = await newsList({ limit: 30 });
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${x(site.name)}: news</title>
<link>${site.url}/news/</link>
<atom:link href="${site.url}/news/rss.xml" rel="self" type="application/rss+xml"/>
<description>${x(site.tagline)}</description>
<language>ml</language>
${items
  .map((n) => {
    const url = `${site.url}/news/${n.year}/${encodeURIComponent(n.slug)}/`;
    const date = n.published_at ? new Date(n.published_at.length === 10 ? `${n.published_at}T12:00:00Z` : n.published_at).toUTCString() : "";
    return `<item><title>${x(n.title)}</title><link>${url}</link><guid isPermaLink="true">${url}</guid>${date ? `<pubDate>${date}</pubDate>` : ""}${n.excerpt ? `<description>${x(n.excerpt)}</description>` : ""}</item>`;
  })
  .join("\n")}
</channel>
</rss>`;
  return new Response(body, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=600" } });
};

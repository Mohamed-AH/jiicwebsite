import { defineMiddleware } from "astro:middleware";
import { matchLegacy } from "./lib/legacy";

const gonePage = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>This page has been removed | JIIC Jeddah</title>
<style>body{font:1.05rem/1.6 system-ui,sans-serif;margin:0;display:grid;place-items:center;min-height:100vh;background:#f6efe2;color:#1d2a22}
main{max-width:34rem;padding:2rem}h1{font-size:1.6rem;margin:0 0 .5rem}a{color:#9a3b1e}</style></head>
<body><main><h1>This page has been removed</h1>
<p>It belonged to the old Jeddah Indian Islahi Center website. Old exam results are no longer online; new results are on the <a href="/results/">results page</a>.</p>
<p><a href="/">Go to the home page</a></p></main></body></html>`;

/** Old WordPress addresses: 301 to their new home, or 410 for pages that are gone for good. */
export const onRequest = defineMiddleware(async (context, next) => {
  if (context.isPrerendered) return next();
  const hit = matchLegacy(context.url);
  if (hit?.status === 301) return context.redirect(hit.location, 301);
  if (hit?.status === 410) {
    return new Response(gonePage, {
      status: 410,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=86400", "X-Robots-Tag": "noindex" },
    });
  }
  return next();
});

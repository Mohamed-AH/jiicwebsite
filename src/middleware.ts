import { defineMiddleware } from "astro:middleware";
import { waitUntil } from "cloudflare:workers";
import { getDB } from "./lib/db";
import { fillPressStories } from "./lib/news/fill";
import { matchLegacy } from "./lib/legacy";
import { SINGLE_LANGUAGE } from "./lib/chrome";
import { loadContent } from "./lib/content";
import { accessConfigured, editorFor, isLocalRequest, signedInEmail } from "./lib/desk/auth";

const gonePage = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>This page has been removed | JIIC Jeddah</title>
<style>body{font:1.05rem/1.6 system-ui,sans-serif;margin:0;display:grid;place-items:center;min-height:100vh;background:#f6efe2;color:#1d2a22}
main{max-width:34rem;padding:2rem}h1{font-size:1.6rem;margin:0 0 .5rem}a{color:#9a3b1e}</style></head>
<body><main><h1>This page has been removed</h1>
<p>It belonged to the old Jeddah Indian Islahi Center website. Old exam results are no longer online; new results are on the <a href="/results/">results page</a>.</p>
<p><a href="/">Go to the home page</a></p></main></body></html>`;

function deskPage(status: number, heading: string, body: string): Response {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${heading} | JIIC Desk</title>
<style>body{font:1.05rem/1.6 system-ui,sans-serif;margin:0;display:grid;place-items:center;min-height:100vh;background:#f6efe2;color:#1d2a22}
main{max-width:34rem;padding:2rem}h1{font-size:1.5rem;margin:0 0 .5rem}a{color:#9a3b1e}</style></head>
<body><main><h1>${heading}</h1>${body}</main></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } },
  );
}

const deskHeaders = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "same-origin",
};

/** The JIIC Desk: only signed-in editors, never cached, never framed, forms only from the Desk itself. */
async function desk(context: Parameters<Parameters<typeof defineMiddleware>[0]>[0], next: () => Promise<Response>): Promise<Response> {
  const { request, url } = context;
  if (!accessConfigured() && !(import.meta.env.DEV && isLocalRequest(url))) {
    return deskPage(503, "The Desk isn't switched on yet",
      "<p>Editors sign in to the Desk through Cloudflare Access. Once Access is set up for this site, this page will ask for your email and send you a code.</p>");
  }
  const email = await signedInEmail(request, url);
  if (!email) {
    return deskPage(401, "Please sign in",
      `<p>Open the Desk again from its address so Cloudflare can ask for your email and send you a code.</p><p><a href="/desk/">Go to the Desk</a></p>`);
  }
  const editor = await editorFor(email);
  if (!editor) {
    return deskPage(403, "This email isn't on the Desk list",
      "<p>You're signed in, but an admin hasn't added this email to the Desk yet. Ask the JIIC office to add you, then open the Desk again.</p><p><a href=\"/cdn-cgi/access/logout\">Sign out</a></p>");
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    const origin = request.headers.get("origin");
    if (origin !== url.origin) return deskPage(403, "That change wasn't saved", "<p>The form didn't come from the Desk. Please go back, reload the page and try again.</p>");
  }
  context.locals.editor = editor;
  const res = await next();
  for (const [k, v] of Object.entries(deskHeaders)) res.headers.set(k, v);
  return res;
}

/** Old WordPress addresses: 301 to their new home, or 410 for pages that are gone for good. */
export const onRequest = defineMiddleware(async (context, next) => {
  if (context.isPrerendered) return next();
  const path = context.url.pathname;
  // desk.islahicenter.org opens the Desk
  if (context.url.hostname.startsWith("desk.") && !/^\/(desk|_astro|media|_server-islands)(\/|$)/.test(path)) {
    return context.redirect(`/desk${path === "/" ? "/" : path}`, 302);
  }
  try { context.locals.content = await loadContent(await getDB()); } catch { /* defaults are used */ }
  if (path === "/desk" || path.startsWith("/desk/")) return desk(context, next);
  // One Malayalam site: the old English addresses open the same page in Malayalam
  if (SINGLE_LANGUAGE && (path === "/en" || path.startsWith("/en/"))) {
    return context.redirect((path.slice(3) || "/") + context.url.search, 301);
  }
  const hit = matchLegacy(context.url);
  if (hit?.status === 301) return context.redirect(hit.location, 301);
  if (hit?.status === 410) {
    return new Response(gonePage, {
      status: 410,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=86400", "X-Robots-Tag": "noindex" },
    });
  }
  // Press stories still waiting for their paper's photo and text are read after the page is sent.
  if (Date.now() - lastFill > FILL_EVERY) {
    lastFill = Date.now();
    waitUntil(getDB().then(fillPressStories).catch((e) => console.warn("Press fill:", String(e))));
  }
  return next();
});

/** How often an isolate looks for press stories waiting for their text: once in five minutes. */
const FILL_EVERY = 5 * 60 * 1000;
let lastFill = 0;

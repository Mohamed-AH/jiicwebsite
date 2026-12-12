import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";

export const prerender = false;

/** Public media (posters, article images, PDFs) from the R2 bucket. */
export const GET: APIRoute = async ({ params, request }) => {
  const key = params.key;
  if (!key || key.includes("..")) return new Response("Not found", { status: 404 });
  const bucket = (env as any).MEDIA as R2Bucket;
  const obj = await bucket.get(key, { onlyIf: request.headers, range: request.headers });
  if (!obj) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set("etag", obj.httpEtag);
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  headers.set("X-Content-Type-Options", "nosniff");
  if (!("body" in obj)) return new Response(null, { status: 304, headers });
  return new Response(obj.body, { headers });
};

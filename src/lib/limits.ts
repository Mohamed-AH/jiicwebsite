import { getDB } from "./db";

const WINDOW_MIN = 10;
const MAX_FAILS = 8;

async function visitorKey(ip: string | null, scope: string): Promise<string> {
  const data = new TextEncoder().encode(`${scope}|${ip ?? "unknown"}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function windowNow(): string {
  const d = new Date();
  d.setUTCMinutes(Math.floor(d.getUTCMinutes() / WINDOW_MIN) * WINDOW_MIN, 0, 0);
  return d.toISOString().slice(0, 16);
}

/** True while this visitor has had fewer than eight failed lookups in the current ten minutes. */
export async function lookupAllowed(ip: string | null, scope: string): Promise<boolean> {
  const db = await getDB();
  const row = await db
    .prepare(`SELECT n FROM lookup_limits WHERE key = ?1 AND window = ?2`)
    .bind(await visitorKey(ip, scope), windowNow())
    .first<{ n: number }>();
  return (row?.n ?? 0) < MAX_FAILS;
}

export async function recordFailedLookup(ip: string | null, scope: string): Promise<void> {
  const db = await getDB();
  const w = windowNow();
  await db.batch([
    db.prepare(`INSERT INTO lookup_limits (key, window, n) VALUES (?1, ?2, 1) ON CONFLICT(key, window) DO UPDATE SET n = n + 1`).bind(await visitorKey(ip, scope), w),
    db.prepare(`DELETE FROM lookup_limits WHERE window < ?1`).bind(new Date(Date.now() - 86400000).toISOString().slice(0, 16)),
  ]);
}

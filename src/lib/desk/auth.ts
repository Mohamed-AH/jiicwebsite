import { env } from "cloudflare:workers";
import { getDB } from "../db";

export type Role = "admin" | "editor" | "results";
export type Editor = { email: string; name: string | null; role: Role };

/** Which roles may use each part of the Desk. */
const AREAS = {
  notices: ["admin", "editor"],
  classes: ["admin", "editor"],
  news: ["admin", "editor"],
  videos: ["admin", "editor"],
  results: ["admin", "results"],
  affiliations: ["admin"],
  settings: ["admin"],
  site: ["admin"],
  users: ["admin"],
} as const satisfies Record<string, readonly Role[]>;
export type Area = keyof typeof AREAS;

export function can(editor: Editor | undefined, area: Area): boolean {
  return !!editor && (AREAS[area] as readonly Role[]).includes(editor.role);
}

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin: everything, including people and settings",
  editor: "Editor: notices, classes, news and videos",
  results: "Results: exams and results only",
};

const e = env as unknown as Record<string, string | undefined>;

/** Cloudflare Access is set up when both its team domain and application audience are known. */
export function accessConfigured(): boolean {
  return Boolean(e.ACCESS_TEAM_DOMAIN && e.ACCESS_AUD);
}

function b64urlBytes(s: string): Uint8Array<ArrayBuffer> {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
function b64urlJson<T>(s: string): T {
  return JSON.parse(new TextDecoder().decode(b64urlBytes(s))) as T;
}

type Jwk = JsonWebKey & { kid?: string };
let certs: { at: number; keys: Jwk[] } | null = null;

async function accessKeys(team: string, force = false): Promise<Jwk[]> {
  if (!force && certs && Date.now() - certs.at < 3600_000) return certs.keys;
  const r = await fetch(`https://${team}/cdn-cgi/access/certs`);
  if (!r.ok) throw new Error(`Access certs: HTTP ${r.status}`);
  const j = (await r.json()) as { keys?: Jwk[] };
  certs = { at: Date.now(), keys: j.keys ?? [] };
  return certs.keys;
}

/** Verifies a Cloudflare Access token and returns its email, or null. */
export async function verifyAccessToken(token: string): Promise<string | null> {
  const team = e.ACCESS_TEAM_DOMAIN!.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  const aud = e.ACCESS_AUD!;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const header = b64urlJson<{ alg?: string; kid?: string }>(parts[0]);
    const claims = b64urlJson<{ aud?: string | string[]; iss?: string; exp?: number; nbf?: number; email?: string }>(parts[1]);
    if (header.alg !== "RS256") return null;
    let jwk = (await accessKeys(team)).find((k) => k.kid === header.kid);
    if (!jwk) jwk = (await accessKeys(team, true)).find((k) => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlBytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
    if (!ok) return null;
    const now = Math.floor(Date.now() / 1000);
    const auds = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!auds.includes(aud)) return null;
    if (claims.iss !== `https://${team}`) return null;
    if (!claims.exp || claims.exp < now) return null;
    if (claims.nbf && claims.nbf > now + 60) return null;
    return claims.email ? claims.email.trim().toLowerCase() : null;
  } catch {
    return null;
  }
}

function cookie(request: Request, name: string): string | null {
  const m = (request.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

export function isLocalRequest(url: URL): boolean {
  return url.hostname === "localhost" || url.hostname === "127.0.0.1";
}

/** Only under `npm run dev` on this computer: DESK_LOCAL_EMAIL in .env signs you in as an admin. Builds drop this code. */
function localDevEmail(url: URL): string | null {
  if (!import.meta.env.DEV || !isLocalRequest(url)) return null;
  const v = import.meta.env.DESK_LOCAL_EMAIL as string | undefined;
  return v ? v.trim().toLowerCase() : null;
}

/**
 * The email of whoever is signed in, or null.
 * On the real site only a valid Cloudflare Access token counts.
 */
export async function signedInEmail(request: Request, url: URL): Promise<string | null> {
  const local = localDevEmail(url);
  if (local) return local;
  if (!accessConfigured()) return null;
  const token = request.headers.get("cf-access-jwt-assertion") ?? cookie(request, "CF_Authorization");
  return token ? verifyAccessToken(token) : null;
}

function bootstrapAdmins(): string[] {
  const devAdmin = import.meta.env.DEV ? ((import.meta.env.DESK_LOCAL_EMAIL as string | undefined) ?? "") : "";
  return `${e.DESK_ADMINS ?? ""},${devAdmin}`.split(/[,\s]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
}

/** The editor record for an email: admins from DESK_ADMINS, everyone else from the desk_users table. */
export async function editorFor(email: string): Promise<Editor | null> {
  const db = await getDB();
  const row = await db.prepare(`SELECT email, name, role FROM desk_users WHERE email = ?1 AND active = 1`).bind(email).first<Editor>();
  if (bootstrapAdmins().includes(email)) return { email, name: row?.name ?? null, role: "admin" };
  if (!row) return null;
  await db.prepare(`UPDATE desk_users SET last_seen = datetime('now') WHERE email = ?1 AND (last_seen IS NULL OR last_seen < datetime('now','-10 minutes'))`).bind(email).run();
  return row;
}

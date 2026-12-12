import { env } from "cloudflare:workers";
import schemaSql from "../../migrations/0001_init.sql?raw";
import { seedDemo } from "./demo";

let ready: Promise<void> | null = null;

function statements(sql: string): string[] {
  return sql
    .split("\n")
    .filter((l) => !l.trim().startsWith("--"))
    .join("\n")
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

async function init(db: D1Database) {
  await db.batch(statements(schemaSql).map((s) => db.prepare(s)));
  if (String((env as any).DEMO_CONTENT ?? "") === "1") {
    const row = await db.prepare("SELECT count(*) AS n FROM classes").first<{ n: number }>();
    if (!row?.n) await seedDemo(db);
  }
}

/** The D1 database, with the schema created on first use in each isolate. */
export async function getDB(): Promise<D1Database> {
  const db = (env as any).DB as D1Database;
  if (!db) throw new Error("D1 binding DB is missing");
  if (!ready) ready = init(db).catch((e) => { ready = null; throw e; });
  await ready;
  return db;
}

export function isDemo(): boolean {
  return String((env as any).DEMO_CONTENT ?? "") === "1";
}

export function mediaUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  if (/^https?:\/\//.test(key) || key.startsWith("/")) return key;
  return `/media/${key.split("/").map(encodeURIComponent).join("/")}`;
}

import { env } from "cloudflare:workers";
import { seedDemo, seedDemoExam } from "./demo";

// Every file in /migrations, applied in name order, each once per database.
const migrations = Object.entries(
  import.meta.glob("../../migrations/*.sql", { query: "?raw", import: "default", eager: true }) as Record<string, string>,
)
  .map(([path, sql]) => ({ name: path.split("/").pop()!, sql }))
  .sort((a, b) => a.name.localeCompare(b.name));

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
  await db.prepare("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT (datetime('now')))").run();
  const { results } = await db.prepare("SELECT name FROM schema_migrations").all<{ name: string }>();
  const done = new Set(results.map((r) => r.name));
  for (const m of migrations) {
    if (done.has(m.name)) continue;
    await db.batch([
      ...statements(m.sql).map((s) => db.prepare(s)),
      db.prepare("INSERT OR IGNORE INTO schema_migrations (name) VALUES (?)").bind(m.name),
    ]);
  }
  if (isDemo()) {
    // The real timetable comes from a migration, so sample notices and news go by the notices table.
    const row = await db.prepare("SELECT count(*) AS n FROM notices").first<{ n: number }>();
    if (!row?.n) await seedDemo(db);
    const exams = await db.prepare("SELECT count(*) AS n FROM exams").first<{ n: number }>();
    if (!exams?.n) await seedDemoExam(db);
  } else {
    // With sample content off, clear any sample rows a preview seeded. This runs on start-up,
    // not as a one-time migration, because previews share the database and can seed them again.
    await db.batch([
      db.prepare("DELETE FROM notices WHERE image_key LIKE '/demo/%'"),
      db.prepare("DELETE FROM news WHERE slug IN ('sample-quran-course-launch', 'sample-arts-day', 'sample-press')"),
      db.prepare("DELETE FROM results WHERE exam_id IN (SELECT id FROM exams WHERE slug = 'sample-annual-exam')"),
      db.prepare("DELETE FROM exams WHERE slug = 'sample-annual-exam'"),
    ]);
  }
}

/** The D1 database, with any new migrations applied on first use in each isolate. */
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

/** Site settings that editors change on the Desk, kept in the settings table as text. */

export async function getSettings(db: D1Database, keys: string[]): Promise<Map<string, string>> {
  if (!keys.length) return new Map();
  const { results } = await db.prepare(`SELECT key, value FROM settings WHERE key IN (${keys.map((_, i) => `?${i + 1}`).join(",")})`).bind(...keys).all<{ key: string; value: string }>();
  return new Map(results.map((r) => [r.key, r.value]));
}

export function setSetting(db: D1Database, key: string, value: string, who: string) {
  return db.prepare(`INSERT INTO settings (key, value, updated_at, updated_by) VALUES (?1, ?2, datetime('now'), ?3)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by`).bind(key, value, who);
}

export type AdmissionSettings = {
  /** The whole form is open. */
  open: boolean;
  /** Choices ("applying for" labels) that are closed even while the form is open. */
  closed: string[];
  /** Last day (Jeddah date, YYYY-MM-DD) the form takes applications, or null. */
  until: string | null;
  /** Shown instead of the form when it is closed. */
  closedMessage: string | null;
  /** Where applications are emailed; overrides ADMISSIONS_TO when set. */
  to: string | null;
};

const KEYS = ["admissions_open", "admissions_closed", "admissions_until", "admissions_closed_message", "admissions_to"];

export async function admissionSettings(db: D1Database): Promise<AdmissionSettings> {
  const m = await getSettings(db, KEYS);
  let closed: string[] = [];
  try { closed = JSON.parse(m.get("admissions_closed") ?? "[]"); } catch {}
  return {
    open: m.get("admissions_open") !== "0",
    closed: Array.isArray(closed) ? closed.filter((x) => typeof x === "string") : [],
    until: m.get("admissions_until") || null,
    closedMessage: m.get("admissions_closed_message") || null,
    to: m.get("admissions_to") || null,
  };
}

/** Whether the form takes applications today (a Jeddah date). */
export function admissionsOpen(s: AdmissionSettings, today: string): boolean {
  return s.open && (!s.until || today <= s.until);
}

/** Small helpers for reading and checking Desk forms. Every message is shown to the editor as written. */
export class FormErrors {
  list: { field: string; message: string }[] = [];
  add(field: string, message: string) { this.list.push({ field, message }); }
  get ok() { return this.list.length === 0; }
  for(field: string) { return this.list.find((e) => e.field === field)?.message; }
}

/** Trimmed text in Unicode NFC (keeps the zero-width joiners Malayalam needs), or null when empty. */
export function text(form: FormData, name: string, max = 2000): string | null {
  const v = form.get(name);
  if (typeof v !== "string") return null;
  const t = v.normalize("NFC").replace(/\r\n?/g, "\n").trim();
  return t ? t.slice(0, max) : null;
}

export function flag(form: FormData, name: string): number {
  return form.get(name) ? 1 : 0;
}

export function oneOf<T extends string>(form: FormData, name: string, allowed: readonly T[], fallback: T): T {
  const v = text(form, name, 100);
  return (allowed as readonly string[]).includes(v ?? "") ? (v as T) : fallback;
}

export function isDate(v: string | null): v is string {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function isTime(v: string | null): v is string {
  return !!v && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

/** An http or https address, or null when the field is empty. Adds an error when it isn't one. */
export function url(form: FormData, name: string, errors: FormErrors, label: string): string | null {
  const v = text(form, name, 1000);
  if (!v) return null;
  try {
    const u = new URL(v);
    if (u.protocol === "https:" || u.protocol === "http:") return u.href;
  } catch {}
  errors.add(name, `${label} needs to be a full web address starting with https://`);
  return v;
}

export function int(form: FormData, name: string, fallback = 0): number {
  const n = Number.parseInt(String(form.get(name) ?? ""), 10);
  return Number.isFinite(n) ? n : fallback;
}

/** A slug for addresses: lower-case latin letters, digits and dashes. */
export function slugify(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** "2027-03-01T09:00" typed in Jeddah time, as the UTC "YYYY-MM-DD HH:MM:SS" the database compares with datetime('now'). */
export function fromJeddahLocal(v: string | null): string | null {
  if (!v || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const t = Date.parse(`${v}:00+03:00`);
  return Number.isNaN(t) ? null : new Date(t).toISOString().replace("T", " ").slice(0, 19);
}

/** The reverse, for a datetime-local field. */
export function toJeddahLocal(utc: string | null): string {
  if (!utc) return "";
  const t = Date.parse(utc.replace(" ", "T") + "Z");
  return Number.isNaN(t) ? "" : new Date(t + 3 * 3600_000).toISOString().slice(0, 16);
}

/** A UTC database time shown in Jeddah time, such as "3 Mar, 9:00 am". */
export function jeddahTime(utc: string): string {
  const t = Date.parse(utc.replace(" ", "T") + "Z");
  if (Number.isNaN(t)) return utc;
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Riyadh", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).format(t);
}

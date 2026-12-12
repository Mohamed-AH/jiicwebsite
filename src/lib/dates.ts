import { site } from "./site";

const tz = site.timeZone;

export function toDate(d: string | number | Date): Date {
  return d instanceof Date ? d : new Date(d);
}

/** "Saturday 12 December 2026" */
export function formatLong(d: string | number | Date): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: tz }).format(toDate(d));
}

/** "12 Dec 2026" */
export function formatShort(d: string | number | Date): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: tz }).format(toDate(d));
}

/** Hijri date using the Umm al-Qura calendar, e.g. "21 Jumada II 1448 AH" */
export function formatHijri(d: string | number | Date): string {
  try {
    const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric", timeZone: tz }).formatToParts(toDate(d));
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    return `${get("day")} ${get("month")} ${get("year").replace(/\s*AH$/, "")} AH`;
  } catch {
    return "";
  }
}

/** Arabic-script Hijri date, for decorative use */
export function formatHijriAr(d: string | number | Date): string {
  try {
    return new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-arab", { day: "numeric", month: "long", year: "numeric", timeZone: tz }).format(toDate(d));
  } catch {
    return "";
  }
}

/** "7:30 PM" from "19:30" */
export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Current date parts in Jeddah time */
export function nowInJeddah(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekdayIndex = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
    weekday: weekdayIndex, // 0 = Sunday
  };
}

/** The JIIC week runs Saturday to Friday. */
export const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5];
export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

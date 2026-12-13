/**
 * Prayer-based class times for Jeddah. Many JIIC classes start "after Isha" or
 * "after Maghrib", so the timetable shows those words and works out roughly when
 * that is on each date, the way the Umm al-Qura calendar does:
 * Maghrib at sunset, Isha 90 minutes later (120 in Ramadan), Dhuhr just after noon.
 */

export const JEDDAH = { lat: 21.5433, lon: 39.1728, utcOffsetMin: 180 };

/** How a class's time is tied to a prayer. Stored in classes.time_rel. */
export const TIME_RELS = ["after_jumuah", "before_maghrib_30", "after_maghrib", "after_isha"] as const;
export type TimeRel = (typeof TIME_RELS)[number];

export function isTimeRel(v: unknown): v is TimeRel {
  return typeof v === "string" && (TIME_RELS as readonly string[]).includes(v);
}

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Solar noon and sunset in local minutes after midnight (NOAA's method). */
export function sunTimes(isoDate: string, place = JEDDAH): { noon: number; sunset: number } {
  const d = new Date(`${isoDate}T12:00:00Z`);
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  const doy = Math.floor((d.getTime() - start) / 86400000) + 1;
  const year = d.getUTCFullYear();
  const days = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
  const g = ((2 * Math.PI) / days) * (doy - 1);
  const eqtime =
    229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl =
    0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const lat = rad(place.lat);
  const ha = deg(Math.acos(Math.cos(rad(90.833)) / (Math.cos(lat) * Math.cos(decl)) - Math.tan(lat) * Math.tan(decl)));
  const noonUtc = 720 - 4 * place.lon - eqtime;
  return { noon: noonUtc + place.utcOffsetMin, sunset: noonUtc + 4 * ha + place.utcOffsetMin };
}

/** True during Ramadan by the Umm al-Qura calendar, when Isha is called later. */
export function isRamadan(isoDate: string): boolean {
  try {
    const m = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { month: "numeric", timeZone: "Asia/Riyadh" }).format(new Date(`${isoDate}T12:00:00Z`));
    return Number.parseInt(m, 10) === 9;
  } catch {
    return false;
  }
}

/** Prayer times in local minutes after midnight. */
export function prayerTimes(isoDate: string) {
  const { noon, sunset } = sunTimes(isoDate);
  const maghrib = sunset + 1;
  return { dhuhr: noon + 2, maghrib, isha: maghrib + (isRamadan(isoDate) ? 120 : 90) };
}

const hhmm = (mins: number) => {
  const m = Math.round(mins / 5) * 5;
  return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/**
 * Roughly when a prayer-based class starts on a date, as "HH:MM", rounded to 5 minutes.
 * "After" allows about 15 minutes for the prayer, and 45 for the Jumu'ah khutbah and prayer.
 */
export function approxStart(rel: TimeRel, isoDate: string): string {
  const p = prayerTimes(isoDate);
  switch (rel) {
    case "after_jumuah": return hhmm(p.dhuhr + 45);
    case "before_maghrib_30": return hhmm(p.maghrib - 30);
    case "after_maghrib": return hhmm(p.maghrib + 15);
    case "after_isha": return hhmm(p.isha + 15);
  }
}

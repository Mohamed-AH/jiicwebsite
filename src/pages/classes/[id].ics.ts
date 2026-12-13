import type { APIRoute } from "astro";
import { classById } from "../../lib/data";
import { nowInJeddah } from "../../lib/dates";
import { site } from "../../lib/site";
import { isTimeRel, approxStart } from "../../lib/prayer";

const REL_EN: Record<string, string> = {
  after_jumuah: "Starts after Jumu'ah prayer", before_maghrib_30: "Starts half an hour before Maghrib",
  after_maghrib: "Starts after Maghrib prayer", after_isha: "Starts after Isha prayer",
};

export const prerender = false;

const BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

function esc(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Fold lines at 75 octets as RFC 5545 asks, without splitting a UTF-8 character. */
function fold(line: string) {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) { out.push(cur); cur = ""; }
    cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
}

function addMinutes(hhmm: string, mins: number) {
  const [h, m] = hhmm.split(":").map(Number);
  const t = h * 60 + m + mins;
  return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

/** A weekly repeating calendar event for one class, in Jeddah time. */
export const GET: APIRoute = async ({ params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id < 1) return new Response("Not found", { status: 404 });
  const c = await classById(id);
  if (!c) return new Response("Not found", { status: 404 });

  const now = nowInJeddah();
  const ahead = (c.weekday - now.weekday + 7) % 7;
  const d = new Date(`${now.date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + ahead);
  const iso = d.toISOString().slice(0, 10);
  const day = iso.replace(/-/g, "");
  const t = (hhmm: string) => hhmm.replace(":", "") + "00";
  // A prayer-based class gets the time worked out for its next date; the words go in the description.
  const rel = isTimeRel(c.time_rel) ? c.time_rel : null;
  const start = rel ? approxStart(rel, iso) : c.start_time;
  const end = rel ? addMinutes(start, 60) : c.end_time ?? addMinutes(c.start_time, 60);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const desc = [rel && `${REL_EN[rel]} (the time here is for ${iso} and moves with the seasons)`, c.teacher && `Teacher: ${c.teacher}`, c.audience && `For: ${c.audience}`, c.language && `Language: ${c.language}`, c.online_url && `Online: ${c.online_url}`, `${site.url}/classes/`]
    .filter(Boolean).join("\n");

  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//JIIC Jeddah//Classes//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE", "TZID:Asia/Riyadh", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0300", "TZOFFSETTO:+0300", "TZNAME:+03", "END:STANDARD", "END:VTIMEZONE",
    "BEGIN:VEVENT",
    `UID:class-${c.id}@islahicenter.org`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=Asia/Riyadh:${day}T${t(start)}`,
    `DTEND;TZID=Asia/Riyadh:${day}T${t(end)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[c.weekday]}`,
    `SUMMARY:${esc(c.title)}`,
    `LOCATION:${esc(c.place ? `${c.place}, ${site.name}, Jeddah` : `${site.name}, Jeddah`)}`,
    `DESCRIPTION:${esc(desc)}`,
    ...(c.online_url ? [`URL:${c.online_url}`] : []),
    "END:VEVENT", "END:VCALENDAR",
  ];
  return new Response(lines.map(fold).join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="jiic-class-${c.id}.ics"`,
      "Cache-Control": "public, max-age=300",
    },
  });
};

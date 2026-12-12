import { getDB } from "./db";
import { nowInJeddah, WEEK_ORDER } from "./dates";

export type Notice = {
  id: number; type: "admission" | "event" | "exam" | "general"; title: string; title_ml: string | null;
  caption: string | null; poster_text: string | null; image_key: string | null; image_alt: string | null;
  image_w: number | null; image_h: number | null; pdf_key: string | null; link_url: string | null; link_label: string | null;
  programme: string | null; show_from: string; show_until: string | null; pinned: number;
};
export type ClassRow = {
  id: number; title: string; title_lang: string; category: string | null; weekday: number;
  start_time: string; end_time: string | null; teacher: string | null; place: string | null; online_url: string | null;
  audience: string | null; language: string | null; notes: string | null;
};
export type ClassChange = { class_id: number; on_date: string; status: "cancelled" | "changed"; start_time: string | null; place: string | null; teacher: string | null; note: string | null };
export type DayPlan = { date: string; weekday: number; isToday: boolean; isPast: boolean; items: (ClassRow & { change?: ClassChange })[] };
export type NewsItem = {
  id: number; slug: string; year: number; kind: string; title: string; title_lang: string; excerpt: string | null;
  lead_image_key: string | null; lead_image_alt: string | null; publisher: string | null; published_at: string | null;
  permission: string; event_date: string | null; video_id: string | null;
};
export type Video = {
  id: string; title: string; published_at: string | null; duration_s: number | null; is_short: number;
  live_state: string | null; scheduled_start: string | null; thumb_url: string | null; view_count: number | null; filter: string | null;
};

export async function activeNotices(limit = 6): Promise<Notice[]> {
  const db = await getDB();
  const { date } = nowInJeddah();
  const { results } = await db
    .prepare(
      `SELECT * FROM notices WHERE status = 'published' AND show_from <= ?1 AND (show_until IS NULL OR show_until >= ?1)
       ORDER BY pinned DESC, CASE type WHEN 'admission' THEN 0 WHEN 'exam' THEN 1 WHEN 'event' THEN 2 ELSE 3 END, show_from DESC LIMIT ?2`,
    )
    .bind(date, limit)
    .all<Notice>();
  return results;
}

export async function admissionNotice(): Promise<Notice | null> {
  const db = await getDB();
  const { date } = nowInJeddah();
  return db
    .prepare(
      `SELECT * FROM notices WHERE type = 'admission' AND status = 'published' AND show_from <= ?1 AND (show_until IS NULL OR show_until >= ?1)
       ORDER BY pinned DESC, show_from DESC LIMIT 1`,
    )
    .bind(date)
    .first<Notice>();
}

function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** This week (Saturday to Friday) in Jeddah, with one-off changes applied. */
export async function weekPlan(offsetWeeks = 0): Promise<DayPlan[]> {
  const db = await getDB();
  const now = nowInJeddah();
  const pos = WEEK_ORDER.indexOf(now.weekday);
  const start = addDays(now.date, -pos + offsetWeeks * 7);
  const dates = WEEK_ORDER.map((wd, i) => ({ wd, date: addDays(start, i) }));
  const [{ results: classes }, { results: changes }] = await db.batch([
    db.prepare(`SELECT * FROM classes WHERE active = 1 ORDER BY start_time, sort`),
    db.prepare(`SELECT * FROM class_changes WHERE on_date BETWEEN ?1 AND ?2`).bind(dates[0].date, dates[6].date),
  ]) as [D1Result<ClassRow>, D1Result<ClassChange>];
  return dates.map(({ wd, date }) => ({
    date,
    weekday: wd,
    isToday: date === now.date,
    isPast: date < now.date,
    items: classes
      .filter((c) => c.weekday === wd)
      .map((c) => ({ ...c, change: changes.find((ch) => ch.class_id === c.id && ch.on_date === date) }))
      .sort((a, b) => (a.change?.start_time ?? a.start_time).localeCompare(b.change?.start_time ?? b.start_time)),
  }));
}

export async function latestNews(limit = 3, kind?: string): Promise<NewsItem[]> {
  const db = await getDB();
  const q = kind
    ? db.prepare(`SELECT * FROM news WHERE status='published' AND kind = ?2 ORDER BY published_at DESC LIMIT ?1`).bind(limit, kind)
    : db.prepare(`SELECT * FROM news WHERE status='published' ORDER BY published_at DESC LIMIT ?1`).bind(limit);
  const { results } = await q.all<NewsItem>();
  return results;
}

export async function latestVideos(limit = 8): Promise<Video[]> {
  const db = await getDB();
  const { results } = await db
    .prepare(`SELECT * FROM videos WHERE hidden = 0 AND is_short = 0 AND (live_state IS NULL OR live_state IN ('none','completed')) ORDER BY published_at DESC LIMIT ?1`)
    .bind(limit)
    .all<Video>();
  return results;
}

/** A stream that is live now, or the next scheduled one. */
export async function liveOrNext(): Promise<Video | null> {
  const db = await getDB();
  return db
    .prepare(
      `SELECT * FROM videos WHERE hidden = 0 AND live_state IN ('live','upcoming')
       ORDER BY CASE live_state WHEN 'live' THEN 0 ELSE 1 END, scheduled_start ASC LIMIT 1`,
    )
    .first<Video>();
}

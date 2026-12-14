import { TOPICS, type Programme, type Topic } from "./videos/sorting.ts";
import { getDB } from "./db";
import { nowInJeddah, WEEK_ORDER } from "./dates";
import { approxStart, isTimeRel } from "./prayer";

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
  /** Set when the class starts by a prayer, such as "after_isha". */
  time_rel?: string | null;
};
export type ClassChange = { class_id: number; on_date: string; status: "cancelled" | "changed"; start_time: string | null; place: string | null; teacher: string | null; note: string | null };
export type DayItem = ClassRow & { change?: ClassChange; /** When it starts that day, "HH:MM"; rough for prayer-based classes */ at: string; /** The prayer it follows, unless a change set a clock time */ rel?: string };
export type DayPlan = { date: string; weekday: number; isToday: boolean; isPast: boolean; items: DayItem[] };
export type NewsItem = {
  id: number; slug: string; year: number; kind: string; title: string; title_lang: string; excerpt: string | null;
  lead_image_key: string | null; lead_image_alt: string | null; publisher: string | null; published_at: string | null;
  permission: string; event_date: string | null; video_id: string | null;
};
export type Video = {
  id: string; title: string; published_at: string | null; duration_s: number | null; is_short: number;
  live_state: string | null; scheduled_start: string | null; thumb_url: string | null; view_count: number | null; filter: string | null;
  actual_start?: string | null; programme?: string | null; programme_set?: string | null; topics?: string | null; topics_set?: string | null;
  year?: number | null; season?: string | null;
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
      .map((c): DayItem => {
        const change = changes.find((ch) => ch.class_id === c.id && ch.on_date === date);
        const rel = !change?.start_time && isTimeRel(c.time_rel) ? c.time_rel : undefined;
        return { ...c, change, rel, at: change?.start_time ?? (rel ? approxStart(rel, date) : c.start_time) };
      })
      .sort((a, b) => a.at.localeCompare(b.at)),
  }));
}

/** The newest published stories. withinMonths keeps older stories off pages that present news as current. */
export async function latestNews(limit = 3, kind?: string, withinMonths?: number): Promise<NewsItem[]> {
  const db = await getDB();
  const since = withinMonths ? `AND published_at >= date('now', '-${Math.max(1, Math.floor(withinMonths))} months')` : "";
  const q = kind
    ? db.prepare(`SELECT * FROM news WHERE status='published' AND kind = ?2 ${since} ORDER BY published_at DESC LIMIT ?1`).bind(limit, kind)
    : db.prepare(`SELECT * FROM news WHERE status='published' ${since} ORDER BY published_at DESC LIMIT ?1`).bind(limit);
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
      // An "upcoming" stream whose time passed long ago was never started or never closed on YouTube; it isn't next.
      `SELECT * FROM videos WHERE hidden = 0 AND (live_state = 'live' OR (live_state = 'upcoming' AND scheduled_start >= strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-6 hours')))
       ORDER BY CASE live_state WHEN 'live' THEN 0 ELSE 1 END, scheduled_start ASC LIMIT 1`,
    )
    .first<Video>();
}

export type NewsFull = NewsItem & {
  forwarded_headline: string | null; body_html: string | null; body_lang: string; lead_image_caption: string | null;
  author: string | null; source_url: string | null; summary: string | null; also_covered_by: string | null;
  event_place: string | null; legacy_url: string | null;
};

/** Published news, newest first, optionally for one year and some kinds. */
export async function newsList(opts: { year?: number; kinds?: string[]; limit?: number; offset?: number } = {}): Promise<NewsItem[]> {
  const db = await getDB();
  const where = ["status = 'published'"];
  const args: unknown[] = [];
  if (opts.year) { args.push(opts.year); where.push(`year = ?${args.length}`); }
  if (opts.kinds?.length) {
    where.push(`kind IN (${opts.kinds.map((k) => { args.push(k); return `?${args.length}`; }).join(",")})`);
  }
  args.push(opts.limit ?? 24, opts.offset ?? 0);
  const { results } = await db
    .prepare(`SELECT * FROM news WHERE ${where.join(" AND ")} ORDER BY published_at DESC, id DESC LIMIT ?${args.length - 1} OFFSET ?${args.length}`)
    .bind(...args)
    .all<NewsItem>();
  return results;
}

export async function newsYears(): Promise<{ year: number; n: number }[]> {
  const db = await getDB();
  const { results } = await db.prepare(`SELECT year, count(*) AS n FROM news WHERE status='published' GROUP BY year ORDER BY year DESC`).all<{ year: number; n: number }>();
  return results;
}

export async function newsItem(year: number, slug: string): Promise<NewsFull | null> {
  const db = await getDB();
  return db.prepare(`SELECT * FROM news WHERE status='published' AND year = ?1 AND slug = ?2`).bind(year, slug).first<NewsFull>();
}

export async function classById(id: number): Promise<ClassRow | null> {
  const db = await getDB();
  return db.prepare(`SELECT * FROM classes WHERE active = 1 AND id = ?1`).bind(id).first<ClassRow>();
}

export type Exam = {
  id: number; slug: string; title: string; title_ml: string | null; academic_year: string | null;
  mode: "lookup" | "roll_only" | "pdf" | "link"; second_field: "dob" | "mobile" | null; subjects: string | null;
  pdf_key: string | null; link_url: string | null; publish_at: string | null;
};
export type Result = { roll: string; name: string; class_name: string | null; marks: string | null; total: string | null; grade: string | null; rank: string | null };

export async function publishedExams(): Promise<Exam[]> {
  const db = await getDB();
  const { results } = await db
    .prepare(`SELECT * FROM exams WHERE status='published' AND (publish_at IS NULL OR publish_at <= datetime('now')) ORDER BY COALESCE(publish_at, created_at) DESC`)
    .all<Exam>();
  return results;
}

export async function examBySlug(slug: string): Promise<Exam | null> {
  const db = await getDB();
  return db
    .prepare(`SELECT * FROM exams WHERE status='published' AND slug = ?1 AND (publish_at IS NULL OR publish_at <= datetime('now'))`)
    .bind(slug)
    .first<Exam>();
}

export type Affiliation = { id: number; name: string; name_ml: string | null; logo_key: string | null; url: string | null; description: string | null; relationship: string };

export async function affiliations(where: "about" | "footer" | "menu" = "about"): Promise<Affiliation[]> {
  const db = await getDB();
  const { results } = await db
    .prepare(`SELECT * FROM affiliations WHERE status='active' AND show_${where} = 1 ORDER BY sort, name`)
    .all<Affiliation>();
  return results;
}

/** Editor settings for the Videos page, kept in the settings table. */
export type VideoSettings = { featured: string | null; showShorts: boolean };
export async function videoSettings(): Promise<VideoSettings> {
  const db = await getDB();
  const { results } = await db.prepare(`SELECT key, value FROM settings WHERE key IN ('videos_featured','videos_shorts')`).all<{ key: string; value: string }>();
  const m = new Map(results.map((r) => [r.key, r.value]));
  return { featured: m.get("videos_featured") || null, showShorts: m.get("videos_shorts") !== "0" };
}

const PROG = `COALESCE(v.programme_set, v.programme)`;
const TOPICS_SQL = `COALESCE(v.topics_set, v.topics)`;
const LISTED = `v.hidden = 0 AND (v.live_state IS NULL OR v.live_state IN ('none','completed'))`;

export type VideoQuery = { programme?: Programme | null; topic?: Topic | null; year?: string | null; speaker?: number | null };

/** The WHERE clause and its values for a programme, topic and year. Short clips stay out unless asked for by programme. */
export function videoWhere(q: VideoQuery): { sql: string; args: (string | number)[] } {
  const parts = [LISTED];
  const args: (string | number)[] = [];
  if (q.programme) {
    args.push(q.programme);
    parts.push(`${PROG} = ?${args.length}`);
  } else parts.push(`v.is_short = 0 AND COALESCE(${PROG}, '') != 'clips'`);
  if (q.topic) {
    args.push(`%,${q.topic},%`);
    parts.push(`${TOPICS_SQL} LIKE ?${args.length}`);
  }
  if (q.speaker) {
    args.push(`%,${q.speaker},%`);
    parts.push(`COALESCE(v.speakers_set, v.speakers_auto) LIKE ?${args.length}`);
  }
  if (q.year) {
    args.push(q.programme === "madrasa" ? q.year : Number(q.year));
    parts.push(`${q.programme === "madrasa" ? "v.season" : "v.year"} = ?${args.length}`);
  }
  return { sql: parts.join(" AND "), args };
}

export type ListedVideo = Video & { prog: string | null };

/** One page of videos for a programme, topic and year, newest first, with the total that match. */
export async function browseVideos(q: VideoQuery, page = 1, perPage = 24): Promise<{ videos: ListedVideo[]; total: number }> {
  const db = await getDB();
  const w = videoWhere(q);
  const n = w.args.length;
  const [list, count] = await db.batch([
    db.prepare(`SELECT v.*, ${PROG} AS prog FROM videos v WHERE ${w.sql} ORDER BY COALESCE(v.actual_start, v.published_at) DESC LIMIT ?${n + 1} OFFSET ?${n + 2}`)
      .bind(...w.args, perPage, (Math.max(1, page) - 1) * perPage),
    db.prepare(`SELECT count(*) AS n FROM videos v WHERE ${w.sql}`).bind(...w.args),
  ]);
  return { videos: (list.results ?? []) as ListedVideo[], total: ((count.results?.[0] as { n: number } | undefined)?.n) ?? 0 };
}

export type VideoFacets = { programmes: Map<string, number>; topics: Map<Topic, number>; years: { key: string; n: number }[] };

/**
 * Counts for the filters: every programme, the topics within the chosen programme (or all but clips),
 * and the years (academic years for the Madrasa) within the chosen programme and topic.
 */
export async function videoFacets(q: VideoQuery): Promise<VideoFacets> {
  const db = await getDB();
  // every programme's count, Shorts and clips included, for the chosen speaker if there is one
  const bySpeaker = q.speaker
    ? { sql: `${LISTED} AND COALESCE(v.speakers_set, v.speakers_auto) LIKE ?1`, args: [`%,${q.speaker},%`] }
    : { sql: LISTED, args: [] as string[] };
  const inProg = videoWhere({ programme: q.programme, speaker: q.speaker });
  const inProgTopic = videoWhere({ programme: q.programme, topic: q.topic, speaker: q.speaker });
  const yearCol = q.programme === "madrasa" ? "v.season" : "v.year";
  const [progs, tops, years] = await db.batch([
    db.prepare(`SELECT ${PROG} AS k, count(*) AS n FROM videos v WHERE ${bySpeaker.sql} AND ${PROG} IS NOT NULL GROUP BY k`).bind(...bySpeaker.args),
    db.prepare(`SELECT ${TOPICS.map((t) => `sum(${TOPICS_SQL} LIKE '%,${t},%') AS ${t}`).join(", ")} FROM videos v WHERE ${inProg.sql}`).bind(...inProg.args),
    db.prepare(`SELECT ${yearCol} AS k, count(*) AS n FROM videos v WHERE ${inProgTopic.sql} AND ${yearCol} IS NOT NULL GROUP BY k ORDER BY k DESC`).bind(...inProgTopic.args),
  ]);
  const t = (tops.results?.[0] ?? {}) as Record<string, number | null>;
  return {
    programmes: new Map(((progs.results ?? []) as { k: string; n: number }[]).map((r) => [r.k, r.n])),
    topics: new Map(TOPICS.map((x) => [x, t[x] ?? 0] as [Topic, number]).filter(([, n]) => n > 0)),
    years: ((years.results ?? []) as { k: string | number; n: number }[]).map((r) => ({ key: String(r.k), n: r.n })),
  };
}

export async function latestShorts(limit = 10): Promise<Video[]> {
  const db = await getDB();
  const { results } = await db.prepare(`SELECT * FROM videos WHERE hidden = 0 AND is_short = 1 ORDER BY published_at DESC LIMIT ?1`).bind(limit).all<Video>();
  return results;
}

export async function videoById(id: string): Promise<Video | null> {
  const db = await getDB();
  return db.prepare(`SELECT * FROM videos WHERE id = ?1 AND hidden = 0`).bind(id).first<Video>();
}

export type Shelf = { id: number; kind: string; playlist_id: string | null; slug: string; title: string; title_ml: string | null; filter: string | null; videos: Video[]; total: number };

/** The visible shelves in their order, each with its first videos (playlist order, or the editor's order for a collection). */
export async function shelves(perShelf = 8): Promise<Shelf[]> {
  const db = await getDB();
  const { results: list } = await db.prepare(`SELECT * FROM shelves WHERE visible = 1 ORDER BY sort, id`).all<Omit<Shelf, "videos" | "total">>();
  if (!list.length) return [];
  const rows = await db.batch(
    list.map((s) =>
      s.kind === "collection"
        ? db.prepare(`SELECT v.*, (SELECT count(*) FROM collection_items c2 JOIN videos v2 ON v2.id = c2.video_id WHERE c2.shelf_id = ?1 AND v2.hidden = 0) AS total
            FROM collection_items c JOIN videos v ON v.id = c.video_id WHERE c.shelf_id = ?1 AND v.hidden = 0 ORDER BY c.position LIMIT ?2`).bind(s.id, perShelf)
        : db.prepare(`SELECT v.*, (SELECT count(*) FROM playlist_items p2 JOIN videos v2 ON v2.id = p2.video_id WHERE p2.playlist_id = ?1 AND v2.hidden = 0) AS total
            FROM playlist_items p JOIN videos v ON v.id = p.video_id WHERE p.playlist_id = ?1 AND v.hidden = 0 ORDER BY p.position LIMIT ?2`).bind(s.playlist_id, perShelf),
    ),
  );
  return list
    .map((s, i) => {
      const vids = (rows[i].results ?? []) as (Video & { total: number })[];
      return { ...s, videos: vids, total: vids[0]?.total ?? 0 };
    })
    .filter((s) => s.videos.length > 0);
}

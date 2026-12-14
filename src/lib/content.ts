/**
 * Site content that editors change on the Desk: contact details, the home page and the long pages.
 * Each part is kept as JSON in the settings table under a "content." key. Anything an editor has not
 * changed falls back to the defaults below, which are the words the site shipped with.
 */
import { site } from "./site";
import { ui, type Lang } from "./i18n";
import { setSetting } from "./settings";

/* ---------- Contact ---------- */

export type Phone = {
  display: string;
  tel: string;
  label: string;
  label_ml: string;
  /** Also on WhatsApp */
  whatsapp: boolean;
  /** The main number: shown in the top bar and behind the Call and WhatsApp buttons in the menu */
  main: boolean;
};

export type Contact = {
  phones: Phone[];
  email: string;
  address: string[];
  address_ml: string[];
  mapUrl: string;
  youtube: string;
  facebook: string;
  instagram: string;
};

const en = ui("en");
const ml = ui("ml");

export const defaultContact: Contact = {
  phones: [
    ...site.phones.map((p) => ({ display: p.display, tel: p.tel, label: "Office", label_ml: "ഓഫീസ്", whatsapp: false, main: false })),
    ...site.mobiles.map((p, i) => ({ display: p.display, tel: p.tel, label: "Mobile", label_ml: "മൊബൈൽ", whatsapp: !!p.whatsapp, main: i === 0 })),
  ],
  email: site.email,
  address: [...site.address.lines],
  address_ml: [...ml.address],
  mapUrl: site.address.mapUrl,
  youtube: site.social.youtube,
  facebook: site.social.facebook,
  instagram: site.social.instagram,
};

/* ---------- Home page ---------- */

export type Card = { title: string; title_ml: string; sub: string; sub_ml: string; href: string; icon: string; programme: string };
export type SectionId = "notices" | "classes" | "videos" | "series" | "news";
export type HomeSection = { id: SectionId; show: boolean; count: number; eyebrow: string; eyebrow_ml: string; title: string; title_ml: string };

export type Home = {
  hero: {
    place: string; place_ml: string;
    title: string; title_ml: string;
    lede: string; lede_ml: string;
    btn1: string; btn1_ml: string; btn1_href: string;
    btn2: string; btn2_ml: string; btn2_href: string;
    /** Show the Arabic name under the heading */
    arabic: boolean;
  };
  cardsLabel: string; cardsLabel_ml: string;
  showCards: boolean;
  cards: Card[];
  sections: HomeSection[];
};

export const SECTION_NAMES: Record<SectionId, string> = {
  notices: "Notices",
  classes: "Classes today and tomorrow",
  videos: "Videos",
  series: "Series",
  news: "News",
};

export const ICONS = ["book", "award", "home", "calendar", "clock", "video", "moon", "sun", "phone", "pin", "mail"] as const;

export const defaultHome: Home = {
  hero: {
    place: en.heroPlace, place_ml: ml.heroPlace,
    title: en.heroWords.join(" "), title_ml: ml.heroWords.join(" "),
    lede: en.heroLede, lede_ml: ml.heroLede,
    btn1: en.heroClasses, btn1_ml: ml.heroClasses, btn1_href: "/classes/",
    btn2: en.heroProgrammes, btn2_ml: ml.heroProgrammes, btn2_href: "/learn/",
    arabic: true,
  },
  cardsLabel: en.hlLabel, cardsLabel_ml: ml.hlLabel,
  showCards: true,
  cards: [
    { title: en.hlQuran, title_ml: ml.hlQuran, sub: en.hlQuranSub, sub_ml: ml.hlQuranSub, href: "/learn/tahfeez/", icon: "book", programme: "tahfeez" },
    { title: en.hlMadrasa, title_ml: ml.hlMadrasa, sub: en.hlMadrasaSub, sub_ml: ml.hlMadrasaSub, href: "/learn/madrasa/", icon: "award", programme: "madrasa" },
    { title: en.hlFitrah, title_ml: ml.hlFitrah, sub: en.hlFitrahSub, sub_ml: ml.hlFitrahSub, href: "/learn/al-fitrah/", icon: "home", programme: "al-fitrah" },
    { title: en.hlWeekly, title_ml: ml.hlWeekly, sub: en.hlWeeklySub, sub_ml: ml.hlWeeklySub, href: "/classes/", icon: "calendar", programme: "" },
  ],
  sections: [
    { id: "notices", show: true, count: 3, eyebrow: en.nowEyebrow, eyebrow_ml: ml.nowEyebrow, title: en.nowTitle, title_ml: ml.nowTitle },
    { id: "classes", show: true, count: 2, eyebrow: en.weekEyebrow, eyebrow_ml: ml.weekEyebrow, title: en.weekTitle, title_ml: ml.weekTitle },
    { id: "videos", show: true, count: 4, eyebrow: en.ytEyebrow, eyebrow_ml: ml.ytEyebrow, title: en.ytTitle, title_ml: ml.ytTitle },
    { id: "series", show: true, count: 4, eyebrow: en.seriesHomeEyebrow, eyebrow_ml: ml.seriesHomeEyebrow, title: en.seriesHomeTitle, title_ml: ml.seriesHomeTitle },
    { id: "news", show: true, count: 3, eyebrow: en.newsEyebrow, eyebrow_ml: ml.newsEyebrow, title: en.newsTitle, title_ml: ml.newsTitle },
  ],
};

/** Count limits on the home page, so a typo can't fill it with hundreds of items. */
export const SECTION_MAX: Record<SectionId, number> = { notices: 6, classes: 2, videos: 8, series: 8, news: 9 };

/* ---------- Long pages (About and the programme pages) ---------- */

export type PageSection = { id: string; heading: string; heading_ml?: string; paragraphs_ml: string[]; paragraphs: string[] };
export type AboutPage = { title: string; title_ml?: string; lede?: string; lede_ml?: string; sections: PageSection[] };

export type Fact = { label: string; value: string; label_ml?: string; value_ml?: string };
export type ProgSection = { heading: string; heading_ml?: string; intro_ml?: string; points_ml: string[]; intro?: string; points: string[]; facts: Fact[] };
export type Programme = {
  title: string; title_ml: string; summary: string; summary_ml?: string;
  order: number; icon: string; applying_for: string[]; sections: ProgSection[];
  /** Hidden programmes keep their page address but leave the lists and menus */
  hidden?: boolean;
};

/* ---------- Loading ---------- */

export type Content = {
  contact: Contact;
  home: Home;
  about: AboutPage | null;
  programmes: Record<string, Partial<Programme>>;
};

const asObj = (s: string | undefined): Record<string, unknown> | null => {
  if (!s) return null;
  try { const v = JSON.parse(s); return v && typeof v === "object" && !Array.isArray(v) ? v : null; } catch { return null; }
};

/** Defaults first, then whatever the editor saved, field by field (lists are replaced whole). */
function merge<T extends object>(base: T, saved: Record<string, unknown> | null): T {
  if (!saved) return structuredClone(base);
  const out = structuredClone(base) as Record<string, unknown>;
  for (const [k, v] of Object.entries(saved)) {
    if (!(k in out) || v === undefined || v === null) continue;
    const b = out[k];
    if (b && typeof b === "object" && !Array.isArray(b) && typeof v === "object" && !Array.isArray(v)) out[k] = merge(b as object, v as Record<string, unknown>);
    else if (Array.isArray(b) === Array.isArray(v) && typeof b === typeof v) out[k] = v;
  }
  return out as T;
}

export function parseContent(rows: Map<string, string>): Content {
  const programmes: Record<string, Partial<Programme>> = {};
  for (const [k, v] of rows) {
    if (k.startsWith("content.programme.")) { const o = asObj(v); if (o) programmes[k.slice("content.programme.".length)] = o as Partial<Programme>; }
  }
  const home = merge(defaultHome, asObj(rows.get("content.home")));
  // Keep each home section once, in the saved order, and add any the saved copy lacks.
  const seen = new Set<SectionId>();
  home.sections = [...home.sections, ...defaultHome.sections]
    .filter((s) => s && s.id in SECTION_NAMES && !seen.has(s.id) && seen.add(s.id))
    .map((s) => ({ ...defaultHome.sections.find((d) => d.id === s.id)!, ...s, count: Math.max(1, Math.min(SECTION_MAX[s.id], Number(s.count) || 1)) }));
  home.cards = home.cards
    .filter((c) => c && typeof c === "object")
    .map((c) => ({ ...{ title: "", title_ml: "", sub: "", sub_ml: "", href: "/", icon: "book", programme: "" }, ...c }))
    .filter((c) => c.title || c.title_ml);
  const about = asObj(rows.get("content.about")) as AboutPage | null;
  return { contact: merge(defaultContact, asObj(rows.get("content.contact"))), home, about, programmes };
}

let cache: { at: number; value: Content } | null = null;
const TTL = 20_000;

/** All editable content, read once every 20 seconds per server. */
export async function loadContent(db: D1Database, fresh = false): Promise<Content> {
  if (!fresh && cache && Date.now() - cache.at < TTL) return cache.value;
  let rows = new Map<string, string>();
  try {
    const { results } = await db.prepare(`SELECT key, value FROM settings WHERE key LIKE 'content.%'`).all<{ key: string; value: string }>();
    rows = new Map(results.map((r) => [r.key, r.value]));
  } catch { /* the settings table not ready yet: use the defaults */ }
  const value = parseContent(rows);
  cache = { at: Date.now(), value };
  applyContact(value.contact);
  return value;
}

export const defaultContent = (): Content => parseContent(new Map());

/** Save one part, then read everything again so this server shows the change at once. */
export async function saveContent(db: D1Database, key: string, value: unknown, who: string): Promise<void> {
  await setSetting(db, `content.${key}`, JSON.stringify(value), who).run();
  await loadContent(db, true);
}

/** Go back to the shipped words for one part. */
export async function resetContent(db: D1Database, key: string): Promise<void> {
  await db.prepare(`DELETE FROM settings WHERE key = ?1`).bind(`content.${key}`).run();
  await loadContent(db, true);
}

/**
 * The contact details are read in many places through `site`, so the saved ones are copied onto it.
 * They are the same for every visitor, so every request on this server sees the latest saved copy.
 */
function applyContact(c: Contact) {
  const s = site as unknown as Record<string, unknown>;
  const office = c.phones.filter((p) => !p.whatsapp && !p.main);
  const mobiles = c.phones.filter((p) => p.whatsapp || p.main).sort((a, b) => Number(b.main) - Number(a.main));
  s.phones = office.map((p) => ({ label: p.label, display: p.display, tel: p.tel }));
  s.mobiles = (mobiles.length ? mobiles : c.phones.slice(0, 1)).map((p) => ({ label: p.label, display: p.display, tel: p.tel, whatsapp: p.whatsapp }));
  s.email = c.email;
  s.address = { lines: c.address, mapUrl: c.mapUrl };
  s.addressMl = c.address_ml;
  s.social = { ...site.social, youtube: c.youtube, facebook: c.facebook, instagram: c.instagram };
}

/** The address in the page's language. */
export const addressFor = (c: Contact, lang: Lang) => (lang === "ml" && c.address_ml.length ? c.address_ml : c.address);

/** Pick the Malayalam or English version of a field pair, falling back to the other when one is empty. */
export const pickText = (lang: Lang, enText: string | undefined, mlText: string | undefined) =>
  (lang === "ml" ? mlText || enText : enText || mlText) ?? "";

/* ---------- Programmes and About with the editor's changes ---------- */

type Entry<T> = { id: string; data: T };

export function mergeProgrammes<T extends Programme>(entries: Entry<T>[], content: Content, opts: { includeHidden?: boolean } = {}): Entry<T>[] {
  return entries
    .map((e) => ({ id: e.id, data: { ...e.data, ...(content.programmes[e.id] ?? {}) } as T }))
    .filter((e) => opts.includeHidden || !e.data.hidden)
    .sort((a, b) => a.data.order - b.data.order);
}

export function mergeAbout<T extends AboutPage>(data: T, content: Content): T {
  return content.about ? ({ ...data, ...content.about } as T) : data;
}

/** The content for this request (the defaults on pages built ahead of time). */
export const contentOf = (locals: App.Locals): Content => locals.content ?? defaultContent();

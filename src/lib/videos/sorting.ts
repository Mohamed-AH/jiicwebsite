// Sorts each video into a programme, up to two topics and a season, from its title, its stream time and its length.
// Pure functions only, so the tests can run them without a database.
import { prayerTimes, isRamadan, JEDDAH } from "../prayer.ts";

/** Bump this whenever the rules change, so every video is sorted again on the next check. */
export const SORT_VERSION = 2;

export const PROGRAMMES = [
  "friday_class", "madrasa", "al_fitrah", "campaign", "inauguration", "seasonal",
  "learn_quran", "family", "debates", "qa", "talks", "clips",
] as const;
export type Programme = (typeof PROGRAMMES)[number];

export const TOPICS = ["fiqh", "aqeedah", "quran", "hadith", "seerah", "character", "family", "hereafter", "current"] as const;
export type Topic = (typeof TOPICS)[number];

export const isProgramme = (v: unknown): v is Programme => (PROGRAMMES as readonly unknown[]).includes(v);
export const isTopic = (v: unknown): v is Topic => (TOPICS as readonly unknown[]).includes(v);

/** Programmes whose videos are talks, so a topic means something. */
const TALKISH: ReadonlySet<Programme> = new Set(["friday_class", "talks", "qa", "seasonal", "family", "learn_quran", "debates", "clips"]);

export type SortInput = {
  title: string;
  published_at: string | null;
  actual_start: string | null;
  duration_s: number | null;
  is_short: number;
  live_state: string | null;
};

/** How the programme was decided: by the title, the Friday rule, a shelf, being a clip, or nothing (needs an editor). */
export type SortHow = "title" | "friday" | "ramadan" | "shelf" | "clip" | "fallback";
/** `year` is the calendar year in Jeddah; `season` is the academic year (2024-25), for Madrasa videos only. */
export type SortResult = { programme: Programme; how: SortHow; topics: Topic[]; year: number | null; season: string | null };

// Titles mix English, Malayalam and several transliterations, so each rule lists the spellings seen on the channel.
const rx = (...parts: string[]) => new RegExp(parts.join("|"), "iu");

const TITLE_RULES: [Programme, RegExp][] = [
  ["friday_class", rx("friday\\s*(program|class|prog|public)")],
  ["al_fitrah", rx("al[\\s-]*t?fit?h?ra", "ഫിത്റ", "ഫിത്വ്റ", "ഫിത്ര")],
  ["madrasa", rx("arts\\s*day", "sports\\s*(day|meet|jiic)", "madras+a", "പ്രവേശനോത്സവ", "മദ്റസ", "മദ്രസ", "ആർട്സ്", "സ്പോർട്സ്")],
  ["campaign", rx("campaign", "കാമ്പയി", "കാംപയി", "conference", "സമ്മേളന", "നേരാണ്", "nerānu", "neraanu", "neranu")],
  ["learn_quran", rx("learn\\s*the\\s*qur", "lt\\s*q\\b", "ലേൺ ദ", "ahlul\\s*qur", "അഹ്ലുൽ ഖുർ")],
  ["inauguration", rx("inaugurat", "ഉദ്ഘാടന", "launch", "ലോഞ്ച്", "പ്രകാശന")],
  ["seasonal", rx("ramad", "റമദാ", "റമളാ", "rayyan", "റയ്യാ", "\\beid\\b", "ഈദ്", "പെരുന്നാ", "iftar", "ഇഫ്താ", "laylat", "lailat", "ലൈലത്ത", "ahlan")],
  ["family", rx("usrat", "ഉസ്റത്", "parenting", "പാരന്റി", "പാരൻ്റി")],
  ["debates", rx("debate", "dialogue", "സംവാദ", "ഡിബേറ്റ്")],
  ["qa", rx("q\\s*&\\s*a", "q\\s*and\\s*a", "\\bqa\\b", "question", "ചോദ്യോത്തര", "സംശയ", "interview", "അഭിമുഖ")],
];

// Hajj and the Hijri new year are seasonal only when they aren't a Friday class: those talks are often given on a Friday evening.
const SEASONAL_TOPICAL = rx("\\bhajj", "ഹജ്ജ", "muharram", "മുഹർറ", "മുഹറ", "hijr", "ഹിജ്റ", "ashura", "ആശൂറ");

const TOPIC_RULES: [Topic, RegExp][] = [
  ["fiqh", rx("fiqh", "ഫിഖ്ഹ", "നമസ്കാര", "നിസ്കാര", "\\bsala[ht]\\b", "fajr", "സുബ്ഹ", "ഫജ്ർ", "tahajj", "തഹജ്ജ", "qiyam", "ഖിയാമ", "sunnah prayer", "sujood", "sujud", "സുജൂദ",
    "\\bfast", "നോമ്പ", "സൗമ", "shawwal", "ശവ്വാ", "zakat", "സകാ", "i'?tikaf", "ഇഅ്തികാ", "\\bhajj", "ഹജ്ജ", "umra", "ഉംറ", "mayyit", "മയ്യിത്", "ജനാസ", "janaza", "wudu", "വുദു", "ablution")],
  ["aqeedah", rx("aqee?da", "അഖീദ", "അഖീദ", "tawh?eed", "tawhid", "തൗഹീദ", "shirk", "ശിർക്ക", "\\bsufi", "സൂഫി", "sihr", "magic", "സിഹ്ർ", "മാരണ", "birthday", "nabidin", "മൗലിദ", "നബിദിന", "bid'?a", "ബിദ്അ", "ഈമാൻ", "iman\\b", "eeman")],
  ["quran", rx("qur'?an", "ഖുർആ", "ഖുര്ആ", "tafs[ie]er", "തഫ്സീ", "ayat?ul\\s*kursi", "ആയത്തുൽ കുർസി", "surat?", "സൂറത്", "സൂറ", "\\bmulk\\b", "ibad[ue]\\s*rahman", "ഇബാദുറഹ്മാ")],
  ["hadith", rx("hadi?th", "ഹദീസ", "ഹദീഥ", "adhkar", "azkar", "ദിക്ർ", "ദിക്റ", "amal\\s*al", "അമലുൽ", "istighfar", "ഇസ്തിഗ്ഫാ", "dua\\b", "duaa", "പ്രാർത്ഥന", "ദുആ")],
  ["seerah", rx("seerah", "sira\\b", "സീറ", "history", "ചരിത്ര", "abu\\s*bakr", "അബൂബക്ക", "\\bka'?b\\b", "കഅ്ബ്", "\\bbadr\\b", "ബദ്ർ", "ബദ്റ", "zamzam", "സംസം", "prophet", "പ്രവാചക", "sahab", "സ്വഹാബ", "സഹാബ")],
  ["character", rx("character", "സ്വഭാവ", "ikhlas", "sincer", "ഇഖ്ലാസ", "tongue", "നാവ്", "akhlaq", "അഖ്ലാഖ", "\\bdress", "വസ്ത്ര", "heart", "ഹൃദയ", "ഖൽബ", "patience", "ക്ഷമ", "സബ്ർ", "manners", "മര്യാദ")],
  ["family", rx("marriage", "nikah", "വിവാഹ", "നികാഹ", "family", "കുടുംബ", "children", "\\bkids\\b", "മക്കൾ", "കുട്ടിക", "women", "സ്ത്രീ", "parent", "മാതാപിതാ", "usrat", "ഉസ്റത്")],
  ["hereafter", rx("death", "മരണ", "hereafter", "akhira", "ആഖിറ", "പരലോക", "qabr", "grave", "ഖബ", "ബർസഖ", "barzakh", "jannah", "paradise", "സ്വർഗ", "\\bhell\\b", "നരക", "repent", "tawba", "തൗബ", "പശ്ചാത്താപ", "qiyamah", "ഖിയാമത്")],
  ["current", rx("interest", "riba", "പലിശ", "debt", "കടം", "സാമ്പത്തിക", "disaster", "ദുരന്ത", "polaris", "communal", "വർഗീയ", "drug", "ലഹരി", "social media", "സോഷ്യൽ മീഡിയ")],
];

/**
 * Malayalam is typed several ways: old-style chillu letters (consonant, virama, zero-width joiner) and zero-width
 * non-joiners inside words (അഹ്‌ലുൽ). Fold them so one spelling in the rules matches them all.
 */
const OLD_CHILLU: Record<string, string> = { "ണ്\u200d": "ൺ", "ന്\u200d": "ൻ", "ര്\u200d": "ർ", "ല്\u200d": "ൽ", "ള്\u200d": "ൾ", "ക്\u200d": "ൿ" };
export function foldTitle(title: string): string {
  return (title ?? "")
    .normalize("NFC")
    .replace(/[ണനരലളക]്\u200d/g, (m) => OLD_CHILLU[m] ?? m)
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, "");
}

/** Minutes after midnight in Jeddah, and the Jeddah date, for an ISO time. */
export function jeddahClock(iso: string): { date: string; weekday: number; minutes: number } | null {
  const t = Date.parse(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z");
  if (Number.isNaN(t)) return null;
  const local = new Date(t + JEDDAH.utcOffsetMin * 60_000);
  return { date: local.toISOString().slice(0, 10), weekday: local.getUTCDay(), minutes: local.getUTCHours() * 60 + local.getUTCMinutes() };
}

/**
 * The Friday public class: a recording that started on a Friday in Jeddah after Maghrib, ran at least 40 minutes (or its length
 * isn't known yet), and isn't a Short. Ten minutes of leeway before Maghrib allows for a stream switched on early.
 */
export function isFridayClass(v: SortInput): boolean {
  if (v.is_short) return false;
  if (v.duration_s != null && v.duration_s > 0 && v.duration_s < 40 * 60) return false;
  const start = v.actual_start ?? v.published_at;
  if (!start) return false;
  const c = jeddahClock(start);
  if (!c || c.weekday !== 5) return false;
  return c.minutes >= prayerTimes(c.date).maghrib - 10;
}

function inRamadan(v: SortInput): boolean {
  const start = v.actual_start ?? v.published_at;
  const c = start ? jeddahClock(start) : null;
  return Boolean(c && isRamadan(c.date));
}

/** A short clip: a YouTube Short, or anything under three minutes that isn't still to come. */
export function isClip(v: SortInput): boolean {
  if (v.is_short) return true;
  return v.duration_s != null && v.duration_s > 0 && v.duration_s < 180 && v.live_state !== "upcoming" && v.live_state !== "live";
}

/** The academic year a Madrasa event belongs to: from the title (Arts Day 2024-25), or from the date with years starting in June. */
export function academicYear(title: string, date: string | null): string | null {
  const m = title.match(/(20\d\d)\s*[-–/]\s*(20)?(\d\d)\b/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[3]);
    if (b === (a + 1) % 100) return `${a}-${String(b).padStart(2, "0")}`;
  }
  if (!date) return null;
  const c = jeddahClock(date);
  if (!c) return null;
  const y = Number(c.date.slice(0, 4));
  const start = Number(c.date.slice(5, 7)) >= 6 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

export function topicsOf(raw: string): Topic[] {
  const title = foldTitle(raw);
  const hits: { topic: Topic; at: number }[] = [];
  for (const [topic, re] of TOPIC_RULES) {
    const m = re.exec(title);
    if (m) hits.push({ topic, at: m.index });
  }
  // The topic named first in the title usually leads, so keep the first two by position.
  return hits.sort((a, b) => a.at - b.at).slice(0, 2).map((h) => h.topic);
}

/**
 * Sorts one video. `shelfProgramme` is the programme an editor gave a shelf the video sits on; it wins over the rules
 * but not over the editor's choice for the video itself, which is kept apart and never touched here.
 */
export function sortVideo(v: SortInput, shelfProgramme?: Programme | null): SortResult {
  const title = foldTitle(v.title ?? "");
  let programme: Programme = "talks";
  let how: SortHow = "fallback";
  const byTitle = TITLE_RULES.find(([, re]) => re.test(title))?.[0];
  if (shelfProgramme) [programme, how] = [shelfProgramme, "shelf"];
  else if (byTitle) [programme, how] = [byTitle, "title"];
  else if (isFridayClass(v)) [programme, how] = ["friday_class", "friday"];
  else if (SEASONAL_TOPICAL.test(title)) [programme, how] = ["seasonal", "title"];
  else if (isClip(v)) [programme, how] = ["clips", "clip"];
  // The nightly talks of Ramadan belong with the season, by the date they were given in Jeddah.
  else if (inRamadan(v)) [programme, how] = ["seasonal", "ramadan"];
  const topics = TALKISH.has(programme) ? topicsOf(title) : [];
  const date = v.actual_start ?? v.published_at;
  const c = date ? jeddahClock(date) : null;
  const year = c ? Number(c.date.slice(0, 4)) : null;
  const season = programme === "madrasa" ? academicYear(title, date) : null;
  return { programme, how, topics, year, season };
}

/** Topics as stored: ",fiqh,aqeedah," so that LIKE '%,fiqh,%' finds them. Empty list is "". */
export const packTopics = (t: readonly string[]) => (t.length ? `,${t.join(",")},` : "");
export const unpackTopics = (s: string | null | undefined): Topic[] => (s ?? "").split(",").filter(isTopic);

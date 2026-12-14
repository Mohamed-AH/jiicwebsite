// The parts of the Series pages that need no database, so the tests can run them.

/** Groups on the Series page, in the order they show. */
export const GROUPS = ["ramadan", "daily", "family", "faith", "seerah", "talks", "other"] as const;
export type Group = (typeof GROUPS)[number];
export const isGroup = (x: unknown): x is Group => typeof x === "string" && (GROUPS as readonly string[]).includes(x);

/** How a series lists its parts: oldest first (part 1 is the first published), YouTube's playlist order, or newest first. */
export const PART_ORDERS = ["oldest", "playlist", "newest"] as const;
export type PartOrder = (typeof PART_ORDERS)[number];
export const isPartOrder = (x: unknown): x is PartOrder => typeof x === "string" && (PART_ORDERS as readonly string[]).includes(x);

export type PartInput = { id: string; position: number; published_at: string | null; actual_start?: string | null };

const when = (p: PartInput) => p.actual_start ?? p.published_at ?? "";

/** The parts in the series' order. Ties (and missing dates) fall back to the playlist position, so the order never jumps. */
export function orderParts<T extends PartInput>(parts: T[], how: PartOrder): T[] {
  const list = [...parts];
  if (how === "playlist") return list.sort((a, b) => a.position - b.position);
  const dir = how === "newest" ? -1 : 1;
  return list.sort((a, b) => {
    const wa = when(a), wb = when(b);
    if (wa && wb && wa !== wb) return wa < wb ? -dir : dir;
    if (wa && !wb) return -1;
    if (!wa && wb) return 1;
    return a.position - b.position;
  });
}

/**
 * A short, plain description from a YouTube playlist description: its first paragraph, without links, hashtags or
 * contact lines, cut at a sentence near 280 characters. Returns null when nothing readable is left.
 */
export function cleanDescription(text: string | null | undefined, max = 280): string | null {
  if (!text) return null;
  const para = text
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .map((p) =>
      p
        .split("\n")
        .filter((l) => !/(https?:\/\/|www\.|@\w|\+?\d[\d\s-]{7,}|whatsapp|subscribe)/i.test(l))
        .join(" ")
        .replace(/#[\p{L}\p{N}_]+/gu, "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .find((p) => p.length >= 12);
  if (!para) return null;
  if (para.length <= max) return para;
  const cut = para.slice(0, max);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return stop > max / 2 ? cut.slice(0, stop + 1) : `${cut.slice(0, cut.lastIndexOf(" ")).trim()}…`;
}

/** Hours and minutes in a run of parts, rounded to the minute. */
export function totalTime(parts: { duration_s: number | null }[]): { h: number; m: number } {
  const s = parts.reduce((n, p) => n + (p.duration_s ?? 0), 0);
  const mins = Math.round(s / 60);
  return { h: Math.floor(mins / 60), m: mins % 60 };
}

/**
 * Theme series gather talks from across the channel by words in their titles, so a reader can find every talk on parenting
 * (say) in one place. These are the suggested words for the themes the site starts with; an editor can change them on the Desk.
 * Words match anywhere in a title, in any case, and Malayalam spellings are folded first, so "മക്കൾ" also finds "മക്കള്‍".
 */
export const THEME_WORDS: Record<string, string[]> = {
  parenting: ["parenting", "പാരന്റി", "പാരൻ്റി", "മക്കൾ", "മക്കളെ", "മക്കളു", "കുട്ടികൾ", "കുട്ടികളെ", "കുട്ടികളു", "children", "kids",
    "കൗമാര", "adolescen", "teen", "തർബിയ", "tarbiy", "സന്താന", "രക്ഷിതാ", "പേരന്റ", "സന്തതി"],
  "marriage-and-family": ["വിവാഹ", "ദാമ്പത്യ", "ദമ്പതി", "marriage", "nikah", "നികാഹ", "കുടുംബ", "family", "husband", "wife", "ഭാര്യ", "ഭർത്താ", "ബന്ധങ്ങൾ"],
  women: ["സ്ത്രീ", "women", "woman", "വനിത", "ഹിജാബ", "hijab", "പർദ്ദ", "മഹിള"],
  "tawheed-and-belief": ["തൗഹീദ", "tawheed", "tawhid", "ശിർക്ക", "shirk", "ഈമാൻ", "ഈമാനി", "eeman", "iman ", "അഖീദ", "aqeed", "aqida", "ബിദ്അ", "bid'a",
    "വിശ്വാസ"],
  "death-and-hereafter": ["മരണ", "death", "ഖബ്ർ", "ഖബറ", "ഖബ്റ", "qabr", "grave", "ആഖിറ", "പരലോക", "hereafter", "akhira", "സ്വർഗ", "jannah", "paradise",
    "നരക", "hell", "ഖിയാമത്", "qiyamah", "ബർസഖ", "മയ്യിത്", "ജനാസ", "janaza"],
  "prayer-and-worship": ["നമസ്കാര", "നിസ്കാര", "salah", "salat", "prayer", "ആരാധന", "ibadah", "ഇബാദത്", "വുദു", "wudu", "ജുമുഅ", "jumu",
    "സുജൂദ", "തഹജ്ജു", "ദിക്ർ", "ദിക്റ", "dhikr", "ദുആ", "പ്രാർത്ഥന", "സകാത", "zakat", "ഹജ്ജ", "hajj", "ഉംറ", "umra"],
  "understanding-the-quran": ["ഖുർആ", "ഖുര്ആ", "quran", "qur'an", "തഫ്സീ", "tafs", "സൂറത്", "സൂറ:", "surah", "ആയത്"],
  "life-of-the-prophet": ["പ്രവാചക", "prophet", "നബി (സ", "നബി(സ", "നബിയുടെ", "റസൂൽ", "rasool", "സീറത്", "സീറാ", "seerah", "ﷺ"],
  companions: ["(റ)", "( റ )", "(റ.)", "സ്വഹാബ", "സഹാബ", "sahab", "companion", "അബൂബക്കർ സിദ്ദീ", "ഉമർ (", "ഖലീഫ", "caliph"],
  "heart-and-character": ["ഖൽബ", "heart", "ഹൃദയ", "ഇഖ്ലാസ", "ikhlas", "സ്വഭാവ", "character", "akhlaq", "അഖ്ലാഖ", "ക്ഷമ", "സബ്ർ", "patience",
    "തഖ്വ", "taqwa", "തവക്കുൽ", "ശുക്ർ", "നന്ദി", "അസൂയ", "അഹങ്കാര", "സകീന", "സക്കീന"],
};

/**
 * Words that a theme always leaves out, on top of what an editor types on the Desk: events that only mention a theme word
 * (a prize day for the Quran course), and longer words that happen to hold one ("ശാസ്ത്രീയ" holds "സ്ത്രീ", "സ്മരണ" holds "മരണ").
 */
export const THEME_SKIP_WORDS: Record<string, string[]> = {
  "*": ["സമ്മാന", "പ്രചരണോദ്ഘാടന", "graduation", "arts day"],
  women: ["ശാസ്ത്രീ"],
  "death-and-hereafter": ["ചരിത്ര സ്മരണ", "ദൈവസ്മരണ"],
  "understanding-the-quran": ["യൗമുൽ ഖുർആൻ", "learn the quran program", "ഒമ്പതാം ഘട്ടം സിലബസ്"],
};
/** Every word a theme leaves out: the editor's and the built-in ones. */
export const themeSkipWords = (slug: string, editor: string[]) => [...editor, ...THEME_SKIP_WORDS["*"], ...(THEME_SKIP_WORDS[slug] ?? [])];

/** Programmes that hold events rather than teaching, left out of every theme. */
export const THEME_SKIP_PROGRAMMES = ["madrasa", "al_fitrah", "campaign", "inauguration", "clips"];
/** Talks shorter than this are usually promos or clips of a longer talk. */
export const THEME_MIN_SECONDS = 10 * 60;
/** A theme with fewer talks than this stays off the Series page. */
export const THEME_MIN_PARTS = 3;

// Chillu letters become their plain consonant, so a word typed as "മക്കൾ" also finds "മക്കളുടെ" and "മക്കള്‍".
const CHILLU: Record<string, string> = { "ൺ": "ണ", "ൻ": "ന", "ർ": "ര", "ൽ": "ല", "ൾ": "ള", "ൿ": "ക" };
const foldWord = (s: string) =>
  s.normalize("NFC").replace(/([ണനരലളക])്\u200d/g, "$1").replace(/[ൺൻർൽൾൿ]/g, (c) => CHILLU[c] ?? c)
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, "").toLowerCase();

/** The words an editor typed, one per line (commas also split), cleaned; null when the box was empty. */
export function parseWords(text: string | null | undefined): string[] | null {
  const words = [...new Set((text ?? "").split(/[\n,]/).map((w) => w.trim()).filter((w) => w.length >= 2))].slice(0, 60);
  return words.length ? words : null;
}

/** A matcher for a theme: true when the title holds any of the words and none of the words to leave out. */
export function themeMatcher(words: string[], skip: string[] = []): (title: string) => boolean {
  const want = words.map(foldWord).filter(Boolean);
  const not = skip.map(foldWord).filter(Boolean);
  return (title) => {
    const t = foldWord(title ?? "");
    return want.some((w) => t.includes(w)) && !not.some((w) => t.includes(w));
  };
}

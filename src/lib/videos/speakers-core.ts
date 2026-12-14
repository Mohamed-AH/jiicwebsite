// Finding the speaker in a video title. Plain functions with no database, so the tests can run them.
//
// Titles name speakers many ways: old and new Malayalam letters, with and without spaces, in English, with "Dr." or
// initials in front. Each speaker keeps a list of spellings; a title belongs to every speaker whose spelling it holds.

export type SpeakerSpelling = { id: number; spellings: string[] };

const OLD_CHILLU = /([ണനരലളക])്‍/g;
const CHILLU: Record<string, string> = { "ൺ": "ണ", "ൻ": "ന", "ർ": "ര", "ൽ": "ല", "ൾ": "ള", "ൿ": "ക", "ൔ": "മ", "ൕ": "യ", "ൖ": "ഴ" };

/**
 * Folds a title or a spelling so that the usual ways of typing one name come out the same: chillu letters become
 * plain consonants, the virama and zero-width marks go, the old ൌ becomes ൗ, case goes, and spaces and dots go.
 * Other punctuation (: | - , and brackets) stays as a break, so "Moinkutty:Madani" in a tag list is not a name.
 */
export function foldName(text: string): string {
  return (text ?? "")
    .normalize("NFC")
    .replace(OLD_CHILLU, "$1")
    .replace(/[ൺൻർൽൾൿൔൕൖ]/g, (c) => CHILLU[c] ?? c)
    .replace(/ൌ/g, "ൗ")
    .replace(/[്​-‍⁠﻿]/g, "")
    .toLowerCase()
    .replace(/[\s.'’`"“”*]+/gu, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "|");
}

/** A spelling must fold to at least this many characters, so a bare "Madani" or "Salafi" never matches. */
export const MIN_SPELLING = 7;
/** Titles that many speakers share, too long for the rule above but never a name by themselves. */
const NOT_A_NAME = new Set(["swalahi", "moulavi", "maulavi", "sullami", "madeeni", "farooqi", "rahmani", "mishkathi", "jeddahislahi"]);

/** The spellings typed one to a line (or separated by commas), folded, short ones dropped. */
export function parseSpellings(text: string | null | undefined): string[] {
  const out = new Set<string>();
  for (const line of (text ?? "").split(/[\n,]/)) {
    const f = foldName(line);
    if (f.length >= MIN_SPELLING && !f.includes("|") && !NOT_A_NAME.has(f)) out.add(f);
  }
  return [...out].slice(0, 80);
}

/**
 * Every speaker the title names, in the order they appear in it. When two spellings start at the same place,
 * the longer one wins. Returns speaker ids.
 */
export function detectSpeakers(title: string, speakers: SpeakerSpelling[]): number[] {
  const t = foldName(title);
  const found: { id: number; at: number; len: number }[] = [];
  for (const s of speakers) {
    let best: { at: number; len: number } | null = null;
    for (const sp of s.spellings) {
      const at = t.indexOf(sp);
      if (at < 0) continue;
      if (!best || at < best.at || (at === best.at && sp.length > best.len)) best = { at, len: sp.length };
    }
    if (best) found.push({ id: s.id, ...best });
  }
  // Drop a speaker whose match sits inside a longer match of another speaker (a shorter name inside a fuller one).
  const kept = found.filter((a) => !found.some((b) => b !== a && b.len > a.len && b.at <= a.at && a.at + a.len <= b.at + b.len));
  return kept.sort((a, b) => a.at - b.at || b.len - a.len).map((x) => x.id);
}

export const packIds = (ids: readonly number[]) => (ids.length ? `,${ids.join(",")},` : "");
export const unpackIds = (s: string | null | undefined): number[] =>
  (s ?? "").split(",").map((x) => Number.parseInt(x, 10)).filter((n) => Number.isInteger(n) && n > 0);

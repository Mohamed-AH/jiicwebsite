// The parts of the Series pages that need no database, so the tests can run them.

/** Groups on the Series page, in the order they show. */
export const GROUPS = ["ramadan", "daily", "family", "talks", "other"] as const;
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

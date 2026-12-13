/**
 * Turns a WhatsApp forward, pasted exactly as it arrived, into a list of article links.
 * Promo links (join our group, follow our channel, like our page) are set aside, with the reason,
 * so the editor can see nothing was lost.
 */
export type FoundLink = { url: string; host: string; headline: string | null; short: boolean };
export type SkippedLink = { url: string; reason: string };

const SOCIAL: [RegExp, string][] = [
  [/(^|\.)chat\.whatsapp\.com$|(^|\.)whatsapp\.com$|(^|\.)wa\.me$/, "WhatsApp group or channel"],
  [/(^|\.)facebook\.com$|(^|\.)fb\.me$|(^|\.)fb\.watch$/, "Facebook page"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)t\.me$|(^|\.)telegram\.me$/, "Telegram"],
  [/(^|\.)twitter\.com$|(^|\.)x\.com$/, "X (Twitter)"],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, "YouTube video"],
  [/(^|\.)play\.google\.com$|(^|\.)apps\.apple\.com$/, "App store"],
];
const SHORTENERS = /^(bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy|cutt\.ly|is\.gd|ow\.ly|shorturl\.at|tiny\.cc|s\.id)$/;
const TRACKING = /^(utm_[a-z_]+|fbclid|gclid|dclid|mibextid|igsh|igshid|si|_gl|mc_cid|mc_eid|ref_src|ref_url)$/i;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export function decodeEntities(s: string): string {
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Removes WhatsApp *bold*, _italic_ and ~strike~ markers and decorative emoji; keeps the joiners Malayalam needs, such as old-style chillu letters (ന്‍). */
export function cleanLine(s: string): string {
  return s
    .replace(/\p{Extended_Pictographic}|️|⃣|[\u{1F3FB}-\u{1F3FF}]/gu, "")
    .replace(/(^|\s)[\u200c\u200d]+|(?<!\u0d4d)[\u200c\u200d]+(?=\s|$)/g, "$1") // a joiner after virama is an old-style chillu letter
    .replace(/(^|[\s(])[*_~]+(?=\S)|(?<=\S)[*_~]+(?=$|[\s).,:;!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** Strips tracking parameters, keeps everything else (some papers need theirs, such as news_id). */
export function tidyUrl(raw: string): URL | null {
  let u: URL;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
  u.hash = "";
  return u;
}

const URL_RE = /https?:\/\/[^\s<>"'`]+/gi;
const PROMO = /join|follow|subscribe|like (our|us)|channel|group|ഗ്രൂപ്പ്|ചാനൽ|ജോയിൻ|ഫോളോ/i;

export function parseForward(input: string): { articles: FoundLink[]; skipped: SkippedLink[] } {
  const text = decodeEntities(input.normalize("NFC")).replace(/\r\n?/g, "\n");
  const articles: FoundLink[] = [];
  const skipped: SkippedLink[] = [];
  const seen = new Set<string>();
  let lastLine: { text: string; bold: boolean } | null = null;

  for (const rawLine of text.split("\n")) {
    const urls = rawLine.match(URL_RE) ?? [];
    const withoutUrls = rawLine.replace(URL_RE, " ");
    const bold = /(^|\s)\*[^*\n]+\*(\s|$)/.test(withoutUrls.trim()) || /^\s*\*/.test(withoutUrls);
    const plain = cleanLine(withoutUrls);
    if (urls.length === 0) {
      if (plain && !(PROMO.test(plain) && plain.length < 80)) lastLine = { text: plain, bold };
      continue;
    }
    for (const found of urls) {
      const u = tidyUrl(found.replace(/[)\].,;:!?*_~'"]+$/, ""));
      if (!u) continue;
      const host = u.hostname.replace(/^www\./, "").toLowerCase();
      const key = u.href;
      if (seen.has(key)) continue;
      seen.add(key);
      const social = SOCIAL.find(([re]) => re.test(host));
      if (social) { skipped.push({ url: u.href, reason: social[1] }); continue; }
      const headline = plain && plain.length > 12 && !PROMO.test(plain) ? plain : lastLine?.text ?? null;
      articles.push({ url: u.href, host, headline, short: SHORTENERS.test(host) });
      lastLine = null;
    }
  }
  return { articles, skipped };
}

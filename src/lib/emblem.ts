/**
 * JIIC emblem, redrawn as SVG from the image on the current site (Dec 2026).
 * DRAFT for JIIC to approve before launch: shapes and colours follow the original
 * (globe, date palm, rising sun, open book and pen, "shajaratun tayyiba", ribbon with the centre's Arabic name).
 * "full" includes the ribbon; "mark" is the compact version for small sizes.
 * The ribbon words are placed one by one along the curve (no textPath), so the file renders
 * the same in browsers, feed readers and image tools. Used by Emblem.astro and scripts/make-icons.mjs.
 */
export type EmblemVariant = "full" | "mark";

// Ribbon text: words in reading order, with widths measured in Amiri Bold at 100px.
const RIBBON_WORDS: [string, number][] = [
  ["مركز", 133], ["شيخ", 135], ["الإسلام", 246], ["ابن", 86], ["تيمية", 119],
  ["لتحفيظ", 231], ["القرآن", 179], ["الكريم", 185], ["بجدة", 140],
];
const RIBBON_SIZE = 10.6;
const SPACE = 30; // at 100px

// Baseline of the ribbon text: a quadratic curve through the middle of the band
const P0 = [27, 169], P1 = [120, 219], P2 = [213, 169];
const at = (t: number) => {
  const u = 1 - t;
  return [u * u * P0[0] + 2 * u * t * P1[0] + t * t * P2[0], u * u * P0[1] + 2 * u * t * P1[1] + t * t * P2[1]];
};
const tangent = (t: number) => [2 * (1 - t) * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0]), 2 * (1 - t) * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1])];

function ribbonText(): string {
  // arc-length table
  const N = 400, len: number[] = [0];
  let prev = at(0);
  for (let i = 1; i <= N; i++) {
    const p = at(i / N);
    len.push(len[i - 1] + Math.hypot(p[0] - prev[0], p[1] - prev[1]));
    prev = p;
  }
  const total = len[N];
  const tAt = (s: number) => {
    let i = len.findIndex((l) => l >= s);
    if (i <= 0) return 0;
    return (i - 1 + (s - len[i - 1]) / (len[i] - len[i - 1])) / N;
  };
  const k = RIBBON_SIZE / 100;
  const widths = RIBBON_WORDS.map(([, w]) => w * k);
  const run = widths.reduce((a, b) => a + b, 0) + SPACE * k * (widths.length - 1);
  // Arabic reads right to left: the first word sits at the right-hand end
  let s = (total + run) / 2;
  return RIBBON_WORDS.map(([word], i) => {
    const mid = s - widths[i] / 2;
    s -= widths[i] + SPACE * k;
    const t = tAt(mid);
    const [x, y] = at(t);
    const [dx, dy] = tangent(t);
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" transform="rotate(${deg.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" text-anchor="middle">${word}</text>`;
  }).join("");
}
const RIBBON_TEXT = ribbonText();

// Palm fronds: [tip x, tip y, bulge] around the crown at (120, 60)
const FRONDS: [number, number, number][] = [
  [70, 84, 9], [74, 60, 8], [88, 36, 7], [107, 22, 6], [120, 16, 5], [133, 22, -6], [152, 36, -7], [166, 60, -8], [170, 84, -9],
  [84, 96, 6], [156, 96, -6],
];
const crown = (cx: number, cy: number) =>
  FRONDS.map(([x, y, b]) => {
    const mx = (cx + x) / 2, my = (cy + y) / 2;
    const nx = -(y - cy), ny = x - cx, l = Math.hypot(nx, ny);
    const ox = (nx / l) * b, oy = (ny / l) * b;
    return `M${cx} ${cy}Q${(mx + ox).toFixed(1)} ${(my + oy - 6).toFixed(1)} ${x} ${y}Q${(mx - ox * 0.3).toFixed(1)} ${(my - oy * 0.3 + 2).toFixed(1)} ${cx} ${cy}Z`;
  }).join("");

export function emblemInner(uid: string, variant: EmblemVariant): string {
  const core = `<defs>
<radialGradient id="globe-${uid}" cx="50%" cy="36%" r="72%"><stop offset="0" stop-color="#4fb04f"/><stop offset="0.68" stop-color="#17783a"/><stop offset="1" stop-color="#0b5a2c"/></radialGradient>
<radialGradient id="sun-${uid}" cx="50%" cy="100%" r="100%"><stop offset="0" stop-color="#fff3a6"/><stop offset="0.55" stop-color="#f2d24a"/><stop offset="1" stop-color="#e3b62c"/></radialGradient>
<clipPath id="ring-${uid}"><circle cx="120" cy="98" r="86"/></clipPath>
</defs>
<circle cx="120" cy="98" r="88" fill="#fffdf6" stroke="#127a3b" stroke-width="3.2"/>
<circle cx="120" cy="98" r="81" fill="none" stroke="#127a3b" stroke-width="1.1"/>
<circle cx="120" cy="98" r="64" fill="url(#globe-${uid})"/>
<path d="M94 112a26 26 0 0 1 52 0Z" fill="url(#sun-${uid})"/>
<path d="M117 62h6l2.2 100h-10.4Z" fill="#8ccf5f" stroke="#0d5a2c" stroke-width="0.8"/>
<g clip-path="url(#ring-${uid})">
<path d="${crown(120, 60)}" fill="#2f9a3c" stroke="#0b4f26" stroke-width="0.9" stroke-linejoin="round"/>
<g fill="#c27a26" stroke="#7a4512" stroke-width="0.5"><circle cx="112" cy="68" r="2.6"/><circle cx="108" cy="72" r="2.4"/><circle cx="113" cy="74" r="2.4"/><circle cx="128" cy="68" r="2.6"/><circle cx="132" cy="72" r="2.4"/><circle cx="127" cy="74" r="2.4"/></g>
</g>
<circle cx="120" cy="61" r="3.4" fill="#1f7a32"/>
<g stroke="#0d4f28" stroke-width="1.3" stroke-linejoin="round">
<path d="M120 108c-9-5-21-7-33-5v30c12-2 24 0 33 5Z" fill="#ffffff"/>
<path d="M120 108c9-5 21-7 33-5v30c-12-2-24 0-33 5Z" fill="#ffffff"/>
<path d="M92 112c8-1 15 0 23 3M92 118c8-1 15 0 23 3M92 124c8-1 15 0 23 3" fill="none" stroke-width="0.8" opacity="0.7"/>
<path d="M128 130 148 107" fill="none" stroke="#1d2a24" stroke-width="2.6" stroke-linecap="round"/>
<path d="M128 130l-1.5 4 3.6-2.2Z" fill="#1d2a24" stroke="none"/>
</g>
<text x="102" y="151" font-family="Amiri, serif" font-weight="700" font-size="8.2" fill="#fffdf6" text-anchor="middle">شجرة طيبة</text>`;
  const ribbon = `<path d="M8 148 L32 155 L23 169 L33 181 L4 175 Z" fill="#0f6b34"/>
<path d="M232 148 L208 155 L217 169 L207 181 L236 175 Z" fill="#0f6b34"/>
<path d="M26 154 Q120 204 214 154 L214 176 Q120 226 26 176 Z" fill="#16883f" stroke="#0b5a2c" stroke-width="1.2"/>
<g font-family="Amiri, serif" font-weight="700" font-size="${RIBBON_SIZE}" fill="#fffdf6">${RIBBON_TEXT}</g>`;
  return variant === "full" ? core + ribbon : core;
}

export const emblemViewBox = (variant: EmblemVariant) => (variant === "full" ? "0 0 240 216" : "30 6 180 184");

export function emblemSvg(opts: { variant?: EmblemVariant; uid?: string; title?: string; size?: number } = {}): string {
  const { variant = "full", uid = "e", title = "Jeddah Indian Islahi Center emblem", size } = opts;
  const dims = size ? ` width="${size}" height="${size}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${emblemViewBox(variant)}"${dims} role="img" aria-label="${title}"><title>${title}</title>${emblemInner(uid, variant)}</svg>`;
}

// Writes the emblem, favicons, app icons and default share image into public/.
// Run after changing src/lib/emblem.ts:  npm run icons
// Text in the share image uses the site's own fonts (from node_modules) through a temporary fontconfig.
import { mkdirSync, writeFileSync, copyFileSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { inflateSync } from "node:zlib";
import { rmSync } from "node:fs";

// WOFF 1.0 to plain OpenType, so fontconfig can read the site's own font files
function woffToSfnt(buf) {
  const n = buf.readUInt16BE(12);
  const tables = [];
  for (let i = 0; i < n; i++) {
    const o = 44 + i * 20;
    const [tag, off, comp, orig, sum] = [buf.subarray(o, o + 4), buf.readUInt32BE(o + 4), buf.readUInt32BE(o + 8), buf.readUInt32BE(o + 12), buf.readUInt32BE(o + 16)];
    const raw = buf.subarray(off, off + comp);
    tables.push({ tag, sum, data: comp < orig ? inflateSync(raw) : raw });
  }
  let pow = 1, log = 0;
  while (pow * 2 <= n) { pow *= 2; log++; }
  const head = Buffer.alloc(12 + 16 * n);
  buf.copy(head, 0, 4, 8); // flavor
  head.writeUInt16BE(n, 4); head.writeUInt16BE(pow * 16, 6); head.writeUInt16BE(log, 8); head.writeUInt16BE(n * 16 - pow * 16, 10);
  const parts = [head];
  let off = head.length;
  tables.forEach((t, i) => {
    const r = 12 + i * 16;
    t.tag.copy(head, r); head.writeUInt32BE(t.sum, r + 4); head.writeUInt32BE(off, r + 8); head.writeUInt32BE(t.data.length, r + 12);
    const pad = (4 - (t.data.length % 4)) % 4;
    parts.push(t.data, Buffer.alloc(pad));
    off += t.data.length + pad;
  });
  return Buffer.concat(parts);
}

const root = new URL("..", import.meta.url).pathname;
const pub = join(root, "public");

// Fonts for the share image: must be in place before sharp loads fontconfig
const fontDir = mkdtempSync(join(tmpdir(), "jiic-fonts-"));
const nm = join(root, "node_modules");
for (const f of [
  "@fontsource/young-serif/files/young-serif-latin-400-normal.woff",
  "@fontsource/manjari/files/manjari-malayalam-700-normal.woff",
  "@fontsource/manjari/files/manjari-latin-400-normal.woff",
  "@fontsource/amiri/files/amiri-arabic-700-normal.woff",
]) writeFileSync(join(fontDir, f.split("/").pop().replace(".woff", ".otf")), woffToSfnt(readFileSync(join(nm, f))));
writeFileSync(join(fontDir, "fonts.conf"), `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><dir>${fontDir}</dir><cachedir>${fontDir}/cache</cachedir></fontconfig>`);
process.env.FONTCONFIG_FILE = join(fontDir, "fonts.conf");

const { default: sharp } = await import("sharp");
const { emblemSvg, emblemInner, emblemViewBox } = await import(join(root, "src/lib/emblem.ts"));

const green = "#0B3D2E", paper = "#F6F0E4", brass = "#C9A24B", laterite = "#A63F22";

// 1. Vector files
writeFileSync(join(pub, "emblem.svg"), emblemSvg({ variant: "full" }));
writeFileSync(join(pub, "favicon.svg"), emblemSvg({ variant: "mark", title: "JIIC" }));

// 2. Square app icons: the mark on a paper tile (maskable keeps a wide safe zone)
const tile = (px, pad) => {
  const s = 180 / (1 - 2 * pad); // mark viewBox is 180 wide
  const o = (s - 180) / 2;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="${30 - o} ${6 - o} ${s} ${s}"><rect x="${30 - o}" y="${6 - o}" width="${s}" height="${s}" fill="${paper}"/>${emblemInner("i", "mark")}</svg>`);
};
const png = (svg, file, px) => sharp(svg, { density: 288 }).resize(px, px).png({ compressionLevel: 9, palette: true, quality: 90 }).toFile(join(pub, file));
await png(tile(180, 0.06), "apple-touch-icon.png", 180);
await png(tile(192, 0.04), "icon-192.png", 192);
await png(tile(512, 0.04), "icon-512.png", 512);
await png(tile(512, 0.16), "icon-maskable-512.png", 512);
await png(tile(32, 0), "favicon-32.png", 32);
execFileSync("convert", [join(pub, "favicon-32.png"), join(pub, "favicon.ico")]);
rmSync(join(pub, "favicon-32.png"));

// 3. Default share image, 1200 x 630
mkdirSync(join(pub, "og"), { recursive: true });
const pattern = readFileSync(join(pub, "patterns/roshan-tile.svg"), "utf8").replace(/^<svg[^>]*>|<\/svg>$/g, "").replace('stroke-opacity="0.16"', 'stroke-opacity="0.22"');
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <pattern id="p" width="88" height="88" patternUnits="userSpaceOnUse">${pattern}</pattern>
    <radialGradient id="lamp" cx="78%" cy="45%" r="60%"><stop offset="0" stop-color="${brass}" stop-opacity="0.32"/><stop offset="1" stop-color="${brass}" stop-opacity="0"/></radialGradient>
    <linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="${green}"/><stop offset="0.55" stop-color="${green}" stop-opacity="0.2"/><stop offset="1" stop-color="${green}" stop-opacity="0"/></linearGradient>
  </defs>
  <rect width="1200" height="630" fill="${green}"/>
  <rect width="1200" height="630" fill="url(#p)"/>
  <rect width="1200" height="630" fill="url(#fade)"/>
  <rect width="1200" height="630" fill="url(#lamp)"/>
  <svg x="760" y="95" width="380" height="342" viewBox="${emblemViewBox("full")}">${emblemInner("o", "full")}</svg>
  <text x="80" y="150" font-family="Manjari" font-size="26" fill="${brass}" letter-spacing="3">JEDDAH · SAUDI ARABIA</text>
  <text font-family="Young Serif" font-size="74" fill="${paper}"><tspan x="76" y="250">Jeddah Indian</tspan><tspan x="76" y="336">Islahi Center</tspan></text>
  <text x="80" y="412" font-family="Manjari" font-weight="700" font-size="38" fill="${brass}" lang="ml">ജിദ്ദ ഇന്ത്യൻ ഇസ്‌ലാഹി സെന്റർ</text>
  <text x="80" y="486" font-family="Manjari" font-size="28" fill="${paper}" fill-opacity="0.82">Quran, madrasa and family learning</text>
  <rect y="606" width="1200" height="24" fill="${laterite}"/>
  <rect y="600" width="1200" height="6" fill="${brass}"/>
</svg>`;
await sharp(Buffer.from(og)).png({ compressionLevel: 9, palette: true, quality: 92 }).toFile(join(pub, "og/default.png"));
rmSync(fontDir, { recursive: true, force: true });
console.log("icons and share image written to public/");

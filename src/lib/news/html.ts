import { parseHTML } from "linkedom";

/** Tags kept in article bodies. Everything else is unwrapped (div, span) or dropped with its content (script, ads). */
const KEEP = new Set(["P", "H2", "H3", "H4", "UL", "OL", "LI", "BLOCKQUOTE", "FIGURE", "FIGCAPTION", "IMG", "A", "STRONG", "EM", "BR"]);
const RENAME: Record<string, string> = { H1: "H2", H5: "H4", H6: "H4", B: "STRONG", I: "EM" };
const DROP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "IFRAME", "OBJECT", "EMBED", "FORM", "INPUT", "BUTTON", "SELECT", "TEXTAREA", "SVG", "CANVAS", "VIDEO", "AUDIO", "NAV", "ASIDE", "FOOTER", "HEADER", "TEMPLATE", "INS"]);

export type DropRule = (el: Element) => boolean;

function safeHref(v: string | null, base: string): string | null {
  if (!v) return null;
  try {
    const u = new URL(v, base);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch { return null; }
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Cleans article HTML to the allow-list, making links and image addresses absolute. */
export function sanitize(html: string, base: string, drop: DropRule[] = []): { html: string; images: string[] } {
  const { document } = parseHTML(`<!doctype html><html><body><div id="root">${html}</div></body></html>`);
  const root = document.getElementById("root")!;
  const images: string[] = [];

  const BLOCK = /^(P|H2|H3|H4|UL|OL|BLOCKQUOTE|FIGURE)$/;
  const out = (node: Node, inBlock: boolean): string => {
    if (node.nodeType === 3) return esc((node.textContent ?? "").replace(/\s+/g, " "));
    if (node.nodeType !== 1) return "";
    const el = node as Element;
    let tag = el.tagName.toUpperCase();
    if (DROP.has(tag) || drop.some((d) => d(el))) return "";
    tag = RENAME[tag] ?? tag;
    const isBlock = BLOCK.test(tag);
    const inner = () => [...el.childNodes].map((c) => out(c, inBlock || isBlock)).join("");
    if (!KEEP.has(tag)) {
      const body = inner();
      // block-level wrappers become paragraph breaks so text doesn't run together
      const wrapper = /^(DIV|SECTION|ARTICLE|MAIN|TABLE|TR|TD|TH|TBODY|DL|DD|DT|PRE|CENTER|LI)$/.test(tag);
      return wrapper ? (inBlock ? ` ${body} ` : `\n${body}\n`) : body;
    }
    const t = tag.toLowerCase();
    if (tag === "BR") return "<br>";
    if (tag === "IMG") {
      const src = safeHref(el.getAttribute("data-src") ?? el.getAttribute("data-lazy-src") ?? el.getAttribute("src"), base);
      if (!src) return "";
      images.push(src);
      const alt = el.getAttribute("alt") ?? "";
      const w = Number(el.getAttribute("width")), h = Number(el.getAttribute("height"));
      const dims = w > 0 && h > 0 ? ` width="${w}" height="${h}"` : "";
      const img = `<img src="${esc(src)}" alt="${esc(alt)}"${dims} loading="lazy">`;
      return inBlock ? img : `\n<figure>${img}</figure>\n`;
    }
    if (tag === "A") {
      const href = safeHref(el.getAttribute("href"), base);
      const body = inner();
      return href ? `<a href="${esc(href)}" rel="nofollow noopener">${body}</a>` : body;
    }
    if (isBlock && !inBlock) return `\n<${t}>${inner()}</${t}>\n`;
    return `<${t}>${inner()}</${t}>`;
  };

  const html2 = [...root.childNodes].map((n) => out(n, false)).join("")
    .split(/\n+/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => (/^<(p|h[234]|ul|ol|blockquote|figure)\b/.test(chunk) ? chunk : `<p>${chunk}</p>`))
    .join("\n")
    .replace(/<(p|h[234]|li|blockquote|figcaption|strong|em)>(\s|<br>|&nbsp;)*<\/\1>/g, "")
    .replace(/\n{2,}/g, "\n")
    .trim();
  return { html: html2, images: [...new Set(images)] };
}

/**
 * Article HTML as simple text an editor can change on a phone:
 * blank line between paragraphs, "## " for a heading, "- " for a list item,
 * "> " for a quote, ![description](address) for a picture, [words](address) for a link.
 */
export function toEditable(html: string | null): string {
  if (!html) return "";
  const { document } = parseHTML(`<!doctype html><html><body><div id="r">${html}</div></body></html>`);
  const inline = (n: Node): string => {
    if (n.nodeType === 3) return (n.textContent ?? "").replace(/\s+/g, " ");
    if (n.nodeType !== 1) return "";
    const el = n as Element;
    const kids = [...el.childNodes].map(inline).join("");
    switch (el.tagName) {
      case "A": return `[${kids.trim()}](${el.getAttribute("href") ?? ""})`;
      case "STRONG": return `**${kids}**`;
      case "EM": return `_${kids}_`;
      case "BR": return "\n";
      case "IMG": return `![${el.getAttribute("alt") ?? ""}](${el.getAttribute("src") ?? ""})`;
      default: return kids;
    }
  };
  const blocks: string[] = [];
  for (const n of [...document.getElementById("r")!.childNodes]) {
    if (n.nodeType === 3) { const t = (n.textContent ?? "").trim(); if (t) blocks.push(t); continue; }
    if (n.nodeType !== 1) continue;
    const el = n as Element;
    const tag = el.tagName;
    if (/^H[234]$/.test(tag)) blocks.push(`${"#".repeat(Number(tag[1]))} ${inline(el).trim()}`);
    else if (tag === "UL" || tag === "OL") blocks.push([...el.children].map((li, i) => `${tag === "OL" ? `${i + 1}.` : "-"} ${inline(li).trim()}`).join("\n"));
    else if (tag === "BLOCKQUOTE") blocks.push(inline(el).trim().split("\n").map((l) => `> ${l.trim()}`).join("\n"));
    else if (tag === "FIGURE") {
      const img = el.querySelector("img");
      const cap = el.querySelector("figcaption");
      blocks.push(`${img ? inline(img) : ""}${cap ? `\n${inline(cap).trim()}` : ""}`.trim());
    } else blocks.push(inline(el).trim());
  }
  return blocks.filter(Boolean).join("\n\n");
}

/** The reverse of toEditable. Builds the HTML itself, so editors can't add anything unsafe. */
export function fromEditable(text: string | null): string {
  if (!text) return "";
  const inline = (s: string): string => {
    let out = esc(s);
    out = out.replace(/!\[([^\]]*)\]\(((?:https?:\/\/|\/media\/)[^\s)]+)\)/g, (_m, alt, src) => `<img src="${src}" alt="${alt}" loading="lazy">`);
    out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, t, href) => `<a href="${href}" rel="nofollow noopener">${t}</a>`);
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/(^|[\s(])_([^_]+)_(?=$|[\s).,:;!?])/g, "$1<em>$2</em>");
    return out.replace(/\n/g, "<br>");
  };
  return text
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => {
      const h = b.match(/^(#{2,4})\s+(.+)$/);
      if (h) return `<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`;
      const lines = b.split("\n");
      if (lines.every((l) => /^[-*]\s+/.test(l))) return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^[-*]\s+/, ""))}</li>`).join("")}</ul>`;
      if (lines.every((l) => /^\d+[.)]\s+/.test(l))) return `<ol>${lines.map((l) => `<li>${inline(l.replace(/^\d+[.)]\s+/, ""))}</li>`).join("")}</ol>`;
      if (lines.every((l) => /^>\s?/.test(l))) return `<blockquote><p>${inline(lines.map((l) => l.replace(/^>\s?/, "")).join("\n"))}</p></blockquote>`;
      if (/^!\[[^\]]*\]\([^)]+\)$/.test(lines[0])) {
        const img = inline(lines[0]);
        return lines.length > 1 ? `<figure>${img}<figcaption>${inline(lines.slice(1).join(" "))}</figcaption></figure>` : `<figure>${img}</figure>`;
      }
      return `<p>${inline(b)}</p>`;
    })
    .join("\n");
}

/** Plain text of some HTML, for excerpts. */
export function plainText(html: string, max = 240): string {
  const t = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20)).trim() + "…";
}

/** Helpers for the Desk pages that edit the site's words (home page, contact, About and programme pages). */
import { text, type FormErrors } from "./form";

/** A text field, or "" when it is empty. */
export const str = (form: FormData, name: string, max = 500) => text(form, name, max) ?? "";

/** One item per line, blank lines dropped. */
export const lines = (form: FormData, name: string, max = 8000) =>
  str(form, name, max).split("\n").map((l) => l.trim()).filter(Boolean);

/** Paragraphs separated by an empty line. */
export const paras = (form: FormData, name: string, max = 20000) =>
  str(form, name, max).split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);

/** Join paragraphs back for a text box, with an empty line between them. */
export const joinParas = (ps: string[] | undefined) => (ps ?? []).join("\n\n");

/**
 * The rows of a repeating group, in the order the editor gave them. Each row on the form has a hidden
 * `${prefix}${i}__row` field, an optional `${prefix}${i}_order` number and an optional `${prefix}${i}_remove` box.
 */
export function rowIndexes(form: FormData, prefix: string, max = 60): number[] {
  const out: { i: number; order: number }[] = [];
  for (let i = 0; i < max; i++) {
    if (!form.has(`${prefix}${i}__row`) || form.get(`${prefix}${i}_remove`)) continue;
    const order = Number.parseFloat(String(form.get(`${prefix}${i}_order`) ?? ""));
    out.push({ i, order: Number.isFinite(order) ? order : i + 1 });
  }
  return out.sort((a, b) => a.order - b.order || a.i - b.i).map((r) => r.i);
}

/** A link on the site: a page address starting with / or a full https:// address. */
export function href(form: FormData, name: string, errors: FormErrors, label: string, required = false): string {
  const v = str(form, name, 1000);
  if (!v) {
    if (required) errors.add(name, `${label} needs a link.`);
    return "";
  }
  if (/^\/(?!\/)[^\s]*$/.test(v)) return v;
  try {
    const u = new URL(v);
    if (u.protocol === "https:" || u.protocol === "http:") return u.href;
  } catch {}
  errors.add(name, `${label} needs a page address starting with / (such as /classes/) or a full address starting with https://`);
  return v;
}

/** A full https:// address, or "" when empty. */
export function webAddress(form: FormData, name: string, errors: FormErrors, label: string, required = false): string {
  const v = str(form, name, 1000);
  if (!v) {
    if (required) errors.add(name, `Please give ${label}.`);
    return "";
  }
  try {
    const u = new URL(v);
    if (u.protocol === "https:") return u.href;
  } catch {}
  errors.add(name, `${label} needs to be a full web address starting with https://`);
  return v;
}

/** A phone number for tel: links, made from what the editor typed. Saudi numbers starting 0 get +966. */
export function telFrom(typed: string): string | null {
  let d = typed.replace(/[\s().-]/g, "");
  if (d.startsWith("00")) d = "+" + d.slice(2);
  else if (d.startsWith("0")) d = "+966" + d.slice(1);
  else if (/^966\d/.test(d)) d = "+" + d;
  return /^\+\d{8,15}$/.test(d) ? d : null;
}

export const isEmail = (v: string) => /^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(v);

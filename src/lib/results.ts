/** Shared by the public lookup and the Desk's marks upload. */

/** The second check, stored and compared the same way: YYYY-MM-DD for a date of birth, last 9 digits for a mobile. */
export function normaliseCheck(kind: string | null, raw: string): string {
  const v = raw.trim();
  if (kind === "mobile") return v.replace(/\D/g, "").slice(-9);
  if (kind === "dob") {
    const m = v.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/) ?? v.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
    if (!m) return "";
    const [y, mo, d] = m[1].length === 4 ? [m[1], m[2], m[3]] : [m[3], m[2], m[1]];
    const iso = `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
    const t = new Date(`${iso}T12:00:00Z`);
    return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === iso ? iso : "";
  }
  return v;
}

/** Roll numbers compare without spaces and case, so "jl 12" finds "JL12". */
export function normaliseRoll(raw: string): string {
  return raw.normalize("NFC").replace(/\s+/g, "").toUpperCase().slice(0, 30);
}

/** Reads CSV as Excel and Google Sheets save it: commas, semicolons or tabs, quoted cells, a byte-order mark. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const firstLine = text.slice(0, text.indexOf("\n") >>> 0);
  const delim = [",", ";", "\t"].map((d) => [d, firstLine.split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === delim) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ""));
}

export type ColumnMap = { roll: number; name: number; check: number | null; class_name: number | null; total: number | null; grade: number | null; rank: number | null; subjects: number[] };

/** A first guess at which column is which, from the header words. */
export function guessColumns(header: string[]): ColumnMap {
  const find = (re: RegExp) => { const i = header.findIndex((h) => re.test(h)); return i >= 0 ? i : null; };
  const roll = find(/roll|reg(istration)?\b|reg\.? ?no|admission|\bid\b/i) ?? 0;
  const name = find(/name/i) ?? (roll === 0 ? 1 : 0);
  const check = find(/birth|dob|mobile|phone|contact/i);
  const class_name = find(/^class|standard|division|batch|course/i);
  const total = find(/total|aggregate/i);
  const grade = find(/grade|result|status/i);
  const rank = find(/rank|position/i);
  const used = new Set([roll, name, check, class_name, total, grade, rank].filter((x): x is number => x !== null));
  const subjects = header.map((_, i) => i).filter((i) => !used.has(i) && !/^(s\.? ?no|sl\.? ?no|#|percentage|%|remarks?)$/i.test(header[i]));
  return { roll, name, check, class_name, total, grade, rank, subjects };
}

export type ResultRow = { roll: string; name: string; check_value: string | null; class_name: string | null; marks: string | null; total: string | null; grade: string | null; rank: string | null };

/** Turns the sheet into result rows, with plain-language problems by spreadsheet row number. */
export function buildResults(rows: string[][], map: ColumnMap, second: string | null): { results: ResultRow[]; problems: string[] } {
  const [header, ...body] = rows;
  const results: ResultRow[] = [];
  const problems: string[] = [];
  const seen = new Map<string, number>();
  const cell = (r: string[], i: number | null) => (i === null ? null : (r[i] ?? "").trim() || null);
  body.forEach((r, n) => {
    const line = n + 2; // row 1 is the header
    const roll = normaliseRoll(cell(r, map.roll) ?? "");
    const name = (cell(r, map.name) ?? "").normalize("NFC").slice(0, 120);
    if (!roll && !name) return;
    if (!roll) { problems.push(`Row ${line}: no roll number.`); return; }
    if (!name) problems.push(`Row ${line}: no name for roll ${roll}.`);
    if (seen.has(roll)) { problems.push(`Row ${line}: roll ${roll} is already on row ${seen.get(roll)}.`); return; }
    seen.set(roll, line);
    let check: string | null = null;
    if (second) {
      const raw = cell(r, map.check) ?? "";
      check = normaliseCheck(second, raw) || null;
      if (!check) problems.push(`Row ${line}: ${second === "dob" ? `"${raw}" isn't a date of birth (use DD/MM/YYYY)` : `"${raw}" isn't a mobile number`} for roll ${roll}.`);
    }
    const marks: Record<string, string> = {};
    for (const i of map.subjects) { const v = cell(r, i); if (v !== null) marks[header[i]] = v; }
    results.push({
      roll, name, check_value: check, class_name: cell(r, map.class_name), marks: Object.keys(marks).length ? JSON.stringify(marks) : null,
      total: cell(r, map.total), grade: cell(r, map.grade), rank: cell(r, map.rank),
    });
  });
  return { results, problems };
}

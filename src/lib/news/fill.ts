import { extractArticle } from "./extract";
import { copyArticlePictures, papers, paperFor, rulesOf } from "./importer";

/**
 * Press stories added from links, waiting for their paper's photo and text.
 * A migration marks them with updated_by = 'press-fill'; each try that fails adds a
 * number ('press-fill:1' and up), and after five the story keeps its summary.
 */
const PENDING = `kind = 'press' AND permission = 'granted' AND body_html IS NULL AND source_url IS NOT NULL
  AND (updated_by = 'press-fill' OR updated_by IN ('press-fill:1', 'press-fill:2', 'press-fill:3', 'press-fill:4'))`;
/** Stories read per run, so a run stays within the Worker's limit on outgoing requests. */
const PER_RUN = 3;

type Row = { id: number; title: string; publisher: string | null; source_url: string; also_covered_by: string | null; updated_by: string };
type Covered = { publisher: string; url: string };

let running = false;

/** Reads the paper's report for up to three waiting stories. Safe to call on every request. */
export async function fillPressStories(db: D1Database): Promise<void> {
  if (running) return;
  running = true;
  try {
    const { results } = await db.prepare(`SELECT id, title, publisher, source_url, also_covered_by, updated_by FROM news WHERE ${PENDING} ORDER BY id LIMIT ?1`).bind(PER_RUN).all<Row>();
    if (!results.length) return;
    const list = await papers(db);
    for (const row of results) await fillOne(db, row, list).catch((e) => console.warn("Press fill:", row.id, String(e)));
  } finally {
    running = false;
  }
}

/** Reads one waiting story's report while its page is being shown. Returns why it couldn't, if it couldn't. */
export async function fillStory(db: D1Database, id: number): Promise<string | null> {
  const row = await db.prepare(`SELECT id, title, publisher, source_url, also_covered_by, updated_by FROM news WHERE id = ?1 AND ${PENDING}`).bind(id).first<Row>();
  if (!row) return null;
  try { return await fillOne(db, row, await papers(db)); } catch (e) { return String(e); }
}

async function fillOne(db: D1Database, row: Row, list: Awaited<ReturnType<typeof papers>>): Promise<string | null> {
  // Claim the row first, so two isolates don't read the same story at once.
  const tries = Number(row.updated_by.split(":")[1] ?? 0) + 1;
  const claim = await db.prepare(`UPDATE news SET updated_by = ?1 WHERE id = ?2 AND updated_by = ?3`).bind(`press-fill:${tries}`, row.id, row.updated_by).run();
  if (!claim.meta.changes) return "taken by another request";
  const why: string[] = [];

  let others: Covered[] = [];
  try { others = row.also_covered_by ? (JSON.parse(row.also_covered_by) as Covered[]) : []; } catch {}
  // The first report comes first; if its page can't be read, the same report in another paper will do.
  const candidates: Covered[] = [{ publisher: row.publisher ?? "", url: row.source_url }, ...others];
  for (const c of candidates) {
    let host: string;
    try { host = new URL(c.url).hostname; } catch { continue; }
    const paper = paperFor(list, host);
    if (!paper?.tie_up) { why.push(`${host}: no tie-up`); continue; } // full text only from papers with a tie-up
    const got = await extractArticle(c.url, rulesOf(paper));
    if ("error" in got) { why.push(`${host}: ${got.error}`); continue; }
    if (!got.bodyHtml || got.method === "details-only") { why.push(`${host}: no text found`); continue; }
    const pics = await copyArticlePictures(got, got.title ?? row.title);
    if (!pics.body) { why.push(`${host}: no text left`); continue; }
    // Credit the paper whose report is shown; the first report moves to "also covered".
    const covered = c.url === row.source_url ? others : [{ publisher: row.publisher ?? "", url: row.source_url }, ...others.filter((o) => o.url !== c.url)];
    await db
      .prepare(
        `UPDATE news SET body_html = ?1, body_lang = ?2, lead_image_key = coalesce(lead_image_key, ?3), lead_image_alt = coalesce(lead_image_alt, ?4),
           author = coalesce(author, ?5), publisher = ?6, source_url = ?7, also_covered_by = ?8, updated_by = 'press-fill:done', updated_at = datetime('now')
         WHERE id = ?9`,
      )
      .bind(
        pics.body, got.bodyLang, pics.leadKey, pics.leadKey ? (got.leadAlt ?? row.title) : null, null, // the paper itself is the credit; its own byline repeats the name
        paper.name, c.url, covered.length ? JSON.stringify(covered) : null, row.id,
      )
      .run();
    return null;
  }
  return why.join("; ") || "no link to read";
}

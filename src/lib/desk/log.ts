import type { AstroGlobal, APIContext } from "astro";
import type { Editor } from "./auth";

/** Records who changed what. */
export async function audit(db: D1Database, editor: Editor, action: string, entity: string, id: string | number | null, detail?: string) {
  await db
    .prepare(`INSERT INTO audit_log (who, action, entity, entity_id, detail) VALUES (?1, ?2, ?3, ?4, ?5)`)
    .bind(editor.email, action, entity, id === null ? null : String(id), detail ? detail.slice(0, 500) : null)
    .run();
}

/** Clears the edge cache for pages that show this content, so a change shows at once. */
export async function purge(ctx: AstroGlobal | APIContext, tags: string[]) {
  try {
    if (ctx.cache?.enabled) await ctx.cache.invalidate({ tags });
  } catch (err) {
    console.warn("Cache purge failed; pages refresh within a minute anyway", err);
  }
}

/**
 * The Worker: Astro serves every request. The YouTube sync runs when an editor presses
 * Check YouTube now on the Desk; scheduled() is kept so a cron trigger can be added later.
 */
import { env } from "cloudflare:workers";
import { handle } from "@astrojs/cloudflare/handler";
import { getDB } from "./lib/db";
import { site } from "./lib/site";
import { runSync } from "./lib/youtube/sync";

export default {
  fetch: handle,
  async scheduled(_controller: ScheduledController, _env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(
      (async () => {
        const db = await getDB();
        const report = await runSync(db, env as any, site.social.youtubeChannelId);
        if (report.error) console.warn("YouTube sync:", report.error);
        else console.log(`YouTube sync: ${report.checked} checked, ${report.added} new, ${report.calls} requests, stage ${report.stage}`);
      })(),
    );
  },
} satisfies ExportedHandler<Env>;

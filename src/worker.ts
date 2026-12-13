/**
 * The Worker: Astro serves every request, and the cron trigger keeps the YouTube mirror fresh.
 */
import { env } from "cloudflare:workers";
import { handle } from "@astrojs/cloudflare/handler";
import { getDB } from "./lib/db";
import { site } from "./lib/site";
import { runSync } from "./lib/youtube/sync";
import { shouldSync } from "./lib/youtube/schedule";

export default {
  fetch: handle,
  async scheduled(controller: ScheduledController, _env: Env, ctx: ExecutionContext) {
    if (!shouldSync(new Date(controller.scheduledTime))) return;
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

import { bindings, defineConfig, triggers } from "cf/config";

// Cloudflare's preview builds (branches other than main) can't carry cron triggers,
// so the YouTube schedule is added only for main and for builds on your own computer.
// Cloudflare numbers weekdays from 1 = Sunday, so the days are written as names.
const branch = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.WORKERS_CI_BRANCH;
const withSchedule = !branch || branch === "main";

/**
 * Cloudflare Worker for islahicenter.org.
 * The D1 database is named by its ID because Cloudflare's preview builds only
 * connect databases given that way. The name "jiic-db" is left out so the live
 * deploy matches what Cloudflare already holds. The R2 bucket is found by its name.
 */
export default defineConfig(() => ({
  worker: {
    name: "jiic-website",
    compatibilityDate: "2026-11-01",
    compatibilityFlags: ["nodejs_compat"],
    // Astro's handler for requests, plus the scheduled YouTube sync.
    entrypoint: "./src/worker.ts",
    // Every 30 minutes, and every 5 minutes on Fridays (UTC) for the live Jumuah khutbah.
    triggers: withSchedule
      ? [triggers.scheduled({ schedule: "*/30 * * * SUN-THU,SAT" }), triggers.scheduled({ schedule: "*/5 * * * FRI" })]
      : [],
    env: {
      DB: bindings.d1({ id: "bce92553-8fd6-4a4c-bfc5-07f3e6e543e8" }),
      MEDIA: bindings.r2({ name: "jiic-media" }),
      // "1" shows sample classes, notices and news with a banner on every page.
      // Set to "0" before launch, once editors have added the real content.
      DEMO_CONTENT: bindings.text("1"),
    },
  },
}));

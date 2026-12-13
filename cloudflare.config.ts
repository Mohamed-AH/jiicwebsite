import { bindings, defineConfig } from "cf/config";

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
    // No cron triggers: the free plan allows 5 for the whole account, and the channel
    // changes about once a week, so editors press Sync now on the Desk instead.
    triggers: [],
    env: {
      DB: bindings.d1({ id: "bce92553-8fd6-4a4c-bfc5-07f3e6e543e8" }),
      MEDIA: bindings.r2({ name: "jiic-media" }),
      // "1" seeds sample notices, news and an exam, with a banner on every page.
      // Off since 13 Dec 2026: the site shows only what editors add on the Desk.
      DEMO_CONTENT: bindings.text("0"),
    },
  },
}));

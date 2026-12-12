import { bindings, defineConfig, triggers } from "cf/config";

/**
 * Cloudflare Worker for islahicenter.org.
 * D1 and R2 are created automatically on the first deploy when no id is given.
 */
export default defineConfig(() => ({
  worker: {
    name: "jiic-website",
    compatibilityDate: "2026-11-01",
    compatibilityFlags: ["nodejs_compat"],
    // Astro's handler for requests, plus the scheduled YouTube sync.
    entrypoint: "./src/worker.ts",
    triggers: [
      // Every 30 minutes, and every 5 minutes on Fridays (UTC) for the live Jumuah khutbah.
      triggers.scheduled({ schedule: "*/30 * * * 0-4,6" }),
      triggers.scheduled({ schedule: "*/5 * * * 5" }),
    ],
    env: {
      DB: bindings.d1({ name: "jiic-db" }),
      MEDIA: bindings.r2({ name: "jiic-media" }),
      // "1" shows sample classes, notices and news with a banner on every page.
      // Set to "0" before launch, once editors have added the real content.
      DEMO_CONTENT: bindings.text("1"),
    },
  },
}));

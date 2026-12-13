// @ts-check
import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import { cacheCloudflare } from "@astrojs/cloudflare/cache";

// Live content (classes, notices, news, videos) is rendered on demand and cached
// at Cloudflare's edge for 60 seconds; the Desk purges these tags when editors publish.
/** @param {string[]} tags */
const live = (tags) => ({ maxAge: 60, swr: 300, tags });

export default defineConfig({
  site: "https://islahicenter.org",
  output: "static",
  adapter: cloudflare({ imageService: "passthrough" }),
  session: false,
  trailingSlash: "ignore",
  prefetch: { prefetchAll: false, defaultStrategy: "hover" },
  cache: { provider: cacheCloudflare() },
  routeRules: {
    "/": live(["home", "notices", "classes", "news", "videos"]),
    "/classes": live(["classes", "notices"]),
    "/news": live(["news"]),
    "/news/[...path]": live(["news"]),
    "/activities/[...path]": live(["news", "notices"]),
    "/videos/[...path]": live(["videos"]),
    "/en": live(["home", "notices", "classes", "news", "videos"]),
    "/en/classes": live(["classes", "notices"]),
    "/en/news": live(["news"]),
    "/en/news/[...path]": live(["news"]),
    "/en/activities/[...path]": live(["news", "notices"]),
    "/en/videos/[...path]": live(["videos"]),
  },
  build: { inlineStylesheets: "auto" },
  vite: { build: { assetsInlineLimit: 2048 } },
});

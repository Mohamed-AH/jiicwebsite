# Jeddah Indian Islahi Center website revamp

Source for the new islahicenter.org: an Astro site that runs on Cloudflare Workers,
with a D1 database for notices, classes, news and results, and an R2 bucket for posters
and photos.

This repository is public. Never commit exam results, admission forms, newspaper
articles copied from other sites, passwords or API keys. Those live in the database,
the bucket or Cloudflare's secret settings.

## What is here

| Path | What it holds |
| --- | --- |
| `src/pages/` | Pages: home, classes, learn, about, contact, admissions, results, news, activities, videos. |
| `src/content/` | Programme pages and the About page, in Malayalam and English. Editors will change these in Sveltia CMS. |
| `src/middleware.ts`, `src/lib/legacy.ts` | Old WordPress addresses: permanent redirects to the new pages, and "gone" for old result pages. |
| `src/layouts/Base.astro` | The page frame: head tags, header, footer, phone menu. |
| `src/components/` | Header, footer, phone dock and menu, hero, notice cards, timetable, video and news cards. |
| `src/styles/` | Design tokens (colours, type, spacing), fonts and base styles. |
| `src/scripts/hero-gl.ts` | The optional Three.js lattice in the home hero. It loads only on capable devices. |
| `src/lib/` | Data access (`db.ts`, `data.ts`), dates and Hijri dates, site facts, the emblem drawing. |
| `migrations/` | Database changes, applied in order by the site itself on first use (`0002` adds the old site's ten posts, `0003` the wings and partners). |
| `public/` | Icons, share image, patterns and sample posters. |
| `scripts/make-icons.mjs` | Rebuilds the emblem, icons and share image after the emblem changes (`npm run icons`). |
| `cloudflare.config.ts` | The Worker's name and its bindings: database, bucket and settings. |

## Design

Colour scheme "Lantern and Laterite": deep green, laterite red, brass and paper,
with a night ("Isha") theme that follows the phone's dark mode or the moon button.
Headings use Young Serif, body text Atkinson Hyperlegible Next, Malayalam uses
Manjari and Anek Malayalam, Arabic uses Amiri and Reem Kufi. All fonts are
self-hosted and split by script, so a page only downloads what it shows.

The emblem in `src/lib/emblem.ts` is a redraw of the one on the current site,
made for JIIC to approve before launch.

## Sample content

While `DEMO_CONTENT` is `"1"` (see `cloudflare.config.ts`), an empty database is
filled with sample classes, notices and news, and every page shows a striped
"Preview with sample content" bar. Set it to `"0"` before launch.

## Run it on your computer

Needs Node.js 22 or newer.

```sh
npm install
npm run dev
```

Open http://localhost:4321. The database and bucket run locally (kept in
`.cloudflare/state`), so nothing needs a Cloudflare account.

`npm run build` makes a production build and `npm run preview` serves it.

## Put it on Cloudflare

1. In the Cloudflare dashboard, open **Workers & Pages**, choose **Create**, then
   **Import a repository**, and pick this repository.
2. Use these settings:
   - Project name: `jiic-website` (it has to match the name in `cloudflare.config.ts`)
   - Production branch: `main` (while testing you can use `new-site`)
   - Build command: `npm run build`
   - Deploy command: `npx cf deploy --prebuilt`
3. Deploy. The first deploy creates the `jiic-db` database and the `jiic-media`
   bucket by itself, and the site creates its tables on the first visit.
4. The site then runs at `jiic-website.<your-subdomain>.workers.dev`. The real
   address stays on the old site until you decide to switch.

### Settings for forms (optional until launch)

Both forms work without these, and say so plainly to visitors.

- **Admission form by email.** In Cloudflare, turn on Email Routing for the
  domain and verify the office address. Then add a `send_email` binding named
  `ADMISSIONS_MAIL`, and two variables: `ADMISSIONS_TO` (the office address) and
  `ADMISSIONS_FROM` (an address on the domain, such as `website@islahicenter.org`).
  Until then the form asks parents to call or WhatsApp the office, and nothing
  is stored.
- **Turnstile.** Create a Turnstile widget and add `TURNSTILE_SITE_KEY` as a
  variable and `TURNSTILE_SECRET` as a secret. The admission form and the
  results lookup then check for a person. The results lookup also limits each
  visitor to eight wrong tries in ten minutes.

Later phases add a few settings, each named in the pull request that needs it:
a YouTube API key (for the Videos page), a Turnstile key (for the results lookup
and admission form), Email Routing (so admission forms reach the office) and
Cloudflare Access (to sign editors in to the JIIC Desk).

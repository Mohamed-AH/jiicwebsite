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
| `src/pages/` | Pages: home, classes, learn, about, contact, admissions, results, news, activities, videos. Malayalam is the main language at the plain addresses; English is under `/en/`. The site remembers each reader's language and day or night choice in their browser. |
| `src/content/` | Programme pages and the About page as first written, in Malayalam and English. Editors change them on the Desk (Pages); the Desk's copy wins. |
| `src/pages/desk/` | The JIIC Desk at `/desk`: notices, classes, news, results, videos, groups, settings and people. |
| `src/lib/desk/` | Desk sign-in (Cloudflare Access) and roles, form checks, uploads, the change log. |
| `src/lib/news/` | The news import: reading WhatsApp forwards, fetching articles, cleaning their HTML. |
| `src/lib/youtube/sync.ts`, `src/worker.ts` | The YouTube mirror, refreshed from the Desk. |
| `public/admin/` | A page pointing to the Desk, where the old Sveltia CMS editor was. |
| `src/middleware.ts`, `src/lib/legacy.ts` | Old WordPress addresses: permanent redirects to the new pages, and "gone" for old result pages. |
| `src/layouts/Base.astro` | The page frame: head tags, header, footer, phone menu. |
| `src/components/` | Header, footer, phone dock and menu, hero, notice cards, timetable, video and news cards. |
| `src/styles/` | Design tokens (colours, type, spacing), fonts and base styles. |
| `src/scripts/hero-gl.ts` | The optional Three.js lattice in the home hero. It loads only on capable devices. |
| `src/lib/` | Data access (`db.ts`, `data.ts`), dates and Hijri dates, site facts, the emblem drawing. |
| `migrations/` | Database changes, applied in order by the site itself on first use (`0002` adds the old site's ten posts, `0003` the wings and partners). |
| `public/` | Icons, share image, patterns and sample posters. |
| `scripts/make-icons.mjs` | Rebuilds the emblem, icons and share image after the emblem changes (`npm run icons`). |
| `cloudflare.config.ts` | The Worker's name, its bindings (database, bucket, settings). |
| `tests/` | Tests for the news import, results upload and YouTube sync (`npm test`). |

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

## The JIIC Desk

Editors keep the site current at `/desk`: notices and posters, the class timetable,
news (typed in, or imported from links forwarded on WhatsApp), exam results from a
CSV file, the Videos page, wings and partners, the admission form and the list of
people who can use the Desk. Every change is logged with who made it.

Roles: **admin** (everything), **editor** (notices, classes, news, videos) and
**results** (exams and marks only). Admins add people on the Desk's People page.

### Sign-in with Cloudflare Access (needed before anyone can use the Desk)

1. In Cloudflare, open **Zero Trust**, then **Access controls**, then **Applications**.
2. Select **Create new application**, then **Self-hosted and private**, then
   **Add public hostname**. Choose the site's address and the path `desk`, and add a
   second public hostname with the same address and the path `admin`.
3. Under **Access policies**, allow the editors' email addresses, with the one-time
   PIN login method. Select **Create**.
4. Open the application with **Edit** and copy the **Application Audience (AUD) Tag**
   under **Additional settings**.
5. In the Worker's **Settings, Variables and Secrets**, add these as **Secrets**
   (secrets stay when the site is deployed again):
   - `ACCESS_TEAM_DOMAIN`: your team's address, such as `jiic.cloudflareaccess.com`
   - `ACCESS_AUD`: the Audience tag from step 4
   - `DESK_ADMINS`: the admins' email addresses, separated by commas

Don't use the **Access** tab on the Worker's own page: it locks the whole site, and
Workers with static assets don't receive its `ctx.access` identity. The Desk checks
the `Cf-Access-Jwt-Assertion` token itself with the two settings above.

Without these two Access secrets the Desk refuses everyone, so it is safe to deploy
before they exist.

On your own computer, put `DESK_LOCAL_EMAIL=you@example.com` in a `.env` file to
use the Desk at `http://localhost:4321/desk` as an admin. Never commit `.env`.

### YouTube

The site reads the JIIC channel when an editor presses **Check YouTube now** on
the Desk's Videos page. There's no schedule, because Cloudflare's free plan allows
only 5 cron triggers for the whole account and the channel changes about once a
week. Each press reads the newest uploads and any live stream, then carries on a
full pass through the channel's videos and playlists, about 40 requests at a time;
the first full pass may take a few presses.
Videos that disappear from YouTube are hidden from the site and come back if they
reappear.

To switch it on:

1. In Google Cloud Console, create a project, enable **YouTube Data API v3**,
   and create an **API key**. Restrict the key to that API.
2. Add it to the Worker as the **Secret** `YOUTUBE_API_KEY`.

Each press uses at most about 40 of the daily quota of 10,000 units.
On the Desk's Videos page, editors choose a featured video, turn the Shorts row
on or off, hide videos, set filters, and build shelves from playlists or from
hand-picked videos. "Check YouTube now" runs a sync at once.

### Admission form settings

On the Desk's Settings page, admins open or close the admission form, choose which
programmes take applications, set a last day, and set the address applications go
to. A new address only works after it is added and verified in Email Routing.

### Home page, pages and contact details

Admins change these on the Desk:

- **Home page**: the top heading, text and buttons, the cards under it, and which
  sections show (notices, classes, videos, news), in what order and how many items.
- **Pages**: About JIIC and each programme page, in English and Malayalam. A
  programme can be hidden from the lists while its own page stays up.
- **Contact**: phone numbers (which one is main, which take WhatsApp), email,
  address, map link and social links.

Each is saved in D1 (`settings` rows starting `content.`) over the words in
`src/content` and `src/lib`, which stay as the originals. "Go back to the original"
removes the saved copy. The menu at the top is still in `src/lib/site.ts`.
`/admin`, the old Sveltia CMS editor, now points to the Desk.

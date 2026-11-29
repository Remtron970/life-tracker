# Put Life Tracker online and install it on your iPhone

> Setting up everything? Follow [INSTALL.md](INSTALL.md) — it covers this page and all the optional parts in order.

Life Tracker is a static web app: hosting it is free and takes ~5 minutes.
You need the code in a GitHub repository first.

## This copy: GitHub Pages (already set up)
This repository publishes itself to **https://remtron970.github.io/life-tracker/**.
`.github/workflows/website.yml` builds `apps/web` on every push to `main` and
pushes the result to the `gh-pages` branch. If the address shows a 404, open the
repository's **Settings → Pages** and set **Source** to *Deploy from a branch*,
branch **gh-pages**, folder **/ (root)**. GitHub Pages can't send custom security
headers, so the Content-Security-Policy in `apps/web/public/_headers` only applies
on Vercel/Netlify/Cloudflare.

## Option A — Vercel
1. Go to **vercel.com** → sign in with GitHub → **Add New… → Project**.
2. Import the repository that contains Life Tracker.
3. Set **Root Directory** to `apps/web`. `vercel.json` there sets the
   build command (`npm run build`), output folder (`dist`) and security headers.
4. **Environment Variables** (only once Supabase is set up — see `SETUP_SUPABASE.md`):
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. **Deploy**. You get an address like `https://life-tracker-yourname.vercel.app`.
6. Put that address in Supabase → Authentication → URL Configuration → Site URL.

Every push to the branch you choose redeploys automatically.

## Option B — Cloudflare Pages
**Workers & Pages → Create → Pages → Connect to Git**, root `apps/web`,
build command `npm run build`, output `dist`, same environment variables. Security
headers come from `public/_headers` automatically.

## Option C — Netlify
**Add new site → Import from Git**, base directory `apps/web`
(`netlify.toml` sets the build). Headers come from `public/_headers`.

## Security headers (all options)
A strict Content-Security-Policy allows the app's own code and connections only
to Supabase, Open-Meteo and the National Weather Service. Pages can't be embedded
in other sites, HTTPS is enforced, and the camera, microphone and location are
off. If you add a service that the browser calls directly, add its address to
`connect-src` in **both** `vercel.json` and `public/_headers`.

## Install on iPhone
1. Open the address in **Safari** (installing only works from Safari).
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Open Life Tracker from the Home Screen — it runs full-screen and works offline.

## Install on a computer
Open the address in Chrome or Edge and click **Install** in the address bar (or
Settings → Install on your devices).

## Notes
- URLs use `#/` (for example `/#/academics`) so the app works on any static host
  without extra server rules.
- Updates: when a new version is deployed, the app shows "Update available —
  Reload now".

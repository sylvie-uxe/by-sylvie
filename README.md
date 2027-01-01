# By Sylvie

Homepage for [by-sylvie.com](https://by-sylvie.com): a countdown to the portfolio launch at the end of May 2027. Lime particles drift gently in the dark, and a few new ones fall from the top each day. The message is made of dots too; the cursor scatters both, and they gather back. Over the months the background brightens from dark to lime, until, on the last day, the darkness is gone.

## Develop

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run lint       # oxlint
npm run typecheck
npm run build      # static site in dist/
```

Node version: see `.nvmrc`.

## Preview any moment

How many particles there are and how bright the background is depend only on the clock. Two URL parameters let you look ahead:

- `?now=2027-03-15T12:00-04:00` starts the clock at that instant (it keeps running from there).
- `?speed=5000` runs time 5000× faster.

Examples: `/?now=2027-04-01T12:00-04:00` is halfway bright; `/?now=2027-05-31T12:00-04:00` is the last day, all lime; `/?speed=4000` drops a new particle every half second or so; `/?speed=72000` plays the rest of the countdown in a few minutes.

## Settings

All in `src/config.ts`:

- `START`, `DEADLINE`: the countdown.
- `PER_DAY`: new particles per day (40: about 7,300 on launch day, one every 36 minutes).
- `RECENT_MS`: on each visit, particles that arrived within this window (a day) fall in from the top, so visitors always see the day's arrivals land.
- `DAYLIGHT`: how late the background brightens, and how long it stays fully lime before the deadline (a day).
- `MOTION`: the particles' spring and damping, at rest and while falling.
- `CURSOR`: how wide an area the cursor clears, the same for the particles and the message.
- `TEXT_MOTION`: the spring and damping of the message's dots, how fine they are and how many float loose.

Colours are in `src/styles/global.css`: `--color-accent` (lime: the particles and the message; the logo's bar in `src/assets/logo.svg` matches) and `--color-ink` (the date). Once the background is bright enough, all the text turns dark (`.stage--bright`).

## How it works

- `src/lib/countdown.ts`: particles so far = elapsed share × total particles, with exact integer math.
- `src/lib/particles.ts`: each particle's resting spot, size and drift, from a seeded random generator, so every visitor sees the same field. Spots on top of the message are moved elsewhere.
- `src/lib/daylight.ts` and `src/hooks/useDaylight.ts`: the background's colour at any moment, and when the text should switch from lime to dark.
- `src/render/ParticleRenderer.ts`: canvas drawing and a small physics loop. Each particle drifts around its resting spot on a spring; new ones enter fast, slow down on the way to their spot and land with a slight bounce; the cursor (or a finger) pushes particles away within its radius. The loop pauses while the tab is hidden; with reduced motion turned on, particles stay still and new ones just appear.
- `src/lib/textDots.ts` and `src/render/TextParticles.ts`: the message, on the same canvas and plane as the particles. The real text stays in the page, transparent, for layout and screen readers; it is drawn large off screen, cut into dots, and each dot springs back to its place in a letter. With reduced motion, the dots stay still.
- `src/components/Hero.tsx`: logo, message and date, with a GSAP intro for the logo and date.

## Deploy

Pushing to `main` builds and deploys to GitHub Pages (`.github/workflows/deploy.yml`).

One-time setup: repo **Settings → Pages → Build and deployment → Source: GitHub Actions**. The site is then live at https://sylvie-uxe.github.io/by-sylvie/. Vite builds with a relative base (`./`), so the same build also works on a custom domain.

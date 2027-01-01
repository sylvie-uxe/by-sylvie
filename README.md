# By Sylvie

Homepage for [by-sylvie.com](https://by-sylvie.com): a countdown to the portfolio launch at the end of May 2027. Lime particles drift gently in the dark; a few new ones fall from the top each day, and the cursor pushes them aside.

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

How many particles there are depends only on the clock. Two URL parameters let you look ahead:

- `?now=2027-03-15T12:00-04:00` starts the clock at that instant (it keeps running from there).
- `?speed=5000` runs time 5000× faster.

Examples: `/?now=2027-05-31T12:00-04:00` is launch week; `/?speed=20000` drops a new particle every half second or so.

## Settings

All in `src/config.ts`:

- `START`, `DEADLINE`: the countdown.
- `PER_DAY`: new particles per day (8: about 1,450 on launch day, one every 3 hours).
- `RECENT_MS`: on each visit, particles that arrived within this window (a day) fall in from the top, so visitors always see the day's arrivals land.
- `MOTION`: spring, damping, gravity, and the cursor's radius and force.

Colours are in `src/styles/global.css`: `--color-lime` (particles, the date; the logo's bar in `src/assets/logo.svg` matches).

## How it works

- `src/lib/countdown.ts`: particles so far = elapsed share × total particles, with exact integer math.
- `src/lib/particles.ts`: each particle's resting spot, size, opacity and drift, from a seeded random generator, so every visitor sees the same field.
- `src/render/ParticleRenderer.ts`: canvas drawing and a small physics loop. Each particle drifts around its resting spot on a spring; new ones fall under gravity and land with a small bounce; the cursor (or a finger) pushes particles away within its radius. The loop pauses while the tab is hidden; with reduced motion turned on, particles stay still and new ones just appear.
- `src/components/Hero.tsx`: logo, message with its faint echo, and the date, with a GSAP intro.

## Deploy

Pushing to `main` builds and deploys to GitHub Pages (`.github/workflows/deploy.yml`).

One-time setup: repo **Settings → Pages → Build and deployment → Source: GitHub Actions**. The site is then live at https://sylvie-uxe.github.io/by-sylvie/. Vite builds with a relative base (`./`), so the same build also works on a custom domain.

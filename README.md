# By Sylvie

Homepage for [by-sylvie.com](https://by-sylvie.com): a countdown to the portfolio launch at the end of May 2027. A pixel-art spark shower in a small frame surrounded by darkness, in white only: every few minutes one pixel brightens a step, spreading out from the ladle, until the whole picture, figure at the railing included, is lit on launch day.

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

How much is lit depends only on the clock. Two URL parameters let you look ahead:

- `?now=2027-03-15T12:00-04:00` starts the clock at that instant (it keeps running from there).
- `?speed=5000` runs time 5000× faster.

Examples: `/?now=2027-06-01T00:00-04:00` is launch day, fully lit; `/?speed=300` brightens a pixel every second or so, so you can watch the flare.

## Settings

- `src/config.ts`: start and deadline, steps per pixel, lighting order, frame size, vignette, brightness curve, flare length, source flicker.
- `src/styles/global.css`: text colors (`--color-accent` is the fire red), type and layout.

## The art

`public/scene.png` is the pixel art as 500×281 grey pixels, one per art pixel (colour removed). It is made by `scripts/make-scene.mjs` from the artwork SVG, which is about 20 MB and stays out of the repo:

```sh
node scripts/make-scene.mjs path/to/art.svg            # rewrites public/scene.png
node scripts/make-scene.mjs path/to/art.svg --preview  # also writes scene-preview.png
```

The script expects an SVG of 2×2 squares on a 1000×562 canvas. For other artwork, adjust `W`, `H` and `CELL` in the script, and `SOURCE` in `src/config.ts` (where the light spreads from).

## How it works

- `src/lib/countdown.ts`: steps taken = elapsed share × total steps, with exact integer math.
- `src/lib/scene.ts`: splits each pixel into 1–4 brightening steps (brighter pixels take more) and orders all steps by distance from the ladle, with seeded noise, so the light spreads out from the shower and every visitor sees the same picture. The edges fade into the surrounding dark.
- `src/lib/view.ts`: places the art in the middle of the screen with whole device pixels per art pixel, so it stays crisp; on phones it is larger and sits above the message.
- `src/render/SparkRenderer.ts`: adds lit steps once onto an offscreen layer, flares each new one, and flickers the source. Runs outside React.
- `src/components/Hero.tsx`: logo, message with its faint echo, and the date, with a GSAP intro.

## Deploy

Pushing to `main` builds and deploys to GitHub Pages (`.github/workflows/deploy.yml`).

One-time setup: repo **Settings → Pages → Build and deployment → Source: GitHub Actions**. The site is then live at https://sylvie-uxe.github.io/by-sylvie/. Vite builds with a relative base (`./`), so the same build also works on a custom domain.

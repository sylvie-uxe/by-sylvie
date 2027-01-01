# By Sylvie

Homepage for [by-sylvie.com](https://by-sylvie.com): a countdown to the portfolio launch at the end of May 2027. A welder works in the dark; one spark lights up every so often, until the whole scene, welder included, is lit on launch day.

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

Examples: `/?now=2027-06-01T00:00-04:00` is launch day, fully lit; `/?speed=300` lights a spark every few seconds, so you can watch the flare.

## Settings

- `src/config.ts`: start and deadline, number of sparks, lighting order, crop focus, flare length, arc flicker.
- `src/render/SparkRenderer.ts`: spark colors.
- `src/styles/global.css`: text colors (`--color-accent` is the fire red), type and layout.

## The scene

`public/scene.png` is a light map, not a picture: red = where flying sparks are, green = light falling on the welder and the table. It is made by `scripts/make-scene.mjs` from an original drawing of a welder (SVG inside the script):

```sh
node scripts/make-scene.mjs            # rewrites public/scene.png
node scripts/make-scene.mjs --preview  # also writes scene-preview.png, the fully lit scene
```

Change the drawing or the lighting there, rerun, and commit the new `scene.png`. To use a photo instead, it must be yours or licensed for web use.

## How it works

- `src/lib/countdown.ts`: lit sparks = elapsed share × total sparks, with exact integer math.
- `src/lib/scene.ts`: scatters the sparks over the light map with a seeded random generator and orders them by distance from the arc (with some noise), so the light spreads out from the torch and every visitor sees the same picture.
- `src/render/SparkRenderer.ts`: paints lit sparks once onto an offscreen layer, flares each new one as it lights, and flickers the arc. Runs outside React.
- `src/components/Hero.tsx`: logo, message with its faint echo, and the date, with a GSAP intro.

## Deploy

Pushing to `main` builds and deploys to GitHub Pages (`.github/workflows/deploy.yml`).

One-time setup: repo **Settings → Pages → Build and deployment → Source: GitHub Actions**. The site is then live at https://sylvie-uxe.github.io/by-sylvie/. Vite builds with a relative base (`./`), so the same build also works on a custom domain.

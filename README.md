# By Sylvie

Homepage for [by-sylvie.com](https://by-sylvie.com): a countdown to the portfolio launch at the end of May 2027. A dark screen fills with lime, one pixel at a time.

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

The fill depends only on the clock. Two URL parameters let you look ahead:

- `?now=2027-03-15T12:00-04:00` starts the clock at that instant (it keeps running from there).
- `?speed=5000` runs time 5000× faster.

Examples: `/?now=2027-03-02T12:00-05:00` is the halfway point; `/?now=2027-02-01T00:00-05:00&speed=40` shows a drop every few seconds.

## Settings

- `src/config.ts`: start and deadline, cell size, fall speed, optional intro rise.
- `src/styles/global.css`: colors (`--color-dark`, `--color-lime`, `--color-ink`) and type.

## How it works

- `src/lib/countdown.ts`: lit cells = elapsed share × total cells, with exact integer math.
- `src/lib/grid.ts`: square cells, rows fill bottom to top, each row in a seeded shuffled order, so every visitor with the same window size sees the same picture.
- `src/render/FieldRenderer.ts`: canvas drawing, the timer for the next cell, and the falling drop. Runs outside React; the animation loop only runs while a drop falls.
- `src/components/Hero.tsx`: the copy, layered twice so letters turn dark where the lime has reached them.

## Deploy

Pushing to `main` builds and deploys to GitHub Pages (`.github/workflows/deploy.yml`).

One-time setup: repo **Settings → Pages → Build and deployment → Source: GitHub Actions**. The site is then live at https://sylvie-uxe.github.io/by-sylvie/. Vite builds with a relative base (`./`), so the same build also works on a custom domain.

Later, to serve it at by-sylvie.com:

1. **Settings → Pages → Custom domain**: `by-sylvie.com`.
2. At the domain registrar: apex `A` records to `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` (and `AAAA` records to `2606:50c0:8000::153` through `8003::153`), plus a `www` `CNAME` to `sylvie-uxe.github.io`.
3. Once the certificate is issued, tick **Enforce HTTPS**.

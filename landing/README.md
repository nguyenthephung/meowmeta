# MeowMeta Landing Page (`landing/`)

Standalone static showcase site built with **Astro + Tailwind CSS** for the root domain `https://meowmeta.thephung.io.vn`.

## Local Development

```bash
cd landing
npm ci
npm run dev
```

Build static HTML into `landing/dist/` and preview locally:

```bash
cd landing
npm run build
npm run preview
```

## Build-Time Environment Overrides

All external URLs have production defaults and can be overridden at build time:

| Variable | Default |
| :-- | :-- |
| `PUBLIC_SITE_URL` | `https://meowmeta.thephung.io.vn` |
| `PUBLIC_PLAY_URL` | `https://play.meowmeta.thephung.io.vn` |
| `PUBLIC_GRAFANA_URL` | `https://grafana.meowmeta.thephung.io.vn` |
| `PUBLIC_RELEASES_URL` | `https://github.com/nguyenthephung/meowmeta/releases/latest` |
| `PUBLIC_REPO_URL` | `https://github.com/nguyenthephung/meowmeta` |

## Demo Preview GIF

When `docs/assets/demo-preview.gif` is generated (Ticket `8A-T2`), copy it into `landing/public/assets/demo-preview.gif` and rebuild:

```bash
cp docs/assets/demo-preview.gif landing/public/assets/demo-preview.gif
```

The Hero section and `og:image` meta tag automatically switch from the fallback preview frame to `/assets/demo-preview.gif` on the next build.

## Deployment

### Vercel
1. Import the `nguyenthephung/meowmeta` repository.
2. Set **Root Directory** to `landing`.
3. Framework Preset: **Astro** (Build Command: `npm run build`, Output Directory: `dist`).
4. Attach custom domain `meowmeta.thephung.io.vn` (and optionally set `PUBLIC_*` env vars).

### Cloudflare Pages
1. Connect the `nguyenthephung/meowmeta` repository.
2. Set **Root directory** to `landing`.
3. Set **Build command** to `npm run build` and **Build output directory** to `dist`.
4. Add custom domain `meowmeta.thephung.io.vn`.

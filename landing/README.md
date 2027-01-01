# MeowMeta Landing Page (`landing/`)

Standalone **2.5D Cinematic Scrollytelling** showcase site built with **Astro + Tailwind CSS + GSAP ScrollTrigger + Lenis** for `https://meowmeta.thephung.io.vn`.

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
| `PUBLIC_API_URL` | `https://api.meowmeta.thephung.io.vn` |
| `PUBLIC_GRAFANA_URL` | `https://grafana.meowmeta.thephung.io.vn` |
| `PUBLIC_RELEASES_URL` | `https://github.com/nguyenthephung/meowmeta/releases/latest` |
| `PUBLIC_REPO_URL` | `https://github.com/nguyenthephung/meowmeta` |

## Hero Video & Poster Assets

- `landing/public/assets/demo-hero.webm` powers the full-bleed Hero video and trailer modal.
- Drop an optional `landing/public/assets/demo-hero.mp4` or `landing/public/assets/demo-preview.gif` (poster / `og:image`) and rebuild; Astro picks them up automatically.

## Deployment

### Vercel
1. Import the `nguyenthephung/meowmeta` repository.
2. Set **Root Directory** to `landing`.
3. Framework Preset: **Astro** (Build Command: `npm run build`, Output Directory: `dist`).
4. Attach custom domain `meowmeta.thephung.io.vn`.

### Cloudflare Pages
1. Connect the `nguyenthephung/meowmeta` repository.
2. Set **Root directory** to `landing`.
3. Set **Build command** to `npm run build` and **Build output directory** to `dist`.
4. Add custom domain `meowmeta.thephung.io.vn`.

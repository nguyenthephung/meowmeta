# MeowMeta Desktop (Tauri v2)

Remote hosted desktop wrapper for **MeowMeta** (`1280×720` minimum window, identifier `vn.io.thephung.meowmeta`).

On launch, the app loads `desktop/dist/index.html`, checks connectivity to `https://play.meowmeta.thephung.io.vn` (overridable via `MEOWMETA_PLAY_URL`), and redirects straight to the live web app. If the host is unreachable or offline, it displays the local Endesga 32 (`#1F1712`) fallback screen with a **Thử lại** button.

## Prerequisites

- Node.js 20+
- Rust toolchain (`rustup`, `cargo`)
- Platform prerequisites from [Tauri v2 Prerequisites](https://v2.tauri.app/start/prerequisites/) (Xcode Command Line Tools on macOS, WebView2 + MSVC Build Tools on Windows)

## Local Development

```bash
cd desktop
npm install
npm run dev
```

Override the target URL at runtime or build time:

```bash
MEOWMETA_PLAY_URL=http://localhost:4200 npm run dev
MEOWMETA_PLAY_URL=https://play.meowmeta.thephung.io.vn npm run build
```

## Release Workflow (GitHub Releases)

The workflow `.github/workflows/release-desktop.yml` builds native installers on GitHub Actions:

- `macos-latest` → `.dmg` (`--bundles dmg`)
- `windows-latest` → `.exe` NSIS installer (`--bundles nsis`)

### Test Build (No Release)

Trigger **Release Desktop** manually from the GitHub Actions tab (`workflow_dispatch`). Installers are uploaded as workflow artifacts without creating a GitHub Release.

### Publish a Release

Push a `v*` tag (for example `v1.1-showcase`):

```bash
git tag v1.1-showcase
git push origin v1.1-showcase
```

GitHub Actions builds both `.dmg` and `.exe` and attaches them to the GitHub Release for that tag.

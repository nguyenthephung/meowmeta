# Phase 8 Tickets: CI/CD, Demo Recorder, Flagship Docs, Desktop Releases & Cinematic Landing Page

Trạng thái: **Đang triển khai (`8A-T1` → `8A-T4` và `8B-T1`).**
Phạm vi theo `docs/ROADMAP.md` `[ACTIVE] Phase 8`: GitHub Actions CI, Playwright Demo Recorder & GIF 8s, Flagship Engineering Docs (100% số liệu thực nghiệm), Tauri v2 Desktop Wrapper & GitHub Releases (`.dmg`/`.exe`), và Separate Cinematic Landing Page (`landing/`).

**Ranh giới bắt buộc:**
- **Tuyệt đối không sửa gameplay:** Cấm chạm `backend/battle-engine/`, `backend/game-server/`, `backend/meta-analytics/`, `catalog/` và logic game trong `frontend/src/app/`.
- Không đổi quyết định khóa `D1–D5`, `A1–A3`, `N1–N3` trong `docs/GDD.md`.
- Giữ nguyên mọi chốt chặn ArchUnit, jqwik, ESLint (`meow/*`), OpenAPI contract, agent mirror và `scripts/verify.sh`.
- **Cách chạy:** Mỗi ticket triển khai trực tiếp bằng `Main Agent` trong **1 phiên chat mới** (không dùng `Orchestrator`). Sau mỗi ticket, chạy đúng **Lệnh Fast Check** của ticket; user sẽ tự chạy `./scripts/verify.sh --full < /dev/null` ngoài terminal để tiết kiệm hạn mức.

| # | Ticket | Phụ thuộc | Model đề xuất (`Main Agent`) |
| :-: | :-- | :-: | :-- |
| `8A-T1` | GitHub Actions CI & Status Badge | — | **Gemini Neon (`Medium`)** |
| `8A-T2` | Playwright Demo Recorder & GIF 8s | — | **Gemini Neon (`Medium`)** |
| `8A-T3` | Flagship Engineering Docs (100% số liệu thực nghiệm) | `8A-T1`, `8A-T2` | **Gemini Neon (`Medium`)** |
| `8A-T4` | Tauri v2 Desktop Wrapper & Release Workflow | `8A-T1` | **Gemini Neon (`High`)** *(dự phòng: `Claude Sonnet 5.5 Medium`)* |
| `8B-T1` | Separate Cinematic Landing Page (`landing/`) | `8A-T2` | **Gemini Neon (`Medium`)** |

## Quyết định thiết kế đã chốt (Q1–Q3)
- [x] **Q1 (Domain chính thức — không dùng `www.`, cho phép env override khi build):**
  - Landing Page (`landing/`): `https://meowmeta.thephung.io.vn`
  - Game Client (`play`): `https://play.meowmeta.thephung.io.vn`
  - Game API (`api`): `https://api.meowmeta.thephung.io.vn`
  - Grafana Live (`grafana`): `https://grafana.meowmeta.thephung.io.vn`
  - GitHub Repository: `https://github.com/nguyenthephung/meowmeta`
  - GitHub Releases: `https://github.com/nguyenthephung/meowmeta/releases/latest`
- [x] **Q2 (`8B-T1` — Framework cho `landing/`):**
  - Dùng **Astro + Tailwind CSS** (100% static HTML output, tối ưu SEO, 0KB JS thừa, sẵn sàng deploy lên Vercel hoặc Cloudflare Pages với Root Directory `landing`).
- [x] **Q3 (`8A-T4` — Hướng bọc Tauri v2):**
  - Dùng **Remote Hosted Wrapper** trỏ `https://play.meowmeta.thephung.io.vn` (hỗ trợ env override lúc build/dev, ví dụ `MEOWMETA_PLAY_URL`), kèm trang offline fallback cục bộ nhẹ trong `desktop/dist/index.html` có nút Retry. Không đụng `frontend/src/app/`.

---

## [x] `8A-T1`: GitHub Actions CI & Status Badge
- **Phụ thuộc:** Không.
- **Model đề xuất (`Main Agent`):** **Gemini Neon (`Medium`)**.
- **Phạm vi triển khai:**
  - [x] Tạo `.github/workflows/ci.yml` chạy trên `push` (`main`) và `pull_request`, cấu hình `concurrency` (`cancel-in-progress: true` cho PR).
  - [x] Tách **4 job chạy song song** trên `ubuntu-latest` kèm cache Gradle (`gradle/actions/setup-gradle`), npm (`frontend/package-lock.json`) và pip/Python venv (`tools/requirements.txt`):
    - [x] `lint-and-contracts` *(nhanh, không cần Docker)*: `tools/check_agent_mirror.py`, `tools/validate_catalog.py`, `(cd tools && pytest)`, `npx -y @redocly/cli@2.98.0 lint meowmeta`, kiểm tra `frontend/src/app/api/generated` đồng bộ `npm run gen:api`, và `docker compose config -q` cho cả 3 file (`docker-compose.yml`, `compose.deploy.yml`, `compose.prod.yml`).
    - [x] `frontend` *(nhanh, không cần Docker)*: `npm ci`, `npx prettier --check src eslint-rules eslint.config.js`, `npm run lint`, `npm run test:lint-rules`, `npm test -- --watch=false`, `npm run build`.
    - [x] `battle-engine` *(nhanh, pure Java 21, không cần Docker)*: `./gradlew --console=plain -q :battle-engine:test` (ArchUnit + source scan + JUnit 5 + jqwik).
    - [x] `backend-integration` *(cần Docker/Testcontainers)*: `./gradlew --console=plain -q :game-server:test :meta-analytics:test`.
  - [x] Tạo `README.md` khung tối giản ở root repo gắn badge CI (`https://github.com/nguyenthephung/meowmeta/actions/workflows/ci.yml/badge.svg`) để kiểm chứng badge sớm (`8A-T3` sẽ mở rộng thành Flagship README).
- **Danh sách file đích danh:**
  - Tạo: `.github/workflows/ci.yml`
  - Tạo: `README.md` *(khung header + badge CI tối giản)*
- **Lệnh Fast Check riêng:**
  ```bash
  tools/.venv/bin/python -c "import yaml; d = yaml.safe_load(open('.github/workflows/ci.yml')); assert {'lint-and-contracts','frontend','battle-engine','backend-integration'} <= set(d['jobs']); assert 'concurrency' in d" \
    && tools/.venv/bin/python tools/check_agent_mirror.py \
    && tools/.venv/bin/python tools/validate_catalog.py \
    && (cd tools && ../tools/.venv/bin/python -m pytest)
  ```
- **Tiêu chí Pass/Fail đo được:**
  - `.github/workflows/ci.yml` parse YAML sạch, đủ 4 job (tách rõ job nhanh và job Testcontainers), có cache cho Gradle / npm / Python và `concurrency`.
  - Khi push lên GitHub, cả 4 job xanh (`0` lỗi) và badge CI hiển thị `passing`.
  - `git diff --stat` có `0` file trong `backend/`, `catalog/`, `frontend/src/app/`.
- **Commit gợi ý:** `ci(github): add multi-job verification workflow and status badge`

---

## [ ] `8A-T2`: Playwright Demo Recorder & GIF 8s
- **Phụ thuộc:** Không *(chạy trước `8A-T3` và `8B-T1` để cung cấp `docs/assets/demo-preview.gif`)*.
- **Model đề xuất (`Main Agent`):** **Gemini Neon (`Medium`)**.
- **Phạm vi triển khai:**
  - [x] Viết `tools/record_demo.mjs` dùng Playwright (`frontend/node_modules/@playwright/test`) chạy tự động ở viewport `1280×720` với `DEMO_BASE_URL` (mặc định `http://localhost:8080`, hỗ trợ `http://localhost:4200`):
    - [x] Cảnh 1 (Class Select): lướt preview ngắn → chọn `CHAOS` → bấm `VÀO CHỢ NGAY!` → đóng nhanh FTUE nếu hiện.
    - [x] Cảnh 2 (Shop & Backpack `7×9`): mua món, kéo đặt lên lưới, nhấn `R` xoay món, rê cho sáng ô Sao `★` và hiện tia nối Recipe (ưu tiên ghép được với `POP_CAT`).
    - [x] Cảnh 3 (Battle & Result): bấm `ĐÁNH!` (chờ đếm ngược 3s) → bật tốc độ `2x` xem giao tranh + VFX → màn kết quả Round (`round-result`) → mở nhanh Combat Log (`round-result-log`).
    - [x] Cảnh 4 (Live Meta): mở nhanh `/meta` hiển thị bảng Winrate.
  - [x] Lưu video quay nguyên bản vào `raw-assets/demo-raw.webm` (đã được `.gitignore` loại trừ qua `raw-assets/`).
  - [x] Viết `tools/frames_to_gif.py` dùng `Pillow` (`11.3.0` sẵn trong `tools/.venv`, không yêu cầu cài `ffmpeg` trên hệ thống) nhận chuỗi frame PNG chụp ở `15fps` trong cửa sổ highlight `8s` (từ `record_demo.mjs`), resize giữ tỷ lệ `16:9` sắc nét (`NEAREST`/`LANCZOS` phù hợp pixel art, ví dụ `800×450`) và quantize palette tối ưu để xuất `docs/assets/demo-preview.gif` (`8s`, `15fps`, `< 5MB`).
  - [x] Viết unit test `tools/test_frames_to_gif.py` kiểm tra pipeline tạo GIF trên synthetic frames trong `tmp_path` (đảm bảo `pytest` trong `tools/` pass mà không cần trình duyệt).
  - [ ] Chạy `tools/record_demo.mjs` trên stack local để sinh và kiểm tra trực quan `docs/assets/demo-preview.gif`.
- **Danh sách file đích danh:**
  - Tạo: `tools/record_demo.mjs`
  - Tạo: `tools/frames_to_gif.py`
  - Tạo: `tools/test_frames_to_gif.py`
  - Tạo: `docs/assets/demo-preview.gif`
- **Lệnh Fast Check riêng:**
  ```bash
  (cd tools && ../tools/.venv/bin/python -m pytest test_frames_to_gif.py) \
    && DEMO_BASE_URL=http://localhost:8080 node tools/record_demo.mjs \
    && tools/.venv/bin/python -c "import os; from PIL import Image; p='docs/assets/demo-preview.gif'; sz=os.path.getsize(p); im=Image.open(p); dur=sum(im.info.get('duration',67) for i in range(im.n_frames) if not im.seek(i))/1000; print(f'size={sz/1e6:.2f}MB frames={im.n_frames} dur={dur:.2f}s'); assert sz < 5_000_000 and 7.0 <= dur <= 9.0 and im.n_frames >= 100"
  ```
- **Tiêu chí Pass/Fail đo được:**
  - Suốt quá trình quay Playwright có `0` console error và `0` uncaught page error.
  - `raw-assets/demo-raw.webm` tồn tại sau khi chạy và không xuất hiện trong `git status --porcelain`.
  - `docs/assets/demo-preview.gif` tồn tại, kích thước `< 5MB`, tốc độ `15fps`, thời lượng `~8s` (`7.0s–9.0s`), hiển thị đủ 4 cảnh (Class → Shop/Xoay `R`/Sao `★`/Recipe → Battle `2x` & Result/Log → `/meta`).
  - `tools/test_frames_to_gif.py` pass trong `pytest`.
  - `0` thay đổi trong `backend/`, `catalog/`, `frontend/src/app/`.
- **Commit gợi ý:** `feat(tools): add Playwright demo recorder and 8s GIF generator`

---

## [ ] `8A-T3`: Flagship Engineering Docs (100% số liệu thực nghiệm)
- **Phụ thuộc:** `8A-T1`, `8A-T2`.
- **Model đề xuất (`Main Agent`):** **Gemini Neon (`Medium`)**.
- **Phạm vi triển khai:**
  - [ ] Thu thập số liệu thực nghiệm trực tiếp từ repo trước khi viết (số món/công thức/class/subclass từ `catalog/` — xác nhận `92` món / `30` công thức / `4` Class / `12` Subclass; số Flyway migrations; số test JUnit/jqwik/ArchUnit/ESLint; `72` seeded Bot Ghosts; số endpoints trong `docs/API_CONTRACT.yaml`). Tuyệt đối không bịa benchmark hay latency giả.
  - [ ] Viết hoàn chỉnh `README.md` (tiếng Anh chuyên nghiệp):
    - [ ] Giữ badge CI (`8A-T1`), gắn link Live Play (`https://play.meowmeta.thephung.io.vn`), Showcase (`https://meowmeta.thephung.io.vn`), Live Grafana (`https://grafana.meowmeta.thephung.io.vn`), Releases (`https://github.com/nguyenthephung/meowmeta/releases/latest`).
    - [ ] Nhúng `docs/assets/demo-preview.gif`.
    - [ ] Vẽ sơ đồ Mermaid kiến trúc **4 subdomain** (`meowmeta.thephung.io.vn`, `play.`, `api.`, `grafana.`) + luồng PostgreSQL, Redis, Kafka, Prometheus.
    - [ ] Bảng **Engineering Highlights** kèm số liệu đo thật.
    - [ ] Mục **Quick Start (3 Commands)** chạy stack local + liên kết tới `docs/ARCHITECTURE.md`, `docs/PORTFOLIO_KIT.md`, `docs/GDD.md`.
  - [ ] Viết `docs/ARCHITECTURE.md` trình bày sâu **5 quyết định kiến trúc cốt lõi** (kèm Mermaid diagram & dẫn chiếu đường dẫn thật):
    1. Pure Java 21 Fixed-Point Deterministic Engine (`100ms/tick`, `SeededRng`, 0 Spring/JPA, 0 float/double, ArchUnit + 6 jqwik invariants).
    2. Concurrency & Abuse Control: Redisson distributed lock + Idempotency-Key + `RRateLimiter` RFC 9457.
    3. Async PvP Ghost Matchmaking: Quality Gate + `balance_version` + 72 Seeded Bot Army.
    4. Transactional Outbox → Kafka → `meta-analytics` Consumer → Prometheus/Grafana tách biệt khỏi Game REST.
    5. Data-Driven Catalog JSON Schema + OpenAPI Contract-First (`gen:api`) + Deterministic CI/AI Guardrails (`verify.sh`).
  - [ ] Viết `docs/PORTFOLIO_KIT.md`:
    - [ ] Bullet CV chuẩn ATS song ngữ **EN & VN** gắn đúng số liệu thực nghiệm (`92` items, `30` recipes, `12` subclasses, `6` jqwik invariants, `72` seeded bots, v.v.).
    - [ ] Kịch bản video demo **60–90s** theo timeline khớp cảnh quay của `8A-T2`.
    - [ ] Bản nháp **Case Study tiếng Việt** (bài toán → 5 quyết định kỹ thuật → kết quả kiểm chứng).
- **Danh sách file đích danh:**
  - Sửa: `README.md`
  - Tạo: `docs/ARCHITECTURE.md`
  - Tạo: `docs/PORTFOLIO_KIT.md`
- **Lệnh Fast Check riêng:**
  ```bash
  npx -y -p @mermaid-js/mermaid-cli@12.2.0 mmdc -q -i README.md -o /tmp/readme-mermaid.md \
    && npx -y -p @mermaid-js/mermaid-cli@12.2.0 mmdc -q -i docs/ARCHITECTURE.md -o /tmp/arch-mermaid.md \
    && tools/.venv/bin/python -c "import json, pathlib; p=pathlib.Path('catalog'); items=json.loads((p/'items.json').read_text()); bags=json.loads((p/'bags.json').read_text()); recipes=json.loads((p/'recipes.json').read_text()); classes=json.loads((p/'classes.json').read_text()); subs=json.loads((p/'subclasses.json').read_text()); print(f'items_json={len(items)} bags={len(bags)} recipes={len(recipes)} classes={len(classes)} subclasses={len(subs)}'); assert len(recipes)==30 and len(classes)==4 and len(subs)==12"
  ```
- **Tiêu chí Pass/Fail đo được:**
  - Mọi block Mermaid trong `README.md` và `docs/ARCHITECTURE.md` render `exit 0` với `mmdc`.
  - 100% số liệu trong 3 file đối chiếu khớp thực tế repo; mọi đường dẫn nội bộ (`docs/assets/demo-preview.gif`, `docs/ARCHITECTURE.md`, `docs/PORTFOLIO_KIT.md`, `docs/GDD.md`) hợp lệ, không link chết.
  - `README.md` có đầy đủ badge CI, GIF demo, sơ đồ 4 subdomain (`meowmeta.thephung.io.vn`), bảng Highlights, hướng dẫn chạy local đúng 3 lệnh.
  - `docs/PORTFOLIO_KIT.md` có đủ 3 phần: ATS CV bullets (EN/VN), script video 60–90s, Case Study tiếng Việt.
  - `0` thay đổi trong code ứng dụng/gameplay.
- **Commit gợi ý:** `docs(showcase): write flagship README, architecture guide, and portfolio kit`

---

## [ ] `8A-T4`: Tauri v2 Desktop Wrapper & Release Workflow
- **Phụ thuộc:** `8A-T1`.
- **Model đề xuất (`Main Agent`):** **Gemini Neon (`High`)** *(dự phòng: `Claude Sonnet 5.5 Medium`)*.
- **Phạm vi triển khai:**
  - [ ] Tạo dự án desktop độc lập trong `desktop/` dùng **Tauri v2** theo hướng **Remote Hosted Wrapper**:
    - [ ] Cấu hình cửa sổ mặc định `1280×720`, `minWidth: 1280`, `minHeight: 720`, tiêu đề `MeowMeta`, identifier `vn.io.thephung.meowmeta`.
    - [ ] Điều hướng tới `https://play.meowmeta.thephung.io.vn` (hỗ trợ override qua biến môi trường `MEOWMETA_PLAY_URL` lúc build/dev).
    - [ ] Tạo trang offline fallback cục bộ nhẹ trong `desktop/dist/index.html` (theme `#1F1712` Endesga 32, báo không kết nối được máy chủ + nút `Thử lại`).
    - [ ] Sinh bộ icon macOS/Windows (`icns`, `ico`, `png`) từ icon mèo pixel Endesga 32 sẵn có trong `frontend/public/icons/` (không sửa `frontend/`).
    - [ ] Viết `desktop/README.md` hướng dẫn chạy dev cục bộ và quy trình gắn tag `v*` để release.
  - [ ] Tạo `.github/workflows/release-desktop.yml`:
    - [ ] Trigger trên `push.tags: ['v*']` và `workflow_dispatch` (test build không phát hành).
    - [ ] Matrix `macos-latest` (`.dmg`) và `windows-latest` (`.exe` NSIS) dùng `tauri-apps/tauri-action@v0` đăng artifact lên **GitHub Releases** (kèm `permissions: contents: write`).
  - [ ] Cập nhật `.gitignore` bổ sung `desktop/src-tauri/target/`.
- **Danh sách file đích danh:**
  - Tạo: `desktop/package.json`, `desktop/dist/index.html`, `desktop/README.md`
  - Tạo: `desktop/src-tauri/Cargo.toml`, `desktop/src-tauri/Cargo.lock`, `desktop/src-tauri/build.rs`, `desktop/src-tauri/tauri.conf.json`, `desktop/src-tauri/capabilities/default.json`, `desktop/src-tauri/src/main.rs`, `desktop/src-tauri/src/lib.rs`, `desktop/src-tauri/icons/*`
  - Tạo: `.github/workflows/release-desktop.yml`
  - Sửa: `.gitignore`
- **Lệnh Fast Check riêng:**
  ```bash
  tools/.venv/bin/python -c "import json, yaml; c=json.load(open('desktop/src-tauri/tauri.conf.json')); w=c['app']['windows'][0]; assert w['width']==1280 and w['height']==720; y=yaml.safe_load(open('.github/workflows/release-desktop.yml')); on=y.get('on', y.get(True, {})); assert 'v*' in on['push']['tags']" \
    && (command -v cargo >/dev/null && (cd desktop/src-tauri && cargo check) || echo "skip local cargo check: rust not installed")
  ```
- **Tiêu chí Pass/Fail đo được:**
  - `tauri.conf.json` và `capabilities/default.json` hợp chuẩn Tauri v2, cửa sổ `1280×720`, nạp mặc định `https://play.meowmeta.thephung.io.vn` (có env override + offline fallback), đầy đủ icon `.icns`/`.ico`/`.png`.
  - `.github/workflows/release-desktop.yml` chạy xanh trên GitHub Actions (`workflow_dispatch` hoặc tag `v*`) cho cả `macos-latest` (`.dmg`) và `windows-latest` (`.exe`).
  - `0` thay đổi trong `backend/`, `catalog/`, `frontend/src/app/`.
- **Commit gợi ý:** `feat(desktop): add Tauri v2 remote wrapper and GitHub Releases workflow`

---

## [ ] `8B-T1`: Separate Cinematic Landing Page (`landing/`)
- **Phụ thuộc:** `8A-T2` *(tái sử dụng `docs/assets/demo-preview.gif`)*.
- **Model đề xuất (`Main Agent`):** **Gemini Neon (`Medium`)**.
- **Phạm vi triển khai:**
  - [ ] Khởi tạo dự án độc lập **Astro + Tailwind CSS** trong `landing/` (lockfile riêng, build tĩnh 100%, sẵn sàng deploy lên **Vercel** hoặc **Cloudflare Pages** cho `https://meowmeta.thephung.io.vn`).
  - [ ] Hỗ trợ env override lúc build (`PUBLIC_SITE_URL`, `PUBLIC_PLAY_URL`, `PUBLIC_GRAFANA_URL`, `PUBLIC_RELEASES_URL`, `PUBLIC_REPO_URL`) với giá trị mặc định trỏ đúng `meowmeta.thephung.io.vn`, `play.`, `grafana.`, và `nguyenthephung/meowmeta`.
  - [ ] Sao chép tài sản tĩnh cần thiết sang `landing/public/assets/` (`demo-preview.gif`, 4 sprite mèo Class, favicon) với `image-rendering: pixelated` và bảng màu Dark Wood / Endesga 32 (`#1F1712`, `#feae34`, `#2ce8f5`), không import code từ `frontend/`.
  - [ ] Xây đủ 4 khu vực trên trang chính:
    - [ ] **Hero:** Demo preview (`demo-preview.gif`) + 2 CTA nổi bật: **`Play Online`** (`https://play.meowmeta.thephung.io.vn`) và **`Download Desktop`** (`https://github.com/nguyenthephung/meowmeta/releases/latest`, ghi rõ `.dmg` / `.exe`).
    - [ ] **Gameplay 3 bước:** Xếp Balo `7×9` & Xoay Polyomino → Sáng Sao `★` & Tự khám phá 30 Công thức → Auto-Battle `100ms` Tick & Async PvP.
    - [ ] **4 Class Showcase:** 4 thẻ `CHAOS`, `RICH`, `EMO`, `TECH` với sprite mèo pixel thật và điểm nhấn 12 Subclass.
    - [ ] **Engineering Strip:** Dải số liệu thực nghiệm (Pure Java 21, 92 món / 30 công thức, Redisson / Kafka / Prometheus) + 2 nút trỏ **`Live Meta Dashboard`** (`https://grafana.meowmeta.thephung.io.vn`) và **`GitHub Repo`** (`https://github.com/nguyenthephung/meowmeta`).
  - [ ] Bổ sung SEO / OpenGraph metadata (canonical `https://meowmeta.thephung.io.vn`, `og:image`, `description`), `rel="noopener noreferrer"` cho mọi link ngoài, và `landing/README.md` hướng dẫn deploy Vercel / Cloudflare Pages.
  - [ ] Cập nhật `.gitignore` bổ sung `landing/.astro/` và `landing/dist/`.
- **Danh sách file đích danh:**
  - Tạo: `landing/package.json`, `landing/package-lock.json`, `landing/astro.config.mjs`, `landing/tsconfig.json`, `landing/README.md`
  - Tạo: `landing/src/layouts/BaseLayout.astro`, `landing/src/pages/index.astro`, `landing/src/styles/global.css`, `landing/src/data/showcase.ts`, `landing/src/components/HeroSection.astro`, `landing/src/components/GameplaySteps.astro`, `landing/src/components/ClassShowcase.astro`, `landing/src/components/EngineeringStrip.astro`
  - Tạo: `landing/public/assets/*` (`demo-preview.gif`, 4 sprite mèo Class, favicon)
  - Sửa: `.gitignore`
- **Lệnh Fast Check riêng:**
  ```bash
  (cd landing && npm ci && npm run build)
  ```
  *(Kèm smoke check bằng Playwright trên `npm run preview` ở `1280×720` và `390×844`: `0` console/page error, `0` ảnh `404`, `scrollWidth <= clientWidth`, xác minh đủ 4 URL đích).*
- **Tiêu chí Pass/Fail đo được:**
  - `(cd landing && npm ci && npm run build)` kết thúc `exit 0`, xuất static HTML sạch trong `landing/dist/`.
  - Đủ 4 khu vực và đúng 4 link đích (`play.meowmeta.thephung.io.vn`, GitHub Releases, `grafana.meowmeta.thephung.io.vn`, GitHub repo) có `rel="noopener noreferrer"`.
  - Playwright pass ở cả desktop `1280×720` và mobile `390×844` với `0` console/page error, `0` ảnh `404`, không tràn ngang.
  - `0` thay đổi trong `backend/`, `catalog/`, `frontend/`.
- **Commit gợi ý:** `feat(landing): build standalone Astro showcase site for root domain`

---

## Exit Gate Phase 8 (User nghiệm thu & gắn tag)
- [ ] Hoàn thành đủ 5 ticket: `8A-T1`, `8A-T2`, `8A-T3`, `8A-T4`, `8B-T1`.
- [ ] `./scripts/verify.sh --full < /dev/null` exit `0`.
- [ ] GitHub Actions CI xanh trên `main` và badge CI hiển thị `passing`.
- [ ] Landing page live tại `https://meowmeta.thephung.io.vn`, nút `Play Online` và `Live Meta Dashboard` trỏ đúng `play.` và `grafana.`.
- [ ] Tag release **`v1.1-showcase`** tạo thành công bản `.dmg` và `.exe` trên GitHub Releases.

# Phase 7 Tickets: Launch Hardening, Bot Army, In-Game `/meta` & PWA

Trạng thái: **Đã chốt thiết kế (Q1–Q3), sẵn sàng triển khai tuần tự `7-T1` → `7-T4`.**
Phạm vi theo `docs/ROADMAP.md` `[ACTIVE] Phase 7`: Guest Mode & Rate Limit, Ghost Quality Gate & Bot Army Seeder, `GET /api/meta/stats` + trang `/meta`, FTUE 3 bước, `@angular/pwa`, và Production Subdomain Reverse Proxy (`Caddy 2`).

**Ranh giới bắt buộc:**
- Không đổi quyết định khóa `D1–D5`, `A1–A3`, `N1–N3`.
- Không sửa luật combat trong `backend/battle-engine/` hay chỉ số cân bằng trong `catalog/` đã chốt ở Phase 6.5.
- Không phá ranh giới `backend/meta-analytics/` (chỉ Kafka consumer + Prometheus, không REST).
- Giữ nguyên mọi chốt chặn ArchUnit, jqwik, ESLint (`meow/*`), bất biến kéo-thả lưới `7×9` phẳng 2D (`R1–R6`), và `verify.sh`.
- **Cách chạy:** Mỗi ticket triển khai trực tiếp bằng `Main Agent` trong **1 phiên chat mới** (không dùng `Orchestrator`). Sau mỗi ticket, chạy đúng **Lệnh Fast Check** của ticket; user sẽ tự chạy `./scripts/verify.sh --full < /dev/null` ngoài terminal để tiết kiệm hạn mức.

**Viết tắt đường dẫn:**
- `server/` = `backend/game-server/src/main/java/dev/meowmeta/server/`
- `server-test/` = `backend/game-server/src/test/java/dev/meowmeta/server/`
- `migrations/` = `backend/game-server/src/main/resources/db/migration/`
- `fe-app/` = `frontend/src/app/`

| # | Ticket | Phụ thuộc | Model đề xuất (`Main Agent`) |
| :-: | :-- | :-: | :-- |
| `7-T1` | Backend Security & Meta API | — | **Gemini Neon (`High`)** *(dự phòng: `Claude Sonnet 5.5 Medium`)* |
| `7-T2` | Ghost Quality Gate & Bot Army Seeder | `7-T1` | **Gemini Neon (`High`)** *(dự phòng: `Claude Sonnet 5.5 Medium`)* |
| `7-T3` | Frontend `/meta`, FTUE & PWA | `7-T1` | **Gemini Neon (`Medium`)** |
| `7-T4` | Production Subdomain Proxy & Docs | `7-T1`, `7-T2`, `7-T3` | **Gemini Neon (`Medium`)** |

## Quyết định thiết kế đã chốt (Q1–Q3)
- [x] **Q1 (`7-T1` — Rate Limit & Soft Ownership):**
  - Dùng thẳng **`Redisson RRateLimiter`** (Redis Lua token-bucket có sẵn trong Redisson `4.9.0`), **không** thêm Bucket4j hay tạo Redis client thứ hai.
  - Định mức: `10 req/phút` cho `POST /api/runs`, `180 req/phút` cho mutations `/api/runs/{runId}/**`, `60 req/phút` cho `GET /api/meta/stats` & `GET /api/battles/{battleId}/replay`. Vượt ngưỡng trả HTTP `429 Too Many Requests` chuẩn RFC 9457 (`application/problem+json`, `code: RATE_LIMITED`, kèm header `Retry-After`).
  - Có property `meowmeta.rate-limit.enabled` (mặc định `true`; tắt mặc định trong Spring profile `e2e` để không làm đỏ bộ Playwright E2E hiện có, chỉ bật riêng trong test Rate Limit).
  - **Guest Mode Soft Ownership:** Header `X-Guest-Id` (UUID) là optional để tương thích ngược toàn bộ test/E2E cũ; lưu `runs.guest_id` (nullable UUID) khi tạo Run. Nếu Run có `guest_id` thì mọi mutation trên Run đó bắt buộc gửi khớp `X-Guest-Id`, sai hoặc thiếu trả `403 FORBIDDEN` chuẩn RFC 9457.
- [x] **Q2 (`7-T2` — Bot Ghost Seeder & Sanity Gate):**
  - `ghosts.run_id` thành **nullable** + thêm `balance_version` (`'6.5'`), `source IN ('PLAYER', 'SEED_BOT')`, và `seed_key` (`UNIQUE`, nullable) để seed idempotent **72 Bot Ghost** (4 Class × Round `1–18`) mà không tạo rác bảng `runs` và không làm lệch `/api/meta/stats`.
  - Query matchmaking lọc trùng Run **bắt buộc** xử lý đúng SQL `NULL` (`(run_id IS NULL OR run_id <> :currentRunId)`) để không bỏ sót `SEED_BOT`.
  - **Ngưỡng Sanity Gate:** Tối thiểu **2 món `ITEM`** trên lưới **và** tổng giá catalog (`price`) các món trên lưới `>= min(6 + 3 * (round - 1), 42)` vàng (Round 1 `>= 6g`, Round 5 `>= 18g`, Round 10 `>= 33g`, Round 13–18 `>= 42g`).
- [x] **Q3 (`7-T4` — Reverse Proxy):**
  - Dùng **Caddy 2** (`ops/caddy/Caddyfile`) tự cấp/gia hạn HTTPS Let's Encrypt cho `play.`, `api.`, `grafana.`. Grafana bật **Anonymous Read-Only Viewer**, khóa quyền sửa và tắt sign-up.

---

## [ ] `7-T1`: Backend Security & Meta API
- **Phụ thuộc:** Không.
- **Model đề xuất (`Main Agent`):** **Gemini Neon (`High`)** *(dự phòng: `Claude Sonnet 5.5 Medium`)*.
- **Phạm vi triển khai:**
  - [ ] Cập nhật `docs/API_CONTRACT.yaml`:
    - Thêm optional header parameter `X-Guest-Id` (UUID) trên `POST /api/runs` và các mutation `/api/runs/{runId}/**`.
    - Thêm `ErrorCode`: `FORBIDDEN` (`403`) và `RATE_LIMITED` (`429`), kèm response `Forbidden` và `TooManyRequests` (`application/problem+json`, header `Retry-After`).
    - Thêm endpoint công khai `GET /api/meta/stats` (query `opponentKind` mặc định `ALL` trong `ALL | GHOST | BOT`) và schema `MetaStatsResponse` (`totalBattles`, `minSamples`, `opponentKind`, `cachedAt`, `classes[]`, `subclasses[]`, `craftedItems[]`).
    - Chạy `(cd frontend && npm run gen:api)` để đồng bộ `frontend/src/app/api/generated/api-contract.ts` khớp OpenAPI.
  - [ ] Flyway `V9__run_guest_id.sql`: thêm cột `guest_id uuid` (nullable) vào bảng `runs`.
  - [ ] Guest Soft Ownership: thêm branded type `GuestId`, cập nhật `Run`, `RunRepository`, `RunService`, `RunController`, `RunMutations` và `ErrorCode`/`ProblemDetailsAdvice`. Run tạo có `X-Guest-Id` thì lưu `guest_id`; mọi mutation trên Run đó kiểm tra khớp `X-Guest-Id` (sai hoặc thiếu trả `403 FORBIDDEN` RFC 9457); Run không gắn `guest_id` vẫn chạy bình thường.
  - [ ] Redis Rate Limiting bằng **`Redisson RRateLimiter`** (tuyệt đối không thêm dependency Bucket4j hay Redis client thứ hai):
    - `RateLimitProperties` cấu hình `enabled`, 3 nhóm hạn mức (`createRunPerMinute=10`, `mutationsPerMinute=180`, `publicReadPerMinute=60`), tắt ở profile `e2e` (`application-e2e.yml` hoặc profile doc trong `application.yml`).
    - `RateLimitFilter` (`OncePerRequestFilter`) lấy key ưu tiên `X-Guest-Id` (nếu hợp lệ) fallback client IP (`X-Forwarded-For` tin cậy), dùng `RRateLimiter` (`RateType.OVERALL`, TTL key tránh rò rỉ bộ nhớ Redis). Khi hết token trả `429` `application/problem+json` với `type: "about:blank"`, `status: 429`, `code: "RATE_LIMITED"`, `Retry-After`.
  - [ ] `GET /api/meta/stats`:
    - `MetaStatsRepository` tổng hợp trực tiếp từ Postgres bảng `analytics_outbox` (`payload::jsonb`, tái dùng đúng payload `BattleRecorded` đã chuẩn hóa ở Phase 6) theo `classCode`, `subclassCode`, và `craftedItemCodes` với bộ lọc `opponentKind` (`ALL`/`GHOST`/`BOT`).
    - `MetaStatsService` cache kết quả trên Redis (`RBucket` từ Redisson) với TTL `60s` theo key `meta:stats:<opponentKind>`.
    - `MetaStatsController` expose `GET /api/meta/stats` trả `MetaStatsResponse`.
  - [ ] Testcontainers integration tests cho cả 3 luồng: `RateLimitIntegrationTest`, `GuestOwnershipIntegrationTest`, `MetaStatsIntegrationTest`.
- **Danh sách file đích danh:**
  - *Sửa:*
    - `docs/API_CONTRACT.yaml`
    - `frontend/src/app/api/generated/api-contract.ts` *(gen từ `npm run gen:api`)*
    - `backend/game-server/src/main/resources/application.yml`
    - `server/web/ErrorCode.java`
    - `server/web/ProblemDetailsAdvice.java`
    - `server/web/RunMutations.java`
    - `server/run/Run.java`
    - `server/run/RunRepository.java`
    - `server/run/RunService.java`
    - `server/run/RunController.java`
  - *Tạo mới:*
    - `migrations/V9__run_guest_id.sql`
    - `backend/game-server/src/main/resources/application-e2e.yml` *(tắt `meowmeta.rate-limit.enabled: false` cho profile `e2e`)*
    - `server/web/GuestId.java`
    - `server/web/RateLimitProperties.java`
    - `server/web/RateLimitFilter.java`
    - `server/api/MetaStatsResponse.java`
    - `server/meta/MetaStatsRepository.java`
    - `server/meta/MetaStatsService.java`
    - `server/meta/MetaStatsController.java`
    - `server-test/web/RateLimitIntegrationTest.java`
    - `server-test/run/GuestOwnershipIntegrationTest.java`
    - `server-test/meta/MetaStatsIntegrationTest.java`
- **Lệnh Fast Check:**
  ```bash
  npx -y @redocly/cli@2.98.0 lint meowmeta \
    && (cd frontend && npm run gen:api) \
    && (cd backend && ./gradlew --console=plain :game-server:test \
      --tests "*RateLimitIntegrationTest*" \
      --tests "*GuestOwnershipIntegrationTest*" \
      --tests "*MetaStatsIntegrationTest*" \
      --tests "*ProblemDetailsIntegrationTest*")
  ```
- **Tiêu chí Pass/Fail đo được:**
  - [ ] Redocly lint `docs/API_CONTRACT.yaml` exit `0`; `git diff --exit-code frontend/src/app/api/generated` sạch sau khi chạy `npm run gen:api`.
  - [ ] Không có dependency Bucket4j trong `backend/gradle/libs.versions.toml` và `backend/game-server/build.gradle.kts`; rate limiter chạy hoàn toàn trên `RedissonClient.getRateLimiter(...)`.
  - [ ] `RateLimitIntegrationTest`: vượt ngưỡng `POST /api/runs` (`10/phút`), mutations (`180/phút` — test với cấu hình override nhỏ hoặc chạy chạm ngưỡng), và `GET /api/meta/stats` (`60/phút`) đều trả HTTP `429`, `Content-Type` là `application/problem+json`, JSON có `code == "RATE_LIMITED"`, `status == 429`, và header `Retry-After >= 1`.
  - [ ] `GuestOwnershipIntegrationTest`: Run tạo kèm `X-Guest-Id: A` cho phép mutation khi gửi `A`, trả `403 FORBIDDEN` (`application/problem+json`) khi gửi `B` hoặc thiếu header; Run tạo không có header giữ tương thích ngược 100%.
  - [ ] `MetaStatsIntegrationTest`: số liệu `totalBattles` và winrate Class / Subclass / Crafted Item khớp `100%` bảng `analytics_outbox` cho cả `ALL`, `GHOST`, `BOT`; lần gọi thứ 2 trong vòng `60s` đọc từ Redis cache `meta:stats:*` (chứng minh bằng kiểm tra cache hit / không thay đổi khi chèn thêm dòng DB trước khi hết TTL).
  - [ ] `git diff --stat backend/battle-engine backend/meta-analytics catalog` rỗng.
- **Commit đề xuất:** `feat(game-server): add guest ownership, Redisson rate limiting, and meta stats API`

---

## [ ] `7-T2`: Ghost Quality Gate & Bot Army Seeder
- **Phụ thuộc:** `7-T1` *(nối số Flyway migration sau `V9`)*.
- **Model đề xuất (`Main Agent`):** **Gemini Neon (`High`)** *(dự phòng: `Claude Sonnet 5.5 Medium`)*.
- **Phạm vi triển khai:**
  - [ ] Flyway `V10__ghost_balance_version.sql`:
    - Thêm cột `balance_version text NOT NULL DEFAULT '6.5'`, `source text NOT NULL DEFAULT 'PLAYER' CHECK (source IN ('PLAYER', 'SEED_BOT'))`, `seed_key text` vào bảng `ghosts`.
    - Cho phép `ghosts.run_id` nullable kèm ràng buộc `CHECK ((source = 'PLAYER' AND run_id IS NOT NULL AND seed_key IS NULL) OR (source = 'SEED_BOT' AND run_id IS NULL AND seed_key IS NOT NULL))`.
    - Đổi constraint `UNIQUE (run_id, round)` thành partial unique index `UNIQUE (run_id, round) WHERE run_id IS NOT NULL`, thêm `UNIQUE (seed_key) WHERE seed_key IS NOT NULL`, và index `ghosts_by_version_round (balance_version, round, trophies, ghost_id)`.
  - [ ] `GhostSanityGate`:
    - Trước khi lưu Ghost người chơi trong `BattleService.fight(...)`, kiểm tra:
      1. Số lượng `OwnedPiece` loại `ITEM` nằm trên `GRID` `>= 2`.
      2. Tổng giá catalog (`item.price()`) của các `ITEM` trên `GRID` `>= Math.min(6 + 3 * (round - 1), 42)` (Round 1 `>= 6g`, Round 5 `>= 18g`, Round 10 `>= 33g`, Round 13–18 `>= 42g`).
    - Nếu không đạt, bỏ qua `ghosts.insert(...)` nhưng vẫn chạy trận đấu, lưu replay và enqueue `BattleRecorded` như bình thường.
  - [ ] Cập nhật `GhostSnapshot`, `GhostRepository`, `GhostMatchmaker`:
    - `GhostSnapshot.runId` thành `Optional<RunId>` (hoặc tách kiểu rõ cho `PLAYER` vs `SEED_BOT`), gắn `balance_version` lấy từ cấu hình `meowmeta.balance-version` (mặc định `"6.5"`).
    - **Bắt buộc xử lý đúng SQL `NULL` trong `GhostRepository.Candidates`:** dùng `(run_id IS NULL OR run_id <> ?)` thay vì `run_id <> ?` để **không** làm rớt toàn bộ `SEED_BOT` khi ghép trận.
    - Thứ tự ưu tiên pool trong `GhostMatchmaker` (mọi pool đều lọc `balance_version = ?`):
      1. Cùng `round`, `abs(trophies - ?) <= 1`
      2. Cùng `round`, mọi mức `trophies`
      3. Cửa sổ trượt `round BETWEEN max(1, r - 1) AND min(18, r + 1)` (bỏ `round = r` đã kiểm ở bước 2)
      4. Fallback `BotGhostFactory`
  - [ ] `BotArmyGenerator` & `BotArmySeeder` (dùng chính `battle-engine` trên catalog Phase 6.5 — 92 món / 30 công thức / 12 Subclass):
    - Sinh **72 Bot Ghost** (4 Class × Round `1..18`, deterministic bằng `SeededRng` cố định) bằng cách mô phỏng tiến trình mua/đặt/ghép đồ hợp lệ theo `StarterLayout`, `ShopRoller`, `PostBattleCraft`, chọn Subclass Relic từ Round `5+`, kiểm chứng qua `GhostSanityGate` và chạy thử `BattleSimulator.simulate(...)` để chắc chắn mọi loadout hợp lệ `100%`.
    - `BotArmySeeder` chạy khi bật `--meowmeta.seed-bots.enabled=true` (có thêm `--meowmeta.seed-bots.exit-after=true` để chạy dạng one-shot CLI trên VPS/local), upsert/bỏ qua theo `seed_key` (idempotent tuyệt đối, không chèn dòng vào `runs` hay `analytics_outbox`).
- **Danh sách file đích danh:**
  - *Sửa:*
    - `backend/game-server/src/main/resources/application.yml` *(thêm `meowmeta.balance-version: "6.5"` và `meowmeta.seed-bots.*`)*
    - `server/battle/BattleService.java`
    - `server/battle/GhostSnapshot.java`
    - `server/battle/GhostRepository.java`
    - `server/battle/GhostMatchmaker.java`
    - `server-test/battle/MatchmakingIntegrationTest.java`
  - *Tạo mới:*
    - `migrations/V10__ghost_balance_version.sql`
    - `server/battle/GhostSanityGate.java`
    - `server/battle/BotArmyGenerator.java`
    - `server/battle/BotArmySeeder.java`
    - `server-test/battle/GhostSanityGateTest.java`
    - `server-test/battle/BotArmySeederIntegrationTest.java`
- **Lệnh Fast Check:**
  ```bash
  (cd backend && ./gradlew --console=plain :game-server:test \
    --tests "*GhostSanityGateTest*" \
    --tests "*MatchmakingIntegrationTest*" \
    --tests "*BotArmySeederIntegrationTest*" \
    --tests "*BattleIntegrationTest*")
  ```
- **Tiêu chí Pass/Fail đo được:**
  - [ ] `GhostSanityGateTest`: bàn cờ `< 2` món `ITEM` hoặc tổng giá catalog `< min(6 + 3 * (round - 1), 42)` bị từ chối ở mọi Round mẫu (`1, 5, 10, 13, 18`); bàn cờ đủ ngưỡng được chấp nhận và lưu với `balance_version = '6.5'`, `source = 'PLAYER'`.
  - [ ] `MatchmakingIntegrationTest`:
    - Ghost có `balance_version = '6.0'` bị bỏ qua.
    - Ghost `source = 'SEED_BOT'` (`run_id IS NULL`, `balance_version = '6.5'`) được match thành công bởi người chơi (xác minh SQL `NULL` đúng).
    - Khi Round `r` rỗng nhưng `r - 1` hoặc `r + 1` có Ghost `'6.5'`, matchmaker ghép được trong cửa sổ trượt `r ± 1`.
  - [ ] `BotArmySeederIntegrationTest`: chạy seeder 2 lần liên tiếp tạo đúng `72` bản ghi `source = 'SEED_BOT'`, `balance_version = '6.5'` (không nhân đôi), phủ đủ `4 Class × Round 1..18`, `100%` qua `GhostSanityGate`, `100%` chạy được qua `BattleSimulator` kết thúc `<= 600` ticks, `0` dòng mới trong `runs` và `analytics_outbox`.
  - [ ] `git diff --stat backend/battle-engine catalog` rỗng.
- **Commit đề xuất:** `feat(game-server): add ghost sanity gate, balance version matchmaking, and bot army seeder`

---

## [ ] `7-T3`: Frontend `/meta`, FTUE & PWA
- **Phụ thuộc:** `7-T1` *(dùng generated DTO từ `docs/API_CONTRACT.yaml` và header `X-Guest-Id`)*.
- **Model đề xuất (`Main Agent`):** **Gemini Neon (`Medium`)**.
- **Phạm vi triển khai:**
  - [ ] **Guest ID & HTTP `429`/`403` client handling:**
    - `guest-id.ts`: sinh/đọc UUID bền vững ở `localStorage["meowmeta.guestId.v1"]` (xử lý an toàn khi `localStorage` bị lỗi/rác).
    - Cập nhật `RunApi`: gắn header `X-Guest-Id` trên mọi request `/api/runs` và `/api/runs/{runId}/**`; bắt HTTP `429` (`RATE_LIMITED`) và `403` (`FORBIDDEN`) sang lỗi có kiểu `RunRejected` để UI hiển thị notice tiếng Việt rõ ràng, `0` uncaught error.
  - [ ] **Trang `/meta` (Endesga 32 Pixel UI):**
    - `meta-api.ts` gọi `GET /api/meta/stats?opponentKind=...`, parse chặt ở biên theo kiểu gen trong `generated/api-contract.ts`.
    - `meta-page.{ts,html}` (Standalone, Signals, `OnPush`, không dùng timer/effect thừa):
      - Route `/meta` trong `app.routes.ts`, có nút mở từ `class-select.html` (`data-testid="open-meta-button"`) và nút quay về `/`.
      - Hiện tổng số trận (`totalBattles`), bộ lọc `Tất cả / Ghost / Bot`, 3 bảng winrate (**Class**, **Subclass**, **Món Ghép**) dùng sprite pixel sẵn có trong `assets/sprites/`, thanh tỉ lệ màu Endesga 32, nhãn trạng thái khi chưa đạt `minSamples`.
      - Nút ngoài mở Grafana (`data-testid="open-grafana-link"`, `target="_blank" rel="noopener noreferrer"`), đọc URL từ `<meta name="meowmeta-grafana-url" content="...">` (mặc định dev `http://localhost:3000`).
  - [ ] **FTUE 3 bước (Round 1 ván đầu):**
    - `ftue-state.ts` quản lý trạng thái 3 bước và cờ bền vững `localStorage["meowmeta.ftue.v1"]` (`"done"` khi hoàn tất, bấm Bỏ qua, hoặc sang Round `>= 2`).
    - `ftue-coach.{ts,html}` gắn tại `shop-screen.html`, chỉ render khi `run.round === 1 && !ftue.done()`:
      1. Kéo món từ sạp vào Balo (`R` / chuột phải để xoay).
      2. Đặt món lên Ô Sao (`★`) & nối tia Công Thức để kích hoạt hiệu ứng / dung hợp.
      3. Bấm **ĐÁNH!** khi sẵn sàng vào trận.
    - Có nút **Tiếp** (`data-testid="ftue-next"`) và **Bỏ qua** (`data-testid="ftue-skip"`).
    - **Giữ chặt bất biến `R1–R6`:** mọi vùng nền/khung highlight của FTUE dùng `pointer-events: none` (chỉ thẻ tooltip nhỏ nhận click), tuyệt đối không đặt `transform`, `perspective`, hay `filter` lên bất kỳ tổ tiên nào của lưới `7×9`, không chặn kéo-thả món.
  - [ ] **PWA (`@angular/pwa`) & Pixel Icons:**
    - Cài `@angular/service-worker` khớp Angular `21.2.x`; tạo `frontend/ngsw-config.json` (prefetch app shell, lazy cache `/assets/**`, không cache `/api/**`).
    - Viết `tools/build_pwa_icons.py` tạo 3 icon mèo pixel Endesga 32 (`192×192`, `512×512`, `512×512` maskable, scale nearest-neighbor sắc nét) vào `frontend/public/assets/icons/`.
    - Tạo `frontend/public/manifest.webmanifest`, khai báo `<link rel="manifest">` + `theme-color` `#1F1712` trong `frontend/src/index.html`, bật `serviceWorker` trong `frontend/angular.json`, đăng ký `provideServiceWorker` trong `frontend/src/app/app.config.ts`, và thêm `Cache-Control: no-cache` cho `ngsw-worker.js`, `ngsw.json`, `manifest.webmanifest` trong `frontend/nginx.conf`.
  - [ ] Playwright E2E `frontend/e2e/phase7-meta-ftue-pwa.spec.ts` kiểm chứng trọn luồng Guest → FTUE Round 1 (ẩn ở Round 2) → `/meta` khớp `GET /api/meta/stats` → PWA manifest & icons `200`.
- **Danh sách file đích danh:**
  - *Sửa:*
    - `frontend/package.json` & `frontend/package-lock.json`
    - `frontend/angular.json`
    - `frontend/src/index.html`
    - `frontend/nginx.conf`
    - `fe-app/app.config.ts`
    - `fe-app/app.routes.ts`
    - `fe-app/api/run-api.ts`
    - `fe-app/class-select/class-select.ts` & `fe-app/class-select/class-select.html`
    - `fe-app/shop/shop-screen/shop-screen.ts` & `fe-app/shop/shop-screen/shop-screen.html`
    - `fe-app/i18n/strings.vi.ts`
  - *Tạo mới:*
    - `frontend/ngsw-config.json`
    - `frontend/public/manifest.webmanifest`
    - `tools/build_pwa_icons.py`
    - `frontend/public/assets/icons/icon-192.png`
    - `frontend/public/assets/icons/icon-512.png`
    - `frontend/public/assets/icons/icon-512-maskable.png`
    - `fe-app/api/guest-id.ts` & `fe-app/api/guest-id.spec.ts`
    - `fe-app/api/meta-api.ts` & `fe-app/api/meta-api.spec.ts`
    - `fe-app/meta/meta-page.ts`, `fe-app/meta/meta-page.html`, `fe-app/meta/meta-page.spec.ts`
    - `fe-app/shop/ftue/ftue-state.ts` & `fe-app/shop/ftue/ftue-state.spec.ts`
    - `fe-app/shop/ftue/ftue-coach.ts`, `fe-app/shop/ftue/ftue-coach.html`, `fe-app/shop/ftue/ftue-coach.spec.ts`
    - `frontend/e2e/phase7-meta-ftue-pwa.spec.ts`
- **Lệnh Fast Check:**
  ```bash
  (cd frontend && npx prettier --check src eslint-rules eslint.config.js \
    && npm run lint \
    && npm test -- --watch=false \
    && npm run build \
    && npx playwright test e2e/phase7-meta-ftue-pwa.spec.ts)
  ```
- **Tiêu chí Pass/Fail đo được:**
  - [ ] `prettier --check`, `npm run lint` (`meow/*`), `npm test`, và `npm run build` đều exit `0`; thư mục `frontend/dist/frontend/browser/` có đủ `ngsw-worker.js`, `ngsw.json`, `manifest.webmanifest` và 3 file icon PNG.
  - [ ] Playwright `phase7-meta-ftue-pwa.spec.ts` pass với `0` console error và `0` page error:
    - Profile sạch tự cấp `localStorage["meowmeta.guestId.v1"]` và gửi `X-Guest-Id` trên `POST /api/runs`.
    - Round 1 ván đầu hiện FTUE bước 1/3, vẫn kéo thả món vào lưới được trong lúc FTUE mở (`R2`), bấm `ftue-skip` hoặc qua Round 2 thì FTUE không hiện lại kể cả sau reload.
    - Trang `/meta` render đúng dữ liệu trả về từ `GET /api/meta/stats`, chuyển lọc `ALL`/`GHOST`/`BOT` cập nhật đúng bảng, nút Grafana có `href` hợp lệ.
    - `GET /manifest.webmanifest` và toàn bộ URL trong `icons[]` trả HTTP `200` đúng kích thước `192×192` / `512×512`.
- **Commit đề xuất:** `feat(frontend): add in-game meta page, Round 1 FTUE coach marks, guest ID, and PWA`

---

## [ ] `7-T4`: Production Subdomain Proxy & Docs
- **Phụ thuộc:** `7-T1`, `7-T2`, `7-T3`.
- **Model đề xuất (`Main Agent`):** **Gemini Neon (`Medium`)**.
- **Phạm vi triển khai:**
  - [ ] **Reverse Proxy Caddy 2 (`ops/caddy/Caddyfile`) & `compose.prod.yml`:**
    - `compose.prod.yml` là overlay chạy cùng `-f docker-compose.yml -f compose.deploy.yml -f compose.prod.yml`:
      - Thu hồi port host của `web` và `grafana` (`ports: !reset []`); chỉ service `proxy` (`caddy:2-alpine`) publish cổng `80` và `443` ra host kèm volume `caddy-data` / `caddy-config`.
      - `ops/caddy/Caddyfile` định tuyến theo biến `${MEOWMETA_DOMAIN}` (hỗ trợ `${MEOWMETA_SCHEME}` để smoke test local HTTP nếu cần, mặc định tự cấp HTTPS Let's Encrypt bằng `${MEOWMETA_ACME_EMAIL}`):
        - `play.${MEOWMETA_DOMAIN}` → `web:8080`
        - `api.${MEOWMETA_DOMAIN}` → `game-server:8080` (giữ `X-Forwarded-For` / `X-Forwarded-Proto`)
        - `grafana.${MEOWMETA_DOMAIN}` → `grafana:3000`
      - Cấu hình Grafana Anonymous Read-Only Viewer trong `compose.prod.yml`:
        - `GF_AUTH_ANONYMOUS_ENABLED=true`
        - `GF_AUTH_ANONYMOUS_ORG_ROLE=Viewer`
        - `GF_USERS_ALLOW_SIGN_UP=false`
        - `GF_USERS_ALLOW_ORG_CREATE=false`
        - `GF_SERVER_ROOT_URL=https://grafana.${MEOWMETA_DOMAIN}`
      - Truyền `MEOWMETA_GRAFANA_URL=https://grafana.${MEOWMETA_DOMAIN}` cho `web` (thay thẻ `<meta name="meowmeta-grafana-url">` qua `nginx.conf` `sub_filter` hoặc template envsubst) để nút mở Grafana trên `/meta` trỏ đúng subdomain thật.
      - Bổ sung `CorsConfig.java` trên `game-server` cho phép origin cấu hình từ `MEOWMETA_CORS_ORIGIN` (`https://play.${MEOWMETA_DOMAIN}`) gọi `api.${MEOWMETA_DOMAIN}`.
  - [ ] Cập nhật `.env.example`, `scripts/verify.sh` (thêm bước kiểm `docker compose -f docker-compose.yml -f compose.deploy.yml -f compose.prod.yml config -q`), và tạo `tools/tests/test_prod_proxy.py` kiểm cấu trúc `compose.prod.yml` + `ops/caddy/Caddyfile`.
  - [ ] Cập nhật tài liệu:
    - `docs/GDD.md` (mục `7.3`): đặc tả đầy đủ Phase 7 (Guest Soft Ownership, `Redisson RRateLimiter` `10/180/60`, `GET /api/meta/stats`, Ghost Sanity Gate `>= 2 ITEM` & `>= min(6 + 3*(r-1), 42)g`, `balance_version = '6.5'` + cửa sổ trượt `r ± 1`, Bot Army Seeder 72 Bot Ghost, `/meta`, FTUE 3 bước, PWA, Caddy 2 Subdomain Proxy + Grafana Anonymous Read-Only Viewer).
    - `docs/FEATURE_MAP.md`: bổ sung `F-16` (Guest Mode, Rate Limit `429` & FTUE Round 1), `F-17` (Trang `/meta` khớp API & PWA), `F-18` (Prod Subdomain Proxy & Grafana Anonymous Viewer).
- **Danh sách file đích danh:**
  - *Tạo mới:*
    - `ops/caddy/Caddyfile`
    - `compose.prod.yml`
    - `server/web/CorsConfig.java`
    - `tools/tests/test_prod_proxy.py`
  - *Sửa:*
    - `.env.example`
    - `backend/game-server/src/main/resources/application.yml` *(thêm `meowmeta.cors.allowed-origins`)*
    - `frontend/nginx.conf` *(inject `MEOWMETA_GRAFANA_URL`)*
    - `scripts/verify.sh`
    - `docs/GDD.md`
    - `docs/FEATURE_MAP.md`
- **Lệnh Fast Check:**
  ```bash
  docker compose -f docker-compose.yml -f compose.deploy.yml -f compose.prod.yml config -q \
    && (cd tools && ./.venv/bin/python -m pytest tests/test_prod_proxy.py) \
    && (cd backend && ./gradlew --console=plain :game-server:test --tests "*HealthEndpointIntegrationTest*")
  ```
  *(Sau khi xong `7-T4`, user tự chạy `./scripts/verify.sh --full < /dev/null` ngoài terminal cho cổng thoát toàn Phase 7.)*
- **Tiêu chí Pass/Fail đo được:**
  - [ ] `docker compose -f docker-compose.yml -f compose.deploy.yml -f compose.prod.yml config -q` exit `0`.
  - [ ] `tools/tests/test_prod_proxy.py` pass: chỉ duy nhất service `proxy` publish port `80`/`443`, `grafana` đặt đủ 4 biến Anonymous Read-Only Viewer (`GF_AUTH_ANONYMOUS_ENABLED=true`, `GF_AUTH_ANONYMOUS_ORG_ROLE=Viewer`, `GF_USERS_ALLOW_SIGN_UP=false`, `GF_USERS_ALLOW_ORG_CREATE=false`), và `ops/caddy/Caddyfile` định tuyến đủ 3 subdomain `play.`, `api.`, `grafana.`.
  - [ ] Smoke test cục bộ qua Caddy: request với `Host: grafana.<domain>` mở được dashboard **Meta Winrate** không cần login, và `POST /api/dashboards/db` trả `401`/`403` (khóa quyền sửa).
  - [ ] `docs/GDD.md` và `docs/FEATURE_MAP.md` (`F-16`, `F-17`, `F-18`) khớp 100% quyết định Q1–Q3 và code của `7-T1`–`7-T4`.
- **Commit đề xuất:** `feat(ops): add Caddy subdomain proxy, production compose overlay, and Phase 7 docs`

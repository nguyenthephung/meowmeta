# Phase 6 Tickets: Meta Analytics & Deploy
Trạng thái: **T1–T6 hoàn tất, READY TO MERGE** (chờ user đánh dấu Phase 6 `[x]` trong `docs/ROADMAP.md`; chi tiết cổng thoát và bảng đối soát tại `docs/tickets/HANDOFF.md`). Phạm vi theo `docs/ROADMAP.md` Phase 6: Kafka event pipeline, Prometheus + Grafana Meta Winrate Dashboard (Class, Subclass, Crafted Item), multi-stage Docker deploy. GDD chỉ có 1 dòng cho Phase 6 (mục 7.3), ROADMAP chưa có "Out of scope" và exit gate, `docs/FEATURE_MAP.md` chưa có flow Phase 6, nên T1 viết hợp đồng trước mọi code.
Không ticket nào đổi D1–D5, A1–A3, N1–N3, luật trận, `catalog/`, `catalog/schema/` hay REST trong `docs/API_CONTRACT.yaml`. `battle-engine` không đổi: event được dựng ở `game-server` sau khi trận đã chạy xong.
Thứ tự phụ thuộc: T1 → T2 → T3 → (T4 ∥ T5) → T6.
Viết tắt đường dẫn:
- `server/` = `backend/game-server/src/main/java/dev/meowmeta/server/`, `server-test/` = `backend/game-server/src/test/java/dev/meowmeta/server/`
- `analytics/` = `backend/meta-analytics/src/main/java/dev/meowmeta/analytics/`, `analytics-test/` = `backend/meta-analytics/src/test/java/dev/meowmeta/analytics/`

| # | Ticket | Subagent | Bị chặn bởi | Chạy song song được với |
|:-:|:--|:--|:--|:--|
| T1 | Hợp đồng Phase 6: event, metric, dashboard, topology deploy | `architect` | User trả lời Q1–Q5 | Không |
| T2 | Trận đấu ghi event `BattleRecorded` qua outbox lên Kafka | `engine-dev` | T1 | Không |
| T3 | Service `meta-analytics` đếm thắng / thua từ Kafka, xuất Prometheus | `engine-dev` | T2 | Không |
| T4 | Prometheus + Grafana Meta Winrate Dashboard (dev stack) | `engine-dev` | T3 | T5 |
| T5 | Multi-stage Docker deploy: 2 image backend, image web nginx, compose deploy | `engine-dev` + `ui-dev` | T3 | T4 |
| T6 | Cổng thoát Phase 6: chạy trọn stack deploy, đối soát số liệu, QA | `qa-slop-hunter` → `engine-dev` / `ui-dev` sửa lỗi | T4, T5 | Không |

**Song song trên 2 Git Worktree (T4 ∥ T5):** T4 chỉ sửa `docker-compose.yml` (thêm `prometheus`, `grafana`), `ops/prometheus/**`, `ops/grafana/**`, `tools/tests/test_grafana_dashboard.py`. T5 chỉ sửa `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `.dockerignore`, `compose.deploy.yml` (file overlay chạy cùng `-f docker-compose.yml`, không sửa file gốc), `.env.example`, `scripts/verify.sh`, `AGENTS.md`. Hai bộ file không giao nhau. Mỗi worktree chỉ tick checklist trong mục ticket của mình ở file này, nên merge không đụng dòng.

## Câu hỏi mở cho user (đã chốt mặc định)
Mỗi câu đã được user duyệt theo đề xuất mặc định và ghi vào `docs/GDD.md` mục 7.3 & `docs/ROADMAP.md`.
- [x] **Q1 — Consumer Kafka nằm ở đâu.** Đã chốt: module Gradle mới `backend/meta-analytics` (Spring Boot, chỉ actuator + Kafka consumer, không REST). Lý do: `game-server` vẫn là nơi duy nhất ghi Run; xóa consumer group offset là dựng lại toàn bộ metric từ topic mà không đụng game.
- [x] **Q2 — Trận nào được đếm.** Đã chốt: mỗi trận đếm 1 lần cho bên người chơi (bên trái, Run đang FIGHT). Bên ghost không đếm, vì ghost là snapshot cũ của 1 Run khác và Run đó đã được đếm ở trận của chính nó. Trận gặp BOT vẫn đếm, có label `opponent_kind` (`GHOST` / `BOT`) để dashboard lọc.
- [x] **Q3 — "Winrate theo Crafted Item" nghĩa là gì.** Đã chốt: trận được tính cho món ghép `X` khi `X` nằm trong lưới Balo lúc FIGHT (đúng loadout của ghost snapshot), nhiều bản `X` chỉ tính 1. Món vừa ghép sau trận (`crafted[]`) không tính cho trận đó. Winrate = `WIN / (WIN + LOSS + DRAW)`; `DRAW` tính là không thắng.
- [x] **Q4 — Đảm bảo giao nhận.** Đã chốt: transactional outbox trong Postgres (ghi cùng transaction với trận, như bản ghi Idempotency), relay gửi Kafka at-least-once, khóa message `battleId`. Consumer bỏ qua `battleId` đã đếm (in-memory state store cùng vòng đời counter Micrometer) để counter đúng kể cả khi relay gửi lại. Kafka sập thì `POST /battles` vẫn trả `201`, event chờ trong outbox.
- [x] **Q5 — "Out of scope" và exit gate của Phase 6 (đã ghi vào `docs/ROADMAP.md`).** Đã chốt Out of scope: deploy lên host / cloud thật (Kubernetes, Terraform, CD pipeline), tài khoản và đăng nhập, alert rule, màn analytics trong Angular, mọi thay đổi gameplay / catalog / REST. "Deploy" của Phase 6 là chạy trọn stack bằng image production trên máy local qua `docker compose`. Exit gate: `./scripts/verify.sh --full < /dev/null` exit 0; F-14 và F-15 pass trong Playwright với `0` console / page error; đối soát của T6 lệch `0`; `qa-slop-hunter` báo READY TO MERGE.

## [x] T1: Hợp đồng Phase 6: event, metric, dashboard, topology deploy
- **Subagent:** `architect`
- **Bị chặn bởi:** User trả lời Q1–Q5.
- **Làm gì:**
  - GDD mục 7.3: thay dòng Phase 6 bằng đặc tả đủ: event `BattleRecorded` v1 (field, kiểu, nguồn của từng field trong `BattleService`), topic `meowmeta.battle-recorded.v1`, khóa message, outbox, at-least-once và dedupe theo Q4.
  - Bảng metric: tên Prometheus, label và tập giá trị của label (`class_code` 4 giá trị, `subclass_code` 12 giá trị + `NONE` trước Round 5, `item_code` 26 món ghép, `outcome`, `opponent_kind`), công thức PromQL của 3 panel winrate, ngưỡng mẫu tối thiểu để panel không hiện winrate của 1–2 trận.
  - Topology deploy: các service, image, cổng public (chỉ web nginx và Grafana), biến môi trường, secret lấy từ `.env` (không nằm trong image), healthcheck, thứ tự khởi động.
  - JSON Schema của event trong `docs/events/` kèm fixture hợp lệ / không hợp lệ.
  - `docs/STATECHART.md` mục 6 mới: vòng đời 1 dòng outbox (`PENDING` → `PUBLISHED`, gửi lỗi giữ `PENDING`).
  - `docs/FEATURE_MAP.md`: F-14 "Stack deploy chơi được" (mở web qua nginx, chơi 1 trận, mở deep link `/replays/<battleId>`) và F-15 "Meta Winrate Dashboard" (Grafana hiện 3 panel, số khớp các trận vừa chơi).
  - `AGENTS.md`: thêm `docs/events/` vào "Authoritative Docs" và `backend/meta-analytics/`, `ops/` vào "Monorepo Boundaries" (giữ `< 80` dòng). `.kiro/agents/engine-dev.md` và bản mirror `.agents/agents/engine-dev.md`: thêm 2 thư mục đó vào phạm vi.
- **File dự kiến:** `docs/GDD.md`, `docs/STATECHART.md`, `docs/FEATURE_MAP.md`, `docs/events/battle-recorded.v1.schema.json`, `docs/events/fixtures/{valid,invalid}/*.json`, `AGENTS.md`, `.kiro/agents/engine-dev.md`, `.agents/agents/engine-dev.md`, `docs/tickets/phase-6.md`
- **Commit:** `docs(phase-6): specify battle analytics events, winrate metrics and deploy topology`

Tiêu chí pass:
- [x] `./scripts/verify.sh --full` exit 0 (Mermaid mục 6 render được, agent mirror khớp, `AGENTS.md < 80` dòng).
- [x] Mỗi field của `BattleRecorded` ghi rõ nguồn dữ liệu đang có ở server, không field nào cần đổi `battle-engine` hay REST.
- [x] Mỗi metric và label trong bảng metric được ít nhất 1 panel của F-15 dùng; không label nào có tập giá trị mở (không `runId`, không `battleId`).
- [x] User duyệt GDD 7.3 mới, F-14, F-15 và sửa ROADMAP theo Q5.

## [x] T2: Trận đấu ghi event `BattleRecorded` qua outbox lên Kafka
- **Subagent:** `engine-dev`
- **Bị chặn bởi:** T1
- **Làm gì:**
  - Thêm Kafka (KRaft, 1 broker) vào `docker-compose.yml`, cổng qua biến `MEOWMETA_KAFKA_PORT` giống Postgres / Redis.
  - Flyway `V7`: bảng outbox. `BattleService` ghi 1 dòng outbox cùng transaction với trận. `POST /battles` gửi lại cùng `Idempotency-Key` trả response đã lưu và không ghi dòng mới.
  - Relay gửi dòng `PENDING` lên topic theo T1, khóa `battleId`, rồi đánh dấu `PUBLISHED`. Nhiều instance dùng `FOR UPDATE SKIP LOCKED`. Payload dựng thành record có kiểu (brand `BattleId`, `RunId`, enum Class / outcome), không ghép chuỗi JSON tay.
  - Kiểm tên starter Kafka của Spring Boot 4 và artifact Testcontainers Kafka bằng context7 trước khi thêm vào `libs.versions.toml`.
  - Python test validate fixture của `docs/events/` theo schema.
- **File dự kiến:** `docker-compose.yml`, `backend/gradle/libs.versions.toml`, `backend/game-server/build.gradle.kts`, `backend/game-server/src/main/resources/application.yml`, `backend/game-server/src/main/resources/db/migration/V7__analytics_outbox.sql`, `server/analytics/{BattleRecorded,AnalyticsOutbox,OutboxRelay}.java`, `server/battle/BattleService.java`, `server-test/analytics/OutboxRelayIntegrationTest.java`, `server-test/TestContainersConfiguration.java`, `tools/tests/test_event_contract.py`
- **Commit:**
  1. `feat(game-server): write a BattleRecorded event to an outbox in the battle transaction`
  2. `feat(game-server): relay outbox events to Kafka`

Tiêu chí pass:
- [x] Testcontainers (Postgres + Kafka): 1 `POST /battles` sinh đúng 1 record trên topic, khóa = `battleId`, payload bằng fixture của T1 sau khi thay field động.
- [x] Gửi lại `POST /battles` cùng `Idempotency-Key`: topic vẫn đúng 1 record cho `battleId` đó.
- [x] Kafka dừng: `POST /battles` vẫn `201`, dòng outbox ở `PENDING`; Kafka chạy lại thì dòng thành `PUBLISHED` và record xuất hiện.
- [x] Mọi test cũ của `game-server` vẫn pass; `battle-engine` không đổi file nào (`git diff --stat backend/battle-engine` rỗng).
- [x] `./scripts/verify.sh` exit 0.

## [x] T3: Service `meta-analytics` đếm thắng / thua từ Kafka, xuất Prometheus
- **Subagent:** `engine-dev`
- **Bị chặn bởi:** T2
- **Làm gì:**
  - Module `backend/meta-analytics` (theo Q1): consumer topic `meowmeta.battle-recorded.v1`, parse payload thành record ở biên, tăng counter Micrometer đúng bảng metric của T1, dedupe theo `battleId` (Q4).
  - Payload không đúng schema: không tăng counter thắng / thua, tăng `meowmeta_analytics_rejected_total`, đẩy sang dead-letter topic, consumer chạy tiếp.
  - Actuator chỉ mở `health` và `prometheus`.
  - Thêm `:meta-analytics:test` vào `verify_backend` trong `scripts/verify.sh`.
- **File dự kiến:** `backend/settings.gradle.kts`, `backend/meta-analytics/build.gradle.kts`, `backend/gradle/libs.versions.toml`, `analytics/{MetaAnalyticsApplication,BattleRecordedListener,WinrateCounters}.java`, `backend/meta-analytics/src/main/resources/application.yml`, `analytics-test/WinrateCountersIntegrationTest.java`, `scripts/verify.sh`
- **Commit:** `feat(meta-analytics): count battle outcomes per class, subclass and crafted item from Kafka`

Tiêu chí pass:
- [x] Testcontainers Kafka: gửi các fixture hợp lệ của T1 → `/actuator/prometheus` có đúng giá trị counter theo từng `class_code`, `subclass_code`, `item_code`, `outcome`.
- [x] Gửi 2 lần cùng `battleId` → counter chỉ tăng 1.
- [x] Gửi fixture không hợp lệ → counter thắng / thua không đổi, `meowmeta_analytics_rejected_total` tăng 1, record nằm ở dead-letter topic, record hợp lệ gửi sau vẫn được đếm.
- [x] `./scripts/verify.sh` exit 0 và log có dòng chạy `:meta-analytics:test`.

## [x] T4: Prometheus + Grafana Meta Winrate Dashboard (dev stack)
- **Subagent:** `engine-dev`
- **Bị chặn bởi:** T3
- **Chạy song song với:** T5 (worktree riêng, file không giao nhau).
- **Làm gì:**
  - Thêm `prometheus` (scrape `meta-analytics`) và `grafana` vào `docker-compose.yml`. Grafana provision sẵn datasource và dashboard từ file, không tạo tay qua UI.
  - Dashboard "Meta Winrate": panel winrate theo Class, theo Subclass, theo Crafted Item, kèm số trận của mỗi dòng và ngưỡng mẫu tối thiểu theo T1; biến lọc `opponent_kind`.
  - Python test đọc JSON dashboard: mọi PromQL chỉ dùng metric và label có trong bảng metric của T1, đủ 3 panel winrate.
- **File dự kiến:** `docker-compose.yml`, `ops/prometheus/prometheus.yml`, `ops/grafana/provisioning/datasources/prometheus.yml`, `ops/grafana/provisioning/dashboards/meowmeta.yml`, `ops/grafana/dashboards/meta-winrate.json`, `tools/tests/test_grafana_dashboard.py`
- **Commit:** `feat(ops): provision Prometheus and the Grafana Meta Winrate dashboard`

Tiêu chí pass:
- [x] `./scripts/verify.sh` exit 0 (`docker compose config -q` và pytest dashboard pass).
- [x] Trên dev stack (`docker compose up -d`, `bootRun` cả 2 service), chơi 3 trận bằng UI: `GET /api/v1/query?query=sum(meowmeta_battles_total)` của Prometheus trả `3`.
- [x] F-15 trong Playwright MCP: cả 3 panel có dữ liệu, số trận theo Class khớp 3 trận vừa chơi, `0` console / page error, có ảnh chụp.

## [x] T5: Multi-stage Docker deploy: 2 image backend, image web nginx, compose deploy
- **Subagent:** `engine-dev` (image backend, compose, verify) + `ui-dev` (image web, nginx)
- **Bị chặn bởi:** T3
- **Chạy song song với:** T4 (worktree riêng, file không giao nhau).
- **Làm gì:**
  - `backend/Dockerfile` multi-stage: stage build JDK 21 chạy `bootJar` cho `game-server` và `meta-analytics`; stage runtime JRE 21, user không phải root, copy `catalog/` và đặt `MEOWMETA_CATALOG_DIR`, healthcheck qua actuator. 1 Dockerfile, 2 target.
  - `frontend/Dockerfile` multi-stage: stage Node 22 chạy `npm ci` + `npm run build`; stage nginx phục vụ `dist`, proxy `/api` sang `game-server`, fallback SPA để deep link `/replays/<battleId>` mở được.
  - `compose.deploy.yml` là overlay chạy cùng `docker-compose.yml`: thêm `game-server`, `meta-analytics`, `web` dùng image build từ 2 Dockerfile trên; chỉ `web` và `grafana` mở cổng ra host; mật khẩu lấy từ `.env` (mẫu ở `.env.example`). Profile `e2e` không bật ở deploy.
  - `scripts/verify.sh`: thêm `docker compose -f docker-compose.yml -f compose.deploy.yml config -q`. `AGENTS.md`: thêm lệnh chạy stack deploy.
- **File dự kiến:** `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `.dockerignore`, `compose.deploy.yml`, `.env.example`, `scripts/verify.sh`, `AGENTS.md`
- **Commit:**
  1. `build(docker): add multi-stage images for game-server and meta-analytics`
  2. `build(frontend): serve the production build from nginx in a deploy compose overlay`

Tiêu chí pass:
- [x] `./scripts/verify.sh` exit 0, log có bước kiểm compose deploy.
- [x] `docker compose -f docker-compose.yml -f compose.deploy.yml up -d --build` xong thì `docker compose ps` báo mọi service `healthy`.
- [x] `docker inspect` của 3 image: `Config.User` khác rỗng và khác `root`; image runtime không chứa JDK, Gradle hay `node_modules`.
- [x] `POST /api/test-fixtures/runs` qua cổng web trả `404` (profile `e2e` tắt).
- [x] F-14 trong Playwright MCP trên cổng web: chơi 1 trận tới `round-result`, mở `/replays/<battleId>` trong context mới, `0` console / page error, có ảnh chụp.

## [x] T6: Cổng thoát Phase 6: chạy trọn stack deploy, đối soát số liệu, QA
- **Subagent:** `qa-slop-hunter` chạy cổng và báo lỗi; `engine-dev` / `ui-dev` sửa lỗi được báo.
- **Bị chặn bởi:** T4, T5
- **Làm gì:**
  - Dựng stack deploy (T5) có Prometheus + Grafana (T4). Chạy `npm run e2e` (F-08) trỏ vào cổng web cho tới hết 1 Run.
  - Đối soát: số trận theo `class_code` × `outcome` trong Prometheus bằng số dòng tương ứng của bảng `battles` join `runs` trong Postgres (qua MCP `postgres`), theo đúng luật đếm Q2.
  - Đi F-14, F-15 và F-00 → F-13 hiện có trên stack deploy; chạy `/unslop` và `/no-comments` trên diff Phase 6; ghi kết quả vào `docs/tickets/HANDOFF.md`.
- **File dự kiến:** `docs/tickets/phase-6.md`, `docs/tickets/HANDOFF.md`, và file của lỗi được báo (nếu có).
- **Commit:** `docs(tickets): record the Phase 6 exit run and metric reconciliation` (cộng `fix(<scope>): ...` riêng cho từng lỗi nếu có).

Tiêu chí pass:
- [x] `./scripts/verify.sh --full < /dev/null` exit 0.
- [x] `npm run e2e` pass trên stack deploy.
- [x] Đối soát Prometheus ↔ Postgres lệch `0` ở mọi cặp `class_code` × `outcome`.
- [x] F-14, F-15 pass với `0` console / page error, có ảnh chụp và tóm tắt console.
- [x] `qa-slop-hunter` báo READY TO MERGE.
## [ACTIVE] Phase 6.5: Core Balance, Economy & Discovery UX (Pre-Production)
Output:
- **Economy & Roll Overhaul (`6.5-T1`):** Escalating per-round Roll cost, tightened Interest/On-Sale caps (fix >50g late-game inflation), independent Bag roll probabilities by Round, tuned `LEGENDARY`/`GODLY` shop odds matching current `shopEligible` pool.
- **Late-Game Pacing & 80-Item Audit (`6.5-T2`):** Two-slope Hero HP curve + shifted `fatigue.startTick` (target 18–28s late fights), decouple `HASTE` from Stamina regen & cap speed, add Stamina cost to high-damage 0-Stamina items, fix `BELUGA`/`TYCOON_BELUGA` & Round 15 `TECH` dominance, verified via Balance Simulator.
- **Discovery & Clarity UX (`6.5-T3`):** Selective Star display on hover/drag (synced with 1-link `Star Idempotency`), hidden undiscovered recipe ingredients (`??? + ??? → ???`) with drag-time glowing craft hints, 4-stage Round Result reveal for Trophy/Heart updates.
- **Verification (`6.5-T4`):** Balance Simulator KPI pass + Grafana local verification + updated `GDD.md` & `BALANCE_NOTES.md`.
Exit gate: `./scripts/verify.sh --full` xanh, Balance KPI đạt chuẩn trên cả 4 Class.

## [ ] Phase 7: Launch Hardening, Bot Army, In-Game `/meta` & PWA
Output: Guest Mode (zero-login entry on `play.<domain>`), Redis/Bucket4j Rate Limiting (429 RFC 9457), Bot Ghost Seeder (60–100 snapshots across 4 Classes, Rounds 1–18 built on Phase 6.5 balance), FTUE 3-step coach marks on Round 1, in-game pixel `/meta` page (with external link to `grafana.<domain>`), PWA (`@angular/pwa` + pixel icons), HTTPS subdomain deploy (`play.`, `api.`, `grafana.`).
Exit gate: Tag `v1.0-live`.
Out of scope: Marketing landing page (built separately in Phase 8B), Android APK.

## [ ] Phase 7.5 (Post-Launch / v1.2): Gameplay Depth Expansion
Output: 3-context Gem Socketing (Weapon / Armor / Bag sockets with tiered gem crafting), reactive Potion Chain triggers, mid-run "Hàng Hiếm Dì Tư" Augments (Round 3 & 8), and counterplay expansions driven by live Grafana telemetry.

## [ ] Phase 8: CI/CD, Desktop Releases, Engineering Docs & Cinematic Landing Page
Output:
- **8A (Core Repo):** GitHub Actions CI (`./scripts/verify.sh`), Playwright demo recorder (`tools/record_demo.mjs` → `demo-raw.webm` + `demo-preview.gif`), Tauri v2 desktop wrapper + Release workflow (`.dmg`/`.exe`), flagship `README.md`, `docs/ARCHITECTURE.md`, `docs/PORTFOLIO_KIT.md`.
- **8B (Separate `landing/` project on `<domain>`):** Cinematic showcase website linking to `play.<domain>`, GitHub Releases downloads, `grafana.<domain>`, and GitHub repo.
Exit gate: Tag `v1.1-showcase`.
# MeowMeta — Portfolio & Showcase Kit

Tài liệu này tổng hợp 3 học liệu showcase dựa **100% trên số liệu đo thực nghiệm từ repository MeowMeta**:
1. Bullet CV chuẩn ATS song ngữ **EN & VN**.
2. Kịch bản video demo **60–90 giây** khớp cảnh quay của `tools/record_demo.mjs`.
3. Bản nháp **Engineering Case Study (tiếng Việt)**.

---

## 1. ATS-Ready CV Bullets (Bilingual EN & VN)

### English Version

- **MeowMeta — Async PvP 2D Backpack Auto-Battler** | *Java 21, Spring Boot 4, PostgreSQL, Redis/Redisson, Kafka, Prometheus/Grafana, Angular 21*
  - Engineered a **pure Java 21 deterministic fixed-point tick combat engine** (`100ms/tick`, `MAX_TICKS = 600`, zero Spring/JPA imports, zero `float`/`double`), enforced by **4 ArchUnit rules** and verified with **838 automated tests** (`0` failures), including **17 `jqwik` property-based tests** across **6** core combat/grid/crafting invariants.
  - Designed a **data-driven game catalog** validated by JSON Schema powering **96 item definitions** (`54` shop-eligible items, `30` crafted recipe outputs, `12` subclass relics), **30 crafting recipes**, **9 bags**, **4 classes**, and **12 subclasses** across a `7×9` polyomino backpack grid with live star-synergy (`★`) evaluation.
  - Built a **Spring Boot 4 game server** (`18` OpenAPI 3.1 contract-first endpoints, `10` Flyway migrations) with **Redisson distributed per-run locks** (`409 RUN_LOCKED`), transactional `Idempotency-Key` protection, and **3-tier Redis token-bucket rate limiting** (`10/180/60 req/min`, RFC 9457 `429`).
  - Implemented **async PvP Ghost Matchmaking** featuring a board Quality Gate (`>= 2` grid items & minimum gold curve), `balance_version` isolation (`6.5`), deterministic 3-tier fallback matching, and an idempotent **72-bot ghost seeder** (`4` classes × `18` rounds) backed by the live engine.
  - Decoupled meta analytics using a **PostgreSQL Transactional Outbox** (`500ms` batch relay) → **Kafka** (`battle-recorded.v1` + DLT) → standalone **`meta-analytics` consumer** exporting deduplicated Micrometer counters to **Prometheus & Grafana**, alongside an **Angular 21 PWA** (`85` unit specs, `36` Playwright E2E specs, `8` custom ESLint rules) and a **4-job parallel GitHub Actions CI** pipeline.

### Phiên bản Tiếng Việt

- **MeowMeta — Game Auto-Battler PvP Bất Đồng Bộ Xếp Balo 2D** | *Java 21, Spring Boot 4, PostgreSQL, Redis/Redisson, Kafka, Prometheus/Grafana, Angular 21*
  - Thiết kế và triển khai **engine giao tranh thuần Java 21 tất định dùng số nguyên dấu phẩy tĩnh** (`100ms/tick`, tối đa `600` tick, `0` phụ thuộc Spring/JPA, `0` `float`/`double`), bảo vệ tự động bằng **4 luật ArchUnit** và kiểm chứng bởi **838 test tự động** (`0` lỗi), gồm **17 property test `jqwik`** cho **6 bất biến lõi**.
  - Xây dựng hệ thống **catalog hướng dữ liệu** chuẩn JSON Schema gồm **96 định nghĩa vật phẩm** (`54` món mở bán shop, `30` thành phẩm ghép công thức, `12` di vật Subclass), **30 công thức ghép**, **9 loại túi**, **4 Class** và **12 Subclass** trên lưới polyomino `7×9` kèm tính toán sao cộng hưởng (`★`) trực tiếp.
  - Phát triển **Spring Boot 4 game-server** (`18` endpoint chuẩn OpenAPI 3.1 contract-first, `10` Flyway migration) tích hợp **khóa phân tán Redisson theo từng Run** (`409 RUN_LOCKED`), cơ chế `Idempotency-Key` trong cùng transaction và **Redis token-bucket Rate Limit 3 tầng** (`10/180/60 req/phút`, chuẩn RFC 9457 `429`).
  - Xây dựng hệ thống **Async PvP Ghost Matchmaking** có cổng lọc chất lượng đội hình (`>= 2` món trên lưới & ngưỡng giá vàng theo round), tách pool theo `balance_version = 6.5`, ghép 3 tầng tất định và bộ seed **72 Bot Ghost** (`4` Class × `18` Round) idempotent chạy trực tiếp trên `battle-engine`.
  - Tách luồng phân tích Meta bằng **PostgreSQL Transactional Outbox** → **Kafka** (`battle-recorded.v1` + DLT) → service **`meta-analytics`** độc lập xuất metric Micrometer sang **Prometheus & Grafana**, đi kèm **Angular 21 PWA** (`85` file unit test, `36` file Playwright E2E, `8` luật ESLint `meow/*`) và **GitHub Actions CI 4 job song song**.

---

## 2. Demo Video Script (60–90 Seconds)

Kịch bản khớp trực tiếp 4 cảnh quay tự động của [`tools/record_demo.mjs`](../tools/record_demo.mjs) (viewport `1280×720`, không dùng cảnh dựng giả):

| Timeline | Scene (`tools/record_demo.mjs`) | On-Screen Action | Voiceover / Subtitle Script |
| :--- | :--- | :--- | :--- |
| **0:00 – 0:15** | **Scene 1: Class Select** (`play.meowmeta.thephung.io.vn`) | Lướt nhanh 4 Class (`CHAOS`, `RICH`, `EMO`, `TECH`), chọn `CHAOS`, bấm `VÀO CHỢ NGAY!`, đóng nhanh FTUE. | *"MeowMeta là game auto-battler xếp balo 2D PvP bất đồng bộ: vào chơi ngay không cần đăng nhập, với 4 Class, 12 Subclass và 96 vật phẩm định nghĩa hoàn toàn bằng JSON Schema."* |
| **0:15 – 0:40** | **Scene 2: Shop & `7×9` Backpack** | Mua vật phẩm, kéo thả lên lưới `7×9`, nhấn `R` xoay polyomino `90°`, rê để làm sáng ô Sao `★` cộng hưởng và hiện tia nối Recipe ghép đồ. | *"Mọi thao tác mua, xoay và xếp polyomino trên lưới 7×9 đều được khóa theo từng Run bằng Redisson Lock và bảo vệ Idempotency-Key. Ô Sao sáng live và tia nối Recipe giúp người chơi tự khám phá 30 công thức ghép."* |
| **0:40 – 1:05** | **Scene 3: Deterministic Battle & Combat Log** | Bấm `ĐÁNH!` (đếm ngược 3s), bật tốc độ `2x` xem VFX giao tranh, màn `round-result` hiện kết quả, mở `round-result-log` xem breakdown. | *"Trận đấu chạy trên engine thuần Java 21 tất định 100ms mỗi tick, không dùng số thực float/double và được kiểm chứng bằng 838 test cùng 17 jqwik property test. Kết quả lưu kèm replay chia sẻ được."* |
| **1:05 – 1:25** | **Scene 4: Live Meta & Architecture Close** | Mở `/meta` xem bảng Winrate Class/Subclass/Crafted Item, chuyển nhanh sang Grafana (`grafana.meowmeta.thephung.io.vn`) và GitHub CI badge. | *"Sau mỗi trận, sự kiện đi qua PostgreSQL Outbox, Kafka và service meta-analytics độc lập sang Prometheus & Grafana để theo dõi meta trực tiếp. Trải nghiệm ngay tại meowmeta.thephung.io.vn."* |

---

## 3. Engineering Case Study (Tiếng Việt)

### Bối cảnh & Bài toán

Xây dựng một game **Async PvP Backpack Auto-Battler** chạy thật trên web đặt ra 4 thách thức kỹ thuật đồng thời — không chỉ ở giao diện mà ở tầng hệ thống phân tán và độ tin cậy logic:
1. **Tính tất định tuyệt đối của combat:** Một trận đấu cần có thể phát lại (replay) giống hệt nhau đến từng sự kiện giữa backend và frontend, không bị sai số dấu phẩy động hay lệ thuộc đồng hồ hệ thống.
2. **Toàn vẹn dữ liệu dưới thao tác dày đặc:** Người chơi thao tác mua/bán/roll/xếp đồ liên tục; double-click, retry mạng hoặc spam request (trên mô hình Guest Mode không cần tài khoản) không được phép làm lệch vàng hay sinh giao dịch trùng.
3. **Chất lượng ghép trận bất đồng bộ (Async PvP):** Người chơi ở mọi Round (kể cả Survival Mode Round 11–18) cần gặp đối thủ hợp lệ cùng phiên bản cân bằng, không gặp bàn trống rác hay chờ người chơi online.
4. **Quan sát meta thời gian thực không ảnh hưởng luồng chơi:** Thống kê tỷ lệ thắng theo Class, Subclass và đồ ghép phải tách khỏi luồng REST gameplay và không mất sự kiện khi Kafka gặp sự cố tạm thời.

### 5 Quyết định Kỹ thuật Cốt lõi

1. **Tách `battle-engine` thuần Java 21 và khóa cứng bằng ArchUnit + jqwik**
   - Toàn bộ mô phỏng lưới `7×9`, xoay polyomino, giải Sao `★`, ghép công thức và vòng tick `100ms` (`MAX_TICKS = 600`) nằm trong module `backend/battle-engine` dùng hoàn toàn số nguyên dấu phẩy tĩnh (milli-stamina, permille) và `SeededRng`.
   - 4 luật ArchUnit (`EngineArchitectureRules`) cấm tuyệt đối Spring/JPA, `float`/`double`, `Math.random`/`java.util.Random` và wall-clock; kết hợp 17 property test `jqwik` chứng minh 6 bất biến quan trọng.

2. **Chuỗi phòng thủ 3 lớp cho mọi mutation: Rate Limit → Per-Run Lock → Transactional Idempotency**
   - `RateLimitFilter` dùng Redisson `RRateLimiter` chia 3 bucket (`10` tạo run, `180` mutation, `60` đọc công khai mỗi phút), vượt ngưỡng trả `429` chuẩn RFC 9457 kèm `Retry-After: 60`.
   - `RunLock` lấy Redisson `RLock` không chờ (`tryLock`), trả ngay `409 RUN_LOCKED` khi xung đột.
   - `RunMutations` + `IdempotencyStore` xác thực `X-Guest-Id` và ghi nhận `Idempotency-Key` trong cùng một PostgreSQL transaction.

3. **Ghost Matchmaking có Quality Gate, `balance_version` và 72 Bot Ghost**
   - `GhostSanityGate` chặn bàn rác trước khi vào pool (tối thiểu `2` món trên lưới và tổng giá catalog `>= min(6 + 3*(round - 1), 42)` vàng).
   - `GhostMatchmaker` lọc theo `balance_version = 6.5` và tìm đối thủ theo 3 tầng (`round` hiện tại lệch `<= 1` cúp → cùng `round` → `round ± 1`) bằng `SeededRng`, rơi về `BotGhostFactory` khi rỗng.
   - `BotArmySeeder` sinh idempotent `72` Bot Ghost (`4` Class × `18` Round) trực tiếp bằng `battle-engine`, giải quyết triệt để bài toán cold-start.

4. **Transactional Outbox → Kafka → `meta-analytics` độc lập → Prometheus/Grafana**
   - `BattleService` ghi sự kiện `BattleRecorded` vào bảng `analytics_outbox` (`V7__analytics_outbox.sql`) ngay trong transaction lưu kết quả trận đấu.
   - `OutboxRelay` quét theo lô `50` bản ghi mỗi `500ms` đẩy lên Kafka `meowmeta.battle-recorded.v1`; bản ghi lỗi được `BattleRecordedListener` đẩy sang Dead-Letter Topic `meowmeta.battle-recorded.v1.dlt`.
   - Service `backend/meta-analytics` không mở game REST, chỉ khử trùng lặp theo `battleId` và xuất counter Micrometer (`meowmeta.battles`, `meowmeta.crafted.item.battles`) cho Prometheus và Grafana (chế độ Anonymous Read-Only Viewer).

5. **Hợp đồng dữ liệu một nguồn sự thật (Schema-First & Contract-First)**
   - Toàn bộ `96` định nghĩa vật phẩm, `30` công thức, `9` túi, `4` Class và `12` Subclass được kiểm tra qua `catalog/schema/` (`tools/validate_catalog.py`).
   - `docs/API_CONTRACT.yaml` (`18` endpoints) được lint bằng Redocly và tự động sinh DTO TypeScript (`npm run gen:api`); CI fail ngay nếu mã sinh bị lệch.
   - Frontend Angular 21 bổ sung `8` luật ESLint tùy biến (`meow/*`) ngăn timer tự phát trong màn battle, chặn native drag không chính xác trên lưới 2D và cô lập Canvas VFX / Web Audio đúng ranh giới.

### Kết quả Kiểm chứng Thực nghiệm

| Hạng mục kiểm chứng | Kết quả đo thực tế |
| :--- | :--- |
| `battle-engine` (JUnit 5 + ArchUnit + jqwik) | **838 tests passed** (`0` failed, `95.09s` trên `44` suites, gồm **17** `@Property` jqwik) |
| `game-server` (Testcontainers PostgreSQL + Redis + Kafka) | **5 integration tests passed** (`0` failed, `15.95s`) |
| `meta-analytics` (Kafka consumer + Micrometer) | **6 integration tests passed** (`0` failed, `8.27s` trên `2` suites) |
| Frontend Angular 21 | **85** unit test specs + **36** Playwright E2E specs + **8** custom ESLint rules |
| Dữ liệu & Hạ tầng | **96** items (`54` shop + `30` crafted + `12` relics), **30** recipes, **10** Flyway migrations, **72** seeded bot ghosts, **4-job** GitHub Actions CI |
| Triển khai công khai | Kiến trúc 4 subdomain (`meowmeta.thephung.io.vn`, `play.`, `api.`, `grafana.`) qua Caddy 2 + Docker Compose |

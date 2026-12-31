# Phase 6.5 Tickets: Core Balance, Economy, Polyomino Expansion & Discovery UX

> **Tài liệu thiết kế gốc:** [`docs/DESIGN_PHASE_6.5.md`](../DESIGN_PHASE_6.5.md)
> **Quyết định đã chốt:** `1A` (Lãi suất độc quyền `RICH`), `2A` (`BLIND` tiêu hao `1` stack khi né trượt; `HASTE`/`COLD` tách khỏi Stamina), `3A` (Sổ Công Thức ẩn tiến bộ), `4A` (Armor Interlock để sang Phase 7.5), `5A` (Flyway `V8` cột `paid_shop_rolls`), và mở rộng **+12 món Polyomino phi chữ nhật** (`80 → 92 món cốt lõi`, `26 → 30 công thức`, `12 Thánh Vật`).
>
> **Ràng buộc bất biến (bắt buộc giữ xanh ở mọi ticket):**
> - `battle-engine`: Pure Java 21, fixed-point integer, `SeededRng`, zero `float`/`double`, zero Spring/JPA, ArchUnit + 6 `jqwik` properties xanh.
> - `frontend`: Angular 21 Standalone + Signals + OnPush, tuân thủ `R1–R6`, `N3` (không timer/`effect()`/WAAPI trong `app/arena/`), ESLint `meow/*` xanh, bảng màu Endesga 32, tôn trọng `prefers-reduced-motion: reduce`.
> - **Art Gate cho 12 món mới (trước khi chạy `verify.sh` của `6.5-T2`):** User cung cấp ảnh gốc `raw-assets/` và chạy `tools/pixelize.py` sinh đủ 12 sprite `<CODE>.png` vào `frontend/public/assets/sprites/` đúng kích thước bounding box `W×H` (vì `tools/tests/test_sprites.py` bắt buộc mỗi mục trong `catalog/items.json` có file PNG đúng cỡ).

## Bảng Phân Công & Thứ Tự Thực Thi

Khuyến nghị chạy tuần tự **`6.5-T1 → 6.5-T2 → 6.5-T3 → 6.5-T4`** (tránh xung đột trên `catalog/rules.json` và `catalog/schema/rules.schema.json`).

| Ticket | Phạm vi | Model (Antigravity Pro) | Subagent | Phụ thuộc |
| :-: | :--- | :---: | :---: | :--- |
| **`6.5-T1`** | Backend Kinh tế, Giá Roll leo thang & Tỉ lệ Roll Balo/Món độc lập | **Carbon** *(dự phòng: Helium)* | `engine-dev` | — |
| **`6.5-T2`** | Engine Nhịp trận, Cân bằng 80 món + 12 món Polyomino & Balance Simulator | **Neon** *(dự phòng: Carbon)* | `engine-dev` | `6.5-T1` + 12 sprite mới |
| **`6.5-T3`** | Frontend UX: Sao chọn lọc, Ghép đồ Tự khám phá, Staged Reveal & UI 92 món | **Neon** *(dự phòng: Carbon)* | `ui-dev` | `6.5-T1`, `6.5-T2` |
| **`6.5-T4`** | Verify toàn hệ thống, Đối soát Grafana Local, Dọn Slop & Đồng bộ Docs | **Helium** *(dự phòng: Hydrogen / Neon)* | `qa-slop-hunter` + `architect` | `6.5-T1`, `6.5-T2`, `6.5-T3` |

---

## [x] `6.5-T1`: Backend Kinh tế, Giá Roll Leo Thang & Tỉ lệ Roll Balo/Món Độc Lập

- **Model giao:** **Carbon** *(dự phòng: Helium)* · **Subagent:** `engine-dev`
- **Phụ thuộc:** Không (chạy đầu tiên).
- **Mục tiêu:** Chấm dứt lạm phát vàng (`>50g` → `<10–15g` non-`RICH`, `25–39g` `RICH`), tách riêng tỉ lệ Roll Túi theo Round, và đưa tỉ lệ `LEGENDARY`/`GODLY` về đúng nhịp chiến thuật.

### Công thức & Bảng số liệu chốt cứng
1. **`catalog/rules.json` (`economy` & `shop`):**
   - `economy.roundGold`: `{ "base": 6, "roundCap": 4 }` (`7g` R1, `8g` R2, `9g` R3, `10g` R4–18).
   - `economy.interest`: `{ "goldPerStep": 10, "cap": 0, "classCap": { "RICH": 3 } }` (`1A`: chỉ `RICH` nhận lãi `+1g / 10g`, tối đa `+3g` ở `30g`).
   - `economy.streakGold` & `economy.freeRoll`: giữ nguyên (`2–3`: `+1g`, `4+`: `+2g`, `3` thua: `+1` free roll).
   - `economy.rollCost`: `{ "base": 2, "step": 1, "cap": 6 }` → `cost(paidShopRolls) = min(cap, base + paidShopRolls * step)` (`2g, 3g, 4g, 5g, 6g`). Reset `paidShopRolls = 0` khi sang Round mới; Roll bằng `freeRolls` trừ `0g` và **không** tăng `paidShopRolls` (`5A`).
   - `shop`:
     - `baseOnSalePermille`: `100`, `onSaleCapPermille`: `400` (`40%`).
     - Bậc Round (5 tier: `1–2`, `3–4`, `5–7`, `8–11`, `12–18`):
       - `bagChancePermille`: `220`, `200`, `160`, `120`, `80`.
       - `bagRarityWeights` (`COMMON : RARE`): `90:10`, `80:20`, `70:30`, `60:40`, `55:45`.
       - `itemRarityWeights` (`COMMON : RARE : EPIC : LEGENDARY : GODLY`):
         - R1–2: `82 : 18 : 0 : 0 : 0`
         - R3–4: `58 : 34 : 8 : 0 : 0`
         - R5–7: `40 : 38 : 19 : 3 : 0`
         - R8–11: `26 : 35 : 29 : 8 : 2`
         - R12–18: `16 : 30 : 36 : 13 : 5`
2. **`ShopRoller.java` (`DRAWS_PER_SLOT = 4`):**
   - Mỗi ô không Reserve rút đúng 4 lần từ `SeededRng(subSeed(1, round, shopRolls))`: (1) `kindDraw = rng.below(1000) < bagChancePermille` (nếu còn Túi chưa thuộc tập loại trừ `E`, ngược lại rơi sang Món), (2) `rarityDraw`, (3) `codeDraw`, (4) `saleDraw < min(onSaleCapPermille, baseOnSalePermille + onSaleBonus)` & `onSaleEligible`.
   - Giữ bất biến 5 ô đôi một khác mã (kể cả ô Reserve).
3. **Flyway `V8__paid_shop_rolls.sql`:**
   - `ALTER TABLE runs ADD COLUMN paid_shop_rolls INTEGER NOT NULL DEFAULT 0 CHECK (paid_shop_rolls >= 0);`

### Danh sách file dự kiến
- `catalog/schema/rules.schema.json`, `catalog/rules.json`, `catalog/schema/fixtures/valid/rules.json`
- `backend/battle-engine/src/main/java/dev/meowmeta/engine/catalog/{Rules,EconomyRule,ShopRule,CatalogLoader}.java`
- `backend/game-server/src/main/resources/db/migration/V8__paid_shop_rolls.sql`
- `backend/game-server/src/main/java/dev/meowmeta/server/run/{Run,RoundProgression,RunRepository,RunStateMapper}.java`
- `backend/game-server/src/main/java/dev/meowmeta/server/shop/{ShopRoller,ShopService}.java`
- `docs/API_CONTRACT.yaml` *(chỉ cập nhật mô tả `ShopState.rollCost`, `RoundIncome`)* + `frontend/src/app/api/generated/**` *(chạy `npm run gen:api`)*
- Tests: `CatalogLoaderTest.java`, `CatalogInvariantsTest.java`, `EconomyRuleTest.java`, `ShopRollerTest.java`, `ShopRollIntegrationTest.java`, `RoundProgressionTest.java`, `RunStateMapperTest.java`, `CreateRunIntegrationTest.java`, `tools/tests/test_validate_catalog.py`.

### Tác động lên Hợp đồng & Bất biến
- `API_CONTRACT.yaml`: **Không breaking** (giữ nguyên shape `RunState`, `ShopState.rollCost`, `RoundIncome`). Bắt buộc chạy `(cd frontend && npm run gen:api)` để `verify.sh` qua bước `verify_generated_api`.
- Golden replay & 6 `jqwik` properties: **Không bị ảnh hưởng** (`battle-engine` combat không đổi trong T1).

### Tiêu chí Pass/Fail đo được
- [x] `python3 tools/validate_catalog.py` và `(cd tools && python3 -m pytest tests/test_validate_catalog.py)` exit `0`.
- [x] `(cd backend && ./gradlew --console=plain :battle-engine:test :game-server:test)` exit `0`.
- [x] `ShopRollerTest` (Monte Carlo 10.000 lượt) assert:
  - R1 tỉ lệ Túi/ô ∈ `[19%, 25%]`; R14 tỉ lệ Túi/ô ∈ `[6%, 10%]`.
  - R6 `P(≥1 LEGENDARY)` ∈ `[9%, 16%]`; R14 `P(≥1 LEGENDARY)` ∈ `[43%, 53%]`, `P(≥1 GODLY)` ∈ `[17%, 26%]`.
  - `onSaleBonus = 950` bị chặn ở `400‰` (tỉ lệ On Sale đo được ∈ `[37%, 43%]`).
  - 5 ô luôn đôi một khác mã trên 10.000 seed × 20 lần roll.
- [x] `ShopRollIntegrationTest` assert: Roll trả phí 1–5 trong 1 Round trừ đúng `2g, 3g, 4g, 5g, 6g`, `ShopState.rollCost` trả giá lượt kế tiếp, sang Round mới reset về `2g`, và dùng `freeRolls` trừ `0g` không làm tăng giá lượt trả phí đầu tiên (`2g`).
- [x] `npx -y @redocly/cli@2.98.0 lint meowmeta` và `(cd frontend && npm run gen:api && git diff --exit-code src/app/api/generated)` exit `0`.

### Gợi ý Commit
- `feat(economy): add escalating roll costs, RICH-only interest, and independent bag shop odds`

---

## [x] `6.5-T2`: Engine Nhịp Trận Late-Game, Cân Bằng 80 Món + 12 Món Polyomino & Balance Simulator

- **Model giao:** **Neon** *(dự phòng: Carbon)* · **Subagent:** `engine-dev`
- **Phụ thuộc:** `6.5-T1` + **12 sprite `<CODE>.png` đã được user chuẩn bị và chạy qua `tools/pixelize.py`**.
- **Mục tiêu:** Đưa TTK late-game vào **18–28s**, biến Stamina thành van tiết lưu (tách `HASTE`/`COLD` khỏi hồi Stamina, trần tốc độ kép, `BLIND` tiêu hao khi né trượt), sửa mọi outlier trong 80 món, nạp 12 món Polyomino + 4 công thức mới (`80 → 92 món`, `26 → 30 công thức`), và đạt KPI Balance Simulator ở **cả 4 Round 1, 5, 10, 15**.

### Công thức & Bảng số liệu chốt cứng
1. **Đường cong Máu 2 độ dốc & Fatigue (`catalog/rules.json` + `HeroHpCurve.java`):**
   - `heroHp`: `{ "base": 90, "earlyRounds": 4, "earlyPerRound": 12, "latePerRound": 30 }` → R1 `90`, R5 `138`, R8 `228`, R10 `288`, R15 `438`, R18 `528`.
   - `fatigue`: `{ "startTick": 210 }` (`21.0s`).
2. **Tốc độ, Stamina & `BLIND` (`Speed.java`, `HeroState.java`, `ItemRuntime.java`, `AttackResolver.java`, `BuildStats.java`):**
   - `MAX_HERO_SPEED = 1_750` (`1.75×`), `MAX_COMBINED_SPEED = 2_000` (`2.0×`), `MIN_SPEED = 250`.
   - `HeroState.regenerateStamina(tick)`: cộng cố định `100` milli-stamina/tick (không phụ thuộc `HASTE`/`COLD`; vẫn tôn trọng `staminaFrozenUntilTick`).
   - `ItemRuntime.OUT_OF_STAMINA_BACKOFF = 700` ms.
   - `BuildStats.java`: áp trần `MAX_COMBINED_SPEED = 2_000` khi tính `dpsMilli` và `staminaUseMilliPerSec`.
   - `AttackResolver` / `ActionHandlers` (`2A`): khi đòn `isMissed: true` và `attacker.statuses().stacks(BLIND) > 0` → trừ `1` stack `BLIND` và phát `StatusChanged(tick, side, BLIND, -1, newTotal, Optional.empty())`.
3. **Catalog (`catalog/items.json`, `catalog/recipes.json`, `catalog/bots.json`):**
   - Áp đủ bảng chỉnh **20+ món gốc/ghép, 3 Relic, 8 món Giáp/Khiên** ở [`docs/DESIGN_PHASE_6.5.md` mục 2.2](../DESIGN_PHASE_6.5.md#22-bảng-tinh-chỉnh-chi-tiết-trên-80-món--12-relic-sẵn-có).
   - Nạp đúng **12 món Polyomino mới** (8 gốc + 4 ghép) ở [`docs/DESIGN_PHASE_6.5.md` mục 2.3](../DESIGN_PHASE_6.5.md#23-mở-rộng-12-món-polyomino-phi-chữ-nhật-mới-80--92-món-26--30-công-thức) **trước 12 Subclass Relic** trong `catalog/items.json`, kèm **4 công thức `#27–#30`** trong `catalog/recipes.json`.
   - Cập nhật `catalog/bots.json` bậc `LATE` (đặc biệt `TECH_LATE`, `RICH_LATE`) giữ công bằng số món & bậc độ hiếm giữa 4 Class để mẫu bot phản ánh meta 6.5 (khuyến khích đưa ít nhất 1 món Polyomino mới vào mẫu `MID`/`LATE` để test thực chiến trong simulator!).
4. **Cổng Balance Simulator (`BalanceKpiTest.java` & `LateGameStressPacingTest.java`):**
   - **Cả 4 Round `1, 5, 10, 15`** (xóa ngoại lệ report-only của Round 15):
     - R1, R5: `meanTicks ∈ [160, 240]`, `DRAW < 5%`, RPS (mỗi Class thắng `1–2` Class khác).
     - R10, R15: `meanTicks ∈ [180, 280]`, `DRAW < 5%`, RPS (mỗi Class thắng `1–2` Class khác).
   - **12 Subclass (R5, R10):** Không Subclass nào thắng cả 3 Class; chênh lệch 3 anh em cùng Class `≤ 15%`.
   - **`LateGameStressPacingTest` (mới):** 4 đội hình full đồ ghép cấp người chơi ở Round 15 (`438 HP`) đấu vòng tròn 200 seed/cặp → `meanTicks ∈ [160, 320]` (`16–32s`), không trận nào `< 100` ticks (`< 10s`).

### Danh sách file dự kiến
- `catalog/schema/rules.schema.json`, `catalog/rules.json`, `catalog/schema/fixtures/valid/rules.json`
- `catalog/items.json`, `catalog/recipes.json`, `catalog/bots.json`
- `backend/battle-engine/src/main/java/dev/meowmeta/engine/catalog/{HeroHpCurve,CatalogLoader}.java`
- `backend/battle-engine/src/main/java/dev/meowmeta/engine/battle/{Speed,HeroState,ItemRuntime,AttackResolver,ActionHandlers,BuildStats}.java`
- `backend/battle-engine/src/test/java/dev/meowmeta/engine/balance/{BalanceKpiTest,LateGameStressPacingTest}.java`
- `backend/battle-engine/src/test/java/dev/meowmeta/engine/battle/{SpeedTest,HeroStateTest,AttackResolverTest,BuildStatsTest,ItemBehaviourTest}.java`
- `backend/battle-engine/src/test/java/dev/meowmeta/engine/catalog/{CatalogLoaderTest,HeroHpCurveTest}.java`
- `backend/battle-engine/src/test/resources/dev/meowmeta/engine/golden/*.json` (sinh lại 6 file golden replay)
- `tools/tests/{test_catalog_roster.py,test_validate_catalog.py}` *(cập nhật tổng số `96` items = `54` base + `30` crafted + `12` relics, `30` recipes, thêm `VAMPIRE_EL_GATO` vào `GDD_DANH_TRUNG_DAMAGE_ITEMS`, cập nhật kiểm tra `BELUGA` có `staminaCostMilli: 500`, thêm hình khối polyomino vào kiểm tra)*
- `frontend/src/app/api/generated/**` *(chạy `npm run gen:api`)*

### Tác động lên Hợp đồng & Bất biến
- **ArchUnit & Source Scan:** Giữ xanh 100% (fixed-point integer, zero `float`/`double`, zero Spring/JPA).
- **6 `jqwik` properties (`BattleProperties`, `StatusProperties`, `GridProperties`, `StarProperties`, `CraftProperties`):** Không nới lỏng bất kỳ assertion nào; kiểm chứng đặc biệt `p4_statusEventsReplayToNonNegativeStackTotals` với `BLIND` giảm 1 trên đòn trượt và `p2` termination `<= 600` ticks với `MaxHP = 528` & `fatigue.startTick = 210`.
- **6 Golden Replays:** Sinh lại và đảm bảo giữ nguyên mọi showcase event (`DivineShieldChanged`, `Laser`, `ItemFrozen`, `HeroRevived`) và `ReplayHeroFold`.
- **Lưu ý đồng bộ `test_catalog_roster.py`:** Vì `test_catalog_roster.py` so khớp `items.json` với `docs/GDD.md` Phụ lục B/C/D, hãy cập nhật Phụ lục B/C/D của `docs/GDD.md` (hoặc phần bảng số liệu 12 món mới) ngay trong `6.5-T2` để `pytest` trong `tools/` xanh luôn ở cuối `6.5-T2`!

### Tiêu chí Pass/Fail đo được
- [x] `python3 tools/validate_catalog.py` và `(cd tools && python3 -m pytest)` exit `0` (gồm cả `test_sprites.py` cho đủ 12 sprite polyomino mới và `test_catalog_roster.py`).
- [x] `(cd backend && ./gradlew --console=plain :battle-engine:test :game-server:test :meta-analytics:test)` exit `0`.
- [x] `backend/battle-engine/build/reports/balance/kpi.md` đạt KPI cả 4 Round (`1, 5, 10, 15`), cả 12 Subclass, và `LateGameStressPacingTest` pass (`meanTicks ∈ [160, 320]`).

### Gợi ý Commit
1. `feat(battle-engine): decouple Haste/Cold from stamina, cap speed, add two-slope HP and Blind decay`
2. `feat(catalog): rebalance 80 items, add 12 polyomino items with 4 recipes, and pass R1-R15 balance KPI`

---

## [x] `6.5-T3`: Frontend UX — Sao Chọn Lọc, Ghép Đồ Tự Khám Phá & Staged Reveal Cúp/Tim

- **Model giao:** **Neon** *(dự phòng: Carbon)* · **Subagent:** `ui-dev`
- **Phụ thuộc:** `6.5-T1`, `6.5-T2`.
- **Mục tiêu:** Lưới Balo gọn mắt với Sao chọn lọc đồng bộ Idempotency; chuyển Ghép đồ sang trải nghiệm tự khám phá trực quan khi nhấc đồ lên; tạo nhịp 4 chặng + 700ms Post-KO Hold cho màn kết quả Cúp/Tim; cập nhật chuỗi UI đồng bộ với 92 món / 30 công thức & luật mới.

### Đặc tả triển khai chốt cứng
1. **Sao chọn lọc & Idempotency (`star-solver.ts`, `backpack-view.ts`, `backpack-grid.ts/html`):**
   - Thêm `{ kind: 'DEDUPED'; target: InstanceId }` vào `StarCellState`: với mỗi `source`, chỉ ô sao đầu tiên chạm `target` hợp lệ là `LIT`, ô thứ 2+ của cùng `source` chạm cùng `target` là `DEDUPED`.
   - `backpackView(backpack, catalog, focus, cellPx)` chỉ trả về các sao liên quan tới `focus`:
     - `focus === undefined` (idle): `[]` (`0` sao).
     - `focus.kind === 'HOVER'` (hover 1 món trong Balo, `!bagMode`, `!holding`): sao `outgoing` của món đang hover + sao `incoming` từ món khác đang chiếu vào món đang hover (`#2ce8f5`).
     - `focus.kind === 'HOLDING'` (kéo món từ Shop/Sọt/Balo, `!bagMode`): sao `outgoing` của món đang cầm tại ghost hợp lệ + sao `incoming` trên các món đã đặt có `accepts` giao khác rỗng với `held.tags` (`#2ce8f5` khi trống, sáng `#feae34` khi ghost khớp vào ô đó).
2. **Ghép đồ Tự khám phá (`recipe-book-rows.ts`, `recipe-book.html`, `craft-hint.ts`, `backpack-grid`, `storage-box`, `tooltip-view.ts`, `shopkeeper-lines.vi.json`):**
   - `recipeBookRows` (`3A`): công thức chưa khám phá chỉ hiện nguyên liệu đang có trong `ownedCodes`; nguyên liệu chưa có và món đích đều ẩn thành `???` với ô dấu hỏi pixel `#3a4466` (không dùng silhouette sprite thật).
   - Tạo hàm thuần `craftPartners(heldCode, backpack, recipes, discovered)` trong `frontend/src/app/shop/market/craft-hint.ts`: khi `HOLDING_ITEM`, gắn `data-craft-hint="undiscovered" | "discovered"` lên món đối tác ở `BackpackGrid` và `StorageBox` (viền cộng hưởng `#2ce8f5` / `#feae34` trên lá sprite, giữ R1 phẳng) + vẽ **tia ghép dự kiến nét đứt** trong `L3` SVG khi ghost kề cạnh trực giao đối tác.
   - `tooltip-view.ts`: công thức chưa khám phá không lộ tên đối tác; hiển thị đúng 1 dòng `"✦ Có thể dung hợp (còn {n} công thức bí mật)"`.
   - `shopkeeper-lines.vi.json`: `RECIPE_HINT.unnamed` không nêu tên `{ingredient}` (gợi ý nhấc món lên xem cộng hưởng); `ROLL_REFUSED` bỏ số cứng `"2 đồng"`.
3. **Staged Reveal Cúp/Tim (`playback-clock.ts`, `battle-replay-scheduler.ts`, `round-result.ts/html`, `round-result-view.ts`):**
   - `PlaybackTimeline`: thêm `postEndHoldMs = 700` (`0` khi `reducedMotion` hoặc `skip()`), giữ pha `HOLDING_END` ở `lastTick` `700ms` trước khi vào `ENDED` (100% trong `BattleReplayScheduler`, không timer/`effect()` ở `app/arena/`).
   - `ROUND_RESULT_MOTION` 4 chặng: Banner `0–450ms` → Trophy/Heart `550–1450ms` → Income+Coins `1550–2150ms` → Buttons `2200–2450ms` (`1550ms` nếu không có thu nhập). `settle()` kết thúc mọi WAAPI animation ngay lập tức khi bấm/nhấn phím; `reducedMotion` chạy `0` animation.
4. **Đồng bộ UI từ T1 & T2:**
   - `strings.vi.ts`: cập nhật `CLASS_SELECT_TEXT.stats` → `'92 món · 30 công thức · 12 thánh vật'`; `CLASS_SELECT_TEXT.goldNote` khi `interestCap === 0` hiển thị `'7g đầu trận'` (chỉ `RICH` hiển thị `'7g đầu trận · Lãi tối đa 3g'`); cập nhật `STATUS_RULES.HASTE`, `STATUS_RULES.COLD`, `STATUS_RULES.BLIND` khớp luật 2A.
   - `optimistic-run.ts`: dự đoán tăng `rollCost` leo thang khi `ROLL` trả phí dựa trên `catalog.rules` để thẻ giá trên `RollRope` không giật.
   - Kiểm tra hiển thị hình khối Polyomino (`L-3`, `T-4`, `Z-4`, `L-4`, `U-5`, `+` 5 ô) ở Sạp Shop (`MARKET_SLOT_FRAME`), Balo `7×9`, Storage Box (`STORAGE_SLOT_FRAME`) và Arena `64px`/`32px` (kiểm `thumbnailCellPx` và xoay `0°/90°/180°/270°` bằng unit test!).

### Danh sách file dự kiến
- `frontend/src/app/grid-geometry/star-solver.ts` + `.spec.ts`
- `frontend/src/app/shop/backpack-grid/{backpack-view.ts,backpack-grid.ts,backpack-grid.html}` + `.spec.ts`
- `frontend/src/app/shop/storage-box/{storage-box.ts,storage-box.html}`
- `frontend/src/app/shop/market/craft-hint.ts` + `.spec.ts`
- `frontend/src/app/shop/recipe-book/{recipe-book-rows.ts,recipe-book.html,recipe-book.ts}` + `.spec.ts`
- `frontend/src/app/shop/tooltip/{tooltip-view.ts,item-tooltip.html}` + `.spec.ts`
- `frontend/src/app/shop/shop-screen/{shop-screen.ts,shop-screen.html}` + `.spec.ts`
- `frontend/src/app/shop/optimistic-run.ts` + `.spec.ts`
- `frontend/src/app/shop/piece-style.spec.ts` *(thêm test xoay & thumbnail cho `L-3`, `T-4`, `Z-4`, `U-5`, `+`)*
- `frontend/src/app/arena/replay/{playback-clock.ts,battle-replay-scheduler.ts}` + `.spec.ts`
- `frontend/src/app/round-result/{round-result.ts,round-result.html,round-result-view.ts}` + `.spec.ts`
- `frontend/src/app/class-select/class-card-view.ts` + `.spec.ts`
- `frontend/src/app/i18n/{strings.vi.ts,shopkeeper-lines.vi.json}`
- `frontend/e2e/{class-select,economy,market,tooltips-recipes,round-result}.spec.ts`

### Tác động lên Hợp đồng & Bất biến
- Không sửa `docs/API_CONTRACT.yaml`.
- Giữ xanh toàn bộ ESLint `meow/*`, `flat-plane.spec.ts` (R1), `ui-scan.spec.ts` (tương phản `≥ 4.5:1`), `prefers-reduced-motion: reduce` (R5).

### Tiêu chí Pass/Fail đo được
- [x] `(cd frontend && npx prettier --check src eslint-rules eslint.config.js && npm run lint && npm run test:lint-rules && npm test -- --watch=false && npm run build)` exit `0`.
- [x] Playwright kiểm tra thực tế trên stack deploy local (`22/22` test `class-select`, `economy`, `tooltips-recipes`, `share-replay`, `full-run` pass với `0` console error / `0` page error).
  - Idle: `0` sao; Hover 1 món: chỉ sao của nó + sao chiếu vào nó; 1 món `2×2` chạm 2 sao của cùng nguồn chỉ có đúng `1` `[data-star="lit"]`.
  - Sổ Công Thức chưa ghép: hiện `??? + ??? → ???` (hoặc `món đang có + ??? → ???`); cầm nguyên liệu lên thấy `[data-craft-hint]` sáng trên đối tác và tia nét đứt dự kiến khi đặt kề cạnh.
  - Xoay 4 góc `0°/90°/180°/270°` một món Polyomino (`L-3` hoặc `+`) đặt vào lưới khớp ghost `0px` lệch.
  - Kết trận ở `1x`: giữ màn Arena `~700ms` rồi mới hiện `round-result` theo 4 chặng; click/keydown `settle()` ngay lập tức; `reduced-motion` có `0` animation.

### Gợi ý Commit
1. `feat(shop): implement selective star focus with idempotency sync and drag-time recipe discovery`
2. `feat(arena): add post-KO hold and 4-stage round result reveal`

---

## [x] `6.5-T4`: Verify Toàn Hệ Thống, Đối Soát Grafana Local, Dọn Slop & Đồng Bộ Tài Liệu

- **Model giao:** **Helium** *(dự phòng: Hydrogen cho kiểm tra nhanh / Neon nếu cần sửa bug khó)* · **Subagent:** `qa-slop-hunter` + `architect`
- **Phụ thuộc:** `6.5-T1`, `6.5-T2`, `6.5-T3`.
- **Mục tiêu:** Chạy toàn bộ cổng thoát Phase 6.5, xác nhận stack deploy + Grafana local không regression (đối soát lệch `0`), dọn sạch comment/slop trên toàn diff Phase 6.5, và đồng bộ toàn bộ tài liệu gốc + lộ trình Phase 7.5.

### Nội dung thực hiện
1. Chạy `./scripts/verify.sh --full < /dev/null` và đối soát `backend/battle-engine/build/reports/balance/kpi.md` (R1, R5, R10, R15 + Subclasses + `LateGameStressPacingTest`).
2. Dựng stack deploy production local: `docker compose -f docker-compose.yml -f compose.deploy.yml up -d --build`; chạy `cd frontend && npm run e2e` và đi tay Playwright MCP các luồng `F-01`, `F-04`, `F-05`, `F-07`, `F-12`, `F-14`, `F-15` với `0` console / page error.
3. Đối soát **Prometheus (`meowmeta_battles_total`, `meowmeta_crafted_item_battles_total`) ↔ PostgreSQL (`battles` join `runs`)** trên Grafana **Meta Winrate** (`http://localhost:3000`) đạt lệch `0` (kể cả khi có 4 món ghép Polyomino mới `#27–#30` tham chiến!).
4. Chạy `qa-slop-hunter` gửi toàn bộ diff Phase 6.5 qua `comment-sicko`, dọn mọi dead code / comment tường thuật / workaround.
5. Cập nhật đồng bộ tài liệu:
   - `docs/GDD.md`: mục `1.1`, `1.2`, `2.2`, `2.3`, `2.4`, `2.5`, `4`, `5.x` (bảng 92 món & 30 công thức), `7.1`, Phụ lục A/B/C/D.
   - `docs/BALANCE_NOTES.md`: mục **Kết quả Phase 6.5** kèm bảng `kpi.md` 4 Round & stress test late-game.
   - `docs/FEATURE_MAP.md`: cập nhật các bước kiểm chứng mới cho `F-01`, `F-04`, `F-05`, `F-07`, `F-12`.
   - `docs/STATECHART.md`: cập nhật `RoundIncome`, `HOLDING_END`, `RoundResult` (kiểm Mermaid render qua `--full`).
   - `docs/ROADMAP.md`: cập nhật Phase 6.5 (giữ `[ACTIVE]` chờ user tự đánh dấu `[x]`) và ghi định hướng khung Phase 7.5.
   - `docs/tickets/HANDOFF.md` & đánh dấu checklist trong `docs/tickets/phase-6.5.md`.

### Danh sách file dự kiến
- `docs/GDD.md`, `docs/BALANCE_NOTES.md`, `docs/FEATURE_MAP.md`, `docs/STATECHART.md`, `docs/ROADMAP.md`, `docs/tickets/phase-6.5.md`, `docs/tickets/HANDOFF.md` (cộng file sửa lỗi nếu QA phát hiện).

### Tiêu chí Pass/Fail đo được
- [x] Đồng bộ toàn bộ tài liệu gốc (`docs/GDD.md`, `docs/BALANCE_NOTES.md`, `docs/FEATURE_MAP.md`, `docs/STATECHART.md`, `docs/ROADMAP.md`, `docs/tickets/HANDOFF.md`) và audit comment/slop trên toàn diff Phase 6.5 (`0` narration comment / workaround).
- [x] `./scripts/verify.sh --full < /dev/null` exit `0` (`1700` Python tests, toàn bộ backend tests, `1217` frontend unit tests, `ng build`, OpenAPI, Mermaid).
- [x] `E2E_BASE_URL=http://localhost:18080 npx playwright test` pass (`22/22` non-fixture E2E tests trên stack deploy local; `POST /api/test-fixtures/runs` trả `404`).
- [x] Đối soát Prometheus ↔ Postgres lệch `0` (`18/18` trận mới: `CHAOS × WIN 7`, `LOSS 8`, `DRAW 3`; `analytics_outbox` `0 PENDING`; `meowmeta_analytics_rejected_total = 0`).
- [x] User duyệt đóng Phase 6.5 và merge `feat/phase-6.5` vào `main`.

### Gợi ý Commit
- `docs(phase-6.5): sync GDD, balance report, feature map, statechart and Phase 7.5 blueprint`

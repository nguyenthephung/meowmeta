# Phase 2 Tickets: Pure Java Data-Driven Tick Engine

Phase 2 không có flow trong `docs/FEATURE_MAP.md`, nên tiêu chí pass đo bằng `./scripts/verify.sh` và Gradle test.

Thứ tự phụ thuộc: T1 → T2 → T3 → T4 → T5 → T6 (T6 cần cả T1 và T5).

| # | Ticket | Subagent | Bị chặn bởi |
|:-:|:--|:--|:--|
| T1 | Dữ liệu catalog MVP (D4) | `architect` | Không |
| T2 | Catalog typed model + lưới Balo 7×9 | `engine-dev` | T1 |
| T3 | Star Solver, Food Combo, Recipe Crafter (D2) | `engine-dev` | T2 |
| T4 | Tick loop lõi + `BattleEvent` + determinism | `engine-dev` | T3 |
| T5 | Đủ 11 Status | `engine-dev` | T4 |
| T6 | Effect DSL cho bộ MVP + trận golden của 4 Class | `engine-dev` | T1, T5 |

## Quyết định đã chốt

- [x] Cách `battle-engine` đọc JSON catalog: dùng `jackson-databind` thuần (không Spring/Jakarta) trong `CatalogLoader`, parse thẳng `catalog/*.json` trong unit test và jqwik.

## [x] T1: Dữ liệu catalog MVP (D4)

- **Subagent:** `architect`
- **Bị chặn bởi:** Không
- **Làm gì:** Viết `items.json` gồm 20 món gốc và 6 món đích (26 mục), `bags.json` gồm `STARTER_BACKPACK`, 4 Túi Class, Túi Da Thường và Túi Đai Lưng, `recipes.json` gồm 6 công thức theo đúng thứ tự Phụ lục A, và `classes.json` cho 4 Class. Mọi giá trị dùng đơn vị fixed-point. Gem khai báo đủ 4 ô Sao trực giao. Trong `recipes.json`, Pop Cat + Ớt nằm trước để test greedy.
- **File dự kiến:** `catalog/items.json`, `catalog/bags.json`, `catalog/recipes.json`, `catalog/classes.json`, `tools/tests/test_mvp_catalog.py`
- **Commit:** `feat(catalog): add Phase 2 MVP set of 20 items, 6 recipes, 4 classes`

Tiêu chí pass:
- [x] `tools/.venv/bin/python tools/validate_catalog.py` exit 0.
- [x] Pytest mới kiểm tra đủ 6 tiêu chí D4: đủ 9 món khởi đầu, mỗi Class có 1 công thức dùng món khởi đầu, dùng đủ 11 status, có đủ shape `1×1`, `1×2`, `2×1`, `2×2`, `1×3`, có 1 công thức `1×1 → 2×1`, mỗi nguyên liệu chỉ thuộc 1 công thức.
- [x] `./scripts/verify.sh` exit 0.

## [x] T2: Catalog typed model + lưới Balo 7×9

- **Subagent:** `engine-dev`
- **Bị chặn bởi:** T1
- **Làm gì:**
  - Trước tiên sửa fixture `catalog/schema/fixtures/valid/bags.json`: đổi `CHAOS_POTTY_BAG.shopEligible` thành `false` (bất biến schema: Túi khởi đầu có `shopEligible: false`).
  - Parse catalog thành record và sealed type lấy từ schema: `Trigger`, `Condition`, `Action`, cùng các kiểu brand `Millis`, `MilliStamina`, `Permille`, `ItemCode`.
  - Bất biến parser: món có `cooldownMs` khi và chỉ khi có effect `ON_COOLDOWN`.
  - `Polyomino` có xoay `(dx,dy) → (-dy,dx)` và chuẩn hóa, ô Sao xoay theo món, anchor là ô có `(y,x)` nhỏ nhất.
  - `Backpack` mở ô theo Túi và kiểm tra đặt đồ: trong lưới, trên ô mở, không đè nhau.
  - Thêm jqwik và `jackson-databind` vào version catalog.
- **File dự kiến:** `catalog/schema/fixtures/valid/bags.json`, `backend/gradle/libs.versions.toml`, `backend/battle-engine/build.gradle.kts`, `engine/catalog/CatalogLoader.java`, `engine/catalog/*`, `engine/grid/{Cell,Polyomino,Rotation,Backpack,Placement}.java`, kèm test tương ứng.
- **Commit:**
  - `feat(battle-engine): parse catalog into typed sealed models`
  - `feat(battle-engine): add 7x9 polyomino grid with rotation and placement`

Tiêu chí pass:
- [x] Load catalog MVP thật thành công.
- [x] Fixture trong `catalog/schema/fixtures/invalid` bị từ chối ngay khi parse.
- [x] jqwik P3: lưới hợp lệ, không đè nhau, xoay 4 lần `90°` ra lại hình gốc.
- [x] ArchUnit và source scan vẫn xanh (không float/double, không Spring/Jakarta).

## [x] T3: Star Solver, Food Combo, Recipe Crafter (D2)

- **Subagent:** `engine-dev`
- **Bị chặn bởi:** T2
- **Làm gì:**
  - Tính ma trận Sao: khớp theo tag (A1), bỏ ô Sao ngoài lưới hoặc trên ô khóa, một món lớn chỉ tính 1 liên kết.
  - Gem tính 1 lần cho mỗi cặp (món đích, tag) (A2).
  - Tạo `catalog/rules.json` cùng `catalog/schema/rules.schema.json`, đăng ký `rules.json` dùng `rules.schema.json` trong `SCHEMA_FOR_FILE` của `tools/validate_catalog.py`. File khai báo luật Food Combo A3: mỗi Đồ ăn nhận `+100` permille tốc độ 1 lần cho mỗi `itemCode` Đồ ăn khác loại kề trực giao; hai bản sao cùng `itemCode` không tính.
  - Food Combo theo A3, đọc từ `catalog/rules.json`.
  - Liệt kê tia nối Vàng/Xanh và chạy crafter greedy 1 lượt: đặt món đích ở anchor và góc xoay của món chính, không vừa thì đẩy vào Storage, Storage đủ 12 thì bỏ qua. Lock cũng làm cặp bị bỏ qua.
- **File dự kiến:** `catalog/rules.json`, `catalog/schema/rules.schema.json`, `tools/validate_catalog.py`, `engine/layout/{StarSolver,StarMatrix,FoodCombo}.java`, `engine/craft/{RecipeLine,RecipeCrafter,StorageBox}.java`, kèm test.
- **Commit:**
  - `feat(battle-engine): add star solver and food combo adjacency`
  - `feat(battle-engine): add deterministic D2 recipe crafter`

Tiêu chí pass:
- [x] Ca 2 Pop Cat cùng kề 1 Ớt cho ra 1 tia Vàng (Pop Cat có `(y,x)` nhỏ hơn) và 1 tia Xanh.
- [x] Beluga + Heo Đất ra Beluga Tỉ Phú `2×1` tại anchor của Beluga, hoặc vào Storage khi không vừa.
- [x] jqwik P5: Star idempotency.
- [x] jqwik P6: Recipe conservation (tiêu hủy đúng 2, sinh đúng 1).

## [x] T4: Tick loop lõi + `BattleEvent` + determinism

- **Subagent:** `engine-dev`
- **Bị chặn bởi:** T3
- **Làm gì:**
  - `SeededRng`, tung xu ở Tick 0, thứ tự D1.
  - Hồi Stamina tính bằng milli-stamina. Cooldown giữ phần dư, mỗi món kích hoạt tối đa 1 lần/tick. Thiếu Stamina thì phát `OutOfStamina` và lùi progress 500.
  - Đòn `DAMAGE` đi qua chuỗi: độ chính xác, Crit ×1.5 làm tròn xuống, Block, HP.
  - Fatigue từ tick 180. Chỉ kiểm tra kết thúc ở Bước 6, ra `winner` `LEFT`/`RIGHT`/`DRAW`.
  - `BattleEvent` là sealed interface, serialize JSON khớp `docs/API_CONTRACT.yaml`. Có thêm `CombatStatsSummary`.
- **File dự kiến:** `engine/rng/SeededRng.java`, `engine/battle/{BattleSimulator,HeroState,ItemRuntime,TickPhase}.java`, `engine/event/*.java`, `engine/summary/CombatStatsSummary.java`, kèm test.
- **Commit:** `feat(battle-engine): add fixed-point tick loop with D1 ordering and battle events`

Tiêu chí pass:
- [x] jqwik P1: cùng input và seed cho ra JSON event giống hệt từng byte.
- [x] jqwik P2: mọi trận kết thúc trong `<= 600` tick.
- [x] JUnit cho thứ tự D1 (bên đi trước, `(y,x)`, tối đa 1 lần/tick).
- [x] JUnit cho DRAW khi 2 bên cùng về `0 HP` và DRAW khi hết tick 600.

## [x] T5: Đủ 11 Status

- **Subagent:** `engine-dev`
- **Bị chặn bởi:** T4
- **Làm gì:**
  - `GAIN_STATUS` và `APPLY_STATUS`.
  - Status tick theo thứ tự cố định BURN (`t%15`), POISON (`t%20`), REGEN (`t%20`), bên đi trước xử lý trước.
  - Modifier: HASTE/COLD (sàn tốc độ 25%), LUCK/BLIND (sàn trúng 20%), EMPOWER, VAMPIRISM, THORNS (chỉ cận chiến), BURN giảm hồi máu, POISON xuyên Block.
  - Phát `StatusChanged` và `StatusTicked`.
  - Không làm hook Subclass (Abyssal Cry, Fatigue Monarch): ngoài scope Phase 2.
- **File dự kiến:** `engine/status/{StatusType,StatusBook,StatusTicker,SpeedMath,AccuracyMath}.java`, kèm test.
- **Commit:** `feat(battle-engine): implement 11 statuses with fixed tick order`

Tiêu chí pass:
- [x] Mỗi status trong 11 status có ít nhất 1 test JUnit.
- [x] JUnit cho tick trùng chu kỳ (ví dụ `t = 60`) xử lý đúng thứ tự BURN → POISON → REGEN.
- [x] jqwik P4: HP, Block, Stamina và stack không bao giờ âm hoặc tràn số.

## [ ] T6: Effect DSL cho bộ MVP + trận golden của 4 Class

- **Subagent:** `engine-dev`
- **Bị chặn bởi:** T1, T5
- **Làm gì:**
  - Interpreter cho đúng các giá trị mà 26 món và 7 Túi trong MVP dùng:
    - Trigger: `BATTLE_START`, `EVERY_MS`, `ON_BLOCK_DEPLETED_FIRST`, `ON_COOLDOWN`, `ON_HIT`, `ON_HIT_TAKEN`, `PASSIVE`. Trigger `SHOP_START` và `SHOP_END` chỉ parse, engine không chạy.
    - Condition: `BAG_ITEM_COUNT_AT_LEAST`, `CHANCE`, `EVERY_NTH_TRIGGER`, `STAR_TARGET_COUNT_AT_LEAST`.
    - Action: `APPLY_STATUS`, `CLEANSE`, `DAMAGE`, `DAMAGE_BONUS`, `DESTROY_ENEMY_BLOCK`, `DRAIN_ENEMY_STAMINA`, `GAIN_STATUS`, `HEAL`, `INCOMING_CRIT_REDUCTION`, `NEGATE_INCOMING_STATUS`, `REDUCE_INCOMING_DAMAGE`, `REDUCE_INCOMING_STATUS`, `SPEED_MODIFIER`, `STAMINA`, `STAR_EFFECT_AMPLIFY`. `DAMAGE` dùng cờ `delivery` (`MELEE` hoặc `RANGED`) và `ignoreBlockPermille`. Action `GOLD` chỉ parse, engine không chạy.
  - Hiệu ứng kèm đòn (GDD mục 6.1, Bước 3): đòn trượt (`isMissed: true`) bỏ qua mọi effect `ON_HIT` của món đó.
  - `effect.schema.json` ghi rõ `INCOMING_CRIT_REDUCTION` giảm sát thương của đòn Crit nhận vào (không giảm tỉ lệ Crit) và định nghĩa cách cộng dồn khi có nhiều nguồn.
  - Tách rõ `EMPOWER` (status toàn Hero, 1 trong 11 `StatusType`) với `DAMAGE_BONUS` (cộng sát thương cục bộ cho từng món qua ô `★`/Đá Quý, ví dụ Bongo Cat, Pin Dự Phòng). `STAR_EFFECT_AMPLIFY` nhân giá trị nhận qua ô `★` với `(1000 + permille) / 1000`, làm tròn xuống.
  - Thêm 4 trận golden, mỗi trận dùng loadout khởi đầu của 1 Class.
- **File dự kiến:** `catalog/schema/effect.schema.json`, `engine/effect/{EffectInterpreter,TriggerDispatcher,ActionHandlers}.java`, `test/.../golden/*`.
- **Commit:**
  - `feat(battle-engine): interpret effect DSL for the MVP catalog`
  - `test(battle-engine): add class starter golden battles`

Tiêu chí pass:
- [ ] Tổng `>= 60` test JUnit, đếm trong `backend/battle-engine/build/test-results`.
- [ ] Đủ 6 property jqwik (P1–P6) xanh.
- [ ] 4 trận golden khớp từng byte với snapshot đã commit.
- [ ] `./scripts/verify.sh --full` exit 0.

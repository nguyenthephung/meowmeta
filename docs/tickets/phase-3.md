# Phase 3 Tickets: Shop Backend & 2D Backpack UI

Trạng thái: **chờ user duyệt**. Ticket viết theo các đề xuất trong T1; nếu user chọn phương án khác ở T1 thì sửa file dự kiến của T2–T6 cho khớp.

Tiêu chí pass đo bằng `./scripts/verify.sh` (gồm `:game-server:test` chạy Testcontainers và `npm test` của frontend) và Playwright theo `docs/FEATURE_MAP.md` (F-01 → F-05, `0` console/page error).

Viết tắt đường dẫn:
- `server/` = `backend/game-server/src/main/java/dev/meowmeta/server/`, `server-test/` = `backend/game-server/src/test/java/dev/meowmeta/server/`
- `migration/` = `backend/game-server/src/main/resources/db/migration/`
- `engine/` = `backend/battle-engine/src/main/java/dev/meowmeta/engine/`
- `app/` = `frontend/src/app/`

| # | Ticket | Subagent | Worktree | Chặn bắt đầu | Chặn nghiệm thu |
|:-:|:--|:--|:-:|:--|:--|
| T1 | Chốt các chỗ hở của hợp đồng Phase 3 | `architect` | main | Không | — |`
| T2 | Tạo và đọc Run dưới Lock + Idempotency | `engine-dev` | A | T1, Q1 | — |
| T3 | Shop & Grid mutations + khóa tia Recipe | `engine-dev` | A | T2 | — |
| T4 | FIGHT: Ghost, Bot Fallback, mô phỏng, auto-craft, sang Round | `engine-dev` | A | T3 | — |
| T5 | DTO từ OpenAPI, Pure TS Grid Geometry, màn chọn Class + HUD + Balo | `ui-dev` | B | T1 | T2 đã merge (F-01) |
| T6 | Kéo-Thả-Xoay bằng Pointer Events + mutation lạc quan | `ui-dev` | B | T5 | T3 đã merge (F-02 → F-05) |

"Chặn nghiệm thu" nghĩa là ticket code được ngay khi hết chặn bắt đầu, nhưng chỉ chạy được Playwright để đóng ticket khi backend tương ứng đã có trên `main`.

## Chạy song song trên 2 Git Worktree

- **Worktree A** (`feat/phase-3-shop-api`, thư mục `../meow-be`): T2 → T3 → T4. Chỉ sửa `backend/**` (`game-server`, `battle-engine` khi cần hàm thuần mới, `backend/gradle/libs.versions.toml`).
- **Worktree B** (`feat/phase-3-grid-ui`, thư mục `../meow-fe`): T5 → T6. Chỉ sửa `frontend/**` và `scripts/verify.sh` (bước kiểm tra DTO lệch).
- Hai tập file không giao nhau. T1 và Q1 làm trên `main` trước khi tách worktree.
- Ghép cặp chạy song song: T2 ‖ T5, rồi T3 → T4 ‖ T6.
- Thứ tự merge vào `main`: T2 trước khi nghiệm thu T5; T3 trước khi nghiệm thu T6. Worktree B merge `main` vào nhánh của mình rồi mới chạy Playwright.
- Chỗ dễ conflict và cách tránh:
  - `docs/**` và `catalog/schema/**`: chỉ sửa trên `main` qua `architect`. Lane nào phát hiện chỗ hở mới thì dừng, sửa hợp đồng trên `main`, rồi cả 2 lane merge lại `main`.
  - `docs/tickets/phase-3.md`: chỉ tick checkbox trên `main` sau khi merge, không tick trong lane.
  - `catalog/*.json`: chỉ Worktree A sửa, nếu T1 chốt phương án cần đổi dữ liệu.

## Quyết định cần chốt trước khi bắt đầu

- [ ] **Q1 — Ai sở hữu `backend/game-server/**`.** Chưa subagent nào có scope này: `engine-dev` chỉ được sửa `backend/battle-engine/**`, `backend/gradle/**`, `catalog/**`, `tools/**`. Đề xuất: mở rộng scope `engine-dev` thêm `backend/game-server/**`, sửa `.kiro/agents/engine-dev.md` và `.agents/agents/engine-dev.md` cùng lúc (`tools/check_agent_mirror.py`), commit `chore(agents): extend engine-dev scope to game-server` trên `main`. Phương án khác: tạo agent `server-dev` riêng.

## [ ] T1: Chốt các chỗ hở của hợp đồng Phase 3

- **Subagent:** `architect`
- **Bị chặn bởi:** Không
- **Làm gì:** Ghi câu trả lời cho từng chỗ hở dưới đây vào tài liệu sở hữu khái niệm đó (GDD, STATECHART, FEATURE_MAP, API_CONTRACT). Không đổi D1–D5, A1–A3, N1–N3.
  1. **Đồ khởi đầu không vừa Túi Class.** F-01 bước 3 đòi đồ khởi đầu nằm trong Túi Class, nhưng `RICH` có Mũ Bảo Hiểm `2×2` + Beluga `1×1` = 5 ô, Vali Tiền Mặt chỉ có 4 ô. Đề xuất luật tất định, không đổi schema: sắp `starterItems` theo số ô giảm dần (bằng nhau giữ thứ tự catalog), mỗi món ở góc `0°` vào anchor `(y, x)` nhỏ nhất còn vừa, quét Túi Class trước rồi `STARTER_BACKPACK`. Kết quả: `CHAOS`, `EMO`, `TECH` nằm trọn trong Túi Class; `RICH` có Mũ Bảo Hiểm ở `(6,2)` và Beluga ở `(2,2)`. Sửa F-01 bước 3 ghi tọa độ cụ thể cho cả 4 Class. Phase 5 dùng lại luật này để đặt Subclass Relic.
  2. **Frontend lấy catalog từ đâu.** Hợp đồng chưa có đường nào. Đề xuất: thêm `GET /api/catalog` trả bộ catalog server đã nạp, schema `$ref` sang `catalog/schema/*`. Phương án khác: copy `catalog/*.json` vào asset frontend lúc build.
  3. **Kinh tế Shop.** Pool gồm món và Túi có `shopEligible: true` và `classPool` là `ALL` hoặc Class của Run. Bộ MVP không có món `LEGENDARY`/`GODLY` nên cần luật cho bucket độ hiếm rỗng (đề xuất: chia lại tỉ lệ trên các bucket còn món). Chốt thêm: giá On Sale (`floor(price × 500 / 1000)`), tiền bán dùng `sellRefundPermille` trên giá gốc, ô đã mua để trống tới lần roll hoặc Round sau, Reserve giữ qua roll và qua Round, thời điểm chạy `SHOP_START` (mở Shop mỗi Round, sau khi cộng vàng Round) và `SHOP_END` (lúc FIGHT, trước khi chụp ghost), cách dẫn xuất seed Shop từ seed của Run để test tất định.
  4. **Lưu Idempotency ở đâu.** GDD 7.3 ghi Redis. Ghi Redis sau khi DB commit có thể mất bản ghi, và request gửi lại sẽ áp mutation lần 2. Đề xuất: Redisson `tryLock` không chờ theo `runId` (`409 RUN_LOCKED`), bản ghi Idempotency nằm trong bảng Postgres ghi cùng transaction với mutation. Sửa câu GDD 7.3 cho khớp.
  5. **Matchmaking + Bot Fallback.** Đề xuất: lúc FIGHT lưu ghost snapshot; chọn bằng seed 1 ghost cùng Round thuộc Run khác; không có thì dùng BOT gồm Class rút bằng seed + đồ khởi đầu theo luật (1) + Max HP theo Round. Chốt cách dẫn xuất `battleSeed`.
  6. **Tiến trình Run trước Phase 5.** Chưa có Subclass và Survival. Đề xuất: nhánh `SubclassSelect` chỉ bật từ Phase 5; đạt 10 Cúp thì sang `status VICTORY`, `phase ENDED` cho tới khi Phase 5 thêm `VICTORY_CHOICE`. Ghi nhánh phụ thuộc Phase trong STATECHART mục 1.
  7. **Live Build Stats Bar.** GDD 7.1 chưa có công thức, FEATURE_MAP chưa có bước kiểm. Đề xuất: engine tính tĩnh từ layout (ô Sao, Túi, Food Combo; bỏ qua status) ra `dpsMilli`, `staminaUseMilliPerSec`, `staminaRegenMilliPerSec`, trả trong `RunState.buildStats`. Frontend chỉ hiển thị, nên không viết lại luật tốc độ bằng TS. Thêm bước vào F-04: đặt Đồ ăn lên ô `★` của Pop Cat thì DPS tăng; thêm vũ khí tới khi Stamina dùng vượt Stamina hồi thì thanh chuyển đỏ.
  8. **Ca biên của Grid.** Auto-swap khi Storage đã đủ 12 món thì trả `422 STORAGE_FULL` và giữ nguyên state. Túi mua vào Storage được và tính vào giới hạn 12.
- **File dự kiến:** `docs/GDD.md`, `docs/STATECHART.md`, `docs/FEATURE_MAP.md`, `docs/API_CONTRACT.yaml`
- **Commit:** `docs(contract): settle Phase 3 starter layout, shop economy, matchmaking and build stats`

Tiêu chí pass:
- [ ] `./scripts/verify.sh --full` exit 0 (Redocly lint xanh với `GET /api/catalog` và `RunState.buildStats`; Mermaid STATECHART render được).
- [ ] F-01 bước 3 ghi tọa độ đồ khởi đầu cho cả 4 Class, khớp luật (1). T5 kiểm lại bằng Playwright.
- [ ] F-04 có bước kiểm Live Build Stats Bar.
- [ ] `git diff` không chạm dòng nào của D1–D5, A1–A3, N1–N3.

## [ ] T2: Tạo và đọc Run dưới Lock + Idempotency

- **Subagent:** `engine-dev`
- **Bị chặn bởi:** T1, Q1
- **Làm gì:**
  - Engine: hàm thuần `BuildStats` tính từ `Layout` theo công thức T1 (7), dùng lại `StarSolver`, `FoodCombo` và luật `SPEED_MODIFIER` sẵn có.
  - Flyway `V1`: Run (seed, Class, Round, Tim, Cúp, Vàng, status, phase), Túi và món đang sở hữu (vị trí GRID/STORAGE, anchor, rotation), 5 ô Shop, bản ghi Idempotency.
  - `POST /api/runs`: đặt đồ khởi đầu theo luật T1 (1), Vàng `11`, roll Shop đầu tiên theo luật T1 (3).
  - `GET /api/runs/{runId}` và `GET /api/catalog`. `RunState` lấy `recipeLinks` từ `RecipeCrafter` và `buildStats` từ engine; server không tự viết luật lưới hay luật ghép.
  - Hạ tầng dùng chung cho mọi mutation về sau: header `Idempotency-Key`, Redisson lock theo `runId`, lỗi RFC 9457 có `code` thuộc `ErrorCode`.
  - Test Testcontainers (Postgres + Redis) gọi HTTP thật.
- **File dự kiến:** `engine/layout/BuildStats.java` + test, `migration/V1__runs.sql`, `server/run/{RunController,RunService,RunRepository,RunStateMapper,StarterLayout}.java`, `server/catalog/CatalogController.java`, `server/shop/ShopRoller.java`, `server/web/{RunLock,IdempotencyStore,ProblemDetailsAdvice}.java`, `server-test/run/*IntegrationTest.java`, `backend/gradle/libs.versions.toml` (nếu cần thêm dependency).
- **Commit:**
  - `feat(battle-engine): compute static build stats from a layout`
  - `feat(game-server): create and read runs under per-run lock and idempotency`

Tiêu chí pass (`:game-server:test` trong `./scripts/verify.sh`):
- [ ] Tạo Run cho từng Class trong 4 Class: `201`, Tim `5`, Cúp `0`, Round `1`, Vàng `11`, 5 ô Shop, `STARTER_BACKPACK` ở `(2,2)`, Túi Class ở `(6,2)`, đồ khởi đầu đúng tọa độ ghi ở F-01.
- [ ] Shop Round 1 chỉ có món `COMMON`/`RARE` thuộc `ALL` hoặc Class của Run (kiểm trên ít nhất 200 seed).
- [ ] Gửi lại cùng `Idempotency-Key` và cùng body: trả cùng status và body, DB chỉ có 1 Run. Cùng key, body khác: `409 IDEMPOTENCY_KEY_REUSED`. Thiếu header: `400 VALIDATION_FAILED`.
- [ ] Test giữ lock của Run rồi gọi mutation: `409 RUN_LOCKED`.
- [ ] Mọi lỗi trả `application/problem+json` có `code`. Run không tồn tại: `404 NOT_FOUND`.
- [ ] `./scripts/verify.sh` exit 0, ArchUnit của `battle-engine` vẫn xanh.

## [ ] T3: Shop & Grid mutations + khóa tia Recipe

- **Subagent:** `engine-dev`
- **Bị chặn bởi:** T2
- **Làm gì:**
  - Shop: `buy` (đích GRID hoặc STORAGE), `sell`, `roll` (`2g`), `reserve` (`0g`).
  - Grid: `place` (từ Grid hoặc Storage; đè đúng 1 món thì món cũ vào Storage, đè từ 2 món thì từ chối), `rotate` (giữ anchor, D3), `storage`, `bags/place` (chỉ Túi trống và `movable`), `crafting/locks`.
  - Mọi mutation đi qua hạ tầng lock + Idempotency của T2 và trả `RunState` đầy đủ, `recipeLinks` phản ánh Lock.
  - Engine: thêm thao tác gỡ/dời Túi vào `Backpack` nếu hiện chưa có.
- **File dự kiến:** `server/shop/{ShopController,ShopService}.java`, `server/grid/{GridController,GridService}.java`, `server/crafting/CraftingLockController.java`, `migration/V2__crafting_locks.sql`, `engine/grid/Backpack.java` (nếu cần) + test, `server-test/shop/*IntegrationTest.java`, `server-test/grid/*IntegrationTest.java`.
- **Commit:**
  - `feat(game-server): add shop buy, sell, roll and reserve`
  - `feat(game-server): add grid place, rotate, storage, bag mode and recipe locks`

Tiêu chí pass (`:game-server:test`):
- [ ] Roll trừ `2` Vàng, ô Reserve giữ nguyên offer. Vàng `< 2`: `422 NOT_ENOUGH_GOLD`, state không đổi.
- [ ] Bán món hoàn `floor(price × sellRefundPermille / 1000)` (món `5g` hoàn `2g`, Heo Đất hoàn đủ `4g`). Bán `STARTER_BACKPACK` hoặc Túi Class: `422 NOT_SELLABLE`. Bán Túi còn đồ: `422 BAG_NOT_EMPTY`.
- [ ] Mua vào GRID và STORAGE trừ đúng giá (giá sale nếu `onSale`), ô vừa mua trống. Ô trống: `422 SHOP_SLOT_EMPTY`.
- [ ] Đặt đè đúng 1 món: món cũ nằm trong `storage`. Đè 2 món: `422 PLACEMENT_OVERLAPS_MULTIPLE`. Ô khóa: `422 PLACEMENT_ON_LOCKED_CELL`. Ra ngoài lưới: `422 PLACEMENT_OUT_OF_BOUNDS`. Mỗi ca từ chối đều giữ nguyên state.
- [ ] Món thứ 13 vào Storage, kể cả qua auto-swap: `422 STORAGE_FULL`.
- [ ] Dời Túi còn đồ: `422 BAG_NOT_EMPTY`, state không đổi.
- [ ] Run `CHAOS` có 2 Pop Cat cùng kề 1 Ớt: `recipeLinks` có 1 `GOLD` (Pop Cat có `(y, x)` nhỏ hơn) và 1 `BLUE`. Khóa tia `GOLD` thì tia đó thành `BLUE`, `locked: true`. Cặp không tồn tại: `422 RECIPE_LINK_NOT_FOUND`.
- [ ] `./scripts/verify.sh` exit 0.

## [ ] T4: FIGHT: Ghost, Bot Fallback, mô phỏng, auto-craft, sang Round

- **Subagent:** `engine-dev`
- **Bị chặn bởi:** T3
- **Làm gì:**
  - Engine: hàm thuần chạy trigger `SHOP_START`/`SHOP_END` và action `GOLD` (kèm condition `STAR_TARGET_COUNT_AT_LEAST`, `BAG_ITEM_COUNT_AT_LEAST`) trên layout, trả lượng Vàng cộng thêm.
  - `POST /api/runs/{runId}/battles`: chạy `SHOP_END`, chụp ghost snapshot, ghép ghost cùng Round hoặc BOT theo T1 (5), gọi `BattleSimulator`, map `LEFT`/`RIGHT`/`DRAW` sang `WIN`/`LOSS`/`DRAW`, chạy `RecipeCrafter` với Lock của Run, cập nhật Tim/Cúp/status/phase theo STATECHART mục 1 và T1 (6), sang Round mới: `gold += 10 + min(round, 6)` (cộng dồn Vàng dư), chạy `SHOP_START`, roll Shop mới, giữ ô Reserve.
  - Lưu replay; `GET /api/battles/{battleId}/replay` trả lại đúng replay đó.
  - Không làm nút FIGHT trên UI và overlay craft: thuộc Phase 4 (F-06, F-07).
- **File dự kiến:** `engine/shop/ShopGoldEffects.java` + test, `migration/V3__ghosts_and_battles.sql`, `server/battle/{BattleController,BattleService,GhostMatchmaker,BotGhostFactory,LoadoutMapper,ReplayRepository}.java`, `server/run/RoundProgression.java`, `server-test/battle/*IntegrationTest.java`.
- **Commit:**
  - `feat(battle-engine): evaluate shop gold effects on a layout`
  - `feat(game-server): fight ghosts or bots, auto-craft and advance the round`

Tiêu chí pass (`:game-server:test`):
- [ ] DB chưa có ghost cùng Round: `opponent.kind = BOT`. Có ghost cùng Round của Run khác: `opponent.kind = GHOST`. Không bao giờ ghép với ghost của chính Run đó.
- [ ] `events` mở đầu bằng `BattleStarted`, kết thúc bằng `BattleEnded`. `outcome`, `trophyDelta`, `heartsRemaining`, `runStatus` khớp `winner`.
- [ ] Run có 1 tia `GOLD` (Beluga + Heo Đất): sau trận `crafted` có Beluga Tỉ Phú với `placedIn` đúng, 2 nguyên liệu biến mất khỏi `RunState`.
- [ ] Sang Round 2: Vàng = Vàng dư + `12` + Vàng từ `SHOP_END`/`SHOP_START`; Run `RICH` có Heo Đất nhận thêm `+1g`.
- [ ] Tim về `0`: `status GAME_OVER`, `phase ENDED`. Đạt 10 Cúp: theo luật T1 (6). Mutation Shop/Grid khi `phase ENDED`: `422 WRONG_PHASE`.
- [ ] Gửi lại FIGHT cùng `Idempotency-Key`: cùng `battleId`, không sinh trận thứ 2. `GET /api/battles/{battleId}/replay` trả body giống hệt từng byte.
- [ ] `./scripts/verify.sh` exit 0.

## [ ] T5: DTO từ OpenAPI, Pure TS Grid Geometry, màn chọn Class + HUD + Balo

- **Subagent:** `ui-dev`
- **Bị chặn bởi:** T1 (bắt đầu); T2 đã merge (nghiệm thu F-01)
- **Làm gì:**
  - Script `gen:api` sinh type từ `docs/API_CONTRACT.yaml` vào thư mục generated (commit cả output). Chọn generator chỉ sinh type; kiểm bằng context7 rằng nó resolve được `$ref` sang `../catalog/schema/common.schema.json` trước khi cài. Thêm bước vào `scripts/verify.sh`: chạy lại `gen:api` rồi `git diff --exit-code` trên thư mục generated.
  - Parse `GET /api/catalog` và `RunState` một lần ở biên thành model có kiểu.
  - Pure TS Grid Geometry, nằm ngoài component: xoay `(dx,dy) → (-dy,dx)` + chuẩn hóa, anchor `(y, x)` nhỏ nhất, phân loại vị trí thả (hợp lệ / auto-swap / snap-back kèm lý do), Star Solver (khớp tag A1, Đá Quý 1 lần cho mỗi cặp món đích và tag A2, bỏ ô Sao ngoài lưới hoặc trên ô khóa, món lớn chỉ tính 1 liên kết).
  - Màn chọn 1/4 Class, HUD (Tim, Cúp, Round, Vàng, badge Class), Balo `7×9` ô `48px` với 3 layer L1–L3 (lưới + Túi, khối món viền theo Rarity, SVG ô Sao xám/vàng + tia `recipeLinks` Xanh/Vàng), Storage Box, Shop Dock chỉ hiển thị, Live Build Stats Bar hiển thị `RunState.buildStats`. Sprite thuộc Phase 4; Phase 3 vẽ món bằng khối màu kèm tên.
  - Dev proxy `/api` sang `localhost:8080`.
- **File dự kiến:** `frontend/package.json`, `frontend/package-lock.json`, `frontend/angular.json`, `frontend/proxy.conf.json`, `scripts/verify.sh`, `app/api/generated/*`, `app/api/run-api.ts`, `app/catalog/{catalog-parser,catalog-store}.ts` + spec, `app/grid-geometry/{polyomino,placement,star-solver}.ts` + spec, `app/class-select/*`, `app/shop/{hud,backpack-grid,storage-box,shop-dock,build-stats-bar}/*`, `app/app.routes.ts`, `app/app.config.ts`.
- **Commit:**
  - `feat(frontend): generate API types and add pure TS grid geometry`
  - `feat(frontend): add class select, HUD and backpack view`

Tiêu chí pass:
- [ ] Vitest (`npm test` trong `./scripts/verify.sh`): xoay 4 lần ra lại hình gốc cho mọi shape trong catalog; ô Sao xoay theo món; 2×2 chạm 2 ô Sao của cùng 1 món tính 1 liên kết; ô Sao ngoài lưới hoặc trên ô khóa không sáng; thả đè 0/1/≥2 món ra đúng hợp lệ/auto-swap/snap-back.
- [ ] Sửa tay 1 file generated thì `./scripts/verify.sh` fail ở bước kiểm DTO; chạy lại `gen:api` thì xanh.
- [ ] Không có interface DTO viết tay song song với type generated.
- [ ] Playwright F-01 với backend T2: cả 4 Class đúng HUD (`5/5`, `0/10`, Round `1`, `11` Vàng) và đúng tọa độ đồ khởi đầu; `0` console/page error; đính kèm screenshot.
- [ ] `./scripts/verify.sh` exit 0 (ESLint `meow/*` xanh, không có `eslint-disable`).

## [ ] T6: Kéo-Thả-Xoay bằng Pointer Events + mutation lạc quan

- **Subagent:** `ui-dev`
- **Bị chặn bởi:** T5 (bắt đầu); T3 đã merge (nghiệm thu F-02 → F-05)
- **Làm gì:**
  - Máy trạng thái thuần cho STATECHART mục 2 (`Idle`, `HoldingItem`, `BagMode`, `HoldingBag`, các nhánh kết thúc), có unit test, nằm ngoài component.
  - `pointerdown/move/up` trên lưới `48px` + floating layer L4: kéo từ Shop, Grid, Storage; ghost xanh/đỏ dùng Pure TS Geometry của T5; xoay `90°` bằng `R` và chuột phải (`preventDefault`, không hiện context menu); ô Sao sáng vàng ngay khi đang kéo.
  - Thả: mua, đặt, auto-swap (món cũ lên tay), snap-back, cất Storage, bán ở Sell zone. Bag Mode: chỉ nhấc Túi trống `movable`. Nút Roll, nút Reserve, bấm tia Recipe để Lock.
  - Mỗi thao tác áp lạc quan, gửi kèm `Idempotency-Key` UUID mới; nhận `409`/`422` thì quay về `RunState` của server.
- **File dự kiến:** `app/shop/interaction/{drag-machine,drag-machine.spec,pointer-drag,rotation-keys}.ts`, `app/shop/{backpack-grid,shop-dock,storage-box,sell-zone,recipe-lines}/*`, `app/shop/run-store.ts` + spec, `app/api/run-api.ts`.
- **Commit:**
  - `feat(frontend): drag, rotate, auto-swap and snap-back with pointer events`
  - `feat(frontend): add bag mode, sell, roll, reserve and recipe locks`

Tiêu chí pass:
- [ ] Vitest: mọi chuyển trạng thái ở STATECHART mục 2 có test; phản hồi `409`/`422` đưa store về đúng `RunState` của server.
- [ ] Playwright F-02: ghost xanh/đỏ, xoay bằng `R` và chuột phải, auto-swap, snap-back giữ nguyên Vàng, reload ra đúng state server.
- [ ] Playwright F-03: dời và xoay Túi trống; Túi có đồ không nhấc được; bán Túi khởi đầu bị từ chối.
- [ ] Playwright F-04: ô Sao vàng + tooltip `1/N ★ active`, 2×2 tính 1 lần, 1 tia Vàng + 1 tia Xanh, Lock chuyển Xanh, Live Build Stats Bar đổi theo bước T1 thêm vào.
- [ ] Playwright F-05: bán hoàn `floor(price × 50%)`, Reserve rồi Roll trừ `2` Vàng và ô Reserve giữ nguyên.
- [ ] Mọi flow `0` console/page error, có screenshot và tóm tắt console.
- [ ] `./scripts/verify.sh` exit 0 (`meow/no-native-drag` xanh: không `draggable`, không CDK drag-drop).

## Cổng hoàn tất Phase 3

- [ ] Merge cả Worktree A và B vào `main`; `./scripts/verify.sh --full` exit 0 trên `main`.
- [ ] `qa-slop-hunter` chạy lại F-01 → F-05 trên `main`: `0` console/page error.
- [ ] User đánh dấu Phase 3 hoàn tất trong `docs/ROADMAP.md`.

Ngoài scope Phase 3: Replay animation, nút FIGHT trên UI, overlay auto-craft, sprite pixel (Phase 4); endpoint `/subclass`, `/victory-choice`, Survival (Phase 5); SFX; Kafka.

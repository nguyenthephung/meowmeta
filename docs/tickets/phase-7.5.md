# Phase 7.5 Tickets: Gem Socketing, Potion Chains, Vouchers & Armor Interlock

Trạng thái: **Chờ duyệt (`[ ]` — chưa triển khai code).**
Phạm vi theo `docs/ROADMAP.md` `[ACTIVE] Phase 7.5` và định hướng khung ở `docs/DESIGN_PHASE_6.5.md` mục 6:
1. **Liên Kết Giáp (`4A` — Armor Interlock) & 3 Túi Chuyên Dụng `EPIC`** (vào Pool Túi tách riêng đã có từ Phase 6.5).
2. **Khảm Ngọc 3 Ngữ Cảnh (`WEAPON | ARMOR | BAG`) & Nâng Cấp Ngọc 3 Bậc** (`RecipeCrafter` D2).
3. **Chuỗi Đồ Uống Phản Ứng (Potion Chains)** (`ON_HP_BELOW` + `ON_OUT_OF_STAMINA` + `RETRIGGER` dọc sao có hướng).
4. **Rổ Hàng Gầm Bàn của Dì Tư (Vouchers / Augments)** (`phase AUGMENT_SELECT` ở Round 3 & Round 8).
5. **Cân Bằng Meta `v7.5`, Bot Army `v7.5`, E2E (`F-19`–`F-22`) & Cổng QA.**

> **Lưu ý về file lưu:** `docs/ROADMAP.md` đánh dấu `[ACTIVE]` là **Phase 7.5** (Phase 2 đã hoàn thành từ `docs/tickets/phase-2.md`), nên danh sách này được lưu tại `docs/tickets/phase-7.5.md` để không ghi đè lịch sử Phase 2.

---

## Ràng buộc bất biến (bắt buộc giữ xanh ở mọi ticket)
- **Locked decisions (`D1–D5`, `A1–A3`, `N1–N3`):**
  - Không thêm giá trị mới vào `StatusType` (giữ đúng 11 trạng thái, `D5`).
  - `A2` (`starTag` trên Đá Quý đặt ngoài lưới) giữ nguyên và tách bạch hoàn toàn với `socketContext` (khi Đá Quý được khảm vào món/túi); không sửa quyết định khóa nếu chưa có phê duyệt của user + sửa `docs/GDD.md` trong cùng diff.
  - `D2` (`RecipeCrafter` 1 lượt, bảo toàn `2 → 1`): nâng cấp Ngọc 3 bậc tái dùng nguyên `RecipeCrafter`.
  - `D1` & `N3`: `battle-engine` Pure Java 21, fixed-point integer, `SeededRng`, zero `float`/`double`, zero Spring/JPA, ArchUnit + 6 `jqwik` properties xanh; `frontend/src/app/arena/` không timer/`effect()`, chỉ `BattleReplayScheduler` điều khiển đồng hồ.
  - `R1–R6`: lưới Balo `7×9` phẳng 2D (không tổ tiên `transform`/`perspective`/`filter`), mọi lớp trang trí `pointer-events: none`, tôn trọng `prefers-reduced-motion: reduce`, bảng màu Endesga 32, font `VT323`.
- **Art Gate (`tools/tests/test_sprites.py`):** Mọi món, ngọc, hoặc túi mới thêm vào `catalog/items.json` / `catalog/bags.json` bắt buộc có sprite pixel `<CODE>.png` tại `frontend/public/assets/sprites/` đúng kích thước bounding box (`64px`/ô, bảng màu Endesga 32) qua `tools/pixelize.py` trước khi chốt ticket.
- **Song song hóa Git Worktree:** Phase `[ACTIVE]` là **Phase 7.5** (không phải Phase 3 hay Phase 5). Khuyến nghị chạy **tuần tự** `7.5-T1 → 7.5-T2 → 7.5-T3 → 7.5-T4 → 7.5-T5` vì các ticket cùng chạm `catalog/items.json`, `catalog/schema/effect.schema.json`, `docs/API_CONTRACT.yaml` và đánh số Flyway liên tiếp (`V11`, `V12`). *(Lưu ý: chỉ có `7.5-T3` là độc lập logic với `7.5-T2`, nhưng vẫn nên nối sau `7.5-T2` để tránh merge conflict trên `catalog/items.json` và `effect.schema.json`.)*

---

## Quyết định thiết kế cần user chốt trước khi chạy `7.5-T1` (Q1–Q4)
- [ ] **Q1 (`7.5-T1` — Tham số Liên Kết Giáp `4A` & 3 Túi `EPIC`):**
  - `armorInterlock` trong `catalog/rules.json`: mỗi món `ARMOR` khác `itemCode` kề trực giao (tương tự `foodCombo` `A3`) cộng **`+10%` Block tạo ra (`blockBonusPermille: 100`)** cho cả hai món (khuyến nghị, giữ cân bằng không đẩy HP ảo quá cao) hay cộng Block phẳng đầu trận?
  - 3 Túi `EPIC` (`shopEligible: true`, xuất hiện từ Round `5+` trong `shop.tiers[].bagRarityWeights`): `THERMAL_FOOD_BAG` (*Túi Giữ Nhiệt*, `2×2`, đồ ăn bên trong `+15%` tốc độ & `+15%` hồi máu), `INSULATED_TECH_BAG` (*Túi Cách Điện*, `2×2`, đầu trận xóa/kháng `2` stack `COLD`/`BURN` + `+8 Block`), `GEM_JEWEL_BOX` (*Hộp Đựng Ngọc*, `2×2`, tăng `+30%` hiệu lực Ngọc đặt trong hoặc khảm vào Túi, mở `socketCapacity: 2` ở `7.5-T2`).
- [ ] **Q2 (`7.5-T2` — Khảm Ngọc 3 Ngữ Cảnh & 3 Bậc Ngọc):**
  - Đá Quý (`GEM`) đặt ngoài lưới **giữ nguyên cơ chế 4 ô Sao `A2`**, đồng thời có thể kéo thả khảm vào món/túi có `socketCapacity > 0` để kích hoạt hiệu ứng theo `socketContext` (`WEAPON` / `ARMOR` / `BAG`) — không vi phạm `A2`.
  - 3 bậc Ngọc: dùng `4` Ngọc hiện có (`RUBY_GEM`, `EMERALD_GEM`, `SAPPHIRE_GEM`, `TOPAZ_GEM`) làm **Bậc 1 (`Chipped/Thô`)** hoặc thêm bậc `CHIPPED_*` / `FLAWLESS_*`? *(Khuyến nghị: giữ 4 mã cũ làm Bậc 1 `COMMON/RARE` để không phá công thức/sprite cũ, thêm 4 mã Bậc 2 `POLISHED_*_GEM` (`EPIC`) và 4 mã Bậc 3 `FLAWLESS_*_GEM` (`LEGENDARY`) ghép `2 → 1` cùng loại bằng `RecipeCrafter` D2).*
  - Tháo Ngọc (Unsocket): miễn phí trong Shop Phase, trả Ngọc về Storage Box (từ chối `422 STORAGE_FULL` nếu Storage Box đủ 12 món). Khi bán món đang khảm Ngọc: hoàn thêm tiền bán của Ngọc hay bắt tháo trước? *(Khuyến nghị: tự hoàn trả Ngọc về Storage Box nếu còn chỗ; nếu Storage Box đầy trả `422 STORAGE_FULL` để không bao giờ mất Ngọc ngoài ý muốn).*
- [ ] **Q3 (`7.5-T3` — Chuỗi Đồ Uống Phản Ứng):**
  - Chặn vòng lặp vô hạn trong `RETRIGGER` dây chuyền bằng tập `visited` theo từng đợt phản ứng (mỗi bình đồ uống phản ứng tối đa `1` lần trong cùng 1 đợt kích hoạt, tối đa `4` mắt xích/đợt).
  - Thêm `4` bình đồ uống phản ứng mới (`POTION`/tag `FOOD` + `ACCESSORY`, không thêm Tag mới nếu không cần — hoặc đề xuất thêm tag `POTION`? *(Khuyến nghị: dùng tag sẵn có `FOOD` kết hợp `starSlots` chấp nhận `FOOD` để tái dùng trọn bộ combo Đồ ăn `A3` và `THERMAL_FOOD_BAG`, không phá `A1`)*).
- [ ] **Q4 (`7.5-T4` — Rổ Hàng Gầm Bàn của Dì Tư — `AUGMENT_SELECT`):**
  - Xuất hiện đúng **2 lần mỗi Run**: đầu **Round 3** (bậc `SILVER`/mở lối chơi) và đầu **Round 8** (bậc `GOLD`/bẻ luật giữa trận), không đụng Round 5 (`SUBCLASS_SELECT`).
  - Tổng **12 thẻ Augment** (`6` bậc Round 3 + `6` bậc Round 8, chia đều nhóm Kinh tế/Shop và nhóm Chiến đấu); mỗi lần rút `3` thẻ đôi một khác nhau từ `SeededRng(subSeed(4, round, 0))`, không rút trùng thẻ đã chọn.

---

## Bảng Tổng Quan Thứ Tự Thực Thi

**Viết tắt đường dẫn:**
- `engine/` = `backend/battle-engine/src/main/java/dev/meowmeta/engine/`
- `engine-test/` = `backend/battle-engine/src/test/java/dev/meowmeta/engine/`
- `server/` = `backend/game-server/src/main/java/dev/meowmeta/server/`
- `server-test/` = `backend/game-server/src/test/java/dev/meowmeta/server/`
- `migrations/` = `backend/game-server/src/main/resources/db/migration/`
- `fe-app/` = `frontend/src/app/`

| # | Ticket (Vertical Slice) | Phụ thuộc | Subagent phụ trách | Commit dự kiến |
| :-: | :-- | :-: | :-- | :-: |
| **`7.5-T1`** | Liên Kết Giáp (`4A`) & 3 Túi Chuyên Dụng `EPIC` | — | `architect` (schema) → `engine-dev` → `ui-dev` | 2 commits |
| **`7.5-T2`** | Khảm Ngọc 3 Ngữ Cảnh (`WEAPON\|ARMOR\|BAG`) & Nâng Cấp Ngọc 3 Bậc | `7.5-T1` | `architect` (contract) → `engine-dev` → `ui-dev` | 2 commits |
| **`7.5-T3`** | Chuỗi Đồ Uống Phản Ứng (`ON_HP_BELOW` / `ON_OUT_OF_STAMINA` + `RETRIGGER`) | `7.5-T2` *(độc lập logic, tuần tự tránh conflict)* | `engine-dev` → `ui-dev` | 2 commits |
| **`7.5-T4`** | Rổ Hàng Gầm Bàn của Dì Tư (`AUGMENT_SELECT` Round 3 & Round 8) | `7.5-T2` | `architect` (contract/statechart) → `engine-dev` → `ui-dev` | 2 commits |
| **`7.5-T5`** | Cân Bằng Meta `v7.5`, Bot Army `v7.5`, E2E (`F-19`–`F-22`), Docs & QA Gate | `7.5-T1`..`7.5-T4` | `engine-dev` → `ui-dev` → `qa-slop-hunter` | 2 commits |

---

## [ ] `7.5-T1`: Liên Kết Giáp (`4A`) & 3 Túi Chuyên Dụng `EPIC`

- **Phụ thuộc:** Không (có thể bắt đầu ngay sau khi chốt `Q1` và chuẩn bị 3 sprite Túi `EPIC`).
- **Subagent phụ trách:** `architect` (cập nhật `rules.schema.json`) → `engine-dev` (`catalog/`, `battle-engine`, `game-server`) → `ui-dev` (`frontend/`).
- **Lát dọc end-to-end:** Đặt 2 món `ARMOR` khác loại kề cạnh trực giao trong Balo sẽ hiện liên kết Giáp sống, cộng thưởng Block thực trong `battle-engine`, và Shop từ Round 5+ roll được 3 Túi chuyên dụng `EPIC` (`THERMAL_FOOD_BAG`, `INSULATED_TECH_BAG`, `GEM_JEWEL_BOX`) với túi vải riêng trên lưới `7×9`.
- **Phạm vi triển khai:**
  - [ ] **Schema & Catalog:**
    - Thêm `armorInterlock` (`{ "blockBonusPermille": 100 }`) vào `catalog/schema/rules.schema.json`, `catalog/rules.json`, và `catalog/schema/fixtures/valid/rules.json`.
    - Mở rộng `shop.tiers[].bagRarityWeights` trong `catalog/rules.json` thêm bậc `EPIC` từ Round `5+` (ví dụ R5–7: `65:30:5`, R8–11: `50:38:12`, R12–18: `42:40:18`).
    - Thêm 3 Túi `EPIC` vào `catalog/bags.json`: `THERMAL_FOOD_BAG`, `INSULATED_TECH_BAG`, `GEM_JEWEL_BOX` (tuân thủ `material` chỉ `CLOTH`/`LEATHER`, `shopEligible: true`, `sellable: true`, `movable: true`).
    - Sinh đủ 3 sprite `<CODE>.png` (`128×128`) vào `frontend/public/assets/sprites/` (và patch vải túi nếu cần trong `tools/build_ui_kit.py`).
  - [ ] **Battle Engine & Game Server:**
    - Parse `ArmorInterlockRule` trong `Rules.java` & `CatalogLoader.java`; tính số hàng xóm `ARMOR` khác `itemCode` trực giao trong `SourceEffects.java` / `PassiveEffect.java` (y hệt `FoodComboRule` `A3`) và cộng khuếch đại Block trong `ActionHandlers.java` + `BuildStats.java`.
    - Cập nhật `ShopRoller.java` hỗ trợ bucket `EPIC` trong Pool Túi (giữ `DRAWS_PER_SLOT = 4` và không trùng mã trên 5 ô).
    - Cập nhật `tools/validate_catalog.py` & `tools/tests/test_catalog_roster.py` kiểm tra tổng số Túi (`9 → 12`).
  - [ ] **Frontend:**
    - Thêm hàm thuần `armorInterlockLinks(backpack, catalog)` trong `fe-app/grid-geometry/` (song song `star-solver.ts`), hiển thị huy hiệu/viền liên kết Giáp khi hover hoặc kéo món `ARMOR` trên `BackpackGrid`, cộng ghi chú trong `tooltip-view.ts` và `strings.vi.ts`.
    - Hỗ trợ hiển thị 3 Túi `EPIC` ở Shop (`market-mat`), Bag Mode, Storage Box và Arena.
- **Danh sách file dự kiến:**
  - *Sửa:* `catalog/schema/rules.schema.json`, `catalog/rules.json`, `catalog/bags.json`, `catalog/schema/fixtures/valid/rules.json`, `engine/catalog/{Rules,CatalogLoader}.java`, `engine/battle/{SourceEffects,ActionHandlers,BuildStats}.java`, `server/shop/ShopRoller.java`, `tools/validate_catalog.py`, `tools/tests/{test_validate_catalog.py,test_catalog_roster.py}`, `fe-app/catalog/catalog-parser.ts`, `fe-app/shop/backpack-grid/{backpack-view.ts,backpack-grid.ts,backpack-grid.html}`, `fe-app/shop/tooltip/tooltip-view.ts`, `fe-app/i18n/strings.vi.ts`.
  - *Tạo mới:* `engine/catalog/ArmorInterlockRule.java`, `engine-test/battle/ArmorInterlockTest.java`, `fe-app/grid-geometry/armor-interlock.ts` + `.spec.ts`, `frontend/public/assets/sprites/{THERMAL_FOOD_BAG,INSULATED_TECH_BAG,GEM_JEWEL_BOX}.png`.
- **Tiêu chí Pass/Fail đo được:**
  - [ ] `./scripts/verify.sh` exit `0` (Catalog schema, `test_sprites.py`, ArchUnit, 6 `jqwik` properties, ESLint `meow/*`, Angular tests & build).
  - [ ] `ArmorInterlockTest`: 2 `ARMOR` khác `itemCode` kề cạnh trực giao tăng đúng `blockBonusPermille` Block; 2 bản sao cùng `itemCode` hoặc chỉ chạm chéo góc cộng `0%`.
  - [ ] `ShopRollerTest`: Monte Carlo `10.000` lượt xác nhận Túi `EPIC` không xuất hiện ở Round `1–4` (`0%`) và xuất hiện đúng trọng số ở Round `5–18`, giữ `5` ô không trùng mã.
  - [ ] Playwright (local stack): mua/đặt 1 Túi `EPIC` ở Bag Mode và đặt 2 món `ARMOR` khác loại kề nhau → thấy liên kết Giáp trên tooltip & lưới, chiến đấu thành công với `0` console/page error.
- **Gợi ý Conventional Commits:**
  1. `feat(engine): add Armor Interlock rule and 3 EPIC specialized bags`
  2. `feat(frontend): render Armor Interlock indicators and EPIC bag visuals`

---

## [ ] `7.5-T2`: Khảm Ngọc 3 Ngữ Cảnh (`WEAPON | ARMOR | BAG`) & Nâng Cấp Ngọc 3 Bậc

- **Phụ thuộc:** `7.5-T1` *(tận dụng `GEM_JEWEL_BOX` đã có để gắn `socketCapacity: 2`, tránh conflict trên `catalog/bags.json`)*.
- **Subagent phụ trách:** `architect` (`docs/API_CONTRACT.yaml`, `catalog/schema/*`) → `engine-dev` (`V11`, `battle-engine`, `game-server`, `catalog/`) → `ui-dev` (`frontend/`).
- **Lát dọc end-to-end:** Người chơi có thể ghép 2 Đá Quý cùng loại qua Auto-Craft (`RecipeCrafter` D2) để nâng bậc (`Bậc 1 → Bậc 2 → Bậc 3`), kéo thả Đá Quý khảm thẳng vào ô lỗ khảm (`socketCapacity: 1..3`) trên Vũ khí / Giáp / Túi, tháo ra về Storage Box, và hiệu ứng khảm theo đúng ngữ cảnh `WEAPON | ARMOR | BAG` chạy tất định trong trận (kể cả trên Ghost PvP).
- **Phạm vi triển khai:**
  - [ ] **Schema & OpenAPI Contract (`architect`):**
    - `catalog/schema/item.schema.json` & `bag.schema.json`: thêm `socketCapacity` (`integer`, `0..3`, default `0`).
    - `catalog/schema/effect.schema.json`: thêm trường optional `socketContext` (`enum: ["WEAPON", "ARMOR", "BAG"]`), parser invariant cấm đặt cùng lúc `starTag` và `socketContext` trên 1 `Effect` (tách bạch tuyệt đối với `A2`).
    - `docs/API_CONTRACT.yaml`:
      - Thêm `sockets: ItemCode[]` (default `[]`) trên `ItemPlacement` và `BagPlacement`.
      - Thêm `POST /api/runs/{runId}/grid/socket` (`SocketGemRequest { gemInstanceId, hostInstanceId }`) và `POST /api/runs/{runId}/grid/unsocket` (`UnsocketGemRequest { hostInstanceId, socketIndex }`), yêu cầu `Idempotency-Key` + `X-Guest-Id` + Run Lock.
      - Thêm `ErrorCode`: `NOT_A_GEM`, `NO_SOCKET_CAPACITY`, `SOCKET_FULL`, `SOCKET_INDEX_OUT_OF_RANGE`.
      - Chạy `(cd frontend && npm run gen:api)` cập nhật `fe-app/api/generated/api-contract.ts`.
  - [ ] **Catalog & Sprites:**
    - Cập nhật 4 Ngọc hiện có (`RUBY_GEM`, `EMERALD_GEM`, `SAPPHIRE_GEM`, `TOPAZ_GEM`) thêm 3 khối `effects` có `socketContext: WEAPON | ARMOR | BAG` (giữ nguyên `4 ★` và `starTag` của `A2`).
    - Thêm 8 Ngọc nâng cấp (`4` Bậc 2 `POLISHED_*_GEM` + `4` Bậc 3 `FLAWLESS_*_GEM`, `shopEligible: false`) trước 12 Subclass Relic trong `catalog/items.json`, kèm `8` công thức ghép cùng loại (`2 → 1`) trong `catalog/recipes.json`.
    - Gán `socketCapacity` (`1..3`) cho nhóm Vũ khí/Giáp/Túi chọn lọc (gồm `GEM_JEWEL_BOX: 2`).
    - Sinh 8 sprite Ngọc mới (`64×64`, Endesga 32) vào `frontend/public/assets/sprites/`.
  - [ ] **Database, Game Server & Battle Engine (`engine-dev`):**
    - Flyway `V11__inventory_sockets.sql`: bảng `run_inventory_sockets (run_id, host_instance_id, socket_index, gem_code)` + lưu `sockets[]` trong JSON snapshot của `ghosts` và `BattleReplay`.
    - `GridController` / `GridService` / `RunInventory` / `RunRepository` / `RunStateMapper`: xử lý `socket`, `unsocket`, bán món có Ngọc (trả Ngọc về Storage Box hoặc `422 STORAGE_FULL`), và `PostBattleCraft` giữ toàn vẹn Ngọc khi ghép/di chuyển.
    - `battle-engine`: `PlacedItem` / `PlacedBag` mang `List<ItemCode> sockets`; `SourceEffects.java` biên dịch `socketContext` theo loại host (`WEAPON`/`CAT` → `WEAPON`, `ARMOR` → `ARMOR`, `Bag` → `BAG`), hỗ trợ `GEM_JEWEL_BOX` khuếch đại Ngọc. Cập nhật `BuildStats.java` và kiểm chứng 6 `jqwik` properties (bổ sung invariant bảo toàn Ngọc).
  - [ ] **Frontend (`ui-dev`):**
    - Cập nhật `catalog-parser.ts`, `effect-parser.ts`, `effect-text.ts`, `run-api.ts`, `optimistic-run.ts`, `run-store.ts`.
    - `drag-machine.ts` & `backpack-grid`: khi đang cầm `GEM`, làm nổi bật món/túi còn lỗ khảm trống (giữ phẳng 2D `R1–R6`); thả lên host sẽ gọi `socket` thay vì auto-swap khi host có lỗ trống.
    - Hiển thị chấm lỗ khảm (`socket-pips`) trên món/túi trong Balo và Arena; bấm vào chấm đã khảm để `unsocket` về Storage Box; `item-tooltip.html` hiển thị rõ 3 ngữ cảnh `Vũ khí / Giáp / Túi` của Đá Quý và danh sách Ngọc đã khảm trên host.
- **Danh sách file dự kiến:**
  - *Sửa:* `catalog/schema/{item,bag,effect}.schema.json`, `catalog/{items,bags,recipes}.json`, `docs/API_CONTRACT.yaml`, `fe-app/api/generated/api-contract.ts`, `engine/catalog/{Item,Bag,Effect,EffectParser,CatalogLoader}.java`, `engine/grid/{PlacedItem,PlacedBag}.java`, `engine/battle/{SourceEffects,BuildStats,Loadout}.java`, `server/run/{OwnedPiece,RunInventory,RunRepository,RunStateMapper}.java`, `server/grid/{GridController,GridService}.java`, `server/shop/ShopService.java`, `server/battle/{LoadoutMapper,GhostSnapshot,GhostRepository}.java`, `server/web/ErrorCode.java`, `fe-app/catalog/{catalog-parser,effect-parser,effect-text}.ts`, `fe-app/api/run-api.ts`, `fe-app/shop/{optimistic-run,run-store}.ts`, `fe-app/shop/interaction/drag-machine.ts`, `fe-app/shop/backpack-grid/{backpack-view,backpack-grid}.{ts,html}`, `fe-app/shop/tooltip/{tooltip-view,item-tooltip}.{ts,html}`, `fe-app/i18n/strings.vi.ts`.
  - *Tạo mới:* `migrations/V11__inventory_sockets.sql`, `server/api/{SocketGemRequest,UnsocketGemRequest}.java`, `engine-test/battle/GemSocketingTest.java`, `server-test/grid/SocketIntegrationTest.java`, `frontend/public/assets/sprites/{POLISHED,FLAWLESS}_{RUBY,EMERALD,SAPPHIRE,TOPAZ}_GEM.png`.
- **Tiêu chí Pass/Fail đo được:**
  - [ ] `./scripts/verify.sh` exit `0` (Redocly lint, `verify_generated_api`, `validate_catalog.py`, `test_sprites.py`, ArchUnit, 6 `jqwik` properties, Testcontainers, ESLint `meow/*`, Angular tests & build).
  - [ ] `GemSocketingTest`: cùng 1 `RUBY_GEM` khảm vào `WEAPON`, `ARMOR`, `BAG` kích hoạt đúng 3 hiệu ứng khác nhau; đặt ngoài lưới giữ đúng hành vi `A2` (`starTag`).
  - [ ] `SocketIntegrationTest`: `socket` / `unsocket` tôn trọng `Idempotency-Key` (`409` khi lệch body), trả đúng `422 NOT_A_GEM` / `NO_SOCKET_CAPACITY` / `SOCKET_FULL` / `STORAGE_FULL`, lưu đúng vào `ghosts`, và ghép `2` Ngọc cùng loại sau trận tạo ra Ngọc bậc cao hơn.
  - [ ] Playwright: kéo thả Ngọc vào ô trống trên Vũ khí/Túi → thấy chấm lỗ khảm & tooltip đổi, reload giữ nguyên, bấm tháo về Storage Box thành công, `0` console/page error.
- **Gợi ý Conventional Commits:**
  1. `feat(sockets): add 3-context gem socketing, tier upgrades, V11 migration, and API`
  2. `feat(frontend): add gem socket drag-drop, socket pips, unsocket, and 3-context tooltips`

---

## [ ] `7.5-T3`: Chuỗi Đồ Uống Phản Ứng (Potion Chains)

- **Phụ thuộc:** `7.5-T2` *(độc lập về nghiệp vụ nhưng chạy sau `7.5-T2` để tránh conflict trên `catalog/items.json`, `effect.schema.json` và `battle-engine`)*.
- **Subagent phụ trách:** `engine-dev` (`catalog/`, `battle-engine`) → `ui-dev` (`frontend/`).
- **Lát dọc end-to-end:** Đặt các bình Đồ uống phản ứng dọc theo ô Sao mũi tên 1 chiều; khi Hero tụt HP dưới ngưỡng (`ON_HP_BELOW`) hoặc hết Thể lực (`ON_OUT_OF_STAMINA`), bình đầu chuỗi tự uống và kéo dây chuyền `RETRIGGER` các bình phía sau theo đúng thứ tự tất định, có hiển thị mũi tên chuỗi ở Shop và hiệu ứng nổ chuỗi trên Canvas Arena.
- **Phạm vi triển khai:**
  - [ ] **Schema & Battle Engine (`engine-dev`):**
    - `catalog/schema/effect.schema.json`: bổ sung trigger `ON_OUT_OF_STAMINA` (kích hoạt 1 lần/trận hoặc có `cooldownTicks` tối thiểu khi bất kỳ món nào của chủ sở hữu gặp `OutOfStamina`), và hỗ trợ `RETRIGGER` với mode `ORDERED_STAR_CHAIN` (kích hoạt lần lượt các mục tiêu khớp sao theo thứ tự `(y, x)` kèm tập `visited` chống vòng lặp vô hạn, giới hạn độ sâu chuỗi tối đa `4`).
    - Cập nhật `EffectParser.java`, `Trigger.java`, `TriggerDispatcher.java`, `ActionHandlers.java`, `BattleSimulator.java` (gắn hook gọi `ON_OUT_OF_STAMINA` ngay sau event `OutOfStamina` ở Bước 3, giữ 100% fixed-point & `SeededRng` deterministic).
  - [ ] **Catalog & Sprites (`engine-dev`):**
    - Thêm `4` bình Đồ uống phản ứng vào `catalog/items.json` (trước 12 Relic, ví dụ: `ICED_TEA_FLASK` *Bình Trà Đá Cấp Tốc* — `ON_OUT_OF_STAMINA` hồi Stamina + kích hoạt bình sao trên; `COCONUT_ELIXIR` *Bình Nước Dừa Hồi Sức* — `ON_HP_BELOW 500` hồi HP + Block + kích hoạt bình sao trên; `HERBAL_TONIC_POTION` *Cao Linh Chi Giải Độc* — `ON_HP_BELOW 500` xóa Debuff + Regen + dây chuyền; `ROYAL_LOTUS_ELIXIR` *Trà Sen Hoàng Cung* ghép từ `COCONUT_ELIXIR + PEARL_YOGURT` — công thức mới).
    - Khai báo `starSlots` hướng 1 chiều (`dy = -1` phía trên) để người chơi xếp tháp/chuỗi đồ uống trực quan; thêm `fx` Endesga 32 duy nhất cho từng món.
    - Sinh 4 sprite (`64×64` / `64×128`) vào `frontend/public/assets/sprites/`.
  - [ ] **Frontend (`ui-dev`):**
    - `effect-parser.ts` & `effect-text.ts`: hỗ trợ `ON_OUT_OF_STAMINA` và mô tả dây chuyền phản ứng tiếng Việt rõ ràng.
    - `backpack-view.ts` & `backpack-grid.html`: vẽ biểu tượng sao mũi tên (`data-star-kind="chain"`) phân biệt chuỗi đồ uống phản ứng khi hover/kéo bình đồ uống (giữ chế độ Sao chọn lọc Phase 6.5).
    - `arena` Canvas VFX (`vfx-canvas` / `BattleReplayScheduler`): khi 2+ món Đồ uống kích hoạt trong cùng 1 tick (`ItemTriggered` dây chuyền), phát tia nối `BUBBLE`/`SPARKLE` Endesga 32 dọc dây chuyền (tôn trọng `N3`, `prefers-reduced-motion: reduce`, không timer/`effect()`).
- **Danh sách file dự kiến:**
  - *Sửa:* `catalog/schema/effect.schema.json`, `catalog/{items,recipes}.json`, `engine/catalog/{Trigger,Action,EffectParser}.java`, `engine/battle/{TriggerDispatcher,ActionHandlers,BattleSimulator}.java`, `tools/tests/test_catalog_roster.py`, `fe-app/catalog/{effect-parser,effect-text}.ts`, `fe-app/shop/backpack-grid/{backpack-view,backpack-grid}.{ts,html}`, `fe-app/arena/vfx/**`, `fe-app/i18n/strings.vi.ts`.
  - *Tạo mới:* `engine-test/battle/PotionChainTest.java`, `frontend/public/assets/sprites/{ICED_TEA_FLASK,COCONUT_ELIXIR,HERBAL_TONIC_POTION,ROYAL_LOTUS_ELIXIR}.png`.
- **Tiêu chí Pass/Fail đo được:**
  - [ ] `./scripts/verify.sh` exit `0` (Catalog, `test_sprites.py`, ArchUnit, 6 `jqwik` properties — đặc biệt `p1` byte-identical determinism và `p2` termination `<= 600` ticks ngay cả khi xếp vòng tròn 4 bình đồ uống hướng vào nhau!).
  - [ ] `PotionChainTest`: chuỗi 3 bình `A → B → C` kích hoạt nối tiếp đúng thứ tự khi HP `< 50%` hoặc `OutOfStamina`; vòng tròn `A → B → A` chỉ kích hoạt mỗi bình đúng `1` lần (không đệ quy vô hạn).
  - [ ] Playwright: đặt 2 bình đồ uống theo sao chuỗi trong Shop thấy mũi tên chuỗi, vào trận chứng kiến cả 2 bình kích hoạt cùng tick phản ứng trong Combat Log và Canvas VFX không có console/page error.
- **Gợi ý Conventional Commits:**
  1. `feat(engine): add ON_OUT_OF_STAMINA trigger, bounded potion chain retrigger, and 4 reactive drinks`
  2. `feat(frontend): display potion chain arrows in backpack and chain VFX in arena`

---

## [ ] `7.5-T4`: Rổ Hàng Gầm Bàn của Dì Tư (`AUGMENT_SELECT` — Round 3 & Round 8)

- **Phụ thuộc:** `7.5-T2` *(nối số Flyway migration sau `V11` → `V12`, tránh conflict trên `docs/API_CONTRACT.yaml` và `RunState`)*.
- **Subagent phụ trách:** `architect` (`augment.schema.json`, `docs/API_CONTRACT.yaml`, `docs/STATECHART.md`) → `engine-dev` (`V12`, `battle-engine`, `game-server`, `catalog/`) → `ui-dev` (`frontend/`).
- **Lát dọc end-to-end:** Khi bước sang Round 3 và Round 8, Run chuyển sang `phase: AUGMENT_SELECT`, mở modal **"Rổ Hàng Gầm Bàn của Dì Tư"** với 3 thẻ bẻ luật (Kinh tế hoặc Chiến đấu); người chơi chọn 1 thẻ (persist DB + reload an toàn + lưu vào Ghost), thẻ áp dụng hiệu ứng thực xuyên suốt phần còn lại của Run và hiện huy hiệu trên HUD.
- **Phạm vi triển khai:**
  - [ ] **Schema, Contract & Statechart (`architect`):**
    - Tạo `catalog/schema/augment.schema.json` + `catalog/augments.json` (`12` thẻ: `6` bậc `EARLY` cho Round 3 + `6` bậc `MID` cho Round 8, gồm cả thẻ Chiến đấu dùng Effect DSL và thẻ Kinh tế/Shop data-driven như giảm giá Roll, thêm `freeRolls`, tăng On Sale, giảm giá Túi).
    - Thêm `augmentPickRounds: [3, 8]` vào `catalog/schema/rules.schema.json` & `catalog/rules.json`.
    - Cập nhật `docs/STATECHART.md` mục 1 & 5 bổ sung trạng thái `AUGMENT_SELECT` (chạy trước `SHOP_START`, giống hệt `SUBCLASS_SELECT`, kiểm tra thứ tự `RoundResult` không xung đột Round 5).
    - Cập nhật `docs/API_CONTRACT.yaml`:
      - Thêm `AUGMENT_SELECT` vào `RunPhase`, `AugmentCode` vào `common.schema.json`.
      - Thêm `augmentOffer?: AugmentCode[]` (3 mã khi `phase === AUGMENT_SELECT`) và `augments: AugmentCode[]` vào `RunState` & `Catalog.augments`.
      - Thêm `POST /api/runs/{runId}/augment` (`ChooseAugmentRequest { augmentCode }`, trả `200 RunState`, lỗi `422 AUGMENT_NOT_OFFERED` / `422 WRONG_PHASE`), hỗ trợ `FixtureRunController` tạo fixture ở `AUGMENT_SELECT` Round 3/8.
      - Chạy `(cd frontend && npm run gen:api)`.
  - [ ] **Database, Game Server & Battle Engine (`engine-dev`):**
    - Flyway `V12__run_augments.sql`: thêm cột `augment_offer text[]`, `chosen_augments text[] NOT NULL DEFAULT '{}'` trên `runs` và `augments text[] NOT NULL DEFAULT '{}'` trên `ghosts`.
    - `RoundProgression.java`: khi `round + 1` thuộc `rules.augmentPickRounds` và chưa chọn cho mốc đó → vào `RunPhase.AUGMENT_SELECT`, rút `3` thẻ deterministic bằng `SeededRng(subSeed(4, newRound, 0))`, cộng thu nhập Round đúng 1 lần trước khi mở modal, chưa chạy `SHOP_START`.
    - `RunChoices.java` / `RunService.java` / `RunController.java`: xử lý `POST /api/runs/{runId}/augment` (idempotent + run lock + guest ownership), ghi `chosenAugments`, xóa `augmentOffer`, chạy `SHOP_START` và mở Shop.
    - `ShopService.java` / `ShopRoller.java`: đọc modifier kinh tế từ `chosenAugments` (data-driven, không hardcode mã thẻ).
    - `battle-engine`: `Loadout` nhận `List<AugmentCode> augments`; `SourceEffects.java` nạp các effect chiến đấu của Augment như một nguồn bị động/kích hoạt riêng biệt.
  - [ ] **Frontend (`ui-dev`):**
    - `catalog-parser.ts`: parse `catalog.augments` và `rules.augmentPickRounds`.
    - `run-api.ts` & `run-store.ts`: thêm `chooseAugment(runId, augmentCode)` và định tuyến pha `AUGMENT_SELECT` (reload giữ nguyên modal, chặn thao tác Shop phía sau).
    - Tạo component `AugmentSelect` (`fe-app/augment-select/augment-select.{ts,html}`, `augment-view.ts`, Standalone + Signals + OnPush, giao diện rổ hàng pixel Endesga 32 kèm lời rao của Dì Tư).
    - Cập nhật `hud.{ts,html}` hiển thị huy hiệu các Voucher/Augment đã chọn (tối đa 2) với hover tooltip chi tiết.
- **Danh sách file dự kiến:**
  - *Sửa:* `catalog/schema/{common,rules}.schema.json`, `catalog/rules.json`, `docs/{API_CONTRACT.yaml,STATECHART.md}`, `fe-app/api/generated/api-contract.ts`, `engine/catalog/{Rules,Catalog,CatalogLoader}.java`, `engine/battle/{Loadout,SourceEffects,BattleSimulator}.java`, `server/run/{Run,RunPhase,RunChoices,RoundProgression,RunRepository,RunService,RunController,RunStateMapper}.java`, `server/shop/{ShopRoller,ShopService}.java`, `server/battle/{LoadoutMapper,GhostSnapshot,GhostRepository}.java`, `server/fixture/FixtureRunController.java`, `server/web/ErrorCode.java`, `tools/validate_catalog.py`, `fe-app/catalog/catalog-parser.ts`, `fe-app/api/run-api.ts`, `fe-app/shop/run-store.ts`, `fe-app/shop/shop-screen/{shop-screen.ts,shop-screen.html}`, `fe-app/shop/hud/{hud.ts,hud.html,hud-view.ts}`, `fe-app/i18n/{strings.vi.ts,shopkeeper-lines.vi.json}`.
  - *Tạo mới:* `catalog/schema/augment.schema.json`, `catalog/augments.json`, `migrations/V12__run_augments.sql`, `engine/catalog/{Augment,AugmentCode}.java`, `server/api/ChooseAugmentRequest.java`, `engine-test/battle/AugmentEffectTest.java`, `server-test/run/AugmentSelectIntegrationTest.java`, `fe-app/augment-select/{augment-select.ts,augment-select.html,augment-view.ts,augment-select.spec.ts}`.
- **Tiêu chí Pass/Fail đo được:**
  - [ ] `./scripts/verify.sh --full < /dev/null` exit `0` (gồm cả Mermaid render cho `docs/STATECHART.md` mới, Redocly lint, `verify_generated_api`, ArchUnit, 6 `jqwik` properties, Testcontainers, Angular build & unit tests).
  - [ ] `AugmentSelectIntegrationTest`: bước sang Round 3 & Round 8 đều vào `AUGMENT_SELECT` với 3 thẻ không trùng; mọi mutation Shop/Grid trả `422 WRONG_PHASE`; chọn mã ngoài offer trả `422 AUGMENT_NOT_OFFERED`; chọn hợp lệ mở Shop Round mới với hiệu ứng áp dụng ngay và lưu vào `ghosts.augments`.
  - [ ] Playwright (fixture Round 2 → thắng/thua sang Round 3): modal Rổ Hàng Gầm Bàn hiện đúng 3 thẻ, reload vẫn giữ modal, chọn 1 thẻ đóng modal → mở Shop Round 3 + hiện huy hiệu Augment trên HUD, `0` console/page error.
- **Gợi ý Conventional Commits:**
  1. `feat(augments): add AUGMENT_SELECT phase at rounds 3 and 8, V12 migration, and catalog`
  2. `feat(frontend): add Di Tu under-counter augment modal and HUD voucher badges`

---

## [ ] `7.5-T5`: Cân Bằng Meta `v7.5`, Bot Army `v7.5`, E2E (`F-19`–`F-22`), Docs & QA Gate

- **Phụ thuộc:** `7.5-T1`, `7.5-T2`, `7.5-T3`, `7.5-T4`.
- **Subagent phụ trách:** `engine-dev` (Balance Simulator + Bot Army `v7.5` + golden replays) → `ui-dev` (Playwright E2E `F-19`–`F-22`) → `qa-slop-hunter` (audit cuối, `comment-sicko`, unslop) + `architect` (chốt đồng bộ `docs/`).
- **Lát dọc end-to-end:** Toàn bộ 4 cơ chế Phase 7.5 hòa quyện ổn định về mặt cân bằng (TTK late-game `18–28s`, RPS 4 Class, 12 Subclass cân bằng), Matchmaking tách sạch phiên bản `balance_version = '7.5'` kèm 72 Bot Ghost mới có dùng Ngọc/Túi `EPIC`/Augment/Interlock, đủ 4 luồng E2E mới `F-19`–`F-22` xanh, và sẵn sàng bàn giao cho user đánh dấu `[x]` trên `docs/ROADMAP.md`.
- **Phạm vi triển khai:**
  - [ ] **Cân Bằng & Golden Replays (`engine-dev`):**
    - Tinh chỉnh thông số các món/ngọc/túi/augment Phase 7.5 (nếu cần sau khi chạy simulator) để `BalanceKpiTest` pass đủ 4 Round (`1, 5, 10, 15`), 12 Subclass và `LateGameStressPacingTest` (`meanTicks ∈ [160, 320]`, không trận nào `< 100` ticks).
    - Sinh lại 6 golden replay trong `backend/battle-engine/src/test/resources/dev/meowmeta/engine/golden/*.json`.
    - Cập nhật `docs/BALANCE_NOTES.md` với bảng đo KPI Phase 7.5.
  - [ ] **Matchmaking `balance_version = '7.5'` & Bot Army Seeder (`engine-dev`):**
    - Nâng `meowmeta.balance-version` từ `"6.5"` → `"7.5"` trong `application.yml` (cô lập hoàn toàn Ghost cũ `6.5` trên DB production).
    - Nâng cấp `BotArmyGenerator.java` (và `catalog/bots.json` bậc `MID`/`LATE`) để 72 Bot Ghost `v7.5` (4 Class × Round `1..18`) có sử dụng chọn lọc Ngọc khảm, Túi `EPIC`, Liên Kết Giáp và Augment Round 3/8, vẫn qua `100%` `GhostSanityGate` và `BattleSimulator`.
  - [ ] **Playwright E2E & Tài Liệu (`ui-dev` & `architect`):**
    - Bổ sung 4 luồng vào `docs/FEATURE_MAP.md`:
      - `F-19`: Liên Kết Giáp (`4A`) & Túi `EPIC`
      - `F-20`: Khảm Ngọc 3 Ngữ Cảnh, Tháo Ngọc & Ghép Nâng Bậc Ngọc
      - `F-21`: Chuỗi Đồ Uống Phản Ứng (`ON_HP_BELOW` / `ON_OUT_OF_STAMINA`)
      - `F-22`: Rổ Hàng Gầm Bàn của Dì Tư (`AUGMENT_SELECT` Round 3 & 8)
    - Viết spec Playwright tự động tương ứng trong `frontend/e2e/` và đồng bộ tài liệu `docs/GDD.md` (số món/công thức/túi/ngọc/augment mới, bảng UI tiếng Việt).
  - [ ] **QA Gate (`qa-slop-hunter`):**
    - Quét diff qua `comment-sicko` (xóa mọi comment thừa/workaround), chạy `./scripts/verify.sh --full < /dev/null`, xác minh Playwright MCP cho `F-19`–`F-22` kèm kiểm tra hồi quy `F-01`, `F-04`, `F-06`, `F-07`, `F-09`, `F-14`, `F-15` với `0` console/page error.
- **Danh sách file dự kiến:**
  - *Sửa:* `backend/game-server/src/main/resources/application.yml`, `server/battle/BotArmyGenerator.java`, `server-test/battle/{BotArmySeederIntegrationTest,MatchmakingIntegrationTest}.java`, `catalog/{items,bags,augments,bots}.json`, `engine-test/balance/{BalanceKpiTest,LateGameStressPacingTest}.java`, `backend/battle-engine/src/test/resources/dev/meowmeta/engine/golden/*.json`, `docs/{GDD.md,BALANCE_NOTES.md,FEATURE_MAP.md}`.
  - *Tạo mới:* `frontend/e2e/{sockets,potion-chains,augments,armor-interlock}.spec.ts`.
- **Tiêu chí Pass/Fail đo được:**
  - [ ] `./scripts/verify.sh --full < /dev/null` exit `0`.
  - [ ] `BalanceKpiTest` + `LateGameStressPacingTest` pass cả 4 Round (`1, 5, 10, 15`) và 12 Subclass.
  - [ ] `BotArmySeederIntegrationTest` seed idempotent đúng `72` Bot Ghost `balance_version = '7.5'` (4 Class × Round `1..18`), `0` dòng mới trong `runs` và `analytics_outbox`.
  - [ ] `(cd frontend && npm run e2e)` pass `100%` gồm `F-19`–`F-22`, và Playwright MCP ghi nhận `0` console/page error trên mọi luồng.
  - [ ] `qa-slop-hunter` xác nhận `READY TO MERGE` (sạch comment thừa, không vi phạm `R1–R6` / `N3` / ArchUnit / `D1–D5` / `A1–A3`).
- **Gợi ý Conventional Commits:**
  1. `feat(balance): calibrate Phase 7.5 meta KPIs and seed 72 v7.5 bot ghosts`
  2. `test(e2e): add Phase 7.5 feature map flows F-19 through F-22 and sync docs`

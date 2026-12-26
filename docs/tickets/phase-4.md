# Phase 4 Tickets: Tick Replay Player & MVP v0.1

Trạng thái: **đã duyệt**. User duyệt lại plan: đồng ý 4 chỗ hở hợp đồng của T1, giữ Q1, đổi Q2 sang ô `64px`, đổi Q3 sang xóa `preview.html`, thêm T3b, tách T5 thành T5a/T5b. Chạy lô T1 → T2 → T3 → T3b rồi dừng cho user duyệt giao diện trước T4.

Tiêu chí pass đo bằng `./scripts/verify.sh` (gồm `:battle-engine:test`, `:game-server:test`, `npm test`, kiểm DTO generated) và Playwright theo `docs/FEATURE_MAP.md` (F-06 → F-08, `0` console/page error). F-01 → F-05 phải vẫn xanh sau mỗi ticket UI.

Viết tắt đường dẫn:
- `engine/` = `backend/battle-engine/src/main/java/dev/meowmeta/engine/`, `engine-test/` = `backend/battle-engine/src/test/`
- `server-test/` = `backend/game-server/src/test/java/dev/meowmeta/server/`
- `app/` = `frontend/src/app/`
- `sprites/` = `frontend/public/assets/sprites/`

| # | Ticket | Subagent | Bị chặn bởi |
|:-:|:--|:--|:--|
| T1 | Chốt các chỗ hở của hợp đồng Phase 4 | `architect` | Không |
| T2 | Replay mang đủ state Hero: HP, Block, Stamina, Thorns | `architect` → `engine-dev` | T1 |
| T3 | Sprite pixel cho 26 món, 7 Túi và 4 Class | `engine-dev` + `ui-dev` | T1 |
| T3b | Skin pass Cozy Retro Pixel cho nút và bố cục Shop | `ui-dev` | T3 |
| T4 | FIGHT → Replay Player: thanh Hero, `1x/2x/4x`, Skip | `ui-dev` | T2, T3b, Q5 |
| T5a | Vòng Cooldown, Hitstop, Crit flash và VFX | `ui-dev` | T4 |
| T5b | Combat Log Breakdown và overlay Auto-Craft | `ui-dev` | T5a |
| T6 | Victory / Game Over, E2E trọn 1 Run, dọn slop | `ui-dev` + `qa-slop-hunter` | T5b |

Phụ thuộc: T2 và T3 chỉ cần T1. T3b cần T3 vì skin bọc quanh sprite. T4 cần T2, T3b và câu trả lời Q5 của user. T5a, T5b, T6 nối tiếp nhau.

## Một nhánh, chạy tuần tự
- Mọi ticket làm tuần tự trên nhánh `feat/phase-4-replay`, như Phase 3: T1 → T2 → T3 → T3b → (user duyệt ảnh chụp nút và sprite) → T4 → (user duyệt ảnh chụp màn Shop và Battle) → T5a → T5b → T6. T2 và T3 không chung file nên có thể song song, nhưng mỗi ticket chỉ vài commit, nên không đáng dựng thêm worktree.
- `docs/**` và `catalog/schema/**` chỉ sửa qua `architect`. Ticket nào phát hiện chỗ hở hợp đồng thì dừng và sửa hợp đồng trước khi code tiếp.
- Tick checkbox trong file này ngay trong commit của ticket vừa xong.

## Quyết định đã chốt
User giao orchestrator chốt Q1–Q4, rồi duyệt lại: giữ Q1, đổi Q2 và Q3, cập nhật Q4, mở Q5. Sau đó user trả lời Q5. Tên file giữ `phase-4.md` (`phase-2.md` là lịch sử Phase 2, không ghi đè).
- [x] **Q1 — Dạng E2E "chơi trọn 1 Run".** Commit 1 spec `@playwright/test` (`frontend/e2e/full-run.spec.ts`), chạy bằng `npm run e2e` trên stack đang chạy theo Setup của FEATURE_MAP. Không đưa vào `./scripts/verify.sh` vì cần `bootRun` + `ng serve`. Kiểm API `@playwright/test` bằng context7 trước khi cài. Vòng Playwright MCP F-08 vẫn bắt buộc để lấy bằng chứng `0` console/page error. Lý do: ROADMAP ghi "Playwright E2E", và một spec commit chạy lại được ở mọi Phase sau.
- [x] **Q2 — Tỉ lệ sprite.** Ô lưới đổi từ `48px` lên `64px/ô`, khớp `1:1` với sprite `64px/ô` (không scale). Lưới `9×7` rộng `576×448px`, `image-rendering: pixelated`. Lý do: user chọn giữ nguyên hạt pixel, scale `0.75` làm méo hạt. Hệ quả: 2 Balo ở màn Battle chiếm `1152px` ngang, xem Q5.
- [x] **Q3 — `sprites/preview.html`.** Xóa `sprites/preview.html` khỏi repo trong commit của T3.
- [x] **Q4 — Sprite món ghép.** 6 sprite món ghép đã có đủ (kể cả `POP_CAT_FLAMETHROWER`), đang untracked; T3 commit chúng. Mọi món (26) và mọi Túi (7) trong `catalog/` phải có sprite, không giữ khối màu.
- [x] **Q5 — Bố cục màn Battle với ô 64px.** Hai Balo `9×7` ở `64px` chiếm `1152px` ngang, cộng thanh Hero thì không vừa `1280×720`. User chọn (a), face-off kiểu Backpack Battles (GDD 7.1 "Battle Phase"):
  - Chỉ vẽ ô mở (ô Túi) của mỗi Balo, không khung lưới tối rỗng, trái và phải trên nền `arena-bg`.
  - Ô `64px` (sprite `1:1` như Shop) khi bounding box ô mở của cả hai Balo vừa nửa của mình ở vùng trên; không vừa thì cả hai lùi thẳng về `32px` (downscale đúng `1:2`). Hai bên cùng cỡ ô nên màn luôn vừa `1280×720`. Bản đầu dùng `48px`; sau đó user thay bằng `64px`/`32px` để hạt pixel đều.
  - Dải giữa: nút `Open Log` (icon log-book), Round / Cúp / Tim, `1x/2x/4x/Skip`.
  - Nửa dưới: 2 nhân vật Class ở 2 mép ngoài quay mặt vào nhau; giữa là 2 Hero panel `panel-parchment` có `ribbon-banner` tên Hero + kiếm chéo, hiện Health, Stamina (và Block), hàng icon Buffs và Debuffs kèm số stack. `BLOCK` hiện bằng số, không có icon.
- [x] **Lỗi Shop "Máy chủ trả dữ liệu sai hợp đồng" (kiểm trước T1).** Log console Playwright MCP chỉ có 1 lần halt: `ContractViolation: $.hearts: expected an integer in 0..5, got 9` ở reply `POST` mutation. `9` đúng bằng fixture `hearts: 9` trong `app/shop/run-store.spec.ts` (test halt). Server không thể trả `9`: record `Run` chặn `0..5` và DB có `CHECK hearts 0..5`. Vậy đó là reply giả từ một lần QA chặn route trong trình duyệt Playwright dùng chung. Kiểm lại: 378 reply `RunState` lưu trong `idempotency_records` và 245 mutation fuzz qua API của cả 4 Class đều đúng luật parse của client (kể cả "buy thêm đúng 1 instance id"); 240 thao tác kéo thả ngẫu nhiên trên UI ở Round 1 không halt, `0` console error. Kết luận: không phải lỗi hợp đồng, T1/T2 không đổi gì thêm.

## [x] T1: Chốt các chỗ hở của hợp đồng Phase 4
- **Subagent:** `architect`
- **Bị chặn bởi:** Không (Q1–Q4 đã chốt)
- **Làm gì:** Ghi câu trả lời cho từng chỗ hở dưới đây vào GDD 6.2 / 7.1, STATECHART, FEATURE_MAP. Ticket này **không** sửa `docs/API_CONTRACT.yaml`: `BattleEventContractTest` đọc schema từ file đó, nên đổi schema phải đi cùng code engine trong T2. Không đổi D1–D5, A1–A3, N1–N3.
  1. **State Hero cuối trận.** F-06 bước 2 đòi "final HP equal the `BattleEnded` state", nhưng `BattleEnded` chỉ có `winner`, `totalTicks`, `combatStatsSummary`. Đề xuất: thêm `leftFinal`, `rightFinal` gồm `hp`, `block`, `milliStamina`.
  2. **Thorns phản vào đâu.** `AttackResolved.thornsReflected` ghi sát thương trước Block của bên tấn công, nên client không biết bên tấn công mất bao nhiêu Block và bao nhiêu HP. Đề xuất: thêm `thornsBlockAbsorbed`, `thornsHpLost`.
  3. **Thanh Stamina.** Hồi Stamina mỗi tick và Stamina trả khi kích hoạt không phát event, nên client chỉ dựng được thanh nếu viết lại luật tốc độ bằng TS (Phase 3 đã chốt không làm vậy). Đề xuất: thêm `milliStaminaAfter` vào `ItemTriggered` (sau khi trả Stamina) và `milliStamina` vào `OutOfStamina`; client nội suy tuyến tính giữa các mốc (Tick `0` = `5000`, các mốc này, `StaminaChanged.newTotal`, `BattleEnded`). Phương án khác: event mẫu Hero mỗi `10` tick.
  4. **Vòng Cooldown.** Event không mang tiến trình Cooldown. Đề xuất: client suy ra tỉ lệ vòng từ 2 lần `ItemTriggered`/`OutOfStamina` liên tiếp của cùng món (lượt đầu tính từ Tick `0`, sau lượt cuối dùng lại khoảng trước đó, kẹp ở đầy), dừng trong khoảng `ItemFrozen`; món không bao giờ kích hoạt thì không có vòng. Không đổi hợp đồng.
  5. **Nhịp phát.** `1x` = `100ms` thời gian thực mỗi tick, `2x`/`4x` chia tương ứng. Mỗi `AttackResolved` có `isCrit: true`: Crit flash + hitstop `60ms` thời gian thực (cố định ở mọi tốc độ) + screen shake. Skip nhảy thẳng tới state `BattleEnded`, bỏ hitstop. Toàn bộ chạy qua `BattleReplayScheduler` (N3).
  6. **Luồng sau trận (client).** Thêm STATECHART mục 5 "Replay player": `Fighting` (đang chờ `POST /battles`) → `Playing` ⇄ `Hitstop` → `Ended` (Skip hoặc hết event) → `CombatLog` → `CraftOverlay` (chỉ khi `crafted` không rỗng) → đọc lại `RunState` → `Shop` / `Victory` / `GameOver`. FIGHT lỗi đi theo luật rollback/halt sẵn có ở mục 2. Reload giữa replay mở thẳng `RunState` mới (replay không phát lại).
  7. **Màn kết thúc trước Phase 5.** Victory modal không có nút Survival (STATECHART mục 1). Game Over summary ghi Round, Cúp, Tim, Class. Cả hai có nút "Run mới" về màn chọn Class.
  8. **Sprite.** Ô lưới `64px/ô`, sprite `64px/ô` hiển thị `1:1` (Q2 mới). Mọi món (26, gồm 6 món ghép) và Túi đều có sprite (Q4), bỏ khối màu kèm tên của Phase 3. Sprite xoay theo `rotation` của món, giữ viền Rarity.
  9. **FEATURE_MAP.** F-06 ghi cụ thể: vòng Cooldown, số damage, Crit flash, `1x/2x/4x`, Skip ra đúng `leftFinal`/`rightFinal`, Combat Log Breakdown khớp `summary`. F-07 ghi tên món ghép và `placedIn`. F-08 ghi nội dung Victory modal / Game Over summary và lệnh `npm run e2e` (Q1). Thêm vào F-01 bước kiểm sprite đồ khởi đầu.
- **File dự kiến:** `docs/GDD.md`, `docs/STATECHART.md`, `docs/FEATURE_MAP.md`
- **Commit:** `docs(contract): settle Phase 4 replay hero state, playback timing and run-end screens`

Tiêu chí pass:
- [x] `./scripts/verify.sh --full` exit 0 (Mermaid STATECHART mục 5 render được).
- [x] `git diff` không chạm `docs/API_CONTRACT.yaml` và không chạm dòng nào của D1–D5, A1–A3, N1–N3.
- [x] F-06, F-07, F-08 mỗi bước có 1 dòng "Expect" quan sát được trên trang.

**Bổ sung sau khi user đổi Q2**
  10. **Ô `64px`.** GDD 7.1.1 đổi `48px` → `64px/ô` ở dòng Pointer Events trên CSS Grid cố định và ở dòng "Sprite trên lưới": sprite hiển thị `1:1`, không còn scale `0.75`. Steering `angular-arena` (`.kiro/steering/angular-arena.md` và mirror `.agents/rules/angular-arena.md`) đổi `48px` → `64px`. FEATURE_MAP F-01 thêm bước kiểm không tràn ngang ở `1280×720` và `1440×900`.
- **File:** `docs/GDD.md`, `docs/FEATURE_MAP.md`, `.kiro/steering/angular-arena.md`, `.agents/rules/angular-arena.md`, `docs/tickets/phase-4.md`
- **Commit:** `docs(tickets): approve Phase 4 plan with 64px cells, a T3b skin pass and a split T5`

Tiêu chí pass:
- [x] `./scripts/verify.sh --full` exit 0.
- [x] `tools/check_agent_mirror.py` xanh.
- [x] Không chạm dòng nào của D1–D5, A1–A3, N1–N3.

## [x] T2: Replay mang đủ state Hero: HP, Block, Stamina, Thorns
- **Subagent:** `architect` sửa `docs/API_CONTRACT.yaml` theo T1 (1)–(3), rồi `engine-dev` làm phần còn lại trong cùng commit.
- **Bị chặn bởi:** T1
- **Làm gì:**
  - Engine phát các trường mới ở đúng chỗ đang phát event; không đổi thứ tự event (D1) và thứ tự rút `SeededRng`.
  - Sinh lại 4 trận golden; `game-server` lưu và trả replay có trường mới.
  - Chạy `npm run gen:api` và commit `app/api/generated/`.
- **File dự kiến:** `docs/API_CONTRACT.yaml`, `engine/event/{AttackResolved,ItemTriggered,OutOfStamina,BattleEnded}.java` + record state cuối trận mới, `engine/battle/{BattleSimulator,AttackResolver,TriggerDispatcher}.java`, `engine-test/resources/dev/meowmeta/engine/golden/*.json`, `engine-test/java/dev/meowmeta/engine/event/*Test.java`, `server-test/battle/*IntegrationTest.java`, `app/api/generated/api-contract.ts`.
- **Commit:** `feat(battle-engine): report final hero state, thorns split and stamina in battle events`

Tiêu chí pass (`./scripts/verify.sh`):
- [x] Test cộng dồn HP và Block của từng bên từ `events` (4 trận golden + 1 property `jqwik` trên trận ngẫu nhiên) ra đúng `leftFinal`/`rightFinal`.
- [x] `ItemTriggered.milliStaminaAfter` bằng Stamina của Hero ngay sau khi trả Stamina; `OutOfStamina.milliStamina` nhỏ hơn `staminaCostMilli` của món.
- [x] `thornsBlockAbsorbed + thornsHpLost` = `min(thornsReflected, Block + HP của bên tấn công)`.
- [x] 6 property `jqwik` cũ vẫn xanh, determinism vẫn giống hệt từng byte.
- [x] `BattleEventContractTest` xanh với schema mới; `GET /api/battles/{battleId}/replay` trả trường mới, giống hệt từng byte khi gọi lại.
- [x] Bước kiểm DTO generated xanh.

## [x] T3: Sprite pixel cho 26 món, 7 Túi và 4 Class
- **Subagent:** `engine-dev` (test tools), `ui-dev` (render)
- **Bị chặn bởi:** T1
- **Làm gì:**
  - Commit 6 sprite món ghép đang untracked (Q4) và xóa `sprites/preview.html` (Q3).
  - Test tools: mọi món (kể cả món ghép) và mọi Túi trong `catalog/` có `sprites/<CODE>.png` đúng kích thước `W×64 × H×64` theo shape; 4 icon Class `128×128`.
  - Đổi ô lưới lên `64px/ô` (Q2). Vẽ sprite `1:1` trong ô `64px` ở L2 cho món và Túi trên lưới, Storage Box, ô Shop và món đang cầm (L4), xoay theo `rotation`, giữ viền Rarity, `image-rendering: pixelated`. Bỏ khối màu kèm tên của Phase 3 cho món. Icon Class ở màn chọn Class.
- **File dự kiến:** 6 sprite món ghép `sprites/<CODE>.png` (đang untracked), `sprites/preview.html` (xóa), `tools/tests/test_sprites.py`, `app/shop/piece-style.ts`, file đang giữ hằng số px của ô lưới, `app/shop/sprite/*` (nếu tách component), `app/shop/{backpack-grid,storage-box,shop-dock}/*.html`, `app/class-select/class-select.html`.
- **Commit:**
  - `chore(assets): add sprites for the 6 crafted items`
  - `test(tools): require a sprite of the right footprint for every item and bag`
  - `feat(frontend): render pixel sprites for items, bags and classes`

Tiêu chí pass:
- [x] Xóa 1 sprite hoặc đổi kích thước 1 sprite thì `./scripts/verify.sh` fail ở pytest; trả lại thì xanh.
- [x] Vitest: mọi món và Túi trả đường dẫn `sprites/<CODE>.png`; không còn nhánh khối màu cho món.
- [x] `preview.html` không còn trong repo.
- [x] Playwright F-01 → F-05 vẫn xanh; F-01 thấy sprite đồ khởi đầu của cả 4 Class; F-02 sprite xoay theo món đang cầm; `0` console/page error (không có `404` ảnh); đính kèm screenshot.
- [x] `./scripts/verify.sh` exit 0.

## [x] T3b: Skin pass Cozy Retro Pixel cho nút và bố cục Shop
- **Subagent:** `ui-dev`
- **Bị chặn bởi:** T3
- **Làm gì:**
  - Bảng màu Endesga 32 tông ấm (đã có trong `tools/pixelize.py`, `ENDESGA_32`) đưa thành token Tailwind theme. Bỏ cảm giác khung đen phẳng kiểu wireframe.
  - Nút pixel cho `Bag Mode`, `Roll`, `Reserve`, `FIGHT!` và các nút Top bar: viền `2–3px`, highlight cạnh trên, bóng cứng cạnh dưới (không blur), nhấn lún `active:translate-y-[2px]`. Không dùng `box-shadow` có blur.
  - Skin nền lưới `7×9`, ô Túi, thẻ Shop (sprite lớn rõ nét + badge giá / `-50% SALE` / Rarity), khung Storage Box và ô Bán.
  - Sửa tràn ngang: `scrollWidth <= clientWidth`; Top bar, thanh Stamina và ô Bán không bị cắt; lưới `64px/ô` vừa trọn ở `1280×720` và `1440×900`.
  - Nút `FIGHT!` ở T3b chỉ là skin: hiện ở trạng thái disabled, chưa gắn handler. Gọi `POST /battles` là việc của T4.
  - Túi theo Bag Mode (GDD 7.1.1): Bag Mode tắt thì lưới không vẽ sprite Túi, mỗi ô mở của Túi là 1 `pocket-tile` (biến thể theo `classPool`) kèm viền Túi; sprite Túi `<CODE>.png` chỉ hiện khi Bag Mode bật, cho Túi đang cầm (L4) và ở ảnh thu nhỏ Shop / Storage Box.
  - Sửa lớp L4: Ghost Preview xanh/đỏ nằm dưới sprite món đang cầm, sprite món cầm không bị nhuộm màu.
  - Thu gọn Storage Box: ở `1280×720` Top bar (gồm `FIGHT!`) và hàng Shop/Bán nằm trọn trong viewport.
  - UI kit CC0 (GDD 7.1.1 "UI kit CC0"): `tools/build_ui_kit.py` dựng `frontend/public/assets/ui/` kèm `LICENSES.md`, `tools/tests/test_ui_kit.py` kiểm bảng màu, icon status và licence.
- **File dự kiến:** `frontend/src/styles.css` (theme token), `app/shop/**/*.html`, `app/shop/shop-screen/*`, `app/class-select/class-select.html`, style nút pixel dùng chung (nếu tách ra), `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `frontend/public/assets/ui/**`.
- **Commit:** `feat(frontend): reskin the shop in a cozy retro pixel style that fits 1280x720`

Tiêu chí pass:
- [x] Playwright MCP F-01 → F-05 xanh, `0` console/page error.
- [x] Ở `1280×720` và `1440×900`: `document.documentElement.scrollWidth <= clientWidth`; mọi nút Top bar, thanh Stamina và ô Bán nằm trọn trong viewport (đo bằng `getBoundingClientRect`).
- [x] Ảnh chụp Playwright MCP ở 2 viewport đính kèm báo cáo.
- [x] Không có `box-shadow` blur `> 0` trong `app/` (grep).
- [x] `./scripts/verify.sh` exit 0.
- [x] Bag Mode tắt: ô Túi vẽ bằng `pocket-tile*.png`, lưới không có `img` `bag-sprite` nào; Bag Mode bật thì sprite Túi hiện lại.
- [x] Ghost Preview nằm dưới sprite món đang cầm; sprite món cầm không bị nhuộm màu.
- [x] `pytest tools/tests/test_ui_kit.py` xanh.
- [x] User duyệt ảnh chụp trước khi bắt đầu T4.

## [x] T4: FIGHT → Replay Player: thanh Hero, `1x/2x/4x`, Skip
- **Subagent:** `ui-dev`
- **Bị chặn bởi:** T2, T3b, Q5
- **Làm gì:**
  - Parse `BattleReplay` một lần ở biên thành model có kiểu (cùng cách `RunState`); reply sai hợp đồng thì halt như STATECHART mục 2.
  - Hàm thuần `replay → frame(tick)`: HP, Block, Stamina (nội suy theo T1 (3)), stack status của 2 Hero. Hàm thuần đồng hồ phát: `(thời gian thực, tốc độ) → tick`. Hitstop thuộc T5a.
  - `BattleReplayScheduler` là file duy nhất gọi `requestAnimationFrame` (N3); mọi thứ còn lại là `computed()`.
  - Nút FIGHT ở Shop Dock (`POST /battles` kèm `Idempotency-Key`), màn Battle bố cục theo Q5 (a): chỉ ô mở của 2 Balo trên `arena-bg` (ô `64px` khi ô mở của cả hai Balo vừa, không thì cả hai `32px`), dải giữa `Open Log` + Round / Cúp / Tim + `1x/2x/4x/Skip`, 2 Hero panel `panel-parchment` + `ribbon-banner` với Health, Stamina, Block và hàng icon Buffs / Debuffs (`status/<StatusType>.png`) kèm số stack, đối thủ (`GHOST`/`BOT`, Class). Dùng asset UI kit của T3b. Hết replay thì đọc lại `RunState` và về Shop Round mới.
  - User đã duyệt ảnh chụp màn Shop và Battle ở `1280×720`.
- **File dự kiến:** `app/api/{run-api,battle-replay}.ts` + spec, `app/arena/replay/{battle-replay-scheduler,replay-frames,playback-clock}.ts` + spec, `app/arena/{arena-screen,hero-bars,status-row,speed-controls}/*`, `app/arena/{hero-panel,arena-backpack}/*`, `app/shop/shop-dock/*`, `app/shop/run-store.ts` + spec, `app/app.routes.ts`.
- **Commit:**
  - `feat(frontend): parse battle replays into per-tick hero frames`
  - `feat(frontend): fight and play the replay with speed control and skip`

Tiêu chí pass:
- [x] Vitest đọc thẳng 4 replay golden của T2 từ `engine-test/resources/dev/meowmeta/engine/golden/*.json` (không copy): frame cuối bằng `leftFinal`/`rightFinal`; đồng hồ phát ở `1x/2x/4x` ra đúng tick; Skip ra tick cuối.
- [x] ESLint `meow/no-arena-timers` và `meow/no-arena-effect` xanh, không có `eslint-disable`.
- [x] Playwright F-06 bước 1 (thanh HP/Block/Stamina chạy theo replay) và bước 6 (đổi tốc độ, Skip ra đúng HP cuối); về Shop đúng Round, Vàng, Tim, Cúp của server; `0` console/page error; đính kèm screenshot.
- [x] `./scripts/verify.sh` exit 0.

## [x] T5a: Vòng Cooldown, Hitstop, Crit flash và VFX
- **Subagent:** `ui-dev`
- **Bị chặn bởi:** T4
- **Làm gì:**
  - Vòng Cooldown trên từng món theo T1 (4), món giật nảy khi `ItemTriggered`, số damage bật nảy, đánh dấu `OutOfStamina` và đòn trượt.
  - Crit flash + screen shake + hitstop `60ms`: đồng hồ phát nhận thêm các tick Crit.
- **File dự kiến:** `app/arena/replay/{cooldown-track,playback-clock}.ts` + spec, `app/arena/fx/{damage-numbers,crit-flash}/*`, `app/arena/arena-screen/*`.
- **Commit:** `feat(frontend): animate cooldown rings, damage numbers and crit hitstop`

Tiêu chí pass:
- [x] Vitest: tỉ lệ vòng Cooldown bằng `0` ngay tại tick kích hoạt, đứng yên trong khoảng `ItemFrozen`.
- [x] Vitest: hitstop giữ tick đứng yên `60ms` ở mọi tốc độ; Skip bỏ hitstop.
- [x] Playwright F-06 bước 2–5; `0` console/page error.
- [x] ESLint `meow/*` xanh.
- [x] `./scripts/verify.sh` exit 0.

## [x] T5b: Combat Log Breakdown và overlay Auto-Craft
- **Subagent:** `ui-dev`
- **Bị chặn bởi:** T5a
- **Làm gì:**
  - Combat Log Breakdown sau trận: biểu đồ ngang damage / Block / hồi máu theo từng món của 2 bên, lấy từ `summary`.
  - Overlay Auto-Craft: tên món ghép (từ catalog) và `GRID`/`STORAGE`.
- **File dự kiến:** `app/arena/combat-log/*` + spec, `app/arena/craft-overlay/*` + spec, `app/arena/arena-screen/*`.
- **Commit:** `feat(frontend): show the combat log breakdown and the auto-craft overlay`

Tiêu chí pass:
- [x] Vitest: Combat Log liệt kê đúng thứ tự và số của `summary`.
- [x] Playwright F-06 bước 7–8.
- [x] Playwright F-07: Run `CHAOS` có tia Vàng Pop Cat + Ớt, sau trận overlay ghi "Pop Cat Phun Lửa" và vị trí đúng `crafted[].placedIn`.
- [x] `0` console/page error, screenshot + tóm tắt console; `./scripts/verify.sh` exit 0.

## [x] T6: Victory / Game Over, E2E trọn 1 Run, dọn slop
- **Subagent:** `ui-dev` (code), `qa-slop-hunter` (gate, chỉ báo cáo)
- **Bị chặn bởi:** T5b
- **Làm gì:**
  - Victory modal và Game Over summary theo T1 (7), nút "Run mới".
  - Spec `@playwright/test` (Q1): chơi từ chọn Class tới Victory hoặc Game Over (tối đa 18 Round), mỗi Round bấm FIGHT, Skip, đóng Combat Log và overlay.
  - `qa-slop-hunter` chạy `/unslop` và `/no-comments` (qua `comment-sicko`) trên toàn diff Phase 4; owner của từng file sửa các finding được chấp nhận.
- **File dự kiến:** `app/run-end/{victory-modal,game-over-summary}/*` + spec, `app/app.routes.ts`, `frontend/e2e/full-run.spec.ts`, `frontend/playwright.config.ts`, `frontend/package.json`, `frontend/package-lock.json`, các file có finding.
- **Commit:**
  - `feat(frontend): show victory and game over screens and cover a full run end to end`
  - `refactor: remove slop and narration comments found by the Phase 4 gate`

Tiêu chí pass:
- [x] Playwright F-08: Run kết thúc ở Victory modal (10 Cúp) hoặc Game Over summary (`0` Tim hoặc hết Round 18), số trên màn khớp `RunState`.
- [x] `npm run e2e` xanh 3 lần liên tiếp trên stack mới dựng (mỗi lần 1 Run mới).
- [x] Báo cáo `qa-slop-hunter`: `0` finding chưa xử lý từ `comment-sicko` và unslop.
- [x] `./scripts/verify.sh --full` exit 0.

## Cổng hoàn tất Phase 4
- [x] `./scripts/verify.sh --full` exit 0 trên `feat/phase-4-replay`.
- [x] `qa-slop-hunter` chạy lại F-01 → F-08 trên `feat/phase-4-replay`: `0` console/page error.
- [ ] User đánh dấu Phase 4 hoàn tất trong `docs/ROADMAP.md` và gắn tag `v0.1-playable`.

Ngoài scope Phase 4: sprite nhân vật mèo toàn thân ở màn Battle (Phase 4.5); Subclass Round 8, Victory choice / Survival, 54 món mở rộng ngoài bộ MVP và sprite của chúng, SFX Web Audio, hiệu ứng hạt, Share Replay Link (Phase 5); Kafka, Grafana, deploy (Phase 6).

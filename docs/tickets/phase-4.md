# Phase 4 Tickets: Tick Replay Player & MVP v0.1

Trạng thái: **đã duyệt**. User giao orchestrator chốt Q1–Q4 và granularity.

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
| T3 | Sprite pixel cho 26 món, 7 Túi và 4 Class | `engine-dev` + `ui-dev` | T1, Q4 |
| T4 | FIGHT → Replay Player: thanh Hero, `1x/2x/4x`, Skip | `ui-dev` | T2, T3 |
| T5 | Game feel + Combat Log Breakdown + overlay Auto-Craft | `ui-dev` | T4 |
| T6 | Victory / Game Over, E2E trọn 1 Run, dọn slop | `ui-dev` + `qa-slop-hunter` | T5 |

Phụ thuộc: T2 chỉ cần T1; T3 cần T1 và 6 sprite món ghép của user (Q4); T4 cần cả T2 và T3.

## Một nhánh, chạy tuần tự
- Mọi ticket làm tuần tự trên nhánh `feat/phase-4-replay`, như Phase 3: T1 → T2 → T3 → T4 → T5 → T6. T2 và T3 không chung file nên có thể song song, nhưng mỗi ticket chỉ vài commit, nên không đáng dựng thêm worktree.
- `docs/**` và `catalog/schema/**` chỉ sửa qua `architect`. Ticket nào phát hiện chỗ hở hợp đồng thì dừng và sửa hợp đồng trước khi code tiếp.
- Tick checkbox trong file này ngay trong commit của ticket vừa xong.

## Quyết định đã chốt
User giao orchestrator chốt Q1–Q4, giữ 6 ticket và tên file `phase-4.md` (`phase-2.md` là lịch sử Phase 2, không ghi đè).
- [x] **Q1 — Dạng E2E "chơi trọn 1 Run".** Commit 1 spec `@playwright/test` (`frontend/e2e/full-run.spec.ts`), chạy bằng `npm run e2e` trên stack đang chạy theo Setup của FEATURE_MAP. Không đưa vào `./scripts/verify.sh` vì cần `bootRun` + `ng serve`. Kiểm API `@playwright/test` bằng context7 trước khi cài. Vòng Playwright MCP F-08 vẫn bắt buộc để lấy bằng chứng `0` console/page error. Lý do: ROADMAP ghi "Playwright E2E", và một spec commit chạy lại được ở mọi Phase sau.
- [x] **Q2 — Tỉ lệ sprite.** Giữ ô lưới `48px` (GDD 7.1.1), sprite `64px/ô` scale `0.75` với `image-rendering: pixelated`. Lý do: 2 Balo `9` cột ở `64px` chiếm `1152px` ngang, không còn chỗ cho thanh Hero ở viewport `1280×720`.
- [x] **Q3 — `sprites/preview.html`.** Giữ nguyên, ticket không chạm vào file này. Lý do: user đang sửa nó cùng lúc thêm sprite món ghép, tức là nó đang được dùng làm trang xem sprite.
- [x] **Q4 — Sprite món ghép.** User đang thêm sprite cho 6 món ghép (đã có 5, còn thiếu `POP_CAT_FLAMETHROWER`). Chốt: mọi món (26) và mọi Túi (7) trong `catalog/` đều có sprite, không giữ khối màu làm đường dự phòng cho món. T3 chờ user commit đủ 6 sprite món ghép.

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
  8. **Sprite.** Ô lưới giữ `48px`, sprite `64px/ô` scale `0.75` (Q2). Mọi món (26, gồm 6 món ghép) và Túi đều có sprite (Q4), bỏ khối màu kèm tên của Phase 3. Sprite xoay theo `rotation` của món, giữ viền Rarity.
  9. **FEATURE_MAP.** F-06 ghi cụ thể: vòng Cooldown, số damage, Crit flash, `1x/2x/4x`, Skip ra đúng `leftFinal`/`rightFinal`, Combat Log Breakdown khớp `summary`. F-07 ghi tên món ghép và `placedIn`. F-08 ghi nội dung Victory modal / Game Over summary và lệnh `npm run e2e` (Q1). Thêm vào F-01 bước kiểm sprite đồ khởi đầu.
- **File dự kiến:** `docs/GDD.md`, `docs/STATECHART.md`, `docs/FEATURE_MAP.md`
- **Commit:** `docs(contract): settle Phase 4 replay hero state, playback timing and run-end screens`

Tiêu chí pass:
- [x] `./scripts/verify.sh --full` exit 0 (Mermaid STATECHART mục 5 render được).
- [x] `git diff` không chạm `docs/API_CONTRACT.yaml` và không chạm dòng nào của D1–D5, A1–A3, N1–N3.
- [x] F-06, F-07, F-08 mỗi bước có 1 dòng "Expect" quan sát được trên trang.

## [ ] T2: Replay mang đủ state Hero: HP, Block, Stamina, Thorns
- **Subagent:** `architect` sửa `docs/API_CONTRACT.yaml` theo T1 (1)–(3), rồi `engine-dev` làm phần còn lại trong cùng commit.
- **Bị chặn bởi:** T1
- **Làm gì:**
  - Engine phát các trường mới ở đúng chỗ đang phát event; không đổi thứ tự event (D1) và thứ tự rút `SeededRng`.
  - Sinh lại 4 trận golden; `game-server` lưu và trả replay có trường mới.
  - Chạy `npm run gen:api` và commit `app/api/generated/`.
- **File dự kiến:** `docs/API_CONTRACT.yaml`, `engine/event/{AttackResolved,ItemTriggered,OutOfStamina,BattleEnded}.java` + record state cuối trận mới, `engine/battle/{BattleSimulator,AttackResolver,TriggerDispatcher}.java`, `engine-test/resources/dev/meowmeta/engine/golden/*.json`, `engine-test/java/dev/meowmeta/engine/event/*Test.java`, `server-test/battle/*IntegrationTest.java`, `app/api/generated/api-contract.ts`.
- **Commit:** `feat(battle-engine): report final hero state, thorns split and stamina in battle events`

Tiêu chí pass (`./scripts/verify.sh`):
- [ ] Test cộng dồn HP và Block của từng bên từ `events` (4 trận golden + 1 property `jqwik` trên trận ngẫu nhiên) ra đúng `leftFinal`/`rightFinal`.
- [ ] `ItemTriggered.milliStaminaAfter` bằng Stamina của Hero ngay sau khi trả Stamina; `OutOfStamina.milliStamina` nhỏ hơn `staminaCostMilli` của món.
- [ ] `thornsBlockAbsorbed + thornsHpLost` = `min(thornsReflected, Block + HP của bên tấn công)`.
- [ ] 6 property `jqwik` cũ vẫn xanh, determinism vẫn giống hệt từng byte.
- [ ] `BattleEventContractTest` xanh với schema mới; `GET /api/battles/{battleId}/replay` trả trường mới, giống hệt từng byte khi gọi lại.
- [ ] Bước kiểm DTO generated xanh.

## [ ] T3: Sprite pixel cho 26 món, 7 Túi và 4 Class
- **Subagent:** `engine-dev` (test tools), `ui-dev` (render)
- **Bị chặn bởi:** T1, Q4 (user commit đủ 6 sprite món ghép)
- **Làm gì:**
  - Test tools: mọi món (kể cả món ghép) và mọi Túi trong `catalog/` có `sprites/<CODE>.png` đúng kích thước `W×64 × H×64` theo shape; 4 icon Class `128×128`.
  - Vẽ sprite ở L2 cho món và Túi trên lưới, Storage Box, ô Shop và món đang cầm (L4), xoay theo `rotation`, giữ viền Rarity, `image-rendering: pixelated`. Bỏ khối màu kèm tên của Phase 3 cho món. Icon Class ở màn chọn Class.
- **File dự kiến:** `tools/tests/test_sprites.py`, `app/shop/piece-style.ts`, `app/shop/sprite/*` (nếu tách component), `app/shop/{backpack-grid,storage-box,shop-dock}/*.html`, `app/class-select/class-select.html`.
- **Commit:**
  - `test(tools): require a sprite of the right footprint for every item and bag`
  - `feat(frontend): render pixel sprites for items, bags and classes`

Tiêu chí pass:
- [ ] Xóa 1 sprite hoặc đổi kích thước 1 sprite thì `./scripts/verify.sh` fail ở pytest; trả lại thì xanh.
- [ ] Vitest: mọi món và Túi trả đường dẫn `sprites/<CODE>.png`; không còn nhánh khối màu cho món.
- [ ] Playwright F-01 → F-05 vẫn xanh; F-01 thấy sprite đồ khởi đầu của cả 4 Class; F-02 sprite xoay theo món đang cầm; `0` console/page error (không có `404` ảnh); đính kèm screenshot.
- [ ] `./scripts/verify.sh` exit 0.

## [ ] T4: FIGHT → Replay Player: thanh Hero, `1x/2x/4x`, Skip
- **Subagent:** `ui-dev`
- **Bị chặn bởi:** T2, T3
- **Làm gì:**
  - Parse `BattleReplay` một lần ở biên thành model có kiểu (cùng cách `RunState`); reply sai hợp đồng thì halt như STATECHART mục 2.
  - Hàm thuần `replay → frame(tick)`: HP, Block, Stamina (nội suy theo T1 (3)), stack status của 2 Hero. Hàm thuần đồng hồ phát: `(thời gian thực, tốc độ, các tick Crit) → tick`, chứa luôn hitstop.
  - `BattleReplayScheduler` là file duy nhất gọi `requestAnimationFrame` (N3); mọi thứ còn lại là `computed()`.
  - Nút FIGHT ở Shop Dock (`POST /battles` kèm `Idempotency-Key`), màn Battle: 2 Balo đối diện, thanh HP + Block + Stamina, hàng icon status, đối thủ (`GHOST`/`BOT`, Class), nút `1x/2x/4x` và Skip. Hết replay thì đọc lại `RunState` và về Shop Round mới.
- **File dự kiến:** `app/api/{run-api,battle-replay}.ts` + spec, `app/arena/replay/{battle-replay-scheduler,replay-frames,playback-clock}.ts` + spec, `app/arena/{arena-screen,hero-bars,status-row,speed-controls}/*`, `app/shop/shop-dock/*`, `app/shop/run-store.ts` + spec, `app/app.routes.ts`.
- **Commit:**
  - `feat(frontend): parse battle replays into per-tick hero frames`
  - `feat(frontend): fight and play the replay with speed control and skip`

Tiêu chí pass:
- [ ] Vitest: frame cuối của 4 replay golden (copy từ T2) bằng `leftFinal`/`rightFinal`; đồng hồ phát ở `1x/2x/4x` ra đúng tick; hitstop giữ tick đứng yên `60ms`; Skip ra tick cuối.
- [ ] ESLint `meow/no-arena-timers` và `meow/no-arena-effect` xanh, không có `eslint-disable`.
- [ ] Playwright F-06 bước 1 (thanh HP/Block/Stamina chạy theo replay) và bước 2 (đổi tốc độ, Skip ra đúng HP cuối); về Shop đúng Round, Vàng, Tim, Cúp của server; `0` console/page error; đính kèm screenshot.
- [ ] `./scripts/verify.sh` exit 0.

## [ ] T5: Game feel + Combat Log Breakdown + overlay Auto-Craft
- **Subagent:** `ui-dev`
- **Bị chặn bởi:** T4
- **Làm gì:**
  - Vòng Cooldown trên từng món theo T1 (4), món giật nảy khi `ItemTriggered`, số damage bật nảy, Crit flash + screen shake (hitstop đã có ở T4), đánh dấu `OutOfStamina` và đòn trượt.
  - Combat Log Breakdown sau trận: biểu đồ ngang damage / Block / hồi máu theo từng món của 2 bên, lấy từ `summary`.
  - Overlay Auto-Craft: tên món ghép (từ catalog) và `GRID`/`STORAGE`.
- **File dự kiến:** `app/arena/replay/cooldown-track.ts` + spec, `app/arena/fx/{damage-numbers,crit-flash}/*`, `app/arena/arena-screen/*`, `app/arena/combat-log/*` + spec, `app/arena/craft-overlay/*` + spec.
- **Commit:**
  - `feat(frontend): animate cooldown rings, damage numbers and crit hitstop`
  - `feat(frontend): show the combat log breakdown and the auto-craft overlay`

Tiêu chí pass:
- [ ] Vitest: tỉ lệ vòng Cooldown bằng `0` ngay tại tick kích hoạt, đứng yên trong khoảng `ItemFrozen`; Combat Log liệt kê đúng thứ tự và số của `summary`.
- [ ] Playwright F-06 đủ 3 bước (vòng Cooldown, số damage, Combat Log Breakdown đúng từng món).
- [ ] Playwright F-07: Run `CHAOS` có tia Vàng Pop Cat + Ớt, sau trận overlay ghi "Pop Cat Phun Lửa" và vị trí đúng `crafted[].placedIn`.
- [ ] `0` console/page error, screenshot + tóm tắt console; `./scripts/verify.sh` exit 0.

## [ ] T6: Victory / Game Over, E2E trọn 1 Run, dọn slop
- **Subagent:** `ui-dev` (code), `qa-slop-hunter` (gate, chỉ báo cáo)
- **Bị chặn bởi:** T5
- **Làm gì:**
  - Victory modal và Game Over summary theo T1 (7), nút "Run mới".
  - Spec `@playwright/test` (Q1): chơi từ chọn Class tới Victory hoặc Game Over (tối đa 18 Round), mỗi Round bấm FIGHT, Skip, đóng Combat Log và overlay.
  - `qa-slop-hunter` chạy `/unslop` và `/no-comments` (qua `comment-sicko`) trên toàn diff Phase 4; owner của từng file sửa các finding được chấp nhận.
- **File dự kiến:** `app/run-end/{victory-modal,game-over-summary}/*` + spec, `app/app.routes.ts`, `frontend/e2e/full-run.spec.ts`, `frontend/playwright.config.ts`, `frontend/package.json`, `frontend/package-lock.json`, các file có finding.
- **Commit:**
  - `feat(frontend): show victory and game over screens and cover a full run end to end`
  - `refactor: remove slop and narration comments found by the Phase 4 gate`

Tiêu chí pass:
- [ ] Playwright F-08: Run kết thúc ở Victory modal (10 Cúp) hoặc Game Over summary (`0` Tim hoặc hết Round 18), số trên màn khớp `RunState`.
- [ ] `npm run e2e` xanh 3 lần liên tiếp trên stack mới dựng (mỗi lần 1 Run mới).
- [ ] Báo cáo `qa-slop-hunter`: `0` finding chưa xử lý từ `comment-sicko` và unslop.
- [ ] `./scripts/verify.sh --full` exit 0.

## Cổng hoàn tất Phase 4
- [ ] `./scripts/verify.sh --full` exit 0 trên `feat/phase-4-replay`.
- [ ] `qa-slop-hunter` chạy lại F-01 → F-08 trên `feat/phase-4-replay`: `0` console/page error.
- [ ] User đánh dấu Phase 4 hoàn tất trong `docs/ROADMAP.md` và gắn tag `v0.1-playable`.

Ngoài scope Phase 4: Subclass Round 8, Victory choice / Survival, 54 món mở rộng ngoài bộ MVP và sprite của chúng, SFX Web Audio, hiệu ứng hạt, Share Replay Link (Phase 5); Kafka, Grafana, deploy (Phase 6).

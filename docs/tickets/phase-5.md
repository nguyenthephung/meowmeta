# Phase 5 Tickets: Full 80 Items, 12 Subclasses & Game Feel

Trạng thái: **chờ user duyệt** (Q1–Q9 chưa chốt, Asset Manifest "User vẽ tay" chưa có file).

Phạm vi theo `docs/ROADMAP.md` Phase 5: trọn 80 món (46 món gốc + 26 món ghép + 8 Túi), 26 công thức, 12 Subclass Relic, Survival Mode, đủ sprite, Web Audio SFX (pitch tăng dần khi event nối chuỗi), Procedural Canvas VFX theo hệ, Share Replay Link. Hai định hướng user giao thêm: màn Shop "Chợ Cóc Mèo Meme" và lớp hiệu ứng 2.5D / 3D trên nền pixel art. Thứ tự bắt buộc: T0a/T0b cân bằng theo `docs/BALANCE_NOTES.md` chạy trước mọi nội dung mới.

Không ticket nào đổi D1–D5, A1–A3, N1–N3, trừ khi user chọn phương án chạm D1 ở Q5 (khi đó GDD sửa trong cùng diff). Sprite của cả 80 món, 12 Relic và `STARTER_BACKPACK` đã có trong `sprites/` (97 file + `heroes/`), nên các ticket nội dung chỉ nạp `catalog/` và kiểm sprite, không vẽ thêm.

Viết tắt đường dẫn:
- `engine/` = `backend/battle-engine/src/main/java/dev/meowmeta/engine/`, `engine-test/` = `backend/battle-engine/src/test/`
- `server/` = `backend/game-server/src/main/java/dev/meowmeta/server/`, `server-test/` = `backend/game-server/src/test/java/dev/meowmeta/server/`
- `app/` = `frontend/src/app/`, `ui/` = `frontend/public/assets/ui/`, `sprites/` = `frontend/public/assets/sprites/`

| # | Ticket | Subagent | Lane | Bị chặn bởi | Chạy song song được với |
|:-:|:--|:--|:-:|:--|:--|
| T0a | Balance Simulator, nhịp trận & sửa lỗi khởi đầu Class | `architect` → `engine-dev` | Backend | Q2, Q4, Q5 | Không (chạy một mình) |
| T0b | Kinh tế Lãi / Chuỗi, Bot theo bậc, ghép theo Cúp, vá Heo Đất | `architect` → `engine-dev` + `ui-dev` | Full-stack | T0a, Q3 | Không (chạy một mình) |
| T1 | Trọn 46 món gốc + 8 Túi, Effect DSL đầy đủ | `architect` → `engine-dev` | Backend | T0b | T4 hoặc T5 |
| T2 | 26 công thức + 12 Subclass Relic (nội dung và cơ chế) | `architect` → `engine-dev` | Backend | T1 | T4 hoặc T5 |
| T3 | Luồng Run Phase 5: chọn Subclass, Victory choice, Survival, Share Replay Link | `architect` → `engine-dev` + `ui-dev` | Full-stack | T2, T5, Q1, Q8 | Không |
| T4 | Shop "Chợ Cóc Mèo Meme" + Người bán + Lồng mèo | `architect` → `engine-dev` (`tools/`) + `ui-dev` | Frontend | T0b, Q7, 9 file "User vẽ tay" | T1 hoặc T2 |
| T5 | Lớp 2.5D & Tactile UI, Tiến hóa Auto-Craft, Sổ Công Thức `???` | `architect` → `engine-dev` (`tools/`) + `ui-dev` | Frontend | T4, Q6 | T1 hoặc T2 |
| T6 | Procedural Canvas VFX, Web Audio SFX nối chuỗi, đòn kết liễu slow-mo | `architect` → `engine-dev` + `ui-dev` | Frontend (+ 1 trường catalog) | T3, Q9 | Không |

Đồ thị phụ thuộc:

```
T0a ──► T0b ──┬──► T1 ──► T2 ──┐            (lane Backend)
              │                ├──► T3 ──► T6 ──► Cổng Phase 5
              └──► T4 ──► T5 ──┘            (lane Frontend)
```

- T0a → T0b nối tiếp: T0b dùng `catalog/bots.json` và đường cong HP T0a chốt.
- Sau T0b có 2 lane độc lập. Lane Backend: T1 → T2. Lane Frontend: T4 → T5. Bất kỳ ticket nào của lane này chạy song song được với bất kỳ ticket nào của lane kia (cặp đề xuất: **T1 ∥ T4**, rồi **T2 ∥ T5**).
- T3 cần T2 (Relic có trong catalog) và T5 (lane Frontend rảnh, vì T3 sửa HUD, modal và route). T6 cần T3 vì T3 sửa màn Battle (route xem lại replay).

## Song song trên 1 nhánh (không Git Worktree)

Mọi ticket làm trên nhánh `feat/phase-5` tách từ `main`. Không dựng worktree. Session chính (orchestrator) gọi 2 subagent liên tiếp trong cùng 1 lượt để chúng chạy song song, rồi gộp kết quả ở **điểm đồng bộ**.

**Chủ sở hữu file trong 1 cửa sổ song song.** Mỗi agent chỉ sửa đúng glob của lane mình. File ngoài cả 2 cột không ai sửa trong cửa sổ đó.

| Lane Backend (T1, T2) | Lane Frontend (T4, T5) |
|:--|:--|
| `backend/**` | `frontend/**` **trừ** `app/api/**` và `app/catalog/**` |
| `catalog/**` (data và schema) | `ui/**` (gồm `ui/LICENSES.md`) |
| `app/catalog/**` (parser và chữ tooltip cho biến thể DSL mới) | `frontend/e2e/**`, `frontend/eslint-rules/**` |
| `tools/validate_catalog.py`, `tools/tests/test_validate_catalog.py`, `tools/tests/test_mvp_catalog.py` (đổi tên ở T1), `tools/tests/test_sprites.py` | `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py` |

- `app/catalog/**` nằm trong `frontend/` nhưng thuộc lane Backend: schema DSL đổi thì parser phải đổi trong cùng ticket, nếu không thì HEAD gộp không parse được `GET /api/catalog`. Lane Frontend không đọc hay sửa thư mục này trong cửa sổ đó.
- `docs/**` chỉ `architect` sửa, và chỉ ở **bước hợp đồng** trước khi orchestrator giao việc song song: architect của cả 2 ticket chạy lần lượt, commit chung vào commit đầu của ticket tương ứng. Trong lúc 2 dev chạy, không ai sửa `docs/**`.
- Checkbox trong file này chỉ orchestrator tick, ở điểm đồng bộ.

**Luật Git cho 2 agent chung 1 working tree:**
- Cấm `git add -A`, `git add .`, `git commit -a`, `git stash`, `git reset`, `git checkout -- <path>`, `git restore`, rebase, amend, `git push`.
- Stage và commit theo pathspec của lane: `git add -- <glob lane>` rồi `git commit -m "<msg>" -- <glob lane>`. Commit có pathspec chỉ lấy đúng các path đó, nên không cuốn file agent kia đã stage.
- Gặp `.git/index.lock` thì chờ vài giây rồi thử lại. Không xóa file lock.

**Fast Check trong cửa sổ song song** (cổng đầy đủ chỉ chạy ở điểm đồng bộ, vì giữa chừng nửa kia của repo đang đổi):
- Lane Backend: `(cd backend && ./gradlew --console=plain -q :battle-engine:test :game-server:test) && tools/.venv/bin/python tools/validate_catalog.py && (cd tools && .venv/bin/python -m pytest --ignore=tests/test_ui_kit.py)`; nếu sửa `app/catalog/**` thì thêm `(cd frontend && npx ng test --watch=false --include='src/app/catalog/**/*.spec.ts')`.
- Lane Frontend: `(cd tools && .venv/bin/python -m pytest tests/test_ui_kit.py) && cd frontend && npx prettier --check src eslint-rules eslint.config.js e2e playwright.config.ts && npx ng lint && npm run test:lint-rules && npx ng test --watch=false && npx ng build && npm run e2e`.
- Chỉ lane Frontend chạy `bootRun` + `ng serve` cho Playwright, dựng từ commit đầu cửa sổ và không khởi động lại giữa chừng. Lane Backend chỉ dùng Testcontainers (cổng ngẫu nhiên), nên không tranh cổng `5432` / `6379` / `8080`.

**Điểm đồng bộ** (sau khi cả 2 agent commit): orchestrator chạy `./scripts/verify.sh < /dev/null`, khởi động lại stack theo Setup của FEATURE_MAP, chạy Playwright F-01 → F-08 (và flow mới của ticket) trên HEAD gộp, rồi tick checkbox. Đỏ thì owner của file gây lỗi sửa trong 1 commit `fix(...)` riêng trước khi mở cửa sổ kế.

## Kiến trúc lớp 2.5D / 3D trên nền pixel art (áp cho T4, T5, T6)

Đề xuất: **CSS 3D transform + Canvas 2D + Web Audio**, không WebGL. Lý do: WebGL nội suy texture làm nhòe hạt pixel trừ khi dựng pipeline riêng, thêm bundle và một đường render thứ hai khó kiểm bằng Playwright. CSS 3D đủ cho lật, nghiêng, nắp thùng và chiều sâu parallax. Canvas 2D với `imageSmoothingEnabled = false` vẽ hạt theo pixel nguyên.

**R1 — Mặt phẳng thao tác phẳng tuyệt đối.** Lưới `7×9`, Storage Box, thúng Thu mua (Sell zone), hitbox món trên chiếu / trong lồng và lớp món đang kéo (`position: fixed`) nằm trên 1 mặt phẳng `z = 0`. Mọi tổ tiên của chúng có computed `transform`, `perspective`, `filter`, `contain` (paint / layout) và `will-change: transform` đều là `none` / `auto`. Lý do: transform trên tổ tiên làm `getBoundingClientRect` lệch khỏi ô thật và biến `position: fixed` của lớp kéo thành tương đối với tổ tiên. Hiệu ứng 3D chỉ đặt trên (a) lớp trang trí anh em (sibling) nằm sau hoặc trên mặt phẳng, hoặc (b) phần tử con `.skin` bên trong hitbox. Cả hai luôn có `pointer-events: none`.

**R2 — Không chặn thao tác.** Mọi lớp trang trí (parallax, song lồng phía trước, nắp thùng, bong bóng thoại, Người bán, Canvas VFX, lớp Không khí Shop) có `pointer-events: none`. Không code nào chờ animation xong mới đổi state, gửi HTTP hay cho phép bước test kế. `pointerdown` giữa lúc nắp thùng đang mở thì nắp biến mất ngay và món được nhấc trong cùng frame.

**R3 — Giữ hạt pixel.** Dịch chuyển theo pixel nguyên, timing `steps()`, không `filter: blur`. Xoay 3D (`rotateX/Y`) chỉ có trong lúc chuyển cảnh ngắn; trạng thái nghỉ luôn là `transform: none`, nên ảnh tĩnh luôn `1:1` với `image-rendering: pixelated`. Màu chỉ Endesga 32.

**R4 — Màn Battle theo N3.** Trong `app/arena/` mọi chuyển động 2.5D (rung theo chiều sâu, slow-mo) là `computed()` từ frame của `BattleReplayScheduler`. Canvas vẽ qua registry painter mà scheduler gọi đồng bộ trong callback `requestAnimationFrame` duy nhất của nó. Trong `app/arena/` không timer, không `effect()`, không Web Animations API. Canvas chỉ ở `app/arena/vfx/`, `AudioContext` chỉ ở `app/audio/`; 2 luật ESLint mới khóa điều này (T6).

**R5 — `prefers-reduced-motion: reduce`.** Tắt parallax, nghiêng, lật / mở nắp (món hiếm hiện thẳng, khăn lót Rarity vẫn sáng tĩnh), nhún nút, xoay 3D Tiến hóa, hạt Canvas và slow-mo kết liễu. State đổi hiện ngay. Highlight tĩnh (`★`, viền chớp, đổi sprite nút khi nhấn) giữ nguyên. Âm thanh không phụ thuộc motion, có nút SFX riêng.

**R6 — Ngân sách.** Tối đa `24` node FX DOM (như Phase 4.5), `256` hạt Canvas mỗi frame, `6` voice SFX khởi phát mỗi frame. Replay `4x` của trận Round 18 không có long task `> 50ms`.

Thứ tự lớp màn Shop (sau ra trước): `market-bg-far` (parallax hệ số `0.5`) → `market-bg-mid` (hệ số `1.0`) → **mặt phẳng thao tác** → trang trí trên mặt phẳng (song lồng, nắp thùng, Người bán, bong bóng thoại, Không khí Shop) → lớp món đang kéo + Tooltip.
Thứ tự lớp màn Battle: `arena-bg` (rung `×0.5`) → Balo + Hero panel (rung `×1.0`) → nhân vật Class (rung `×1.25`) → Canvas VFX → số damage DOM → dải giữa.

## Câu hỏi chờ user

- [ ] **Q1 — Mốc chọn Subclass.** ROADMAP, GDD 1.2 / 3 và F-09 ghi Round 8. BALANCE_NOTES 2.3 đề xuất Round 4 hoặc 5 để người chơi thua sớm vẫn chạm Subclass. Đề xuất: đưa mốc vào `catalog/rules.json` (`subclassPickRound`) và chọn **Round 5**. Chọn Round 5 thì user sửa chữ "Round 8" ở ROADMAP; architect sửa GDD, STATECHART, FEATURE_MAP trong T3.
- [ ] **Q2 — `RICH` khởi đầu 0 sát thương và `Vali Tiền Mặt` không kích hoạt được.** (a) Giữ `Beluga` + `Mũ Bảo Hiểm`, thêm cho `Beluga` đòn `2–3` dmg mỗi `3.5s`, đổi điều kiện Vali thành `≥ 2 món` (người chơi phải xếp lại mới kích hoạt). (b) **Đề xuất:** `Beluga` có đòn `2–3` dmg + đồ khởi đầu thứ 2 đổi từ `Mũ Bảo Hiểm` sang `Cỏ 4 Lá` (`1×1`), điều kiện Vali `≥ 2 món`. Luật xếp đồ GDD 2.1 đặt cả 2 món `1×1` vào Vali nên nội tại chạy ngay từ Round 1. Con số cuối cùng do simulator T0a chốt.
- [ ] **Q3 — Lỗi "in tiền" của `Heo Đất Tiết Kiệm`.** (a) **Đề xuất:** thêm `onSaleEligible: false` cho món này (1 trường schema, không migration). (b) Hoàn `100%` giá thực mua: phải lưu giá đã trả của từng món (migration, và phải định nghĩa giá đã trả của món ghép).
- [ ] **Q4 — 3 công thức không ghép được vì lệch Class.** Đề xuất đổi `classPool` sang `ALL` cho `Kem Chuối` (sửa `Pop Cat Băng Giá`), `Bàn Phím Cơ` (sửa `Anh Hùng Bàn Phím`) và `Khẩu Trang Y Tế` (sửa `Huh Cat Hack Não`; vẫn là đồ khởi đầu của `EMO`).
- [ ] **Q5 — Debuff `POISON` / `BLIND` / `COLD` kéo dài.** Thêm decay hay trần stack là thêm 1 bước vào thứ tự status trong tick, tức chạm **D1**. Đề xuất: **không thêm** ở T0a; chỉ mở lại câu này nếu simulator cho thấy KPI tỉ lệ thắng lệch vì cầu tuyết. Chọn thêm decay thì user duyệt chữ D1 mới trong cùng diff.
- [ ] **Q6 — Sổ Công Thức `???` lưu "đã khám phá" ở đâu.** (a) **Đề xuất:** `localStorage` của trình duyệt (`meowmeta.discoveredRecipes.v1`), không đổi hợp đồng, vì hiện chưa có tài khoản. (b) Theo từng Run trên server (`RunState.discoveredRecipes`), mỗi Run mới lại `???` hết.
- [ ] **Q7 — Concept Người bán và chất liệu sàn.** Đề xuất mặc định: "Dì Tư Mèo", mèo mướp mập đội nón lá, áo bà ba tím, cầm quạt nan, ngồi ghế nhựa đỏ. Đồ thường bày trên **chiếu cói**, lồng mèo đặt trên **bạt sọc xanh–trắng–đỏ**. User có thể đổi nhân vật, tên, chất liệu trước khi vẽ.
- [ ] **Q8 — Cách E2E chạm Round Subclass và 10 Cúp.** Thắng 10 trận liền trước Bot không tất định, nên F-10 khó tự động hóa. Đề xuất: endpoint fixture `POST /api/test-fixtures/runs` chỉ tồn tại khi bật Spring profile `e2e` (tạo Run ở Round / Cúp / Tim cho trước); test chứng minh bean không có ở profile mặc định. Phương án khác: bỏ F-10 khỏi `npm run e2e`, chỉ kiểm bằng Testcontainers và đi tay bằng Playwright MCP.
- [ ] **Q9 — Số của slow-mo kết liễu và SFX mặc định.** Đề xuất: 3 tick cuối của trận có người thắng phát `200ms` thời gian thực mỗi tick ở mọi tốc độ (tổng `600ms`), Skip bỏ qua. SFX **bật** mặc định, âm lượng master `0.6`, nhớ trạng thái trong `localStorage` (`meowmeta.sfx`).

Chỗ hở mà architect tự đóng trong bước hợp đồng của ticket (không cần user): Hòa có cắt chuỗi Thắng / Thua không (T0b); lãi tính trên vàng lúc nào (T0b); Relic đặt ở đâu khi cả Balo và Storage Box đều đầy (T3); đạt 10 Cúp đúng Round 18 thì có Victory choice không (T3); `GET /api/battles/{battleId}/replay` hiện trả `runId`. Chia sẻ link mà lộ `runId` thì người nhận gửi được mutation vào Run đó, nên reply công khai phải bỏ `runId` (T3).

## Asset Manifest

Luật chung cho mọi file mới (giống Phase 4.5): PNG RGBA; chỉ màu Endesga 32 (bảng `ENDESGA_32` trong `tools/pixelize.py`); không khử răng cưa, alpha chỉ `0` hoặc `255`, file "đục" alpha `255` ở mọi pixel; `1` pixel ảnh = `1` pixel màn, hiển thị `image-rendering: pixelated`, không scale; sprite và nhân vật có viền tối `1px`; cạnh 9-slice / 3-slice / tile nối liền mạch với chính nó (`border-image-repeat: round` hoặc `background-repeat`).

### A. User vẽ tay (9 file, chặn T4)

Agent không vẽ, không sinh, không sửa, không xóa các file này. Bước đầu của T4 là kiểm đủ tên và kích thước; thiếu hoặc sai thì ticket dừng, liệt kê file cho user, không dùng ảnh tạm. `ui/LICENSES.md` ghi "vẽ riêng cho MeowMeta, thuộc quyền của user".

| File | Kích thước (W×H) | Nền | Nội dung và vùng yên |
|:--|:-:|:--|:--|
| `ui/market/market-bg-far.png` | 1312×736 | Đục | Lớp xa của Chợ Cóc: dãy nhà ống, dây điện, trời chiều, sạp phía xa. Dư `16px` mỗi bên ngang và `8px` mỗi bên dọc cho parallax. Trong khung nhìn `1280×720` (tức từ `x 16`, `y 8` của ảnh): vùng lưới `x 16–592, y 56–504` tối và ít tương phản; dải dưới `y 512–712` là mặt đất (gạch / đất nện) để trải chiếu. |
| `ui/market/market-bg-mid.png` | 1312×736 | Trong suốt | Lớp gần: khung sạp tre, mái bạt, dây đèn lồng / bóng đèn, thúng mủng hai mép. Để trống vùng lưới, Storage Box và dải chiếu (chỉ trang trí ở mép trên `y < 56` và hai mép trái phải ngoài `x 16–1264`). |
| `ui/market/shopkeeper-idle.png` | 192×192 | Trong suốt | Người bán ngồi ghế nhựa, quay về bên trái (phía chiếu), tay cầm quạt. |
| `ui/market/shopkeeper-happy.png` | 192×192 | Trong suốt | Cười híp mắt, giơ tiền: khi mua hoặc bán thành công. |
| `ui/market/shopkeeper-wow.png` | 192×192 | Trong suốt | Mắt sáng, há miệng: khi mua hoặc lộ món `EPIC+`. |
| `ui/market/shopkeeper-shrug.png` | 192×192 | Trong suốt | Nhún vai, xòe tay: khi Roll. |
| `ui/market/shopkeeper-sad.png` | 192×192 | Trong suốt | Rưng rưng: khi người chơi hết tiền hoặc đang chuỗi thua. |
| `ui/market/shopkeeper-angry.png` | 192×192 | Trong suốt | Chống nạnh, quạt chỉ vào: khi kéo món mà không đủ vàng. |
| `ui/market/shopkeeper-sleepy.png` | 192×192 | Trong suốt | Ngủ gật: khi không có thao tác `20s`. |

Luật riêng cho 7 file `shopkeeper-*`: cùng khung `192×192`; ghế và thân giữ đúng cùng vị trí ở mọi mood (chân ghế chạm `y = 188`), chỉ mặt, tai, tay và quạt đổi, để đổi mood không giật. Nhân vật chiếm khoảng `160×176`.

`ui/shop-bg.png` (user vẽ ở Phase 4.5) thôi được màn Shop dùng sau T4 nhưng vẫn ở lại repo tới khi user quyết định. Màn Battle không cần thêm ảnh tay: rung theo chiều sâu dùng `arena-bg.png` hiện có.

### B. `tools/build_ui_kit.py` vẽ bằng code (25 file)

`engine-dev` vẽ từng pixel, có chất liệu thật (sợi cói đan, đốt tre, lạt buộc, vân carton, đinh gỗ), không tô phẳng; chạy lại script ra đúng từng byte. `tools/tests/test_ui_kit.py` thêm 1 dòng manifest cho mỗi file (kích thước, đục / trong suốt, cắt lát). `ui/LICENSES.md` ghi "vẽ bằng `tools/build_ui_kit.py`, thuộc MeowMeta".

| File | Kích thước | Nền | Cắt lát | Dùng ở | Ticket |
|:--|:-:|:--|:--|:--|:-:|
| `ui/market/mat-tile.png` | 32×32 | Đục | Tile 4 cạnh | Mặt chiếu cói bày đồ thường | T4 |
| `ui/market/mat-frame.png` | 48×48 | Giữa đục | 9-slice `16` | Viền chiếu nẹp vải đỏ | T4 |
| `ui/market/tarp-tile.png` | 32×32 | Đục | Tile 4 cạnh | Bạt sọc dưới lồng mèo | T4 |
| `ui/market/cage-frame.png` | 48×48 | Giữa trong suốt | 9-slice `16` | Khung lồng tre buộc lạt | T4 |
| `ui/market/cage-bars.png` | 16×128 | Trong suốt | Lặp ngang | Song tre phía trước mèo (`pointer-events: none`) | T4 |
| `ui/market/cage-sign.png` | 128×24 | Trong suốt | Không | Bảng gỗ treo lồng; chữ "MÈO MEME" là HTML | T4 |
| `ui/market/price-tag.png` | 48×20 | Trong suốt | 3-slice `12` | Thẻ giá bìa carton dưới mỗi món | T4 |
| `ui/market/sale-sign.png` | 48×28 | Trong suốt | Không | Bảng carton giảm giá; chữ `-50%` là HTML. Thay `ui/badge-sale.png` | T4 |
| `ui/market/reserve-string.png` | 24×24 | Trong suốt | Không | Nơ lạt đỏ buộc món đang Reserve ("Giữ hàng") | T4 |
| `ui/market/cloth-{common,rare,epic,legendary,godly,unique}.png` | 128×24 | Trong suốt | Không | Khăn lót dưới món, màu theo Rarity (6 file) | T4 |
| `ui/market/sell-basket.png`, `sell-basket-active.png` | 176×96 | Trong suốt | Không | Thúng "THU MUA" của Người bán (Sell zone); chữ là HTML. Thay `ui/sell-zone*.png` (2 file) | T4 |
| `ui/market/bubble.png` | 24×24 | Giữa đục | 9-slice `8` | Bong bóng thoại | T4 |
| `ui/market/bubble-tail.png` | 16×12 | Trong suốt | Không | Đuôi bong bóng thoại | T4 |
| `ui/market/crate-lid-{epic,legendary,godly}.png` | 128×136 | Trong suốt | Không | Nắp thùng gỗ phủ món hiếm, mở bằng 3D (3 file) | T5 |
| `ui/icon-share.png` | 32×32 | Trong suốt | Không | Nút "Chia sẻ replay" ở Combat Log | T3 |
| `ui/icon-sfx-on.png`, `ui/icon-sfx-off.png` | 32×32 | Trong suốt | Không | Nút SFX trên HUD (2 file) | T6 |

File cũ bị thay (`ui/badge-sale.png`, `ui/sell-zone.png`, `ui/sell-zone-active.png`, `ui/card-<rarity>.png` nếu Tooltip không còn dùng) được xóa trong ticket làm chúng hết chỗ dùng, kèm dòng `LICENSES.md`.

### C. Không cần asset

- Hạt Canvas VFX: vẽ hoàn toàn bằng code từ bảng `app/arena/vfx/endesga32.ts`; test Python kiểm bảng TS trùng `ENDESGA_32` của `tools/pixelize.py`.
- SFX: tổng hợp bằng Web Audio (oscillator, noise buffer, envelope), không có file âm thanh.
- Sprite 80 món, 12 Relic, 9 Túi, 4 icon Class, 4 nhân vật: đã có.

## [ ] T0a: Balance Simulator, nhịp trận & sửa lỗi khởi đầu Class
- **Subagent:** `architect` (GDD 1.1, 2.1, 3.2, 5.x, 6.1 Bước 5; STATECHART 3; FEATURE_MAP F-01; `catalog/schema/`), rồi `engine-dev`
- **Bị chặn bởi:** Phase 5 `[ACTIVE]`; Q2, Q4, Q5
- **Song song:** không
- **Làm gì:**
  - `architect`: đưa HP Hero (`heroHp.base`, `heroHp.perRound`) và Fatigue (`fatigue.startTick`) vào `catalog/rules.json` + `rules.schema.json`; GDD 1.1 và 6.1 Bước 5 trỏ về đó thay cho hằng số. Thêm `catalog/bots.json` + `catalog/schema/bot.schema.json`: mẫu Bot theo Class × bậc (`EARLY` Round 1–4, `MID` 5–10, `LATE` 11–18), mỗi mẫu là Túi + món kèm anchor và góc xoay; parser kiểm layout hợp lệ (đủ ô mở, không đè). Ghi kết quả Q2 / Q4 vào GDD 2.1, 3.2, 5.x (Q4 chỉ đổi data của món đã có; `Kem Chuối`, `Bàn Phím Cơ` nhận `classPool: ALL` khi T1 nạp).
  - `engine-dev`: harness `BalanceSimulation` trong `engine-test/` đọc catalog + `bots.json`. Với mỗi Round ∈ {1, 5, 10} và mỗi cặp Class có thứ tự, chạy `200` seed tất định (`subSeed` dẫn xuất từ Round, cặp, chỉ số), gom thời lượng trung bình, tỉ lệ `DRAW`, tỉ lệ thắng từng cặp; ghi `build/reports/balance/kpi.md`. `BalanceKpiTest` chạy trong `:battle-engine:test` (nên nằm trong `verify.sh`), ngân sách `< 60s`, assert KPI của BALANCE_NOTES 3.
  - Áp Q2 (đòn của `Beluga`, đồ khởi đầu `RICH`, điều kiện Vali), rồi chỉnh `heroHp` và `fatigue.startTick` tới khi KPI đạt. Bắt đầu từ `35 + (Round − 1) × 12` như BALANCE_NOTES 2.1. `server/run/Round.java` và `StarterLayout` đọc số mới từ catalog.
  - Sinh lại 4 golden replay (HP đổi), báo cáo diff của từng file. Ghi bảng KPI cuối và số đã chốt vào `docs/BALANCE_NOTES.md` mục "Kết quả T0a".
- **File dự kiến:** `catalog/rules.json`, `catalog/bots.json`, `catalog/classes.json`, `catalog/items.json`, `catalog/bags.json`, `catalog/schema/{rules,bot}.schema.json`, `engine/catalog/{Rules,CatalogLoader}.java`, `engine/catalog/BotTemplate.java` (mới), `engine/battle/StatusTicker.java` (Fatigue), `engine-test/java/dev/meowmeta/engine/balance/*`, `engine-test/resources/dev/meowmeta/engine/golden/*.json`, `server/run/{Round,StarterLayout}.java`, `server-test/run/*`, `tools/validate_catalog.py`, `tools/tests/test_validate_catalog.py`, `docs/{GDD,STATECHART,FEATURE_MAP,BALANCE_NOTES}.md`.
- **Commit:**
  1. `feat(engine): add deterministic balance simulator with a KPI gate`
  2. `fix(catalog): rebalance hero HP, fatigue and the RICH starter from simulator KPIs`

Tiêu chí pass:
- [ ] `./gradlew :battle-engine:test --tests '*BalanceKpiTest'` xanh; `kpi.md` cho thời lượng trung bình `150–250` tick, `DRAW < 5%`, mọi cặp Class thắng `40–60%` ở Round 1, 5 và 10.
- [ ] Đặt tạm `heroHp.base = 25`, `perRound = 5` thì `BalanceKpiTest` đỏ; trả lại thì xanh (ghi kết quả vào báo cáo).
- [ ] Grep công thức HP cứng (`25 +`, `* 5` gần `maxHp`) và `180` của Fatigue trong `engine/` và `server/` ra `0` dòng.
- [ ] Test game-server: Run `RICH` mới có `Beluga` mang action `DAMAGE`, và Vali tặng `+1g` ở `SHOP_START` Round 2 với layout khởi đầu.
- [ ] 6 property `jqwik` xanh; 4 golden đã sinh lại, diff có giải thích.
- [ ] `./scripts/verify.sh < /dev/null` exit 0.
- [ ] Playwright F-01 (anchor `RICH` mới) và F-06 (HP đầu trận = `maxHp` mới), `0` console/page error.

## [ ] T0b: Kinh tế Lãi / Chuỗi, Bot theo bậc, ghép theo Cúp, vá Heo Đất
- **Subagent:** `architect` (GDD 1.2, 1.3, 2.5; `docs/API_CONTRACT.yaml`; STATECHART 1; FEATURE_MAP F-01, F-05), rồi `engine-dev` (game-server, Flyway), rồi `ui-dev` (HUD)
- **Bị chặn bởi:** T0a; Q3
- **Song song:** không (đổi hợp đồng, sinh lại `app/api/generated/`)
- **Làm gì:**
  - `architect`: Vàng đầu Round `6 + min(Round, 5)`; lãi `+1g` mỗi `5g` đang giữ, trần `+3g` (`RICH` `+5g`); chuỗi Thắng / Thua 2–3 trận `+1g`, 4+ trận `+2g`; từ chuỗi 3 thua, mỗi Round được `1` lượt Roll miễn phí (không cộng dồn). Đưa các số vào `rules.json` (`economy`). `RunState.economy { winStreak, lossStreak, lastIncome { base, interest, streak } }` và `ShopState.freeRolls`. Ghép đối thủ (GDD 1.3): ứng viên cùng Round và `|Cúp ghost − Cúp Run| ≤ 1`; không có thì mọi ghost cùng Round; không có nữa thì BOT. Ghost snapshot lưu Cúp. BOT lấy mẫu `bots.json` theo bậc của Round, không trùng mẫu trận ngay trước của Run đó; rút từ `subSeed(2, round, 0)` như cũ. Q3 (a): `onSaleEligible` trong `item.schema.json`. Đóng 2 chỗ hở (Hòa và chuỗi, thời điểm tính lãi).
  - `engine-dev`: `server/run/{Round,RoundProgression}`, `server/shop/{ShopRoller,ShopService}`, `server/battle/{BotGhostFactory,GhostMatchmaker,GhostSnapshot}`, migration `V4__economy_and_matchmaking.sql` (chuỗi, Roll miễn phí, mẫu Bot gần nhất trên `runs`; Cúp trên `ghosts`).
  - `ui-dev`: `npm run gen:api`; parse `economy` ở `app/api/run-state.ts`; HUD hiện chip thu nhập Round (`data-testid="income-breakdown"`: cơ bản / lãi / chuỗi) và số Roll miễn phí trên nút Roll; sửa `frontend/e2e/*` theo vàng mới.
- **File dự kiến:** `docs/{GDD,STATECHART,FEATURE_MAP,API_CONTRACT}.*`, `catalog/{rules,items}.json`, `catalog/schema/{rules,item}.schema.json`, `server/run/*`, `server/shop/*`, `server/battle/*`, `server/api/RunState.java`, `backend/game-server/src/main/resources/db/migration/V4__economy_and_matchmaking.sql`, `server-test/**`, `app/api/{generated/api-contract,run-state}.ts`, `app/shop/hud/*`, `app/shop/shop-dock/*`, `frontend/e2e/full-run.spec.ts`.
- **Commit:**
  1. `feat(game-server): add interest, streaks, tiered bots and trophy matchmaking`
  2. `feat(frontend): show the round income breakdown and free rolls in the HUD`

Tiêu chí pass:
- [ ] Test game-server: bảng thu nhập Round 1–18 khi `0g`; lãi `14g → +2`, `15g → +3`, `40g → +3`, `RICH` `40g → +5`; chuỗi `W W → +1`, `W×4 → +2`, `L×3 → +1` và `freeRolls = 1`; luật Hòa đúng chữ GDD.
- [ ] Roll khi `freeRolls > 0` trừ `0g` và giảm `freeRolls`; lần sau trừ `2g`; mỗi lần vẫn dùng `subSeed(1, round, k)`.
- [ ] `PIGGY_BANK` không bao giờ `onSale: true` trên `10 000` lần roll có seed.
- [ ] Ghép đối thủ: 3 ghost cùng Round Cúp `{0, 3, 5}`, Run `4` Cúp → chỉ chọn trong `{3, 5}`; không ghost trong khoảng → mọi ghost cùng Round; không ghost → BOT; 20 trận BOT liên tiếp không có 2 trận liền nhau cùng mẫu.
- [ ] Flyway `V4` chạy trên Testcontainers từ state `V3` có dữ liệu.
- [ ] `./scripts/verify.sh < /dev/null` exit 0 (gồm kiểm `app/api/generated/` khớp `gen:api`).
- [ ] Playwright F-01 (`7` vàng Round 1), F-05, F-08 xanh, `0` console/page error; `income-breakdown` khớp `economy.lastIncome` của `GET /api/runs/{runId}` sau 1 trận.

## [ ] T1: Trọn 46 món gốc + 8 Túi, Effect DSL đầy đủ
- **Subagent:** `architect` (GDD 6.3 từ "bộ MVP" thành đủ bộ, Phụ lục A, `catalog/schema/effect.schema.json` nếu cần), rồi `engine-dev`
- **Bị chặn bởi:** T0b
- **Song song:** T4 hoặc T5 (lane Backend)
- **Làm gì:**
  - `architect`: ánh xạ 26 món gốc mới + `LONG_BACKPACK`, `HASTE_POUCH` sang DSL; chỉ mở rộng schema khi không biến thể nào khớp. Ứng viên: bonus sát thương theo vàng đang giữ (`Mafia Cat`, cần `Loadout.goldHeld` và ghost snapshot lưu vàng), tăng tỉ lệ On Sale ở Shop (`Cỏ 4 Lá`), miễn nhiễm 1 status (`Gigachad Cat` với `BLIND`). Áp Q4 cho `BANANA_ICE_CREAM`, `MECHANICAL_KEYBOARD`.
  - `engine-dev`: cài mọi nhánh đang ném `EffectInterpreter.outsideMvp` (`ON_HP_BELOW`, `ON_FATIGUE_START`, `HP_BELOW`, `ENEMY_HAS_STATUS`, `ENEMY_DEBUFF_COUNT_AT_LEAST`, `CRIT_BONUS`, `DIVINE_SHIELD`, `FREEZE_ITEM`, `FREEZE_STAMINA`, `STEAL_STATUS`, `RETRIGGER`, `REVIVE`, `INCOMING_CRIT_REDUCTION`, `NEGATE_INCOMING_STATUS`, `REDUCE_INCOMING_STATUS`, `STAR_EFFECT_AMPLIFY`, `SPEED_MODIFIER` có `duration`, `DAMAGE` từ Túi), rồi xóa `outsideMvp`. Nạp 26 món + 2 Túi vào catalog. `bots.json` bậc `MID` / `LATE` dùng thêm món mới. `jqwik` sinh Balo từ toàn bộ catalog. Đổi tên `tools/tests/test_mvp_catalog.py` thành `test_catalog_roster.py`. Sửa `app/catalog/*` nếu schema mở rộng.
- **File dự kiến:** `catalog/{items,bags,bots}.json`, `catalog/schema/effect.schema.json`, `engine/battle/{ActionHandlers,EffectInterpreter,SourceEffects,AttackResolver,TriggerDispatcher,HeroState,Loadout,StatusTicker}.java`, `engine/catalog/{Action,Trigger,Condition,EffectParser}.java`, `engine-test/java/**/ItemBehaviourTest.java` (mới, bảng tham số theo `ItemCode`), `server/battle/{LoadoutMapper,GhostSnapshot}.java`, `server/shop/ShopRoller.java`, `tools/tests/{test_catalog_roster,test_sprites}.py`, `app/catalog/{effect-parser,effect-text}.ts` (nếu cần), `docs/GDD.md`.
- **Commit:**
  1. `feat(engine): implement the full effect DSL and drop the MVP guard`
  2. `feat(catalog): load the remaining 26 base items and 2 bags`

Tiêu chí pass:
- [ ] `grep -rn outsideMvp backend/` ra `0` dòng.
- [ ] `items.json` có `52` món (46 gốc + 6 ghép), `bags.json` có `9` Túi; `validate_catalog.py` và pytest xanh; mọi mã có sprite đúng kích thước shape.
- [ ] `ItemBehaviourTest` có ít nhất 1 ca cho mỗi `ItemCode` trong catalog; 1 test đỏ khi catalog có mã chưa có ca (thử bằng cách bỏ 1 ca rồi trả lại).
- [ ] `BalanceKpiTest` xanh với `bots.json` mới; 4 golden replay giống từng byte (`git diff --stat` thư mục `golden/` rỗng).
- [ ] Shop Round 5–7 rút được món `LEGENDARY` (bucket không còn rỗng); test chia lại trọng số GDD 2.5 cập nhật.
- [ ] Vitest `app/catalog`: chữ hiệu ứng của mọi món catalog không rỗng và không rơi vào nhánh dự phòng.
- [ ] Điểm đồng bộ: `./scripts/verify.sh < /dev/null` exit 0; Playwright F-02, F-04, F-08 xanh; Tooltip của `NYAN_CAT`, `KEYBOARD_CAT`, `HOLY_CONICAL_HAT` hiện đủ dòng hiệu ứng.

## [ ] T2: 26 công thức + 12 Subclass Relic (nội dung và cơ chế)
- **Subagent:** `architect` (GDD 3.1–3.4, 5.6, 6.1 Bước 4–5 bỏ ca đặc biệt *Abyssal Cry* / *Fatigue Monarch* để chuyển thành data; `catalog/schema/{effect,subclass}.schema.json`; `catalog/subclasses.json`), rồi `engine-dev`
- **Bị chặn bởi:** T1
- **Song song:** T4 hoặc T5 (lane Backend)
- **Làm gì:**
  - `architect`: thiết kế phần DSL mà Relic và món ghép cần, ví dụ trigger khi Crit (*Pyro Cat*), bộ đếm "mỗi lần bất kỳ món nào kích hoạt" (*Overclocker*), bonus theo số stack status (*Pyro Cat*, *Night Owl*), ngưỡng Block nhận được (*Godfather*), giảm tiêu hao Stamina (*Nitro Chaos*), chu kỳ `POISON` (*Abyssal Cry*), giảm sát thương Fatigue (*Fatigue Monarch*), cướp `%` Block (*Gem Mogul*), Block theo vàng đang giữ (*Shark Tycoon*), bonus cho món ghép (*Mecha Forger*; "món ghép" suy ra từ món đích của `recipes.json`, không thêm cờ), nổ sau `12s` (`Maxwell Nổ Vũ Trụ`). 6 công thức hiện có giữ đầu mảng `recipes.json` theo đúng thứ tự cũ; 20 công thức mới nối sau theo thứ tự GDD 5.6, nên kết quả D2 của các ca cũ không đổi.
  - `engine-dev`: cài DSL mới; nạp 20 món ghép, 12 món Relic (`1×1`, `UNIQUE`, `0g`, `shopEligible: false`) và `catalog/subclasses.json` (3 Subclass mỗi Class). Mỗi Relic và mỗi món ghép có ca trong `ItemBehaviourTest`. Thêm 2 golden replay cuối game (hồi sinh, Divine Shield, đóng băng món, Laser năng lượng). `bots.json` bậc `LATE` mang món ghép và Relic; `BalanceKpiTest` thêm Round 10 có Relic và Round 15. Sửa `app/catalog/*` cho biến thể DSL mới.
- **File dự kiến:** `catalog/{items,recipes,subclasses,bots}.json`, `catalog/schema/{effect,subclass,recipes}.schema.json`, `engine/catalog/*`, `engine/battle/*`, `engine/craft/RecipeCrafter.java`, `engine-test/**` (gồm 2 file golden mới), `tools/tests/{test_catalog_roster,test_validate_catalog}.py`, `tools/validate_catalog.py`, `app/catalog/{effect-parser,effect-text}.ts`, `docs/GDD.md`, `docs/STATECHART.md` (mục 3, nếu Bước 4–5 đổi chữ).
- **Commit:**
  1. `feat(engine): support subclass relic and late recipe mechanics in the effect DSL`
  2. `feat(catalog): add 20 recipes, 20 crafted items and 12 subclass relics`

Tiêu chí pass:
- [ ] `items.json` `84` mục (46 gốc + 26 ghép + 12 Relic), `recipes.json` `26`, `subclasses.json` `12` (đúng 3 mỗi Class); validator và pytest xanh.
- [ ] Test "ghép được": mỗi công thức có ít nhất 1 Class mua được cả 2 nguyên liệu (`shopEligible` và `classPool` ∈ {`ALL`, Class đó}). Test này đỏ trên data trước Q4.
- [ ] 6 công thức cũ giữ index `0–5`; test D2 hiện có không đổi; ca greedy mới với `Dép Tổ Ong` kề cả `Đá Topaz` và `Đá Ruby` cho đúng 1 lần dung hợp theo thứ tự D2.
- [ ] Grep `Abyssal Cry` / `ABYSSAL_CRY` / `FATIGUE_MONARCH` trong `engine/` ra `0` dòng (hành vi đến từ data).
- [ ] `BalanceKpiTest` xanh, kể cả: không Subclass nào thắng `> 60%` trước bot `LATE` của 3 Class kia ở Round 10.
- [ ] 6 property `jqwik` xanh trên toàn catalog; 4 golden cũ giống từng byte; 2 golden mới đã commit.
- [ ] Điểm đồng bộ: `./scripts/verify.sh < /dev/null` exit 0; Playwright F-04 (tia nối với công thức mới), F-07, F-08 xanh.

## [ ] T3: Luồng Run Phase 5: chọn Subclass, Victory choice, Survival, Share Replay Link
- **Subagent:** `architect` (STATECHART 1 và 5 bỏ nhánh "before Phase 5"; API contract: `subclassOffer`, reply replay công khai không có `runId`; FEATURE_MAP F-09, F-10, thêm F-11 "Mở link replay"; GDD 1.1, 1.2, 7.1), rồi `engine-dev` (game-server), rồi `ui-dev`
- **Bị chặn bởi:** T2, T5; Q1, Q8
- **Song song:** không
- **Làm gì:**
  - `engine-dev`: `RoundProgression` vào `SUBCLASS_SELECT` đúng 1 lần ở Round `subclassPickRound` (Q1) khi Run chưa có Subclass, với `subclassOffer` = 3 Subclass của Class; vào `VICTORY_CHOICE` khi đạt 10 Cúp lúc `IN_PROGRESS`; Survival chạy Round kế tới 18, kết thúc ở Round 18 hoặc khi hết Tim, luôn ra `VICTORY` (N2). Bỏ `UnsupportedOperationException` của `SURVIVAL`. `POST /subclass` và `POST /victory-choice` có Redisson lock + Idempotency như mutation khác. Relic đặt theo luật xếp đồ GDD 2.1 (architect chốt chỗ khi đầy). Migration `V5`. `GET /api/battles/{battleId}/replay` trả schema công khai không `runId`. Nếu Q8 chọn fixture: bean `e2e` profile + test vắng mặt ở profile mặc định.
  - `ui-dev`: modal chọn 1/3 Subclass (thẻ Relic + Tooltip đầy đủ), badge Subclass và bộ đếm `Survival 11–18` trên HUD, Victory modal có "Dừng ăn mừng" / "Survival" khi `VICTORY_CHOICE`, nhánh `RunCheck` mới; nút "Chia sẻ" (`data-testid="share-replay"`, `ui/icon-share.png`) ở Combat Log chép `<origin>/replays/<battleId>`; route `replays/:battleId` phát replay chỉ đọc (không đọc Run, không Combat Log → Shop), id lạ hiện thông báo thay vì halt. `engine-dev` vẽ `icon-share`.
- **File dự kiến:** `docs/{STATECHART,FEATURE_MAP,GDD,API_CONTRACT}.*`, `server/run/*`, `server/battle/{BattleController,BattleService,ReplayRepository}.java`, `server/api/*`, `server/web/ErrorCode.java`, `server/fixture/*` (nếu Q8 (a)), `db/migration/V5__subclass_and_survival.sql`, `server-test/**`, `app/api/**`, `app/app.routes.ts`, `app/subclass-select/*` (mới), `app/run-end/**`, `app/shop/hud/*`, `app/arena/arena-screen/*`, `app/arena/combat-log/*`, `app/arena/shared-replay/*` (mới), `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `ui/icon-share.png`, `ui/LICENSES.md`, `frontend/e2e/*.spec.ts`.
- **Commit:**
  1. `feat(game-server): add subclass pick, victory choice, survival rounds and public replays`
  2. `feat(frontend): add subclass and victory modals, survival HUD and share replay link`

Tiêu chí pass:
- [ ] Testcontainers: `SUBCLASS_SELECT` đúng 1 lần ở Round đã chốt; offer = 3 Subclass của Class; mã ngoài offer → `422 SUBCLASS_NOT_OFFERED`, state giữ nguyên; mutation Shop / Grid trong pha này bị từ chối theo mã của hợp đồng; gửi lại cùng `Idempotency-Key` trả cùng reply.
- [ ] Relic nằm ở anchor theo luật GDD 2.1 (ca Túi Class trống, ca chỉ còn chỗ ở `STARTER_BACKPACK`, ca vào Storage Box, ca hết chỗ theo chữ architect).
- [ ] Property test trên chuỗi kết quả ngẫu nhiên: khi Run đã qua `VICTORY_CHOICE` và chọn Survival thì trạng thái cuối luôn là `VICTORY`, không bao giờ `GAME_OVER`; dừng đúng ở Round 18 hoặc khi hết Tim.
- [ ] Body `GET /api/battles/{battleId}/replay` không có `runId` (test hợp đồng); id không tồn tại → `404` problem.
- [ ] Grep `UnsupportedOperationException` trong `server/run/` ra `0` dòng.
- [ ] `./scripts/verify.sh < /dev/null` exit 0.
- [ ] Playwright F-01 → F-11 xanh, `0` console/page error; mở link replay trong context trình duyệt mới phát đủ tới `BattleEnded`.

## [ ] T4: Shop "Chợ Cóc Mèo Meme" + Người bán + Lồng mèo
- **Subagent:** `architect` (GDD 7.1 "Shop Dock" → "Sàn Chợ Cóc", 7.1.1 UI kit và Game Feel Shop, 7.2; FEATURE_MAP F-02, F-05 đổi chữ "ô Bán" thành "thúng Thu mua"), rồi `engine-dev` (`tools/`), rồi `ui-dev`
- **Bị chặn bởi:** T0b; Q7; đủ 9 file "User vẽ tay" ở Asset Manifest A
- **Song song:** T1 hoặc T2 (lane Frontend)
- **Bố cục `1280×720`** (ui-dev chỉnh từng pixel bằng ảnh chụp cho user duyệt; lưới giữ nguyên chỗ và cỡ):

```
y 0    ┌─ HUD: Tim · Cúp · Round · Vàng (+lãi/chuỗi) · Công thức · Toàn màn hình ─────────────────┐
y 56   │ Lưới Balo 7×9  576×448, 64px/ô     │ Sọt tre cất đồ (Storage Box, 12 ô thumbnail)         │
       │ (mặt phẳng thao tác, R1)           ├──────────────────────────────────────────────────────┤
       │                                    │  ┌Thúng THU MUA┐  [Bày hàng mới 2g]   Người bán 192² │
y 504  │                                    │  └─(Sell zone)─┘                       (ghế nhựa)    │
y 512  ├─ Chiếu cói: đồ thường, ô 128×128 + thẻ giá ──┬─ Lồng tre MÈO MEME (tag CAT) ─┬─ [FIGHT!] ─┤
y 712  └──────────────────────────────────────────────┴────────────────────────────────┴────────────┘
```

- **Làm gì:**
  - Kiểm 9 file "User vẽ tay" (tên, kích thước). Thiếu thì dừng và liệt kê.
  - `engine-dev`: vẽ 19 file T4 ở Asset Manifest B; thêm dòng manifest vào `test_ui_kit.py`. `ui-dev` nối CSS sau khi test xanh.
  - Hàm thuần `marketLayout(offers)` (`app/shop/market/market-layout.ts`): offer có tag `CAT` vào lồng, còn lại lên chiếu, mỗi vùng giữ thứ tự `slotIndex` từ trái sang phải; ô `128×128` hiển thị bằng `thumbnailCellPx` hiện có (`1×1`, `1×2`, `2×1`, `2×2` ở `1:1`; `1×3` ở `1:2`); bề rộng lồng co theo số mèo, lồng trống vẫn hiện 1 ô với bảng "Mèo đi vắng". Dưới mỗi món: khăn lót Rarity, thẻ giá carton (giá On Sale gạch giá gốc), bảng `-50%`, nơ "Giữ hàng" khi Reserve. Song lồng vẽ phía trước mèo với `pointer-events: none`; hitbox món vẫn nằm trên mặt phẳng thao tác.
  - Người bán: hàm thuần `shopkeeperReaction(event, context)` trả `{ mood, lineKey }` cho `BUY`, `BUY_RARE` (`EPIC+`), `ROLL`, `ROLL_FREE`, `SELL`, `RESERVE`, `NOT_ENOUGH_GOLD` (Snap-back vì `gold < price`), `BROKE` (vàng không đủ Roll và không đủ món rẻ nhất), `ROUND_START_STREAK` / `ROUND_START_INTEREST` (đọc `economy` của T0b), `IDLE` (`20s` không thao tác, timer ngoài `app/arena/` được phép). Câu thoại tiếng Việt trong `shopkeeper-lines.ts`, chọn câu tất định theo `(hash(runId), round, số thao tác) mod n`. Bong bóng thoại `aria-live="polite"`, tự ẩn sau khoảng `2.4s` bằng CSS animation. Thở idle CSS `steps()` như nhân vật Class.
  - Giữ mọi `data-testid` hiện có (`shop-dock`, `shop-slot-*`, `slot-sale`, `sell-zone`, Roll, Reserve, FIGHT) để F-02 → F-08 và `npm run e2e` không phải viết lại; thêm `market-mat`, `market-cage`, `shopkeeper` (`data-mood`), `shopkeeper-bubble`.
  - Helper Playwright `assertFlatAncestors(locator)` trong `frontend/e2e/support/` kiểm R1 cho lưới, Storage Box, thúng Thu mua, từng hitbox món và lớp món đang kéo.
  - Xóa `ui/badge-sale.png`, `ui/sell-zone*.png` (và `ui/card-<rarity>.png` nếu Tooltip không dùng) cùng dòng `LICENSES.md`.
- **File dự kiến:** `ui/market/*`, `ui/LICENSES.md`, `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `app/shop/market/{market-layout,shopkeeper,shopkeeper-lines}.ts` + component `market-floor`, `shopkeeper`, `app/shop/shop-dock/*` (thay bằng `market-floor` hoặc xóa), `app/shop/sell-zone/*`, `app/shop/shop-screen/*`, `app/shop/storage-box/*`, `app/shop/atmosphere/*`, `frontend/src/styles.css`, `frontend/e2e/support/flat-plane.ts`, `frontend/e2e/market.spec.ts` (mới), `docs/{GDD,FEATURE_MAP}.md`.
- **Commit:**
  1. `feat(tools): draw the Cho Coc market mat, cage, tags and sell basket`
  2. `feat(frontend): rebuild the shop as the Cho Coc meme-cat market with a reactive shopkeeper`

Tiêu chí pass:
- [ ] Đủ 9 file "User vẽ tay" đúng kích thước trước khi code.
- [ ] `pytest tools/tests/test_ui_kit.py` xanh: 19 file T4 đúng kích thước, chỉ Endesga 32, alpha `0`/`255`, cắt lát đúng manifest, dựng lại giống từng byte, mỗi file có 1 dòng `LICENSES.md`.
- [ ] Vitest `marketLayout`: duyệt mọi tổ hợp 5 offer với footprint {`1×1`, `1×2`, `2×1`, `2×2`, `1×3`} × {CAT, không CAT}: offer `CAT` luôn trong lồng, thứ tự theo `slotIndex`, không ô nào chồng nhau, mọi ô nằm trong dải `y 512–712` và `x 0–1280`.
- [ ] Vitest `shopkeeperReaction`: bảng 1 dòng mỗi event ra đúng `mood`; chọn câu tất định (cùng input → cùng câu).
- [ ] Playwright ở `1280×720` và `1440×900`: mọi phần tử chợ nằm trong viewport, `scrollWidth <= clientWidth`; slot có offer tag `CAT` nằm trong `market-cage`; mua → `data-mood="happy"` (`wow` nếu `EPIC+`), Roll → `shrug`, bán → `happy`, kéo món khi thiếu vàng → `angry`, vàng không đủ Roll lẫn món rẻ nhất → `sad` kèm câu "hết tiền".
- [ ] `assertFlatAncestors` xanh trên cả 5 nhóm mục tiêu; kéo 1 món từ chiếu và 1 con mèo từ lồng thả vào 4 ô góc của `STARTER_BACKPACK`: server đặt đúng ô đã nhắm (4/4 mỗi nguồn).
- [ ] `prefers-reduced-motion: reduce`: Người bán không thở, bong bóng hiện tĩnh; sau `1s` không thao tác `document.getAnimations().length === 0`.
- [ ] Playwright F-01 → F-08 xanh, `0` console/page error (không có `404` ảnh); `npm run e2e` xanh.
- [ ] Ảnh chụp Shop ở `1280×720` và `1440×900` (có lồng đầy, lồng trống, bong bóng thoại) gửi user duyệt.
- [ ] Điểm đồng bộ: `./scripts/verify.sh < /dev/null` exit 0.

## [ ] T5: Lớp 2.5D & Tactile UI, Tiến hóa Auto-Craft, Sổ Công Thức `???`
- **Subagent:** `architect` (GDD 7.1 Battle "Game Feel", 7.1.1 Game Feel: luật R1–R6, nhịp Auto-Craft mới, Sổ Công Thức `???`), rồi `engine-dev` (`tools/`), rồi `ui-dev`
- **Bị chặn bởi:** T4; Q6
- **Song song:** T1 hoặc T2 (lane Frontend)
- **Làm gì:**
  - **Parallax Shop:** listener `pointermove` (passive) trên màn Shop ghi 2 CSS custom property cho lớp `market-bg-far` / `market-bg-mid`. Offset = `round(hệ số × vị trí con trỏ chuẩn hóa × biên)`, biên `±16px` ngang / `±8px` dọc, hệ số `0.5` / `1.0`, nhảy theo pixel nguyên. Chỉ 2 lớp nền dịch; mặt phẳng thao tác đứng yên (R1).
  - **Thùng hàng hiếm:** offer `EPIC` / `LEGENDARY` / `GODLY` xuất hiện dưới nắp thùng (`ui/market/crate-lid-<rarity>.png`) khi Shop mở hoặc sau Roll. Nắp mở bằng `rotateX` quanh bản lề trên, `perspective` khoảng `400px`, khoảng `320ms` `steps(8)`, kèm vệt lóe Rarity bằng gradient bậc màu Endesga, rồi rời DOM. `pointerdown` vào ô lúc nắp đang mở thì bỏ nắp và nhấc món ngay (R2).
  - **Nghiêng 3D:** hover món hiếm thì `.skin` nghiêng `rotateX/rotateY` trong `±6°` theo con trỏ, `perspective` khoảng `600px`; rời chuột hoặc bắt đầu kéo thì về `transform: none` trong cùng frame.
  - **Nút xúc giác:** utility `tactile` cho `btn-pixel`: trạng thái nhấn bắt đầu từ `pointerdown` (không đợi `click`), đổi sang sprite `*-pressed` và hạ nhãn `2px`, nảy lại khi `pointerup` / `pointercancel`; `Enter` / `Space` cho cùng phản hồi; `navigator.vibrate(8)` khi trình duyệt hỗ trợ; nút disabled không nhấn.
  - **Tiến hóa Auto-Craft** (thay `craft-burst`): bóng đen 2 nguyên liệu (`filter: brightness(0)`) trượt về anchor, chớp trắng `2 × 60ms`, bóng món kết quả xoay `rotateY 0 → 360°` và phóng `0 → 1.15 → 1` theo `steps(12)`, rồi hiện màu. Công thức lần đầu ghép thêm băng "Công thức mới!" và mở dòng Sổ Công Thức. Tổng `≤ 1200ms` khi lần đầu, `≤ 800ms` khi đã biết; click bất kỳ đâu thì bỏ qua. Lưới hiện state server từ frame đầu (luật cũ).
  - **Sổ Công Thức `???`:** công thức chưa khám phá hiện nguyên liệu, còn món đích là bóng đen + `???`. Lưu theo Q6; dữ liệu `localStorage` parse ở biên: mã không có trong catalog bị bỏ, JSON hỏng thì coi là tập rỗng và ghi đè.
  - **Rung theo chiều sâu ở Battle:** `arena-bg` rung `×0.5`, Balo và Hero panel `×1.0`, nhân vật Class `×1.25` của độ lệch shake hiện có, làm tròn pixel nguyên; tất cả là `computed()` từ frame scheduler (R4).
  - `engine-dev`: vẽ 3 file `crate-lid-*` (Asset Manifest B) + dòng manifest.
- **File dự kiến:** `app/shop/market/*`, `app/shop/fx/{craft-burst → craft-evolution,roll-stagger}/*`, `app/shop/recipe-book/*`, `app/shop/discovered-recipes.ts` (mới), `app/motion/{parallax,tactile}.ts` (mới), `app/shop/shop-screen/*`, `app/arena/arena-screen/*`, `app/arena/fx/battle-fx.ts`, `app/arena/replay/fx-curves.ts`, `frontend/src/styles.css`, `ui/market/crate-lid-*.png`, `ui/LICENSES.md`, `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `frontend/e2e/depth.spec.ts` (mới), `docs/GDD.md`.
- **Commit:**
  1. `feat(frontend): add parallax depth, rare crate reveal, 3D tilt and tactile buttons`
  2. `feat(frontend): add the auto-craft evolution and hide undiscovered recipes in the recipe book`

Tiêu chí pass:
- [ ] `test_ui_kit.py` xanh cho 3 file `crate-lid-*`.
- [ ] Vitest: offset parallax luôn là số nguyên trong `±16` / `±8`; timeline Tiến hóa `≤ 1200ms` / `≤ 800ms`; parse `discoveredRecipes` (JSON hỏng → rỗng, mã lạ bị bỏ); hệ số rung `0.5 / 1.0 / 1.25` cho pixel nguyên.
- [ ] Playwright: đưa con trỏ tới 4 góc màn Shop thì transform của `market-bg-far` đổi, còn `getBoundingClientRect` của lưới trùng mốc ban đầu (lệch `0px`) ở cả 4 góc; `assertFlatAncestors` xanh.
- [ ] Quét thả: khi parallax đang lệch tối đa, mua 1 món `1×1` thả lần lượt vào 12 ô của `STARTER_BACKPACK`: server đặt đúng 12/12.
- [ ] Món hiếm: có nắp ngay sau Roll và nắp rời DOM trong `≤ 400ms`; `pointerdown` ở `50ms` sau Roll nhấc được món ngay (món cầm hiện trong frame kế).
- [ ] Sổ Công Thức ở profile trình duyệt mới hiện `???` cho mọi món đích; sau F-07 dòng `Pop Cat Phun Lửa` hiện tên.
- [ ] `prefers-reduced-motion: reduce`: không nắp, không nghiêng, parallax `0`; sau `1s` không thao tác `document.getAnimations().length === 0`; state và kết quả F-07 giống chế độ thường.
- [ ] Battle: trong lúc rung Crit, offset `arena-bg` = `round(0.5 × offset Balo)` (đọc computed style ở 3 frame).
- [ ] ESLint `meow/*` xanh (không timer, `effect()` hay Web Animations API trong `app/arena/`).
- [ ] Playwright F-01 → F-08 xanh, `0` console/page error; `npm run e2e` xanh 3 lần liên tiếp; ảnh chụp hoặc đoạn quay ngắn của nắp thùng, nghiêng, Tiến hóa gửi user duyệt.
- [ ] Điểm đồng bộ: `./scripts/verify.sh < /dev/null` exit 0.

## [ ] T6: Procedural Canvas VFX, Web Audio SFX nối chuỗi, đòn kết liễu slow-mo
- **Subagent:** `architect` (GDD 7.1 "Nhịp phát" + "Game Feel Battle", 7.1.1 "Lớp FX" cho phép Canvas đúng 1 chỗ, ROADMAP đã chốt bảng hệ; STATECHART 5 thêm trạng thái `Finisher`; `effect.schema.json`: `DamageAction.visual` tùy chọn `LASER` / `LIGHTNING`, engine đọc rồi bỏ qua), rồi `engine-dev` (schema, data món công nghệ, parser engine, icon SFX), rồi `ui-dev`
- **Bị chặn bởi:** T3; Q9
- **Song song:** không
- **Làm gì:**
  - **Hook scheduler:** `BattleReplayScheduler` nhận `registerPainter(fn)`, gọi mọi painter đồng bộ sau khi cập nhật đồng hồ trong callback `requestAnimationFrame` duy nhất của nó, truyền `{ tick, msIntoTick, speed, skippedTo? }`. Không file nào khác gọi `requestAnimationFrame` (N3).
  - **Canvas VFX** (`app/arena/vfx/`): 1 `<canvas>` `1280×720`, `pointer-events: none`, `imageSmoothingEnabled = false`. `particlesAt(events, tick, ms)` là hàm thuần: mỗi event sinh hạt có vị trí giải tích `p0 + v·t + g·t²/2`, seed = SplitMix của `(seed trận, chỉ số event)` (không `Math.random`), nên Skip, đổi tốc độ và tua đều đúng mà không giữ state hạt. Bảng hệ:

    | Hệ / event | Hình | Màu Endesga 32 |
    |:--|:--|:--|
    | `BURN` (`StatusChanged` / `StatusTicked`) | Than hồng bay lên, lắc ngang | cam, đỏ, vàng |
    | `POISON` | Bong bóng sủi + giọt rơi | xanh lá đậm, xanh lá nhạt |
    | `HEAL` / `REGEN` (`HeroHealed`, `StatusTicked`) | Dấu `+` bay lên | xanh lá, trắng |
    | `VAMPIRISM` (`vampirismHealed > 0`) | Giọt máu bay vòng cung từ bên bị đánh về bên tấn công | đỏ đậm, đỏ |
    | `BLOCK` tăng / `THORNS` phản | Mảnh lục giác ghép vào panel / gai bắn ra | xanh dương / xám, trắng |
    | `COLD` / `ItemFrozen` / `StaminaFrozen` | Tinh thể băng + lớp sương phủ món bị đóng băng tới `untilTick` | xanh lơ, trắng |
    | `DivineShield` vỡ (`divineShieldBroken`) | Mảnh vàng vỡ tỏa tròn | vàng, kem |
    | `HeroRevived` | Cột sáng + lông vũ rơi | trắng, vàng |
    | `visual: LASER` / `LIGHTNING` | Tia Bresenham dày `2–4px` nhấp nháy / tia sét chia đoạn giữa (seed) trong 3 tick | hồng, xanh lơ / vàng, trắng |

  - **Web Audio SFX** (`app/audio/`): `AudioContext` tạo lười ở thao tác người dùng đầu tiên; master gain → `DynamicsCompressor`. Voice tổng hợp cho đòn, Crit, Block, mỗi hệ ở bảng trên, xu, Roll, mở nắp, Tiến hóa, nút xúc giác, hết tiền. `sfxCues(events, fromTick, toTick)` là hàm thuần. Nối chuỗi: cue cùng họ cách nhau `≤ 3` tick thì bậc `+1`, cao độ `× 2^(min(bậc, 12) / 12)` (lên 1 nửa cung mỗi bậc, trần 1 quãng tám); cách `> 3` tick thì về bậc `0`. Tối đa `6` voice mỗi frame, `4x` gộp cue trùng. Skip không phát cue của tick bị bỏ. Shop gọi cue từ event handler. Nút SFX trên HUD (`data-testid="sfx-toggle"`, `aria-pressed`, icon `ui/icon-sfx-{on,off}.png`).
  - **Slow-mo kết liễu:** trận có người thắng thì 3 tick cuối phát theo Q9 ở mọi tốc độ; hitstop Crit `60ms` giữ nguyên; Skip bỏ qua; reduced-motion tắt. Chữ STATECHART 5 và GDD "Nhịp phát" đổi trong cùng diff.
  - **ESLint:** `meow/canvas-only-in-vfx` (`getContext` chỉ trong `app/arena/vfx/`), `meow/audio-only-in-audio` (`AudioContext` / `OfflineAudioContext` chỉ trong `app/audio/`), kèm test trong `eslint-rules/tests/`.
  - Test Python kiểm `app/arena/vfx/endesga32.ts` trùng `ENDESGA_32`.
- **File dự kiến:** `catalog/schema/effect.schema.json`, `catalog/items.json` (`visual` cho `NYAN_CAT`, `GALAXY_NYAN_CAT`, `OVERCLOCKER`, …), `engine/catalog/{Action,EffectParser}.java`, `app/catalog/effect-parser.ts`, `app/arena/replay/battle-replay-scheduler.ts`, `app/arena/vfx/*` (mới), `app/arena/arena-screen/*`, `app/audio/*` (mới), `app/shop/hud/*`, `app/shop/**` (gọi cue), `frontend/eslint-rules/rules/{canvas-only-in-vfx,audio-only-in-audio}.js` + tests, `frontend/eslint.config.js`, `frontend/e2e/{vfx,sfx}.spec.ts` (mới), `tools/build_ui_kit.py`, `tools/tests/{test_ui_kit,test_vfx_palette}.py`, `ui/icon-sfx-*.png`, `ui/LICENSES.md`, `docs/{GDD,STATECHART}.md`.
- **Commit:**
  1. `feat(frontend): draw procedural canvas VFX per element from the replay scheduler`
  2. `feat(frontend): add Web Audio SFX with chained pitch and a finisher slow motion`

Tiêu chí pass:
- [ ] Vitest: mỗi hệ trong bảng với 1 event mẫu sinh `≥ 1` hạt, chỉ màu Endesga 32, tọa độ nguyên; cùng input → cùng output; quá thời lượng → `0` hạt; ca xấu nhất (mọi event cùng 1 tick của trận Round 18) `≤ 256` hạt.
- [ ] Vitest `sfxCues`: 5 đòn cách nhau 1 tick cho bậc `0, 1, 2, 3, 4`; cách 4 tick thì về `0`; đoạn bị Skip cho `0` cue; không frame nào quá `6` cue.
- [ ] `test_vfx_palette.py` xanh; sửa 1 màu trong `endesga32.ts` thì đỏ.
- [ ] Test lint-rule: `getContext` ngoài `app/arena/vfx/` và `new AudioContext()` ngoài `app/audio/` bị báo lỗi; `requestAnimationFrame` vẫn chỉ được phép trong scheduler.
- [ ] Playwright (spy qua `page.addInitScript` lên `CanvasRenderingContext2D` và `AudioScheduledSourceNode.prototype.start`, không thêm hook vào code app): ở `1x`, tick có `BURN` có lệnh vẽ trên canvas; sau Skip, `getImageData` của canvas có tổng alpha `0`; `sfx-toggle` tắt thì `0` lần `start()` trong cả replay, bật thì `> 0`.
- [ ] Slow-mo: ở `4x`, thời gian thực từ đầu 3 tick cuối tới `Ended` `≥ 600ms` (`performance.now()` trong trang); Skip và reduced-motion không có slow-mo; reduced-motion vẽ `0` hạt.
- [ ] Replay `4x` của 1 trận Round 18: `PerformanceObserver` `longtask` không có task `> 50ms`.
- [ ] `./scripts/verify.sh --full < /dev/null` exit 0.
- [ ] Playwright F-00 → F-11 xanh, `0` console/page error; đoạn quay ngắn từng hệ VFX gửi user duyệt.

## Cổng hoàn tất Phase 5
- [ ] `./scripts/verify.sh --full < /dev/null` exit 0 trên `feat/phase-5`.
- [ ] `qa-slop-hunter` đi F-00 → F-11 trên `feat/phase-5`: `0` console/page error, `0` finding chưa xử lý từ `comment-sicko` và unslop, kết luận READY TO MERGE.
- [ ] User duyệt bộ ảnh chụp / đoạn quay của T4, T5, T6.
- [ ] User đánh dấu Phase 5 hoàn tất trong `docs/ROADMAP.md`.

Ngoài scope Phase 5: Kafka, Prometheus / Grafana, deploy Docker (Phase 6); WebGL; tài khoản, Hall of Fame lưu bền và điểm Rank của Survival (GDD nhắc nhưng ROADMAP Phase 5 không liệt kê; đề xuất cho Phase sau); giao diện mobile.

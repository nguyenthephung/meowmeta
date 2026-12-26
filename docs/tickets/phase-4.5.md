# Phase 4.5 Tickets: UI & Art Polish Pass

Trạng thái: **chờ user duyệt**.

Phase 4.5 chỉ đổi hình và cảm giác của bản v0.1: nền và khung vẽ tay, nút, font, thẻ Shop, nhân vật Class toàn thân, độ "đã tay" của VFX. Không đổi gameplay, luật trận, `docs/API_CONTRACT.yaml`, `catalog/schema/` hay dữ liệu `catalog/`. Không chạm dòng nào của D1–D5, A1–A3, N1–N3. Phase 4.5 chỉ bắt đầu khi user đánh dấu Phase 4 hoàn tất và chuyển Phase 4.5 sang `[ACTIVE]` trong `docs/ROADMAP.md`.

Tiêu chí pass đo bằng Fast Check ở T1–T3 và cổng đầy đủ `./scripts/verify.sh --full < /dev/null` ở T4, cùng Playwright theo `docs/FEATURE_MAP.md`. F-01 → F-08 phải vẫn xanh sau mỗi ticket.

Viết tắt đường dẫn:
- `app/` = `frontend/src/app/`
- `ui/` = `frontend/public/assets/ui/`
- `sprites/` = `frontend/public/assets/sprites/`

| # | Ticket | Subagent | Bị chặn bởi |
|:-:|:--|:--|:--|
| T1 | Nền & Khung chất liệu vẽ tay | `ui-dev` (+ `engine-dev` cho `tools/`) | Phase 4.5 `[ACTIVE]`, 13 ảnh T1 |
| T2 | Bộ nút bấm, Font tiếng Việt & Thẻ Shop | `ui-dev` (+ `engine-dev` cho `tools/`) | T1, user duyệt ảnh chụp T1, 26 ảnh T2, Q1 |
| T3 | 4 Nhân vật Class toàn thân & Game Feel | `ui-dev` (+ `engine-dev` cho `tools/`) | T2, user duyệt ảnh chụp T2, 4 ảnh T3 |
| T4 | Kiểm chứng Playwright & QA | `ui-dev` + `qa-slop-hunter` | T3, user duyệt ảnh chụp T3 |

Phụ thuộc: T1 → T2 → T3 → T4 nối tiếp. T1–T3 cùng sửa `frontend/src/styles.css` và template màn Shop / Battle, nên không chạy song song.

## Một nhánh, chạy tuần tự
- Mọi ticket làm tuần tự trên nhánh `feat/phase-4.5-polish`, không dựng worktree: T1 → (user duyệt ảnh chụp) → T2 → (user duyệt ảnh chụp) → T3 → (user duyệt ảnh chụp) → T4.
- Ảnh do user vẽ và đặt vào repo trước khi ticket bắt đầu. Agent không vẽ, không sinh và không sửa ảnh. Bước đầu của mỗi ticket là kiểm đủ file của ticket đó trong Asset Manifest (đúng tên, đúng kích thước). Thiếu hoặc sai file nào thì ticket dừng, liệt kê các file đó cho user, không code tiếp và không dùng ảnh tạm.
- Fast Check cho mỗi ticket chỉ đổi `frontend/**` (chạy trên stack đang chạy theo Setup của FEATURE_MAP, vì `npm run e2e` cần `bootRun` + `ng serve`):
  `cd frontend && npx prettier --check src eslint-rules eslint.config.js e2e playwright.config.ts && npx ng lint && npm run test:lint-rules && npx ng test --watch=false && npx ng build && npm run e2e`
- Ticket chạm `tools/` chạy thêm `(cd tools && .venv/bin/python -m pytest)`. Sửa chữ trong GDD ngoài khối Mermaid không cần thêm bước. Cổng đầy đủ `./scripts/verify.sh --full < /dev/null` chỉ chạy ở T4.
- `docs/**` chỉ sửa qua `architect`. Chữ GDD mô tả hình (7.1 "Battle Phase", 7.1.1, 7.2) được sửa trong commit của ticket làm nó đổi; Phần 1–6 của GDD không đổi.
- Tick checkbox trong file này ngay trong commit của ticket vừa xong.

## Câu hỏi chờ user
- [ ] **Q1 — Font tiêu đề và số (chặn T2).** Ứng viên OFL trên @fontsource có subset `vietnamese` (đã kiểm trên api.fontsource.org): `tiny5`, `vt323`. `pixelify-sans`, `silkscreen`, `press-start-2p`, `jersey-10` không có subset `vietnamese` nên bị loại. T2 chụp cả 2 ứng viên với câu mẫu "Tổ Lái Trầm Cảm Chế Đạo Tư Bản Ớt Chỉ Thiên" ở HUD, nút và số damage; user chọn 1. Chữ thân giữ `Be Vietnam Pro` trừ khi user chọn khác.
- [ ] **Q2 — 9-slice `round` và hạt pixel.** `border-image-repeat: round` chỉ giữ đúng `1` pixel ảnh = `1` pixel màn khi cạnh giữa của khung là bội số của mảnh lặp (`16px` với khung `48×48`, `8px` với `frame-well`, `64px` với ribbon). Ở kích thước khác, trình duyệt co giãn nhẹ mảnh lặp. Ví dụ thẻ Shop `148×116`: cạnh giữa `116×84` không chia hết cho `16`. Đề xuất: giữ `round` và để ui-dev chỉnh kích thước khối về bội số khi việc đó không đổi bố cục; chỗ nào không chỉnh được thì ghi trong báo cáo kèm ảnh chụp phóng to cho user xem.
- [ ] **Q3 — Chiều cao dải giữa màn Battle.** Dải giữa cao `52px` (y `340–392`). Viền `16px` của `frame-wood` chỉ chừa `20px` bên trong, thấp hơn nút 9-slice tối thiểu `32px` (2 × `16px`) của T2. Đề xuất: T1 đo dải thật khi áp khung; nếu không đủ chỗ thì dừng và để user chọn giữa (a) dải cao hơn và dời vùng yên của `arena-bg`, hoặc (b) dải dùng `frame-well` (viền `8px`).
- [ ] **Q4 — Nhịp thở idle.** Đề xuất `300ms` mỗi khung (chu kỳ `1.2s`), theo thời gian thực, không nhân theo `1x/2x/4x`. User chỉnh khi duyệt ảnh chụp T3.

## Asset Manifest
Mọi file dưới đây do user vẽ, thuộc quyền của user, và phải có mặt trước khi ticket ghi ở cột "Ticket" bắt đầu.

Luật chung:
- PNG RGBA.
- Chỉ dùng màu Endesga 32 (bảng `ENDESGA_32` trong `tools/pixelize.py`).
- Không khử răng cưa, không pixel bán trong suốt: alpha chỉ `0` hoặc `255`. File "đục" có alpha `255` ở mọi pixel.
- `1` pixel ảnh = `1` pixel màn, cùng mật độ với sprite `64px/ô` của món. Hiển thị bằng `image-rendering: pixelated`, không scale (trừ ô Túi ở màn Battle khi lùi về `32px`, đúng `1:2`).
- Khung 9-slice / 3-slice: các cạnh lặp lại bằng `border-image-repeat: round`, nên mảnh cạnh phải nối liền mạch với chính nó. Góc không lặp.
- Sprite và icon: nền trong suốt, viền tối `1px` như sprite hiện có.

| File | Kích thước (W×H) | Tỉ lệ | Nền | Cắt lát / sheet | Dùng ở | Ticket |
|:--|:-:|:-:|:--|:--|:--|:-:|
| `ui/shop-bg.png` | 1280×720 | 16:9 | Đục | Một bức liền, không lặp | Nền màn Shop: nội thất quán trà ấm cúng; vùng giữa dịu, ít tương phản ở chỗ lưới (trái, khoảng `600×470` ở y `60–560`), Storage Box (phải) và Dock (dưới, cao `140px`) | T1 |
| `ui/arena-bg.png` | 1280×720 | 16:9 | Đục | Một bức liền, không lặp | Nền màn Battle, Combat Log, Auto-Craft, Victory, Game Over: sàn quán rượu / quán trà tối màu; vùng yên: y `0–340` 2 Balo trái phải, y `340–392` dải giữa, y `392–720` Hero panel và nhân vật ở 2 mép | T1 |
| `ui/page-bg-tile.png` | 64×64 | 1:1 | Đục | Lặp liền mạch cả 4 cạnh | Phủ phần viewport ngoài khung `1280×720` | T1 |
| `ui/frame-wood.png` | 48×48 | 1:1 | Trong suốt ngoài viền, giữa đục | 9-slice `16px` mọi cạnh, giữa `16×16` là nền | Top bar (HUD), khung lưới, Storage Box, Shop Dock, dải giữa màn Battle | T1 |
| `ui/frame-parchment.png` | 48×48 | 1:1 | Trong suốt ngoài viền, giữa đục | 9-slice `16px` | Hero panel, Combat Log, Auto-Craft, Victory / Game Over, Tooltip | T1 |
| `ui/frame-well.png` | 24×24 | 1:1 | Trong suốt ngoài viền, giữa đục | 9-slice `8px` | Ô lõm: bộ đếm HUD, nhãn giá, ô chỉ số | T1 |
| `ui/ribbon-banner.png` | 160×40 | 4:1 | Trong suốt | 3-slice ngang: đầu trái `48`, giữa `64` (lặp), đầu phải `48`; dải chữ ở hàng `10–30` | Ribbon tên Hero trên Hero panel | T1 |
| `ui/pocket-tile.png` | 64×64 | 1:1 | Đục | Một ô | Ô mở của Túi có `classPool` `ALL`; phải đọc rõ khi thu `1:2` về `32px` ở màn Battle | T1 |
| `ui/pocket-tile-CHAOS.png` | 64×64 | 1:1 | Đục | Một ô, viền và đường chỉ nhuộm màu Class | Ô mở của Túi Class `CHAOS`; đọc rõ ở `32px` | T1 |
| `ui/pocket-tile-RICH.png` | 64×64 | 1:1 | Đục | Như trên | Ô mở của Túi Class `RICH`; đọc rõ ở `32px` | T1 |
| `ui/pocket-tile-EMO.png` | 64×64 | 1:1 | Đục | Như trên | Ô mở của Túi Class `EMO`; đọc rõ ở `32px` | T1 |
| `ui/pocket-tile-TECH.png` | 64×64 | 1:1 | Đục | Như trên | Ô mở của Túi Class `TECH`; đọc rõ ở `32px` | T1 |
| `ui/cell-locked.png` | 64×64 | 1:1 | Đục | Lặp liền mạch | Ô lưới bị khóa | T1 |
| `ui/btn-fight-idle.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px` | `FIGHT!` | T2 |
| `ui/btn-fight-hover.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px`; sáng hơn idle `1` bậc bảng màu | `FIGHT!` khi hover | T2 |
| `ui/btn-fight-pressed.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px`; mặt nút thấp hơn `2px`, highlight cạnh trên mỏng hơn | `FIGHT!` khi nhấn | T2 |
| `ui/btn-gold-idle.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px` | Roll, nút tốc độ đang chọn, Tiếp tục, Run mới | T2 |
| `ui/btn-gold-hover.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px`; sáng hơn `1` bậc | Như trên, khi hover | T2 |
| `ui/btn-gold-pressed.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px`; mặt thấp hơn `2px` | Như trên, khi nhấn | T2 |
| `ui/btn-wood-idle.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px` | Bag Mode (tắt), Reserve (tắt), `1x/2x/4x`, Đóng, Open Log | T2 |
| `ui/btn-wood-hover.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px`; sáng hơn `1` bậc | Như trên, khi hover | T2 |
| `ui/btn-wood-pressed.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px`; mặt thấp hơn `2px` | Như trên, khi nhấn | T2 |
| `ui/btn-blue-idle.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px` | Reserve (bật), Skip, Bag Mode (bật) | T2 |
| `ui/btn-blue-hover.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px`; sáng hơn `1` bậc | Như trên, khi hover | T2 |
| `ui/btn-blue-pressed.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px`; mặt thấp hơn `2px` | Như trên, khi nhấn | T2 |
| `ui/btn-disabled.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px` | Mọi nút khi `disabled` | T2 |
| `ui/card-common.png` | 48×48 | 1:1 | Trong suốt ngoài viền, giữa đục | 9-slice `16px`, viền màu `--color-rarity-common` | Thẻ Shop `COMMON`, hiển thị `148×116` | T2 |
| `ui/card-rare.png` | 48×48 | 1:1 | Như trên | 9-slice `16px`, viền `--color-rarity-rare` | Thẻ Shop `RARE` | T2 |
| `ui/card-epic.png` | 48×48 | 1:1 | Như trên | 9-slice `16px`, viền `--color-rarity-epic` | Thẻ Shop `EPIC` | T2 |
| `ui/card-legendary.png` | 48×48 | 1:1 | Như trên | 9-slice `16px`, viền `--color-rarity-legendary` | Thẻ Shop `LEGENDARY` | T2 |
| `ui/card-godly.png` | 48×48 | 1:1 | Như trên | 9-slice `16px`, viền `--color-rarity-godly` | Thẻ Shop `GODLY` | T2 |
| `ui/card-unique.png` | 48×48 | 1:1 | Như trên | 9-slice `16px`, viền `--color-rarity-unique` | Thẻ Shop `UNIQUE` | T2 |
| `ui/badge-sale.png` | 56×16 | 7:2 | Trong suốt | Một ảnh; không vẽ chữ (chữ `-50% SALE` là HTML sống) | Badge giảm giá trên thẻ Shop | T2 |
| `ui/sell-zone.png` | 48×48 | 1:1 | Trong suốt ngoài viền, giữa đục | 9-slice `16px` | Ô Bán khi rảnh | T2 |
| `ui/sell-zone-active.png` | 48×48 | 1:1 | Như trên | 9-slice `16px` | Ô Bán khi đang cầm món đè lên | T2 |
| `ui/icon-gold.png` | 16×16 | 1:1 | Trong suốt | Một icon | Vàng ở HUD và dải giữa (thay `●`) | T2 |
| `ui/icon-heart.png` | 16×16 | 1:1 | Trong suốt | Một icon | Tim ở HUD, dải giữa, màn kết thúc (thay `♥`) | T2 |
| `ui/icon-trophy.png` | 16×16 | 1:1 | Trong suốt | Một icon | Cúp ở HUD, dải giữa, màn kết thúc (thay `🏆`) | T2 |
| `ui/icon-craft.png` | 32×32 | 1:1 | Trong suốt | Một icon | Tiêu đề overlay Auto-Craft | T2 |
| `ui/icon-log-book.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Một icon; không có thì giữ file CC0 hiện tại | Nút Open Log | T2 |
| `ui/icon-crossed-swords.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Như trên | Ribbon tên Hero | T2 |
| `ui/status/BLOCK.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Một icon; không có thì giữ file CC0 hiện tại | Icon status `BLOCK` | T2 |
| `ui/status/HASTE.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Như trên | Hàng Buffs, `HASTE` | T2 |
| `ui/status/EMPOWER.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Như trên | Hàng Buffs, `EMPOWER` | T2 |
| `ui/status/REGEN.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Như trên | Hàng Buffs, `REGEN` | T2 |
| `ui/status/LUCK.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Như trên | Hàng Buffs, `LUCK` | T2 |
| `ui/status/VAMPIRISM.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Như trên | Hàng Buffs, `VAMPIRISM` | T2 |
| `ui/status/THORNS.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Như trên | Hàng Buffs, `THORNS` | T2 |
| `ui/status/POISON.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Như trên | Hàng Debuffs, `POISON` | T2 |
| `ui/status/BURN.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Như trên | Hàng Debuffs, `BURN` | T2 |
| `ui/status/BLIND.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Như trên | Hàng Debuffs, `BLIND` | T2 |
| `ui/status/COLD.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Như trên | Hàng Debuffs, `COLD` | T2 |
| `sprites/heroes/CHAOS-idle.png` | 640×240 | 8:3 (khung 2:3) | Trong suốt | Sheet 4 khung `160×240` trái → phải: khung 1 nghỉ, khung 2–3 hít vào (ngực / đầu lên `2–4px`), khung 4 thở ra; mèo quay mặt sang phải; chân chạm hàng y = `239` | Nhân vật Class `CHAOS` ở mép màn Battle (bên phải lật bằng CSS) | T3 |
| `sprites/heroes/RICH-idle.png` | 640×240 | 8:3 (khung 2:3) | Trong suốt | Như trên, cùng tỉ lệ và đường chân với 3 Class kia | Nhân vật Class `RICH` | T3 |
| `sprites/heroes/EMO-idle.png` | 640×240 | 8:3 (khung 2:3) | Trong suốt | Như trên | Nhân vật Class `EMO` | T3 |
| `sprites/heroes/TECH-idle.png` | 640×240 | 8:3 (khung 2:3) | Trong suốt | Như trên | Nhân vật Class `TECH` | T3 |

Tổng: `43` file bắt buộc (T1 `13`, T2 `26`, T3 `4`) và `13` file tùy chọn (T2: 2 icon + 11 icon status). Không cần file font: font lấy từ @fontsource ở T2.

## [ ] T1: Nền & Khung chất liệu vẽ tay
- **Subagent:** `ui-dev` (CSS, template), `engine-dev` (`tools/`), `architect` (GDD)
- **Bị chặn bởi:** Phase 4.5 `[ACTIVE]`; 13 file T1 trong Asset Manifest có mặt
- **Làm gì:**
  - Kiểm 13 file T1 (tên, kích thước). Thiếu thì dừng và liệt kê.
  - Thay `arena-bg` ô `16px` (Kenney, hiển thị `4×`) và khung gỗ / giấy da Kenney bằng ảnh vẽ tay ở `1:1`. Trong `frontend/src/styles.css`:
    - `pixel-panel` → `frame-wood.png`, 9-slice `16`, `round`.
    - `panel-parchment` → `frame-parchment.png`, 9-slice `16`, `round`.
    - `ribbon-banner` → `ribbon-banner.png` 3-slice (`0 48 fill`, viền `0 48px`, cao `40px`, `round`), chữ canh giữa dải hàng `10–30`.
    - `pixel-well` → `frame-well.png`, 9-slice `8`; bỏ nền và `box-shadow` phẳng.
    - `pocket-tile` → `pocket-tile.png` / `pocket-tile-<CLASS>.png` mới. `pocket-frame` và `pocket-frame-sm` đổi chỗ dùng sang `frame-wood.png` rồi xóa 2 utility này; nếu chỗ dùng cần viền mỏng hơn `16px` thì dừng và hỏi user trước khi thêm file.
    - `pixel-cell-locked` → nền lặp `cell-locked.png`; bỏ `repeating-linear-gradient`.
    - `html, body` → nền lặp `page-bg-tile.png`; bỏ `repeating-linear-gradient`.
  - Shop dùng `shop-bg.png`; Battle, Combat Log, Auto-Craft, Victory, Game Over dùng `arena-bg.png`. Ảnh nền vẽ `1:1` trong khung `1280×720` canh giữa; viewport lớn hơn thì phần ngoài khung là `page-bg-tile`.
  - Đo dải giữa màn Battle khi áp `frame-wood` (Q3); không đủ chỗ cho nút `32px` thì dừng và hỏi user.
  - Xóa `ui/panel-wood.png` và `ui/panel-parchment.png` sau khi không còn chỗ dùng.
  - `ui/LICENSES.md`: thêm các file vẽ tay với nguồn "vẽ riêng cho MeowMeta, thuộc quyền của user"; xóa dòng Kenney của các file đã thay (`pocket-tile*`, `panel-parchment`, `panel-wood`, `ribbon-banner`, `arena-bg`); giữ dòng 7Soul1 (`status/*.png`, `icon-log-book.png`, `icon-crossed-swords.png`) và bảng icon picks.
  - `engine-dev`: `tools/build_ui_kit.py` chỉ còn dựng các file 7Soul1 chưa bị thay (11 icon status, `icon-log-book.png`, `icon-crossed-swords.png`) và không ghi đè file vẽ tay nào. Nếu T2 nhận đủ 13 file tùy chọn thì T2 xóa script này. `tools/tests/test_ui_kit.py`: bảng manifest T1 (đường dẫn → kích thước, đục / trong suốt); mỗi file có mặt đúng kích thước, chỉ màu Endesga 32, alpha chỉ `0` hoặc `255`, file đục không có pixel alpha `0`; mọi file trong `ui/` có 1 dòng trong `LICENSES.md`.
  - `architect`: GDD 7.1.1 "UI kit CC0" và 7.2 dòng cuối đổi sang ảnh vẽ tay của user (bỏ "`arena-bg.png` `320×180` hiển thị ở `4×`"), ghi file nào còn dựng bằng `build_ui_kit.py`.
- **File dự kiến:** 13 file T1 trong `ui/`, `ui/panel-wood.png` và `ui/panel-parchment.png` (xóa), `ui/LICENSES.md`, `frontend/src/styles.css`, `app/app.{html,css}` hoặc component khung `1280×720` (nếu cần), `app/shop/shop-screen/*`, `app/arena/arena-screen/*`, `app/run-end/**`, các template đang dùng `pocket-frame*`, `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `docs/GDD.md`, `docs/tickets/phase-4.5.md`.
- **Commit:**
  - `chore(assets): add hand-made backgrounds and 9-slice frames`
  - `test(tools): check every hand-made UI asset for size, palette and alpha`
  - `feat(frontend): skin panels, wells and backgrounds with hand-made frames`

Tiêu chí pass:
- [ ] Đủ 13 file T1 trước khi code.
- [ ] `pytest tools/tests/test_ui_kit.py` xanh; xóa 1 file manifest hoặc đổi kích thước 1 file thì test fail, trả lại thì xanh.
- [ ] Grep `panel-wood`, `panel-parchment.png`, `repeating-linear-gradient`, `pocket-frame` trong `frontend/src/styles.css` và `app/` ra `0` dòng. Grep `bg-(wood|cell-open|cell-locked|bark|plum)` trong `app/**/*.html` không còn trên khối panel / khung nào; chỗ còn lại (thanh chỉ số, vòng Cooldown) liệt kê trong báo cáo.
- [ ] Bố cục F-01 → F-08 không đổi: lưới Shop vẫn `576×448` với ô `64px`, các khối giữ vị trí, `document.documentElement.scrollWidth <= clientWidth` ở `1280×720` và `1440×900`.
- [ ] Ở `1440×900`, phần ngoài khung `1280×720` hiện `page-bg-tile`.
- [ ] Playwright F-01 → F-08 xanh, `0` console/page error (không có `404` ảnh).
- [ ] Ảnh chụp Shop, Battle, Combat Log, Victory hoặc Game Over ở `1280×720` và `1440×900` đính kèm báo cáo.
- [ ] Fast Check exit 0; `(cd tools && .venv/bin/python -m pytest)` xanh.
- [ ] User duyệt ảnh chụp trước khi bắt đầu T2.

## [ ] T2: Bộ nút bấm, Font tiếng Việt & Thẻ Shop
- **Subagent:** `ui-dev`, `engine-dev` (`tools/`), `architect` (GDD)
- **Bị chặn bởi:** T1; user duyệt ảnh chụp T1; 26 file bắt buộc của T2 có mặt; Q1
- **Làm gì:**
  - Kiểm 26 file bắt buộc của T2 (và file tùy chọn nào user đã đặt). Thiếu thì dừng và liệt kê.
  - Nút 9-slice: `btn-pixel`, `btn-ember`, `btn-fight`, `btn-blue` đổi sang `border-image` từ `btn-<bộ>-idle.png`; `:hover` dùng ảnh hover, `:active` dùng ảnh pressed, `:disabled` dùng `btn-disabled.png`. Bỏ `box-shadow` và `filter: brightness` của nút. Ảnh pressed đã hạ mặt nút `2px`, nên CSS chỉ hạ nhãn `2px`, không `translate` cả nút, không blur.
  - Ánh xạ bộ ảnh: `fight` → `FIGHT!`; `gold` → Roll, nút tốc độ đang chọn, Tiếp tục, Run mới; `wood` → Bag Mode (tắt), Reserve (tắt), `1x/2x/4x`, Đóng, Open Log; `blue` → Reserve (bật), Skip, Bag Mode (bật). Trạng thái bật (`aria-pressed='true'`) đổi bộ ảnh theo bảng này; ảnh pressed chỉ dành cho `:active`.
  - Icon `icon-gold`, `icon-heart`, `icon-trophy` thay `●`, `♥`, `🏆` ở HUD, dải giữa màn Battle và màn kết thúc; giữ chữ số và nhãn đọc được cho trình đọc màn hình. `icon-craft` ở tiêu đề Auto-Craft.
  - Thẻ Shop dùng `card-<rarity>.png` theo Rarity của món; badge `badge-sale.png` với chữ `-50% SALE` là HTML; ô Bán dùng `sell-zone.png`, đổi sang `sell-zone-active.png` khi món đang cầm đè lên. Storage Box giữ `frame-wood` của T1.
  - File tùy chọn user đã đặt thay file CC0 cùng tên. `tools/build_ui_kit.py` bỏ các file đó; nếu cả 13 file tùy chọn đều có thì xóa script, `ui/LICENSES.md` bỏ hết dòng 7Soul1 và bảng icon picks, GDD bỏ nhắc tới script.
  - Font (Q1): cài package @fontsource user chọn; kiểm package có subset `vietnamese` trong `node_modules` trước khi dùng (kiểm API bằng context7). Font đó thay `Chakra Petch` cho tiêu đề, HUD, nút và số damage; bỏ `@fontsource/chakra-petch` khỏi `styles.css` và `package.json` khi không còn dùng. Chữ thân giữ `Be Vietnam Pro`. Chữ trên ảnh dùng `text-shadow` cứng (blur `0`).
  - `engine-dev`: `test_ui_kit.py` thêm bảng manifest T2 (cùng luật kiểm của T1).
  - `architect`: GDD 7.1.1 "Typography" đổi sang font đã chọn; "UI kit CC0" cập nhật theo file tùy chọn đã thay.
  - Mọi nút giữ nguyên `data-testid`.
- **File dự kiến:** 26 file T2 (và file tùy chọn) trong `ui/`, `ui/LICENSES.md`, `frontend/src/styles.css`, `frontend/package.json`, `frontend/package-lock.json`, `app/shop/{shop-dock,shop-screen,storage-box}/*`, `app/shop/**/top-bar*` hoặc file HUD hiện có, `app/arena/{arena-screen,speed-controls,craft-overlay}/*`, `app/run-end/**`, `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `docs/GDD.md`, `docs/tickets/phase-4.5.md`.
- **Commit:**
  - `chore(assets): add hand-made buttons, shop cards and HUD icons`
  - `feat(frontend): use image buttons, rarity cards and a Vietnamese-ready pixel font`

Tiêu chí pass:
- [ ] Đủ 26 file bắt buộc của T2 trước khi code.
- [ ] Playwright: sau `await document.fonts.ready`, `document.fonts.check('16px "<Family>"', 'Tổ Lái Trầm Cảm Chế Đạo Tư Bản Ớt Chỉ Thiên')` trả `true`, có ít nhất 1 `FontFace` của `<Family>` ở trạng thái `loaded`, và `getComputedStyle` của nút `FIGHT!` có `font-family` bắt đầu bằng `<Family>` (`check` một mình trả `true` cả khi font không được khai báo).
- [ ] Playwright: hover và nhấn giữ `FIGHT!`, Roll, Reserve, Skip đổi `border-image-source` sang đúng ảnh hover / pressed; nút disabled dùng `btn-disabled.png`; ảnh chụp từng trạng thái đính kèm.
- [ ] Grep `box-shadow` và `text-shadow` trong `app/` và `frontend/src/styles.css`: không có giá trị blur `> 0`.
- [ ] Grep `●`, `♥`, `🏆` trong `app/**/*.html` ra `0` dòng.
- [ ] Mọi `data-testid` của nút trước T2 vẫn có mặt (so danh sách trước và sau).
- [ ] `pytest tools/tests/test_ui_kit.py` xanh với manifest T2.
- [ ] Playwright F-01 → F-08 xanh, `0` console/page error; ảnh chụp Shop và Battle ở `1280×720` và `1440×900`.
- [ ] Fast Check exit 0; `(cd tools && .venv/bin/python -m pytest)` xanh.
- [ ] User duyệt ảnh chụp trước khi bắt đầu T3.

## [ ] T3: 4 Nhân vật Class toàn thân & Game Feel
- **Subagent:** `ui-dev`, `engine-dev` (`tools/`), `architect` (GDD)
- **Bị chặn bởi:** T2; user duyệt ảnh chụp T2; 4 file T3 có mặt
- **Làm gì:**
  - Kiểm 4 file T3. Thiếu thì dừng và liệt kê.
  - Màn Battle: icon Class `128px` ở 2 mép đổi sang sheet `sprites/heroes/<CLASS>-idle.png`, hiển thị `160×240` ở `1:1`. Nhân vật bên phải lật ngang bằng CSS. Icon `sprites/<CLASS>.png` giữ nguyên ở màn chọn Class và màn kết thúc.
  - Nhịp thở idle: hàm thuần `(ms đã trôi) → chỉ số khung 0..3` (Q4), thời gian lấy từ `BattleReplayScheduler` (N3). Không timer, không `effect()` trong `app/arena/`; khung hiện tại là `computed()`.
  - Hero panel thu về rộng `≤ 430px` để 2 nhân vật `160px` vừa 2 mép ở `1280×720`.
  - Game Feel: đường cong nổi / mờ của số damage và biên độ rung khi Crit thành hàm thuần (đầu vào là ms kể từ event, theo đồng hồ của `BattleReplayScheduler`), chỉnh theo ảnh chụp user duyệt. Hitstop giữ đúng `60ms` mỗi Crit như GDD 7.1; không đổi luật này.
  - `engine-dev`: `tools/tests/test_sprites.py` kiểm 4 sheet có mặt, đúng `640×240`, chỉ màu Endesga 32, alpha chỉ `0` hoặc `255`.
  - `architect`: GDD 7.1 "Battle Phase" nửa dưới đổi từ "icon Class `128px`" sang sheet idle `160×240` 4 khung.
- **File dự kiến:** 4 file `sprites/heroes/*-idle.png`, `app/arena/hero-sprite/*` + spec (nếu tách component), `app/arena/replay/{hero-idle,fx-curves}.ts` + spec, `app/arena/{arena-screen,hero-panel}/*`, `app/arena/fx/{damage-numbers,crit-flash}/*`, `tools/tests/test_sprites.py`, `docs/GDD.md`, `docs/tickets/phase-4.5.md`.
- **Commit:**
  - `chore(assets): add idle sheets for the 4 class heroes`
  - `feat(frontend): show breathing class heroes and tune damage number and crit feel`

Tiêu chí pass:
- [ ] Đủ 4 file T3 trước khi code.
- [ ] Vitest: chỉ số khung idle đúng ở các biên khung và quay vòng `0..3`; độ nổi số damage tăng đơn điệu, độ mờ giảm đơn điệu về `0` cuối vòng đời; biên độ rung về `0` khi hết rung.
- [ ] Vitest hitstop có sẵn vẫn xanh: đúng `60ms` mỗi Crit ở `1x/2x/4x`, Skip bỏ hitstop.
- [ ] ESLint `meow/no-arena-timers` và `meow/no-arena-effect` xanh, không có `eslint-disable`.
- [ ] Playwright: ở `1280×720` và `1440×900`, 2 nhân vật và 2 Hero panel nằm trọn trong viewport, không chồng nhau (`getBoundingClientRect`); nhân vật phải lật ngang; khung idle đổi theo thời gian.
- [ ] `pytest tools/tests/test_sprites.py` xanh; xóa 1 sheet thì fail.
- [ ] Playwright F-01 → F-08 xanh, `0` console/page error; ảnh chụp Battle giữa replay đính kèm.
- [ ] Fast Check exit 0; `(cd tools && .venv/bin/python -m pytest)` xanh.
- [ ] User duyệt ảnh chụp trước khi bắt đầu T4.

## [ ] T4: Kiểm chứng Playwright & QA
- **Subagent:** `ui-dev` (ảnh chụp, sửa finding), `qa-slop-hunter` (gate, chỉ báo cáo)
- **Bị chặn bởi:** T3; user duyệt ảnh chụp T3
- **Làm gì:**
  - Ảnh chụp Shop, Battle giữa replay, Combat Log, overlay Auto-Craft, Victory, Game Over ở `1280×720` và `1440×900`.
  - Playwright F-01 → F-08, `0` console/page error.
  - `qa-slop-hunter` chạy `/unslop` và `/no-comments` (qua `comment-sicko`) trên toàn diff Phase 4.5; owner của từng file sửa các finding được chấp nhận.
- **File dự kiến:** các file có finding, `docs/tickets/phase-4.5.md`.
- **Commit:** `refactor: remove slop and narration comments found by the Phase 4.5 gate` (nếu có finding)

Tiêu chí pass:
- [ ] 12 ảnh chụp (6 màn × 2 viewport) đính kèm báo cáo.
- [ ] Playwright F-01 → F-08 xanh, `0` console/page error; `npm run e2e` xanh.
- [ ] `./scripts/verify.sh --full < /dev/null` exit 0.
- [ ] Báo cáo `qa-slop-hunter`: `0` finding chưa xử lý từ `comment-sicko` và unslop, kết luận READY TO MERGE.

## Cổng hoàn tất Phase 4.5
- [ ] `./scripts/verify.sh --full < /dev/null` exit 0 trên `feat/phase-4.5-polish`.
- [ ] `qa-slop-hunter` chạy lại F-01 → F-08 trên `feat/phase-4.5-polish`: `0` console/page error, READY TO MERGE.
- [ ] User duyệt bộ ảnh chụp của T4.
- [ ] User đánh dấu Phase 4.5 hoàn tất trong `docs/ROADMAP.md`.

Ngoài scope Phase 4.5: mọi thay đổi gameplay, luật trận, `docs/API_CONTRACT.yaml`, `catalog/schema/` và dữ liệu `catalog/`; D1–D5, A1–A3, N1–N3; món mới, Subclass Round 8, Victory choice / Survival, SFX Web Audio, hiệu ứng hạt, Share Replay Link (Phase 5); Kafka, Grafana, deploy (Phase 6).

# Phase 4.5 Tickets: UI & Art Polish Pass

Trạng thái: **đã duyệt** (Q1–Q4 đã chốt).

Phase 4.5 chỉ đổi hình và cảm giác của bản v0.1: nền vẽ tay, khung và nút vẽ bằng code, font, thẻ Shop, nhân vật Class toàn thân, Game Feel & micro-interaction làm bằng DOM / CSS / Web Animations API (không WebGL, không Canvas). Không đổi gameplay, luật trận, `docs/API_CONTRACT.yaml`, `catalog/schema/` hay dữ liệu `catalog/`. Không chạm dòng nào của D1–D5, A1–A3, N1–N3. Phase 4.5 chỉ bắt đầu khi user đánh dấu Phase 4 hoàn tất và chuyển Phase 4.5 sang `[ACTIVE]` trong `docs/ROADMAP.md`.

Tiêu chí pass đo bằng Fast Check ở T1–T3b và cổng đầy đủ `./scripts/verify.sh --full < /dev/null` ở T4, cùng Playwright theo `docs/FEATURE_MAP.md`. F-01 → F-08 phải vẫn xanh sau mỗi ticket.

Viết tắt đường dẫn:
- `app/` = `frontend/src/app/`
- `ui/` = `frontend/public/assets/ui/`
- `sprites/` = `frontend/public/assets/sprites/`

| # | Ticket | Subagent | Bị chặn bởi |
|:-:|:--|:--|:--|
| T1 | Nền vẽ tay & Khung chất liệu | `engine-dev` (`tools/`) + `ui-dev` | Phase 4.5 `[ACTIVE]`, 2 ảnh nền của user |
| T2 | Bộ nút bấm, Font tiếng Việt & Thẻ Shop | `engine-dev` (`tools/`) + `ui-dev` | T1, user duyệt ảnh chụp T1 |
| T3 | 4 Nhân vật Class toàn thân | `ui-dev` (+ `engine-dev` cho `tools/`) | T2, user duyệt ảnh chụp T2, 4 ảnh nhân vật của user |
| T3b | Game Feel & Micro-Interactions | `ui-dev` (+ `engine-dev` cho `tools/`) | T3, user duyệt ảnh chụp T3 |
| T4 | Kiểm chứng Playwright & QA | `ui-dev` + `qa-slop-hunter` | T3b, user duyệt ảnh chụp T3b |

Phụ thuộc: T1 → T2 → T3 → T3b → T4 nối tiếp. T1–T3b cùng sửa `frontend/src/styles.css` và template màn Shop / Battle, nên không chạy song song.

## Một nhánh, chạy tuần tự
- Mọi ticket làm tuần tự trên nhánh `feat/phase-4.5-polish`, không dựng worktree: T1 → (user duyệt ảnh chụp) → T2 → (user duyệt ảnh chụp) → T3 → (user duyệt ảnh chụp) → T3b → (user duyệt ảnh chụp) → T4.
- Agent không vẽ, không sinh và không sửa 6 file "User vẽ tay" trong Asset Manifest. User đặt chúng vào repo trước khi ticket dùng chúng bắt đầu: `ui/shop-bg.png` và `ui/arena-bg.png` chặn T1; 4 file `sprites/heroes/*.png` chặn T3. Bước đầu của T1 và T3 là kiểm đủ các file đó (đúng tên, đúng kích thước). Thiếu hoặc sai file nào thì ticket dừng, liệt kê các file đó cho user, không code tiếp và không dùng ảnh tạm.
- Fast Check cho mỗi ticket chỉ đổi `frontend/**` (chạy trên stack đang chạy theo Setup của FEATURE_MAP, vì `npm run e2e` cần `bootRun` + `ng serve`):
  `cd frontend && npx prettier --check src eslint-rules eslint.config.js e2e playwright.config.ts && npx ng lint && npm run test:lint-rules && npx ng test --watch=false && npx ng build && npm run e2e`
- Ticket chạm `tools/` chạy thêm `(cd tools && .venv/bin/python -m pytest)`. Sửa chữ trong GDD ngoài khối Mermaid không cần thêm bước. Cổng đầy đủ `./scripts/verify.sh --full < /dev/null` chỉ chạy ở T4.
- `docs/**` chỉ sửa qua `architect`. Chữ GDD mô tả hình (7.1 "HUD Top Bar", "Battle Phase", "Shop Dock", 7.1.1, 7.2) được sửa trong commit của ticket làm nó đổi; Phần 1–6 của GDD không đổi.
- Tick checkbox trong file này ngay trong commit của ticket vừa xong.

## Câu hỏi chờ user
- [x] **Q1 — Font tiêu đề và số.** Chốt: `vt323` (`@fontsource/vt323`, OFL, có subset `vietnamese`) cho tiêu đề, HUD, nút và số damage. Chữ thân giữ `Be Vietnam Pro`.
- [x] **Q2 — 9-slice `round` và hạt pixel.** `border-image-repeat: round` chỉ giữ đúng `1` pixel ảnh = `1` pixel màn khi cạnh giữa của khung là bội số của mảnh lặp (`16px` với khung `48×48`, `8px` với `frame-well`, `64px` với ribbon). Ở kích thước khác, trình duyệt co giãn nhẹ mảnh lặp. Chốt: thẻ Shop đổi từ `148×116` sang `144×112` (bội số của `16`, cạnh giữa `112×80`), nên cạnh 9-slice của thẻ giữ `1:1`. Khối khác giữ `round`; ui-dev chỉnh kích thước khối về bội số khi việc đó không đổi bố cục, chỗ nào không chỉnh được thì ghi trong báo cáo kèm ảnh chụp phóng to cho user xem.
- [x] **Q3 — Chiều cao dải giữa màn Battle.** Dải giữa cao `52px` (y `340–392`). Viền `16px` của `frame-wood` chỉ chừa `20px` bên trong, thấp hơn nút 9-slice tối thiểu `32px` (2 × `16px`) của T2. Chốt: dải giữa dùng `ui/frame-well.png` (viền `8px`), chừa `36px` bên trong cho nút `32px`.
- [x] **Q4 — Nhân vật Class và nhịp thở idle.** Chốt: mỗi Class 1 ảnh tĩnh `sprites/heroes/<CLASS>.png` `160×240`, không dùng sheet nhiều khung. Nhịp thở là CSS animation chu kỳ khoảng `1200ms` theo thời gian thực, không nhân theo `1x/2x/4x`. Đây không phải timing replay nên không đi qua `BattleReplayScheduler` và không dùng timer JS hay `effect()`; N3 và `meow/no-arena-timers` vẫn đạt. Chuyển động cứng: `translate` / `scale` theo số pixel nguyên (ví dụ `2–4px`), timing `steps()` để pixel giữ sắc.

## Asset Manifest
Cột "Nguồn":
- **User vẽ tay**: 6 file do user vẽ, thuộc quyền của user, phải có mặt trước khi ticket ở cột "Ticket" bắt đầu. `ui/LICENSES.md` ghi "vẽ riêng cho MeowMeta, thuộc quyền của user".
- **`tools/build_ui_kit.py` vẽ bằng code**: 41 file. Trong ticket ở cột "Ticket", `engine-dev` viết code vẽ trong `tools/build_ui_kit.py` và mở rộng `tools/tests/test_ui_kit.py`, rồi `ui-dev` nối CSS. `ui/LICENSES.md` ghi "vẽ bằng `tools/build_ui_kit.py`, thuộc MeowMeta".
- **Giữ CC0 hiện có**: 13 file tùy chọn giữ nguyên. `tools/build_ui_kit.py` vẫn dựng chúng từ pack 7Soul1 như hiện nay; `ui/LICENSES.md` giữ dòng 7Soul1 và bảng icon picks.

Luật chung cho file "User vẽ tay" và "`tools/build_ui_kit.py` vẽ bằng code" (file "Giữ CC0 hiện có" giữ nguyên như hiện nay):
- PNG RGBA.
- Chỉ dùng màu Endesga 32 (bảng `ENDESGA_32` trong `tools/pixelize.py`).
- Không khử răng cưa, không pixel bán trong suốt: alpha chỉ `0` hoặc `255`. File "đục" có alpha `255` ở mọi pixel.
- `1` pixel ảnh = `1` pixel màn, cùng mật độ với sprite `64px/ô` của món. Hiển thị bằng `image-rendering: pixelated`, không scale (trừ ô Túi ở màn Battle khi lùi về `32px`, đúng `1:2`).
- Khung 9-slice / 3-slice: các cạnh lặp lại bằng `border-image-repeat: round`, nên mảnh cạnh phải nối liền mạch với chính nó. Góc không lặp.
- Sprite và icon: nền trong suốt, viền tối `1px` như sprite hiện có.
- File "`tools/build_ui_kit.py` vẽ bằng code": vẽ từng pixel, có chi tiết chất liệu thật (vân gỗ, tán / đinh đồng, đường chỉ da, hàng sáng và hàng tối của bevel), không tô phẳng một màu. Script không cần pack Kenney. Chạy lại script cho ra đúng từng byte như lần trước.

| File | Kích thước (W×H) | Tỉ lệ | Nền | Cắt lát / sheet | Dùng ở | Nguồn | Ticket |
|:--|:-:|:-:|:--|:--|:--|:--|:-:|
| `ui/shop-bg.png` | 1280×720 | 16:9 | Đục | Một bức liền, không lặp | Nền màn Shop: nội thất quán trà ấm cúng; vùng giữa dịu, ít tương phản ở chỗ lưới (trái, khoảng `600×470` ở y `60–560`), Storage Box (phải) và Dock (dưới, cao `140px`) | User vẽ tay | T1 |
| `ui/arena-bg.png` | 1280×720 | 16:9 | Đục | Một bức liền, không lặp | Nền màn Battle, Combat Log, Auto-Craft, Victory, Game Over: sàn quán rượu / quán trà tối màu; vùng yên: y `0–340` 2 Balo trái phải, y `340–392` dải giữa, y `392–720` Hero panel và nhân vật ở 2 mép | User vẽ tay | T1 |
| `ui/page-bg-tile.png` | 64×64 | 1:1 | Đục | Lặp liền mạch cả 4 cạnh | Phủ phần viewport ngoài khung `1280×720` | `tools/build_ui_kit.py` vẽ bằng code | T1 |
| `ui/frame-wood.png` | 48×48 | 1:1 | Trong suốt ngoài viền, giữa đục | 9-slice `16px` mọi cạnh, giữa `16×16` là nền | Top bar (HUD), khung lưới, Storage Box, Shop Dock | `tools/build_ui_kit.py` vẽ bằng code | T1 |
| `ui/frame-parchment.png` | 48×48 | 1:1 | Trong suốt ngoài viền, giữa đục | 9-slice `16px` | Hero panel, Combat Log, Auto-Craft, Victory / Game Over, Tooltip, bảng Công thức | `tools/build_ui_kit.py` vẽ bằng code | T1 |
| `ui/frame-well.png` | 24×24 | 1:1 | Trong suốt ngoài viền, giữa đục | 9-slice `8px` | Ô lõm: bộ đếm HUD, nhãn giá, ô chỉ số; dải giữa màn Battle (Q3) | `tools/build_ui_kit.py` vẽ bằng code | T1 |
| `ui/ribbon-banner.png` | 160×40 | 4:1 | Trong suốt | 3-slice ngang: đầu trái `48`, giữa `64` (lặp), đầu phải `48`; dải chữ ở hàng `10–30` | Ribbon tên Hero trên Hero panel | `tools/build_ui_kit.py` vẽ bằng code | T1 |
| `ui/pocket-tile.png` | 64×64 | 1:1 | Đục | Một ô | Ô mở của Túi có `classPool` `ALL`; phải đọc rõ khi thu `1:2` về `32px` ở màn Battle | `tools/build_ui_kit.py` vẽ bằng code | T1 |
| `ui/pocket-tile-CHAOS.png` | 64×64 | 1:1 | Đục | Một ô, viền và đường chỉ nhuộm màu Class | Ô mở của Túi Class `CHAOS`; đọc rõ ở `32px` | `tools/build_ui_kit.py` vẽ bằng code | T1 |
| `ui/pocket-tile-RICH.png` | 64×64 | 1:1 | Đục | Như trên | Ô mở của Túi Class `RICH`; đọc rõ ở `32px` | `tools/build_ui_kit.py` vẽ bằng code | T1 |
| `ui/pocket-tile-EMO.png` | 64×64 | 1:1 | Đục | Như trên | Ô mở của Túi Class `EMO`; đọc rõ ở `32px` | `tools/build_ui_kit.py` vẽ bằng code | T1 |
| `ui/pocket-tile-TECH.png` | 64×64 | 1:1 | Đục | Như trên | Ô mở của Túi Class `TECH`; đọc rõ ở `32px` | `tools/build_ui_kit.py` vẽ bằng code | T1 |
| `ui/cell-locked.png` | 64×64 | 1:1 | Đục | Lặp liền mạch | Ô lưới bị khóa | `tools/build_ui_kit.py` vẽ bằng code | T1 |
| `ui/btn-fight-idle.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px` | `FIGHT!` | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/btn-fight-hover.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px`; sáng hơn idle `1` bậc bảng màu | `FIGHT!` khi hover | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/btn-fight-pressed.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px`; mặt nút thấp hơn `2px`, highlight cạnh trên mỏng hơn | `FIGHT!` khi nhấn | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/btn-gold-idle.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px` | Roll, nút tốc độ đang chọn, Tiếp tục, Run mới | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/btn-gold-hover.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px`; sáng hơn `1` bậc | Như trên, khi hover | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/btn-gold-pressed.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px`; mặt thấp hơn `2px` | Như trên, khi nhấn | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/btn-wood-idle.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px` | Bag Mode (tắt), Reserve (tắt), `1x/2x/4x`, Đóng, Open Log, Công thức | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/btn-wood-hover.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px`; sáng hơn `1` bậc | Như trên, khi hover | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/btn-wood-pressed.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px`; mặt thấp hơn `2px` | Như trên, khi nhấn | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/btn-blue-idle.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px` | Reserve (bật), Skip, Bag Mode (bật) | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/btn-blue-hover.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px`; sáng hơn `1` bậc | Như trên, khi hover | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/btn-blue-pressed.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px`; mặt thấp hơn `2px` | Như trên, khi nhấn | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/btn-disabled.png` | 48×48 | 1:1 | Trong suốt ngoài nút | 9-slice `16px` | Mọi nút khi `disabled` | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/card-common.png` | 48×48 | 1:1 | Trong suốt ngoài viền, giữa đục | 9-slice `16px`, viền màu `--color-rarity-common` | Thẻ Shop `COMMON`, hiển thị `144×112` | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/card-rare.png` | 48×48 | 1:1 | Như trên | 9-slice `16px`, viền `--color-rarity-rare` | Thẻ Shop `RARE` | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/card-epic.png` | 48×48 | 1:1 | Như trên | 9-slice `16px`, viền `--color-rarity-epic` | Thẻ Shop `EPIC` | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/card-legendary.png` | 48×48 | 1:1 | Như trên | 9-slice `16px`, viền `--color-rarity-legendary` | Thẻ Shop `LEGENDARY` | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/card-godly.png` | 48×48 | 1:1 | Như trên | 9-slice `16px`, viền `--color-rarity-godly` | Thẻ Shop `GODLY` | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/card-unique.png` | 48×48 | 1:1 | Như trên | 9-slice `16px`, viền `--color-rarity-unique` | Thẻ Shop `UNIQUE` | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/badge-sale.png` | 56×16 | 7:2 | Trong suốt | Một ảnh; không vẽ chữ (chữ `-50% SALE` là HTML sống) | Badge giảm giá trên thẻ Shop | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/sell-zone.png` | 48×48 | 1:1 | Trong suốt ngoài viền, giữa đục | 9-slice `16px` | Ô Bán khi rảnh | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/sell-zone-active.png` | 48×48 | 1:1 | Như trên | 9-slice `16px` | Ô Bán khi đang cầm món đè lên | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/icon-gold.png` | 16×16 | 1:1 | Trong suốt | Một icon | Vàng ở HUD và dải giữa (thay `●`) | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/icon-heart.png` | 16×16 | 1:1 | Trong suốt | Một icon | Tim ở HUD, dải giữa, màn kết thúc (thay `♥`) | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/icon-trophy.png` | 16×16 | 1:1 | Trong suốt | Một icon | Cúp ở HUD, dải giữa, màn kết thúc (thay `🏆`) | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/icon-craft.png` | 32×32 | 1:1 | Trong suốt | Một icon | Tiêu đề overlay Auto-Craft | `tools/build_ui_kit.py` vẽ bằng code | T2 |
| `ui/icon-log-book.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Một icon | Nút Open Log | Giữ CC0 hiện có | — |
| `ui/icon-crossed-swords.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Một icon | Ribbon tên Hero | Giữ CC0 hiện có | — |
| `ui/status/BLOCK.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Một icon | Icon status `BLOCK` | Giữ CC0 hiện có | — |
| `ui/status/HASTE.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Một icon | Hàng Buffs, `HASTE` | Giữ CC0 hiện có | — |
| `ui/status/EMPOWER.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Một icon | Hàng Buffs, `EMPOWER` | Giữ CC0 hiện có | — |
| `ui/status/REGEN.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Một icon | Hàng Buffs, `REGEN` | Giữ CC0 hiện có | — |
| `ui/status/LUCK.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Một icon | Hàng Buffs, `LUCK` | Giữ CC0 hiện có | — |
| `ui/status/VAMPIRISM.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Một icon | Hàng Buffs, `VAMPIRISM` | Giữ CC0 hiện có | — |
| `ui/status/THORNS.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Một icon | Hàng Buffs, `THORNS` | Giữ CC0 hiện có | — |
| `ui/status/POISON.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Một icon | Hàng Debuffs, `POISON` | Giữ CC0 hiện có | — |
| `ui/status/BURN.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Một icon | Hàng Debuffs, `BURN` | Giữ CC0 hiện có | — |
| `ui/status/BLIND.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Một icon | Hàng Debuffs, `BLIND` | Giữ CC0 hiện có | — |
| `ui/status/COLD.png` *(tùy chọn)* | 32×32 | 1:1 | Trong suốt | Một icon | Hàng Debuffs, `COLD` | Giữ CC0 hiện có | — |
| `sprites/heroes/CHAOS.png` | 160×240 | 2:3 | Trong suốt | Một ảnh tĩnh; mèo quay mặt sang phải; chân chạm hàng y = `239` | Nhân vật Class `CHAOS` ở mép màn Battle (bên phải lật bằng CSS) | User vẽ tay | T3 |
| `sprites/heroes/RICH.png` | 160×240 | 2:3 | Trong suốt | Như trên, cùng tỉ lệ và đường chân với 3 Class kia | Nhân vật Class `RICH` | User vẽ tay | T3 |
| `sprites/heroes/EMO.png` | 160×240 | 2:3 | Trong suốt | Như trên | Nhân vật Class `EMO` | User vẽ tay | T3 |
| `sprites/heroes/TECH.png` | 160×240 | 2:3 | Trong suốt | Như trên | Nhân vật Class `TECH` | User vẽ tay | T3 |
| `ui/fx-projectile.png` | 16×16 | 1:1 | Trong suốt | Một ảnh: 1 viên đạn / tia pixel, viền tối `1px` | Đạn bay của món có `DAMAGE` `delivery: RANGED` ở màn Battle | `tools/build_ui_kit.py` vẽ bằng code | T3b |
| `ui/fx-impact.png` | 32×32 | 1:1 | Trong suốt | Một khung: tia lửa va chạm hình sao | Chỗ trúng đòn trên Hero panel; va chạm khi Auto-Craft | `tools/build_ui_kit.py` vẽ bằng code | T3b |
| `ui/cursor-default.png` | 32×32 | 1:1 | Trong suốt | Một ảnh; hotspot `0 0` | Con trỏ chuột mặc định toàn app | `tools/build_ui_kit.py` vẽ bằng code | Polish |
| `ui/cursor-grab.png` | 32×32 | 1:1 | Trong suốt | Một ảnh; hotspot `15 18` | Con trỏ chuột khi cầm / kéo món hoặc Túi | `tools/build_ui_kit.py` vẽ bằng code | Polish |

Tổng: `47` file bắt buộc = `6` "User vẽ tay" (T1 `2`, T3 `4`) + `41` "`tools/build_ui_kit.py` vẽ bằng code" (T1 `11`, T2 `26`, T3b `2`, Polish `2`), và `13` file tùy chọn "Giữ CC0 hiện có" (2 icon + 11 icon status). Không cần file font: font lấy từ @fontsource ở T2.

## [x] T1: Nền vẽ tay & Khung chất liệu
- **Subagent:** `engine-dev` (`tools/`), `ui-dev` (CSS, template), `architect` (GDD)
- **Bị chặn bởi:** Phase 4.5 `[ACTIVE]`; `ui/shop-bg.png` và `ui/arena-bg.png` ("User vẽ tay") có mặt
- **Làm gì:**
  - Kiểm 2 file "User vẽ tay" của T1 (tên, kích thước). Thiếu thì dừng và liệt kê.
  - `engine-dev`: `tools/build_ui_kit.py` vẽ 11 file "vẽ bằng code" của T1 (`page-bg-tile`, `frame-wood`, `frame-parchment`, `frame-well`, `ribbon-banner`, 5 `pocket-tile*`, `cell-locked`) theo luật ở Asset Manifest, bỏ phần đọc pack Kenney, vẫn dựng 13 file "Giữ CC0 hiện có" từ pack 7Soul1 và không ghi đè file "User vẽ tay". `tools/tests/test_ui_kit.py`: bảng manifest T1 (đường dẫn → kích thước, đục / trong suốt, kích thước góc / cạnh 9-slice); mỗi file có mặt đúng kích thước, chỉ màu Endesga 32, alpha chỉ `0` hoặc `255`, file đục không có pixel alpha `0`, góc / cạnh 9-slice đúng kích thước ghi trong manifest; chạy lại `build_ui_kit.py` thì mọi file vẽ bằng code giống từng byte; mọi file trong `ui/` có 1 dòng trong `LICENSES.md`. `ui-dev` nối CSS sau khi test xanh.
  - Thay `arena-bg` ô `16px` (Kenney, hiển thị `4×`) và khung gỗ / giấy da Kenney bằng `arena-bg` vẽ tay và khung vẽ bằng code, hiển thị `1:1`. Trong `frontend/src/styles.css`:
    - `pixel-panel` → `frame-wood.png`, 9-slice `16`, `round`.
    - `panel-parchment` → `frame-parchment.png`, 9-slice `16`, `round`.
    - `ribbon-banner` → `ribbon-banner.png` 3-slice (`0 48 fill`, viền `0 48px`, cao `40px`, `round`), chữ canh giữa dải hàng `10–30`.
    - `pixel-well` → `frame-well.png`, 9-slice `8`; bỏ nền và `box-shadow` phẳng.
    - `pocket-tile` → `pocket-tile.png` / `pocket-tile-<CLASS>.png` mới. `pocket-frame` và `pocket-frame-sm` đổi chỗ dùng sang `frame-wood.png` rồi xóa 2 utility này; nếu chỗ dùng cần viền mỏng hơn `16px` thì dừng và hỏi user trước khi thêm file.
    - `pixel-cell-locked` → nền lặp `cell-locked.png`; bỏ `repeating-linear-gradient`.
    - `html, body` → nền lặp `page-bg-tile.png`; bỏ `repeating-linear-gradient`.
  - Shop dùng `shop-bg.png`; Battle, Combat Log, Auto-Craft, Victory, Game Over dùng `arena-bg.png`. Ảnh nền vẽ `1:1` trong khung `1280×720` canh giữa; viewport lớn hơn thì phần ngoài khung là `page-bg-tile`.
  - Dải giữa màn Battle (cao `52px`) dùng `frame-well.png` (Q3), chừa `36px` bên trong cho nút `32px`.
  - Xóa `ui/panel-wood.png` và `ui/panel-parchment.png` sau khi không còn chỗ dùng.
  - `ui/LICENSES.md`: thêm `shop-bg.png`, `arena-bg.png` với nguồn "vẽ riêng cho MeowMeta, thuộc quyền của user" và 11 file vẽ bằng code của T1 với nguồn "vẽ bằng `tools/build_ui_kit.py`, thuộc MeowMeta"; xóa dòng Kenney của các file đã thay (`pocket-tile*`, `panel-parchment`, `panel-wood`, `ribbon-banner`, `arena-bg`) và phần Kenney trong đoạn đầu và hướng dẫn rebuild; giữ dòng 7Soul1 (`status/*.png`, `icon-log-book.png`, `icon-crossed-swords.png`) và bảng icon picks.
  - `architect`: GDD 7.1.1 "UI kit CC0" và 7.2 dòng cuối ghi nguồn mới: `shop-bg`, `arena-bg` do user vẽ tay; khung, `page-bg-tile`, ô Túi, `cell-locked` vẽ bằng `tools/build_ui_kit.py`; 13 file 7Soul1 giữ CC0. Bỏ Kenney và "`arena-bg.png` `320×180` hiển thị ở `4×`".
- **File dự kiến:** 13 file T1 trong `ui/`, `ui/panel-wood.png` và `ui/panel-parchment.png` (xóa), `ui/LICENSES.md`, `frontend/src/styles.css`, `app/app.{html,css}` hoặc component khung `1280×720` (nếu cần), `app/shop/shop-screen/*`, `app/arena/arena-screen/*`, `app/run-end/**`, các template đang dùng `pocket-frame*`, `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `docs/GDD.md`, `docs/tickets/phase-4.5.md`.
- **Commit:**
  - `chore(assets): add hand-made shop and arena backgrounds`
  - `feat(tools): draw frames, pocket tiles and page tile in build_ui_kit`
  - `test(tools): check every UI kit asset for size, palette, alpha and byte-identical rebuild`
  - `feat(frontend): skin panels, wells and backgrounds with the new frames`

Tiêu chí pass:
- [x] Đủ 2 file "User vẽ tay" của T1 trước khi code.
- [x] `pytest tools/tests/test_ui_kit.py` xanh; xóa 1 file manifest hoặc đổi kích thước 1 file thì test fail, trả lại thì xanh.
- [x] `tools/build_ui_kit.py` không đọc pack Kenney; chạy 2 lần thì 11 file vẽ bằng code của T1 giống từng byte.
- [x] Grep `Kenney` trong `ui/LICENSES.md` ra `0` dòng.
- [x] Grep `panel-wood`, `panel-parchment.png`, `repeating-linear-gradient`, `pocket-frame` trong `frontend/src/styles.css` và `app/` ra `0` dòng. Grep `bg-(wood|cell-open|cell-locked|bark|plum)` trong `app/**/*.html` không còn trên khối panel / khung nào; chỗ còn lại (thanh chỉ số, vòng Cooldown) liệt kê trong báo cáo.
- [x] Dải giữa màn Battle dùng `frame-well.png`, cao `52px`, và vùng bên trong cao `36px` (`getBoundingClientRect`).
- [x] Bố cục F-01 → F-08 không đổi: lưới Shop vẫn `576×448` với ô `64px`, các khối giữ vị trí, `document.documentElement.scrollWidth <= clientWidth` ở `1280×720` và `1440×900`.
- [x] Ở `1440×900`, phần ngoài khung `1280×720` hiện `page-bg-tile`.
- [x] Playwright F-01 → F-08 xanh, `0` console/page error (không có `404` ảnh).
- [x] Ảnh chụp Shop, Battle, Combat Log, Victory hoặc Game Over ở `1280×720` và `1440×900` đính kèm báo cáo.
- [x] Fast Check exit 0; `(cd tools && .venv/bin/python -m pytest)` xanh.
- [x] User duyệt ảnh chụp trước khi bắt đầu T2.

## [x] T2: Bộ nút bấm, Font tiếng Việt & Thẻ Shop
- **Subagent:** `engine-dev` (`tools/`), `ui-dev`, `architect` (GDD)
- **Bị chặn bởi:** T1; user duyệt ảnh chụp T1
- **Làm gì:**
  - `engine-dev`: `tools/build_ui_kit.py` vẽ 26 file "vẽ bằng code" của T2 (13 nút, 6 thẻ Rarity, `badge-sale`, `sell-zone`, `sell-zone-active`, `icon-gold`, `icon-heart`, `icon-trophy`, `icon-craft`) theo luật ở Asset Manifest. `tools/tests/test_ui_kit.py` thêm bảng manifest T2 (cùng luật kiểm của T1). `ui-dev` nối CSS sau khi test xanh.
  - Nút 9-slice: `btn-pixel`, `btn-ember`, `btn-fight`, `btn-blue` đổi sang `border-image` từ `btn-<bộ>-idle.png`; `:hover` dùng ảnh hover, `:active` dùng ảnh pressed, `:disabled` dùng `btn-disabled.png`. Bỏ `box-shadow` và `filter: brightness` của nút. Ảnh pressed đã hạ mặt nút `2px`, nên CSS chỉ hạ nhãn `2px`, không `translate` cả nút, không blur.
  - Ánh xạ bộ ảnh: `fight` → `FIGHT!`; `gold` → Roll, nút tốc độ đang chọn, Tiếp tục, Run mới; `wood` → Bag Mode (tắt), Reserve (tắt), `1x/2x/4x`, Đóng, Open Log, Công thức; `blue` → Reserve (bật), Skip, Bag Mode (bật). Trạng thái bật (`aria-pressed='true'`) đổi bộ ảnh theo bảng này; ảnh pressed chỉ dành cho `:active`.
  - Icon `icon-gold`, `icon-heart`, `icon-trophy` thay `●`, `♥`, `🏆` ở HUD, dải giữa màn Battle và màn kết thúc; giữ chữ số và nhãn đọc được cho trình đọc màn hình. `icon-craft` ở tiêu đề Auto-Craft.
  - Thẻ Shop đổi từ `148×116` sang `144×112` (Q2) và dùng `card-<rarity>.png` theo Rarity của món; badge `badge-sale.png` với chữ `-50% SALE` là HTML; ô Bán dùng `sell-zone.png`, đổi sang `sell-zone-active.png` khi món đang cầm đè lên. Storage Box giữ `frame-wood` của T1.
  - Font (Q1): cài `@fontsource/vt323`; kiểm package có subset `vietnamese` trong `node_modules` trước khi dùng (kiểm API bằng context7). `VT323` thay `Chakra Petch` cho tiêu đề, HUD, nút và số damage; bỏ `@fontsource/chakra-petch` khỏi `styles.css` và `package.json` khi không còn dùng. Chữ thân giữ `Be Vietnam Pro`. Chữ trên ảnh dùng `text-shadow` cứng (blur `0`).
  - Tooltip giấy da (`ui/frame-parchment.png`, 9-slice `16px`) khi hover món ở lưới Balo, Storage Box và thẻ Shop hiện đủ thông tin món từ catalog: tên (vi), Rarity, tag, giá, footprint `W×H`, `cooldownMs` (giây, 1 chữ số thập phân) và `staminaCostMilli` (Stamina, 1 chữ số thập phân) khi món có, số ô `★` và các tag ô `★` nhận, và 1 dòng tiếng Việt cho mỗi effect. Giữ dòng `X/Y ★ active` hiện có.
  - Dòng effect do hàm thuần `app/catalog/effect-text.ts` dựng từ `effects`: trigger + các action kèm số (ví dụ `DAMAGE` min–max kèm `MELEE` / `RANGED`, số stack của `GAIN_STATUS` / `APPLY_STATUS`, `HEAL`, `STAMINA`). Formatter vét cạn mọi loại trigger và action trong `catalog/schema/effect.schema.json` bằng `switch` exhaustive của TypeScript (nhánh `never`), không có chữ dự phòng.
  - Dòng công thức trong tooltip: món là nguyên liệu chính hoặc phụ của công thức nào trong `catalog/recipes.json` thì mỗi công thức 1 dòng "Ghép với <tên món kia> → <tên món đích>"; món đích hiện "Ghép từ <tên món chính> + <tên món phụ>". Tên (vi) lấy từ catalog. Parser catalog frontend đọc thêm recipes (`code`, `primary`, `secondary`, `result`) ở biên và kiểm mỗi mã với bảng món; mã lạ thì throw.
  - Nút "Công thức" nhỏ trên Top bar (HUD), 9-slice `ui/btn-wood-*`, `data-testid` `recipe-book-button`, mở bảng giấy da liệt kê mọi công thức trong `catalog/recipes.json` (6 ở MVP): sprite món chính + "+" + sprite món phụ + "→" + sprite món đích, kèm tên. Đóng bằng nút Đóng, `Esc` hoặc click ra ngoài. Bảng không đụng state game: mở ở Shop không đổi Run; ở Battle không mở được. Bảng vừa `1280×720` và `1440×900`.
  - Tooltip, dòng công thức và bảng Công thức chỉ đọc catalog: không đổi `catalog/`, `catalog/schema/` hay `docs/API_CONTRACT.yaml`.
  - `ui/LICENSES.md`: thêm 26 file T2 với nguồn "vẽ bằng `tools/build_ui_kit.py`, thuộc MeowMeta".
  - `architect`: GDD 7.1.1 "Typography" đổi sang `VT323` (tiêu đề, HUD, nút, số damage) + `Be Vietnam Pro` (chữ thân); "UI kit CC0" thêm nút, thẻ Shop, badge, ô Bán và icon HUD vẽ bằng `tools/build_ui_kit.py`. GDD 7.1: nút **Công thức (Recipe Book)** chuyển từ "Shop Dock" sang "HUD Top Bar" và liệt kê công thức của `catalog/recipes.json` (6 ở v0.1, 26 từ Phase 5).
  - Mọi nút giữ nguyên `data-testid`.
- **File dự kiến:** 26 file T2 trong `ui/`, `ui/LICENSES.md`, `frontend/src/styles.css`, `frontend/package.json`, `frontend/package-lock.json`, `app/shop/{shop-dock,shop-screen,storage-box,backpack-grid}/*`, `app/shop/hud/*`, `app/shop/tooltip/*`, `app/shop/recipe-book/*` + spec, `app/catalog/catalog-parser.ts` + spec (recipes), `app/catalog/effect-text.ts` + spec, `app/arena/{arena-screen,speed-controls,craft-overlay}/*`, `app/run-end/**`, `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `docs/GDD.md`, `docs/tickets/phase-4.5.md`.
- **Commit:**
  - `feat(tools): draw buttons, shop cards, sell zone and HUD icons in build_ui_kit`
  - `feat(frontend): use image buttons, rarity cards and a Vietnamese-ready pixel font`
  - `feat(frontend): show full item tooltips, recipe lines and a recipe book`

Tiêu chí pass:
- [x] `pytest tools/tests/test_ui_kit.py` xanh với manifest T2 trước khi nối CSS; chạy `tools/build_ui_kit.py` 2 lần thì 26 file T2 giống từng byte.
- [x] Playwright: sau `await document.fonts.ready`, `document.fonts.check('16px "VT323"', 'Tổ Lái Trầm Cảm Chế Đạo Tư Bản Ớt Chỉ Thiên')` trả `true`, có ít nhất 1 `FontFace` của `VT323` ở trạng thái `loaded`, và `getComputedStyle` của nút `FIGHT!` có `font-family` bắt đầu bằng `VT323` (`check` một mình trả `true` cả khi font không được khai báo).
- [x] Playwright: mỗi thẻ Shop có `getBoundingClientRect()` đúng `144×112`.
- [x] Playwright: hover và nhấn giữ `FIGHT!`, Roll, Reserve, Skip đổi `border-image-source` sang đúng ảnh hover / pressed; nút disabled dùng `btn-disabled.png`; ảnh chụp từng trạng thái đính kèm.
- [x] Grep `box-shadow` và `text-shadow` trong `app/` và `frontend/src/styles.css`: không có giá trị blur `> 0`.
- [x] Grep `●`, `♥`, `🏆` trong `app/**/*.html` ra `0` dòng.
- [x] Mọi `data-testid` của nút trước T2 vẫn có mặt (so danh sách trước và sau).
- [x] Vitest `effect-text.spec.ts` xanh: format đủ 26 món MVP và 7 Túi trong catalog không throw; snapshot `POP_CAT`, `BIRD_EYE_CHILI` và 1 Túi; `switch` trigger và action có nhánh `never`, không có chữ dự phòng.
- [x] Playwright: hover `POP_CAT` và `BIRD_EYE_CHILI` hiện tooltip `frame-parchment` có đủ tên (vi), Rarity, tag, giá, footprint, `cooldownMs` và `staminaCostMilli` khi món có, số ô `★` và tag nhận, 1 dòng mỗi effect, dòng `X/Y ★ active`; `getBoundingClientRect()` của tooltip nằm trọn trong viewport ở `1280×720` và `1440×900`.
- [x] Playwright: dòng công thức của `POP_CAT`, `BIRD_EYE_CHILI` và `POP_CAT_FLAMETHROWER` có chữ đúng bằng tên (vi) trong catalog; spec parser: mã lạ trong recipes thì throw.
- [x] Playwright: bấm `recipe-book-button` mở bảng liệt kê đúng các công thức của `catalog/recipes.json` (cùng số lượng và mã), `0` ảnh lỗi (mọi `img` có `naturalWidth > 0`); `Esc` đóng bảng, click ra ngoài đóng bảng; mở và đóng bảng ở Shop không đổi `RunState`; ở Battle không mở được.
- [x] Playwright F-01 → F-08 xanh, `0` console/page error; ảnh chụp Shop và Battle ở `1280×720` và `1440×900`.
- [x] Fast Check exit 0; `(cd tools && .venv/bin/python -m pytest)` xanh.
- [x] User duyệt ảnh chụp trước khi bắt đầu T3.

## [x] T3: 4 Nhân vật Class toàn thân
- **Subagent:** `ui-dev`, `engine-dev` (`tools/`), `architect` (GDD)
- **Bị chặn bởi:** T2; user duyệt ảnh chụp T2; 4 file "User vẽ tay" `sprites/heroes/{CHAOS,RICH,EMO,TECH}.png` có mặt
- **Làm gì:**
  - Kiểm 4 file T3 (tên, kích thước `160×240`). Thiếu thì dừng và liệt kê.
  - Màn Battle: icon Class `128px` ở 2 mép đổi sang ảnh `sprites/heroes/<CLASS>.png`, hiển thị `160×240` ở `1:1`. Nhân vật bên phải lật ngang bằng CSS. Icon `sprites/<CLASS>.png` giữ nguyên ở màn chọn Class và màn kết thúc.
  - Nhịp thở idle (Q4): CSS animation chu kỳ khoảng `1200ms` theo thời gian thực, không nhân theo `1x/2x/4x`, không đi qua `BattleReplayScheduler`; không timer JS, không `effect()`. Chuyển động `translate` / `scale` theo số pixel nguyên (ví dụ `2–4px`), timing `steps()`.
  - Hero panel thu về rộng `≤ 430px` để 2 nhân vật `160px` vừa 2 mép ở `1280×720`.
  - `engine-dev`: `tools/tests/test_sprites.py` kiểm 4 file `sprites/heroes/{CHAOS,RICH,EMO,TECH}.png` có mặt, đúng `160×240`, chỉ màu Endesga 32, alpha chỉ `0` hoặc `255`.
  - `architect`: GDD 7.1 "Battle Phase" nửa dưới đổi từ "icon Class `128px`" sang ảnh nhân vật tĩnh `160×240` thở bằng CSS animation.
- **File dự kiến:** 4 file `sprites/heroes/{CHAOS,RICH,EMO,TECH}.png`, `app/arena/hero-sprite/*` + spec (nếu tách component), `app/arena/{arena-screen,hero-panel}/*`, `tools/tests/test_sprites.py`, `docs/GDD.md`, `docs/tickets/phase-4.5.md`.
- **Commit:**
  - `chore(assets): add hand-made still images for the 4 class heroes`
  - `feat(frontend): show breathing class heroes on the battle screen`

Tiêu chí pass:
- [x] Đủ 4 file T3 trước khi code.
- [x] ESLint `meow/no-arena-timers` và `meow/no-arena-effect` xanh, không có `eslint-disable`.
- [x] Playwright: ở `1280×720` và `1440×900`, 2 nhân vật và 2 Hero panel nằm trọn trong viewport, không chồng nhau (`getBoundingClientRect`); nhân vật phải lật ngang; `getComputedStyle` của nhân vật có `animation-duration` bằng chu kỳ đã chốt và `animation-timing-function` dạng `steps(…)`, giữ nguyên ở `1x`, `2x`, `4x`.
- [x] `pytest tools/tests/test_sprites.py` xanh; xóa 1 ảnh hoặc đổi kích thước 1 ảnh thì fail.
- [x] Playwright F-01 → F-08 xanh, `0` console/page error; ảnh chụp Battle giữa replay đính kèm.
- [x] Fast Check exit 0; `(cd tools && .venv/bin/python -m pytest)` xanh.
- [x] User duyệt ảnh chụp trước khi bắt đầu T3b.

## [x] T3b: Game Feel & Micro-Interactions
- **Subagent:** `ui-dev`, `engine-dev` (`tools/`), `architect` (GDD)
- **Bị chặn bởi:** T3; user duyệt ảnh chụp T3
- **Nguồn nghiên cứu** (diễn giải):
  - Martin Jonasson & Petri Purho, "Juice it or lose it" (GDC 2012), https://www.gamedeveloper.com/design/video-is-your-game-juicy-enough- : mỗi hành động nhận nhiều phản hồi nhỏ chồng lên nhau, còn luật game giữ nguyên.
  - Jan Willem Nijman (Vlambeer), "The Art of Screenshake", https://www.gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games : chớp trắng khi trúng, hitstop, giật lùi và đẩy lùi, cú đánh to và dễ đọc hơn, độ rung theo độ mạnh cú đánh.
  - Phân tích "juice stack" của Balatro, https://blakecrosley.com/guides/design/balatro : chồng chuyển động thẻ với số chạy có vượt đà (`cubic-bezier(0.34, 1.56, 0.64, 1)`), rung theo độ lớn và chỉ rõ món nào kích hoạt; xoay ngẫu nhiên nhẹ cho cảm giác tự nhiên; về sau Balatro thêm nút Reduced Motion.
  - MDN `prefers-reduced-motion`, https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion : bỏ hoặc thay chuyển động không thiết yếu khi user yêu cầu.
- **Làm gì:**
  - `engine-dev`: `tools/build_ui_kit.py` vẽ 2 file "vẽ bằng code" của T3b (`fx-projectile`, `fx-impact`) theo luật ở Asset Manifest; `tools/tests/test_ui_kit.py` thêm bảng manifest T3b (cùng luật kiểm của T1); `ui/LICENSES.md` thêm 2 dòng với nguồn "vẽ bằng `tools/build_ui_kit.py`, thuộc MeowMeta". `ui-dev` nối sau khi test xanh.
  - **a. Kinh tế & Mua/Bán:**
    - Luật chung cho 3 lượt xu bay (Mua, Bán, thưởng cuối Round): tối đa `5` đồng xu pixel (`ui/icon-gold.png`), bay theo đường Bézier bậc 2, mỗi đồng `450ms ± 50`, so le `40ms`; không chặn; tắt khi `prefers-reduced-motion: reduce`.
    - Mua: `min(price, 5)` đồng xu bay từ icon vàng ở HUD tới thẻ vừa mua.
    - Bán: khi bán thành công, `min(refund, 5)` đồng xu (`refund` = giá hoàn) bay từ ô Bán về icon vàng ở HUD.
    - Thưởng cuối Round: khi Shop mở sau trận mà vàng nhiều hơn trước trận, `min(số vàng tăng, 5)` đồng xu bay từ giữa Dock về icon vàng ở HUD.
    - Sau mỗi lượt, số vàng nảy (scale `1 → 1.25 → 1` trong `160ms`) và chạy từ giá trị cũ tới giá trị mới trong `≤ 400ms`. `data-value` hiện giá trị thật ngay; state không chờ animation.
  - **b. Balo & Kéo/Thả:**
    - Món đang cầm: scale `1.07` (cho phép `1.06–1.08`), bóng cứng `drop-shadow(0 4px 0 <màu tối Endesga 32>)`, blur `0`.
    - Nghiêng "nam châm" theo vận tốc con trỏ, chặn trong `±8°`, số độ nguyên; con trỏ dừng thì về `0°` trong `150ms`.
    - Thả hợp lệ: squash & stretch `1.12×0.88 → 0.94×1.06 → 1×1`, tổng `180ms`.
    - Thả không hợp lệ hoặc trả về chỗ cũ: rung ngang `3px × 2` rồi về chỗ, `≤ 200ms`.
    - Xoay (`R` / chuột phải): tween `90°` trong `120ms`, vượt đà khoảng `6°` rồi đứng; ghost và state xoay đổi ngay.
    - Ô `★` sáng nhịp (timing `steps()`, chu kỳ khoảng `600ms`); tia Recipe mới vẽ dần (`stroke-dashoffset`, `200ms`).
    - Thêm từ nghiên cứu: hover thẻ Shop nhấc `4px` và nghiêng về phía con trỏ trong `±4°`.
  - **c. Shop Roll & Auto-Craft:**
    - Roll: 5 thẻ cũ rơi ra (`translateY +24px`, opacity `0`, `120ms`), 5 thẻ mới bật vào (từ `translateY 16px`, scale `0.9 → 1` có vượt đà, `180ms`), so le `40ms` từ trái sang phải; thẻ mới kéo được ngay.
    - Auto-Craft: khi Shop mở sau trận và `crafted` khác rỗng, bóng sprite của 2 nguyên liệu ở anchor trước trận chớp trắng 2 lần (`2 × 60ms`), trượt tới anchor của món kết quả (`250ms`), tia va chạm (`ui/fx-impact.png`) hiện, rồi sprite kết quả bật ra (scale `0 → 1.15 → 1`, `200ms`); tổng `≤ 800ms`. Lưới hiện state server từ frame đầu.
  - **d. Battle:**
    - Mỗi `ItemTriggered` có action `DAMAGE`: món `MELEE` (`delivery: MELEE` của `DAMAGE` trong catalog, xem `catalog/schema/effect.schema.json`; parser catalog frontend đọc thêm `delivery`, schema và dữ liệu `catalog/` không đổi) lấy đà 1 tick lùi `4px` ra xa đối thủ, lao `12px` về phía đối thủ trong 1 tick, về chỗ trong 2 tick. Món `RANGED` bắn đạn pixel (`ui/fx-projectile.png`) bay theo đường cong tới Hero panel đối thủ trong 3 tick. Món không có `DAMAGE` giữ cú nảy của T5a (Phase 4).
    - Hero trúng đòn: chớp trắng 1 tick (bóng trắng bằng CSS `filter`, không blur), đẩy lùi `6px` ra xa phía tấn công rồi về chỗ trong 2 tick, tia va chạm (`ui/fx-impact.png`) ở chỗ trúng.
    - Thanh HP trễ: thanh nhạt hơn vẽ sau thanh đỏ, giá trị là HP lớn nhất trong 6 tick gần nhất, đuổi kịp HP thật; ở Ended và Skip bằng HP thật.
    - Số damage: đường cong nổi / mờ là hàm thuần trong `app/arena/replay/fx-curves.ts`; cỡ chữ tăng theo damage từ `×1.0` tới tối đa `×1.4`; màu theo loại: mất HP đỏ, chỉ trừ Block xanh dương, hồi máu xanh lá bay lên.
    - Crit: số damage `×1.6`, màu ember kèm `!`, bật bằng đường cong vượt đà. Rung màn theo trauma = `min(1, 4 × damage / maxHp)`, độ lệch = `round(8 × trauma²)` px, giảm về `0` trong 4 tick, pixel nguyên. Hitstop giữ đúng `60ms` mỗi Crit (GDD 7.1, không đổi).
    - Thêm từ nghiên cứu: món gây status hoặc hồi máu chớp viền cùng tick với event (chỉ rõ món nào kích hoạt).
  - `architect`: GDD 7.1 "Battle Phase" và 7.1.1 thêm các dòng Game Feel của T3b; hitstop `60ms` và D1–D5, A1–A3, N1–N3 không đổi.
- **Ràng buộc kỹ thuật bắt buộc:**
  - Không chặn 100%: mọi hiệu ứng nằm trong lớp FX có `pointer-events: none`; không hiệu ứng nào chặn input, state, HTTP hay bước test; không code nào chờ animation xong; độ trễ kéo / thả không đổi.
  - FX màn Battle là hàm thuần của (tick của event, tick hiện tại, ms elapsed của scheduler), render qua `computed()`. Thời lượng tính bằng tick nên co giãn theo `1x/2x/4x`; chỉ hitstop là `60ms` thời gian thực. Skip và Ended gỡ mọi FX tạm. `leftFinal` / `rightFinal` và frame replay không đổi.
  - Trong `app/arena/`: không `setTimeout` / `setInterval` / `effect()`, chỉ `battle-replay-scheduler.ts` gọi `requestAnimationFrame`, không gọi Web Animations API; ESLint `meow/no-arena-timers` và `meow/no-arena-effect` xanh, không `eslint-disable`. Micro-interaction Shop ngoài `app/arena/` được dùng CSS transition / keyframes hoặc `element.animate()` gọi từ event handler.
  - `prefers-reduced-motion: reduce`: không xu bay, nghiêng, rung, lunge, đẩy lùi, so le hay squash; state đổi hiện ngay; highlight tĩnh (`★` sáng, viền chớp) được giữ. Đọc 1 lần từ `matchMedia` vào signal (`app/motion/reduced-motion.ts`), có khối CSS `@media (prefers-reduced-motion: reduce)` tương ứng. `frontend/playwright.config.ts` đặt `reducedMotion: 'reduce'` cho `npm run e2e` (kiểm API bằng context7); lần đi Playwright MCP kiểm cả 2 chế độ, mỗi chế độ 1 lần.
  - Kỷ luật pixel: chỉ animate `transform`, `opacity` và `filter` không blur; độ lệch pixel nguyên; màu Endesga 32; giữ `image-rendering: pixelated`; tối đa `24` node FX sống cùng lúc, mỗi node bị gỡ khi hết vòng đời; không long task `> 50ms` lúc Roll hay lúc trúng đòn.
  - Vitest cho mọi hàm đường cong / quỹ đạo thuần.
- **File dự kiến:** `ui/fx-projectile.png`, `ui/fx-impact.png`, `ui/LICENSES.md`, `app/arena/replay/fx-curves.ts` + spec, `app/arena/fx/{lunge,projectile,impact,drain-bar}/*` (khi cần), `app/arena/{arena-screen,arena-backpack,hero-panel}/*`, `app/shop/fx/{coin-flight,roll-stagger,craft-burst}/*` + spec, `app/shop/{hud,shop-dock,backpack-grid,shop-screen,sell-zone,recipe-lines}/*`, `app/shop/interaction/*` (nghiêng / squash), `app/catalog/catalog-parser.ts` + spec (`delivery`), `app/motion/reduced-motion.ts`, `frontend/src/styles.css`, `frontend/playwright.config.ts`, `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `docs/GDD.md` (dòng Game Feel ở 7.1 / 7.1.1), `docs/tickets/phase-4.5.md`.
- **Commit:**
  - `feat(tools): draw the projectile and impact fx sprites`
  - `feat(frontend): add shop and backpack micro-interactions`
  - `feat(frontend): add lunge, projectile, knockback and delayed drain bar to the battle`

Tiêu chí pass:
- [x] `pytest tools/tests/test_ui_kit.py` xanh với manifest T3b trước khi nối; chạy `tools/build_ui_kit.py` 2 lần thì 2 file T3b giống từng byte.
- [x] Xu Mua: mua 1 món giá `p`, Playwright đếm đúng `min(p, 5)` node xu, mỗi đồng sống `400–500ms`, bắt đầu cách nhau `40ms`; Vitest: Bézier bậc 2 bắt đầu ở icon vàng HUD và kết thúc ở thẻ vừa mua.
- [x] Xu Bán: bán thành công 1 món hoàn `r` vàng, Playwright đếm đúng `min(r, 5)` node xu, mỗi đồng sống `400–500ms`, bắt đầu cách nhau `40ms`; Vitest: Bézier bậc 2 bắt đầu ở ô Bán và kết thúc ở icon vàng HUD.
- [x] Xu thưởng cuối Round: Shop mở sau trận với vàng tăng `g > 0` so với trước trận, Playwright đếm đúng `min(g, 5)` node xu, mỗi đồng sống `400–500ms`, bắt đầu cách nhau `40ms`; Vitest: Bézier bậc 2 bắt đầu ở giữa Dock và kết thúc ở icon vàng HUD.
- [x] Số vàng sau Mua, Bán và thưởng cuối Round: `data-value` bằng giá trị server ngay khi có phản hồi HTTP; số hiện nảy `1 → 1.25 → 1` trong `160ms` và tới giá trị mới trong `≤ 400ms`.
- [x] Món đang cầm: computed `transform` có scale trong `[1.06, 1.08]`; `filter` là `drop-shadow(0 4px 0 …)` blur `0`, màu thuộc Endesga 32.
- [x] Vitest: góc nghiêng là số nguyên trong `[-8, 8]` với mọi vận tốc, về `0°` trong `≤ 150ms` khi vận tốc `0`.
- [x] Vitest: squash đi qua `1.12×0.88`, `0.94×1.06` và dừng đúng `1×1` ở `180ms`; rung thả sai biên độ `3px`, 2 lần, về `0` trong `≤ 200ms`.
- [x] Xoay `R` / chuột phải: ghost và state xoay đổi ngay ở frame nhấn; tween `120ms`, vượt đà `≤ 6°`, dừng ở bội số `90°`.
- [x] Ô `★` sáng có `animation-timing-function` dạng `steps(…)`, chu kỳ khoảng `600ms`; tia Recipe mới animate `stroke-dashoffset` trong `200ms`.
- [x] Hover thẻ Shop: nhấc `4px`, góc nghiêng trong `±4°`.
- [x] Roll: 5 thẻ cũ ra (`+24px`, opacity `0`, `120ms`), 5 thẻ mới vào (từ `16px`, scale `0.9 → 1`, `180ms`), độ trễ `0, 40, 80, 120, 160ms` từ trái sang phải; kéo mua thẻ mới ngay sau phản hồi Roll thì thành công.
- [x] Auto-Craft: chớp `2 × 60ms` → trượt `250ms` → tia va chạm → bật `0 → 1.15 → 1` trong `200ms`, tổng `≤ 800ms`; lưới khớp state server ngay frame đầu.
- [x] Parser catalog frontend đọc `delivery` (`MELEE` / `RANGED`) của mọi action `DAMAGE`, spec parser xanh; `git diff` không chạm `catalog/`.
- [x] Vitest: món `MELEE` lệch `-4px` (ra xa đối thủ) hết tick lấy đà, `+12px` (về phía đối thủ) hết tick lao, về `0` sau 2 tick nữa; đạn `RANGED` tới Hero panel đối thủ đúng tick thứ 3; món không có `DAMAGE` vẫn nảy như T5a.
- [x] Hero trúng: chớp trắng đúng 1 tick, `filter` không blur; đẩy lùi `6px` ra xa phía tấn công, về `0` sau 2 tick; tia va chạm hiện ở chỗ trúng.
- [x] Vitest thanh HP trễ: luôn `≥` HP thật, bằng HP lớn nhất của 6 tick gần nhất, bằng HP thật ở tick cuối, Ended và Skip.
- [x] Vitest số damage: độ nổi tăng đơn điệu, độ mờ giảm đơn điệu về `0` cuối vòng đời; cỡ tăng đơn điệu theo damage, chặn ở `×1.4`; Crit `×1.6`, màu ember, có `!`; màu đúng theo loại HP / Block / hồi máu.
- [x] Vitest rung Crit: trauma = `min(1, 4 × damage / maxHp)`, độ lệch = `round(8 × trauma²)` px nguyên, về `0` sau 4 tick.
- [x] Vitest hitstop có sẵn vẫn xanh: đúng `60ms` mỗi Crit ở `1x/2x/4x`, Skip bỏ hitstop.
- [x] Món gây status hoặc hồi máu chớp viền đúng tick của event.
- [x] Không chặn: trong lúc xu đang bay hoặc Roll đang so le, Playwright kéo mua ngay thì mua thành công; mọi node FX có computed `pointer-events: none`.
- [x] Vitest: danh sách FX rỗng ở Ended và sau Skip; thanh HP trễ bằng HP ở tick cuối; Vitest có sẵn của `leftFinal` / `rightFinal` và frame replay vẫn xanh.
- [x] Grep `setTimeout|setInterval|effect\(|\.animate\(` trong `app/arena/` ra `0` dòng; `requestAnimationFrame` chỉ có trong `battle-replay-scheduler.ts`; ESLint `meow/no-arena-timers` và `meow/no-arena-effect` xanh, không có `eslint-disable`.
- [x] Reduced motion: ở chế độ `reduce` không có node xu bay, nghiêng, rung, lunge, đẩy lùi, so le hay squash; state đổi hiện ngay; `★` sáng và viền chớp được giữ. Signal đọc `matchMedia` 1 lần, `styles.css` có khối `@media (prefers-reduced-motion: reduce)`.
- [x] `frontend/playwright.config.ts` đặt `reducedMotion: 'reduce'`; lần đi Playwright MCP chạy F-01 → F-08 ở cả 2 chế độ motion.
- [x] Kỷ luật pixel: FX chỉ animate `transform`, `opacity` và `filter` không blur; độ lệch pixel nguyên; `image-rendering: pixelated` giữ nguyên.
- [x] Đếm node FX trong lúc Roll và replay `4x`: không lúc nào quá `24`; về `0` khi hết FX.
- [x] PerformanceObserver `longtask` trong Playwright: không task nào `> 50ms` lúc Roll hoặc lúc trúng đòn.
- [x] Vitest cho mọi hàm đường cong / quỹ đạo thuần: Bézier đúng điểm đầu và cuối, chặn nghiêng, squash về `1×1`, trauma / rung về `0`, thanh trễ `≥` HP và `==` HP ở cuối.
- [x] Playwright F-01 → F-08 xanh, `0` console/page error ở cả 2 chế độ motion.
- [x] `npm run e2e` xanh 3 lần liên tiếp.
- [x] Fast Check exit 0; `(cd tools && .venv/bin/python -m pytest)` xanh.
- [x] Ảnh chụp hoặc đoạn quay ngắn của từng nhóm a–d ở `1280×720` đính kèm báo cáo.
- [x] User duyệt trước khi bắt đầu T4.

## [ ] T4: Kiểm chứng Playwright & QA
- **Subagent:** `ui-dev` (ảnh chụp, sửa finding), `qa-slop-hunter` (gate, chỉ báo cáo)
- **Bị chặn bởi:** T3b; user duyệt ảnh chụp T3b
- **Làm gì:**
  - Ảnh chụp Shop, Battle giữa replay, Combat Log, overlay Auto-Craft, Victory, Game Over ở `1280×720` và `1440×900`.
  - Playwright F-01 → F-08, `0` console/page error.
  - `qa-slop-hunter` chạy `/unslop` và `/no-comments` (qua `comment-sicko`) trên toàn diff Phase 4.5; owner của từng file sửa các finding được chấp nhận.
- **File dự kiến:** các file có finding, `docs/tickets/phase-4.5.md`.
- **Commit:** `refactor: remove slop and narration comments found by the Phase 4.5 gate` (nếu có finding)

Tiêu chí pass:
- [x] 12 ảnh chụp (6 màn × 2 viewport) đính kèm báo cáo.
- [x] Playwright F-01 → F-08 xanh, `0` console/page error; `npm run e2e` xanh.
- [x] `./scripts/verify.sh --full < /dev/null` exit 0.
- [ ] Báo cáo `qa-slop-hunter`: `0` finding chưa xử lý từ `comment-sicko` và unslop, kết luận READY TO MERGE.

## [x] Polish: Native Game Feel & Backpack Polish
Đợt chỉnh hình cuối do user yêu cầu, không đổi gameplay. GDD 7.1, 7.1.1, 7.2 ghi lại các mục dưới.

Tiêu chí pass:
- [x] Món đặt trong lưới Balo (Shop và Battle) không có khung Rarity; sprite có bóng đổ pixel cứng trên da Túi. Thẻ Shop và Tooltip giữ khung Rarity.
- [x] `ui/cell-locked.png` là gỗ tối tương phản thấp (Endesga `181425` / `3e2731`), hiển thị trong mờ để `shop-bg` lộ qua.
- [x] Đường lưới chỉ hiện rõ khi Bag Mode bật hoặc khi đang kéo Túi; đường chỉ của `pocket-tile` có tương phản thấp hơn.
- [x] HUD `DPS ước tính`, `Stamina dùng/s`, `Stamina hồi/s` hiện tối đa 1 chữ số thập phân.
- [x] Toàn app `user-select: none`, `-webkit-user-drag: none`; không có thanh cuộn ở `1280×720` và `1440×900`.
- [x] Con trỏ pixel `ui/cursor-default.png` (`32×32`, hotspot `0 0`) và `ui/cursor-grab.png` (`32×32`, hotspot `15 18`) vẽ bằng `tools/build_ui_kit.py`.
- [x] Nút toàn màn hình ở đầu phải Top bar HUD, `data-testid="fullscreen-button"`, có `aria-pressed`.
- [x] Lớp không khí Shop (`pointer-events: none`): vignette bậc, đèn nhấp nháy nhẹ, tối đa `8` hạt bụi vàng bằng DOM / CSS (không Canvas); tắt khi `prefers-reduced-motion: reduce`.
- [x] Màn tối chuyển cảnh khoảng `250ms` giữa Shop và Battle, không chặn input hay state; bỏ qua khi `prefers-reduced-motion: reduce`.

## Cổng hoàn tất Phase 4.5
- [x] `./scripts/verify.sh --full < /dev/null` exit 0 trên `feat/phase-4.5-polish`.
- [ ] `qa-slop-hunter` chạy lại F-01 → F-08 trên `feat/phase-4.5-polish`: `0` console/page error, READY TO MERGE.
- [x] User duyệt bộ ảnh chụp của T4.
- [x] User đánh dấu Phase 4.5 hoàn tất trong `docs/ROADMAP.md`.

Ngoài scope Phase 4.5: mọi thay đổi gameplay, luật trận, `docs/API_CONTRACT.yaml`, `catalog/schema/` và dữ liệu `catalog/`; D1–D5, A1–A3, N1–N3; món mới, Subclass Round 8, Victory choice / Survival, SFX Web Audio và pitch tăng dần khi event nối chuỗi, hiệu ứng hạt Canvas / WebGL, Share Replay Link (Phase 5); Kafka, Grafana, deploy (Phase 6).

# Audit UI và hiệu ứng Phase 5 (lô W)

Nguồn: user chê hiệu ứng "rẻ tiền" (lớp phủ Cooldown, đòn trúng, mất Máu), muốn cảm giác 3D, món hiếm có hiệu ứng riêng sắc nét, món nào cũng có hiệu ứng riêng, và hỏi UI có đạt khuyến nghị của cộng đồng thiết kế game UI không. W0 chụp và đo bằng Playwright trên stack đang chạy (`localhost:4200`, backend `18181` profile `e2e`), đọc code, đối chiếu tài liệu công khai. Tài liệu này chỉ là đề xuất: không sửa code, không sửa GDD. Mọi lượt chụp có `0` console/page error.

Cách chụp lại: `cd raw-assets/review/W0 && perl -e 'alarm 180; exec @ARGV' node capture.cjs <scene>`, `<scene>` là `class-select`, `shop`, `battle-golden` (golden `tech-vs-chaos`, tick `0–40`), `battle-rich` (golden `zero-day-vs-supreme-gigachad`), `battle-round1` (fixture `CHAOS` Round 1, kèm màn kết quả Round), `run-end`, `fx <CODE,...>`. Ảnh `1280×720` và `1920×1080`, `reducedMotion: 'no-preference'`. Chuỗi frame ở `burst/` (tên có tick), video `battle-*.webm`, số đo ở `measures-*.json`, ảnh ghép `sheet-*.png`. Tên file trong bảng tính từ `raw-assets/review/W0/`.

Ràng buộc đã dùng để lọc đề xuất (GDD 7.1, 7.1.1 R1–R6, "Canvas VFX"; ROADMAP Phase 5): không WebGL; chiều sâu bằng CSS 3D transform và đúng 1 Canvas 2D ở Battle; lưới Balo và vùng thả phẳng; lớp trang trí `pointer-events: none`; Endesga 32; `image-rendering: pixelated`; `VT323` 3 cỡ `16/20/28px`; trong `app/arena/` chuyển động là hàm của frame `BattleReplayScheduler`; `24` node FX DOM, `256` hạt Canvas; `prefers-reduced-motion`.

Mức: Critical = chặn chơi hoặc gây hiểu sai luật; Major = làm khó đọc trạng thái hoặc hỏng ấn tượng chính của màn; Minor = đánh bóng. Kết quả: `0` Critical, `12` Major, `15` Minor.

## Phần A: Audit UI

| ID | Màn | Bằng chứng | Hướng dẫn | Mức | Cách sửa trong ràng buộc | Đổi GDD? |
|:--|:--|:--|:--|:--|:--|:--|
| W-01 | Battle | `sheet-trigger-left-backpack.png`: Cooldown là 1 vạch vàng cắt ngang món. `arena/arena-backpack/arena-backpack.html:61-73`: lớp tối `bg-night/35` và `border-b-2 border-butter`; đo computed `border-bottom: 2px rgb(254,231,97)`. Ô `32px` vẫn `2px`. Vạch `#fee761` trên sprite sáng `#ead4aa` chỉ `1.16:1`. | Chỉ báo phải tự mang tương phản và có mã hóa hình dạng dự phòng ([HUD][hud]); lớp Cooldown là "conveyance" ([Gaming Patterns][jk2]). | Major | P-01 (Phần B). | Có (7.1 "Vòng Cooldown") |
| W-02 | Battle | `sheet-hit-right-panel.png`: tick `16` thanh Máu đã về `85/90`, bóng món tới ở `t+1`, vết đập chỉ hiện `t+2..t+4` (`arena/vfx/vfx-frame.ts:34-35`, `:443-447`). Kết quả hiện trước nguyên nhân `200ms`. | Phản hồi phải gắn với hành động ([Nielsen #1][nn]); anticipation đi trước hành động ([12 nguyên tắc][p12]). | Major | Replay đã biết trước, nên lấy đà ở `t−3..t−1` và va chạm đúng tick `t` (P-02, P-03). FX vẫn là hàm thuần của tick. | Có (7.1 "Đòn nhìn thấy được") |
| W-03 | Battle | `burst/battle-high-rarity-046-t033.png`: Balo `8×6` ô làm `data-cell-px="32"`; Balo chiếm `256×192` trong vùng `448×448` (`24.5%`), sprite món `32px`. `arena/arena-backpack/arena-backpack-view.ts:15`, `:25-37`. | Đặt cỡ tối thiểu theo màn nhỏ nhất, không thu nhỏ nội dung chính ([HUD][hud]); icon theo cỡ tối thiểu ([XAG 101][x101]). | Major | Ngắn hạn: ở `32px` vạch Cooldown và viền chớp giữ cỡ của ô `64px`, bóng món `1:1` (đã có) là điểm nhìn chính. Dài hạn: đổi bố cục để giữ `64px` (xem "Cần user duyệt" D2). | Có (7.1 "Tọa độ face-off") |
| W-04 | Battle | `battle-round1-1280x720.png`: 2 mèo `CHAOS` chạm nhau ở `x 640`, 2 cờ lê nối thành 1 khối. `arena/battle-layout.ts:31-32`: tâm `560`/`720`, rộng `160`, khe `0px`; pixel đục của sprite phủ cột `0..159`. Giả thuyết "chồng nhau": hộp không chồng, nhưng khe `0px`. | Staging: dáng phải tách rõ ([12 nguyên tắc][p12]); giữa màn là nơi mắt nhìn ([HUD][hud]). | Minor | Tâm `544`/`736` (khe `32px`); hộp trái `464–624` vẫn không đè vùng Balo `16–464`. | Có (U5 tọa độ) |
| W-05 | Battle | `battle-round1-1280x720.png`: mỗi bên `16` ô Túi, món phủ `4` ô (`25%`); ô trống màu trung bình `rgb(191,131,104)` là mảng sáng lớn nhất màn, sáng hơn mọi hạt FX. | Thông tin không liên quan tranh chỗ với thông tin cần ([Nielsen #8][nn]). | Major | Ở Battle dùng biến thể `pocket-tile` tối hơn 2 bậc Endesga (`#733e39` / `#3e2731`) vẽ bằng `build_ui_kit.py`; món và FX nổi lên. | Có (7.1.1 UI kit thêm asset) |
| W-06 | Battle | `sheet-buff-left-panel.png` tick `2`: màn chuyển cảnh còn che nửa panel khi vòng Buff tick `0` đang chạy. `styles.css:706-722` (`250ms`), `shop/shop-screen/shop-screen.html:296-301`. | [Nielsen #1][nn]. | Minor | FX của event tick `0` vẽ ở tick `3–5` (hàm thuần, không chờ animation). | Có (7.1 Buff) |
| W-07 | Battle | Số stack status `16px` trong ô `16×20` (`arena/status-row/status-row.html:14-17`); GDD ghi số dùng `20px`. | Cỡ chữ PC tối thiểu `18px` ở 1080p ([XAG 101][x101]). | Minor | `text-ui` (`20px`). | Không |
| W-08 | Shop | `shop-idle-1280x720.png`: giá `16px` (hộp chữ `13×16`), thẻ giá `65×20`, ký hiệu Rarity `16×16`, nút Giữ hàng `32×24`. `shop/market/market-floor/market-floor.html:159-181`. | [XAG 101][x101]; phần tử tương tác đủ lớn và cách nhau ([GAG][gag]). | Major | Giá `20px` (đúng luật "số dùng 20px"), ký hiệu Rarity `24×24`, nút Giữ hàng `32×32`; dock còn khoảng `17px` trống phía dưới. | Không |
| W-09 | Shop | `shop-tooltip-1280x720.png`: Tooltip ô `0` ở `x 167–447, y 446–694` che trọn ô `1` (`169–297`) và ô `2` (`313–441`). | Nhận ra thay vì nhớ lại ([Nielsen #6][nn]). | Major | Tooltip của ô sạp mở lên trên dock (đáy `≤ y 514`). | Không |
| W-10 | Shop | `measures-shop.json` `slotNames`: chữ nhìn thấy của mỗi ô chỉ là giá; tên chỉ có ở `aria-label`. Rarity = dải khăn `16px` và ký hiệu `16px`. Backpack Battles cũng chỉ hiện sprite và giá (hiểu biết chung, chưa đối chiếu ảnh). | [Nielsen #6][nn]; không truyền tin chỉ bằng màu ([GAG][gag]). | Minor | Giữ không tên; Rarity đọc được ở trạng thái nghỉ theo bảng bậc (Phần B.3). | Không |
| W-11 | Shop | `shop-idle-1280x720.png`: nhãn "Thu mua" (`i18n/strings.vi.ts:139`) và "THU MUA" trên thúng (`:141`) cách nhau `60px`; bảng phấn `112×64` rỗng khi nghỉ (`shop/sell-zone/sell-zone.html:8-19` chỉ ghi khi đang kéo món đã mua). | [Nielsen #8][nn], [#4][nn]. | Minor | Nhãn bảng thành "Giá thu"; khi nghỉ bảng ghi luật hoàn tiền đang nằm trong Tooltip. | Có (chữ UI) |
| W-12 | Shop | `shop-idle-1280x720.png`: dải mái bạt trong khung Balo (`y 60–150`) có tương phản nội tại `3.19:1`, phần dưới `1.46:1`; ô Túi so với sọc sáng `1.5–2.5:1`. Ô Túi Round 1 nằm ở `y ≥ 184` nên chưa đè sọc; Túi mở lên hàng `0–1` sẽ đè. | Scrim cục bộ, đo với vùng nền tương phản thấp nhất ([HUD][hud], [XAG 102][x102]). | Minor | 1 lớp `#181425` `50%` nằm sau mặt phẳng thao tác, phủ đúng khung lưới (R1 giữ nguyên). | Có (7.1.1 "Visual Direction") |
| W-13 | Shop | HUD: chip cao `28px` chữ `20px` (đạt); chip thu nhập và "Ván mới" `16px`. Giả thuyết "chip nhỏ" chỉ đúng với 2 phần tử `16px`. | [XAG 101][x101]. | Minor | Chip thu nhập `20px` (còn `260px` trống giữa 2 cụm). "Ván mới" giữ `16px` theo GDD. | Không |
| W-14 | Shop | `shop/tooltip/item-tooltip.ts:14-21`: `RARE` và `UNIQUE` cùng `text-rarity-unique` `#2ce8f5` (vì `#0099db` trên `#3e2731` chỉ `4.27:1`). | [Nielsen #4][nn]. | Minor | Chữ Rarity `#ead4aa` cho mọi bậc, kèm ký hiệu và gạch `2px` màu Rarity (phần tử không chữ chỉ cần `3:1`). | Không |
| W-15 | Shop | `shop-recipe-book-1280x720.png`: `26` dòng trong vùng cuộn `524px` (`scrollHeight 1140`), thấy `12` dòng, không có tiến độ, không đánh dấu nguyên liệu đang có. | [Nielsen #6][nn]; tiến độ nhìn thấy được ([Gaming Patterns][jk2]). | Minor | Tiêu đề thêm "Đã khám phá x/26"; công thức có nguyên liệu đang sở hữu xếp lên đầu. | Có (7.1 Recipe Book) |
| W-16 | Chọn Class | `class-select/class-select.html:159` gọi `choose()`; `class-select.ts:145-147` gửi `POST /api/runs` ngay. Băng rôn trông như bộ chọn ("Chọn 1 trong 4") nhưng bấm là vào ván; muốn xem `RICH` phải dùng "Đổi Mèo". | Ngăn lỗi, lối thoát ([Nielsen #5, #3][nn]). | Major | Bấm băng rôn = xem trước (`preview`), "VÀO CHỢ NGAY!" mới tạo Run; `aria-pressed` trên băng rôn. | Có (FEATURE_MAP, e2e) |
| W-17 | Chọn Class | `styles.css:256-271`: băng đang chọn nhấc `4px` và `drop-shadow(0 0 8px …)`; hover nhấc `6px`, cao hơn băng đang chọn. Đo `y 226` so với `230`. Bóng nhòe `8px` trái luật "filter không blur". | Không chỉ dựa vào màu ([GAG][gag]); phần tử hình `3:1` ([XAG 102][x102]). | Minor | Băng chọn: nhấc `12px`, viền cứng `2px` `#feae34`, mũi tên pixel phía trên; 3 băng còn lại vẽ bản tối. | Không |
| W-18 | Chọn Class | `class-select-1280x720.png`: thẻ tác giả `212×200` (`class-select.html:229`), tên `28px` bằng cỡ CTA, nút "Portfolio" `btn-ember` `172×44` là mảng sáng nhất màn (`#feae34`), bằng `34%` diện tích CTA `368×60`. GDD không nêu thẻ này. | [Nielsen #8][nn]; UI để người chơi tập trung vào chơi ([Unity][uni]). | Major | Thay bằng 1 dòng `16px` ở góc phải dưới: "Tác giả: Thế Phụng · thephung.io.vn ↗", kiểu link, không khung, không nút vàng. | Không |
| W-19 | Chọn Class | 3 chip `117×32` dùng khung `pixel-well` như nút và nằm ngay dưới CTA (`class-select.html:192`); `cursor` mặc định, thẻ `div`. | Nhất quán ([Nielsen #4][nn]); conveyance ([Gaming Patterns][jk2]). | Minor | Bỏ khung: 1 dòng chữ "80 món · 26 công thức · 12 thánh vật" dưới tagline. | Không |
| W-20 | Chọn Class | `class-select.ts:120-124` luôn vẽ `4` ô; số ô có sprite đo được: `CHAOS 3`, `RICH 3`, `EMO 3`, `TECH 4`. Ô rỗng không chú thích; "Balo khởi đầu" (góc trên) và "Hồ sơ Mèo" (góc dưới) tả cùng 1 thứ. | Nhóm phần tử liên quan ([HUD][hud]). | Minor | Chỉ vẽ ô có món; gộp 2 khung thành 1, tên món nằm cạnh sprite. | Không |
| W-21 | Chọn Class | `styles.css:235`: logo `74px`, cỡ chữ thứ 4. | GDD 7.1.1 "3 cỡ". | Minor | Vẽ logo thành ảnh, hoặc ghi ngoại lệ logo vào GDD. | Tùy cách |
| W-22 | Kết quả Round | `round-result-1280x720.png`: "Tiếp tục" `119×40`, chữ `16px` (`round-result/round-result.html:55`), hẹp hơn nút phụ "Nhật ký trận" `149×40`; `document.activeElement` là `BODY`. | [XAG 101][x101]; lối tắt ([Nielsen #7][nn]). | Major | "Tiếp tục" `20px`, cao `48px`, rộng `≥ 200px`, nhận focus khi màn hiện; "Nhật ký trận" dùng `btn-wood`. | Không |
| W-23 | Kết quả Round | Màn không ghi vì sao thắng; phải mở Nhật ký. | Người chơi không phải hỏi "vừa xảy ra gì" ([Gaming Patterns][jk2]). | Minor | 1 dòng Máu còn lại của 2 bên, lấy từ `leftFinal` / `rightFinal`. | Có (7.1 màn kết quả) |
| W-24 | Kết thúc | `run-end-1280x720.png`: ô "CÚP 10/10", "TIM 5/5" lặp lại hàng cúp và hàng tim ngay dưới; "Ván mới" `113×40` chữ `16px` là hành động duy nhất của modal `680×532`. | [Nielsen #8][nn]; [XAG 101][x101]. | Minor | Bỏ 2 ô lặp, giữ ô Round; "Ván mới" `20px`, cao `48px`. | Có (cỡ chữ nút) |
| W-25 | Toàn app | Đếm chữ `16px`: Shop `19`, chọn Class `18`, Battle `18`, kết quả Round `18` phần tử. | PC tối thiểu `18px` ở 1080p ([XAG 101][x101]); cỡ chữ mặc định dễ đọc ([GAG][gag]). | Major | Số và chữ quyết định (giá, stack, chỉ số, nút chính) lên `20px`, không đổi GDD. Chữ thân và Tooltip lên `20px` thì cần duyệt (D4). | Một phần |
| W-26 | Toàn app | `shop-idle-1920x1080.png`: khung game giữ `1280×720`, bằng `44.4%` viewport (`k = 1`, QU2); chữ `16px` không được phóng. | Thang HUD toàn cục, cỡ vật lý tối thiểu ([HUD][hud]); phóng chữ tới `200%` ([XAG 101][x101]). | Major | Không có cách sửa trong ràng buộc (xem D1). | Có |
| W-27 | Battle | `grep -ri rarity src/app/arena` trả `0` dòng: Battle không phân biệt Rarity. `sheet-fx-common-vs-godly.png`: Dép Tổ Ong (`COMMON`) và Nyan Cat Thiên Hà (`GODLY`) kết thúc bằng cùng 1 hình sao 8 tia, chỉ khác màu và tia `40`/`48px`. | Phóng đại có cân đối theo tầm quan trọng ([12 nguyên tắc][p12]); "juiciness" ([Game UI Lessons][jk1]). | Major | Bảng bậc và chữ ký món (Phần B.3). | Có (7.1 "fx theo từng món") |

### Giả thuyết của user

| Giả thuyết | Kết luận | Số đo |
|:--|:--|:--|
| 2 mèo Class chồng nhau giữa sân | Đúng một phần: khe `0px`, không chồng | W-04 |
| 2 vùng Balo phần lớn là ô trống | Đúng | `12/16` ô trống ở Round 1; W-05, W-03 |
| Cooldown là vạch mảnh | Đúng | `2px`; W-01 |
| Balo nằm trên mái bạt sọc, tách kém | Đúng với dải `y 60–150` | `3.19:1` nội tại; W-12 |
| Thẻ giá và icon khóa rất nhỏ | Đúng | `16px`, `32×24`; W-08 |
| "Thu mua" 2 lần, bảng phấn rỗng | Đúng | W-11 |
| Món trên sạp không có tên hay Rarity trước khi hover | Tên: đúng. Rarity: có nhưng `16px` | W-10 |
| Chip HUD nhỏ | Sai với chip `20px`; đúng với 2 phần tử `16px` | W-13 |
| Băng rôn đang chọn khó phân biệt | Đúng | lệch `4px`, hover lệch `6px`; W-17 |
| Thẻ tác giả tranh với tiêu đề và CTA | Đúng | W-18 |
| 3 chip trông như nút | Đúng | W-19 |
| 1 ô Balo khởi đầu rỗng | Đúng với 3 trên 4 Class | W-20 |

## Phần B: Hiệu ứng

### B.1 Hiện trạng và lý do trông rẻ

| ID | Hiệu ứng | Hiện có (`frontend/src/app/…`) | Vì sao rẻ |
|:--|:--|:--|:--|
| E-01 | Cooldown | Lớp `#181425` `35%` co dần từ trên, mép là vạch `2px` `#fee761` (`arena/arena-backpack/arena-backpack.html:61-73`, `arena-backpack-view.ts:92-107`). | 1 lớp, không bóng không sáng, không báo "sắp bắn"; mọi món giống nhau. |
| E-02 | Món kích hoạt | Nảy `4 → 2` nấc trong 2 tick (`arena-backpack.ts:15`); lunge `0, −4, +12, 0px` nội suy tuyến tính (`replay/fx-curves.ts:6-11`); viền `2px` chớp 2 tick chỉ cho món status hoặc hồi máu (`arena-backpack.html:74-89`). | Lấy đà xảy ra sau tick kích hoạt; không squash, không follow-through; sprite không đổi sáng. |
| E-03 | Đạn, bóng món, hạt | Đạn `fx-projectile` `16px`; bóng món bay thẳng 2 tick; preset vẽ hình chữ nhật 1 màu `8–10px`, cứ 4 hạt có 1 hạt trắng (`arena/vfx/fx-presets.ts:29-41`, `vfx-canvas.ts`). | Hạt phẳng 1 màu, không bóng, không vệt; đường bay thẳng. |
| E-04 | Va chạm | Hero trắng toàn thân 1 tick (`arena-screen.ts:97`, `:398`); đẩy lùi `6px` giảm tuyến tính 2 tick (`fx-curves.ts:15-16`, `:64-66`); `fx-impact` `32×32`; vết đập lõi `28px` và 8 tia, co `3/3 → 2/3 → 1/3` (`vfx-frame.ts:34-40`, `:402-447`). | 1 hình cho mọi món, 1 màu viền trắng, chỉ co lại; đến trễ 2 tick (W-02). |
| E-05 | Mất Máu | Thanh đỏ cắt ngay; đoạn trễ `#f6757a` giữ giá trị lớn nhất trong 6 tick rồi biến mất 1 lần (`fx-curves.ts:70-81`, `hero-panel/hero-panel.html:28-37`). `#f6757a` trên `#e43b44` là `1.55:1`. | Đoạn trễ gần như không thấy và không trượt; thanh không rung, mép cắt không có tia. |
| E-06 | Số damage | `20px`, `×1.0–1.4`, nổi `40px` trong 8 tick, 3 làn ở mép trên panel (`fx/damage-numbers/damage-numbers.ts:14`, `fx-curves.ts:19-22`, `:82-93`). Chỉ Crit có bật vượt đà. | Nhỏ, xa thanh Máu và xa nhân vật; đòn thường không có nhịp bật. |
| E-07 | Status | Vòng Buff phẳng `24 → 48 → 72px` 3 tick (`vfx-frame.ts:51-52`); icon bay lên `24px` từ hàng status; hạt theo hệ. | Vòng tròn 1 nét; không nối món nguồn với status; Debuff không có dấu ở panel. |
| E-08 | Rarity | Shop: khăn lót, ký hiệu `16px`, nắp thùng và nghiêng 3D cho `EPIC+` (`shop/market/market-floor/market-floor.ts:117`). Sạp Round 6 (`shop-round6-1280x720.png`, 5 ô đều `COMMON` / `RARE`) đo `0` animation khi nghỉ. Balo và Battle: không có gì. | Bậc hiếm chỉ khác lúc xuất hiện và lúc hover. |

### B.2 Nâng cấp 2.5D

Quy ước chung: `t` là tick của `ItemTriggered` (và `AttackResolved` cùng tick). Tuổi âm là tick trước `t`, đọc được vì replay có sẵn. "Bậc `n`" nghĩa là tiến độ lượng tử `floor(p·n)/n`, tương đương `steps(n)`. Mọi hình có 3 lớp màu theo 1 nguồn sáng trên trái: bóng `#181425` lệch `(+2, +2)`, thân `fx.color`, điểm sáng `#ffffff`; đây là thứ tạo khối ([12 nguyên tắc: solid drawing][p12]). Không dùng alpha hay blend trên Canvas để màu không rời Endesga 32. "Cấp đòn" theo `trauma = min(1, 4 × damage / maxHp)` đã có: nhẹ `< 0.1`, vừa, nặng `≥ 0.25` hoặc Crit.

| ID | Hiệu ứng | Lớp và mốc thời gian | Số node / hạt | `prefers-reduced-motion` | Tiêu chí pass |
|:--|:--|:--|:--|:--|:--|
| P-01 | Cooldown | (1) Lớp tối giữ `#181425` `≤ 0.35` (U5). (2) Mép nạp thành dải `5px`: `1px` `#ffffff`, `3px` `#fee761`, `1px` `#181425`; ô `32px` dùng `1 + 2 + 1`. (3) "Sẵn sàng" ở `t−2`, `t−1`: sprite nhấc `−2px` rồi `−4px`, bóng cứng dài từ `0 2px 0` lên `0 4px 0` rồi `0 6px 0 #181425` (món nổi về phía người xem). (4) `ItemFrozen`: dải đổi sang `#2ce8f5`, đứng yên. | `0` node mới (dùng lại node lớp tối), `0` hạt | Không nhấc; dải và lớp tối vẫn cập nhật theo tick | Playwright ở ô `64px`: mép nạp cao `≥ 5px`; ở 2 tick trước mỗi `ItemTriggered` của món, sprite có `translate` y `−2px` rồi `−4px`; reduced-motion thì `translate` là `none`. |
| P-02 | Món kích hoạt | `t−3..t−1` lấy đà: P-01 (3), món `MELEE` lùi `4px` ở `t−1`. `t−1 → t`: bóng món bay 1 tick kèm 3 dư ảnh (bóng đặc `fx.color` của chính sprite, cách nhau 1/4 quãng). `t`: sprite trắng 1 tick, giãn `scale(1.25, 0.8)` về phía địch (`RANGED`: giật lùi `0.85, 1.15`), 6 hạt `fx.color` và 2 hạt `#ffffff` ở miệng món. `t+1`: `0.94, 1.06`. `t+2`: `1, 1`, `transform: none`. | 1 node bóng món (đã có); `≤ 11` hạt | Không chuyển động; giữ viền chớp tĩnh 1 tick | Unit: `strikePose(age)` trả đúng 6 mốc cho `age −3..2`. Playwright: ở tick `t`, tâm `fx-ghost` cách tâm thanh Máu đích `≤ 8px`, và chữ `hero-hp` đổi đúng tick đó. |
| P-03 | Va chạm | `t`: lõi 3 lớp màu, số tia theo chữ ký món (B.3); Hero trắng nửa tick rồi nén `scale(0.92, 1.06)`; đẩy lùi `4 / 8 / 12px` theo cấp đòn, về chỗ theo bậc `3`. `t+1`: tia rời lõi `8px`, lõi còn `2/3`, vòng sóng `r 24`, dày `2px`, `#ffffff`; Hero `1.04, 0.97`. `t+2`: vòng `r 40` màu `fx.color`, mảnh vỡ rơi theo trọng lực. `t+3`: vòng `r 52` nét đứt. `t+4`: hết. Mảnh vỡ là các khối `4×4px` cắt từ sprite món tấn công (`drawImage`, tắt smoothing): `6 / 10 / 16` mảnh theo cấp, sống 5 tick. Cấp nhẹ không có vòng sóng. | `0` node mới; `≤ 16` hạt và 2 dấu mỗi đòn; vượt `256` thì bỏ theo luật hiện có | Canvas `0` hạt; chỉ còn số damage tĩnh | Unit: `marksAt` ở tuổi `0..3` có đủ `#181425`, `fx.color`, `#ffffff`, tuổi `4` rỗng. Playwright (`e2e/support/opaque-probe.ts`): trong `t..t+3` vùng thanh Máu nới `48px` có frame `≥ 3000` pixel đục (ngưỡng V5 là `1500`), mọi pixel Canvas thuộc Endesga 32. |
| P-04 | Mất Máu | `t`: thanh đỏ cắt ngay; đoạn vừa mất trắng `#ffffff` 1 tick. `t+1..t+3`: đoạn giữ màu `#fee761` (`3.36:1` trên `#e43b44`). `t+4..t+7`: đoạn co về giá trị thật theo bậc `4`. Khung thanh Máu rung dọc `±2px` trong 2 tick (cấp vừa trở lên). 4 hạt ở mép cắt. Số damage sinh tại mép cắt của thanh, bật `×1.3 → ×1.0` trong 2 tick cho mọi đòn, cỡ `×1.0 / 1.4 / 1.8` theo cấp, viền `#181425`. | `0` node mới; `≤ 4` hạt | Thanh và số đổi ngay, không rung, không co dần | Unit: `drainHpAt` không tăng sau đòn và bằng Máu thật ở `t+8`. Playwright: `hero-hp-drain[data-value]` có `≥ 3` giá trị khác nhau trong `t+4..t+7`; màu đoạn trễ so với màu thanh `≥ 3:1`. |
| P-05 | Status | Tăng: icon trong hàng bật `×1.5 → ×1.0` theo bậc `3` và trắng 1 tick; số stack nhích `−2px` 1 tick; icon bay đi theo cung cao `48px` trong 4 tick từ tâm món nguồn tới hàng status (hiện bay từ hàng lên). Buff: 3 elip dẹt `2:1` chồng lên nhau, nâng `0 / −12 / −24px` qua 3 tick (cột sáng thay vòng tròn phẳng). Debuff: viền trong panel `4px` màu hệ trong 2 tick. `StatusTicked`: số nhỏ màu hệ cạnh icon của nó. Hết: icon co theo bậc `2`. Event tick `0` vẽ ở tick `3–5` (W-06). | `≤ 6` icon bay (đã tính trong `24` node); elip là dấu Canvas | Icon và số đổi ngay; không elip, không bay | Playwright: sau `StatusChanged` có `delta > 0`, `status-icon` mang `data-pop` đúng 3 tick, và điểm đầu của `fx-buff-icon` cách tâm món nguồn `≤ 32px`. Unit: event tick `0` cho dấu ở tick `3..5`. |

Căn cứ: lấy đà trước, hành động, rồi dư chấn (anticipation, follow-through), nén giãn giữ thể tích, phóng đại có cân đối giữa các phần tử ([12 nguyên tắc][p12]); phản hồi dư để hành động có trọng lượng (Swink, qua [Game UI Lessons][jk1]); phản hồi trong 1 phần nhỏ của giây ([Unity][uni]); hình dạng dự phòng cho màu, và animation không kéo mắt sai lúc ([HUD][hud]). Rung màn giữ nguyên luật Crit của GDD.

### B.3 Bậc Rarity và chữ ký từng món

Mỗi bậc cộng thêm vào bậc dưới. Ở Shop, hiệu ứng nghỉ nằm trên `.skin` hoặc pseudo-element của nó (`0` node FX). Trong Balo, hiệu ứng nghỉ chỉ là `filter` không blur trên phần tử lá vẽ sprite (R1), chạy bằng CSS `steps()` lệch pha theo chỉ số món, cùng cơ chế với nhịp thở nhân vật.

| Bậc (số món) | Nghỉ: sạp Shop | Nghỉ: Balo (Shop và Battle) | Kích hoạt ở Battle | Hạt tối đa |
|:--|:--|:--|:--|:--|
| `COMMON` (15) | Khăn lót, ký hiệu `24px` | Không | Lõi 4 tia, 6 mảnh | `14` |
| `RARE` (20) | Thêm vệt lóe `#ffffff` rộng `4px` quét chéo `360ms` bậc `6`, mỗi `4800ms` | Ký hiệu Rarity `16px` ở góc món | Thêm 1 vòng sóng | `22` |
| `EPIC` (18) | Thêm 2 đốm `4×4` màu `fx.color` bay quanh | Thêm bóng cứng đổi `2px ↔ 3px` mỗi `1200ms` | Thêm 2 dư ảnh, 10 mảnh | `34` |
| `LEGENDARY` (12) | Thêm quầng đáy elip 3 bậc màu, nhấp 2 trạng thái `1200ms` | Thêm viền `1px` nhấp giữa `#c0cbdc` và `#fee761` | Thêm vòng sóng thứ 2 trễ 1 tick, chớp viền panel địch 1 tick | `48` |
| `GODLY` (6) | Thêm 3 tia lửa bay lên | Như `LEGENDARY`, nhịp `600ms` | Thêm dải bóng món cao `64px` quét ngang nửa sân địch ở `t−2..t−1`; lớp `#181425` `25%` phủ `arena-bg` 3 tick | `64` |
| `UNIQUE` (13) | Quầng đáy màu Class thay màu `fx.color` | Như `LEGENDARY`, màu Class | Như `GODLY`; nhân vật Class của bên sở hữu có viền cứng `1px` `fx.color` 4 tick | `64` |

Chữ ký từng món, không vẽ tay 84 hiệu ứng: ghép 6 trục dữ liệu đã có.
1. `fx.style` (12 preset): đường bay và kiểu va chạm.
2. `fx.color` (25 màu): thân; bóng và điểm sáng tra từ 1 bảng dải màu Endesga trong `arena/vfx/endesga32.ts`.
3. `fx.size`: tỉ lệ và số hạt.
4. Sprite của chính món: bóng món, dư ảnh, mảnh vỡ. Hai món khác sprite cho mảnh vỡ khác nhau.
5. `tags`: hình hạt phụ. `CAT` dấu chân `5×5`, `WEAPON` vệt chém, `FOOD` vụn tròn, `ARMOR` lục giác, `GEM` tinh thể, `ACCESSORY` dấu cộng (`HEX`, `CRYSTAL`, `PLUS`, `DASH` đã có trong `arena/vfx/particle.ts:6`).
6. `hash(code) mod 4`: mẫu tia của lõi va chạm (4 tia thẳng, 4 tia chéo, 8 tia, 6 tia lệch).

Đo trên `catalog/items.json`: 84 món đã có 84 bộ `(style, color, size)` khác nhau. Không cần đổi catalog hay schema cho: toàn bộ bảng bậc (`rarity` đã có trong catalog và trong `ItemView`, `shop/backpack-grid/backpack-view.ts:57`), cả 6 trục chữ ký, bảng dải màu. Chỉ cần đổi schema nếu sau này muốn ghi đè tay cho từng món; audit này không đề xuất việc đó.

Tiêu chí pass của B.3:
- Unit: `signatureKey(item)` của 84 món cho 84 giá trị khác nhau; `git diff --stat catalog/` rỗng.
- Playwright trên `/dev/fx`: hash frame Canvas ở tuổi `1` của 84 món cho 84 giá trị khác nhau.
- Playwright: đỉnh pixel đục của 1 lần kích hoạt tăng nghiêm ngặt theo bậc với cùng `fx.size` (`COMMON < RARE < EPIC < LEGENDARY < GODLY`), và không frame nào quá `230 400` pixel đục (trần V5).
- Playwright ở Shop: ô sạp `RARE+` có `≥ 1` animation đang chạy khi nghỉ, ô `COMMON` có `0`; `[data-fx]` sống cùng lúc `≤ 24`; reduced-motion thì mọi ô `0` animation.

## Cần user duyệt

| ID | Đề xuất | Ràng buộc bị chạm |
|:--|:--|:--|
| D1 | W-26: cho phép `k = 1.5` ở đúng `1920×1080` (ô `96px`, nearest-neighbor, pixel không đều `1–2px`), hoặc thiết kế lại khung gốc. | QU2: chỉ phóng theo bội số nguyên. |
| D2 | W-03: bố cục Battle giữ ô `64px` khi Balo rộng hơn 7 cột (vùng Balo `576px`, nhân vật dời vị trí; cần vẽ lại `arena-bg`). | Q5 (a), tọa độ U5, `arena-bg` do user vẽ. |
| D3 | B.3 cột "Nghỉ: Balo": ký hiệu Rarity và viền nhấp màu trên món trong lưới. Màu `EPIC` `#b55088` trên ô `#262b44` chỉ `2.96:1`, nên dùng ký hiệu `ui/rarity-*.png`, không nhuộm cả viền. | GDD 7.1.1: món trong lưới không có khung Rarity; viền `#c0cbdc` do user chọn (U2). |
| D4 | W-25: chữ thân và Tooltip từ `16px` lên `20px`. | U4: vai trò của 3 cỡ chữ do user chốt. |
| D5 | W-16: bấm băng rôn chỉ xem trước, CTA mới tạo Run. | Đổi luồng chọn Class trong `docs/FEATURE_MAP.md` và các spec e2e đang bấm băng rôn để vào ván (ví dụ `e2e/support/golden-fight.ts`). |

Không đề xuất nào đổi D1–D5, A1–A3, N1–N3 của GDD. Mọi mục Phần B cần architect ghi vào GDD 7.1 trước khi làm, vì 7.1 đang đặc tả mốc tick của V5. Bảng bậc Rarity là phạm vi mới so với ticket Phase 5 hiện có, nên cần user đưa vào ticket trước.

## Giới hạn của audit

- Game UI Database chỉ trả ảnh, công cụ fetch không đọc được, nên không có màn tham chiếu nào được đối chiếu trực tiếp; nhận xét về Backpack Battles ở W-10 là hiểu biết chung.
- WCAG 2.2 "Target Size" trả `403`; cỡ vùng bấm dựa vào [GAG][gag]. Các bài nói về game feel dạng video (Vlambeer, "Juice it or lose it") không fetch được và không được dùng làm căn cứ.
- Chưa chụp: Game Over, modal chọn Subclass, tốc độ `2x / 4x`, Finisher, Crit. Chưa nghe SFX.
- Số đo tương phản lấy từ ảnh chụp 1 fixture (`CHAOS` Round 1); nền khác có thể cho số khác.
- Ảnh `1920×1080` chỉ được so pixel với ảnh `1280×720` (phần giữa trùng nhau), không soát bằng mắt từng màn.

[x101]: https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/101
[x102]: https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/102
[gag]: https://gameaccessibilityguidelines.com/basic/
[hud]: https://gamedesign.gg/articles/hud-design-principles/
[uni]: https://unity.com/blog/video-game-ui-ux-basics
[jk1]: https://www.june.kim/game-ui-lessons
[jk2]: https://www.june.kim/gaming-patterns
[nn]: https://www.nngroup.com/articles/ten-usability-heuristics/
[p12]: https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation

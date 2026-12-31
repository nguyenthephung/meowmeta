# MeowMeta — Balance & Economy Overhaul Notes (Đầu vào T0 của Phase 5)

> **Mục đích:** Tổng hợp các lỗi thiết kế, điểm mất cân bằng và cải tiến kinh tế/dopamine phát hiện sau Phase 4.
> **Thời điểm áp dụng:** Chạy ở **Ticket T0 của Phase 5** (trước khi nạp 60 món mới và sinh lại golden replay).

---

## 1. Năm lỗi thiết kế nặng (Bắt buộc sửa trước)

1. **3 công thức không thể ghép do lệch Class độc quyền:**
   - `Pop Cat Băng Giá` (`CHAOS` + `TECH`)
   - `Anh Hùng Bàn Phím` (`EMO` + `TECH`)
   - `Huh Cat Hack Não` (`TECH` + `EMO`)
   - *Hướng sửa:* Đổi 1 trong 2 nguyên liệu sang `classPool: ALL` (ví dụ `Kem Chuối`, `Khẩu Trang Y Tế`, `Bàn Phím Cơ`) hoặc đổi cặp nguyên liệu trong cùng Class.

2. **Lỗi "in tiền" của `Heo Đất Tiết Kiệm`:**
   - Mua lúc On Sale giá `2g`, bán lại hoàn 100% giá gốc `4g` → lãi ngay `2g` không cần đánh.
   - *Hướng sửa:* Đổi luật bán của Heo Đất thành hoàn `100% giá thực mua` (hoặc bỏ `Heo Đất` khỏi pool On Sale).

3. **Bot Fallback quá yếu ở Round cao:**
   - Bot hiện chỉ mang đồ khởi đầu và tăng HP theo Round → gặp Bot ở Round 8–10 gần như cho không Cúp.
   - *Hướng sửa:* Tạo pool **3–5 mẫu Bot theo từng bậc Round** (Early / Mid / Late) có nâng cấp Túi, đồ ghép và sức mạnh bám theo số Cúp của người chơi; không lặp cùng 1 Bot 2 trận liên tiếp.

4. **Class `RICH` khởi đầu 0 sát thương:**
   - Khởi đầu chỉ có `Beluga` + `Mũ Bảo Hiểm` → không mua thêm vũ khí ở Shop Round 1 thì thua `EMO` / `TECH` 100%.
   - *Hướng sửa:* Cho `Beluga` thêm đòn đánh nhẹ (ví dụ `2–3` dmg mỗi `3.5s`) hoặc đổi 1 món khởi đầu của `RICH` sang vũ khí nhẹ `1×1`.

5. **`Vali Tiền Mặt` tự mâu thuẫn với đồ khởi đầu:**
   - Vali `2×2` (4 ô) yêu cầu chứa `≥ 3 món` để tặng `+1g`, nhưng `Mũ Bảo Hiểm` khởi đầu đã chiếm trọn `2×2` (4 ô).
   - *Hướng sửa:* Đổi điều kiện Vali thành `≥ 2 món` hoặc đổi đồ khởi đầu `RICH` sang 2 món `1×1` / `1×2` để người chơi kích hoạt được nội tại ngay từ đầu.

---

## 2. Đại tu Nhịp trận, Kinh tế & Dopamine (Kiểu TFT)

### 2.1. Nhịp trận & Đường cong Máu
- **Vấn đề:** HP hiện tại (`25 + (Round - 1) × 5`) quá thấp → trận kết thúc trong 5–10 giây, `Fatigue` (18s) và `Stamina` gần như vô tác dụng đầu game, tỉ lệ hòa cao.
- **Hướng sửa:** Nâng đường cong HP (khởi điểm thử nghiệm `35 + (Round - 1) × 12`, kéo Fatigue lên ~25–30s nếu cần) để trận đấu rơi vào khung vàng **15–25 giây**.
- **Debuff kéo dài:** Xem xét giới hạn stack hoặc cơ chế tự giảm (decay) nhẹ cho `POISON`, `BLIND`, `COLD` để trận dài không bị lăn cầu tuyết tuyệt đối.

### 2.2. Kinh tế có áp lực tính toán (Interest & Streak)
- **Giảm tiền nền:** Hạ từ `10 + min(Round, 6)` xuống **`6 + min(Round, 5)`** (Round 1 = `7g`, tối đa `11g` từ Round 5+) để người chơi phải cân nhắc từng lượt mua/Roll.
- **Lãi suất (Interest):** Cuối Round, mỗi **`5g` đang giữ** thưởng **`+1g`** (tối đa `+3g` ở `15g`; riêng Class `RICH` nâng trần lên `+5g`). Tăng giá trị chiến thuật cho nút `Reserve`.
- **Chuỗi Thắng / Thua (Win / Loss Streak):**
  - Thắng liên tiếp 2–3 / 4+ trận: `+1g / +2g`.
  - Thua liên tiếp 2–3 / 4+ trận: `+1g / +2g` (kèm 1 lượt Roll miễn phí từ chuỗi 3 thua).

### 2.3. Nhịp tăng sức mạnh & Matchmaking
- **Đẩy Subclass lên sớm hơn:** Chuyển mốc chọn Subclass Relic từ Round 8 về **Round 4 hoặc Round 5** (tránh việc thua 5 trận liền là hết Run trước khi kịp chạm vào Subclass).
- **Ghép đối thủ theo Cúp:** Ưu tiên ghép Ghost/Bot có cùng Round và **chênh lệch số Cúp `≤ 1`**.

### 2.4. Điểm nhấn Dopamine bổ sung cho Phase 5
- **Màn "Tiến hóa" khi Auto-Craft:** Hiện bóng đen (silhouette) + chớp sáng + âm thanh khi ghép đồ; công thức chưa từng ghép thì ẩn thành `???` trong Sổ Công Thức để kích thích khám phá.
- **Hiệu ứng lật thẻ theo độ hiếm:** Đồ `EPIC / LEGENDARY / GODLY` trong Shop có hiệu ứng lật thẻ và âm thanh riêng.
- **Slow-motion đòn kết liễu:** Giảm tốc ngắn khi đòn đánh cuối cùng đưa Hero về `0 HP`.

---

## 3. Bắt buộc xây Tool Mô Phỏng Cân Bằng (Trước khi chốt số)

Không chỉnh số bằng cảm tính (vì tăng HP có thể làm `TECH` stack `Empower` đè bẹp `CHAOS`). Viết 1 CLI / test harness nhỏ trong `backend/battle-engine` chạy **vài nghìn trận mô phỏng** mỗi lần đổi thông số với KPI mục tiêu:
- Thời lượng trận trung bình: **15 – 25 giây**
- Tỉ lệ Hòa (`DRAW`): **< 5%**
- Thế "oẳn tù tì" giữa các Class (Round 1, Round 5, Round 10): mỗi Class thắng (tỉ lệ thắng `> 50%`, gộp cả 2 phía ngồi) **ít nhất 1 và nhiều nhất 2** trong 3 Class còn lại.

**Đổi KPI cặp Class (user duyệt ở T0a):** KPI cũ "mọi cặp `40% – 60%`" bị bỏ. Simulator đấu mẫu Bot cố định (`catalog/bots.json`, 1 mẫu mỗi Class mỗi bậc), nên `SeededRng` chỉ đổi Crit, Hụt và `CHANCE`; hai mẫu cố định cho kết quả gần như tất định (đa số cặp `0–5%` hoặc `95–100%`). Muốn mọi cặp `40–60%` thì phải làm các mẫu gần giống nhau, mất bản sắc Class. KPI mới đòi không Class nào thắng cả 3 hay thua cả 3, tức mỗi Class có cửa thắng và có khắc tinh. `BalanceKpiTest` assert đúng 3 KPI trên và ghi `build/reports/balance/kpi.md`.

**Đổi KPI Subclass (T2, orchestrator quyết theo ủy quyền cân bằng của user):** KPI cũ "không Subclass nào thắng `> 60%` trước bot cùng bậc của 3 Class kia" mâu thuẫn với KPI oẳn tù tì. Kết quả từng cặp gần như nhị phân, nên một Class thắng 2 trong 3 đối thủ đã có tỉ lệ gộp khoảng `67%`. KPI mới, đo ở Round 5 và Round 10 (mỗi Subclass thay Relic của mẫu `MID` của Class mình bằng Relic của nó, rồi đấu mẫu cùng bậc của 3 Class kia, gộp cả 2 phía ngồi):
- (a) Mỗi Subclass thắng (`> 50%`) **nhiều nhất 2** trong 3 Class kia, tức không Subclass nào bất bại.
- (b) Tỉ lệ thắng gộp của 3 Subclass cùng Class **chênh nhau không quá 15 điểm** (cao nhất trừ thấp nhất `≤ 15%`), để không Relic nào là lựa chọn bắt buộc.

**Round 15 chỉ là cổng an toàn (T2, orchestrator quyết theo ủy quyền cân bằng của user):** ở Round 15 `BalanceKpiTest` chỉ assert `DRAW < 5%` và mọi trận kết thúc trong `600` tick. Ma trận thắng và thời lượng trung bình của Round 15 vẫn ghi vào `kpi.md` nhưng chỉ để báo cáo. Lý do:
- Mẫu `LATE` mang món ghép và Relic nên gần như tất định: đa số cặp ra `0–20%` hoặc `80–100%`, đổi 1 món là lật cả cặp.
- 3 vòng đổi mẫu `LATE` (chủ yếu `EMO_LATE`) đều lật ma trận Round 15 sang một thế lệch khác mà không hội tụ về thế oẳn tù tì.
- Cân bằng Round 15 sẽ xem lại bằng dữ liệu ghost thật, khi đội hình cuối game đến từ người chơi thay vì 1 mẫu Bot mỗi Class.

**Mất cân bằng đã biết (Round 15, `bots.json` cuối T2):** `TECH` thắng cả 3 Class kia (`CHAOS` `79.5%`, `RICH` `56.0%`, `EMO` `71.2%`), `RICH` không thắng ai; thời lượng trung bình `147` tick, dưới mốc `150` của Round 1/5/10. Chi tiết ở mục 5.3.

---

## 4. Kết quả T0a

### 4.1. Mẫu Bot (`catalog/bots.json`)
- Đúng 1 mẫu mỗi Class ở mỗi bậc `EARLY` (Round 1–4), `MID` (5–10), `LATE` (11–18).
- Các mẫu cùng bậc có cùng số món, cùng cơ cấu độ hiếm và cùng bộ Túi (chỉ khác Túi Class): `EARLY` 4 `COMMON`; `MID` 5 `COMMON` + 1 `RARE` + 1 `EPIC`; `LATE` 6 `COMMON` + 2 `RARE` + 2 `EPIC`.
- Số món của mỗi Class tăng dần `EARLY` → `MID` → `LATE` (4 → 7 → 10).

### 4.2. Chẩn đoán (`TECH_MID` đấu `RICH_MID`, Round 5, mẫu vòng lặp 8, trung bình mỗi trận trên 20 seed)
| Nguồn | `TECH` | `RICH` |
|:--|:-:|:-:|
| Sát thương đòn đánh (HP địch mất) | `180` (El Gato `104`, Chổi Lông Gà `76`) | `112` (El Gato `46`, Beluga `35`, Dép Tổ Ong `31`) |
| Hồi máu `VAMPIRISM` | `104` (El Gato `47`, Chổi Lông Gà `57`) | `20` |
| Hồi máu Cá Khô | `7` | `4` |
| `BURN` (Đá Ruby Cháy) gây lên địch | `9` | `6` |
| Huh Cat lên `RICH` | `13 Blind`, `13 Cold`, `6` lần `CLEANSE` | — |
| `EMPOWER` từ Cá Khô / `HASTE` từ Chổi Lông Gà | `4` / `6` stack | `3` / — |
| Hụt Stamina | `0` | `0` |

- **Nguyên nhân:** `CLEANSE` của Huh Cat (xóa hết stack của 1 Buff ngẫu nhiên của địch) xóa `VAMPIRISM` mà El Gato của mọi mẫu `MID` dựa vào; `TECH` thì giữ trọn `VAMPIRISM` của chính nó và rải lên Chổi Lông Gà, món đánh nhanh nhất. Kết quả `104` so với `20` HP hút máu mỗi trận. Đối chứng: `RICH_MID` đấu `EMO_MID` (không có `CLEANSE`) hút `148` HP. `EMPOWER` của Cá Khô và `HASTE` của Chổi Lông Gà chỉ là phần nhỏ.
- Phụ: `CHAOS_MID` mang 3 món tốn Stamina (Pop Cat, Dép Tổ Ong, El Gato ≈ `1.5`/s so với hồi `1.0`/s), nên Hụt Stamina `22–31` lần mỗi trận. `CHAOS` vẫn thắng nhờ `BURN`, nên không chỉnh.
- `RICH_EARLY` thua mọi Class vì không có món hồi máu và Beluga `7–10` dmg không đủ bù.

### 4.3. Số đã chốt
| Thứ | Trước (vòng lặp 8) | Chốt |
|:--|:-:|:-:|
| `heroHp.base` / `heroHp.perRound` (`catalog/rules.json`) | `90` / `20` | `90` / `11` (Round 1 = `90`, Round 5 = `134`, Round 10 = `189`, Round 18 = `277`) |
| `fatigue.startTick` | `200` | `180` (`18.0s`) |
| Beluga `DAMAGE` (GDD 5.2) | `7–10` | `10–13` |
| `TECH_MID` | El Gato `(5,2)`, Mũ Bảo Hiểm `(2,0)` | Mũ Bảo Hiểm Gai Nhọn `(4,2)` (`EPIC`), Trà Sữa Full Topping `(2,0)` |
| `TECH_LATE` | El Gato `(5,2)` | Chổi Lông Gà Điện Quang `(5,2)` (`EPIC`) |
| `RICH_EARLY` / `RICH_MID` / `RICH_LATE` | Khiên Nắp Nồi `(2,2)` | Trà Sữa Full Topping `(2,2)` |
| `CHAOS_LATE` | Mũ Bảo Hiểm Gai Nhọn `(4,0)` góc `0` | góc `90` (ô chiếm giống hệt; giữ cho file thật có món xoay) |

Đã có từ trước trong T0a, giữ nguyên: Banana Cat áp `1 Poison` (trước `2`), Cá Khô Cooldown `5.0s` (trước `3.5s`).

### 4.4. KPI cuối (`kpi.md`, 200 seed mỗi cặp Class có thứ tự, 2 400 trận mỗi Round)
| Round | Max HP | Thời lượng TB (tick) | `DRAW` |
|:-:|:-:|:-:|:-:|
| 1 | 90 | 190 | 3.2% |
| 5 | 134 | 206 | 2.8% |
| 10 | 189 | 243 | 2.7% |

Tỉ lệ thắng của Class ở hàng trước Class ở cột (gộp cả 2 phía ngồi):

| Round | Class | CHAOS | RICH | EMO | TECH | Thắng |
|:-:|:--|:-:|:-:|:-:|:-:|:--|
| 1 | CHAOS | — | 87.0% | 100.0% | 20.0% | RICH, EMO |
| 1 | RICH | 13.0% | — | 99.0% | 16.0% | EMO |
| 1 | EMO | 0.0% | 0.2% | — | 97.5% | TECH |
| 1 | TECH | 74.7% | 72.7% | 0.5% | — | CHAOS, RICH |
| 5 | CHAOS | — | 96.5% | 78.2% | 38.7% | RICH, EMO |
| 5 | RICH | 3.2% | — | 91.0% | 0.2% | EMO |
| 5 | EMO | 19.0% | 6.2% | — | 88.2% | TECH |
| 5 | TECH | 56.2% | 99.5% | 5.5% | — | CHAOS, RICH |
| 10 | CHAOS | — | 99.2% | 73.0% | 24.0% | RICH, EMO |
| 10 | RICH | 0.7% | — | 91.2% | 0.0% | EMO |
| 10 | EMO | 25.0% | 4.5% | — | 90.0% | TECH |
| 10 | TECH | 71.5% | 100.0% | 4.5% | — | CHAOS, RICH |

Cả 3 Round cùng một vòng: `CHAOS` > `RICH` > `EMO` > `TECH` > `CHAOS`, thêm `CHAOS` > `EMO` và `TECH` > `RICH`. Cặp sát nhất là `TECH` đấu `CHAOS` ở Round 5 (`56.2%`).

### 4.5. Kiểm chứng
- **HP cũ làm KPI đỏ:** đặt tạm `heroHp` `25` / `5` thì `BalanceKpiTest` đỏ với 7 lỗi: thời lượng TB Round 1 / 5 / 10 = `73` / `98` / `137` tick, `DRAW` Round 5 = `7.1%`, Round 1 `RICH` thắng cả 3 còn `TECH` không thắng ai. Trả lại `90` / `11` thì xanh.
- **4 golden replay sinh lại** (Max HP `25` → `90`, Fatigue `180`, Beluga có đòn, Cá Khô `5.0s`):
  - `chaos-vs-rich.json`: `CHAOS` vẫn thắng, trận dài `90` → `204` tick, `34` → `77` event.
  - `rich-vs-emo.json`: `EMO` vẫn thắng, `120` → `230` tick; `EMO` còn `11` HP thay vì đầy `25`, vì Beluga giờ gây sát thương.
  - `emo-vs-tech.json`: `TECH` vẫn thắng, `110` → `226` tick, `TECH` còn `15` HP.
  - `tech-vs-chaos.json`: người thắng đổi từ `CHAOS` sang `TECH` (`56` → `200` tick, `TECH` còn `33` HP); trận dài hơn cho Huh Cat đủ thời gian rải `Cold` / `Blind`.
---
## 5. Kết quả T2
### 5.1. Mẫu Bot (`catalog/bots.json`)
Bậc `MID` mang 1 Relic, bậc `LATE` mang Relic và món ghép. Ô `(4,4)` là chỗ Relic. Các thay đổi so với cuối T1:
| Mẫu | Bỏ | Thêm |
|:--|:--|:--|
| `CHAOS_MID` | — | `NITRO_CHAOS` `(3,2)` |
| `CHAOS_LATE` | `EL_GATO` `(5,2)` | `VAMPIRE_EL_GATO` `(5,2)`, `DRIFT_KING` `(3,2)` |
| `RICH_MID` | `DRIED_FISH` `(2,4)` | `BELUGA` `(2,4)`, `GEM_MOGUL` `(4,4)` |
| `RICH_LATE` | `DRIED_FISH` `(2,4)`, `EL_GATO` `(5,2)` | `BELUGA` `(2,4)`, `VAMPIRE_EL_GATO` `(5,2)`, `GODFATHER` `(4,4)` |
| `EMO_MID` | `EL_GATO` `(5,2)` | `VENOM_KING_BANANA_CAT` `(5,2)`, `NIGHT_OWL` `(4,4)` |
| `EMO_LATE` | `EL_GATO` `(5,2)`, `PEARL_YOGURT` `(2,0)` | `VENOM_KING_BANANA_CAT` `(2,0)`, `KEYBOARD_WARRIOR` `(5,2)` góc `90`, `FATIGUE_MONARCH` `(4,4)` |
| `TECH_MID` | `HUH_CAT` `(7,2)`, `SPIKED_HELMET` `(4,2)` | `MEDICAL_MASK` `(7,2)`, `FROST_POT_LID_SHIELD` `(4,2)`, `ZERO_DAY_CAT` `(4,4)` |
| `TECH_LATE` | `BEEF_PHO` `(4,0)` | `ROYAL_PEARL_COFFEE` `(4,0)`, `MECHA_FORGER` `(4,4)` |
### 5.2. Số đã đổi so với bản thiết kế GDD (GDD 3.x, 5.6 và Phụ lục C đã sửa cùng diff)
| Món | Trước | Chốt |
|:--|:-:|:-:|
| `ROYAL_PEARL_COFFEE` (Cà Phê Trân Châu Hoàng Gia) | hồi `7 HP`, `2 Regen` | hồi `4 HP`, `1 Regen` |
| `PYRO_CAT` | `+10%` sát thương mỗi `5 Burn` | `+18%` (`permille 180`) |
| `DRIFT_KING` | Relic gây `2` dmg mỗi lần món ở `★` kích hoạt | `3` dmg |
| `GODFATHER` | mỗi mốc `10 Block`: `2 Thorns` + `4` dmg | `1 Thorns` + `3` dmg |
| `ZERO_DAY_CAT` | đóng băng `3.5s`, cướp `2` stack Buff | đóng băng `2.0s`, cướp `1` stack |
| `ABYSSAL_CRY` | `Poison` tick mỗi `1.5s` | `1.7s` (`intervalMs 1700`) |
`heroHp`, `fatigue.startTick` và mọi món gốc giữ nguyên số của T0a / T1.
### 5.3. KPI cuối (`kpi.md`, 200 seed mỗi cặp có thứ tự)
| Round | Max HP | Trận | Thời lượng TB (tick) | Trận dài nhất (tick) | `DRAW` | Cổng |
|:-:|:-:|:-:|:-:|:-:|:-:|:--|
| 1 | 90 | 2 400 | 190 | 270 | 3.2% | đủ KPI |
| 5 | 134 | 2 400 | 208 | 320 | 0.8% | đủ KPI |
| 10 | 189 | 2 400 | 244 | 350 | 0.7% | đủ KPI |
| 15 | 244 | 2 400 | 147 | 320 | 4.5% | chỉ `DRAW` và `≤ 600` tick |
Tỉ lệ thắng của Class ở hàng trước Class ở cột (gộp cả 2 phía ngồi):
| Round | Class | CHAOS | RICH | EMO | TECH | Thắng |
|:-:|:--|:-:|:-:|:-:|:-:|:--|
| 1 | CHAOS | — | 87.0% | 100.0% | 20.0% | RICH, EMO |
| 1 | RICH | 13.0% | — | 99.0% | 16.0% | EMO |
| 1 | EMO | 0.0% | 0.2% | — | 97.5% | TECH |
| 1 | TECH | 74.7% | 72.7% | 0.5% | — | CHAOS, RICH |
| 5 | CHAOS | — | 49.7% | 60.2% | 22.2% | EMO |
| 5 | RICH | 49.7% | — | 91.0% | 7.0% | EMO |
| 5 | EMO | 38.2% | 9.0% | — | 100.0% | TECH |
| 5 | TECH | 76.2% | 91.2% | 0.0% | — | CHAOS, RICH |
| 10 | CHAOS | — | 62.2% | 70.5% | 16.0% | RICH, EMO |
| 10 | RICH | 37.2% | — | 61.2% | 3.2% | EMO |
| 10 | EMO | 27.5% | 37.7% | — | 100.0% | TECH |
| 10 | TECH | 83.0% | 96.7% | 0.0% | — | CHAOS, RICH |
| 15 (báo cáo) | CHAOS | — | 97.7% | 0.7% | 18.5% | RICH |
| 15 (báo cáo) | RICH | 1.2% | — | 14.7% | 43.0% | — |
| 15 (báo cáo) | EMO | 99.2% | 71.2% | — | 19.5% | CHAOS, RICH |
| 15 (báo cáo) | TECH | 79.5% | 56.0% | 71.2% | — | CHAOS, RICH, EMO |
Round 1 giống hệt T0a (mẫu `EARLY` không đổi). Round 5 `CHAOS` đấu `RICH` hòa nhau `49.7%` mỗi bên, nên `CHAOS` chỉ thắng `EMO`; KPI vẫn đạt. Round 15 là mất cân bằng đã biết ở mục 3.

KPI Subclass (mục 3): tỉ lệ thắng gộp trước 3 Class kia, và các Class thắng được.
| Class | Subclass | Round 5 | Thắng (R5) | Round 10 | Thắng (R10) |
|:--|:--|:-:|:--|:-:|:--|
| CHAOS | DRIFT_KING | 38.6% | EMO | 37.0% | EMO |
| CHAOS | PYRO_CAT | 32.1% | EMO | 49.7% | EMO |
| CHAOS | NITRO_CHAOS | 46.4% | RICH, EMO | 49.8% | RICH, EMO |
| RICH | SHARK_TYCOON | 38.0% | EMO | 27.9% | EMO |
| RICH | GODFATHER | 51.2% | EMO | 39.3% | EMO |
| RICH | GEM_MOGUL | 47.2% | EMO | 35.3% | EMO |
| EMO | ABYSSAL_CRY | 47.7% | TECH | 52.0% | TECH |
| EMO | NIGHT_OWL | 49.5% | TECH | 54.4% | TECH |
| EMO | FATIGUE_MONARCH | 38.3% | TECH | 51.8% | TECH |
| TECH | OVERCLOCKER | 52.0% | CHAOS, RICH | 57.0% | CHAOS, RICH |
| TECH | ZERO_DAY_CAT | 55.5% | CHAOS, RICH | 58.5% | CHAOS, RICH |
| TECH | MECHA_FORGER | 41.6% | CHAOS, RICH | 47.6% | CHAOS, RICH |
Chênh lệch lớn nhất giữa 3 Subclass cùng Class: Round 5 `CHAOS` `14.3` điểm, `RICH` `13.2`, `EMO` `11.2`, `TECH` `13.9`; Round 10 `CHAOS` `12.8`, `RICH` `11.4`, `EMO` `2.6`, `TECH` `10.9`. Mọi chênh lệch `≤ 15`, không Subclass nào thắng cả 3 Class.
### 5.4. Kiểm chứng
- 4 golden replay cũ (`chaos-vs-rich`, `rich-vs-emo`, `emo-vs-tech`, `tech-vs-chaos`) giống từng byte: `git status` thư mục `golden/` chỉ có 2 file mới.
---

## 6. Kết quả Phase 6.5 (Cân bằng 92 món, Kinh tế & Nhịp trận Late-Game)

### 6.1. Thay đổi thông số lõi (`catalog/rules.json` & `battle-engine`)
- **Đường cong Máu 2 độ dốc (`HeroHpCurve`):** `base = 90`, `earlyRounds = 4`, `earlyPerRound = 12`, `latePerRound = 30` → R1 `90`, R5 `138`, R8 `228`, R10 `288`, R15 `438`, R18 `528`.
- **Fatigue:** `fatigue.startTick` nâng từ `180` (`18.0s`) → **`210` (`21.0s`)**.
- **Stamina, Tốc độ & `BLIND` (`2A`):**
  - `HeroState.regenerateStamina` cộng cố định `100` milli-stamina/tick (`1.0 / giây`), tách hoàn toàn khỏi `HASTE`/`COLD`.
  - Trần tốc độ kép: `MAX_HERO_SPEED = 1750` (`1.75×`), `MAX_COMBINED_SPEED = 2000` (`2.0×`), `MIN_SPEED = 250`.
  - `OUT_OF_STAMINA_BACKOFF` nâng `500ms → 700ms`.
  - `BLIND` tiêu hao `1` stack mỗi khi đòn đánh `isMissed: true` (`StatusChanged(BLIND, -1)`).
- **Kho đồ:** Tinh chỉnh 20+ món gốc/ghép, 3 Subclass Relic, 8 món Giáp/Khiên và bổ sung **12 món Polyomino phi chữ nhật mới** (`80 → 92 món cốt lõi`, `26 → 30 công thức`), cập nhật mẫu `bots.json` bậc `LATE`. Chi tiết trong `docs/DESIGN_PHASE_6.5.md` mục 2.

### 6.2. KPI Balance Simulator (`backend/battle-engine/build/reports/balance/kpi.md`, 200 seed/cặp có thứ tự)

Từ Phase 6.5, **cả 4 Round `1, 5, 10, 15`** đều qua cổng cứng trong `BalanceKpiTest` (bỏ ngoại lệ report-only của Round 15):

| Round | Max HP | Trận | Thời lượng TB (tick) | Trận dài nhất (tick) | `DRAW` | Ngưỡng TB | Cổng |
|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:--|
| 1 | 90 | 2 400 | `213` | `295` | `3.6%` | `[160, 240]` | **PASS** |
| 5 | 138 | 2 400 | `164` | `251` | `0.2%` | `[160, 240]` | **PASS** |
| 10 | 288 | 2 400 | `247` | `350` | `2.7%` | `[180, 280]` | **PASS** |
| 15 | 438 | 2 400 | `234` | `331` | `0.2%` | `[180, 280]` | **PASS** |

Ma trận tỉ lệ thắng theo Class (gộp cả 2 phía ngồi; mỗi Class thắng `1–2` Class khác ở cả 4 Round):

| Round | Class | CHAOS | RICH | EMO | TECH | Thắng |
|:-:|:--|:-:|:-:|:-:|:-:|:--|
| 1 | CHAOS | — | 45.7% | 67.5% | 15.7% | EMO |
| 1 | RICH | 53.5% | — | 0.0% | 10.7% | CHAOS |
| 1 | EMO | 18.0% | 100.0% | — | 99.7% | RICH, TECH |
| 1 | TECH | 83.0% | 84.2% | 0.0% | — | CHAOS, RICH |
| 5 | CHAOS | — | 46.0% | 100.0% | 0.0% | EMO |
| 5 | RICH | 53.7% | — | 0.0% | 0.0% | CHAOS |
| 5 | EMO | 0.0% | 100.0% | — | 94.2% | RICH, TECH |
| 5 | TECH | 100.0% | 99.7% | 5.0% | — | CHAOS, RICH |
| 10 | CHAOS | — | 45.0% | 100.0% | 0.0% | EMO |
| 10 | RICH | 52.7% | — | 0.0% | 0.0% | CHAOS |
| 10 | EMO | 0.0% | 100.0% | — | 66.5% | RICH, TECH |
| 10 | TECH | 100.0% | 100.0% | 19.5% | — | CHAOS, RICH |
| 15 | CHAOS | — | 100.0% | 0.0% | 0.0% | RICH |
| 15 | RICH | 0.0% | — | 9.2% | 97.5% | TECH |
| 15 | EMO | 100.0% | 90.7% | — | 4.0% | CHAOS, RICH |
| 15 | TECH | 100.0% | 1.7% | 95.5% | — | CHAOS, EMO |

KPI 12 Subclass (Round 5 và Round 10, `1 200` trận/Subclass): không Subclass nào thắng cả 3 Class; chênh lệch giữa 3 Subclass cùng Class đều `≤ 15` điểm:
- **Round 5:** `CHAOS` `4.2` điểm (`48.4–52.6%`), `RICH` `4.4` (`16.5–20.9%`), `EMO` `8.9` (`57.5–66.4%`), `TECH` `8.7` (`60.2–68.9%`).
- **Round 10:** `CHAOS` `11.0` điểm (`47.6–58.6%`), `RICH` `5.2` (`17.0–22.2%`), `EMO` `8.8` (`57.5–66.3%`), `TECH` `10.4` (`62.5–72.9%`).

### 6.3. Stress Test Nhịp Trận Late-Game (`LateGameStressPacingTest`)
- 4 đội hình full đồ ghép cấp người chơi ở Round 15 (`438 HP`, full túi mở rộng) đấu vòng tròn `200` seed/cặp có thứ tự (`2 400` trận).
- **Cổng pass:** thời lượng trung bình nằm trong `[160, 320]` ticks (`16–32s`), và không trận nào kết thúc dưới `100` ticks (`< 10s`).
- 6 golden replay được sinh lại và giữ nguyên mọi showcase event (`DivineShieldChanged`, `Laser`, `ItemFrozen`, `HeroRevived`) và `ReplayHeroFold`.

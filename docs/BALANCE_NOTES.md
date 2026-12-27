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

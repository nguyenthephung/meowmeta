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
- Tỉ lệ thắng giữa các cặp Class (Round 1, Round 5, Round 10): **40% – 60%**
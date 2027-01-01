# MeowMeta — Game Design Document (GDD) & Technical Master Plan
### *Backpack Battles 2D Edition — Full Game Specification*

> **Phiên bản:** Full Game v1.0 (Thiết kế hoàn chỉnh ngay từ đầu)  
> **Thể loại:** Async PvP 2D Inventory-Management Meme-Cat Auto-Battler (Web Browser)  
> **Cảm hứng cốt lõi:** *Backpack Battles* (Balo lưới 2D, xoay đồ, ô Sao kích hoạt `★`, ghép công thức chế tạo, chiến đấu Real-time Tick + Buff/Debuff & Fatigue) kết hợp vũ trụ **Mèo Meme & Văn hóa Việt Nam**.  
> **Tech Stack:** Pure Java 21 (`battle-engine`) · Spring Boot 4 (`game-server`) · PostgreSQL + Flyway · Redis + Redisson · Kafka + Prometheus/Grafana · Angular 21 (Standalone, Signals, OnPush, Tailwind CSS)

---

## Phần 1: Tổng quan & Vòng lặp cốt lõi (Core Loop)

### 1.1. Điều kiện Thắng / Thua & Chế độ Chơi
- **Lượt chơi chuẩn (Standard Run):** Bắt đầu với **5 Tim (Hearts)** và **0 Cúp (Trophies)**.
  - **Thắng 1 trận:** `+1 Cúp` | **Thua 1 trận:** `-1 Tim` | **Hòa:** giữ nguyên.
  - Đạt **10 Cúp** → **Victory** (lưu Balo vào **Hall of Fame**; Hall of Fame lưu bền và điểm Rank của Survival nằm ngoài Phase 5).
  - Sau khi đạt 10 Cúp, người chơi được chọn **Dừng ăn mừng** hoặc tiếp tục **Survival Mode (Round 11 → 18)** để săn điểm Rank cao và hoàn thiện các công thức Thần Thoại.
  - **Victory choice (chốt Phase 5 T3):** Run chuẩn (`status IN_PROGRESS`) ghi kết quả trận làm Cúp thành `10` ở Round `R < 18` thì vào `phase VICTORY_CHOICE` (vẫn `status IN_PROGRESS`, `round = R`, chưa cộng thu nhập). `POST /victory-choice` `STOP` → `status VICTORY`, `phase ENDED`. `SURVIVAL` → `status SURVIVAL`, sang Round `R + 1` (cộng thu nhập Round, mục 1.2), `SHOP_START`, `phase SHOP`. Đạt 10 Cúp ngay ở Round 18 thì không còn Round Survival nào: Run vào thẳng `status VICTORY`, `phase ENDED`, không có Victory choice.
  - **Survival (chốt Phase 5 T3):** Round Survival dùng đúng vòng Shop → Battle → Auto-Craft của Run chuẩn. Thắng vẫn `+1 Cúp` (Cúp có thể vượt 10, tối đa 18), thua `-1 Tim`, Hòa giữ nguyên; chuỗi và thu nhập như mục 1.2. Survival bắt đầu ở Round `R + 1` nên có thể ngắn hơn 8 Round khi 10 Cúp đến sau Round 10.
  - Mất hết **5 Tim** → **Game Over**.
  - **Hết Round 18 mà chưa đủ 10 Cúp:** Lượt chơi chuẩn (`status IN_PROGRESS`) xong Round 18 mà còn Tim và dưới 10 Cúp (chỉ xảy ra khi có trận Hòa) → **Game Over** (`status GAME_OVER`, `phase ENDED`), không có Round 19. Đạt 10 Cúp ngay ở Round 18 vẫn là **Victory**.
  - **Kết thúc Survival (N2):** Survival kết thúc khi xong Round 18 hoặc khi mất hết Tim. Cả hai trường hợp giữ nguyên trạng thái **Victory** đã đạt ở 10 Cúp (không chuyển thành Game Over).
- **Chỉ số Hero theo Round (chốt Phase 6.5):**
  - **Max HP Hero (đường cong 2 độ dốc):** `heroHp.base + min(Round - 1, heroHp.earlyRounds) × heroHp.earlyPerRound + max(0, Round - 1 - heroHp.earlyRounds) × heroHp.latePerRound`, các số lấy từ `catalog/rules.json` (`catalog/schema/rules.schema.json`). Áp cho mọi Hero: người chơi, ghost và BOT. Số chốt Phase 6.5: `base = 90`, `earlyRounds = 4`, `earlyPerRound = 12`, `latePerRound = 30` (Round 1 = `90`, Round 5 = `138`, Round 8 = `228`, Round 10 = `288`, Round 15 = `438`, Round 18 = `528`); kết quả Balance Simulator ghi ở `docs/BALANCE_NOTES.md` mục 6.
  - **Thể lực (Stamina):** Tối đa `5.0`, đầu trận luôn đầy `5.0` (`5000` milli-stamina), tốc độ hồi cơ bản cố định `1.0 / giây` (`100` milli-stamina/tick, **tách hoàn toàn khỏi `HASTE` và `COLD`** từ Phase 6.5 — chỉ tăng thêm bởi Nước uống và Phụ kiện). Nếu Vũ khí/Mèo hết Stamina khi hồi chiêu xong → đòn đánh bị **Hụt Stamina (Out of Stamina)** và mất `0.7s` (`700ms`) hồi lại trước khi thử lại.

### 1.2. Cấu trúc 1 Round (2 Pha)
1. **Shop Phase (Mua sắm, Xếp Balo 2D & Ghép Công Thức):**
   - **Thu nhập Round (chốt Phase 6.5):** `base + interest + streak` Vàng, số lấy từ `economy` trong `catalog/rules.json` (`catalog/schema/rules.schema.json`). **Vàng dư được cộng dồn** sang Round sau giống Backpack Battles.
     - `base = 6 + min(Round, 4)` (`roundGold`): `7g` ở Round 1, `8g` R2, `9g` R3, tối đa `10g` từ Round 4–18.
     - `interest = min(floor(G / 10), cap)` (`interest`, quyết định `1A` Phase 6.5): Lãi suất là đặc quyền của Class `RICH` (`+1g` mỗi `10g` đang giữ, `cap = 0` mặc định, `classCap: { "RICH": 3 }` → tối đa `+3g` ở `30g`).
     - `streak` (`streakGold`): chuỗi Thắng hoặc chuỗi Thua dài `2–3` trận → `+1g`, `≥ 4` trận → `+2g`, dưới `2` → `0`.
     - **Thời điểm tính (chốt T0b):** Thu nhập cộng đúng 1 lần, khi Run sang Round mới (`round += 1`, `docs/STATECHART.md` mục 1), trước `SHOP_START` của Round đó. `G` là Vàng Run giữ ngay sau khi ghi kết quả trận của Round trước: Vàng còn lại khi rời Shop, đã gồm Vàng của `SHOP_END` (mục 2.5). Trận, Auto-Craft, chọn Subclass và Victory choice không đổi Vàng, nên `G` không đổi từ lúc ghi kết quả tới lúc cộng. Vàng của `SHOP_START` (ví dụ Vali Tiền Mặt) cộng sau thu nhập, nên không nằm trong `G` của chính Round đó.
     - Round 1: `base = 7`, `interest = 0`, `streak = 0` (chưa có trận). Run kết thúc ở Round 18 (hoặc Victory / Game Over) thì không cộng thu nhập.
     - `RunState.economy.lastIncome` ghi `base`, `interest`, `streak` của lần cộng gần nhất (`docs/API_CONTRACT.yaml`).
   - **Chuỗi Thắng / Thua (chốt T0b):** `RunState.economy.winStreak` / `lossStreak` cập nhật cùng lúc với Cúp và Tim (mục 1.1). `WIN`: `winStreak += 1`, `lossStreak = 0`. `LOSS`: `lossStreak += 1`, `winStreak = 0`. **`DRAW` cắt mọi chuỗi:** `winStreak = 0` và `lossStreak = 0`, nên Round sau có `streak = 0` và không có Roll miễn phí từ chuỗi. Vì vậy tối đa 1 trong 2 bộ đếm khác `0`. Ví dụ `W W → +1`, `W W W W → +2`, `W W D → 0`, `L L L → +1` kèm Roll miễn phí.
   - **Roll miễn phí:** Mỗi lần sang Round mới, `shop.freeRolls` đặt bằng `1` nếu `lossStreak ≥ 3` (`freeRoll.minLossStreak`), ngược lại `0`. Không cộng dồn: lượt chưa dùng mất khi sang Round sau.
   - Shop có **5 ô hiển thị** (kèm tỉ lệ xuất hiện **Giảm giá 50% — On Sale** ở `10%` mỗi ô, cộng thêm bonus `SHOP_ROLL` như `Cỏ 4 Lá`, chặn trần ở `40%` = `400‰`, mục 2.5).
   - Thao tác: Mua đồ kéo thẳng vào **Balo 2D** hoặc **Storage Box (Hộp chứa tạm)**, Xoay 90° (`R` / chuột phải), Roll Shop (`0g` và `freeRolls -= 1` khi `freeRolls > 0` mà không tăng `paidShopRolls`; ngược lại trừ giá Roll leo thang `min(6, 2 + paidShopRolls)` = `2g, 3g, 4g, 5g, 6g`, reset về `2g` khi sang Round mới — quyết định `5A`), Khóa ô (**Reserve**, `0g`), Bán đồ (hoàn **50% giá gốc**, làm tròn xuống; Túi mở rộng cũng bán được nếu đang trống).
   - **Chọn Subclass (Round 5):** Đầu Round 5 (`subclassPickRound` trong `catalog/rules.json`), Shop tặng miễn phí lựa chọn **1 trong 3 Thánh Vật Chuyển Chức (Subclass Relic)** độc quyền theo Class của bạn.
     - **Luồng (chốt Phase 5 T3):** Run chưa có Subclass sang Round `subclassPickRound` (`round += 1` và cộng thu nhập Round như mọi Round mới) thì vào `phase SUBCLASS_SELECT`, đúng 1 lần mỗi Run. `RunState.subclassOffer` = 3 mã Subclass có `classCode` của Run, theo thứ tự `catalog/subclasses.json`; mã Subclass trùng mã món Relic (Phụ lục C). Shop của Round này **chưa mở**: chưa chạy `SHOP_START`, `shop.slots` vẫn là sạp của Round trước như lúc FIGHT.
     - Trong `SUBCLASS_SELECT`, mọi mutation Shop, Grid, Crafting và `POST /battles` trả `422 WRONG_PHASE`, state giữ nguyên. `POST /subclass` với mã ngoài `subclassOffer` trả `422 SUBCLASS_NOT_OFFERED`, state giữ nguyên; gọi ngoài `SUBCLASS_SELECT` trả `422 WRONG_PHASE`.
     - `POST /subclass` hợp lệ, theo thứ tự: ghi `subclassCode`, bỏ `subclassOffer`, tạo 1 món Relic mới (Relic của Subclass đó, góc `0°`) và đặt theo luật "Đặt Relic" (mục 2.1), rồi `SHOP_START` và mở Shop của Round (`subSeed(1, round, 0)`, mục 2.5, `onSaleBonus` đọc lưới đã có Relic), `phase SHOP`. Vàng chỉ đổi ở `SHOP_START`.
     - Relic là món thường sau khi đặt: di chuyển, cất Storage Box, bán (hoàn `0g`) như món khác. Bán Relic không đổi `subclassCode` và không cho chọn lại.
2. **Battle Phase (Chiến đấu Real-Time Deterministic Tick):**
   - Bấm **FIGHT!** → Server lưu **Ghost Snapshot** của Balo hiện tại, ghép với 1 Ghost người chơi khác cùng Round, ưu tiên Ghost lệch Cúp `≤ 1` (hoặc **Bot Fallback** theo bậc Round khi cold-start), mục 1.3.
   - Chạy mô phỏng trên `battle-engine` (Pure Java 21, `100ms/tick`, tối đa `600 ticks = 60s`), trả về `BattleEvent[]` và `CombatStatsSummary` để Angular diễn hoạt mượt mà ở tốc độ `1x / 2x / 4x` hoặc **Skip**.
   - Sau trận: Toàn bộ các cặp đồ đang kích hoạt **tia nối Vàng kim** sẽ tự động **Dung hợp (Craft)** thành món mới trong Balo (nếu thiếu ô tự đẩy ra Storage Box).

### 1.3. Seed của Run, Ghost Matchmaking & Bot Fallback
- **Seed của Run:** Khi tạo Run, server sinh 1 `runSeed` 64-bit và lưu cùng Run. Mọi ngẫu nhiên phía server của Run (Shop, ghép đối thủ, trận đấu) dẫn xuất từ `runSeed`, nên cùng `runSeed` và cùng chuỗi thao tác luôn cho cùng kết quả.
- **Seed con:** `subSeed(domain, round, n)` = lần rút đầu tiên của `SeededRng(runSeed XOR tag)` (mục 6.1), với `tag = domain × 2^48 + round × 2^32 + n` và `0 ≤ n < 2^32`. `domain`: `1` = Shop (mục 2.5), `2` = ghép đối thủ, `3` = trận đấu.
- **`battleSeed`:** `subSeed(3, round, 0)`.
- **Ghost snapshot:** Lúc FIGHT, sau `SHOP_END` (mục 2.5), server lưu ghost snapshot của Run: Class, Round, số Cúp của Run lúc FIGHT (trước khi ghi kết quả trận này), Vàng Run giữ lúc đó (đã gồm Vàng của `SHOP_END`), các Túi và món đang nằm trong lưới. Storage Box không tham chiến nên không có trong snapshot.
- **Vàng đang giữ trong trận (chốt Phase 5 T1):** Mỗi bên vào trận với `goldHeld` cố định cả trận, đọc bởi `DAMAGE_BONUS` có `perGoldHeld` (mục 6.3). Người chơi: Vàng Run lúc FIGHT sau `SHOP_END`, đúng số ghi vào ghost snapshot. Ghost: số Vàng trong snapshot. BOT: `0` (`catalog/bots.json` không mang Vàng). Trận không đổi Vàng (mục 1.2).
- **Ghép đối thủ (chốt T0b):** Ứng viên là các ghost cùng Round thuộc Run khác, sắp theo thứ tự lưu (cũ trước). Không bao giờ ghép với ghost của chính Run đó. Gọi `T` là số Cúp của Run lúc FIGHT và `draw` là lần rút đầu tiên của `SeededRng(subSeed(2, round, 0))`; mỗi trận chỉ rút `draw` 1 lần và dùng cho đúng 1 trong 3 bước dưới, theo thứ tự:
  1. Ứng viên gần Cúp là các ứng viên có `abs(Cúp ghost − T) ≤ 1`. Có `n ≥ 1` ứng viên gần Cúp: chọn ứng viên gần Cúp thứ `draw mod n` (`opponent.kind = GHOST`).
  2. Không có ứng viên gần Cúp nhưng có `n ≥ 1` ứng viên: chọn ứng viên thứ `draw mod n` (`opponent.kind = GHOST`).
  3. Không có ứng viên: **BOT** (`opponent.kind = BOT`), xem dưới.
- **Bot Fallback (chốt T0b):** BOT dùng 1 mẫu trong `catalog/bots.json` (`catalog/schema/bot.schema.json`) có `tier` của Round: `EARLY` Round 1–4, `MID` 5–10, `LATE` 11–18.
  - Mẫu dự tuyển: các mẫu của bậc đó theo thứ tự trong `bots.json`, bỏ mẫu mà Run vừa gặp ở trận ngay trước nếu trận đó là BOT. Trận ngay trước là GHOST, hoặc đây là trận đầu của Run, thì không bỏ mẫu nào.
  - Chọn mẫu dự tuyển thứ `draw mod m` (`m` = số mẫu dự tuyển). Class của BOT là `classCode` của mẫu; Balo BOT là đúng các Túi và món của mẫu (anchor, góc xoay). Max HP của BOT theo Round (mục 1.1).
  - `bots.json` hiện có đúng 1 mẫu cho mỗi cặp Class × bậc. Vì vậy "khác mẫu trận trước" nghĩa là khác **Class** khi 2 trận BOT liền nhau cùng bậc: còn `m = 3` mẫu, là 3 Class khác Class của BOT trận trước. Khi trận trước thuộc bậc khác (ví dụ Round 4 → Round 5), mẫu trận trước không nằm trong bậc mới nên `m = 4` và BOT có thể cùng Class với BOT trận trước. Run lưu mã mẫu BOT của trận ngay trước (trống nếu trận đó là GHOST hoặc Run chưa đánh trận nào).

---

## Phần 2: Cơ chế Balo Lưới 2D, Ô Sao (`★`) & Ghép Công Thức

### 2.1. Lưới Balo 2D & Quy tắc Đặt Đồ
- **Kích thước tối đa:** Lưới **`7 hàng × 9 cột`** (63 ô).
- **Hệ tọa độ (D3):** Ô lưới là `(x, y)` với `x ∈ 0..8` (cột, trái → phải) và `y ∈ 0..6` (hàng, trên → dưới). Một ô chỉ **mở** khi có Túi phủ lên.
- **Khởi đầu trận (D3):** Mở khóa sẵn **1 Balo Khởi Đầu `STARTER_BACKPACK` (`4×3` = 4 cột × 3 hàng = 12 ô)** đặt tại `(x=2, y=2)` + **1 Túi Class độc quyền (`2×2` = 4 ô)** đặt tại `(x=6, y=2)`. Cả hai có `sellable: false` (không bán được) và `movable: true` (di chuyển/xoay được trong **Bag Mode** khi túi đang trống đồ). Người chơi mua thêm **Túi Mở Rộng (Bags)** để lắp ghép mở rộng dần lên tối đa 63 ô.
- **Quy ước Shape (D3):** Shape ghi theo `W×H` (**cột × hàng**, khớp `tools/pixelize.py`: `1×2 → 64×128`), nên `1×2` là món dựng đứng và `2×1` là món nằm ngang. Mỗi món/túi khai báo hình khối là một **polyomino tổng quát**: danh sách ô `(dx, dy)` đã chuẩn hóa (min `dx` = min `dy` = `0`). Không có enum hình khối cố định; thêm hình mới (L, T, ...) chỉ cần sửa `catalog/`, không sửa engine.
- **Quy tắc đặt đồ:** Mọi ô của món phải nằm trên ô **mở**, không đè ô của món khác, không vượt lưới `7 hàng × 9 cột`. *(Tên gọi "lưới 7×9" là hàng × cột; riêng shape món/túi ghi theo `W×H`.)*
- **Túi không chồng nhau:** Túi không được đè ô của Túi khác đã đặt trong lưới (`422 PLACEMENT_OVERLAPS_BAG`).
- **Xoay 90° (D3):** Hỗ trợ 4 góc xoay (`0°, 90°, 180°, 270°`) theo chiều kim đồng hồ. Mỗi bước xoay áp `(dx, dy) → (-dy, dx)` lên từng ô đồ **và** từng ô Sao, sau đó dịch toàn bộ để min `dx` = min `dy` = `0` (chuẩn hóa). Xoay 4 lần luôn trả về hình ban đầu. **Anchor** của món là ô có `(y, x)` nhỏ nhất sau chuẩn hóa.
- **Khu vực cất tạm (Storage Box):** Chứa tối đa 12 món ngoài Balo. Đồ nằm trong Storage Box **không tham chiến, không tạo vàng, không ghép công thức**, nhưng không bị mất khi qua Round.
- **Giới hạn Storage Box:** Storage Box không bao giờ chứa quá 12 mục (món + Túi). Túi mua vào Storage Box được và tính vào giới hạn này. Mutation chỉ trả `422 STORAGE_FULL` (giữ nguyên state) khi áp xong sẽ làm Storage Box có từ 13 mục trở lên. Vì vậy auto-swap với món đang cầm lấy từ Storage Box vẫn hợp lệ khi Storage Box có 12 mục: món cầm ra 1, món bị đổi vào 1, Storage Box giữ 12.
- **Xếp đồ khởi đầu:** Sắp `starterItems` của Class (`catalog/classes.json`) theo số ô giảm dần; bằng nhau thì giữ thứ tự catalog (thứ tự trong `starterItems`). Lần lượt đặt từng món ở góc `0°` vào anchor có `(y, x)` nhỏ nhất mà mọi ô của món nằm trên ô còn trống của Túi đang quét: quét Túi Class trước, rồi tới `STARTER_BACKPACK`. Luật không cần thêm trường schema. Kết quả với Túi Class tại `(x=6, y=2)` và `STARTER_BACKPACK` tại `(x=2, y=2)`, anchor ghi `(x, y)`:

  | Class | Đồ khởi đầu và anchor |
  | :--- | :--- |
  | `CHAOS` | Pop Cat `(6,2)`, Dép Tổ Ong `(7,2)` |
  | `RICH` | Beluga `(6,2)`, Cỏ 4 Lá `(7,2)` (cả hai trong Vali Tiền Mặt, nên Vali tặng `+1g` ngay ở `SHOP_START` Round 1, mục 5.1) |
  | `EMO` | Banana Cat `(6,2)`, Khẩu Trang Y Tế `(7,2)` |
  | `TECH` | Chổi Lông Gà `(6,2)`, Huh Cat `(7,2)`, Cá Khô `(7,3)` |

- **Đặt Relic (chốt Phase 5 T3):** Relic `1×1` của Subclass vừa chọn (mục 1.2) đặt ở góc `0°` theo đúng luật quét trên, trên vị trí và góc xoay hiện tại của 2 Túi: ô trống có `(y, x)` nhỏ nhất của Túi Class; không còn thì ô trống có `(y, x)` nhỏ nhất của `STARTER_BACKPACK`; không còn thì vào Storage Box khi nó có ít hơn 12 mục. Túi mở rộng khác không được quét. "Ô trống" là ô của Túi không bị món nào phủ. Hai Túi này không bán được và không vào Storage Box được (mục 2.1, `docs/STATECHART.md` mục 2), nên luôn nằm trong lưới.
  - **Hết chỗ:** khi cả Túi Class lẫn `STARTER_BACKPACK` không còn ô trống và Storage Box đã có 12 mục, `POST /subclass` vẫn thành công (`200`): `subclassCode` được ghi và Run sang Shop như thường, nhưng không tạo món Relic nào, nên Subclass không có hiệu ứng trong trận (hiệu ứng chỉ đến từ món Relic, Phần 3). Đây là cùng state với Run đã bán Relic. Storage Box không bao giờ vượt 12 mục và không món nào của người chơi bị xóa hay đẩy ra. Modal chọn Subclass báo trước ca này (mục 7.1).

### 2.2. Hệ thống Ô Sao Liên Kết (`★` Star Adjacency)
- Nhiều Mèo, Đồ ăn và Phụ kiện có các **ô Sao (`★`)** ở các tọa độ xung quanh chúng (tối đa 4–8 sao).
- Khi đặt **đúng loại mục tiêu** (ví dụ: *Đồ ăn*, *Vũ khí*, *Mèo*, hoặc *Bất kỳ*) chạm vào ô Sao → ô Sao phát sáng **Vàng kim** và kích hoạt hiệu ứng cộng dồn (ví dụ: *"Mỗi Đồ ăn ở ô `★` tăng `+10%` tốc độ kích hoạt"*).
- **Quy tắc chống đếm trùng:** Một món đồ lớn (`2×2`) chạm vào 2 ô Sao của cùng 1 món chỉ tính là **1 liên kết** (tránh exploit). Từ Phase 6.5, UI (`star-solver.ts`) đồng bộ quy tắc này bằng trạng thái `DEDUPED` cho ô sao thứ 2+ của cùng nguồn chạm cùng đích, và hiển thị sao **chọn lọc theo focus** (nghỉ hiện `0` sao; hover hoặc đang cầm món chỉ hiện sao `outgoing` và `incoming` liên quan, mục 7.1).
- **Khớp theo Tag (A1):** Mỗi món mang một tập tag `CAT`, `WEAPON`, `FOOD`, `ARMOR`, `GEM`, `ACCESSORY`, `BAG`. Mỗi ô Sao khai báo tập tag chấp nhận (`accepts`); một món ở ô Sao khớp khi có ít nhất 1 tag trong `accepts`. Mèo gây sát thương mang cả `CAT` và `WEAPON`, nên mục tiêu "Vũ khí/Mèo" khớp với mọi món có `WEAPON` hoặc `CAT`.
- **Ô Sao ngoài lưới (D3):** Ô Sao xoay cùng món. Ô Sao rơi ra ngoài lưới `7 hàng × 9 cột` hoặc rơi vào ô **khóa** bị bỏ qua (không sáng, không tính liên kết).
- **Đá Quý (A2):** Mỗi Đá Quý (`GEM`) khai báo sẵn 4 ô Sao trực giao (trên/dưới/trái/phải) trong catalog và đi qua đúng cơ chế ô Sao chung (không có nhánh logic riêng). Hiệu ứng tính **1 lần cho mỗi cặp (món đích, loại tag)**: món đích có cả `WEAPON` và `ARMOR` nhận cả hiệu ứng Tấn công lẫn Phòng thủ, mỗi loại đúng 1 lần, dù chạm bao nhiêu cạnh.

### 2.3. Hệ thống Ghép Công Thức (Recipe Crafting)
- Đặt **2 món nguyên liệu** cạnh nhau (chạm ít nhất 1 cạnh ngang/dọc) trong Balo → hệ thống vẽ **tia nối**:
  - **Tia Vàng kim:** Cặp **sẽ được dung hợp** ngay sau Battle Phase theo quy tắc giải xung đột bên dưới.
  - **Tia Xanh dương:** Cặp kề cạnh hợp lệ theo công thức nhưng **không** được dung hợp: thua xung đột, đang bị **Lock**, hoặc không còn chỗ đặt món đích (Balo không vừa và Storage Box đã đầy 12 món).
- Người chơi có thể bấm vào tia nối để **Khóa (Lock)** cặp đó. Lock chỉ áp cho đúng **1 cặp (1 tia)** và không giữ riêng 2 món của cặp: món nào còn tia hợp lệ khác thì vẫn có thể được dung hợp qua tia đó. Muốn giữ 1 món khỏi mọi lần dung hợp thì khóa mọi tia chạm vào món đó.
- **Giải xung đột tất định (D2):**
  1. Liệt kê mọi cặp kề cạnh khớp công thức. "Món chính" là **Nguyên Liệu 1**, "món phụ" là **Nguyên Liệu 2**.
  2. Sắp các cặp theo `(y, x)` của anchor món chính, rồi theo thứ tự công thức trong mảng `catalog/recipes.json`, rồi theo `(y, x)` của anchor món phụ.
  3. Duyệt lần lượt (greedy): cặp có món chưa bị tiêu thụ, không bị Lock và có chỗ đặt món đích thì được dung hợp; mỗi món chỉ bị tiêu thụ tối đa **1 lần**.
  4. Chỉ ghép **1 lượt**: món vừa tạo ra không tham gia ghép tiếp trong cùng lượt (không ghép dây chuyền).
- **Đặt món đích (D2):** Món đích đặt tại **anchor và góc xoay của món chính** (dù món đích lớn hơn, ví dụ `1×1 → 2×1`). Nếu không vừa trong Balo thì đặt vào Storage Box; nếu Storage Box đã đầy thì cặp đó không dung hợp và tia chuyển Xanh.
- **Giá món đích:** Bằng tổng giá 2 nguyên liệu (ví dụ Beluga Tỉ Phú = `5g` + `4g` = `9g`). Đây là giá gốc dùng khi Bán.
- **Tự khám phá công thức (Phase 6.5, `3A`):** Công thức chưa khám phá ẩn nguyên liệu chưa sở hữu và món đích thành `???` trong Sổ Công Thức và Tooltip; khi người chơi nhấc 1 món lên, món đối tác trong Balo/Sọt phát sáng viền cộng hưởng (`craft-hint`) và hiện tia ghép dự kiến nét đứt khi ghost kề cạnh trực giao (mục 7.1).

### 2.4. Hệ thống 6 Độ Hiếm (Rarity) & Tỉ lệ Roll Shop theo Round (Chốt Phase 6.5)

Từ Phase 6.5, Pool **Túi** và Pool **Món** được tách riêng ở bước rút loại (`bagChancePermille`), đọc từ `shop` trong `catalog/rules.json`:

| Round | `bagChancePermille` | Túi (`COMMON : RARE`) | Món `COMMON` | Món `RARE` | Món `EPIC` | Món `LEGENDARY` | Món `GODLY` |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **1 – 2** | `220` (`22%`) | `90 : 10` | `82` | `18` | `0` | `0` | `0` |
| **3 – 4** | `200` (`20%`) | `80 : 20` | `58` | `34` | `8` | `0` | `0` |
| **5 – 7** | `160` (`16%`) | `70 : 30` | `40` | `38` | `19` | `3` | `0` |
| **8 – 11** | `120` (`12%`) | `60 : 40` | `26` | `35` | `29` | `8` | `2` |
| **12 – 18** | `80` (`8%`) | `55 : 45` | `16` | `30` | `36` | `13` | `5` |

*(Độ hiếm thứ 6: **`UNIQUE`** — chỉ nhận từ Subclass Relic ở Round 5 hoặc một số Công thức Thần Thoại).*

### 2.5. Kinh tế Shop
- **Pool:** món (`catalog/items.json`) và Túi (`catalog/bags.json`) có `shopEligible: true` và `classPool` là `ALL` hoặc Class của Run.
- **Bucket độ hiếm rỗng:** Bucket độ hiếm không còn món/túi nào trong Pool của loại vừa rút bị bỏ; tỉ lệ được chia lại trên các bucket còn lại theo trọng số của bảng mục 2.4. Nếu Pool Túi hết túi chưa thuộc `E`, ô đó tự rơi sang Pool Món.
- **Roll (chốt Phase 6.5 — `5A`):** Khi `shop.freeRolls > 0`, Roll trừ `0g`, giảm `freeRolls` đi `1` và **không** tăng `paidShopRolls`. Khi `freeRolls = 0`, Roll trừ `shop.rollCost = min(cap, base + paidShopRolls × step)` (`2g, 3g, 4g, 5g, 6g` từ `economy.rollCost`) và tăng `paidShopRolls += 1`; thiếu Vàng trả `422 NOT_ENOUGH_GOLD` và giữ nguyên state. `paidShopRolls` reset về `0` khi sang Round mới.
- **Seed Shop (`DRAWS_PER_SLOT = 4`, chốt Phase 6.5):** Lần mở Shop đầu Round dùng `SeededRng(subSeed(1, round, 0))` (mục 1.3); lần Roll thứ `k` trong Round (`k` đếm từ `1`, gộp cả Roll miễn phí và Roll trả tiền) dùng `SeededRng(subSeed(1, round, k))`. Roll miễn phí chỉ đổi giá và không tăng `paidShopRolls`, không đổi seed hay thứ tự rút. Các ô được roll lại (mọi ô không Reserve, kể cả ô đã mua) xử lý theo `slotIndex` tăng dần, mỗi ô rút đúng **4 lần** theo thứ tự, với tập loại trừ `E` của luật "Không trùng món":
  1. **Loại (`kindDraw`):** `draw mod 1000 < bagChancePermille(round)` và còn ít nhất 1 Túi ngoài `E` → rút từ Pool Túi; ngược lại → rút từ Pool Món.
  2. **Độ hiếm (`rarityDraw`):** `draw mod W'`, với `W'` = tổng trọng số các bucket thuộc loại vừa chọn còn ít nhất 1 mã không thuộc `E`, duyệt theo thứ tự `Rarity`.
  3. **Mã (`codeDraw`):** `draw mod m'` trên `m'` mã của bucket đó không thuộc `E`, theo thứ tự catalog (`items.json` hoặc `bags.json`).
  4. **On Sale (`saleDraw`):** `draw mod 1000 < min(onSaleCapPermille, baseOnSalePermille + onSaleBonus)` (`baseOnSalePermille = 100`, `onSaleCapPermille = 400`, tức trần `40%`) và mục có `onSaleEligible` khác `false` (`PIGGY_BANK` có `onSaleEligible: false` vẫn rút lần thứ 4 để giữ thứ tự rút nhưng luôn `onSale: false`).
- **Không trùng món (Phase 5 V1, giữ nguyên ở Phase 6.5):** sau lần mở Shop đầu Round và sau mỗi Roll, 5 ô có `itemCode` đôi một khác nhau, tính cả ô Reserve. Tập loại trừ `E` bắt đầu từ các ô Reserve và nạp thêm mã vừa rút sau mỗi ô; nếu cả 2 pool đều cạn (`W' = 0`), ô để trống nhưng vẫn rút đủ 4 lần để không lệch seed các ô sau.
- **Tăng tỉ lệ On Sale (`SHOP_ROLL`):** Mỗi lần Shop roll (lần mở Shop đầu Round và mỗi lần Roll), `onSaleBonus` = tổng `permille` của mọi action `ON_SALE_CHANCE_BONUS` trong effect `SHOP_ROLL` có condition đạt, của các món và Túi đang nằm trong lưới lúc roll. Bonus cộng tuyến tính theo điểm phần trăm, **chặn ở `onSaleCapPermille = 400` (`40%`)**, và áp như nhau cho mọi ô được roll lại trong lần đó; ô Reserve giữ nguyên `onSale`. Ví dụ: `1` `Cỏ 4 Lá` (`permille 100`) đưa ngưỡng từ `100` lên `200` (`20%`); `3+` cái chặn ở `400` (`40%`).
- **Giá On Sale:** `floor(price × 500 / 1000)`. `ShopOffer.price` là giá phải trả.
- **Bán:** hoàn `floor(price × sellRefundPermille / 1000)` trên giá gốc `price` trong catalog (mục 2.3), mặc định `sellRefundPermille = 500`; Túi không khai báo trường này nên hoàn theo mặc định. Mua lúc On Sale không đổi tiền hoàn.
- **Ô đã mua:** để trống tới lần Roll hoặc Round sau. Mua ô đang Reserve thì bỏ Reserve của ô đó.
- **Reserve:** ô Reserve giữ nguyên món qua Roll và qua Round. Reserve ô trống trả `422 SHOP_SLOT_EMPTY` và giữ nguyên state. Vì vậy không ô nào vừa Reserve vừa trống.
- **`SHOP_START`:** chạy mỗi lần mở Shop của một Round, sau khi cộng thu nhập Round (`base + interest + streak`, mục 1.2).
- **`SHOP_END`:** chạy lúc FIGHT, trước khi chụp ghost snapshot (mục 1.3).
- `SHOP_START`, `SHOP_END`, `SHOP_ROLL` và action `GOLD`, `ON_SALE_CHANCE_BONUS` chỉ chạy cho món và Túi trong lưới (Storage Box không tạo vàng, mục 2.1). Condition xét như mục 6.3.

---

## Phần 3: 4 Đại Sư Mèo (Classes) & 12 Chuyển Chức (Subclasses)

Mỗi Run bắt đầu bằng việc chọn **1 trong 4 Class**. Class quyết định **Túi khởi đầu**, **2–3 món khởi đầu**, và **Pool đồ độc quyền** xuất hiện trong Shop. Đến **Round 5**, chọn **1 trong 3 Subclass Relic (`1×1`, `UNIQUE`, `0g`)** để định hình lối chơi từ giữa Run trở đi. Danh sách Subclass nằm ở `catalog/subclasses.json`; Relic là món trong `catalog/items.json`, DSL từng Relic ở Phụ lục C. Hiệu ứng Relic đến hoàn toàn từ data, engine không có nhánh theo mã Subclass.

### 3.1. Tổ Lái (`CHAOS`) — *Tốc đánh, Bạo kích, Cháy (Burn) & Nổ sát thương*
- **Túi khởi đầu:** **Túi Bô Độ (`2×2`)** — Món đặt bên trong tăng `+10%` tốc độ kích hoạt.
- **Đồ khởi đầu:** `Pop Cat` (`1×2`) + `Dép Tổ Ong` (`1×2`).
- **3 Subclasses (Round 5):**
  1. **Vua Bão Đêm (Drift King):** Mỗi `3.5s` nhận `2 Haste`; mỗi món ở ô `★` tăng `+15%` tốc độ kích hoạt, và mỗi lần một món ở ô `★` kích hoạt theo Cooldown, Relic gây thêm `2` sát thương.
  2. **Pháo Thủ Đường Phố (Pyro Cat):** Mọi đòn Crit áp thêm `2 Burn`; mỗi `5 Burn` trên địch tăng `+18%` sát thương cho toàn bộ Vũ khí/Mèo.
  3. **Xăng Pha Nhớt (Nitro Chaos):** Giảm `25%` tiêu hao Stamina cho Vũ khí ở ô `★`; mỗi `4.0s` kích hoạt quá tải `+40%` tốc độ trong `3s` cho 1 món ngẫu nhiên.

### 3.2. Tư Bản (`RICH`) — *Khiên (Block), Vàng, May mắn (Luck) & Phản đòn (Thorns)*
- **Túi khởi đầu:** **Vali Tiền Mặt (`2×2`)** — Đầu mỗi Shop Phase tặng `+1 Vàng` nếu chứa từ 2 món trở lên; đầu trận tặng `6 Block`.
- **Đồ khởi đầu:** `Beluga` (`1×1`) + `Cỏ 4 Lá` (`1×1`), thứ tự `starterItems` là `BELUGA`, `FOUR_LEAF_CLOVER`. Cả hai nằm trong Vali (mục 2.1), nên Run `RICH` mới có `+1g` từ Vali ở `SHOP_START` Round 1.
- **3 Subclasses (Round 5):**
  1. **Cá Mập Phố Wall (Shark Tycoon):** Đầu trận nhận `3 Block` cho mỗi `2g` đang giữ (`1.5 ×` Vàng, Vàng lẻ làm tròn xuống tới bậc `2g`; tối đa `45 Block`; BOT có `goldHeld = 0` nên nhận `0`, mục 1.3); mỗi `4.0s` nhận `2 Luck`.
  2. **Ông Trùm Bảo Kê (Godfather):** Mỗi khi tổng Block nhận được trong trận vượt thêm 1 mốc `10` (`10, 20, 30...`), tự nhận `1 Thorns` và bắn `3` sát thương vào địch.
  3. **Tỉ Phú Kim Cương (Gem Mogul):** Các Đá Quý & Phụ kiện ở ô `★` tăng `+100%` hiệu lực; đầu trận, sau mọi hiệu ứng `BATTLE_START` của cả 2 bên, đánh cắp `30% Block` của địch về mình.

### 3.3. Trầm Cảm (`EMO`) — *Độc (Poison), Hồi máu (Regen), Hút máu (Vampirism), Mù (Blind) & Fatigue*
- **Túi khởi đầu:** **Túi Đựng Nước Mắt (`2×2`)** — Mỗi `4.0s` áp `1 Poison` lên địch và hồi `2 HP` cho bản thân.
- **Đồ khởi đầu:** `Banana Cat` (`1×2`) + `Khẩu Trang Y Tế` (`1×1`).
- **3 Subclasses (Round 5):**
  1. **Chúa Tể Ưu Tư (Abyssal Cry):** Độc (`Poison`) trên địch gây sát thương nhanh hơn `15%` (`1.7s/lần` thay vì `2.0s`); lần đầu địch đạt `15+ Poison` trong trận, tự động áp `3 Blind`.
  2. **Ma Cà Rồng Khuya (Night Owl):** Đầu trận nhận `4 Vampirism`; mỗi `3 Vampirism` bạn đang có tăng `+1` sát thương cho mọi đòn đánh Vũ khí/Mèo.
  3. **Bất Tử Trầm Luân (Fatigue Monarch):** Khi vào giai đoạn **Fatigue (tick `fatigue.startTick`, mục 6.1 Bước 5)**, bạn chịu ít hơn `50%` sát thương Fatigue, đồng thời nhận ngay `6 Regen` và `18 Block`.

### 3.4. Chế Đạo (`TECH`) — *Cường hóa (Empower), Lạnh (Cold), Combo Ô Sao (`★`) & Đồ Ăn/Thức Uống*
- **Túi khởi đầu:** **Balo Cáp Sạc (`2×2`)** — Đầu trận nhận `2 Empower`; các món trong túi nhận hiệu ứng từ ô `★` mạnh hơn `+30%`.
- **Đồ khởi đầu:** `Huh Cat` (`1×1`) + `Cá Khô` (`1×1`) + `Chổi Lông Gà` (`1×2`).
- **3 Subclasses (Round 5):**
  1. **Kiến Trúc Sư Quá Xung (Overclocker):** Toàn bộ Đồ ăn & Mèo kích hoạt nhanh hơn `+15%`; mỗi lần bất kỳ món nào của bạn kích hoạt theo Cooldown (kể cả lần kích hoạt lại của Dev Cat), nạp `1` năng lượng; mỗi `10` năng lượng bắn tia Laser `10` sát thương.
  2. **Hacker Mũ Mèo (Zero-Day Cat):** Đầu trận khóa (đóng băng Cooldown `2.0s`) món đắt tiền nhất của địch; mỗi `4.5s` đánh cắp `1` stack Buff ngẫu nhiên từ địch.
  3. **Kỹ Sư Cơ Khí (Mecha Forger):** Toàn bộ đồ chế tạo từ **Công thức (Crafted Items)** tăng `+25%` sát thương và `+25%` Block; đầu trận tạo `16 Block`.

---

## Phần 4: Hệ thống 11 Trạng thái (Buffs, Debuffs & Block)

Tất cả các phép tính sử dụng **số nguyên cố định (fixed-point integer)** trong Java để đảm bảo 100% deterministic.

| # | Trạng thái | Loại | Cơ chế chính xác trong Battle Engine |
| :-: | :--- | :---: | :--- |
| 1 | **`BLOCK`** | Giáp | Hấp thụ sát thương từ Vũ khí, Mèo, `BURN`, `THORNS`, Laser. **Không chặn** `POISON` và `FATIGUE`. |
| 2 | **`HASTE`** | Buff | Mỗi stack tăng **`+2%`** tốc độ Cooldown (**tách khỏi hồi Stamina** từ Phase 6.5 — `2A`). Hệ số tốc độ Hero với `COLD`: `clamp(1000 + 20·HASTE − 20·COLD, 250, 1750)` permille; tốc độ tổng của mỗi món chặn ở `2000` (`2.0×`). |
| 3 | **`EMPOWER`** | Buff | Mỗi stack cộng thẳng **`+1`** sát thương cho mọi đòn đánh từ Vũ khí/Mèo. |
| 4 | **`REGEN`** | Buff | Mỗi **`2.0s` (20 ticks)** hồi HP bằng đúng số stack `REGEN`, giảm bởi `BURN` (không vượt Max HP). Stack giữ nguyên sau mỗi lần tick. |
| 5 | **`LUCK`** | Buff | Mỗi stack tăng **`+5%`** độ chính xác (triệt tiêu `BLIND`) và **`+3%`** tỉ lệ Bạo kích (`Crit = 1.5× dmg`, làm tròn xuống). |
| 6 | **`VAMPIRISM`** | Buff | Khi đòn đánh Vũ khí/Mèo gây sát thương lên HP hoặc Block địch, hồi HP bằng `min(sát thương thực, stacks)`, giảm bởi `BURN`. Chạy trước `THORNS`. |
| 7 | **`THORNS`** | Buff | Khi bị đánh bởi Vũ khí/Mèo cận chiến, phản `min(sát thương nhận, stacks)` sát thương, trừ Block rồi HP của bên tấn công. Sát thương nhận = `blockAbsorbed + hpLost` của đòn đó. Sát thương phản không kích hoạt `VAMPIRISM` và không bị `THORNS` phản ngược. |
| 8 | **`POISON`** | Debuff | Mỗi **`2.0s` (20 ticks)** gây sát thương **xuyên Block** bằng đúng số stack `POISON`. Stack giữ nguyên sau mỗi lần tick. |
| 9 | **`BURN`** | Debuff | Mỗi **`1.5s` (15 ticks)** gây sát thương (bị chặn bởi Block) bằng số stack `BURN`, sau đó giảm `1` stack. Giảm hồi máu nhận vào: `healed = heal × max(0, 1000 − 30·BURN) / 1000`, làm tròn xuống (từ `34 BURN` hồi `0`). Áp cho `REGEN`, `VAMPIRISM` và action `HEAL`, trước khi chặn ở Max HP. |
| 10 | **`BLIND`** | Debuff | Mỗi stack giảm **`-5%`** độ chính xác của địch (tỉ lệ trúng tối thiểu `20%`). Từ Phase 6.5 (`2A`): mỗi khi đòn đánh bị **trượt (`isMissed: true`)** và bên đánh có `BLIND > 0`, tiêu hao **`1` stack `BLIND`** (`StatusChanged(BLIND, -1)`). |
| 11 | **`COLD`** | Debuff | Mỗi stack làm chậm **`-2%`** tốc độ Cooldown của địch (**tách khỏi hồi Stamina** từ Phase 6.5 — `2A`); kẹp chung với `HASTE` trên kết quả ròng (xem `HASTE`). |

**Vũ khí/Mèo:** `EMPOWER`, `VAMPIRISM`, `THORNS` chỉ áp cho đòn `DAMAGE` của món có tag `WEAPON` hoặc `CAT` (mục 2.2).

**Trạng thái ngoài enum (D5):** `StatusType` giữ đúng 11 giá trị trên. Các cơ chế sau là kiểu riêng, không phải stack status:
- **`DivineShield`:** Bộ đếm riêng của Hero (Nón Lá). Mỗi điểm chặn hoàn toàn 1 đòn `≥ 8` dmg trước khi trừ `BLOCK`. Thay đổi phát event `DivineShieldChanged`; đòn bị chặn ghi `divineShieldBroken: true` trong `AttackResolved`.
- **Đóng băng món (Stun):** Timer `FrozenUntilTick` gắn với từng món (Hacker Mũ Mèo). Món không cộng tiến trình Cooldown ở mọi tick `t < untilTick`. Phát event `ItemFrozen`.
- **Đóng băng hồi Stamina:** Timer `FrozenUntilTick` gắn với Hero (Pop Cat Băng Giá). Hero không hồi Stamina ở mọi tick `t < untilTick`. Phát event `StaminaFrozen`.
- **State nội bộ:** Năng lượng Overclocker và cờ hồi sinh 1 lần/trận là state riêng của Subclass/món, không xuất hiện như status.

---

## Phần 5: Kho 92 Món Đồ Hoàn Chỉnh (Full Roster + 30 Công Thức Ghép)

> **Quy ước bảng:** `Class`: `ALL` (dùng chung) hoặc độc quyền `CHAOS` / `RICH` / `EMO` / `TECH`. `CD`: Cooldown (giây); `—` là món không có Cooldown. `Sta`: Stamina tiêu hao mỗi đòn. Tổng **92 món cốt lõi** = `8` Túi mở rộng (ngoài `STARTER_BACKPACK`) + `54` Món gốc (`46` cũ + `8` Polyomino mới ở Phase 6.5) + `30` Món ghép (`26` cũ + `4` Polyomino mới), cùng `12` Subclass Relic (`catalog/items.json` có `96` mục).
>
> **Hiệu ứng kèm đòn:** Hiệu ứng lên địch đi kèm đòn đánh là `ON_HIT` và chỉ chạy khi đòn trúng. Hiệu ứng lên bản thân là `ON_COOLDOWN` và chạy mỗi lần món kích hoạt. Chi tiết ở mục 6.1, Bước 3.

### 5.1. Túi Mở Rộng (Bags — 8 loại)

| # | Tên Túi | Shape | Giá | Rarity | Class | Hiệu ứng nội tại |
| :-: | :--- | :---: | :-: | :---: | :---: | :--- |
| 1 | **Túi Da Thường** | `2×2` | `4g` | `COMMON` | `ALL` | Mở thêm 4 ô Balo. |
| 2 | **Túi Dài Ba Lô** | `1×3` | `4g` | `COMMON` | `ALL` | Mở thêm 3 ô dọc/ngang, tiện nhét vũ khí dài. |
| 3 | **Túi Đai Lưng** | `1×2` | `3g` | `COMMON` | `ALL` | Mở thêm 2 ô, `+0.5 Stamina` mỗi 5 giây. |
| 4 | **Túi Tăng Tốc** | `1×2` | `5g` | `RARE` | `ALL` | Món bên trong tăng `+10%` tốc độ kích hoạt. |
| 5 | **Túi Bô Độ** | `2×2` | `6g` | `RARE` | `CHAOS` | Món bên trong tăng `+10%` tốc độ; đầu trận tặng `1 Haste`. |
| 6 | **Vali Tiền Mặt** | `2×2` | `6g` | `RARE` | `RICH` | Đầu Shop tặng `+1g` (nếu chứa ≥ 2 món, `BAG_ITEM_COUNT_AT_LEAST 2`); đầu trận tặng `6 Block`. |
| 7 | **Túi Đựng Nước Mắt** | `2×2` | `6g` | `RARE` | `EMO` | Mỗi `4.0s` áp `1 Poison` và hồi `2 HP`. |
| 8 | **Balo Cáp Sạc** | `2×2` | `6g` | `RARE` | `TECH` | Đầu trận tặng `2 Empower`; ô `★` trong túi mạnh thêm `+30%`. |

### 5.2. Mèo Chiến & Vũ Khí Meme (Cats & Weapons — 18 loại gốc)

| # | Tên Mèo / Vũ Khí | Shape | Giá | Rarity | Class | CD / Sta | Hiệu ứng & Ô Sao (`★`) |
| :-: | :--- | :---: | :-: | :---: | :---: | :---: | :--- |
| 9 | **Pop Cat** | `1×2` | `4g` | `COMMON` | `CHAOS` | `2.0s / 0.8` | Bắn `3–5` dmg (tầm xa). Mỗi Đồ ăn ở `★` tăng `+10%` tốc độ. |
| 10 | **Banana Cat** | `1×2` | `4g` | `COMMON` | `EMO` | `2.8s / 0.0` | Khóc lụt sàn: hồi `3 HP`, áp `1 Poison` lên địch. |
| 11 | **Huh Cat** | `1×1` | `4g` | `COMMON` | `TECH` | `3.6s / 0.0` | "Hả?" áp `1 Blind` + `1 Cold` lên địch; xóa `1` Buff địch. |
| 12 | **Beluga** | `1×1` | `5g` | `COMMON` | `RICH` | `3.2s / 0.5` | Mèo gây sát thương nên mang tag `CAT` + `WEAPON` (A1). Mỗi lần kích hoạt (`3.2s`, `0.5 Sta`): đánh cận chiến `5–7` dmg (`MELEE`), rồi nhận `2 Luck` và `3 Block` (`ON_COOLDOWN`, chạy cả khi đòn trượt); cuối Shop tặng `+1g`. |
| 13 | **Dép Tổ Ong** | `1×2` | `4g` | `COMMON` | `ALL` | `1.9s / 0.9` | Đánh cận chiến `4–6` dmg. Có `20%` tỉ lệ gây thêm `1 Blind`. |
| 14 | **Chổi Lông Gà** | `1×2` | `4g` | `COMMON` | `ALL` | `1.6s / 0.7` | Quất `3–4` dmg tốc độ cao; nhận `1 Haste` mỗi 2 lần đánh. |
| 15 | **Bongo Cat** | `2×1` | `6g` | `RARE` | `CHAOS` | `—` | Gõ bàn (nội tại, tính ở Tick `0`): cộng `+1` sát thương và `+10%` tốc độ cho món ở ô `★` (nhận Vũ khí/Mèo). |
| 16 | **Thumbs Up Cat** | `2×2` | `6g` | `RARE` | `EMO` | `3.0s / 0.0` | "Ổn mà": nhận `5 Block`, `2 Regen`; nếu HP < 50%, nhận gấp đôi. |
| 17 | **Dev Cat** | `2×1` | `7g` | `RARE` | `TECH` | `3.0s / 0.0` | Kích hoạt lại hiệu ứng 1 món ngẫu nhiên ở ô `★` (không tốn Stamina). |
| 18 | **Crying Cat** | `1×1` | `5g` | `RARE` | `EMO` | `2.4s / 0.5` | Ném nước mắt `3–4` dmg, áp `1 Poison` và `1 Blind`. |
| 19 | **Smudge Cat** | `1×2` | `6g` | `RARE` | `RICH` | `2.6s / 0.8` | Khịa địch `5–7` dmg; đánh trúng phá `5 Block` địch; nếu địch có `≥ 1 Block`, nhận `2 Thorns`. |
| 20 | **Phóng Lợn Pixel** | `1×3` | `7g` | `RARE` | `CHAOS` | `2.4s / 1.4` | Đâm `8–11` dmg; bỏ qua `50% Block` của địch. |
| 21 | **Mafia Cat** | `2×2` | `9g` | `EPIC` | `RICH` | `3.2s / 1.0` | Bắn `7–10` dmg; đầu trận tạo `14 Block`; cứ mỗi `10g` đang giữ cộng `+2` dmg. |
| 22 | **Maxwell Cat** | `2×2` | `9g` | `EPIC` | `CHAOS` | `2.8s / 0.0` | Xoay vòng phát nhạc: áp `3 Burn`, tăng `+15%` tốc độ cho các món ở `★`. |
| 23 | **El Gato** | `1×2` | `8g` | `EPIC` | `ALL` | `2.1s / 1.0` | Chém `6–9` dmg; đánh trúng kích hoạt `1 Vampirism` + `1 Luck`. |
| 24 | **Nyan Cat** | `2×1` | `11g` | `LEGENDARY` | `TECH` | `2.6s / 0.5` | Cầu vồng: tặng `1 Haste`, `2 Luck`, `2 Regen` và bắn `5` dmg Laser. |
| 25 | **Keyboard Cat** | `2×2` | `12g` | `LEGENDARY` | `TECH` | `3.0s / 0.0` | Chơi đàn: hồi `6 HP`, tặng `2 Empower` + `2 Haste`; khi bạn tụt xuống `0 HP` lần đầu, hồi sinh với `20% Max HP` (1 lần/trận). |
| 26 | **Gigachad Cat** | `2×2` | `14g` | `GODLY` | `ALL` | `2.6s / 1.5` | Đấm `12–15` dmg; miễn nhiễm `BLIND`, đầu trận nhận `3 Empower` + `14 Block`. |

### 5.3. Đồ Ăn & Thức Uống (Food & Drinks — 10 loại)
*(Mọi Đồ ăn kích hoạt theo Cooldown, không tốn Stamina; đặt 2 loại Đồ ăn khác nhau cạnh nhau tăng `+10%` tốc độ kích hoạt cho cả hai!)*

**Combo Đồ ăn (A3):** Đây là luật kề cạnh toàn cục khai báo trong catalog, không dùng ô `★`. "Cạnh nhau" là chạm ít nhất 1 cạnh ngang/dọc (kề trực giao, không tính chéo góc). Mỗi Đồ ăn nhận `+10%` tốc độ **1 lần cho mỗi `itemCode` Đồ ăn khác loại** đang kề nó; hai bản sao cùng `itemCode` không tính.

| # | Tên Món Ăn | Shape | Giá | Rarity | Class | CD | Hiệu ứng |
| :-: | :--- | :---: | :-: | :---: | :---: | :-: | :--- |
| 27 | **Cá Khô** | `1×1` | `3g` | `COMMON` | `ALL` | `5.0s` | Tặng `1 Empower` và hồi `2 HP`. |
| 28 | **Trà Sữa Full Topping** | `1×2` | `5g` | `COMMON` | `ALL` | `4.0s` | Hồi `4 HP`, tặng `1 Regen` và `+0.6 Stamina`. |
| 29 | **Ớt Chỉ Thiên** | `1×1` | `4g` | `COMMON` | `CHAOS` | `3.0s` | Áp `2 Burn` lên địch và tặng `1 Haste` cho bản thân. |
| 30 | **Mì Tôm Hảo Hảo** | `1×1` | `3g` | `COMMON` | `EMO` | `3.2s` | Hồi `3 HP`; nếu đang có `POISON` trên địch thì áp thêm `1 Poison`. |
| 31 | **Cà Phê Sữa Đá** | `1×2` | `6g` | `RARE` | `TECH` | `3.5s` | Hồi `+1.2 Stamina` và tặng `2 Haste`. |
| 32 | **Bánh Mì Chảo** | `2×1` | `6g` | `RARE` | `ALL` | `4.2s` | Tặng `2 Empower`, `4 Block` và hồi `3 HP`. |
| 33 | **Kem Chuối** | `1×1` | `4g` | `RARE` | `ALL` | `3.2s` | Áp `3 Cold` lên địch và hồi `2 HP`. |
| 34 | **Nước Tăng Lực Bò Húc** | `1×1` | `5g` | `RARE` | `CHAOS` | `3.8s` | Hồi `+1.0 Stamina`, tặng `2 Haste` và `1 Empower`. |
| 35 | **Sữa Chua Trân Châu** | `1×1` | `5g` | `EPIC` | `EMO` | `3.5s` | Xóa `2` Debuff ngẫu nhiên trên bản thân và nhận `2 Regen`. |
| 36 | **Phở Bò Tái Lăn** | `2×2` | `9g` | `EPIC` | `ALL` | `4.5s` | Hồi `8 HP`, `+1.2 Stamina`, tặng `2 Empower` + `2 Regen` + `2 Luck`. |

### 5.4. Giáp, Khiên & Phòng Thủ (Armor & Shields — 8 loại)

| # | Tên Giáp / Khiên | Shape | Giá | Rarity | Class | Cơ chế |
| :-: | :--- | :---: | :-: | :---: | :---: | :--- |
| 37 | **Mũ Bảo Hiểm** | `2×2` | `5g` | `COMMON` | `ALL` | Đầu trận nhận `16 Block`; giảm `25%` sát thương Bạo kích địch. |
| 38 | **Khẩu Trang Y Tế** | `1×1` | `3g` | `COMMON` | `ALL` | Đầu trận nhận `4 Block`; chặn `2` stack `POISON` hoặc `BLIND` đầu tiên. |
| 39 | **Khiên Nắp Nồi** | `2×2` | `6g` | `COMMON` | `ALL` | Khi bị đánh: `40%` tỉ lệ chặn `6` dmg và trừ `0.5 Stamina` của địch. |
| 40 | **Áo Giáp Bìa Carton** | `2×2` | `6g` | `RARE` | `ALL` | Đầu trận nhận `20 Block`; khi hết Block lần đầu, nhận `4 Thorns`. |
| 41 | **Kính Râm Ngầu Lòi** | `2×1` | `6g` | `RARE` | `RICH` | Kháng `50%` hiệu ứng `BLIND`; đầu trận nhận `3 Luck`. |
| 42 | **Gối Ôm Chống Sốc** | `1×2` | `5g` | `RARE` | `EMO` | Đầu trận nhận `10 Block` + `2 Regen`; mỗi `4.0s` nhận thêm `4 Block`. |
| 43 | **Áo Khoác Grab** | `2×2` | `8g` | `EPIC` | `CHAOS` | Đầu trận nhận `14 Block` + `3 Haste`; mỗi `3.5s` tăng `+1 Haste`. |
| 44 | **Nón Lá Thần Thánh** | `2×2` | `11g` | `LEGENDARY` | `ALL` | Đầu trận nhận `26 Block` + `1 Divine Shield` (chặn hoàn toàn 1 đòn lớn ≥ 8 dmg) + xóa `3` Debuff khi HP < 50%. |

### 5.5. Phụ Kiện, Đá Quý & Thánh Vật (Accessories & Gems — 10 loại)
*(4 viên Đá Quý `1×1` có hiệu ứng kép: gắn cạnh Vũ khí ở ô `★` cho hiệu ứng Tấn công; gắn cạnh Giáp ở ô `★` cho hiệu ứng Phòng thủ!)*

**Đá Quý (A2):** Mỗi Đá Quý khai báo 4 ô `★` trực giao `(0,-1)`, `(1,0)`, `(0,1)`, `(-1,0)` tương đối với ô của nó, với 2 nhóm hiệu ứng gắn theo tag đích (`WEAPON` → Tấn công, `ARMOR` → Phòng thủ). Mỗi nhóm áp đúng 1 lần cho mỗi món đích (xem mục 2.2).

| # | Tên Phụ kiện / Đá Quý | Shape | Giá | Rarity | Class | Hiệu ứng |
| :-: | :--- | :---: | :-: | :---: | :---: | :--- |
| 45 | **Bàn Phím Cơ** | `2×1` | `6g` | `RARE` | `ALL` | Vũ khí/Mèo ở `★` tăng `+2` dmg; khi bị đánh 4 lần, bắn `5` dmg phản đòn. |
| 46 | **Chuột Gaming RGB** | `1×1` | `5g` | `RARE` | `TECH` | Tăng `+15%` tỉ lệ Crit và `+10%` tốc độ cho món ở ô `★`. |
| 47 | **Pin Dự Phòng 20000mAh** | `1×2` | `6g` | `RARE` | `TECH` | Mỗi `3.0s` sạc `+0.8 Stamina` và cộng `+1` sát thương cho món ở ô `★`. |
| 48 | **Heo Đất Tiết Kiệm** | `2×1` | `4g` | `COMMON` | `RICH` | Đầu mỗi Shop Phase tặng `+1g` (+1g nữa nếu ở ô `★` có `≥ 3` món). Bán lại hoàn `100%` giá. Không bao giờ On Sale (`onSaleEligible: false`, mục 2.5). |
| 49 | **Cỏ 4 Lá** | `1×1` | `4g` | `COMMON` | `RICH` | Tag `ACCESSORY`, không có Cooldown, không có ô `★`. Đầu trận tặng `2 Luck`; khi nằm trong lưới, mỗi ô Shop được roll có thêm `+10` điểm phần trăm tỉ lệ On Sale (`SHOP_ROLL` → `ON_SALE_CHANCE_BONUS 100`: `10%` → `20%`, mục 2.5). Đồ khởi đầu của `RICH`. |
| 50 | **Loa Kẹo Kéo** | `2×2` | `8g` | `EPIC` | `CHAOS` | Mỗi `3.5s` gây `3` dmg xuyên giáp và áp `2 Blind` lên địch. |
| 51 | **Đá Ruby Cháy** | `1×1` | `5g` | `RARE` | `ALL` | Cạnh Vũ khí: đánh trúng áp `1 Burn`. Cạnh Giáp: mỗi `4s` hồi `3 HP`. |
| 52 | **Đá Emerald Độc** | `1×1` | `5g` | `RARE` | `ALL` | Cạnh Vũ khí: đánh trúng áp `1 Poison`. Cạnh Giáp: giảm `20%` Poison nhận vào. |
| 53 | **Đá Sapphire Lạnh** | `1×1` | `5g` | `RARE` | `ALL` | Cạnh Vũ khí: đánh trúng áp `2 Cold`. Cạnh Giáp: mỗi `3.5s` nhận `4 Block`. |
| 54 | **Đá Topaz Tốc Độ** | `1×1` | `5g` | `RARE` | `ALL` | Cạnh Vũ khí: tăng `+15%` tốc độ. Cạnh Giáp: giảm `20%` sát thương Bạo kích nhận vào (`INCOMING_CRIT_REDUCTION 200`, cùng kỳ vọng với "`20%` né đòn Crit" mà không thêm lần rút, Phụ lục B). |

---

### 5.6. 8 Món Gốc Polyomino Phi Chữ Nhật Mới (Phase 6.5 — #81 → #88)

| # | Tên Món (`ItemCode`) | Hình khối (bbox) | Giá | Rarity | Class | CD / Sta | Hiệu ứng & Ô Sao (`★`) |
| :-: | :--- | :---: | :-: | :---: | :---: | :---: | :--- |
| 81 | **Dép Lào Boomerang** (`BOOMERANG_SANDAL`) | `L-3` (`2×2`) | `6g` | `RARE` | `ALL` | `2.4s / 0.9` | Ném `5–7` dmg (`RANGED`); đánh trúng `35%`: `1 Blind` + `1 Cold`. `1 ★` góc lõm (`WEAPON`/`CAT`): `+15%` Crit. |
| 82 | **Mâm Bánh Chưng Dưa Hành** (`BANH_CHUNG_TRIO`) | `L-3` (`2×2`) | `6g` | `RARE` | `ALL` | `4.2s / 0.0` | Hồi `6 HP`, `+5 Block`, `+0.7 Sta`. `1 ★` góc lõm (`CAT`/`WEAPON`): giảm `15%` tiêu hao Stamina. |
| 83 | **Trụ Cào Móng Chữ T** (`CAT_TREE_TOWER`) | `T-4` (`3×2`) | `11g` | `LEGENDARY` | `EMO` | `—` | Đầu trận `+18 Block`; mỗi `3.5s` `+1 Regen`, `+3 Block`. `4 ★` (`CAT`): `+15%` tốc độ, `+2` dmg. |
| 84 | **Rào Chắn Phố Đi Bộ** (`STREET_BARRICADE_Z`) | `Z-4` (`3×2`) | `11g` | `LEGENDARY` | `RICH` | `—` | Đầu trận `+24 Block`, `+3 Thorns`; bị đánh cận chiến `30%`: chặn `6` dmg + `1 Thorns`. `2 ★` (`ARMOR`/`ACCESSORY`): `+25%` Block tạo ra. |
| 85 | **Bo Mạch Câu Dây Đồng** (`OVERCLOCK_CIRCUIT_Z`) | `S-4` (`3×2`) | `8g` | `EPIC` | `TECH` | `—` | Mỗi `4.0s` `+0.7 Sta` + áp `1 Cold`. `4 ★` (`WEAPON`/`CAT`/`FOOD`): `+15%` tốc độ. |
| 86 | **Pô Độ Ống Khói Chữ L** (`SCOOTER_EXHAUST_L`) | `L-4` (`2×3`) | `11g` | `LEGENDARY` | `CHAOS` | `2.5s / 1.2` | Bắn `9–12` dmg (`RANGED`, Laser) + `1 Haste`; đánh trúng `3 Burn`. `2 ★` (`WEAPON`/`CAT`): `+2` dmg, `+10%` tốc độ. |
| 87 | **Khám Thờ Mèo Thần Tài** (`FORTUNE_CAT_SHRINE_U`) | `U-5` (`3×2`) | `9g` | `EPIC` | `ALL` | `—` | Đầu trận `+12 Block`, `+2 Luck`. `1 ★` lòng chữ U: `+40%` hiệu lực và `+20%` tốc độ cho món nằm lọt lòng. |
| 88 | **Nồi Lẩu Thái Siêu To** (`HOTPOT_FIVE_TOPPING_PLUS`) | `Plus +` (`3×3`) | `14g` | `GODLY` | `ALL` | `3.6s / 0.0` | Hồi `10 HP`, `+1.2 Sta`, `+2 Regen`, `+2 Empower`, áp `2 Burn`. `4 ★` góc chéo (`FOOD`/`CAT`/`WEAPON`): `+15%` tốc độ cho chính nó mỗi sao khớp và `+15%` tốc độ cho 4 góc. |

### 5.7. 30 Công Thức Ghép Đồ Huyền Thoại (Recipes — 30 Crafted Items)

Đặt 2 món nguyên liệu cạnh nhau trong Balo qua 1 trận đấu để dung hợp thành các món **Epic / Legendary / Godly / Unique** sau. Giá món đích bằng tổng giá 2 nguyên liệu (mục 2.3).

| # | Món Sau Khi Ghép (Crafted) | Nguyên Liệu 1 + Nguyên Liệu 2 | Shape | Rarity | Hiệu ứng đột phá |
| :-: | :--- | :--- | :---: | :---: | :--- |
| 55 | **Pop Cat Phun Lửa** | `Pop Cat` + `Ớt Chỉ Thiên` | `1×2` | `EPIC` | `1.8s / 0.8`: Bắn `6–8` dmg + áp `3 Burn`; mỗi `★` Đồ ăn tăng `+15%` tốc độ. |
| 56 | **Pop Cat Băng Giá** | `Pop Cat` + `Kem Chuối` | `1×2` | `EPIC` | `1.9s / 0.8`: Bắn `5–7` dmg + áp `3 Cold`; đóng băng hồi Stamina địch `0.7s`; khôi phục `4 ★` Đồ ăn (`+10%` tốc độ/sao). |
| 57 | **Dép Tổ Ong Huyền Thoại** | `Dép Tổ Ong` + `Đá Topaz Tốc Độ` | `1×2` | `EPIC` | `1.7s / 0.9`: Đánh `6–8` dmg + `2 Blind`; không bao giờ trượt. |
| 58 | **Dép Tổ Ong Lửa Thiêng** | `Dép Tổ Ong` + `Đá Ruby Cháy` | `1×2` | `EPIC` | `1.8s / 0.9`: Đánh `7–10` dmg + `3 Burn`; đốt `2 Block` của địch mỗi đòn. |
| 59 | **Chổi Lông Gà Điện Quang** | `Chổi Lông Gà` + `Pin Dự Phòng` | `1×2` | `EPIC` | `1.4s / 0.7`: Quất `5–6` dmg; mỗi `2` đòn tặng `1 Haste`. |
| 60 | **Anh Hùng Bàn Phím** | `Crying Cat` + `Bàn Phím Cơ` | `2×1` | `LEGENDARY` | `2.2s / 0.7`: Gõ phím `7–10` dmg + `2 Poison` + `2 Blind`; mỗi `2` đòn nhận phản `6` dmg. |
| 61 | **Dev Cat Full-Stack** | `Dev Cat` + `Cà Phê Sữa Đá` | `2×1` | `LEGENDARY` | `3.0s / 0.0`: Kích hoạt lại 2 món ở `★`, hồi `+0.8 Stamina` và tặng `1 Haste`. |
| 62 | **Banana Cat Độc Hoàng** | `Banana Cat` + `Đá Emerald Độc` | `1×2` | `EPIC` | `2.4s / 0.0`: Khóc độc áp `4 Poison`, hồi `5 HP` và tặng `1 Regen`. |
| 63 | **Thumbs Up Bất Bại** | `Thumbs Up Cat` + `Sữa Chua Trân Châu` | `2×2` | `LEGENDARY` | `2.6s / 0.0`: Nhận `9 Block`, `3 Regen`, xóa `2` Debuff; HP < 50% kích hoạt gấp đôi. |
| 64 | **Bongo Cat DJ Quẩy** | `Bongo Cat` + `Loa Kẹo Kéo` | `2×2` | `LEGENDARY` | `2.6s / 0.6`: Buff `+1 Empower`, `+20%` tốc độ cho `8 ★`, đồng thời gây `5` dmg + `2 Blind`. |
| 65 | **Beluga Tỉ Phú** | `Beluga` + `Heo Đất Tiết Kiệm` | `2×1` | `EPIC` | `3.0s / 0.6` (`CAT`, `WEAPON`): Đánh `9–12` dmg + `3 Luck` + `6 Block`; đầu Shop tặng `+2g`. |
| 66 | **Mafia Bố Già** | `Mafia Cat` + `Kính Râm Ngầu Lòi` | `2×2` | `GODLY` | `2.8s / 1.1`: Bắn `10–14` dmg (`+2` dmg mỗi `10g` đang giữ), kháng `100% Blind`, đầu trận nhận `24 Block` + `5 Luck`. |
| 67 | **Maxwell Nổ Vũ Trụ** | `Maxwell Cat` + `Nước Tăng Lực Bò Húc` | `2×2` | `GODLY` | `2.6s / 0.0` (`CAT`): Áp `4 Burn`, buff `+20%` tốc độ toàn `8 ★`, sau `10s` phát nổ `20` dmg. |
| 68 | **El Gato Ma Cà Rồng** | `El Gato` + `Đá Ruby Cháy` | `1×2` | `LEGENDARY` | `2.1s / 1.1`: Chém `8–11` dmg; đánh trúng kích hoạt `2 Vampirism` + `2 Burn`. |
| 69 | **Phóng Lợn Độc Dược** | `Phóng Lợn Pixel` + `Đá Emerald Độc` | `1×3` | `LEGENDARY` | `2.2s / 1.3`: Đâm `12–16` dmg xuyên `60% Block` + áp `4 Poison`. |
| 70 | **Cà Phê Trân Châu Hoàng Gia** | `Cà Phê Sữa Đá` + `Trà Sữa Full Topping` | `1×2` | `LEGENDARY` | `3.4s`: Hồi `+1.4 Stamina`, `4 HP`, tặng `2 Haste` + `1 Regen`. |
| 71 | **Bánh Mì Siêu Cay** | `Bánh Mì Chảo` + `Ớt Chỉ Thiên` | `2×1` | `EPIC` | `3.5s`: Tặng `3 Empower`, `6 Block`, áp `3 Burn` lên địch. |
| 72 | **Mì Tôm Phở Đặc Biệt** | `Mì Tôm Hảo Hảo` + `Phở Bò Tái Lăn` | `2×2` | `GODLY` | `3.8s`: Hồi `14 HP`, `+1.8 Stamina`, tặng `3 Empower`, `3 Regen`, `3 Luck`, `2 Poison` lên địch. |
| 73 | **Mũ Bảo Hiểm Gai Nhọn** | `Mũ Bảo Hiểm` + `Áo Giáp Bìa Carton` | `2×2` | `EPIC` | Đầu trận nhận `34 Block` + `5 Thorns`; giảm `40%` sát thương Crit. |
| 74 | **Khiên Nắp Nồi Băng Giá** | `Khiên Nắp Nồi` + `Đá Sapphire Lạnh` | `2×2` | `EPIC` | `50%` chặn `9` dmg, áp `2 Cold` và trừ `0.7 Stamina` của địch khi bị đánh. |
| 75 | **Áo Khoác Grab Siêu Tốc** | `Áo Khoác Grab` + `Đá Topaz Tốc Độ` | `2×2` | `LEGENDARY` | Đầu trận nhận `22 Block` + `6 Haste`; cứ `3.0s` tăng `+2 Haste`. |
| 76 | **Nón Lá Bất Tử** | `Nón Lá Thần Thánh` + `Cỏ 4 Lá` | `2×2` | `GODLY` | Đầu trận `38 Block` + `5 Luck` + `2 Divine Shield`; HP < 50% hồi `22 HP` & xóa hết Debuff. |
| 77 | **Gaming Gear Thần Thánh** | `Bàn Phím Cơ` + `Chuột Gaming RGB` | `2×1` | `LEGENDARY` | Món ở `★` tăng `+4` dmg, `+25%` Crit, `+20%` tốc độ; phản `8` dmg mỗi 3 đòn nhận. |
| 78 | **Huh Cat Hack Não** | `Huh Cat` + `Khẩu Trang Y Tế` | `1×1` | `EPIC` | `3.2s`: Áp `3 Blind` + `2 Cold`, xóa `1` Buff địch và nhận `4 Block`. |
| 79 | **Nyan Cat Thiên Hà** | `Nyan Cat` + `Phở Bò Tái Lăn` | `2×2` | `GODLY` | `2.4s / 0.8`: Tặng `2 Haste`, `3 Luck`, `2 Regen`, `1 Empower`, hồi `6 HP` và bắn `10` dmg Laser. |
| 80 | **Gigachad Tối Thượng** | `Gigachad Cat` + `Keyboard Cat` | `2×2` | `UNIQUE` | `2.5s / 1.6`: Đấm `18–24` dmg không thể né, `5 Empower`, `24 Block`, hồi sinh `35% HP` 1 lần/trận. |
| 89 | **Dép Hồi Quy Thần Long** (`DRAGON_BOOMERANG_SANDAL`) | `Dép Lào Boomerang` + `Đá Topaz Tốc Độ` | `L-3` (`2×2`) | `EPIC` | `2.0s / 1.0`: Ném `8–11` dmg không thể né; đánh trúng `2 Blind` + `1 Cold`. `1 ★` góc lõm: `+25%` Crit, `+15%` tốc độ. |
| 90 | **Mâm Cỗ Tết Đầy Đủ** (`TET_FEAST_PLATTER_T`) | `Mâm Bánh Chưng Dưa Hành` + `Bánh Mì Chảo` | `T-4` (`3×2`) | `LEGENDARY` | `3.8s / 0.0`: Hồi `9 HP`, `+10 Block`, `+1.2 Sta`, `+2 Empower`, `+1 Regen`. `2 ★` hốc lõm: giảm `20%` Stamina, `+10%` tốc độ. |
| 91 | **Đại Bác Pô Lửa Đua Đêm** (`NITRO_EXHAUST_BAZOOKA_L`) | `Pô Độ Ống Khói Chữ L` + `Nước Tăng Lực Bò Húc` | `L-4` (`2×3`) | `GODLY` | `2.3s / 1.4`: Bắn `13–17` dmg (Laser, xuyên `40%` Block) + `2 Haste`; đánh trúng `5 Burn`. `2 ★`: `+3` dmg, `+20%` tốc độ. |
| 92 | **Lẩu Cung Đình Thập Cẩm** (`ROYAL_GOLDEN_HOTPOT_PLUS`) | `Nồi Lẩu Thái Siêu To` + `Phở Bò Tái Lăn` | `Plus +` (`3×3`) | `UNIQUE` | `3.2s / 0.0`: Hồi `16 HP`, `+1.8 Sta`, `+3 Regen`, `+3 Empower`, `+2 Luck`, xóa `1` Debuff bản thân. `4 ★` góc chéo: `+20%` tốc độ cho chính nó mỗi sao khớp, `+20%` tốc độ cho 4 góc và `+2` dmg cho `WEAPON`/`CAT` ở 4 góc. |

---

## Phần 6: Đặc tả Java Deterministic Tick Battle Engine (`backend/battle-engine`)

### 6.1. Chu trình Tick Cố Định (`TICK_MS = 100ms`, `MAX_TICKS = 600`)
Mọi phép tính dùng số nguyên (`int`/`long`), mọi ngẫu nhiên lấy từ `SeededRng(battleSeed)`.

1. **Tick `0` (`START_OF_BATTLE`):**
   - Tính ma trận liên kết **Ô Sao (`★`)** và hiệu ứng **Túi (Bags)** của cả 2 Balo.
   - Kích hoạt toàn bộ hiệu ứng đầu trận (Giáp, Vali Tiền, Subclass, Hacker Stun...) theo thứ tự: tung đồng xu chọn bên đi trước bằng lần rút `SeededRng` đầu tiên (bit `0` bằng `0` → `LEFT` đi trước, ngược lại `RIGHT`), trong cùng Balo quét từ trên xuống dưới, trái sang phải `(y, x)`. `PASSIVE` được tính trước, cùng ma trận Ô Sao; Túi và món quét chung (mục 6.3).
2. **Mỗi Tick `t = 1 .. 600` (`0.1s` → `60.0s`):**
   - **Bước 1 — Hồi Stamina (chốt Phase 6.5 — `2A`):** `stamina += 100` (milli-stamina, trần `5000`) khi không bị `StaminaFrozen`, **không** nhân theo `HASTE`/`COLD`. Action `STAMINA` cộng riêng (mục 6.3).
   - **Bước 2 — Tiến trình Cooldown (chốt Phase 6.5):** Mỗi món có `CD > 0` (không bị Stun) cộng `progress += 100 * combinedSpeed / 1000`, với `combinedSpeed = clamp(itemSpeedPermille × heroSpeedPermille / 1000, 250, 2000)` (`heroSpeedPermille ∈ [250, 1750]`). Mỗi phép chia làm tròn xuống.
   - **Bước 3 — Kích hoạt Món Sẵn Sàng:** Các món có `progress >= cooldownMs` kích hoạt theo thứ tự `(y, x)`:
     - Kiểm tra Stamina → nếu thiếu: chỉ phát `OutOfStamina` (không phát `ItemTriggered`, không tăng bộ đếm kích hoạt của món, không trừ Stamina), lùi `progress -= 700ms` (Phase 6.5); món tự thử lại khi `progress` lại đạt `cooldownMs`.
     - Kiểm tra Độ chính xác (`100% + 5%*Luck - 5%*Blind`, sàn `20%`) → nếu trượt: phát `AttackResolved` với `isMissed: true`, `isCrit: false`, `rawDamage: 0` (không có event `AttackMissed` riêng, N1); nếu bên đánh có `BLIND > 0`, tiêu hao `1` stack `BLIND` và phát `StatusChanged(tick, side, BLIND, -1, newTotal, Optional.empty())` (Phase 6.5, `2A`).
     - **`rawDamage`:** sát thương rút trong khoảng của món cộng mọi bonus phẳng (`DAMAGE_BONUS` qua ô `★`/Đá Quý và `EMPOWER`), trước Crit `×1.5` và trước `Divine Shield`/`Block`.
     - Tính Crit (`3%*Luck + itemCritBonus`, `rawDamage × 1.5` làm tròn xuống, rồi `INCOMING_CRIT_REDUCTION`) → `ON_HIT_TAKEN` của bên bị đánh (`REDUCE_INCOMING_DAMAGE`) → trừ `Divine Shield` → trừ `Block` (trừ phần bị `ignoreBlockPermille` bỏ qua) → trừ `HP` → kích hoạt `Vampirism` rồi `Thorns`. Công thức từng bước ở mục 6.3. Effect `ON_HIT`, kể cả của Đá Quý cạnh Vũ khí, chạy theo thứ tự D1 bên dưới.
     - **Hiệu ứng kèm đòn:** Hiệu ứng lên địch đi kèm đòn đánh là `ON_HIT`. Ví dụ: Dép Tổ Ong (`20%` gây `1 Blind`), Pop Cat Phun Lửa (`3 Burn`), Dép Tổ Ong Lửa Thiêng (`3 Burn`, đốt `2 Block`). Hiệu ứng kèm đòn chỉ chạy khi đòn trúng. Đòn trượt (`isMissed: true`) bỏ qua mọi effect `ON_HIT` của món đó. Hiệu ứng lên bản thân (nhận Block, Luck, hồi HP/Stamina, Haste "mỗi đòn") là `ON_COOLDOWN`. Hiệu ứng `ON_COOLDOWN` chạy mỗi lần món kích hoạt, dù đòn trúng hay trượt. Mô tả ghi rõ "đánh trúng" (ví dụ El Gato) vẫn là `ON_HIT`.
   - **Bước 4 — Status Ticks:**
     - `t % 15 == 0`: Xử lý `BURN` (gây dmg lên Block/HP, giảm `1` stack).
     - `t % 20 == 0` (hoặc `t % (intervalMs / 100) == 0` khi bên kia có action `ENEMY_STATUS_TICK_INTERVAL` cho `POISON`, mục 6.3): Xử lý `POISON` (xuyên Block, giữ nguyên stack).
     - `t % 20 == 0`: Xử lý `REGEN` (hồi HP, giảm bởi `BURN`, giữ nguyên stack).
   - **Bước 5 — Fatigue (`t >= fatigue.startTick`, số lấy từ `catalog/rules.json`; Phase 6.5 chốt `210`, tức `21.0s`):**
     - Ở mọi tick `t >= fatigue.startTick` có `(t - fatigue.startTick) mod 10 = 0` (cứ `10 ticks` = `1.0s`), cả 2 Hero chịu sát thương **Fatigue xuyên Block** tăng dần: `1, 2, 3, 4...` (`base = (t - fatigue.startTick) / 10 + 1`; Hero có action `FATIGUE_DAMAGE_REDUCTION` chịu `floor(base × (1000 − R) / 1000)`, mục 6.3). Trigger `ON_FATIGUE_START` chạy ở tick `fatigue.startTick`.
   - **Bước 6 — Kiểm tra Kết thúc:**
     - Nếu 1 Hero về `0 HP` → kiểm tra hồi sinh (action `REVIVE`, ví dụ `Keyboard Cat` / `Gigachad Tối Thượng`). Nếu vẫn `0 HP` → kết thúc trận (`winner` = `LEFT` / `RIGHT` / `DRAW`).

**Thứ tự xử lý trong 1 tick (D1, bắt buộc cho engine và Replay):**
- **Bên đi trước:** Bên thắng tung xu ở Tick `0` luôn xử lý trước trong Bước 3 ở **mọi** tick; trong mỗi bên, các món quét theo `(y, x)` của anchor.
- **Tối đa 1 lần/tick:** Với mỗi món, trigger `ON_COOLDOWN` (và `EVERY_MS`) kích hoạt tối đa **1 lần** mỗi tick, kể cả khi `HASTE` cao; `ON_HIT_TAKEN` chạy theo từng đòn nhận vào (có thể nhiều lần trong 1 tick). Phần dư được giữ: `progress -= cooldownMs` (không reset về `0`).
- **Thứ tự event trong 1 lần kích hoạt:** `ItemTriggered` trước, sau đó event của từng action theo đúng thứ tự action khai báo trong catalog. Effect của chính món chạy trước; effect mà món khác cấp qua ô `★` chạy sau, theo `(y, x)` anchor của món nguồn, mỗi effect giữ thứ tự action trong catalog của món nguồn.
- **Status:** Bên đi trước chạy đủ `BURN → POISON → REGEN` của mình (theo chu kỳ ở Bước 4), rồi mới tới bên kia. Áp cả khi nhiều status trùng tick (ví dụ `t = 60`, hoặc `BURN` và `POISON` cùng chu kỳ `15` khi bên kia có `ENEMY_STATUS_TICK_INTERVAL` `POISON` `1500`).
- **Không hồi máu từ `0 HP`:** Hero đang ở `0 HP` (kể cả khi vừa về `0` trước đó trong cùng tick, do Bước 3 hoặc do `BURN`/`POISON` của chính nó) không được hồi từ nguồn nào: `REGEN` tới lượt thì bị bỏ qua (không phát `StatusTicked`), `VAMPIRISM` và action `HEAL` hồi `0`; lượng hồi ghi nhận là `0`. Chỉ hồi sinh ở Bước 6 được đưa Hero từ `0 HP` lên trên `0`.
- **HP sàn ở `0`:** HP không bao giờ âm. `hpLost`, `damageDealt` và sát thương Fatigue chỉ tính phần HP thực sự bị trừ (phần vượt quá HP còn lại không được tính).
- **Chỉ kiểm tra chết ở Bước 6:** HP có thể về `0` giữa tick mà trận vẫn chạy hết tick đó. Ở Bước 6: chỉ 1 bên `0 HP` → bên kia thắng; cả hai `0 HP` trong cùng tick → `DRAW`.
- **Hết giờ:** Kết thúc tick `600` mà chưa ai về `0 HP` → `DRAW`.

**`SeededRng` (hợp đồng determinism):**
- Bộ sinh SplitMix64 64-bit thuần (không dùng `java.util.*`), khởi tạo từ `battleSeed`. Mọi output được đọc như số nguyên không dấu 64-bit để tránh lệch dấu.
- Lần rút đầu tiên là tung xu ở Tick `0`.
- Mỗi đòn đã qua kiểm tra Stamina luôn rút đúng **3 lần** theo thứ tự cố định `accuracy → crit → damage`, kể cả khi tỉ lệ là `0` hoặc `1000` permille và kể cả khi đòn trượt (khi trượt, 2 giá trị sau bị bỏ, `isCrit: false`, `rawDamage: 0`).
- Thứ tự rút này thuộc hợp đồng determinism và được khóa bởi các trận golden; đổi thứ tự là đổi hợp đồng.
- **Ánh xạ giá trị:** Một lần rút `draw` đổi sang `[0, n)` bằng phần dư không dấu `Long.remainderUnsigned(draw, n)` (ghi tắt `draw mod n`). Trúng khi `draw mod 1000 < hitPermille`; Crit khi `draw mod 1000 < critPermille`; sát thương `= min + draw mod (max - min + 1)`. Độ lệch modulo khoảng `10⁻¹⁶` và được chấp nhận.

### 6.2. Hợp đồng `BattleEvent` (Java `sealed interface` → JSON → Angular)
- `BattleStarted(tick = 0, seed, firstSide, leftHero, rightHero, leftGrid, rightGrid)` *(`firstSide` = bên thắng tung xu, D1)*
- `ItemTriggered(tick, side, itemInstanceId, itemCode, targetSide, triggeredStarCount, milliStaminaAfter)` *(`targetSide` = bên địch nếu effect được kích hoạt có ít nhất 1 action nhắm địch (`DAMAGE`, `APPLY_STATUS`, `DESTROY_ENEMY_BLOCK`, `DRAIN_ENEMY_STAMINA`, `FREEZE_ITEM`, `FREEZE_STAMINA`, `STEAL_STATUS`, `STEAL_BLOCK`, `CLEANSE` với `from: ENEMY`), ngược lại = `side`; món vừa nhắm địch vừa tự buff lấy bên địch. `triggeredStarCount` `0..8` = số liên kết Sao từ món kích hoạt: số món đích khác nhau nằm trên các ô `★` đang sáng của nó, món lớn chạm nhiều ô `★` chỉ tính 1 (mục 2.2); bằng số liên kết của món trong ma trận Ô Sao ở Tick `0` và số mà `STAR_TARGET_COUNT_AT_LEAST` đếm. `milliStaminaAfter` = Stamina của Hero `side` lúc phát event: với `ON_COOLDOWN` là sau khi trả Stamina (mục 6.3); trigger khác không tốn Stamina nên là Stamina đang có)*
- `AttackResolved(tick, side, itemInstanceId, rawDamage, isCrit, isMissed, divineShieldBroken, blockAbsorbed, hpLost, vampirismHealed, thornsReflected, thornsBlockAbsorbed, thornsHpLost)` *(`side` = bên tấn công; `blockAbsorbed`, `hpLost` trừ ở bên bị đánh; `vampirismHealed`, `thornsBlockAbsorbed`, `thornsHpLost` tính ở bên tấn công)*
- `OutOfStamina(tick, side, itemInstanceId, milliStamina)` *(`milliStamina` = Stamina của Hero lúc kiểm tra, luôn nhỏ hơn `staminaCostMilli` của món)*
- `StatusChanged(tick, side, statusType, delta, newTotal, sourceItemId?)` *(phát khi `GAIN_STATUS`, `APPLY_STATUS`, khi `BURN` giảm `1` stack sau mỗi lần tick (ngay sau `StatusTicked` tương ứng), khi `BLIND` tiêu hao `1` stack do đòn trượt `isMissed: true` (Phase 6.5, `2A`), khi `CLEANSE` xóa stack và khi `DESTROY_ENEMY_BLOCK` trừ Block. Không phát khi `delta` bằng `0` (ví dụ `APPLY_STATUS` bị chặn hết). Không phát khi Block bị đòn hoặc `BURN` trừ; phần đó đã nằm trong `AttackResolved.blockAbsorbed` / `StatusTicked.blockAbsorbed`)*
- `StatusTicked(tick, side, statusType, amount, blockAbsorbed, hpLost, hpHealed)` *(`amount` = số stack của status lúc tick: `BURN` lấy trước khi giảm stack, là sát thương trước Block; `REGEN` là lượng hồi trước giảm bởi `BURN` và trước chặn Max HP. Số thực tế nằm ở `blockAbsorbed` / `hpLost` / `hpHealed`)*
- `HeroHealed(tick, side, sourceItemId, amount, hpHealed)` *(mỗi action `HEAL`; `amount` là lượng của action, `hpHealed` là lượng thực hồi)*
- `StaminaChanged(tick, side, delta, newTotal, sourceItemId)` *(action `STAMINA` và `DRAIN_ENEMY_STAMINA` khi Stamina thực đổi; hồi Stamina mỗi tick và Stamina trả khi kích hoạt không phát event)*
- `FatigueTicked(tick, leftDamage, rightDamage)`
- `HeroRevived(tick, side, sourceItemId, restoredHp)`
- `BattleEnded(tick, winner, totalTicks, leftFinal, rightFinal, combatStatsSummary)` *(`winner` = `LEFT` / `RIGHT` / `DRAW`; `leftFinal` / `rightFinal` = `hp`, `block`, `milliStamina` của từng Hero sau Bước 6 của tick cuối, tức sau hồi sinh nếu có)*
- `DivineShieldChanged(tick, side, delta, newTotal)` *(D5)*
- `ItemFrozen(tick, side, itemInstanceId, untilTick)` *(D5)*
- `StaminaFrozen(tick, side, untilTick)` *(D5)*

Đòn trượt dùng `AttackResolved` với `isMissed: true`; không có event `AttackMissed` (N1).

`vampirismHealed` và `hpHealed` ghi số HP thực sự được hồi (sau giảm bởi `BURN` và chặn ở Max HP). `thornsReflected` ghi sát thương `THORNS` phản trước khi trừ Block của bên tấn công. `thornsBlockAbsorbed` và `thornsHpLost` ghi phần Block và HP bên tấn công thực mất vì sát thương phản đó (HP sàn `0`), nên `thornsBlockAbsorbed + thornsHpLost = min(thornsReflected, Block + HP của bên tấn công)`. Đòn không có `THORNS` phản ghi cả hai bằng `0`.

**State Hero trong Replay:** Client dựng HP, Block và Stamina của 2 Hero từ `events`, không chạy lại luật trận.
- **HP:** bắt đầu ở `maxHp` của `BattleStarted`. Trừ `hpLost` (`AttackResolved` ở bên bị đánh, `StatusTicked`), `thornsHpLost` (bên tấn công), `FatigueTicked.leftDamage` / `rightDamage`. Cộng `HeroHealed.hpHealed`, `StatusTicked.hpHealed`, `vampirismHealed` (bên tấn công). `HeroRevived` đặt HP bằng `restoredHp`.
- **Block:** bắt đầu ở `0`. `StatusChanged` của `BLOCK` đặt Block bằng `newTotal`. Trừ `blockAbsorbed` (`AttackResolved` ở bên bị đánh, `StatusTicked`) và `thornsBlockAbsorbed` (bên tấn công).
- **Stamina:** các mốc chính xác là Tick `0` = `5000`, `ItemTriggered.milliStaminaAfter`, `OutOfStamina.milliStamina`, `StaminaChanged.newTotal` và `BattleEnded.leftFinal` / `rightFinal`. Nhiều mốc trong cùng tick lấy mốc phát sau cùng. Giữa 2 mốc liên tiếp của cùng Hero, client nội suy tuyến tính theo tick, làm tròn xuống. Hồi Stamina mỗi tick không phát event, nên thanh giữa 2 mốc chỉ là hình gần đúng; tại mỗi mốc nó khớp engine.
- Cộng dồn hết `events` cho đúng `leftFinal` / `rightFinal` (`hp`, `block`).

**Kết quả trận phía `game-server`:** người chơi gửi yêu cầu luôn là `LEFT`, nên `game-server` map `winner` `LEFT` → `WIN`, `RIGHT` → `LOSS`, `DRAW` → `DRAW`, rồi cập nhật Run (Cúp, Tim, trạng thái) và trả `outcome`, `trophyDelta`, `heartsRemaining`, `runStatus` trong `BattleReplay`.

Schema JSON chính thức của 14 event nằm trong `docs/API_CONTRACT.yaml`.

*(Trường `combatStatsSummary` tổng hợp sẵn tổng sát thương vào HP (`damageDealt`, theo luật HP sàn ở `0`), tổng Block, tổng hồi máu của **từng món đồ** để Angular hiển thị bảng **Combat Log Breakdown** sau trận!)*

**`combatStatsSummary.left` / `right`:** Mỗi bên liệt kê mọi món đang đặt trong lưới Balo của bên đó, sắp theo `(y, x)` của anchor (hàng trước, cột sau). Món trong Storage Box không tham chiến nên không có mặt.

**Ghi công theo món:** Kết quả của một action ghi cho món khai báo effect đó; effect Đá Quý cấp qua ô `★` ghi cho Đá Quý. `triggers` đếm số `ItemTriggered` của món. `damageDealt` cộng `hpLost` từ action `DAMAGE` của món. `blockGained` cộng Block mà action `GAIN_STATUS BLOCK` của món thực sự tạo ra. `hpHealed` cộng `HeroHealed.hpHealed` từ action `HEAL` của món và `vampirismHealed` từ các đòn của nó. Sát thương và hồi máu từ status tick (`BURN`, `POISON`, `REGEN`) và sát thương phản `THORNS` không ghi cho món nào. Túi không có mặt trong `combatStatsSummary`, nên kết quả từ effect của Túi không ghi cho ai.

### 6.3. Effect DSL trong trận (đủ bộ)
Mục này chốt cách engine chạy mọi Trigger, Condition và Action của `catalog/schema/effect.schema.json`: bộ MVP ở Phụ lục A, 25 món gốc + 2 Túi Phase 5 ở Phụ lục B, 20 món ghép và 12 Relic ở Phụ lục C. `SHOP_START`, `SHOP_END`, `SHOP_ROLL`, `GOLD` và `ON_SALE_CHANCE_BONUS` không chạy trong trận; thời điểm chạy ở Shop Phase nằm ở mục 2.5.

**Action hợp lệ dưới `PASSIVE`:** `SPEED_MODIFIER`, `DAMAGE_BONUS`, `CRIT_BONUS`, `STAR_EFFECT_AMPLIFY`, `INCOMING_CRIT_REDUCTION`, `NEGATE_INCOMING_STATUS`, `REDUCE_INCOMING_STATUS`, `REVIVE`, `DAMAGE_AMPLIFY`, `STATUS_GAIN_AMPLIFY`, `EFFECT_AMPLIFY`, `STAMINA_COST_REDUCTION`, `FATIGUE_DAMAGE_REDUCTION`, `ENEMY_STATUS_TICK_INTERVAL`. Parser từ chối action khác dưới `PASSIVE` và `PASSIVE` có `conditions`. `REVIVE` và 6 action từ `DAMAGE_AMPLIFY` tới `ENEMY_STATUS_TICK_INTERVAL` chỉ hợp lệ dưới `PASSIVE`; dưới trigger khác parser từ chối.

**Parser chặn vòng lặp:** `DAMAGE` dưới `ON_CRIT`, `RETRIGGER` dưới `ON_OWN_ITEM_TRIGGERED`, và action tạo Block (`GAIN_STATUS BLOCK`, `STEAL_BLOCK`) dưới `ON_BLOCK_GAINED` bị từ chối. `RANDOM_OWN_ITEM` chỉ hợp lệ cho `SPEED_MODIFIER` dưới trigger khác `PASSIVE`.

**Mục tiêu (`target` của action sửa món):** `THIS_ITEM` (chính món), `STAR_TARGETS` (liên kết Sao), `BAG_CONTENTS` (món thuộc Túi), `OWN_ITEMS` (mọi món của Hero sở hữu trong lưới, gồm chính nguồn; không gồm Túi), `OWN_CRAFTED_ITEMS` (các `OWN_ITEMS` có mã là `result` của 1 công thức trong `catalog/recipes.json`; không có cờ riêng trên món), `RANDOM_OWN_ITEM` (rút 1 lần `SeededRng`, chỉ số `draw mod n` trên các `OWN_ITEMS` có `cooldownMs` theo `(y, x)` anchor; `n = 0` thì không rút, không làm gì). `targetTags` (nếu có) chỉ giữ món mang ít nhất 1 tag trong danh sách, lọc trước lần rút. Hiệu ứng nhắm `OWN_ITEMS` / `OWN_CRAFTED_ITEMS` / `RANDOM_OWN_ITEM` không đi qua ô `★`, nên `STAR_EFFECT_AMPLIFY` không áp.

**Hệ số theo stack (`perStatusStacks`):** `DAMAGE_BONUS` và `DAMAGE_AMPLIFY` có thể mang `perStatusStacks { hero, status, stacks }`: giá trị nhân với `floor(stack của status trên hero / stacks)`, đọc lại ở bước 2 của mỗi đòn, nên đổi trong trận dù action nằm dưới `PASSIVE`. Mỗi action mang tối đa 1 trong `perStarMatch`, `perGoldHeld`, `perStatusStacks`.

**Nguồn và thứ tự quét:**
- Nguồn effect là món và Túi đang nằm trong lưới. Mỗi bên quét nguồn theo `(y, x)` anchor; Túi đứng trước món khi trùng anchor. Thứ tự này dùng ở Tick `0`, Bước 3 và mọi chỗ nhiều nguồn cùng phản ứng.
- Một món **thuộc** Túi phủ ô anchor của nó (dùng cho `BAG_CONTENTS` và `BAG_ITEM_COUNT_AT_LEAST`).
- Effect có `starTag` được cấp 1 lần cho mỗi món đích mang tag đó (A2); các món đích theo `(y, x)` anchor. Trong effect có `starTag`, action có `target` `STAR_TARGETS` chỉ nhắm đúng món đích được cấp (không nhắm mọi món ở ô `★` của nguồn); `THIS_ITEM` và `BAG_CONTENTS` dưới `starTag` bị parser từ chối. Ví dụ `TOPAZ_GEM` cạnh 1 Vũ khí và 1 Giáp chỉ tăng tốc Vũ khí đó.
- `INCOMING_CRIT_REDUCTION`, `NEGATE_INCOMING_STATUS`, `REDUCE_INCOMING_STATUS` áp cho Hero sở hữu nguồn.

**Lần kích hoạt:**
- Mỗi lần kích hoạt phát đúng 1 `ItemTriggered` của nguồn, rồi tới event của các action. Túi dùng `bagInstanceId`, `bagCode` và `triggeredStarCount = 0`. `PASSIVE` và `ON_HIT` không tự phát `ItemTriggered`.
- `ON_COOLDOWN`: phát `ItemTriggered` ngay sau khi trả Stamina, rồi chạy theo D1: effect `ON_COOLDOWN` và `ON_HIT` của chính món theo thứ tự catalog, sau đó effect hai loại này được cấp qua `★`. Effect `ON_HIT` chỉ chạy khi action `DAMAGE` của món trong lần kích hoạt này không trượt.
- Trigger khác: xét condition của các effect cùng trigger theo thứ tự catalog. Có ít nhất 1 effect đạt thì phát `ItemTriggered` rồi chạy action của các effect đạt. Không effect nào đạt thì không phát gì.
- Condition được xét theo thứ tự khai báo khi tới effect, dừng ở condition sai đầu tiên.
- `targetSide` tính tĩnh trên mọi effect của trigger đó ở nguồn, không xét condition. Với `ON_COOLDOWN`, tính cả effect `ON_HIT` và effect cấp qua `★`.

| Trigger | Khi chạy |
| :--- | :--- |
| `PASSIVE` | Tính 1 lần ở Tick `0` cùng ma trận Ô Sao, trước mọi `BATTLE_START`, giữ nguyên cả trận. Không phát event. |
| `BATTLE_START` | Tick `0` sau `PASSIVE`: bên đi trước quét hết nguồn, rồi tới bên kia. |
| `ON_COOLDOWN` | Bước 3 (mục 6.1). |
| `EVERY_MS` | Bước 3, ở mọi tick `t ≥ 1` có `t mod (intervalMs / 100) = 0`. Đếm từ Tick `0`, không chịu tốc độ món hay Hero. Nguồn có cả `ON_COOLDOWN` sẵn sàng thì `ON_COOLDOWN` chạy trước. Với `starTag`, nguồn kích hoạt 1 lần rồi chạy action cho từng món đích; không có món đích thì không kích hoạt. |
| `ON_HIT` | Trong lần kích hoạt `ON_COOLDOWN` (xem trên). |
| `ON_HIT_TAKEN` | Mỗi đòn `DAMAGE` không trượt của địch (`meleeOnly` chỉ tính `MELEE`), ở bước 4 của chuỗi đòn. Các nguồn của bên bị đánh chạy theo thứ tự quét; event của chúng phát ngay trước `AttackResolved` của đòn. |
| `ON_BLOCK_DEPLETED_FIRST` | 1 lần/trận, lần đầu `BLOCK` của Hero từ `> 0` về `0` (bị đòn hấp thụ, `BURN`, `DESTROY_ENEMY_BLOCK`). Chạy ngay sau event gây ra: `AttackResolved`, `StatusChanged` giảm stack của `BURN`, hoặc `StatusChanged` của `DESTROY_ENEMY_BLOCK`. Sau 1 đòn, bên bị đánh chạy trước, rồi tới bên tấn công nếu `THORNS` làm cạn Block của nó. |
| `ON_HP_BELOW` | 1 lần/trận cho mỗi effect, lần đầu HP của Hero sở hữu thỏa `hp × 1000 < maxHp × permille`. Xét ngay sau mỗi event làm giảm HP đó (`AttackResolved` gồm `thornsHpLost`, `StatusTicked`, `FatigueTicked`), sau `ON_BLOCK_DEPLETED_FIRST` của cùng event; bên bị đánh trước bên tấn công, với `FatigueTicked` thì bên đi trước trước. Hero ở `0 HP` vẫn chạy (`HEAL` hồi `0`, mục 6.1). |
| `ON_FATIGUE_START` | 1 lần, ở Bước 5 của tick `fatigue.startTick`, trước `FatigueTicked` của tick đó: bên đi trước quét hết nguồn, rồi tới bên kia. |
| `AFTER_BATTLE_START` | Tick `0`, sau mọi `BATTLE_START` của cả 2 bên: bên đi trước quét hết nguồn, rồi tới bên kia. Dùng khi hiệu ứng đầu trận cần đọc state mà `BATTLE_START` của địch đã tạo (ví dụ `STEAL_BLOCK` của Gem Mogul không phụ thuộc tung xu). |
| `AT_MS` | 1 lần, ở Bước 3 của tick `atMs / 100`, cùng chỗ với `EVERY_MS` của nguồn (sau `ON_COOLDOWN` và `EVERY_MS` của nguồn trong tick đó). Không chịu tốc độ món hay Hero. |
| `ON_CRIT` | Sau mỗi `AttackResolved` có `isCrit: true` mà bên tấn công là Hero sở hữu, từ bất kỳ nguồn nào (món, Túi, đòn phản, đòn ngoài `ON_COOLDOWN`), sau `ON_BLOCK_DEPLETED_FIRST` và `ON_HP_BELOW` của event đó. |
| `ON_OWN_ITEM_TRIGGERED` | Ngay sau khi 1 lần kích hoạt `ON_COOLDOWN` (kể cả lần `RETRIGGER`) của món thuộc `scope` chạy xong, tức sau event cuối của các effect của lần kích hoạt đó. `scope` `STAR_TARGETS`: liên kết Sao của nguồn; `OWN_ITEMS`: mọi món của Hero sở hữu. Không tính chính nguồn, không tính `OutOfStamina`. Lần kích hoạt lồng (`RETRIGGER`) xong trước lần chứa nó. Nhiều nguồn cùng phản ứng theo thứ tự quét. `EVERY_NTH_TRIGGER` đếm số lần trigger này bắn cho nguồn (năng lượng Overclocker, D5). |
| `ON_BLOCK_GAINED` | Hero sở hữu cộng dồn Block nhận được trong trận: tổng `delta` của mọi `StatusChanged(BLOCK)` có `delta > 0` trên Hero đó. Ngay sau mỗi event như vậy, bắn `floor(sau / per) − floor(trước / per)` lần liền nhau, mỗi lần là 1 lần kích hoạt riêng (`ItemTriggered` riêng). |
| `ON_ENEMY_STATUS_AT_LEAST` | 1 lần/trận cho mỗi effect, lần đầu địch có `≥ atLeast` stack `status`; xét ngay sau mỗi `StatusChanged` làm tăng status đó trên địch. |

**Chuỗi đòn `DAMAGE`:**
1. Rút `accuracy → crit → damage` (mục 6.1). Trượt: phát `AttackResolved` với `isMissed: true` và dừng. `cannotMiss: true` vẫn rút đủ 3 lần nhưng luôn trúng. Ngưỡng Crit `critPermille = min(1000, 30 × LUCK + critBonusPermille của món + tổng CRIT_BONUS áp lên món)`.
2. `rawDamage` = sát thương rút + tổng `DAMAGE_BONUS` của món + `EMPOWER` (chỉ món `WEAPON`/`CAT`).
3. Crit: `d = floor(floor(rawDamage × 1500 / 1000) × (1000 − critReduction) / 1000)`, với `critReduction` = tổng `INCOMING_CRIT_REDUCTION` của bên bị đánh, kẹp `[0, 1000]`. Không Crit: `d = rawDamage`.
4. `ON_HIT_TAKEN` của bên bị đánh; `d = max(0, d − tổng REDUCE_INCOMING_DAMAGE đã chạy)`.
5. `Divine Shield` (D5) xét trên `d`: Hero bị đánh dùng charge được cấp sớm nhất có `minDamage ≤ d` (nếu có), `d = 0`, phát `DivineShieldChanged(−1)` trước `AttackResolved` và ghi `divineShieldBroken: true`. Không charge nào đủ điều kiện thì `d` giữ nguyên.
6. `usableBlock = floor(Block × (1000 − ignoreBlockPermille) / 1000)`, `blockAbsorbed = min(d, usableBlock)`, phần còn lại trừ HP (sàn `0`). Block bị bỏ qua giữ nguyên.
7. `VAMPIRISM` rồi `THORNS` (mục 4).
8. Thứ tự event: event `ON_HIT_TAKEN` → `DivineShieldChanged` (nếu có) → `AttackResolved` → `ON_BLOCK_DEPLETED_FIRST` → `ON_HP_BELOW` → `ON_CRIT` (nếu Crit) → effect tiếp theo của lần kích hoạt (gồm `ON_HIT`).

**`DAMAGE` ngoài `ON_COOLDOWN`** (`EVERY_MS`, `AT_MS`, `BATTLE_START`, `AFTER_BATTLE_START`, `ON_HIT_TAKEN`, `ON_BLOCK_DEPLETED_FIRST`, `ON_HP_BELOW`, `ON_FATIGUE_START`, `ON_OWN_ITEM_TRIGGERED`, `ON_BLOCK_GAINED`, `ON_ENEMY_STATUS_AT_LEAST`, và mọi `DAMAGE` của Túi): không kiểm tra hay trả Stamina, vẫn chạy đủ chuỗi đòn trên (3 lần rút), không chạy effect `ON_HIT`. `EMPOWER`, `VAMPIRISM`, `THORNS` chỉ áp khi nguồn là món `WEAPON`/`CAT`; Túi không bao giờ. Kết quả của Túi không ghi cho món nào (mục 6.2).
- **Đòn phản:** `DAMAGE` dưới `ON_HIT_TAKEN` chạy ngay tại chỗ của effect đó ở bước 4 của đòn đang nhận, là 1 chuỗi đòn đầy đủ của bên bị đánh nhắm bên tấn công, nên `AttackResolved` của đòn phản phát trước `AttackResolved` của đòn đang nhận. Đòn phản không kích hoạt `ON_HIT_TAKEN` của bên nhận nó, nên không có phản của phản.

| Action | Luật |
| :--- | :--- |
| `DAMAGE` | Chuỗi đòn ở trên. |
| `GAIN_STATUS` | Cộng stack cho Hero mình, phát `StatusChanged`. Không bị giảm hay chặn. Có `perGoldHeld` thì lượng cộng `= stacks × floor(goldHeld / perGoldHeld)` (mục 1.3), rồi chặn ở `maxStacks` nếu có; sau đó mới áp `STATUS_GAIN_AMPLIFY`. Lượng `0` thì không phát event. |
| `APPLY_STATUS` | Stack gửi sang địch thành `floor(stacks × (1000 − R) / 1000)`, với `R` = tổng `REDUCE_INCOMING_STATUS` của địch cho status đó, kẹp `[0, 1000]`. Phần còn lại trừ vào quỹ `NEGATE_INCOMING_STATUS` của địch theo thứ tự quét, rồi mới cộng. `StatusChanged` ghi phần thực cộng. |
| `HEAL` | Hồi Hero mình: giảm bởi `BURN`, chặn ở Max HP, `0` khi Hero ở `0 HP`. Phát `HeroHealed`. |
| `STAMINA` | Cộng Stamina Hero mình, trần `5000`, không nhân tốc độ. Phát `StaminaChanged` khi giá trị đổi. |
| `DRAIN_ENEMY_STAMINA` | Trừ `min(milliStamina, Stamina địch)`. Phát `StaminaChanged` cho địch khi phần trừ `> 0`. |
| `DESTROY_ENEMY_BLOCK` | Trừ `min(amount, Block địch)`, phát `StatusChanged(BLOCK, −phần trừ)` có `sourceItemId`. Không tính vào `blockAbsorbed`. |
| `CLEANSE` | Lặp `count` lượt: liệt kê status thuộc `kind` đang có stack trên Hero `from` theo thứ tự `StatusType`, rút 1 lần `SeededRng` lấy chỉ số `draw mod n`, xóa hết stack của status đó (`StatusChanged`). Hết status thì dừng, không rút. `ALL` xóa tất cả theo thứ tự `StatusType`, không rút. `BUFF` = `HASTE, EMPOWER, REGEN, LUCK, VAMPIRISM, THORNS`; `DEBUFF` = `POISON, BURN, BLIND, COLD`; `BLOCK` không thuộc loại nào. |
| `SPEED_MODIFIER` | `itemSpeedPermille = 1000 +` tổng permille của mọi `SPEED_MODIFIER` cục bộ áp lên món (ô `★`, Túi chứa món, Food Combo A3, `OWN_ITEMS`, `RANDOM_OWN_ITEM`), cộng tuyến tính. `perStarMatch` nhân với số liên kết Sao của món nguồn. Chỉ tác dụng lên món có `cooldownMs`; không ảnh hưởng hồi Stamina và `EVERY_MS`. `PASSIVE` giữ cả trận. Trigger khác chạy ở tick `t`: có `durationMs` thì áp ở Bước 2 của các tick `t+1 .. t + durationMs/100`, không có thì cộng dồn từ tick `t+1` tới hết trận. Mỗi lần chạy là 1 khoản riêng. |
| `DAMAGE_BONUS` | Cộng phẳng vào `rawDamage` của mọi action `DAMAGE` của món đích, không xét tag. `PASSIVE` có hiệu lực từ Tick `0`; trigger khác cộng dồn từ lúc chạy tới hết trận. Không phát event. `EMPOWER` khác ở chỗ là status toàn Hero và chỉ áp cho món `WEAPON`/`CAT`. Có `perGoldHeld` thì bonus `= amount × floor(goldHeld / perGoldHeld)`, `goldHeld` của bên sở hữu (mục 1.3). Có `perStatusStacks` thì bonus `= amount ×` hệ số của nó ở mỗi đòn. |
| `CRIT_BONUS` | Cộng `permille` vào ngưỡng Crit của món đích (bước 1 của chuỗi đòn). `perStarMatch` như `SPEED_MODIFIER`. Trigger khác `PASSIVE` cộng dồn tới hết trận. Không phát event. |
| `STAR_EFFECT_AMPLIFY` | Món đích nhân từng giá trị `amount` / `stacks` / `permille` / `milliStamina` nó nhận từ món khác qua ô `★` (action nhắm `STAR_TARGETS`, effect `starTag`) với `(1000 + A) / 1000`, làm tròn xuống từng giá trị; `A` = tổng permille các nguồn áp lên món. Không áp cho `perStarMatch` trên `THIS_ITEM`, Food Combo và hiệu ứng Túi. |
| `INCOMING_CRIT_REDUCTION` | Bước 3 của chuỗi đòn. Không đổi tỉ lệ Crit. |
| `REDUCE_INCOMING_DAMAGE` | Chỉ dưới `ON_HIT_TAKEN`, bước 4 của chuỗi đòn. |
| `NEGATE_INCOMING_STATUS` | Mỗi nguồn có quỹ `stacks` cho cả trận, dùng chung cho các status liệt kê (xem `APPLY_STATUS`). |
| `REDUCE_INCOMING_STATUS` | Xem `APPLY_STATUS`. `permille 1000` là miễn nhiễm status đó (ví dụ `GIGACHAD_CAT` với `BLIND`); status chỉ tới địch qua `APPLY_STATUS` nên không cần action miễn nhiễm riêng. |
| `DIVINE_SHIELD` | Cộng `charges` cho Hero mình, mỗi charge giữ `minDamage` của action; phát `DivineShieldChanged(+charges)`. Cách charge chặn đòn ở bước 5 của chuỗi đòn. |
| `FREEZE_ITEM` | Chọn 1 món có `cooldownMs` của địch: `MOST_EXPENSIVE_ENEMY_ITEM` lấy `price` catalog cao nhất, bằng nhau lấy `(y, x)` anchor nhỏ hơn; `RANDOM_ENEMY_ITEM` rút 1 lần, chỉ số `draw mod n` theo `(y, x)` anchor. Đặt `untilTick = min(MAX_TICKS + 1, max(hiện tại, t + durationMs/100))` (`MAX_TICKS + 1 = 601`: đóng băng tới hết trận, khớp `maximum: 601` của `ItemFrozen.untilTick` trong `docs/API_CONTRACT.yaml`), phát `ItemFrozen` với `untilTick` mới. Không có món nào thì không làm gì, không rút. |
| `FREEZE_STAMINA` | Đặt `untilTick = min(MAX_TICKS + 1, max(hiện tại, t + durationMs/100))` cho hồi Stamina Bước 1 của địch (cùng trần `601` với `StaminaFrozen.untilTick`), phát `StaminaFrozen`. Action `STAMINA` của địch vẫn cộng. |
| `STEAL_STATUS` | Lặp `stacks` lượt: liệt kê status `BUFF` đang có stack trên địch theo thứ tự `StatusType`, rút 1 lần lấy chỉ số `draw mod n`, chuyển `1` stack từ địch sang Hero mình (`StatusChanged` cho địch `−1` rồi cho mình `+1`). Địch hết Buff thì dừng, không rút. Không bị `REDUCE_INCOMING_STATUS` / `NEGATE_INCOMING_STATUS`. |
| `RETRIGGER` | Ứng viên là các món ở ô `★` của nguồn (liên kết Sao, khử trùng như mục 2.2) có `cooldownMs`, theo `(y, x)` anchor. Lặp `count` lượt: rút 1 lần, lấy ứng viên `draw mod n` rồi bỏ nó khỏi danh sách; hết ứng viên thì dừng, không rút. Mỗi món được chọn chạy ngay 1 lần kích hoạt `ON_COOLDOWN` đầy đủ (mục "Lần kích hoạt") nhưng không kiểm tra, không trả Stamina (`milliStaminaAfter` = Stamina đang có) và không đổi `progress` của nó. Lần kích hoạt đó đếm cho `EVERY_NTH_TRIGGER` và `triggers` như lần thường, và bỏ qua mọi action `RETRIGGER` của nó (không lặp vô hạn). Món bị đóng băng vẫn được chọn. |
| `REVIVE` | Chỉ dưới `PASSIVE`. Ở Bước 6, mỗi bên theo thứ tự D1: Hero ở `0 HP` có nguồn `REVIVE` chưa dùng thì dùng nguồn đầu tiên theo thứ tự quét, đặt `HP = max(1, floor(maxHp × hpPermille / 1000))`, phát `HeroRevived`. Mỗi nguồn 1 lần/trận. Kết thúc trận xét sau khi cả hai bên đã xét hồi sinh. |
| `DAMAGE_AMPLIFY` | Chỉ dưới `PASSIVE`. Bước 2 của chuỗi đòn: `rawDamage = floor((sát thương rút + DAMAGE_BONUS + EMPOWER) × (1000 + A) / 1000)` cho mọi action `DAMAGE` của món đích, `A` = tổng `permille` các nguồn, mỗi nguồn nhân hệ số `perStatusStacks` nếu có. Trước Crit. Không phát event. |
| `STATUS_GAIN_AMPLIFY` | Chỉ dưới `PASSIVE`. Mỗi `GAIN_STATUS` của status trong `statuses` mà món đích tự khai báo cộng `floor(stacks × (1000 + A) / 1000)`. |
| `EFFECT_AMPLIFY` | Chỉ dưới `PASSIVE`. Món đích **cho đi** mạnh hơn: mọi trường `min`, `max`, `amount`, `stacks`, `permille`, `milliStamina` của action trong effect do món đích khai báo (kể cả effect `starTag` nó cấp cho món khác) thành `floor(v × (1000 + A) / 1000)`, trước `STAR_EFFECT_AMPLIFY` của bên nhận và trước `perStarMatch`. Không đổi condition, trigger, `durationMs`, `count`, `charges`, `minDamage`, `hpPermille`, `ignoreBlockPermille`; các kẹp hiện có vẫn áp. Chỉ trong trận: `GOLD`, `ON_SALE_CHANCE_BONUS` không đổi. |
| `STAMINA_COST_REDUCTION` | Chỉ dưới `PASSIVE`. Stamina món đích kiểm tra và trả khi `ON_COOLDOWN` thành `floor(staminaCostMilli × (1000 − R) / 1000)`, `R` = tổng nguồn kẹp `[0, 1000]`. `OutOfStamina` so với chi phí đã giảm. |
| `FATIGUE_DAMAGE_REDUCTION` | Chỉ dưới `PASSIVE`. Sát thương Fatigue lên Hero sở hữu `= floor(base × (1000 − R) / 1000)` (mục 6.1 Bước 5), `R` = tổng nguồn kẹp `[0, 1000]`. `FatigueTicked` ghi phần HP thực mất. |
| `ENEMY_STATUS_TICK_INTERVAL` | Chỉ dưới `PASSIVE`. `status` (`POISON`) trên địch tick ở `t mod (intervalMs / 100) = 0` thay cho chu kỳ mục 4; nhiều nguồn thì `intervalMs` nhỏ nhất thắng. Thứ tự `BURN → POISON → REGEN` giữ nguyên. |
| `STEAL_BLOCK` | `n = floor(Block địch × permille / 1000)`; phát `StatusChanged(BLOCK, −n)` cho địch (có `sourceItemId`) rồi `StatusChanged(BLOCK, +n)` cho mình. `n = 0` thì không phát gì. Không tính vào `blockAbsorbed`, không bị giảm hay chặn. |

| Condition | Luật |
| :--- | :--- |
| `CHANCE` | 1 lần rút, đạt khi `draw mod 1000 < permille`. |
| `EVERY_NTH_TRIGGER` | `count` = số lần trigger của effect đã bắn cho món (món nguồn, hoặc món đích nếu có `starTag`), tính cả lần này và không phụ thuộc condition khác; đạt khi `count mod n = 0`. Với `ON_COOLDOWN`, `count` là số `ItemTriggered` của món. |
| `STAR_TARGET_COUNT_AT_LEAST` | Số liên kết Sao của món, bằng `triggeredStarCount`. |
| `BAG_ITEM_COUNT_AT_LEAST` | Số món thuộc Túi. |
| `HP_BELOW` | Đạt khi HP Hero mình thỏa `hp × 1000 < maxHp × permille` lúc xét. |
| `ENEMY_HAS_STATUS` | Đạt khi địch có `≥ atLeast` stack của `status` lúc xét. |
| `ENEMY_DEBUFF_COUNT_AT_LEAST` | Đạt khi tổng stack các status `DEBUFF` (`POISON, BURN, BLIND, COLD`) trên địch `≥ count`. "≥ 5 Debuff" của `SMUDGE_CAT` đếm stack, vì chỉ có 4 loại `DEBUFF`. |

**Thứ tự rút `SeededRng`:** Sau tung xu chỉ có các loại lần rút sau: 3 lần cho mỗi đòn `DAMAGE` được giải (đòn `ON_COOLDOWN` đã qua kiểm tra Stamina, đòn ngoài `ON_COOLDOWN`, đòn phản, đòn trong lần `RETRIGGER`), 1 lần cho mỗi `CHANCE` được xét, 1 lần cho mỗi lượt `CLEANSE` còn status để chọn, 1 lần cho mỗi lượt `RETRIGGER` còn ứng viên, 1 lần cho mỗi `FREEZE_ITEM` `RANDOM_ENEMY_ITEM` có ứng viên, 1 lần cho mỗi lượt `STEAL_STATUS` địch còn Buff, và 1 lần cho mỗi action nhắm `RANDOM_OWN_ITEM` có ứng viên. Bộ MVP chỉ dùng 3 loại đầu, nên 4 trận golden không đổi. Thứ tự rút theo thứ tự xử lý ở trên. Ví dụ, `CHANCE` của `ON_HIT_TAKEN` rút sau 3 lần rút của đòn và trước `CHANCE` của `ON_HIT` bên tấn công.

---

## Phần 7: Giao diện Angular 21, Quy chuẩn Đồ họa & Kiến trúc Kỹ thuật

### 7.1. Màn hình Chơi chính Angular 21 (Backpack Battles UX)
- **HUD Top Bar (màn Shop; bố cục chốt ở lô U: U1, U4):** 1 hàng cao `44px`, chia 3 cụm.
  - Trái: badge Class (`{tên Class} · {ClassCode}`) và badge Subclass, Tim (`icon-heart`, `5/5`), Cúp (`icon-trophy`, `0/10` hoặc `Survival 11–18`), Round.
  - Giữa: Vàng hiện có (`icon-gold`) kèm chip thu nhập Round (`base` / `interest` / `streak` từ `RunState.economy.lastIncome`, mục 1.2).
  - Phải: nút **Công thức (Recipe Book)**, nút Âm thanh (`data-testid="sfx-toggle"`, Phase 5 T6; từ V2 là nút tắt tiếng tổng) kèm nút "Âm lượng" (`data-testid="audio-settings-open"`, V2, mục 7.1.1 "Âm thanh"), nút "Ván mới" (`data-testid="new-run-button"`), và nút **Toàn màn hình** ở đầu phải thanh.
  - **Không rớt dòng, không chạm viền (B01, B13):** mỗi ô HUD `white-space: nowrap`, chữ cách viền `pixel-well` ít nhất `4px` mỗi bên. Chữ dài hơn ô (ví dụ tên Subclass "Ông Trùm Bảo Kê") cắt bằng `…` và hiện đủ trong `title`. Ở `1280×720` cả 3 cụm vừa 1 hàng. Live Build Stats (DPS, Thể lực) không nằm trên HUD (xem "Live Build Stats Bar"); nút tốc độ và Bỏ qua nằm trên thanh điều khiển của màn Battle.
  - **Ván mới (QU9, U1):** nút phụ `btn-wood`, cỡ chữ `16px`, không dùng màu CTA `#e43b44`. Bấm không gửi request và không rời trang: mở hộp xác nhận ngay trong trang (`role="alertdialog"`, `data-testid="new-run-confirm"`) ghi "Bỏ Run hiện tại? Tiến độ Round {round} sẽ mất." với nút "Ở lại" (`data-testid="new-run-cancel"`, có focus khi hộp mở) và "Bỏ Run" (`data-testid="new-run-accept"`). Trong lúc hộp mở, thao tác Shop / Grid bên dưới bị khóa. "Ở lại", `Esc` hoặc click ra ngoài hộp đóng hộp, Run giữ nguyên. "Bỏ Run" về màn chọn Class (route `/`); `POST /api/runs` chỉ gửi khi chọn Class ở màn đó (`docs/STATECHART.md` mục 5). Nút "Ván mới" của Victory modal và Game Over summary không hỏi lại, vì Run đã `phase ENDED`.
  - **Công thức (Recipe Book):** mở bảng giấy da liệt kê mọi công thức của `catalog/recipes.json` (`30` từ Phase 6.5), mỗi dòng gồm món chính + món phụ → món đích kèm tên. Chỉ mở được ở Shop Phase, không mở được ở Battle. Đóng bằng nút Đóng, `Esc` hoặc click ra ngoài bảng. Bảng chỉ đọc catalog, tập "đã khám phá" dưới đây và các món đang có của Run, không đổi state Run.
    - **Tiến độ và thứ tự (lô W, W4, W-15):** tiêu đề bảng ghi thêm "Đã khám phá {x}/{n}", `x` là cỡ của tập "đã khám phá", `n` là số công thức của catalog (`30`). Hàm thuần `recipeBookRows(recipes, ownedCodes, discovered)` xếp các công thức có ít nhất 1 nguyên liệu nằm trong `ownedCodes` (món trong lưới và Storage Box) lên đầu; trong mỗi nhóm giữ thứ tự `recipes.json`. Nguyên liệu đang có mang `data-owned="true"` và nhãn chữ "đang có".
  - **Sổ Công Thức `???` & Ghép đồ Tự khám phá (Phase 6.5, `3A`, thay kiểu bóng đen của Phase 5 T5):** công thức chưa khám phá chỉ hiện nguyên liệu đang sở hữu trong `ownedCodes`; nguyên liệu chưa sở hữu và món đích đều ẩn thành `???` với ô dấu hỏi pixel trung tính `#3a4466` (không dùng silhouette sprite thật). Công thức chưa có nguyên liệu nào hiện `??? + ??? → ???`. Tooltip của món ẩn tên đối tác của công thức chưa khám phá thành 1 dòng `"✦ Có thể dung hợp (còn {n} công thức bí mật)"`. Khi đang cầm 1 món (`HOLDING_ITEM`), `craftPartners(heldCode, backpack, recipes, discovered)` gắn `data-craft-hint="undiscovered" | "discovered"` (`#2ce8f5` / `#feae34`) lên món đối tác ở Balo và Storage Box, kèm tia dự kiến nét đứt trong `L3` SVG khi ghost kề cạnh trực giao đối tác. Công thức đã khám phá hiện đầy đủ như trên.
    - **Lưu:** tập mã công thức (`code` trong `catalog/recipes.json`) đã khám phá nằm trong `localStorage` khóa `meowmeta.discoveredRecipes.v1`, giá trị là mảng JSON các mã, ghi theo thứ tự mảng `recipes.json`. Tập này thuộc trình duyệt, không thuộc Run hay server, nên Run mới giữ nguyên tập; profile trình duyệt mới bắt đầu rỗng.
    - **Parse ở biên** (1 lần, sau khi `GET /api/catalog` đã parse): khóa vắng mặt → tập rỗng. Giá trị không phải JSON, hoặc JSON không phải mảng → tập rỗng và ghi đè ngay bằng `[]`. Mảng hợp lệ: phần tử không phải chuỗi, hoặc chuỗi không phải `code` của công thức nào trong catalog đang nạp, bị bỏ; phần tử trùng tính 1 lần. Lần ghi kế tiếp chỉ ghi các mã còn lại.
    - **Khám phá:** khi client parse xong 1 `BattleReplay` của `POST /api/runs/{runId}/battles` (STATECHART mục 5, `Fighting → Playing`), mọi `crafted[].recipeCode` được thêm vào tập và ghi ngay, trước replay, nên Skip hay đóng Combat Log sớm vẫn ghi nhận. Một công thức là "lần đầu" trong lượt đó khi mã của nó chưa có trong tập ngay trước lúc thêm (dùng cho Tiến hóa Auto-Craft, mục 7.1.1). Reload khi `POST /battles` chưa trả lời làm client không bao giờ thấy `crafted` của trận đó (STATECHART mục 5), nên công thức đó chưa được ghi; tập chỉ phục vụ hình ảnh nên chấp nhận.
  - **Toàn màn hình:** nút `data-testid="fullscreen-button"` bật / tắt chế độ toàn màn hình của trình duyệt, `aria-pressed` theo trạng thái hiện tại. Không đổi state Run.
- **Center Dual-Arena:**
  - **Shop Phase:**
    - **Balo Lưới 2D (`7×9`):** Kéo thả mượt (*optimistic UI*), xoay 90° (`R` / chuột phải), hiện bóng hình khối (xanh = đặt được, đỏ = vướng), ô Sao `★` sáng vàng tức thời khi khớp loại, **tia nối Recipe (Xanh/Vàng)** kèm nút khóa ghép.
    - **Live Build Stats Bar:** Hiển thị `DPS ước tính`, `Stamina tiêu thụ / giây` và `Stamina hồi / giây` từ `RunState.buildStats`, mỗi số hiện tối đa 1 chữ số thập phân. Từ lô U (U4) thanh là 1 cột cạnh lưới Balo, dưới nút "Chế độ Túi", không nằm trên HUD (dưới Balo chỉ còn `4px` trước sạp của U2); mỗi chỉ số có đúng 1 nhãn: "DPS", "Thể lực dùng/giây", "Thể lực hồi/giây". `battle-engine` tính tĩnh từ layout trong lưới (ô Sao, Túi, Food Combo), bỏ qua status, Crit và độ chính xác; frontend chỉ hiển thị, không tính lại luật tốc độ.
      - Mỗi món có `cooldownMs`: `itemSpeedPermille` lấy từ các `SPEED_MODIFIER` `PASSIVE` đúng như Tick `0` (mục 6.3), tốc độ Hero `1000`, và kẹp trần `MAX_COMBINED_SPEED = 2000` (Phase 6.5). `progressPerTick = floor(100 × combinedSpeed / 1000)` (Bước 2, mục 6.1). Quy đổi lượng `q` mỗi lần kích hoạt sang mỗi giây: `rate(q) = floor(q × progressPerTick × 10 / cooldownMs)`.
      - `dpsMilli = Σ rate(d)` trên các món, với `d` = tổng `(min + max) × 500 + bonus × 1000` trên các action `DAMAGE` của effect `ON_COOLDOWN` không có condition, `bonus` = tổng `DAMAGE_BONUS` `PASSIVE` áp lên món, với `perGoldHeld` tính trên Vàng Run hiện tại.
      - `staminaUseMilliPerSec = Σ rate(staminaCostMilli)` trên các món, với chi phí đã giảm bởi `STAMINA_COST_REDUCTION` (mục 6.3).
      - `d` nhân `(1000 + A) / 1000` (làm tròn xuống) với `A` = tổng `DAMAGE_AMPLIFY` áp lên món; khoản có `perStatusStacks` tính bằng `0`, như `DAMAGE_BONUS` có `perStatusStacks` (status bị bỏ qua).
      - `staminaRegenMilliPerSec = 1000 + Σ rate(milliStamina)` của action `STAMINA` trong effect `ON_COOLDOWN` không có condition `+ Σ floor(milliStamina × 1000 / intervalMs)` của action `STAMINA` trong effect `EVERY_MS` không có condition, trên mọi món và Túi trong lưới. `1000` là hồi cơ bản `100` milli-stamina mỗi tick (Bước 1).
      - Thanh Stamina chuyển đỏ khi `staminaUseMilliPerSec > staminaRegenMilliPerSec`.
      - Ví dụ: Pop Cat đứng một mình cho `dpsMilli = rate(4000) = floor(4000 × 100 × 10 / 2000) = 2000`; thêm 1 Đồ ăn ở ô `★` đưa `itemSpeedPermille` lên `1100` và `dpsMilli` lên `2200`.
    - **Storage Box (Bên cạnh, nhãn UI "Sọt cất đồ"):** Khu cất đồ tạm ngoài Balo. Từ lô U (U2, B06) mỗi ô của Storage Box có đúng cỡ px của 1 ô lưới Balo, để khung preview khi kéo khớp ô ở cả 2 nơi (mục 7.1.1 "Cơ chế Kéo–Thả–Xoay"); Storage Box nhỏ hơn lưới Balo, và thúng Thu mua nằm ngay dưới nó.
  - **Battle Phase:**
    - **Bố cục face-off (Q5 (a), kiểu Backpack Battles):** Màn Battle chỉ vẽ ô mở (ô Túi) của mỗi Balo, không có khung lưới tối rỗng, Balo trái và phải trên nền `arena-bg.png` `1280×720` hiển thị `1:1` trong khung `1280×720` canh giữa, phần viewport ngoài khung là `page-bg-tile` (mục 7.1.1 "UI kit"). Ô `64px` (sprite `1:1` như Shop) khi bounding box ô mở của cả hai Balo vừa vùng Balo của mình (dưới đây); không vừa thì cả hai lùi thẳng về `32px` (downscale đúng `1:2`). Hai bên luôn cùng cỡ ô nên màn luôn vừa trọn `1280×720`.
      - **Tọa độ face-off (lô U, U5; tọa độ khung `1280×720`, px nguyên):** hàm thuần `battleLayout(cellPx, leftOpenBox, rightOpenBox)` trong `app/arena/` trả mọi hình chữ nhật dưới đây; DOM của màn Battle và điểm neo của Canvas VFX (Phase 5 T6) cùng đọc hàm này, nên hạt và tia không lệch khỏi món hay panel.
        - Thanh điều khiển `data-testid="battle-controls"` (khung `frame-well`, cao `48px`) ở `y 8–56`, canh giữa ngang: nút "Nhật ký trận" (icon log-book), Round / Cúp / Tim, nút tốc độ `1x / 2x / 4x / Bỏ qua`, nút Âm thanh (`sfx-toggle`) và từ V2 nút "Âm lượng" (`audio-settings-open`). Không phần tử nào của thanh nằm ở `y ≥ 120`, và giữa sân không có nút.
        - Vùng Balo: trái `x 16–464`, phải `x 816–1264`, cả hai `y 64–512` (`448×448`, tức `7×7` ô `64px`). Ô mở của mỗi Balo canh giữa trong vùng của mình.
        - 2 nhân vật Class đối mặt nhau giữa sân: ảnh `160×240`, tâm ngang `x 544` (trái) và `x 736` (phải), chân ở `y 456` (ảnh `y 216–456`). Hộp ảnh là `x 464–624` và `x 656–816`: khe giữa 2 nhân vật `32px`, và không hộp nào đè vùng Balo (lô W, W3, W-04; U5 đặt tâm ở `x 560` / `x 720`, khe `0px`).
        - 2 Hero panel dưới 2 vùng Balo, `y 520–712`: trái `x 16–446`, phải `x 834–1264`.
      - **Ô Túi ở Battle (user chốt 30/12, thay luật ô tối của W3 / W-05):** màn Battle vẽ ô Túi của cả 2 bên bằng đúng atlas của màn Shop, `ui/pocket-patch-{all,chaos,rich,emo,tech}.png` theo `classPool` của Túi, cùng hàm `pocketPatchMask` (mục 7.1.1 "Mỗi Túi 1 mảnh vải"); ô `32px` thu atlas theo tỉ lệ nguyên (`background-size` `4 × cellPx`), giữ `image-rendering: pixelated`. Lý do: user muốn Balo ở Battle giống Balo ở Shop. Luật độ sáng `≤ 0.08` của W3 bị bỏ; các file `ui/pocket-tile-dark*.png` không còn được dùng (xóa cần user duyệt).
      - **Lớp phủ Cooldown (U5):** hình của lớp phủ ở mục "Hình lớp phủ Cooldown" bên dưới; lớp tối phủ lên món là `#181425` với độ đục tối đa `0.35`, để sprite món vẫn đọc được.
      - 2 nhân vật Class quay mặt vào nhau. Mỗi nhân vật là ảnh tĩnh `assets/sprites/heroes/<CLASS>.png` hiển thị `160×240` ở `1:1` với `image-rendering: pixelated`; nhân vật bên phải lật ngang bằng CSS. Nhân vật thở idle bằng CSS animation chu kỳ khoảng `1200ms`, timing `steps()`, `translate` / `scale` theo số pixel nguyên. Nhịp thở chạy theo thời gian thực, không nhân theo `1x / 2x / 4x` và không đi qua `BattleReplayScheduler` vì nó không phải timing replay; không timer JS, không `effect()` (N3). Icon Class `assets/sprites/<CLASS>.png` chỉ dùng ở màn chọn Class và màn kết thúc. 2 Hero panel `frame-parchment` (vị trí ở "Tọa độ face-off", rộng tối đa `430px`), mỗi panel có `ribbon-banner` ghi tên Hero kèm kiếm chéo, hiện Máu, Thể lực (và Block), và 2 hàng icon status "Có lợi" (Buffs) và "Bất lợi" (Debuffs), mỗi icon kèm số stack cỡ `20px` (lô W, W3, W-07; trước đó `16px`, trái luật "số dùng `20px`" của mục 7.1.1). Hàng không có status ghi "Không có" cùng font, cỡ và màu chữ của hàng (B11). Mỗi icon status có `tabindex="0"` và Tooltip `frame-parchment` khi hover hoặc focus: tên status, số stack và 1 dòng luật lấy từ file chuỗi (mục 7.1.1 "Chữ UI tiếng Việt") (U3). Màn ghi loại đối thủ (`GHOST` / `BOT`) và Class của nó. Mỗi thanh ghi số hiện tại. Giá trị lấy theo "State Hero trong Replay" (mục 6.2).
      - Chia Buff/Debuff theo luật `CLEANSE` (mục 6.3): Buffs = `HASTE, EMPOWER, REGEN, LUCK, VAMPIRISM, THORNS`; Debuffs = `POISON, BURN, BLIND, COLD`. `BLOCK` hiện bằng số Block, không có icon.
    - Mỗi món trong Balo có **vòng/lớp phủ Cooldown** chạy mượt theo `BattleReplayScheduler`, giật nảy khi kích hoạt, bắn đạn/pháo hoa/laser sang Hero địch, số damage bật nảy.
    - **Vòng Cooldown:** Chỉ món có `cooldownMs` có vòng. Mốc của món là các tick có `ItemTriggered` hoặc `OutOfStamina` của món đó. Giữa 2 mốc liên tiếp, tỉ lệ vòng = số tick đã chạy / số tick của khoảng, đi từ `0` tại mốc trước lên đầy tại mốc sau. Khoảng đầu tính từ Tick `0`. Sau mốc cuối, vòng dùng lại độ dài khoảng ngay trước và kẹp ở đầy. Tick nằm trong khoảng `ItemFrozen` (`t < untilTick`) không được đếm, nên vòng đứng yên khi món bị đóng băng. Món không có mốc nào thì không có vòng. Vòng không đổi hợp đồng: client chỉ đọc event, không tính lại luật tốc độ.
      - **Hình lớp phủ Cooldown (lô W, W1, P-01; thay vạch `2px` `#fee761` của U5):** tỉ lệ vòng ở trên không đổi, chỉ hình vẽ đổi. Không thêm node DOM so với trước W1.
        - Lớp tối `#181425` độ đục `≤ 0.35` phủ phần chưa nạp của món, tính từ mép trên của món; mép dưới của lớp tối là mép nạp.
        - Mép nạp là 1 dải đặc cao `5px` ở ô `64px`, từ trên xuống: `1px` `#ffffff`, `3px` `#fee761`, `1px` `#181425`. Ở ô `32px` dải cao `4px` (`1 + 2 + 1`). Dải tự mang tương phản nên đọc được trên cả sprite sáng (`#fee761` trên `#ead4aa` chỉ `1.16:1`).
        - Món đang trong khoảng `ItemFrozen`: phần thân `#fee761` của dải đổi sang `#2ce8f5` và dải đứng yên.
        - "Sắp bắn": 2 tick trước mỗi `ItemTriggered` của món, sprite nhấc lên và bóng cứng dài ra theo `strikePose` (mục "Món kích hoạt").
        - `prefers-reduced-motion: reduce`: sprite không nhấc; lớp tối và dải vẫn cập nhật theo tick.
    - **Số damage và dấu hiệu:** Mỗi `AttackResolved` không trượt bật số `blockAbsorbed + hpLost` tại thanh Máu của Hero bị đánh (vị trí và cỡ ở mục "Mất Máu"). Đòn trượt (`isMissed: true`) hiện dấu trượt; `OutOfStamina` hiện dấu hết Stamina trên món. Mỗi `AttackResolved` có `isCrit: true` gây Crit flash, hitstop `60ms` và screen shake.
    - **Nhịp phát:** `1x` = `100ms` thời gian thực mỗi tick, `2x` = `50ms`, `4x` = `25ms`. Mọi event của tick `t` hiện khi đồng hồ phát tới `t`. Mỗi `AttackResolved` có `isCrit: true` ở tick `t` giữ đồng hồ đứng ở `t` thêm `60ms` thời gian thực, cố định ở mọi tốc độ. Đổi tốc độ giữ nguyên tick hiện tại. **Skip** nhảy thẳng tới state của `BattleEnded` (`leftFinal` / `rightFinal`), bỏ hitstop, Post-KO Hold và hiệu ứng của các tick bị bỏ qua. Đồng hồ phát và mọi timing chạy qua `BattleReplayScheduler` (N3).
      - **Post-KO Hold (`HOLDING_END`, Phase 6.5):** `PlaybackTimeline` thêm `postEndHoldMs = 700` (`0` khi `prefers-reduced-motion: reduce` hoặc khi bấm **Skip**). Sau `lastTick`, đồng hồ giữ ở trạng thái `HOLDING_END` suốt `700ms` để thanh HP rút xong trước khi chuyển sang `ENDED` và mở `round-result`.
      - **Đòn kết liễu (Finisher, Q9, Phase 5 T6):** gọi `T` là `tick` của `BattleEnded` (`totalTicks`). Khi `winner` là `LEFT` hoặc `RIGHT`, mỗi tick `max(1, T − 2) .. T` phát `200ms` thời gian thực ở mọi tốc độ thay cho `100 / 50 / 25ms` (tổng `600ms` khi `T ≥ 3`). Crit trong các tick này vẫn giữ đồng hồ thêm `60ms` mỗi Crit. `DRAW` không có Finisher. Skip giữa Finisher nhảy thẳng tới `BattleEnded` như Skip thường. `prefers-reduced-motion: reduce` phát các tick này theo tốc độ đang chọn. Finisher chỉ đổi nhịp đồng hồ: event, state Hero, `leftFinal` / `rightFinal` không đổi, và mọi FX vẫn là hàm thuần của tick và ms như dưới.
    - **Game Feel Battle (chỉ hình ảnh, không đổi luật):** Luật chung của lớp FX và `prefers-reduced-motion` ở mục 7.1.1 "Game Feel & Micro-interaction".
      - **Hiệu ứng trận v2 (lô W, W1; nguồn `docs/tickets/ui-audit-phase-5.md` P-01 → P-05):** các mục "Món kích hoạt", "Va chạm", "Mất Máu", "Status" dưới đây thay nhịp lunge, thanh HP trễ và số damage của Phase 4.5, và thay mốc tick của V5 ở những chỗ ghi "thay". Cảm giác 3D chỉ làm bằng CSS transform trên DOM và đúng 1 Canvas 2D của màn Battle; không WebGL.
        - **Quy ước:** `t` là tick của event gốc của từng mục; `age = tick hiện tại − t`. `age` âm là tick trước event: replay đã có đủ `events`, nên FX đọc được event sắp tới mà vẫn là hàm thuần của (`events`, tick, ms) (N3). Mốc rơi vào tick `< 0` bị bỏ. "Bậc `n`" là tiến độ lượng tử `floor(p × n) / n`.
        - **3 lớp màu:** mọi dấu Canvas của 4 mục này vẽ 3 lớp theo 1 nguồn sáng trên trái: bóng `#181425` lệch `(+2, +2)`, thân `fx.color` của món nguồn, điểm sáng `#ffffff`. Thân `#ffffff` thì điểm sáng dùng `#fee761`; thân `#181425` thì bóng dùng `#3a4466`. Canvas không dùng alpha hay blend: mọi pixel vẽ ra thuộc Endesga 32 với alpha `255`.
        - **Dấu và hạt:** hạt là phần tử có vị trí giải tích của `particlesAt`, tính vào `256` hạt mỗi frame. Dấu là hình cố định theo tick (lõi va chạm, tia, vòng sóng, elip Buff, vệt lao); dấu không tính vào `256` hạt nhưng tính vào trần pixel đục (mục "Ngân sách diện tích").
        - **Cấp đòn** của 1 `AttackResolved` không trượt: `traumaPermille = min(1000, floor(4000 × (blockAbsorbed + hpLost) / maxHp))` của Hero bị đánh. Nhẹ `< 100`; vừa `100–249`; nặng `≥ 250` hoặc `isCrit`.
      - **Món kích hoạt (W1, P-02; thay lunge "lùi `4px`, lao `12px`, về chỗ" bắt đầu ở tick kích hoạt của Phase 4.5, thay cú nảy, và thay đạn `ui/fx-projectile.png` của món `RANGED`):** `t` là tick của `ItemTriggered` của 1 món. Lấy đà chạy trước `t`, nên hành động và kết quả (Máu đổi) rơi đúng cùng 1 tick.
        - Hàm thuần `strikePose(age, delivery)` trả tư thế của sprite món cho `age −3 .. 2`; ngoài khoảng đó là `transform: none`. `delivery` là `MELEE` / `RANGED` của action `DAMAGE` đầu tiên của món (`catalog/schema/effect.schema.json`), hoặc `NONE` khi món không có `DAMAGE`. Tư thế đặt trên phần tử lá vẽ sprite, độ lệch pixel nguyên. "Phía địch" là `+x` với Balo trái, `−x` với Balo phải. Bóng cứng lúc nghỉ là `0 2px 0 #181425`.

          | `age` | Mọi món | Thêm cho `MELEE` | Thêm cho `RANGED` |
          | :-: | :-- | :-- | :-- |
          | `−3` | nén `scale(1.06, 0.94)`, gốc ở đáy | | |
          | `−2` | nhấc `2px`, bóng cứng `0 4px 0` | | |
          | `−1` | nhấc `4px`, bóng cứng `0 6px 0` | lùi `4px` ra xa địch | |
          | `0` | sprite trắng `#ffffff` cả tick (CSS `filter`, không blur). `NONE`: `scale(0.9, 1.15)`, gốc ở đáy | `scale(1.25, 0.8)`, gốc ở mép xa địch, lao `12px` về phía địch | `scale(0.85, 1.15)`, gốc ở mép xa địch, giật lùi `4px` |
          | `1` | `scale(0.94, 1.06)`, về chỗ | | |
          | `2` | `transform: none`, bóng cứng về `0 2px 0` | | |

        - Món có nhiều lần kích hoạt gần nhau: dùng lần có `|age|` nhỏ nhất trong `−3 .. 2`; bằng nhau thì dùng lần sắp tới (`age` âm). Túi không có sprite ở Battle nên không có tư thế, bóng món hay dư ảnh.
        - **Dư ảnh (Canvas, tick `t − 1`, chỉ món có `DAMAGE`):** 3 bóng đặc 1 màu (thân `fx.color`) theo alpha của sprite, vẽ ở các điểm `p − k/4` của quãng bay của bóng món (`k = 1, 2, 3`; `p` là tiến độ của bóng món; điểm `< 0` không vẽ). Mỗi dư ảnh tính là 1 hạt.
        - **Hạt miệng món (Canvas, sinh ở `t`, sống 3 tick):** 6 hạt `fx.color` và 2 hạt `#ffffff` bắn ra từ mép món về phía địch (món `NONE`: từ mép trên). Hình hạt theo tag của món (mục "Chữ ký từng món").
        - Sprite vẽ lên Canvas (dư ảnh, mảnh vỡ) lấy từ 1 bản sao dựng 1 lần cho mỗi sprite trong `app/arena/vfx/`: alpha về `0` / `255` theo ngưỡng `128`, và màu viền `#000000` của `tools/pixelize.py` (không thuộc Endesga 32) đổi thành `#181425`. Sprite chưa giải mã xong thì frame đó không có dư ảnh và mảnh vỡ; không code nào chờ ảnh.
        - Không còn vẽ `ui/fx-projectile.png` và `ui/fx-impact.png`: bóng món, dư ảnh và mục "Va chạm" thay 2 ảnh này. 2 file giữ nguyên trong repo cho tới khi user duyệt xóa (QW8 của `docs/tickets/phase-5.md`).
        - `prefers-reduced-motion: reduce`: không tư thế, không bóng món, `0` dư ảnh và `0` hạt. Món kích hoạt có viền tĩnh `2px` `#ffffff` trong tick `t`, cho mọi `ItemTriggered` (trước W1 chỉ món gây status hoặc hồi máu có viền chớp).
      - **Đòn nhìn thấy được (Phase 5 V5, QV11; mốc tick sửa ở lô W, W1):** Gọi `t` là tick của `ItemTriggered`. "Thanh máu" của 1 bên là thanh Máu trong Hero panel của bên đó (hình chữ nhật từ `battleLayout`, mục "Tọa độ face-off"). Từ W1, "Bóng món" đổi mốc bay, "Va chạm" thay "Vết đập", cột sáng của mục "Status" thay vòng sáng Buff, và số đo tối thiểu ở thanh máu tăng lên `3000`.
        - **Bóng món:** mỗi `ItemTriggered` có action `DAMAGE` sinh 1 bản sao sprite `assets/sprites/<CODE>.png` của chính món (`data-testid="fx-ghost"`), hiện ở `1:1` (`64px/ô`, theo góc xoay của món) dù ô Battle là `64px` hay `32px`. **Từ W1 (thay mốc `t`, `t + 1` của V5, vì bóng tới sau khi Máu đã đổi, W-02):** bóng bay thẳng từ tâm ô anchor của món tới tâm thanh máu của `targetSide` trong đúng tick `t − 1`, vị trí nội suy theo ms rồi làm tròn xuống pixel nguyên; suốt tick `t` bóng đứng ở tâm thanh máu, và rời DOM ở hết tick `t`. Khi `t = 0` bóng chỉ có ở tick `0`. Bóng là node FX DOM, vị trí là `computed()` từ frame của `BattleReplayScheduler` (N3), tính vào ngân sách `24` node. Vượt ngân sách thì bỏ bóng của event có chỉ số lớn hơn trước (tất định). Đòn trượt vẫn có bóng.
        - **Va chạm (lô W, W1, P-03; thay "Vết đập" ở `t + 2 .. t + 4` của V5, và thay chớp trắng 1 tick, đẩy lùi `6px` và `ui/fx-impact.png` của Phase 4.5):** ở đây `t` là tick của 1 `AttackResolved` không trượt, tức đúng tick Máu đổi. Tâm của dấu là tâm thanh máu của bên bị đánh. Cỡ theo `fx.size` `SMALL / MEDIUM / LARGE` của món tấn công: lõi vuông `28 / 36 / 44px`, tia dày `4px` dài `32 / 40 / 48px`; số và hướng tia theo mẫu tia của món (mục "Chữ ký từng món"); lõi, tia và vòng sóng vẽ 3 lớp màu. Đòn không có món nguồn có `fx` (đòn của Túi) dùng `MEDIUM`, thân `#c0cbdc`, mẫu 4 tia thẳng. Kích thước nhân tỉ lệ rồi làm tròn xuống pixel nguyên.

          | Tick | Canvas | Nhân vật Class của bên bị đánh |
          | :-: | :-- | :-- |
          | `t` | lõi đủ cỡ, tia dính lõi; sinh mảnh vỡ | trắng trong nửa đầu tick (CSS `filter`, không blur), nửa sau `scale(0.92, 1.06)`; đẩy lùi `4 / 8 / 12px` ra xa bên tấn công theo cấp đòn nhẹ / vừa / nặng |
          | `t + 1` | lõi còn `2/3`, tia rời lõi `8px`; vòng sóng bán kính `24px`, dày `2px`, thân `#ffffff` | `scale(1.04, 0.97)`; đẩy lùi còn `2/3` |
          | `t + 2` | lõi còn `1/3`, tia rời lõi `16px`; vòng sóng bán kính `40px`, thân `fx.color` | `transform` chỉ còn đẩy lùi `1/3` |
          | `t + 3` | hết lõi và tia; vòng sóng bán kính `52px` nét đứt (`8px` vẽ, `8px` hở) | về chỗ |
          | `t + 4` | hết dấu; mảnh vỡ còn rơi | |

          - **Vòng sóng:** số vòng của 1 đòn là `s + r`, với `s = 1` khi cấp đòn là vừa hoặc nặng (ngược lại `0`) và `r` theo bậc Rarity của món tấn công (mục "Bậc Rarity khi kích hoạt"). Vòng thứ `k` (đếm từ `0`) chạy đúng 3 mốc của bảng nhưng trễ `k` tick. Đòn cấp nhẹ của món `COMMON` không có vòng sóng.
          - **Mảnh vỡ (hạt):** khối `4×4px` cắt từ bản sao sprite của món tấn công (`drawImage`, tắt smoothing; chỗ cắt và vận tốc lấy từ seed của event), `6 / 10 / 16` mảnh theo cấp đòn, sống 5 tick (`t .. t + 4`), rơi theo trọng lực. Hai món khác sprite cho mảnh vỡ khác nhau.
          - Rung màn khi Crit giữ nguyên luật ở mục "Mất Máu".
          - `prefers-reduced-motion: reduce`: Canvas vẽ `0` dấu và `0` hạt; nhân vật không chớp, không nén, không lùi. Chỉ còn số damage tĩnh.
        - **Hạt to hơn:** V5 được đổi tỉ lệ, số hạt và thời lượng của preset `fx` (mục "fx theo từng món") theo nguyên nhân gốc ghi ở `docs/tickets/bugs-phase-5.md`, miễn giữ ngân sách `256` hạt và số đo dưới đây.
        - **Buff:** từ W1 theo mục "Status" dưới đây (cột sáng 3 elip thay vòng sáng `24 → 48 → 72px` của V5; icon bay từ món nguồn thay icon bay lên `24px` từ hàng status).
        - **Số đo tối thiểu** (đếm pixel đục của Canvas cộng lớp FX DOM trên ảnh chụp từng frame, `1x`, không reduced-motion): trong các tick `t .. t + 3` của 1 `AttackResolved` không trượt, vùng thanh máu của bên bị đánh nới `48px` mỗi phía có ít nhất 1 frame `≥ 3000` pixel đục (W1; ngưỡng của V5 là `1500` trong 3 tick sau đòn), và cả màn có đỉnh `≥ 4000`; mỗi cột sáng Buff cho `≥ 1500` pixel đục trong Hero panel của `side`. Mốc trước V5 do orchestrator đo trên localhost là tối đa `288–907` pixel đục mỗi frame.
        - **Ngân sách diện tích (lô W, W1; ở V5 chỉ là 1 phép đo trong 3 cửa sổ quan sát):** không frame nào của replay quá `230 400` pixel đục (`25%` của `1280×720`), để FX không che Balo. Trần áp cho hạt, dấu, bóng món và số. Ngoại lệ duy nhất là Crit flash (luật Phase 4, mục "Số damage và dấu hiệu"; QW9 của `docs/tickets/phase-5.md`): Crit flash không tính vào tổng `maxOpaquePx` và không bị bỏ; mỗi Crit flash hiện tối đa 2 tick, và phép đo trên ảnh chụp bỏ qua frame đang có Crit flash. Luật này được cài, không chỉ được đo: mỗi loại node FX DOM, dấu và hạt có hàm thuần `maxOpaquePx` trả cận trên số pixel đục của nó (hình chữ nhật và sprite: `rộng × cao`; vòng sóng và elip: diện tích hộp bao trừ diện tích hộp trong). Mỗi frame, phần tử được duyệt theo chỉ số event tăng dần, trong 1 event thì node DOM trước, rồi dấu, rồi hạt; phần tử nào làm tổng `maxOpaquePx` vượt `230 400` thì bị bỏ. Kết quả tất định và đúng ở mọi tick, mọi tốc độ.
        - **Ngân sách hạt (W1):** vẫn tối đa `256` hạt mỗi frame. Vượt thì bỏ theo lớp, trong mỗi lớp bỏ hạt của event có chỉ số lớn hơn trước: mảnh vỡ, rồi hạt miệng món, rồi dư ảnh, rồi hạt mép cắt thanh Máu, cuối cùng là hạt preset `fx` và hạt theo hệ. Dấu không bị bỏ vì ngân sách hạt, nên đòn nào cũng giữ lõi va chạm của nó.
        - Skip và Ended gỡ bóng món, mọi dấu và mọi hạt như mọi FX tạm. `prefers-reduced-motion: reduce`: không bóng, không icon bay, Canvas vẽ `0` dấu và `0` hạt.
      - Hero trúng đòn: nhân vật Class chớp trắng, nén và bị đẩy lùi theo bảng của mục "Va chạm" (W1; trước đó chớp trắng 1 tick, lùi `6px`, tia `ui/fx-impact.png`).
      - **Mất Máu (lô W, W1, P-04; thay "thanh HP trễ: HP lớn nhất trong 6 tick gần nhất" của Phase 4.5, vì đoạn trễ `#f6757a` trên `#e43b44` chỉ `1.55:1` và biến mất 1 lần):** `t` là tick của 1 event làm Máu của Hero giảm `L > 0` (`AttackResolved.hpLost`, `thornsHpLost`, `StatusTicked.hpLost`, `FatigueTicked`).
        - Thanh đỏ cắt về Máu thật ngay ở tick `t`. Đoạn trễ `data-testid="hero-hp-drain"` (`data-value` là giá trị đang vẽ) nằm sau thanh đỏ: màu `#ffffff` ở tick `t`, `#fee761` từ `t + 1` (`3.36:1` trên `#e43b44`).
        - Hàm thuần `drainHpAt(events, tick)` = giá trị lớn nhất giữa Máu thật và, với mỗi event `e` như trên, `Máu ngay sau e + floor(L × k / 4)`; `k = 4` khi `age` là `0 .. 3`, `k = 3, 2, 1` ở `age` `4, 5, 6`, và `k = 0` từ `age` `7`. Vậy đoạn trễ giữ nguyên 4 tick rồi co về Máu thật theo bậc `4`. Giữa 2 event làm đổi Máu, giá trị này không tăng; ở Ended và Skip nó bằng Máu thật.
        - Khung thanh Máu dịch dọc `+2px` ở tick `t` và `−2px` ở `t + 1` khi event là đòn cấp vừa hoặc nặng. Status tick và Fatigue không rung thanh.
        - 4 hạt Canvas ở mép cắt của thanh (3 hạt `#e43b44`, 1 hạt `#ffffff`), sống 3 tick.
        - **Số damage (thay cỡ `×1.0–1.4`, Crit `×1.6` và 3 làn ở mép trên Hero panel):** số của `AttackResolved`, Fatigue và hồi máu sinh tại mép cắt của thanh Máu của Hero đó (đầu mút phần đỏ sau event) và nổi lên `40px` trong 8 tick. Cỡ nền theo cấp đòn: `×1.0` (nhẹ), `×1.4` (vừa), `×1.8` (nặng, gồm mọi Crit); số Fatigue và hồi máu dùng `×1.0`. Mọi số bật từ `×1.3` về `×1.0` lần cỡ nền theo bậc `2` trong 2 tick đầu, và có viền `#181425`. Màu theo loại như cũ: mất Máu đỏ, chỉ trừ Block xanh dương, hồi máu xanh lá; Crit màu ember kèm `!`. Nhiều số cùng tick của cùng Hero xếp lệch nhau `16px` theo chỉ số event. Số của `StatusTicked` hiện cạnh icon status (mục "Status").
        - Rung màn khi Crit không đổi: trauma `= min(1, 4 × damage / maxHp)`, độ lệch `round(8 × trauma²)` px nguyên, giảm về `0` trong 4 tick.
        - `prefers-reduced-motion: reduce`: thanh và số đổi ngay; `drainHpAt` bằng Máu thật; thanh không rung, không hạt, số không bật.
      - **Status (lô W, W1, P-05; thay vòng sáng Buff `24 → 48 → 72px` và icon bay lên `24px` của V5):** `t` là tick của `StatusChanged`, trừ event có `tick = 0`: FX của chúng vẽ như thể `t = 3` (các tick `3 .. 5`), vì màn chuyển cảnh `250ms` còn che Hero panel ở các tick đầu (W-06). State (số stack, Máu, Block) vẫn đổi đúng tick của event.
        - **Tăng** (`delta > 0`, status có icon): icon trong hàng mang `data-pop` đúng 3 tick, vẽ ở cỡ `48`, `40`, `36px` rồi về `32px`, và trắng ở tick `t`; số stack nhích lên `2px` ở tick `t`. 1 icon `data-testid="fx-buff-icon"` (`32×32`) bay theo cung cao `48px` trong 4 tick, từ tâm ô anchor của món nguồn (`sourceItemId`; event không có món nguồn thì từ tâm Hero panel) tới ô của status đó trong hàng. Tối đa `6` icon bay sống cùng lúc, trong ngân sách `24` node; vượt thì bỏ icon của event có chỉ số lớn hơn.
        - **Buff** (`delta > 0` của status Có lợi hoặc `BLOCK`): 1 cột sáng Canvas ở tâm Hero panel của `side`, gồm các elip dẹt `144×72px`, vành dày `6px`, 3 lớp màu với thân `#fee761` (`BLOCK`: thân `#0099db`, điểm sáng `#c0cbdc`). Tick `t` vẽ 1 elip ở độ lệch dọc `0`; `t + 1` thêm 1 elip ở `−12px`; `t + 2` thêm 1 elip ở `−24px`; `t + 3` hết. Mọi event như vậy của cùng `side` trong cùng tick gộp thành 1 cột.
        - **Debuff** (`delta > 0` của `POISON`, `BURN`, `BLIND`, `COLD`): Hero panel của `side` có viền trong `4px` ở 2 tick `t`, `t + 1`, màu theo status: `BURN` `#f77622`, `POISON` `#3e8948`, `COLD` `#2ce8f5`, `BLIND` `#68386c`. Nhiều Debuff cùng tick lấy màu của event có chỉ số nhỏ nhất. Viền đặt trên chính panel (`data-debuff-flash` mang tên status), không thêm node.
        - **`StatusTicked`:** số `hpLost + blockAbsorbed`, hoặc `hpHealed` với `REGEN`, cỡ `×1.0`, màu của status (bảng Debuff; `REGEN` `#63c74d`), viền `#181425`, hiện cạnh icon của status đó và nổi `16px` trong 4 tick. Giá trị `0` thì không có số.
        - **Hết** (`newTotal = 0`): icon co `32 → 16px` theo bậc `2` trong 2 tick rồi rời hàng.
        - `prefers-reduced-motion: reduce`: icon và số đổi ngay; không pop, không icon bay, không elip. Viền Debuff vẫn hiện (highlight tĩnh).
      - **Rung theo chiều sâu (Phase 5 T5):** gọi `s` là độ lệch rung hiện có ở trên (pixel nguyên, mỗi trục `x`, `y` riêng). Mỗi lớp dịch `sign(s) × floor((|s| × k + 500) / 1000)` px trên trục đó, với `k` (permille) theo lớp: `arena-bg` `500`, 2 Balo và 2 Hero panel `1000` (đúng `s`), 2 nhân vật Class `1250`. Số damage DOM, Canvas VFX và thanh điều khiển không rung. Mọi độ lệch là `computed()` từ frame của `BattleReplayScheduler` (N3); không timer, không `effect()`, không Web Animations API trong `app/arena/`. `prefers-reduced-motion: reduce` không rung lớp nào.
      - Mọi món kích hoạt chớp trắng đúng tick của `ItemTriggered` (mục "Món kích hoạt", W1); viền chớp `2px` chỉ còn là dạng tĩnh của `prefers-reduced-motion: reduce`.
      - FX là hàm thuần của (tick của event, tick hiện tại, ms elapsed của `BattleReplayScheduler`), render qua `computed()`; trong `app/arena/` không timer, không `effect()`, không Web Animations API (N3). Thời lượng FX tính bằng tick nên co giãn theo `1x / 2x / 4x`. Hitstop giữ đúng `60ms` thời gian thực mỗi Crit như "Nhịp phát". Skip và Ended gỡ mọi FX tạm; `leftFinal` / `rightFinal` và frame replay không đổi.
      - **Canvas VFX theo hệ (Phase 5 T6):** đúng 1 `<canvas>` `1280×720` (`data-testid="vfx-canvas"`, `pointer-events: none`, `imageSmoothingEnabled = false`) nằm trên 2 nhân vật Class và dưới số damage DOM. Code Canvas chỉ ở `app/arena/vfx/` (ESLint `meow/canvas-only-in-vfx`).
        - `BattleReplayScheduler.registerPainter(fn)`: scheduler gọi mọi painter đồng bộ ngay sau khi cập nhật đồng hồ, trong callback `requestAnimationFrame` duy nhất của nó, với `{ tick, msIntoTick, speed, skippedTo? }`. Không file nào khác gọi `requestAnimationFrame` (N3).
        - `particlesAt(events, tick, ms)` là hàm thuần. Mỗi event sinh hạt có vị trí giải tích `p0 + v·t + g·t²/2`, làm tròn xuống pixel nguyên; mọi giá trị ngẫu nhiên của hạt lấy từ SplitMix64 khởi tạo bằng `battleSeed XOR chỉ số event trong replay` (không `Math.random`), nên Skip, đổi tốc độ, Finisher và tua đều vẽ đúng mà không giữ state hạt. Thời lượng hạt tính bằng tick; quá thời lượng thì `0` hạt. Skip và Ended vẽ `0` hạt. Điểm neo (tâm ô anchor của món, tâm Hero panel, tâm nhân vật Class) lấy từ `battleLayout` (mục "Tọa độ face-off").
        - Ngân sách: tối đa `256` hạt mỗi frame. Vượt ngân sách thì bỏ hạt của event có chỉ số lớn hơn trước, nên kết quả vẫn tất định.
        - Bảng hệ (màu chỉ Endesga 32, bảng `app/arena/vfx/endesga32.ts` trùng `ENDESGA_32` của `tools/pixelize.py`, kiểm bằng `tools/tests/test_vfx_palette.py`):

          | Hệ / event | Hình | Màu Endesga 32 |
          | :-- | :-- | :-- |
          | `BURN` (`StatusChanged` tăng / `StatusTicked`) | Than hồng bay lên, lắc ngang | `#f77622`, `#e43b44`, `#feae34` |
          | `POISON` | Bong bóng sủi và giọt rơi | `#3e8948`, `#63c74d` |
          | `HEAL` / `REGEN` (`HeroHealed`, `StatusTicked`) | Dấu `+` bay lên | `#63c74d`, `#ffffff` |
          | `VAMPIRISM` (`AttackResolved.vampirismHealed > 0`) | Giọt máu bay vòng cung từ bên bị đánh về bên tấn công | `#a22633`, `#e43b44` |
          | `BLOCK` tăng / `THORNS` phản (`thornsReflected > 0`) | Mảnh lục giác ghép vào panel / gai bắn ra | `#0099db`, `#c0cbdc` / `#8b9bb4`, `#ffffff` |
          | `COLD` / `ItemFrozen` / `StaminaFrozen` | Tinh thể băng; lớp sương phủ món bị đóng băng tới `untilTick` | `#2ce8f5`, `#ffffff` |
          | `DivineShield` vỡ (`divineShieldBroken`) | Mảnh vàng vỡ tỏa tròn | `#feae34`, `#ead4aa` |
          | `HeroRevived` | Cột sáng và lông vũ rơi | `#ffffff`, `#fee761` |
          | `DAMAGE.visual: LASER` | Tia Bresenham dày `2–4px` nhấp nháy, 3 tick | `#b55088`, `#2ce8f5` |
          | `DAMAGE.visual: LIGHTNING` | Tia sét chia đoạn, điểm gãy lệch theo seed của event, 3 tick | `#fee761`, `#ffffff` |

        - **`DAMAGE.visual`** (`catalog/schema/effect.schema.json`, tùy chọn): tia vẽ từ tâm món tới Hero panel đối thủ trong 3 tick, bắt đầu ở tick của `ItemTriggered`. Từ W1 tia luôn vẽ thêm lên trên tư thế, bóng món và va chạm của món, cho cả `MELEE` lẫn `RANGED` (trước W1 tia thay đạn `fx-projectile` của món `RANGED`). `battle-engine` đọc rồi bỏ qua trường này. Món mang `visual` (dữ liệu T6): `LASER` cho `NYAN_CAT`, `GALAXY_NYAN_CAT`, `OVERCLOCKER`; `LIGHTNING` cho `ELECTRIC_FEATHER_DUSTER`, `MECHANICAL_KEYBOARD`, `GODLY_GAMING_GEAR`, `DRIFT_KING`.
        - `prefers-reduced-motion: reduce`: Canvas vẽ `0` hạt và `0` tia.
      - **Cue âm thanh trong trận và ở Shop (Phase 5 T6, Q9):** các cue dưới đây tổng hợp bằng oscillator, noise buffer và envelope trong code, đi kênh `sfx`. Kênh, cài đặt, nút Âm thanh, manifest file, BGM, stinger, ducking và foley theo chất liệu (lô V: V2, V3) ở mục 7.1.1 "Âm thanh".
        - Battle: `sfxCues(events, fromTick, toTick)` là hàm thuần trả cue cho các tick trong khoảng. Cue có họ: đòn thường, Crit, Block, mỗi hệ của bảng Canvas VFX, `fx.voice` của món (mục "fx theo từng món"), và từ V3 họ foley `IMPACT` theo chất liệu của món tấn công (mục 7.1.1 "Âm thanh"). Nối chuỗi: cue cùng họ cách cue trước của họ đó `≤ 3` tick thì bậc `+1`, cách `> 3` tick thì về bậc `0`; cao độ nhân `2^(min(bậc, 12) / 12)` (lên nửa cung mỗi bậc, trần 1 quãng tám). Tối đa `6` voice khởi phát mỗi frame; ở `4x` cue cùng họ cùng tick gộp thành 1. Skip không phát cue của các tick bị bỏ.
        - Shop: cue gọi thẳng từ event handler (ngoài `app/arena/`): xu rơi vào lon tiền, giật dây, bạt phần phật, mở nắp thùng, mèo kêu khi hover lồng, Tiến hóa Auto-Craft, nút xúc giác, hết tiền (`BROKE`, `ROLL_REFUSED`). Từ V3, tiếng xu là cue `sfx.coin` và tiếng mèo ở lồng là cue `voice.cageMeow` của manifest (mục 7.1.1 "Âm thanh"), thay 2 voice tổng hợp tương ứng.
      - **fx theo từng món (Phase 5 T6b, QU6):** mỗi món trong `catalog/items.json` mang `fx` (`catalog/schema/item.schema.json` `Fx`): `style` (1 trong 12 preset), `color` (Endesga 32), `size` (`SMALL` / `MEDIUM` / `LARGE`) và `voice` (`wave`, `pitchHz`, `durationMs`). Giá trị của cả 84 món ở Phụ lục D. Thuần dữ liệu: không code riêng cho món nào; preset đọc 4 phần này.
        - 12 preset, tên UI: `SWING` Vung, `STAB` Đâm, `SLAM` Đập, `THROW` Ném, `SHOT` Bắn, `BEAM` Tia, `WAVE` Sóng, `BURST` Nổ, `RAIN` Mưa, `BUBBLE` Bong bóng, `SPARKLE` Lấp lánh, `SHIELD` Khiên. Preset bay (`SWING` tới `BEAM`, `BUBBLE`) đi từ tâm món tới Hero panel của `targetSide`; preset tại chỗ (`WAVE`, `BURST`, `RAIN`, `SPARKLE`, `SHIELD`) vẽ ở Hero panel của `targetSide`. `size`: `SMALL` tối đa `8` hạt ở tỉ lệ `1`, `MEDIUM` `16` hạt ở tỉ lệ `2`, `LARGE` `24` hạt ở tỉ lệ `3` (px nguyên), vẫn trong ngân sách `256` hạt của Canvas.
        - Battle: mỗi `ItemTriggered` của món vẽ preset `fx` của nó trên Canvas VFX và phát `fx.voice` thay cho voice đòn thường. Hiệu ứng theo hệ (bảng Canvas VFX) và `DAMAGE.visual` vẽ chồng lên trên. Từ V5, `fx.color` và `fx.size` của món tấn công cũng quyết định dấu va chạm trên thanh máu (mục "Đòn nhìn thấy được", "Va chạm").
        - **Chữ ký từng món (lô W, W2, W-27; không đổi `catalog/` hay schema):** hiệu ứng kích hoạt của 1 món ghép từ 6 trục dữ liệu đã có, không code riêng cho món nào. Hàm thuần `signatureKey(item)` trả bộ 6 giá trị dưới đây; 84 món của `catalog/items.json` cho 84 bộ khác nhau (riêng `style`, `color`, `size` đã khác nhau đôi một).
          1. `fx.style`: đường bay và preset.
          2. `fx.color`: thân của mọi dấu và hạt của món (bóng và điểm sáng theo "3 lớp màu").
          3. `fx.size`: tỉ lệ và số hạt của preset, cỡ lõi và độ dài tia.
          4. Sprite của món: bóng món, dư ảnh, mảnh vỡ.
          5. Tag đầu tiên của món theo thứ tự `CAT`, `WEAPON`, `FOOD`, `ARMOR`, `GEM`, `ACCESSORY`: hình hạt miệng món. `CAT` dấu chân `5×5px`, `WEAPON` vệt chém (`DASH`), `FOOD` vụn tròn, `ARMOR` lục giác (`HEX`), `GEM` tinh thể (`CRYSTAL`), `ACCESSORY` dấu cộng (`PLUS`).
          6. `FNV-1a 32-bit(itemCode) mod 4`: mẫu tia của lõi va chạm. `0` là 4 tia thẳng, `1` là 4 tia chéo, `2` là 8 tia, `3` là 6 tia cách nhau `60°`.
        - **Bậc Rarity khi kích hoạt (lô W, W2, W-27):** `rarity` của món (catalog) cộng thêm lớp vào "Món kích hoạt" và "Va chạm"; mỗi bậc gồm mọi thứ của bậc dưới. Với cùng `fx.size` và cùng cấp đòn, tổng pixel đục của 1 lần kích hoạt (cộng mọi frame từ `t−3` tới `t+4`) tăng nghiêm ngặt từ `COMMON` tới `GODLY`. Không đo bằng frame đỉnh: vòng sóng của `RARE` và `LEGENDARY` vẽ ở `t+1..t+3`, sau frame đỉnh `t−1`. Màn Battle không vẽ khung, màu viền hay ký hiệu Rarity trên món.

          | Bậc | Thêm khi kích hoạt | `r` (số vòng sóng cộng thêm) | Trần hạt của 1 lần kích hoạt |
          | :-- | :-- | :-: | :-: |
          | `COMMON` | nền của W1: 3 dư ảnh, 8 hạt miệng món, lõi và tia, mảnh vỡ `6 / 10 / 16` theo cấp đòn | `0` | `51` |
          | `RARE` | 1 vòng sóng | `1` | `51` |
          | `EPIC` | 5 dư ảnh (ở các điểm `p − k/6`, `k = 1 .. 5`); mỗi cấp đòn thêm 4 mảnh vỡ (`10 / 14 / 20`) | `1` | `57` |
          | `LEGENDARY` | thêm 1 vòng sóng nữa; Hero panel của địch có viền trong `4px` màu `fx.color` ở tick `t` (viền Debuff cùng tick thì viền Debuff thắng) | `2` | `57` |
          | `GODLY` | vệt lao (dấu Canvas): hình chữ nhật `128×64px` 3 lớp màu với 2 sọc `#ffffff` cao `4px`, ở hàng của tâm thanh máu đích, chạy từ đường giữa sân `x 640` tới tâm thanh máu trong 2 tick `t − 2`, `t − 1`; 1 lớp `#181425` độ đục `0.25` phủ `arena-bg` (dưới 2 Balo) ở 3 tick `t − 1 .. t + 1` | `2` | `57` |
          | `UNIQUE` | như `GODLY`; nhân vật Class của bên sở hữu món có viền cứng `1px` màu `fx.color` (4 `drop-shadow`, blur `0`) trong 4 tick `t .. t + 3` | `2` | `57` |

          - Trần hạt là preset `fx` (tối đa `24` hạt ở `LARGE`) cộng dư ảnh, hạt miệng món và mảnh vỡ. Lớp tối của `GODLY` là 1 node FX DOM trong ngân sách `24` node, không phải pixel đục (độ đục `0.25`); nhiều món `GODLY` cùng lúc dùng chung 1 lớp.
          - Món không có `DAMAGE` không có bóng món, dư ảnh, va chạm hay vệt lao: `r` vòng sóng của bậc vẽ quanh tâm món ở `t + 1 .. t + 3`, và lớp tối của `GODLY` / `UNIQUE` vẫn có.
          - `prefers-reduced-motion: reduce`: không lớp nào của bảng này được vẽ.
        - Shop (QU6, mọi món): khi Mua và khi thả hợp lệ vào lưới, phát `fx.voice` và 1 "dấu" DOM màu `fx.color` cỡ theo `size` tại món (tối đa `6` node FX, trong ngân sách `24` node, không Canvas ngoài `app/arena/vfx/`). Tooltip của món có dòng "Hiệu ứng: {tên preset}" kèm ô màu `fx.color`. Món không có trigger phát event trong trận (chỉ `PASSIVE`, `SHOP_START`, `SHOP_END`, `SHOP_ROLL`: `PIGGY_BANK`, `BONGO_CAT`, `RGB_GAMING_MOUSE`, `TOPAZ_GEM`) chỉ dùng `fx` ở 3 chỗ này.
        - `prefers-reduced-motion: reduce`: không hạt, không dấu DOM; voice vẫn phát (âm thanh không phụ thuộc motion). Tắt tiếng: `0` lần `start()`.
        - **Trang xem trước:** route `/dev/fx` chỉ có trong build dev và e2e (cờ môi trường Angular), không có trong build production. Trang liệt kê 84 món theo thứ tự `items.json`; bấm 1 món thì phát `fx` của nó trên Canvas VFX qua `BattleReplayScheduler` bằng 1 replay tổng hợp (1 `ItemTriggered`, thêm 1 `AttackResolved` nếu món có `DAMAGE`), và phát `fx.voice`. Trang chỉ gọi `GET /api/catalog`.
    - **Màn kết quả Round (Phase 5 V6, QV12):** hiện ngay sau `Ended` (hết trận hoặc Skip) và thay việc tự mở Combat Log. Không thêm mutation. Client gọi `GET /api/runs/{runId}` ngay lúc `Ended` (`docs/STATECHART.md` mục 5 `ReadRun`), rồi hiện màn trong `≤ 500ms` tính từ `Ended`. Màn nằm trong `app/round-result/`, ngoài `app/arena/`, nên được dùng CSS keyframes và `element.animate()`. V6 chỉ làm hình và chữ. Từ V2, lúc màn hiện thì phát stinger thắng / thua (mục 7.1.1 "Âm thanh", "Stinger"); không có tiếng mèo Class (QV15).
      - Phần tử `data-testid="round-result"` (khung `frame-parchment` trên `arena-bg`) mang `data-outcome` (`WIN` / `LOSS` / `DRAW`), `data-trophies` và `data-hearts` (số sau trận).
      - Hàm thuần `roundResultView(replay, run)` (`run` là `RunState` vừa đọc ở `ReadRun`) trả: `outcome` của `BattleReplay`; Cúp sau = `run.trophies`, Cúp trước = sau `− trophyDelta`; Tim sau = `heartsRemaining`, Tim trước = sau `+ 1` khi `LOSS`, bằng sau khi khác; `incomeGold = base + interest + streak` của `run.economy.lastIncome`.
      - `incomeGold` chỉ có khi `run.phase` là `SHOP` hoặc `SUBCLASS_SELECT`, tức Run vừa sang Round mới và đã cộng thu nhập (mục 1.2, `docs/STATECHART.md` mục 1). `ENDED` không cộng thu nhập. `VICTORY_CHOICE` cũng chưa cộng (thu nhập chỉ cộng khi chọn Survival, mục 1.1), nên `lastIncome` lúc đó còn là của Round trước và không được hiện.
      - Băng rôn `ui/round/banner-{win,lose,draw}.png` (3-slice) ghi "Thắng!", "Thua!" hoặc "Hòa". Hàng 10 ô cúp có nhãn "Cúp": `min(trophies, 10)` ô `ui/round/trophy-full.png`, còn lại `trophy-empty.png` (`48×48`); khi `trophies > 10` (Survival) thêm chữ `+{trophies − 10}`. Hàng 5 ô tim có nhãn "Tim": các tim còn là `heart-full.png`, các tim đã mất là `heart-broken.png` (`48×48`). Dòng vàng `data-testid="round-result-income"` ghi "+{incomeGold}g", chỉ có khi có `incomeGold`.
      - Hoạt ảnh 4 chặng (`ROUND_RESULT_MOTION`, Phase 6.5): Chặng 1 Banner (`0–450ms`) → Chặng 2 Trophy/Heart (`550–1450ms`: `LOSS` tim vỡ 4 frame `steps(4, end)`; `WIN` cúp bay vào ô đích bật sáng `#fee761`) → Chặng 3 Income+Coins (`1550–2150ms`, tối đa `5` đồng xu, chỉ có khi `incomeGold !== undefined`) → Chặng 4 Buttons (`2200–2450ms`, hoặc `1550ms` khi không có thu nhập, trượt nhẹ `+8px → 0`, focus sẵn "Tiếp tục"). `DRAW` chỉ hiện băng "Hòa", Cúp và Tim không đổi. `data-trophies`, `data-hearts` mang số sau trận ngay từ frame đầu.
      - `pointerdown` hoặc `keydown` ở bất kỳ đâu trên màn: mọi animation của màn kết thúc trong cùng frame và màn hiện trạng thái cuối; sự kiện vẫn chạy hành vi thường của nó (bấm trúng nút thì nút vẫn chạy). `prefers-reduced-motion: reduce`: hiện thẳng trạng thái cuối, không animation.
      - **Máu còn lại (lô W, W5, W-23):** dòng `data-testid="round-result-hp"` ghi "Máu còn lại: Bạn {hp trái} · Đối thủ {hp phải}", lấy `leftFinal.hp` và `rightFinal.hp` của `BattleEnded`, để màn tự nói vì sao thắng hay thua mà không cần mở Nhật ký trận.
      - **Nút chính nhận focus (lô W, W5, W-22):** "Tiếp tục" là nút chính của màn: chữ `20px`, cao `48px`, rộng `≥ 200px`, và nhận focus ngay khi màn hiện, nên `Enter` đi tiếp. `keydown` có `repeat` (phím đang giữ từ màn Battle, ví dụ trên nút Bỏ qua) không kích nút này. "Nhật ký trận" là nút phụ `btn-wood`.
      - 2 nút: "Tiếp tục" (`data-testid="round-result-continue"`) đi tiếp như đóng Combat Log trước V6 (Overlay Auto-Craft nếu `crafted` khác rỗng, rồi nhánh `RunCheck`); "Nhật ký trận" (`data-testid="round-result-log"`) mở Combat Log, đóng Combat Log thì quay lại màn kết quả ở trạng thái cuối.
      - Reload khi đang ở màn kết quả mở thẳng màn theo `RunCheck` từ `RunState` (như reload từ `Fighting` tới `CraftOverlay`, `docs/STATECHART.md` mục 5); màn kết quả không hiện lại.
    - **Post-Battle Combat Log:** Biểu đồ ngang thống kê từng món gây bao nhiêu dmg / tạo bao nhiêu Block / hồi bao nhiêu HP, lấy nguyên `damageDealt`, `blockGained`, `hpHealed` của `summary.left` và `summary.right` theo thứ tự trong `summary`. Từ V6 Combat Log không tự mở sau trận của Run; người chơi mở nó bằng nút "Nhật ký trận" của màn kết quả Round. Route replay chia sẻ không có màn kết quả Round và giữ nguyên luồng Combat Log của nó (`docs/STATECHART.md` mục 5.1).
    - **Overlay Auto-Craft:** Hiện sau nút "Tiếp tục" của màn kết quả Round (trước V6: sau Combat Log) khi `crafted` không rỗng. Mỗi dòng ghi tên món đích (`name` trong catalog của `resultItemCode`) và nơi đặt theo `placedIn` (`GRID` = Balo, `STORAGE` = Storage Box).
    - **Sau trận:** Luồng màn hình từ FIGHT tới Shop Round mới, Victory hoặc Game Over nằm ở `docs/STATECHART.md` mục 5.
    - **Modal chọn Subclass (Phase 5 T3):** hiện khi `phase SUBCLASS_SELECT` (sau trận hoặc sau reload), che màn Shop; mọi thao tác Shop / Grid bên dưới bị khóa. 3 thẻ theo thứ tự `subclassOffer`, mỗi thẻ vẽ sprite món Relic cùng mã và Rich Hover Tooltip đầy đủ của món đó (tên `vi` của Relic là tên Subclass). Chọn 1 thẻ gửi `POST /subclass` (có `Idempotency-Key`); reply `200` áp `RunState` mới và mở Shop. Khi Túi Class và `STARTER_BACKPACK` không còn ô trống và Storage Box có 12 mục (mục 2.1 "Hết chỗ"), modal ghi 1 dòng cảnh báo "Balo và Storage Box đã đầy: Thánh Vật sẽ không được đặt".
    - **HUD từ Phase 5 T3:** khi Run có `subclassCode`, badge Subclass cạnh badge Class ghi tên Subclass. Khi `status SURVIVAL`, ô Cúp ghi `Survival {round}/18` thay cho `{trophies}/10`.
    - **Modal Victory choice (Phase 5 T3):** hiện khi `phase VICTORY_CHOICE`, ghi Round, Cúp, Tim, Class, có 2 nút "Dừng ăn mừng" (`POST /victory-choice` `STOP`) và "Survival" (`SURVIVAL`). `STOP` dẫn tới Victory modal; `SURVIVAL` dẫn tới Shop của Round kế.
    - **Màn kết thúc:** Victory modal (`status VICTORY`, gồm cả Survival đã kết thúc) và Game Over summary cùng ghi Round, Cúp, Tim, Class lấy từ `RunState`, và cùng có nút "Ván mới" (`data-testid="new-run-button"`, trước U4 ghi "Run mới") về thẳng màn chọn Class, không hộp xác nhận. Victory modal không có nút Survival; lựa chọn đó chỉ ở modal Victory choice. Từ V6 cả hai màn hiện thêm hàng 10 ô cúp và hàng 5 ô tim của "Màn kết quả Round" (cùng asset `ui/round/*`, cùng luật `+{trophies − 10}` của Survival), ở trạng thái cuối lấy từ `RunState`, không hoạt ảnh, nên reload hiện đúng màn đó. Từ V2 màn kết thúc phát stinger và nhạc `menu` theo mục 7.1.1 "Âm thanh" ("Stinger"). Từ lô W (W5, W-24): Cúp và Tim chỉ hiện 1 lần, bằng hàng cúp và hàng tim (2 ô chữ "CÚP x/10", "TIM x/5" lặp lại bị bỏ); màn mang `data-trophies` và `data-hearts` như `round-result`; Round và Class vẫn ghi bằng chữ. "Ván mới" là hành động duy nhất của màn nên là nút chính: chữ `20px`, cao `48px` (nút "Ván mới" trên HUD giữ `16px`).
    - **Chia sẻ replay (Phase 5 T3):** Combat Log sau trận có nút "Chia sẻ" (`data-testid="share-replay"`, `ui/icon-share.png`) chép `<origin>/replays/<battleId>` (`battleId` của `BattleReplay`) vào clipboard và báo "Đã chép link". Route `replays/:battleId` đọc `GET /api/battles/{battleId}/replay` (schema `PublicReplay`, không có `runId`) và phát replay chỉ đọc bằng đúng player của màn Battle (Nhịp phát, Game Feel, Skip, Combat Log từ `summary`). Route này không đọc hay sửa Run nào: không gọi `/api/runs/**`, đóng Combat Log không dẫn tới Shop, và có nút "Về MeowMeta" đi tới `/`. Id không phải UUID hoặc reply `404` hiện thông báo "Không tìm thấy trận này" kèm nút "Về MeowMeta", không halt; reply sai hợp đồng thì halt như mục 2 của `docs/STATECHART.md`.
- **Sạp Chợ Cóc (Phase 5, thay Shop Dock):** Chỉ đổi hình và cách thao tác; luật Shop mục 2.5 (giá, seed Roll, Reserve, hoàn tiền) giữ nguyên. Ở `1280×720`: lưới Balo và Storage Box giữ chỗ và cỡ; dải dưới `y 512–712` là sạp; Storage Box (sọt tre) ở cột phải, dưới nó là bảng phấn, thúng Thu mua, lon tiền và chỗ của Dì Tư Mèo (Phase 5 T4b). Container sạp giữ `data-testid="shop-dock"`.
  - **Bố cục lô U (U2, QU5):** Balo là tâm điểm của màn Shop; Storage Box nhỏ hơn lưới và dùng đúng cỡ ô của lưới (mục 7.1 "Storage Box"), thúng Thu mua ngay dưới Storage Box; hàng sạp ở dưới; dây giật bạt "Bày lại" và nút **ĐÁNH!** đứng cạnh nhau ở mép phải. U2 sửa các tọa độ gắn với bố cục cũ (dải sạp `y 512–712` của `marketLayout`, vùng có hình của `market-bg-mid`, test vừa khung sạp, mục tiêu của `assertFlatAncestors`) trong GDD và test cùng 1 diff (QU5). Luật R1 (mặt phẳng thao tác phẳng) và R2 giữ nguyên.
  - **Nền dịu lại (U2, B07):** 2 lớp `market-bg-far` / `market-bg-mid` mang `filter: saturate(0.65)` (giảm bão hòa `35%`) và 1 lớp phủ `#181425` độ đục `0.35`; các lớp này là anh em của mặt phẳng thao tác nên R1 không đổi. Chiếu cói phủ thêm `#181425` độ đục `0.3`, không có họa tiết nổi. Lồng không có mèo (`cage-empty`) mang `filter: saturate(0.4)` trên lớp trang trí của lồng.
  - **Lớp tối sau lưới (lô W, W4, W-12):** 1 lớp `#181425` độ đục `0.5` phủ đúng khung lưới Balo `576×448`, nằm sau mặt phẳng thao tác và là anh em của nó (R1 không đổi), `pointer-events: none`. Lý do: dải mái bạt sọc của `market-bg-mid` trong khung lưới (`y 60–150`) có tương phản nội tại `3.19:1`, nên ô Túi đặt ở hàng `0–1` chỉ đạt `1.5–2.5:1` với sọc sáng. Sau W4, tương phản nội tại của dải đó trong khung lưới `≤ 2:1`.
  - **Chiếu và lồng:** 5 offer `shop.slots` chia 2 vùng: offer có tag `CAT` vào **lồng tre Mèo Meme** trên bạt sọc (`data-testid="market-cage"`), còn lại bày trên **chiếu cói** (`data-testid="market-mat"`). Mỗi vùng giữ thứ tự `slotIndex` từ trái sang phải; mỗi ô giữ `data-testid="shop-slot-<slotIndex>"`. Ô `128×128` vẽ sprite theo `thumbnailCellPx` (`1×1`, `1×2`, `2×1`, `2×2` ở `1:1`; `1×3` ở `1:2`). Mỗi món lệch `±4px` (pixel nguyên) theo `hash(round, slotIndex)`, đặt bằng `left` / `top`. Lồng co theo số mèo; lồng trống vẫn hiện 1 ô.
  - **Dấu vết trên sạp:** dưới mỗi món là khăn lót theo Rarity và thẻ giá carton; On Sale có bảng carton `-50%` (`data-testid="slot-sale"`) và giá gốc gạch trên thẻ giá; ô Reserve có nơ lạt đỏ "Giữ hàng"; nút Reserve là nút icon nơ lạt, chữ "Giữ hàng" nằm ở `title` và `aria-label` vì nút có chữ không vừa ô `128px` cạnh thẻ giá (U4), và giữ `data-testid` cũ; ô đã mua hiện bìa "ĐÃ BÁN".
  - **Ký hiệu Rarity và hình dạng (U2):** ngoài màu khăn lót, thẻ giá mang ký hiệu Rarity `ui/rarity-<rarity>.png` (`16×16`, vẽ bằng `tools/build_ui_kit.py`): `COMMON` chấm tròn, `RARE` hình thoi, `EPIC` tam giác, `LEGENDARY` vương miện, `GODLY` tia chớp, `UNIQUE` vòng xoắn; Tooltip dùng cùng ký hiệu. Hàm `raritySymbol(rarity)` trả tên file và `aria-label` (tên Rarity tiếng Việt), 6 giá trị khác nhau. Mỗi ô sạp có sơ đồ chiếm ô `data-testid="slot-footprint"`: lưới `W×H` ô `8px` theo `cells` của món ở góc `0°`, ô chiếm tô `#ead4aa`, ô trống trong suốt.
  - **Cỡ đọc được trên sạp (lô W, W4, W-08):** giá trên thẻ giá cỡ `20px` (đúng luật "số dùng `20px`" của mục 7.1.1; trước đó `16px`). Thẻ giá cao `24px` (`ui/market/price-tag.png` vẽ lại `48×24`, 3-slice `12`) và mang ký hiệu Rarity `24×24` `ui/rarity-<rarity>-24.png` (6 file vẽ bằng `tools/build_ui_kit.py`, cùng 6 hình với bản `16×16`; Tooltip giữ bản `16×16`). Nút Giữ hàng có vùng bấm `32×32`. Mọi phần tử của ô vẫn nằm trong `shop-dock`. Tên món không hiện trên sạp (W-10: giữ như cũ); Rarity đọc được lúc nghỉ nhờ ký hiệu này và mục 7.1.1 "Bậc Rarity lúc nghỉ".
  - **Dây giật bạt (Roll; luật kéo chốt ở Phase 5 V4, QV9):** sợi dây thừng tua đỏ treo ở mép phải chiếu, là `<button data-testid="roll-button">` (giữ `data-free-rolls`), thẻ gỗ ghi "Bày lại · 2g", "Miễn phí" khi `shop.freeRolls > 0` (mục 1.2) hoặc chữ xám khi không đủ Vàng. Gọi `dy` là quãng kéo xuống tính bằng pixel; dây giãn `min(dy, 48)` px nguyên. Hàm thuần `ropePull(dyPx)` trả `{ stretchPx, fires }`.
    - Thả với `dy ≥ 40` thì Roll (`fires`). Thả với `0 < dy < 40` thì dây bật lại, không Roll.
    - Click (thả với `dy = 0`) không Roll: dây giật nhẹ và thẻ gỗ hiện "Kéo xuống để bày lại" trong `2000ms` (timer của Shop) rồi về chữ cũ. Trước V4 click là Roll.
    - Bàn phím: khi dây đang focus, giữ `Enter` hoặc `Space` đủ `400ms` thì Roll đúng 1 lần cho lần nhấn đó (lặp phím `repeat` không Roll thêm). Nhả trước `400ms` thì không Roll, dây giật nhẹ và hiện cùng gợi ý như click.
    - Request gửi ngay lúc Roll được kích, state mới áp ngay. Không đủ Vàng và `freeRolls = 0`: lần kéo hoặc giữ phím đủ ngưỡng làm dây giật cục, không gửi request (`ROLL_REFUSED`, mục 7.1.1 "Dì Tư Mèo"). Từ U2 (B14) thẻ gỗ "Bày lại" vẽ như 1 nút: khung `btn-wood` có trạng thái hover / pressed (utility `tactile`, mục 7.1.1) và vòng focus, đứng ngay bên trái nút **ĐÁNH!**.
  - **Tấm bạt quét** (`data-testid="roll-tarp"`, trang trí, `pointer-events: none`): mỗi Roll quét từ phải sang trái phủ chiếu và lồng khoảng `140ms`, bị giật đi khoảng `160ms`, rồi hàng mới bật vào so le (mục 7.1.1 "Shop"). Món Reserve nằm trên lớp bạt. Khi Shop của Round mới mở, bạt kéo ra khỏi sạp 1 lần và dây đèn mái bạt bật sáng theo bậc.
  - **Thúng Thu mua** (Sell zone, giữ `data-testid="sell-zone"`): thả món hoặc Túi bán được vào thúng thì Bán (mục 2.5). Khi món đang cầm đè thúng, **bảng phấn** cạnh thúng (`data-testid="sell-chalkboard"`) ghi "Dì trả {refund}g", `refund` đúng số hoàn của mục 2.5.
    - Món đã mua (trong lưới hoặc Storage Box) đang cầm đè thúng: thúng hiện thêm nhãn `data-testid="sell-preview"` "Bán +{refund}g", cùng số với bảng phấn (U3).
    - Offer của sạp (chưa mua) đang cầm đè thúng: không có `sell-preview`; thúng hiện câu "Chưa mua thì không bán được" trên bảng nền `#181425`, chữ `#ead4aa` (tương phản `≥ 4.5:1`, B02).
  - **Lon tiền** (`data-testid="money-tin"`): lon sữa bò cạnh ghế Dì Tư, đích bay của xu khi Mua và nguồn bay của xu khi Bán (mục 7.1.1 "Xu bay").
  - **Nhãn và Tooltip của bảng phấn và lon tiền (QU8, U2, B09):** cả hai giữ đúng vai trò trên (thiết kế có chủ ý). Bảng phấn luôn có nhãn phía trên, lon tiền có nhãn "Lon tiền" phía dưới, chữ HTML `16px`. Từ lô W (W4, W-11) nhãn bảng phấn là "Giá thu" (trước đó "Thu mua", lặp với chữ "THU MUA" trên thúng cách `60px`). Khi không cầm món nào, bảng ghi "Trả {sellRefundPermille mặc định / 10}% giá gốc" (`50%`) thay vì để trống; khi món đang cầm đè thúng, bảng ghi "Dì trả {refund}g" như cũ. Hover khi không cầm gì hiện Tooltip: bảng phấn "Thả món đã mua vào thúng để bán, dì trả {sellRefundPermille / 10}% giá gốc" (mặc định `50%`); lon tiền "Tiền mua bán đi qua lon của Dì Tư". Đang cầm món thì không hiện 2 Tooltip này.
  - **Nút chính ĐÁNH! (QU3, U1, B05):** nút vào trận (trước lô U ghi "FIGHT!") hiện chữ "ĐÁNH!" và giữ `data-testid="fight-button"`, ở góc phải dưới, bên phải "Bày lại". Nền đỏ `#e43b44`, viền vàng `#feae34` `2px`, chữ `28px`; là nút duy nhất của màn Shop dùng màu CTA `#e43b44`. Nút chỉ disabled khi `POST /battles` đang chờ (`docs/STATECHART.md` mục 5 `Fighting`).
    - **Đếm ngược hủy được (Phase 5 V4, QV8):** bấm ĐÁNH! không gửi request ngay mà bắt đầu đếm ngược `3000ms` (`docs/STATECHART.md` mục 5 `FightCountdown`). Trận chạy đồng bộ ngay khi server nhận `POST /battles`, nên chỉ hủy được trước lúc gửi.
    - Trạng thái nút là discriminated union `idle | counting(remainingMs) | fighting`, chạy bằng timer của Shop (ngoài `app/arena/`, nên được phép). Trong lúc đếm, nút vẫn bấm được và ghi "Hủy · {ceil(remainingMs / 1000)}" (`3`, `2`, `1`); phần tử `data-testid="fight-countdown"` mang `data-remaining-ms`.
    - Đếm xong thì gửi `POST /battles` kèm `Idempotency-Key` như cũ, rồi `fighting`. Bấm lại nút hoặc nhấn `Esc` trong lúc đếm thì về `idle`, không gửi request, Run giữ nguyên.
    - Trong lúc đếm, mọi thao tác Shop / Grid bị khóa: `pointerdown` vào món không nhấc món, dây giật bạt, Giữ hàng, Chế độ Túi và phím xoay không làm gì; nút "Ván mới" và "Công thức" disabled. Nút Âm thanh và Toàn màn hình vẫn dùng được (không đổi state Run). Đếm xong hoặc hủy thì mở khóa ngay.
    - `prefers-reduced-motion: reduce` vẫn đếm đủ `3000ms`, chỉ không có animation. Reload trong lúc đếm mở lại Shop, không có trận nào.
    - Đây là ngoại lệ duy nhất của R2 (mục 7.1.1 "Lớp 2.5D"): request bị hoãn có chủ ý bởi timer đếm ngược. Hoãn này không chờ animation nào.
  - **Mặt phẳng thao tác:** lưới, Storage Box, thúng Thu mua, dây giật bạt, hitbox món trên chiếu / trong lồng và lớp món đang kéo nằm trên 1 mặt phẳng; mọi tổ tiên của chúng có computed `transform`, `perspective`, `filter`, `contain` (paint / layout) và `will-change: transform` là `none` / `auto`. Lớp trang trí (bạt, song lồng phía trước mèo, dây đèn, nền) là anh em của mặt phẳng hoặc con `.skin` của hitbox, luôn `pointer-events: none`, và không code nào chờ animation xong mới đổi state hay gửi HTTP (`docs/tickets/phase-5.md` R1, R2).

### 7.2. Quy chuẩn Đồ họa 0 đồng (`tools/pixelize.py`)
- Ảnh gốc sinh từ AI lưu vào `raw-assets/` (gitignored), chạy `tools/pixelize.py` xuất ra `frontend/public/assets/sprites/`.
- Tự động scale theo đúng kích thước ô lưới `64px/ô` (`1×1 → 64×64`, `1×2 → 64×128`, `2×1 → 128×64`, `2×2 → 128×128`, `1×3 → 64×192`, `4×3 → 256×192`) bằng **`BOX`** với premultiplied alpha (tránh ám viền từ pixel trong suốt), xóa nền `rembg`, ép bảng màu **Endesga 32**, viền đen `#000000` `1px` (chế độ sprite món; chế độ ảnh UI dùng `#181425`, xem dưới).
- Angular render bằng `image-rendering: pixelated;`.
- UI kit (nền màn, khung, ribbon, ô Túi, ô khóa, nút, icon, con trỏ, và bộ sạp Chợ Cóc `ui/market/*` vẽ bằng code của mục 7.1.1, gồm `cloth-<rarity>`, `sale-sign`, `sell-basket` / `sell-basket-active`) không đi qua `pixelize.py`: `shop-bg.png` và `arena-bg.png` do user vẽ tay; khung, `ribbon-banner`, `page-bg-tile`, ô Túi, `cell-locked`, nút `btn-{fight,gold,wood,blue}-{idle,hover,pressed}` và `btn-disabled`, bộ sạp `ui/market/*` vẽ bằng code và icon HUD `icon-gold`, `icon-heart`, `icon-trophy`, `icon-craft` và con trỏ `cursor-default`, `cursor-grab` vẽ bằng code trong `tools/build_ui_kit.py`; 13 file 7Soul1 (2 icon + 11 icon status) giữ CC0 (mục 7.1.1 "UI kit").
- Ảnh nhân vật Class `frontend/public/assets/sprites/heroes/<CLASS>.png` (`160×240`) do user vẽ tay và không đi qua `pixelize.py`.
- Ảnh Chợ Cóc (Phase 5): 2 lớp nền `ui/market/market-bg-{far,mid}.png` (`1312×736`) và 9 ảnh Người bán `ui/market/shopkeeper-<mood>.png` (`192×192`) sinh bằng Google Gemini theo yêu cầu của user. Ảnh gốc lưu `raw-assets/market/` (gitignored), chuẩn hóa bằng chế độ ảnh UI của `tools/pixelize.py` (đúng khung, Endesga 32, alpha `0`/`255`), user duyệt từng file trước khi commit. Đây là các ảnh UI duy nhất đi qua `pixelize.py`.
- **Chế độ ảnh UI của `tools/pixelize.py` (Phase 5 T4):** chạy khi có `--frame W×H` (pixel, khung tùy ý) và `--name <tên-file>` (chữ thường, gạch nối) thay cho `--code` / `--size`; ghi `<out>/<tên-file>.png` (`--out` mặc định `frontend/public/assets/ui/market/` ở chế độ này). Chế độ sprite món hiện có (`--code`, `--size`, `64px/ô`) giữ nguyên đầu ra từng byte.
  - `--fit cover`: co / giãn bằng `BOX` (premultiplied alpha) cho tới khi phủ kín khung, rồi cắt phần thừa đều 2 bên (ảnh nền). `--fit contain`: cắt theo nội dung đục như chế độ sprite (hoặc theo `--source-box` khi có), co cho vừa khung, canh giữa ngang (nhân vật).
  - `--source-box x0,y0,x1,y1`: cắt ảnh gốc theo hộp pixel này (tọa độ ảnh gốc, `x1` / `y1` không tính, như `PIL.Image.crop`) trước khi fit, dùng được với cả `cover` lẫn `contain`. Với `contain`, hộp thay cho bước cắt theo nội dung đục. Dùng cho 9 ảnh `shopkeeper-*` với cùng 1 hộp, để ghế giữ đúng vị trí giữa các mood, và để cắt bỏ dấu ✦ của Gemini khỏi 2 ảnh nền `market-bg-{far,mid}`.
  - `--baseline Y`: hàng pixel đục thấp nhất của ảnh ra nằm đúng ở `y = Y` (`188` cho `shopkeeper-*`); không có thì canh giữa dọc.
  - `--opaque`: không xóa nền, mọi pixel alpha `255` (`market-bg-far`). Mặc định là trong suốt: xóa nền bằng `rembg`, bằng `--magenta-key`, hoặc không xóa với `--no-rembg` khi ảnh gốc đã trong suốt; alpha ép về `0` / `255` theo ngưỡng `128`. `--opaque`, `--magenta-key` và `--no-rembg` loại trừ nhau.
  - `--magenta-key`: xóa nền magenta đặc theo màu: pixel có `min(R, B) − G ≥ 64` thành alpha `0`. Dùng thay `rembg` cho ảnh Gemini trong suốt (`market-bg-mid`, 9 `shopkeeper-*`), vì `rembg` để lại viền và lỗ magenta.
  - **Dấu ✦ của Gemini:** dấu ✦ hiện trên ảnh Gemini không được có trong file nào đã commit. Chỉ được bỏ dấu này bằng cách cắt (`--source-box`), không bao giờ bằng sửa pixel (tô, vá, vẽ đè).
  - `--outline`: viền `1px` màu `#181425` (màu tối nhất của Endesga 32, `UI_OUTLINE_RGBA`) quanh vùng đục (bật cho nhân vật, tắt cho ảnh nền). Mặc định tắt. Chế độ sprite món giữ viền đen `#000000` (`OUTLINE_RGBA`); chế độ ảnh UI không dùng màu đó vì ảnh UI chỉ được chứa màu Endesga 32.
  - Luôn ép bảng màu Endesga 32; cùng ảnh gốc và cùng tham số ra cùng từng byte. Lệnh đã chạy (file gốc, tham số) ghi vào báo cáo ticket để làm lại được.

### 7.3. Kiến trúc Backend, 4 Chốt chặn Lauren Tan & An toàn Tài khoản Kiro
- **Cấu trúc Monorepo:**
  - `AGENTS.md` (<80 dòng — quy tắc làm việc cho AI agents).
  - `docs/GDD.md`, `docs/STATECHART.md`, `docs/API_CONTRACT.yaml` (sinh TypeScript DTO cho Angular), `docs/FEATURE_MAP.md`.
  - `catalog/` (Data-Driven JSON/YAML cho 80 món đồ, 26 công thức, 4 Class & 12 Subclass).
  - `tools/pixelize.py` (pipeline chuẩn hóa pixel art Endesga 32).
  - `backend/battle-engine`: Pure Java 21 (zero Spring/JPA, fixed-point integer math).
  - `backend/game-server`: Spring Boot 4, PostgreSQL + Flyway, Redis + Redisson (Distributed Lock cho Shop/Grid API: `tryLock` không chờ theo `runId`, tranh chấp trả `409 RUN_LOCKED`; Ghost Matchmaking cache + Bot Fallback). Bản ghi Idempotency nằm trong bảng Postgres, ghi cùng transaction DB với mutation.
  - `docs/events/`: JSON Schema và fixture cho sự kiện Kafka Phase 6 (`battle-recorded.v1.schema.json`).
  - `backend/meta-analytics`: Spring Boot 4 Kafka consumer + Spring Boot Actuator (`health`, `prometheus`) cho Meta Winrate Dashboard (không REST gameplay, không kết nối Postgres/Redis — Q1).
  - `ops/`: cấu hình scrape Prometheus (`ops/prometheus/`) và datasource / dashboard Grafana provision sẵn (`ops/grafana/`).
  - `frontend`: Angular 21 (Standalone, Signals, OnPush, Tailwind CSS).
- **Phase 6 — Pipeline Analytics, Bảng Metric & Topology Deploy (Q1–Q5 đã khóa):**
  - **Quy tắc chung (Q1–Q5):** Không đổi `battle-engine`, `catalog/`, `catalog/schema/` hay REST trong `docs/API_CONTRACT.yaml`. Sự kiện được dựng ở `game-server` sau khi trận chạy xong.
    - **Luật đếm (Q2):** Mỗi trận đếm đúng `1` lần cho bên người chơi (bên trái, `Run` đang `FIGHT`). Không đếm bên ghost (ghost là snapshot cũ của `Run` khác và `Run` đó đã được đếm ở trận của chính nó). Trận gặp `BOT` vẫn được đếm và gắn nhãn `opponent_kind` (`GHOST` / `BOT`) để dashboard lọc.
    - **Luật đếm Crafted Item (Q3):** Trận được tính cho món ghép `X` khi `X` nằm trong lưới Balo của người chơi lúc `FIGHT` (khớp tập mảnh của `GhostSnapshot.of(fighting)`, không tính Storage Box); nhiều bản `X` trong lưới chỉ tính `1`. Món vừa tự động ghép sau trận (`crafted[]`) không tính cho trận đó. Công thức winrate chung: `WIN / (WIN + LOSS + DRAW)` (`DRAW` tính là không thắng).
    - **Giao nhận & Khử trùng lặp (Q4):** `game-server` ghi `1` dòng vào bảng `analytics_outbox` (Flyway `V7`) trong **cùng transaction PostgreSQL** với `runs.save(after)`, `replays.insert(...)` và `idempotency_records`. Gửi lại `POST /api/runs/{runId}/battles` cùng `Idempotency-Key` trả response đã lưu và không ghi dòng outbox mới. Khi Kafka sập, `POST /battles` vẫn commit và trả `201` với dòng outbox ở `PENDING`. Relay nền định kỳ đọc batch `PENDING` theo `created_at ASC` với `FOR UPDATE SKIP LOCKED`, gửi lên Kafka khóa `battleId` (`acks=all`), nhận broker ack thì cập nhật `PUBLISHED` và `published_at`; lỗi giữ `PENDING`, tăng `attempts` và lưu `last_error` (vòng đời ở `docs/STATECHART.md` mục 6). Giao nhận **at-least-once**; `meta-analytics` khử trùng lặp theo `battleId` trong in-memory state store cùng vòng đời với counter Micrometer (khi xóa consumer group offset `meowmeta-meta-analytics` và khởi động lại `meta-analytics`, cả counter lẫn tập `battleId` khởi tạo sạch để dựng lại toàn bộ metric từ topic mà không đụng `game-server` — Q1).
  - **Sự kiện `BattleRecorded` v1 (`docs/events/battle-recorded.v1.schema.json`):**
    - Topic chính: `meowmeta.battle-recorded.v1` · Dead-letter topic (DLT): `meowmeta.battle-recorded.v1.dlt` · Khóa message: `battleId` (UTF-8 canonical lowercase UUID) · Payload: JSON UTF-8, `additionalProperties: false`.
    - Consumer `meta-analytics` kiểm tra schema & miền đóng ở biên; payload sai không tăng counter thắng / thua, tăng `meowmeta_analytics_rejected_total`, đẩy bản ghi gốc sang `meowmeta.battle-recorded.v1.dlt`, commit offset và xử lý tiếp.

    | Field | Kiểu & Ràng buộc đóng | Nguồn dữ liệu trong `BattleService.fight(RunId)` |
    | :-- | :-- | :-- |
    | `schemaVersion` | `integer`, `const: 1` | Hằng số `BattleRecorded.SCHEMA_VERSION = 1`. |
    | `battleId` | `string`, canonical lowercase UUID | `battleId.toString()` từ `BattleId.random()` (trùng `battles.battle_id` và `BattleReplay.battleId`). |
    | `runId` | `string`, canonical lowercase UUID | `runId.toString()` (`Run.runId()`, trùng `battles.run_id`). |
    | `round` | `integer`, `1..18` | `run.round().value()` từ `atFight.run().round()` (Round vừa đánh, trước `RoundProgression.afterBattle`, trùng `battles.round`). |
    | `classCode` | `enum` (`CHAOS`, `RICH`, `EMO`, `TECH`) | `run.classCode().name()` từ `atFight.run().classCode()` (4 mã trong `catalog/classes.json`). |
    | `subclassCode` | `enum` (`NONE` + 12 mã trong `catalog/subclasses.json`; phải thuộc `classCode` nếu khác `NONE`) | `run.subclass().map(SubclassCode::value).orElse("NONE")` từ `atFight.run().subclass()` (`NONE` trước Round 5; giữ nguyên sau khi chọn kể cả khi bán relic). |
    | `craftedItemCodes` | `array<enum>` (duy nhất, tối đa 26, sắp xếp từ điển; phần tử thuộc 26 `result` của `catalog/recipes.json`) | Lọc `fighting.inventory()` (cùng tập với `GhostSnapshot.of(fighting)`) có `kind == ITEM`, `location instanceof OwnedPiece.Location.Grid` và `code` nằm trong tập `Recipe::result` của `catalog.catalog().recipes()`, `distinct()`, sắp xếp theo `ItemCode::value`; tính trước `craft.craft(fighting)`. |
    | `outcome` | `enum` (`WIN`, `LOSS`, `DRAW`) | `outcome.name()` từ `BattleOutcome.forLeftSide(ended.winner())`. |
    | `opponentKind` | `enum` (`GHOST`, `BOT`) | `opponent.kind().name()` từ `GhostMatchmaker.Opponent.kind()` (`BattleReplay.Opponent.Kind`). |
    | `recordedAt` | `string`, UTC RFC 3339 (`YYYY-MM-DDTHH:MM:SS(.fffffffff)?Z`) | `Instant.now(clock).toString()` lúc ghi trận trong `BattleService.fight` (khớp `battles.created_at`). |

  - **Bảng Metric Prometheus & Công thức PromQL (Dashboard Grafana "Meta Winrate", F-15):**
    - Mọi nhãn đều thuộc tập giá trị đóng (tối đa `96 + 156 + 1 = 253` chuỗi thời gian); tuyệt đối không dùng nhãn mở (`runId`, `battleId`, tên người chơi...).
    - Tập giá trị đóng của các nhãn:
      - `class_code` (4): `CHAOS`, `RICH`, `EMO`, `TECH`.
      - `subclass_code` (13): `NONE`, `DRIFT_KING`, `PYRO_CAT`, `NITRO_CHAOS`, `SHARK_TYCOON`, `GODFATHER`, `GEM_MOGUL`, `ABYSSAL_CRY`, `NIGHT_OWL`, `FATIGUE_MONARCH`, `OVERCLOCKER`, `ZERO_DAY_CAT`, `MECHA_FORGER`.
      - `item_code` (26, đủ 26 `result` của `catalog/recipes.json`): `COSMIC_MAXWELL_CAT`, `DJ_BONGO_CAT`, `ELECTRIC_FEATHER_DUSTER`, `FROST_POP_CAT`, `FROST_POT_LID_SHIELD`, `FULLSTACK_DEV_CAT`, `GALAXY_NYAN_CAT`, `GODFATHER_MAFIA_CAT`, `GODLY_GAMING_GEAR`, `IMMORTAL_CONICAL_HAT`, `INVINCIBLE_THUMBS_UP_CAT`, `KEYBOARD_WARRIOR`, `LEGENDARY_SANDAL`, `MIND_HACK_HUH_CAT`, `POP_CAT_FLAMETHROWER`, `ROYAL_PEARL_COFFEE`, `SACRED_FLAME_SANDAL`, `SPECIAL_NOODLE_PHO`, `SPICY_BANH_MI`, `SPIKED_HELMET`, `SUPREME_GIGACHAD_CAT`, `TURBO_GRAB_JACKET`, `TYCOON_BELUGA`, `VAMPIRE_EL_GATO`, `VENOM_KING_BANANA_CAT`, `VENOM_PIG_SPEAR`.
      - `outcome` (3): `WIN`, `LOSS`, `DRAW`.
      - `opponent_kind` (2): `GHOST`, `BOT`.

    | Metric Prometheus (Micrometer) | Kiểu | Nhãn (tập đóng) | Ý nghĩa & Panel F-15 sử dụng |
    | :-- | :-- | :-- | :-- |
    | `meowmeta_battles_total` (`meowmeta.battles`) | Counter | `class_code`, `subclass_code`, `outcome`, `opponent_kind` | `+1` cho mỗi trận hợp lệ, chưa trùng `battleId`. Dùng bởi **Total Battles**, **Class Winrate**, **Subclass Winrate**, kiểm tra T4 (`sum(meowmeta_battles_total)`) và đối soát T6 (`sum by (class_code, outcome)`). |
    | `meowmeta_crafted_item_battles_total` (`meowmeta.crafted.item.battles`) | Counter | `item_code`, `outcome`, `opponent_kind` | `+1` cho mỗi `item_code` duy nhất trong `craftedItemCodes` của trận hợp lệ. Dùng bởi **Crafted Item Winrate**. |
    | `meowmeta_analytics_rejected_total` (`meowmeta.analytics.rejected`) | Counter | *(không có nhãn)* | `+1` cho mỗi record trên `meowmeta.battle-recorded.v1` lỗi parse/schema và bị đẩy sang DLT. Dùng bởi **Rejected Events (DLT)**. |

    - **Biến lọc Dashboard Grafana:**
      - `opponent_kind`: biến Custom (`All` → `GHOST|BOT` mặc định, `GHOST`, `BOT`).
      - `min_samples`: ngưỡng mẫu tối thiểu (`1`, `3`, `5`, `10`, `20`; **mặc định `3`** để không hiển thị winrate nhiễu của `1–2` trận).
    - **Công thức PromQL các panel F-15** (nhánh `or (0 * ...)` đảm bảo hạng mục có `0` trận `WIN` và `>= $min_samples` trận vẫn hiển thị `0%` thay vì rỗng):
      - **Total Battles (Stat):** `sum(meowmeta_battles_total{opponent_kind=~"$opponent_kind"}) or vector(0)`
      - **Rejected Events (DLT) (Stat):** `sum(meowmeta_analytics_rejected_total) or vector(0)`
      - **Class Winrate (Table — cột Battles & Winrate):**
        - Battles: `sum by (class_code) (meowmeta_battles_total{opponent_kind=~"$opponent_kind"}) >= $min_samples`
        - Winrate: `(sum by (class_code) (meowmeta_battles_total{outcome="WIN", opponent_kind=~"$opponent_kind"}) or (0 * sum by (class_code) (meowmeta_battles_total{opponent_kind=~"$opponent_kind"}))) / (sum by (class_code) (meowmeta_battles_total{opponent_kind=~"$opponent_kind"}) >= $min_samples)`
      - **Subclass Winrate (Table — cột Battles & Winrate, gồm cả `NONE` cho Round 1–4):**
        - Battles: `sum by (subclass_code) (meowmeta_battles_total{opponent_kind=~"$opponent_kind"}) >= $min_samples`
        - Winrate: `(sum by (subclass_code) (meowmeta_battles_total{outcome="WIN", opponent_kind=~"$opponent_kind"}) or (0 * sum by (subclass_code) (meowmeta_battles_total{opponent_kind=~"$opponent_kind"}))) / (sum by (subclass_code) (meowmeta_battles_total{opponent_kind=~"$opponent_kind"}) >= $min_samples)`
      - **Crafted Item Winrate (Table — cột Battles & Winrate):**
        - Battles: `sum by (item_code) (meowmeta_crafted_item_battles_total{opponent_kind=~"$opponent_kind"}) >= $min_samples`
        - Winrate: `(sum by (item_code) (meowmeta_crafted_item_battles_total{outcome="WIN", opponent_kind=~"$opponent_kind"}) or (0 * sum by (item_code) (meowmeta_crafted_item_battles_total{opponent_kind=~"$opponent_kind"}))) / (sum by (item_code) (meowmeta_crafted_item_battles_total{opponent_kind=~"$opponent_kind"}) >= $min_samples)`
  - **Topology Deploy (`docker-compose.yml` + overlay `compose.deploy.yml`):**
    - Dev stack (`docker compose up -d`) chạy hạ tầng (`postgres`, `redis`, `kafka`, `prometheus`, `grafana`) và mở cổng host để `bootRun` / `npm start` kết nối.
    - Production deploy trên máy local (`docker compose -f docker-compose.yml -f compose.deploy.yml up -d --build`) thêm `game-server`, `meta-analytics`, `web` và đặt `ports: !reset []` cho các service nội bộ để **chỉ `web` (nginx) và `grafana`** mở cổng ra host.

    | Service | Image / Build | Cổng nội bộ | Cổng public (Deploy) | Healthcheck | Khởi động sau (`service_healthy`) |
    | :-- | :-- | :-: | :-: | :-- | :-- |
    | `postgres` | `postgres:17-alpine` | `5432` | *(nội bộ)* | `pg_isready -U $POSTGRES_USER -d $POSTGRES_DB` | — (Tầng 1) |
    | `redis` | `redis:7.4-alpine` | `6379` | *(nội bộ)* | `redis-cli ping` | — (Tầng 1) |
    | `kafka` | `apache/kafka` KRaft 1 broker (pin version) | `29092` (dev host `9092`) | *(nội bộ)* | Broker API readiness (`kafka-broker-api-versions.sh`) | — (Tầng 1) |
    | `game-server` | `backend/Dockerfile` target `game-server` (JDK 21 → JRE 21, non-root) | `8080` | *(nội bộ)* | `GET http://localhost:8080/actuator/health` | `postgres`, `redis`, `kafka` (Tầng 2) |
    | `meta-analytics` | `backend/Dockerfile` target `meta-analytics` (JDK 21 → JRE 21, non-root) | `8081` | *(nội bộ)* | `GET http://localhost:8081/actuator/health` | `kafka` (Tầng 2) |
    | `web` | `frontend/Dockerfile` (Node 22 → nginx unprivileged, non-root) | `8080` | `${MEOWMETA_WEB_PORT:-8080}:8080` | `GET http://localhost:8080/` | `game-server` (Tầng 3) |
    | `prometheus` | `prom/prometheus` (pin version) | `9090` | *(nội bộ)* | `GET http://localhost:9090/-/healthy` | `meta-analytics` ở deploy (Tầng 3) |
    | `grafana` | `grafana/grafana` (pin version) | `3000` | `${MEOWMETA_GRAFANA_PORT:-3000}:3000` | `GET http://localhost:3000/api/health` | `prometheus` (Tầng 3) |

    - **Biến môi trường & Secret (`.env`, mẫu ở `.env.example`, không nhúng vào image):**
      - Secret DB & Grafana: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` (truyền cho `postgres` và `game-server` qua `MEOWMETA_DB_USER`, `MEOWMETA_DB_PASSWORD`, `MEOWMETA_DB_URL`), `GF_SECURITY_ADMIN_USER`, `GF_SECURITY_ADMIN_PASSWORD`.
      - Cổng public deploy: `MEOWMETA_WEB_PORT` (`8080`), `MEOWMETA_GRAFANA_PORT` (`3000`). Cổng dev (`docker-compose.yml`): `MEOWMETA_PG_PORT` (`5432`), `MEOWMETA_REDIS_PORT` (`6379`), `MEOWMETA_KAFKA_PORT` (`9092`), `MEOWMETA_PROMETHEUS_PORT` (`9090`).
      - Cấu hình runtime container: `MEOWMETA_CATALOG_DIR=/app/catalog` (copy `catalog/` vào image runtime của `game-server` và `meta-analytics`), `MEOWMETA_REDIS_HOST=redis`, `MEOWMETA_KAFKA_BOOTSTRAP_SERVERS=kafka:29092`.
    - **An toàn & Định tuyến:** Cả 3 image tự build chạy user non-root (`Config.User` khác rỗng và khác `root`), stage runtime không chứa JDK, Gradle hay `node_modules`. `game-server` ở deploy **không** bật profile `e2e` (`POST /api/test-fixtures/runs` trả `404`). `meta-analytics` chỉ mở Actuator `health` và `prometheus`. `web` (nginx) phục vụ bundle Angular tĩnh, proxy `/api/` sang `http://game-server:8080/api/` và fallback SPA (`try_files $uri $uri/ /index.html`) để deep link `/replays/<battleId>` mở trực tiếp được.
- **Phase 7 — Launch Hardening, Bot Army, In-Game `/meta`, PWA & Subdomain Proxy (Q1–Q3 đã khóa):**
  - **Guest Mode Soft Ownership (Q1):** Client tự cấp UUID bền vững ở `localStorage["meowmeta.guestId.v1"]` và gửi qua optional header `X-Guest-Id` trên `POST /api/runs` cùng mọi mutation `/api/runs/{runId}/**`. `game-server` lưu `runs.guest_id` (nullable UUID, Flyway `V9`). Run có `guest_id` chỉ nhận mutation khớp `X-Guest-Id` (sai hoặc thiếu trả `403 FORBIDDEN` chuẩn RFC 9457 `application/problem+json`); Run không gắn `guest_id` giữ tương thích ngược.
  - **Rate Limiting bằng `Redisson RRateLimiter` (Q1):** Dùng trực tiếp Redis Lua token-bucket của Redisson (`RateType.OVERALL`, không thêm Bucket4j hay Redis client thứ hai). Định mức mặc định: `10 req/phút` cho `POST /api/runs`, `180 req/phút` cho mutations `/api/runs/{runId}/**`, `60 req/phút` cho `GET /api/meta/stats` và `GET /api/battles/{battleId}/replay`. Khóa ưu tiên `X-Guest-Id` hợp lệ, fallback IP từ `X-Forwarded-For` tin cậy. Vượt ngưỡng trả HTTP `429 Too Many Requests` (`application/problem+json`, `code: "RATE_LIMITED"`, kèm header `Retry-After`). Property `meowmeta.rate-limit.enabled` mặc định `true`, tắt ở Spring profile `e2e`.
  - **Public Meta Stats API (`GET /api/meta/stats`):** Endpoint công khai trên `game-server` nhận query `opponentKind` (`ALL | GHOST | BOT`, mặc định `ALL`), tổng hợp trực tiếp từ bảng `analytics_outbox` (`payload::jsonb`) theo Class, Subclass và Crafted Item, cache bằng Redisson `RBucket` (`meta:stats:<opponentKind>`, TTL `60s`). `backend/meta-analytics` giữ nguyên ranh giới chỉ Kafka consumer + Prometheus.
  - **Ghost Sanity Gate, `balance_version` & Bot Army Seeder (Q2):**
    - Flyway `V10` thêm `balance_version` (`'6.5'`), `source IN ('PLAYER', 'SEED_BOT')`, `seed_key` (`UNIQUE`, nullable) và cho phép `ghosts.run_id` nullable (ràng buộc `CHECK` tách chặt `PLAYER` vs `SEED_BOT`, partial unique index trên `(run_id, round)` và `seed_key`).
    - **Sanity Gate:** Trước khi ghi Ghost người chơi trong `BattleService.fight`, lưới `GRID` phải có tối thiểu `2` món `ITEM` và tổng giá catalog (`price`) các `ITEM` trên `GRID` đạt `>= min(6 + 3 * (round - 1), 42)` vàng (Round 1 `>= 6g`, Round 5 `>= 18g`, Round 10 `>= 33g`, Round 13–18 `>= 42g`). Bàn không đạt ngưỡng không vào bảng `ghosts` nhưng trận, replay và sự kiện `BattleRecorded` vẫn chạy và lưu bình thường.
    - **Matchmaking:** Mọi truy vấn lọc `balance_version = '6.5'` và xử lý đúng SQL `NULL` (`(run_id IS NULL OR run_id <> :currentRunId)`) để không bỏ sót `SEED_BOT`. Thứ tự 4 tầng: (1) cùng `round`, `|trophies - t| <= 1` → (2) cùng `round`, mọi mức cúp → (3) cửa sổ trượt `round ± 1` trong `[1, 18]` → (4) fallback `BotGhostFactory`.
    - **Bot Army Seeder:** `BotArmyGenerator` + `BotArmySeeder` chạy bằng chính `battle-engine` trên catalog Phase 6.5 (92 món / 30 công thức / 12 Subclass), sinh idempotent `72` `SEED_BOT` Ghost (4 Class × Round `1–18`, `SeededRng` cố định), 100% qua `GhostSanityGate` và `BattleSimulator <= 600` ticks, không chèn dòng vào `runs` hay `analytics_outbox`. Kích hoạt bằng `--meowmeta.seed-bots.enabled=true` (kèm `--meowmeta.seed-bots.exit-after=true` cho one-shot CLI).
  - **Frontend `/meta`, FTUE 3 bước & PWA:**
    - Route `/meta` giao diện Endesga 32 (Standalone, Signals, `OnPush`) gọi `GET /api/meta/stats`, có bộ lọc `Tất cả / Ghost / Bot`, 3 bảng winrate Class / Subclass / Món Ghép dùng sprite pixel sẵn có, hiển thị trạng thái khi chưa đủ `minSamples`, và nút mở Grafana ngoài đọc URL từ `<meta name="meowmeta-grafana-url">`.
    - FTUE 3 bước chỉ hiện ở Round 1 ván đầu (`localStorage["meowmeta.ftue.v1"]`): (1) kéo món vào Balo & xoay, (2) đặt món lên Ô Sao `★` & nối Công Thức, (3) bấm **ĐÁNH!**. Có nút Tiếp / Bỏ qua, tự ẩn ở Round `>= 2`; lớp nền `pointer-events: none`, giữ nguyên bất biến phẳng 2D `R1–R6` và không chặn kéo-thả món.
    - PWA (`@angular/service-worker`): `ngsw-config.json` prefetch app shell, lazy cache `/assets/**`, không cache `/api/**`; `manifest.webmanifest` cùng 3 icon mèo pixel Endesga 32 (`192×192`, `512×512`, `512×512` maskable) sinh từ `tools/build_pwa_icons.py`; `nginx.conf` đặt `Cache-Control: no-cache` cho `ngsw-worker.js`, `ngsw.json`, `manifest.webmanifest`.
  - **Production Subdomain Reverse Proxy (`ops/caddy/Caddyfile` + `compose.prod.yml`, Q3):**
    - Overlay `-f docker-compose.yml -f compose.deploy.yml -f compose.prod.yml` thu hồi port host của `web` và `grafana` (`ports: !reset []`); chỉ service `proxy` (`caddy:2-alpine`) publish cổng `80`/`443` kèm volume `caddy-data` / `caddy-config`.
    - Caddy 2 tự cấp/gia hạn HTTPS Let's Encrypt theo `MEOWMETA_ACME_EMAIL` (hỗ trợ `MEOWMETA_SCHEME=http` để smoke test cục bộ) và định tuyến `play.${MEOWMETA_DOMAIN}` → `web:8080`, `api.${MEOWMETA_DOMAIN}` → `game-server:8080` (truyền `X-Forwarded-For` / `X-Forwarded-Proto`), `grafana.${MEOWMETA_DOMAIN}` → `grafana:3000`.
    - Grafana bật Anonymous Read-Only Viewer (`GF_AUTH_ANONYMOUS_ENABLED=true`, `GF_AUTH_ANONYMOUS_ORG_ROLE=Viewer`, `GF_USERS_ALLOW_SIGN_UP=false`, `GF_USERS_ALLOW_ORG_CREATE=false`, `GF_SERVER_ROOT_URL=https://grafana.${MEOWMETA_DOMAIN}`), khóa quyền sửa dashboard.
    - `web` nhận `MEOWMETA_GRAFANA_URL` và thay thẻ `<meta name="meowmeta-grafana-url">` qua nginx `envsubst` + `sub_filter`; `game-server` bật `CorsConfig` cho origin cấu hình từ `MEOWMETA_CORS_ORIGIN` (`https://play.${MEOWMETA_DOMAIN}`).
- **4 Chốt chặn Deterministic (Shift Left theo Lauren Tan):**
  1. **ArchUnit (Java):** Khóa cứng `battle-engine` không import `org.springframework..`, `jakarta..`, cấm `Math.random()`, `new Random()`, `System.currentTimeMillis()`, cấm dùng `double`/`float` trong công thức combat cốt lõi.
  2. **ESLint Custom / Instructive Rules (Angular):** Cấm `setTimeout`/`setInterval` tự phát và lạm dụng `effect()` trong `arena/` (trỏ sang `BattleReplayScheduler` & `computed()`); chặn comment biện minh (`hack`, `workaround`, `temporary`, `for now`). **N3:** chỉ `frontend/src/app/arena/replay/battle-replay-scheduler.ts` được gọi `requestAnimationFrame`; mọi file khác trong `arena/` bị chặn timer và `effect()`.
  3. **Property-Based Testing (`jqwik`):** Khóa **6 bất biến sống còn** trên hàng nghìn Balo 2D ngẫu nhiên:
     - *Determinism:* Cùng 2 Balo + `battleSeed` → `BattleEvent[]` giống hệt từng byte.
     - *Termination:* Mọi trận đấu luôn kết thúc trong `<= 600 ticks` (nhờ Fatigue).
     - *Grid Validity:* Không bao giờ có 2 món đè ô nhau hoặc nằm ngoài ô Balo đã mở khóa; xoay 4 lần `90°` luôn trở về ma trận ban đầu.
     - *No Invalid Numbers:* HP, Block, Stamina, Buff/Debuff stacks, Vàng không bao giờ âm hoặc tràn số.
     - *Star Idempotency:* Một món lớn chạm nhiều ô `★` của cùng 1 món chỉ kích hoạt đúng 1 liên kết.
     - *Recipe Conservation:* Dung hợp công thức luôn tiêu hủy đúng 2 nguyên liệu và sinh đúng 1 món đích.
  4. **Playwright Verification Loop:** AI chỉ được báo **"Xong"** khi tự mở trình duyệt test luồng tương ứng qua `docs/FEATURE_MAP.md`, xác nhận **0 console error** và đính kèm bằng chứng.
- **Quy tắc An toàn Tài khoản Kiro:**
  - Chỉ dùng Kiro gọi ra **4 MCP server bên ngoài** (`playwright`, `context7`, `postgres`, `github`); tuyệt đối không cài công cụ/agent ngoài gọi MCP ngược vào Kiro.
  - Khi chạy song song ở Phase 3, dùng **Kiro Crew** hoặc **Orca**; đánh chéo model sang Google Antigravity chỉ làm thủ công qua Git / copy diff.
  - Xóa hoặc bỏ qua skill `/arena` (nếu có) để tránh gọi CLI chéo giữa các tool AI.

### 7.1.1. Đặc tả Kỹ thuật UI, Thẩm mỹ & Luồng Màn hình (Bắt buộc cho Frontend)
- **Target Viewport:** Desktop-first (`>= 1280×720`), KHÔNG làm responsive mobile cho lưới `7×9`.
  - **Màn lớn hơn khung (QU2):** khung game `1280×720` phóng theo bội số nguyên `k = max(1, floor(min(vw / 1280, vh / 720)))`, canh giữa; phần viewport ngoài khung là `page-bg-tile`. Không bao giờ phóng lẻ (`1.5×` làm nhòe pixel art), nên `1920×1080` hiện `k = 1`. Phóng `k ≥ 2` không được đặt `transform`, `zoom` hay `perspective` lên tổ tiên của mặt phẳng thao tác (R1). Ở `1280×720` và `1920×1080` không thanh cuộn và không phần tử nào tràn viewport.
- **Visual Direction (Chống phong cách SaaS mặc định):** Cozy Retro Pixel / Bàn gỗ ấm (`#1F1712`), ô Balo mở `#262b44` (QU1, U2, B08; trước lô U là `#3A2A1E`, trùng tông nâu của món Giáp). Món đặt trong Balo và Storage Box có viền `1px` `#c0cbdc` (`#c0cbdc` tương phản `≥ 3:1` với `#262b44`), vẽ bằng `filter: drop-shadow(1px 0 0 #c0cbdc) drop-shadow(-1px 0 0 #c0cbdc) drop-shadow(0 1px 0 #c0cbdc) drop-shadow(0 -1px 0 #c0cbdc)` (độ nhòe `0`, giữ R3), chỉ gắn trên phần tử lá vẽ sprite để mặt phẳng thao tác vẫn phẳng; món đang nhấc và món trên sạp không có viền này (U2, user chọn (1): không màu ô nào tách được cả sprite tối lẫn sprite sáng, đo trên 97 sprite thì `#262b44` có 45 sprite có màu trung bình dưới `3:1`, `#3a2a1e` có 47, `#181425` có 30, `#c0cbdc` có 54). Ô khóa gỗ tối tương phản thấp (`cell-locked.png`, Endesga `#181425` / `#3e2731`) hiển thị trong mờ để nền màn Shop (`market-bg-far` và `market-bg-mid` từ Phase 5) lộ qua; lưới Shop dễ đọc nhờ lớp ô khóa trong mờ này đè lên cả 2 lớp nền, viền sắc `2px` (`rounded-sm`), phân màu theo 6 Rarity (`COMMON` xám, `RARE` xanh lam, `EPIC` tím, `LEGENDARY` cam vàng, `GODLY` đỏ, `UNIQUE` ngọc/vàng kim) ở khăn lót trên sạp (`cloth-<rarity>`, Phase 5) và Tooltip.
- **Typography hỗ trợ tiếng Việt:** toàn bộ UI dùng 1 font `VT323` (`@fontsource/vt323`, subset `latin` và `vietnamese`, biến `--font-display`), gồm cả chữ thân và Tooltip (U4, user chọn 1 font). Trước lô U chữ thân dùng `Be Vietnam Pro`.
  - **Cỡ chữ (QU4, U4):** chỉ dùng 1 font. U4 đã kiểm cmap của 2 font cũ: `VT323` và `Be Vietnam Pro` đều đủ 146 chữ cái tiếng Việt có dấu (12 nguyên âm × 6 thanh, thêm `đ`, cả hoa lẫn thường), nên theo user giữ font display `VT323` (pixel) và bỏ `Be Vietnam Pro`. Toàn trang chỉ dùng 3 cỡ `font-size`: `16px` (chữ thân, Tooltip, nhãn phụ, nút "Ván mới" trên HUD), `20px` (HUD, nút, số), `28px` (nút **ĐÁNH!**, tiêu đề modal, băng "Công thức mới!"). Số damage dùng `20px` và phóng bằng `transform` của lớp FX (cỡ nền `×1.0–1.8`, bật tới `×1.3` lần cỡ nền, mục 7.1 "Mất Máu"; trước lô W là `×1.0–1.6`), nên không thêm cỡ chữ. Mọi phần tử chữ dùng `VT323`; chữ rỗng như "Không có" dùng font, cỡ và màu của hàng chứa nó, không `opacity < 1` (B11).
    - **Số và nút chính dùng `20px` (lô W, phần của W-25 không cần user duyệt):** vai trò của 3 cỡ không đổi. Lô W sửa các phần tử là số hoặc nút chính nhưng đang ở `16px`: giá trên thẻ giá (W4, W-08), chip thu nhập Round trên HUD (W4, W-13), số stack status (W3, W-07), "Tiếp tục" của màn kết quả Round (W5, W-22) và "Ván mới" của màn kết thúc (W5, W-24). "Nút chính" là nút dẫn tới bước kế của luồng. Chữ thân và Tooltip giữ `16px`; đổi 2 loại chữ này là QW4 của `docs/tickets/phase-5.md`.
    - **Logo (lô W, W5, W-21):** chữ "MeowMeta" ở màn chọn Class dùng `font-size: 28px` và phóng bằng `transform: scale(3)` trên chính phần tử chữ, như số damage, nên không thêm cỡ chữ thứ 4. Trước lô W logo dùng `font-size: 74px`.
  - **Vai trò màu chữ (lô U):** chữ thường `#ead4aa` trên nền `#3e2731`; tiền `#feae34`; hợp lệ `#63c74d`; nguy hiểm và CTA `#e43b44`. Mọi chữ hiển thị tương phản `≥ 4.5:1` với nền thực sau nó (`e2e/ui-scan.spec.ts`).
    - **Nút `btn-wood` (U1, user chọn A):** ô giữa nine-slice của trạng thái idle và pressed là `#3e2731`, vân gỗ `#262b44`. Ở trạng thái hover, ô giữa là `#733e39`, vân `#3a4466`. Viền dưới và bóng là `#262b44` (hover `#3a4466`). Chữ `#ead4aa` đạt `9.42:1` (idle), `9.59:1` (pressed) và `5.85:1` (hover) trên mọi pixel của ô giữa; `tools/tests/test_ui_kit.py` chặn dưới `4.5:1`.
    - **Chữ ĐÁNH! (U1):** không màu chữ Endesga 32 nào đạt `4.5:1` trên nền `#e43b44`, nên chữ có viền `#181425`. Viền vàng `#feae34` vẽ bằng `outline`, vì UI kit cấm `box-shadow` trên nút.
    - **Chip thu nhập, DPS, Stamina (U1):** chữ `#e8b796` trên nền well `#3e2731` (`7.56:1`); trước lô U là `#c28569` (`4.45:1`).
- **Chữ UI tiếng Việt (U4, B10):** mọi chữ UI cố định nằm trong 1 file `frontend/src/app/i18n/strings.vi.ts`; template và component không viết cứng chữ UI (lint hoặc test chặn, kèm danh sách ngoại lệ). Ngoại lệ giữ nguyên: tên riêng (tên món, Class, Subclass, mèo meme, "Dì Tư", "MeowMeta"), thuật ngữ game "Round", "Survival", "DPS", nhãn tốc độ `1x / 2x / 4x`, và ký hiệu `★`, `g`. Câu thoại của Dì Tư giữ ở `shopkeeper-lines.ts` (mục "Dì Tư Mèo"). Từ ngữ đổi:

  | Chữ cũ | Chữ UI |
  | :-- | :-- |
  | FIGHT! | ĐÁNH! |
  | Reserve | Giữ hàng |
  | Storage Box | Sọt cất đồ |
  | Bag Mode | Chế độ Túi |
  | Run mới | Ván mới |
  | Open Log | Nhật ký trận |
  | Skip | Bỏ qua |
  | Buffs | Có lợi |
  | Debuffs | Bất lợi |
  | Stamina | Thể lực |
  | Health | Máu |

  Tên trong tài liệu (FIGHT, Skip, Storage Box, Bag Mode...) vẫn là tên khái niệm của GDD, STATECHART và FEATURE_MAP; bảng này chỉ đổi chữ hiện trên màn hình. `data-testid` không đổi.
- **Cơ chế Kéo–Thả–Xoay (CẤM HTML5 Native Drag & CDK Drag):**
  - Bắt buộc xây bằng **Pointer Events (`pointerdown/move/up`)** trên CSS Grid cố định (`64px/ô`) + Floating Layer bám chuột để hỗ trợ xoay `90°` tức thì bằng phím `R` hoặc **chuột phải** (có `preventDefault()` chặn context menu).
  - Tách riêng chế độ kéo **Túi (`Bag Mode`, nhãn UI "Chế độ Túi")** để tránh kéo nhầm Túi khi đang xếp đồ; khi thả đồ đè lên đúng 1 món thì **Auto-Swap** (nhấc món cũ lên tay), đè ≥ 2 món hoặc ra ngoài ô mở thì **Snap-back**. Từ U2 (B14) nút bật / tắt nằm sát mép trên khung Balo (giữ `data-testid` hiện có), `aria-pressed` theo trạng thái, nhãn ghi rõ trạng thái: "Chế độ Túi: Tắt" / "Chế độ Túi: Bật".
  - **Khung preview khớp ô (U3, B04):** khung preview (L4) phủ đúng các ô đích: bounding box của nó trùng bounding box của các ô đó, lệch `0px`, ở lưới Balo và ở Storage Box (ô Storage Box cùng cỡ ô lưới, mục 7.1). Phần nằm ngoài lưới bị cắt ở mép lưới. Màu: viền và nền mờ `#63c74d` khi thả được (ô mở trống, hoặc đè đúng 1 món để Auto-Swap; Storage Box còn chỗ), `#e43b44` khi không (đè `≥ 2` món, chạm ô khóa, ra ngoài lưới; Storage Box đầy). Món đang cầm giữ bóng cứng của mục "Kéo / thả / xoay".
  - **2 loại tia của Balo (QU7, U3):** không thêm luật. Ô `★` sáng vàng khi khớp (mục 2.2), và tia công thức nối 2 nguyên liệu: vàng `#feae34` = sẽ dung hợp sau trận, xanh `#0099db` = không dung hợp (đã khóa, hoặc nguyên liệu đã thuộc 1 tia vàng theo D2; STATECHART mục 4). Hover hoặc focus nút khóa ở giữa tia hiện Tooltip "Sẽ ghép sau trận: {món đích}" / "Không ghép: đã khóa hoặc nguyên liệu đã dùng" (món đích của công thức chưa khám phá ghi `???`, mục 7.1). Tooltip gắn vào nút giữa tia chứ không vào cả đường tia, vì 2 đầu tia nằm đúng tâm món: vùng hover trên tia sẽ chặn hover và kéo món.
- **Phân tầng 4 Layers của Balo:** `L1` Lưới `7×9` & ô Túi (`pocket-tile` khi Bag Mode tắt) → `L2` Sprite đồ & lớp phủ Cooldown → `L3` SVG Overlay (Ô Sao `★` xám/vàng + Tia nối Recipe Xanh/Vàng + nút Lock) → `L4` Ghost Preview xanh/đỏ, rồi món đang kéo vẽ trên Ghost (sprite món cầm không bị nhuộm màu), rồi Tooltip + VFX/Damage số.
- **Sprite trên lưới `64px`:** Ô lưới `64px`. Sprite xuất ở `64px/ô` (mục 7.2) và hiển thị `1:1` ở màn Shop, không scale, với `image-rendering: pixelated` (màn Battle xem mục 7.1). Lưới `9×7` rộng `576×448px`. Mọi món trong `catalog/` (26 món, gồm 6 món ghép) và mọi Túi đều có sprite `<CODE>.png`; khối màu kèm tên của Phase 3 bị bỏ. Món vẽ bằng sprite, xoay theo `rotation` của món. Món đặt trong lưới Balo (Shop và Battle) không có khung Rarity; ở Shop (Balo và Storage Box) sprite có viền `1px` `#c0cbdc` (mục 7.1.1 "Visual Direction"), ở Battle sprite có bóng đổ pixel cứng (blur `0`) trên da Túi. Từ lô W (W2), món `RARE` trở lên trong lưới có hiệu ứng nghỉ không phải khung (mục "Bậc Rarity lúc nghỉ"): viền `#c0cbdc` không đổi màu và không có ký hiệu Rarity trên món.
  - **Cỡ Balo ở Shop (U2, user chọn (a)):** không phóng lưới Balo; ô giữ `64px`, sprite `1:1` (R3, QU2). Balo là tâm điểm nhờ bố cục: vùng Balo có diện tích `getBoundingClientRect` lớn nhất trong các vùng thao tác của màn Shop, lớn hơn Storage Box, sạp và thúng Thu mua. Ô Storage Box cũng `64px` như ô Balo (trước lô U là `96px`).
- **Túi theo Bag Mode:** Bag Mode tắt thì lưới không vẽ sprite Túi dưới món; mỗi ô mở của Túi là 1 `pocket-tile` phẳng (biến thể theo `classPool` của Túi) kèm viền Túi. Sprite Túi đầy đủ `<CODE>.png` chỉ vẽ khi Bag Mode bật, cho Túi đang cầm (L4), và ở ảnh thu nhỏ Shop / Storage Box. Đường chỉ của `pocket-tile` có tương phản thấp. Đường lưới `7×9` chỉ hiện rõ khi Bag Mode bật hoặc khi đang kéo Túi.
  - **Mỗi Túi 1 mảnh vải (V9; QV16, QV17):** ở màn Shop, ô mở của Túi lấy từ atlas `ui/pocket-patch-{all,chaos,rich,emo,tech}.png` (theo `classPool` của Túi) thay cho `pocket-tile*.png`. Atlas `256×256` gồm `4×4` tile `64px`; hàm thuần `pocketPatchMask(bagCells, cell)` trả mặt nạ `m` 4 bit về láng giềng cùng Túi (`N = 1`, `E = 2`, `S = 4`, `W = 8`), tile của `m` ở cột `m mod 4`, hàng `floor(m / 4)`. Mặt vải, họa tiết đan và bảng màu giữ đúng ô Túi user vẽ lại ở commit `abba7ec` (`pocket_tile(tint)` trong `tools/build_ui_kit.py`). Viền và đường chỉ khâu chỉ có ở cạnh không có láng giềng cùng Túi, nên đường may chạy quanh chu vi từng Túi, và 2 Túi sát nhau có đường may ở cả 2 phía cạnh chung. Áp cho lưới Balo màn Shop, và cho Storage Box cùng khung đồ khởi đầu của màn chọn Class ở chỗ nào vẽ ô Túi (ô đứng riêng dùng `m = 0`). Màn Battle giữ `pocket-tile-dark*` (mục 7.1 "Ô Túi ở Battle"). Viền món giữ `#c0cbdc`. 5 file `pocket-tile*.png` còn trên đĩa, chờ user duyệt việc xóa.
- **Cảm giác app game:** Toàn app đặt `user-select: none` và `-webkit-user-drag: none`; không có thanh cuộn ở `1280×720` và `1440×900`. Con trỏ pixel `ui/cursor-default.png` (hotspot `0 0`) và `ui/cursor-grab.png` (hotspot `15 18`), cả hai `32×32`.
- **UI kit:** Nền màn, khung, ribbon tên, ô Túi, ô khóa, nút, bộ sạp Chợ Cóc (khăn lót, bảng `-50%`, thúng Thu mua...), icon HUD, icon log-book và kiếm chéo, 11 icon status dùng ảnh chất liệu thật, không dùng khối CSS phẳng. File nằm trong `frontend/public/assets/ui/`, chỉ dùng màu Endesga 32, render `image-rendering: pixelated`, ghi nguồn và licence trong `frontend/public/assets/ui/LICENSES.md`.
  - **User vẽ tay:** `shop-bg.png` (nền màn Shop tới Phase 4.5; từ Phase 5 T4 màn Shop dùng `market-bg-far` / `market-bg-mid`) và `arena-bg.png` (nền màn Battle, Combat Log, Auto-Craft, Victory, Game Over), `1280×720`, hiển thị `1:1` trong khung `1280×720` canh giữa. `tools/build_ui_kit.py` không ghi đè 2 file này.
  - **Vẽ bằng code trong `tools/build_ui_kit.py`:** khung 9-slice qua CSS `border-image` `frame-wood.png`, `frame-parchment.png` (Hero panel, Combat Log, Tooltip, modal Victory / Game Over), `frame-well.png`; `ribbon-banner.png` (ribbon tên, 3-slice); nền lặp `page-bg-tile.png` cho phần viewport ngoài khung `1280×720`; `pocket-tile.png` (Túi có `classPool` `ALL`) và `pocket-tile-{CHAOS,RICH,EMO,TECH}.png` (Túi Class, viền và đường chỉ nhuộm màu Class); từ V9: 5 atlas `pocket-patch-{all,chaos,rich,emo,tech}.png` `256×256` (ô Túi của màn Shop, mục "Túi theo Bag Mode"); từ lô W: `pocket-tile-dark.png` và `pocket-tile-dark-{CHAOS,RICH,EMO,TECH}.png` (ô Túi của màn Battle, W3, mục 7.1 "Ô Túi ở Battle"), `rarity-<rarity>-24.png` (ký hiệu Rarity `24×24` trên thẻ giá, W4) và `select-arrow.png` (`16×16`, mũi tên trên băng Class đang chọn, W5); `cell-locked.png` (ô lưới bị khóa); nút 9-slice `btn-{fight,gold,wood,blue}-{idle,hover,pressed}.png` và `btn-disabled.png`; icon HUD `icon-gold.png`, `icon-heart.png`, `icon-trophy.png`, `icon-craft.png`; con trỏ `cursor-default.png` và `cursor-grab.png`.
  - **CC0:** 13 file từ pack 7Soul1 "496 pixel art icons" trên OpenGameArt, dựng bằng `tools/build_ui_kit.py` và đổi màu về Endesga 32: `icon-log-book.png`, `icon-crossed-swords.png` và `status/<StatusType>.png` `32×32` cho đủ 11 giá trị `StatusType`.
  - **Sạp Chợ Cóc (Phase 5 T4):** file nằm trong `ui/market/`, danh sách, kích thước và cắt lát theo `docs/tickets/phase-5.md` "Asset Manifest".
    - **Sinh bằng Google Gemini, user duyệt (mục 7.2):** `market-bg-far.png` (`1312×736`, đục, lớp xa) và `market-bg-mid.png` (`1312×736`, trong suốt, mái bạt sọc hết chiều ngang ở trên và đống thúng / thùng ở 2 góc dưới). Hai lớp này thay `shop-bg.png` làm nền màn Shop; `arena-bg.png` giữ nguyên cho các màn còn lại.
      - **Vùng có hình của `market-bg-mid`** (tọa độ khung `1280×720`, ảnh đặt lệch `x 16`, `y 8`): dải mái bạt `y < 232` cả chiều ngang, góc trái dưới `x < 320, y ≥ 440`, góc phải dưới `x ≥ 960, y ≥ 440`; 3 vùng kéo dài tới mép ảnh qua phần dư `16px` / `8px` (phần dư này nằm ngoài khung từ V4, vì nền đứng yên). Mọi chỗ khác alpha `0`: `x 320–960` với `y ≥ 232`, và cả chiều ngang ở `y 232–440`. Mái bạt và góc trái dưới chồng lên vùng lưới, nhưng lớp này nằm sau mặt phẳng thao tác (R1) nên không che lưới; lưới dễ đọc nhờ ô khóa trong mờ (`cell-locked`) đè lên `market-bg-far` và `market-bg-mid` (mục "Visual Direction").
    - **Vẽ bằng code trong `tools/build_ui_kit.py`:** `mat-tile`, `mat-frame` (chiếu cói), `tarp-tile`, `tarp-hem` (bạt sọc và tấm bạt quét), `cage-frame`, `cage-bars`, `cage-sign` (lồng tre), `price-tag`, `sale-sign` (thay `badge-sale.png`), `reserve-string`, `sold-out-sign`, `cloth-{common,rare,epic,legendary,godly,unique}`, `sell-basket` và `sell-basket-active` (thúng Thu mua, thay `sell-zone.png` / `sell-zone-active.png`), `chalkboard`, `money-tin`, `roll-rope`, `roll-tassel`, `roll-tag` (dây giật bạt), `string-lights-off` / `string-lights-on`, `bubble`, `bubble-tail`. Có chất liệu thật (sợi cói, đốt tre, lạt, thừng xoắn, vân carton, nhôm lon, bụi phấn), không tô phẳng; chữ trên bảng và thẻ là HTML `VT323`.
    - Phase 5 T4 đã xóa `card-<rarity>.png`, `badge-sale.png`, `sell-zone.png`, `sell-zone-active.png` cùng dòng `LICENSES.md`: khăn lót `cloth-<rarity>` thay thẻ Shop, `sale-sign` thay `badge-sale`, `sell-basket` / `sell-basket-active` thay ô Bán.
    - **Phase 5 T4b:** `cage-door.png` (cửa lồng) và `fish-bowl.png` (bát cá khô ở lồng trống) vẽ bằng code; 9 ảnh `shopkeeper-<mood>.png` sinh bằng Gemini (mục 7.2, "Dì Tư Mèo" dưới đây).
  - `tools/tests/test_ui_kit.py` kiểm mọi pixel thuộc Endesga 32, mọi `StatusType` có icon `32×32`, mọi asset có 1 dòng trong `LICENSES.md`; từ Phase 5 kiểm thêm kích thước, đục / trong suốt và cắt lát của từng file `ui/market/` theo manifest.
- **Game Feel & Micro-interaction (chỉ hình ảnh; không đổi luật game, D1–D5, A1–A3, N1–N3):**
  - **Lớp FX:** Hiệu ứng làm bằng DOM, CSS và Web Animations API, nằm trong lớp FX có `pointer-events: none`. Không WebGL. Canvas chỉ có đúng 1 chỗ từ Phase 5 T6: Canvas VFX của màn Battle trong `app/arena/vfx/` (mục 7.1 "Canvas VFX theo hệ", ESLint `meow/canvas-only-in-vfx`); âm thanh Web Audio chỉ trong `app/audio/` (`meow/audio-only-in-audio`). Không hiệu ứng nào chặn input, state, HTTP hay bước test; không code nào chờ animation xong. Chỉ animate `transform`, `opacity` và `filter` không blur, độ lệch pixel nguyên, màu Endesga 32, giữ `image-rendering: pixelated`; tối đa `24` node FX sống cùng lúc. Micro-interaction Shop ngoài `app/arena/` dùng CSS transition / keyframes hoặc `element.animate()` gọi từ event handler; FX màn Battle theo mục 7.1 "Game Feel Battle". `ui/fx-projectile.png` và `ui/fx-impact.png` vẽ bằng code trong `tools/build_ui_kit.py`.
  - **Xu bay:** Mua, Bán và thưởng cuối Round bay tối đa `5` đồng `ui/icon-gold.png` theo Bézier bậc 2, mỗi đồng `450ms ± 50`, so le `40ms`. Mua: `min(price, 5)` đồng từ icon vàng HUD vào lon tiền (`money-tin`) của Dì Tư. Bán thành công: `min(refund, 5)` đồng từ lon tiền về icon vàng. Shop mở sau trận với vàng tăng: `min(số vàng tăng, 5)` đồng từ giữa sạp về icon vàng. Số đồng, nhịp và đường bay giữ như Phase 4.5; Phase 5 T4 chỉ đổi đích / nguồn. Sau mỗi lượt số vàng nảy `1 → 1.25 → 1` trong `160ms` và chạy tới giá trị mới trong `≤ 400ms`; `data-value` mang giá trị server ngay.
  - **Kéo / thả / xoay:** Món đang cầm scale `1.07` (cho phép `1.06–1.08`), bóng cứng `drop-shadow(0 4px 0 <màu tối Endesga 32>)`, nghiêng theo vận tốc con trỏ trong `±8°` (số độ nguyên), về `0°` trong `150ms` khi con trỏ dừng. Thả hợp lệ: squash `1.12×0.88 → 0.94×1.06 → 1×1` trong `180ms`. Thả sai hoặc Snap-back: rung ngang `3px × 2` trong `≤ 200ms`. Xoay: tween `90°` trong `120ms`, vượt đà khoảng `6°`; ghost và state xoay đổi ngay.
  - **`★` và Recipe:** Ô `★` sáng nhịp `steps()` chu kỳ khoảng `600ms`; tia Recipe mới vẽ dần bằng `stroke-dashoffset` trong `200ms`.
  - **Shop:** Hover món trên sạp nhấc `4px`, nghiêng về phía con trỏ trong `±4°`; transform này chỉ đặt trên `.skin` bên trong hitbox (mục 7.1 "Mặt phẳng thao tác"). Roll (Phase 5 T4, Sạp Chợ Cóc; ngưỡng kéo của V4 ở mục 7.1 "Dây giật bạt"): kéo dây giãn theo con trỏ tới `48px`, thả thì dây bật về; tấm bạt quét phủ chiếu và lồng khoảng `140ms`, bị giật đi khoảng `160ms`; sau đó 5 món mới bật vào (từ `16px`, scale `0.9 → 1` có vượt đà, `180ms`), so le `40ms` từ trái sang phải; món Reserve nằm trên bạt và không bật lại. Món mới kéo được ngay, kể cả khi bạt đang quét. Mở sạp đầu Round: bạt kéo ra khỏi sạp 1 lần, dây đèn bật sáng theo bậc.
  - **Tiến hóa Auto-Craft (Phase 5 T5, thay hiệu ứng `craft-burst` của Phase 4.5):** Shop mở sau trận và `crafted` khác rỗng. Lưới và Storage Box hiện state server từ frame đầu; Tiến hóa là lớp trang trí `pointer-events: none` vẽ đè lên, mọi `crafted` chạy cùng lúc trên cùng 1 timeline. "Ô đích" là anchor và góc xoay của món kết quả trong lưới khi `placedIn` là `GRID`, hoặc ô thumbnail của nó trong Storage Box khi là `STORAGE`. Mốc tính từ lúc Shop hiện, theo 1 bộ mốc chung cho mọi `crafted`: bộ **"lần đầu"** khi có ít nhất 1 `crafted` là "lần đầu" (Sổ Công Thức `???`, mục 7.1), ngược lại bộ **"đã biết"**. Mỗi bộ kết thúc `100ms` trước ngân sách của nó, để 1 frame trễ không làm vượt ngân sách.

    | Bước | Bộ "lần đầu" | Bộ "đã biết" |
    | :-- | :-- | :-- |
    | 1. Trượt | `0–231ms` | `0–222ms` |
    | 2. Chớp trắng | trắng `231–287ms`, tắt `287–342ms`, trắng `342–397ms` | trắng `222–275ms`, tắt `275–328ms`, trắng `328–381ms` |
    | 3. Xoay và phóng | `397–675ms` | `381–647ms` |
    | 4. Hiện màu | `675–730ms` | `647–700ms` |
    | 5. Băng `"Công thức mới!"` | `730–1100ms` | không có |
    | Kết thúc (ngân sách) | `1100ms` (`≤ 1200ms`) | `700ms` (`≤ 800ms`) |

    1. Trượt: bóng đen (`filter: brightness(0)`) của 2 nguyên liệu, vẽ ở anchor và góc xoay của chúng trong `RunState` trước trận, trượt tới ô đích theo `steps(8)`, pixel nguyên.
    2. Chớp trắng: 2 lần chớp phủ ô đích theo mốc trắng / tắt / trắng của bảng (màu trắng Endesga 32, không blur).
    3. Xoay và phóng: bóng đen món kết quả xoay `rotateY 0 → 360°` và phóng `scale 0 → 1.15 → 1` theo `steps(12)`; xoay 3D chỉ có trên lớp trang trí này (R3) và kết thúc ở `transform: none`.
    4. Hiện màu: bóng đen chuyển sang màu thật, rồi lớp Tiến hóa rời DOM.
    5. Chỉ bộ "lần đầu": băng `"Công thức mới!"` (`ribbon-banner`, chữ `VT323`, dưới là tên `vi` của các món đích "lần đầu") hiện rồi rời DOM. Dòng Sổ Công Thức đã mở từ lúc khám phá, không chờ băng.
    - `pointerdown` hoặc `keydown` ở bất kỳ đâu: bỏ toàn bộ Tiến hóa và băng ngay trong frame đó; sự kiện vẫn chạy hành vi thường của nó (ví dụ nhấc món), vì lớp này không chặn input (R2).
    - `prefers-reduced-motion: reduce`: không trượt, chớp, xoay hay phóng; khi có "lần đầu", băng `"Công thức mới!"` hiện tĩnh (không animation) `1100ms` bằng timer của Shop rồi ẩn.
  - **Không khí Shop:** Lớp phủ `pointer-events: none` gồm vignette bậc, đèn nhấp nháy nhẹ và tối đa `8` hạt bụi vàng, làm bằng DOM / CSS (không Canvas).
  - **Chuyển cảnh:** Màn tối khoảng `250ms` khi chuyển Shop ↔ Battle, không chặn input hay state.
  - **Lớp 2.5D trên pixel art (Phase 5, luật R1–R6):** chiều sâu làm bằng CSS 3D transform trên DOM, không WebGL (WebGL nội suy texture làm nhòe hạt pixel và thêm 1 đường render khó kiểm bằng Playwright).
    - **R1 — Mặt phẳng thao tác phẳng tuyệt đối:** lưới `7×9`, Storage Box, thúng Thu mua, dây giật bạt, hitbox món trên chiếu / trong lồng và lớp món đang kéo (`position: fixed`) nằm trên 1 mặt phẳng; mọi tổ tiên của chúng có computed `transform`, `perspective`, `filter`, `contain` (paint / layout) và `will-change: transform` là `none` / `auto` (mục 7.1 "Mặt phẳng thao tác"). Transform trên tổ tiên làm `getBoundingClientRect` lệch khỏi ô thật và biến `position: fixed` của lớp kéo thành tương đối với tổ tiên đó. Hiệu ứng 3D chỉ đặt trên lớp trang trí anh em nằm sau hoặc trên mặt phẳng, hoặc trên phần tử con `.skin` bên trong hitbox; `.skin` mang `perspective()` trong chính `transform` của nó, không đặt `perspective` lên tổ tiên. Cả hai luôn `pointer-events: none`.
    - **R2 — Không chặn thao tác:** mọi lớp trang trí (2 lớp nền Shop, tấm bạt quét, song lồng, nắp thùng, Dì Tư, bong bóng thoại, Tiến hóa, Không khí Shop) có `pointer-events: none`. Không code nào chờ animation xong mới đổi state, gửi HTTP hay cho phép bước test kế. `pointerdown` giữa lúc nắp thùng đang mở hay bạt đang quét vẫn nhấc món trong cùng frame.
      - **Ngoại lệ duy nhất (Phase 5 V4, QV8):** đếm ngược ĐÁNH! (mục 7.1 "Nút chính ĐÁNH!") hoãn `POST /battles` `3000ms` bằng timer và khóa thao tác Shop / Grid trong lúc đó. Hoãn này là chống bấm nhầm, không chờ animation nào.
    - **R3 — Giữ hạt pixel:** dịch chuyển theo pixel nguyên, timing `steps()`, không `filter: blur`. `rotateX` / `rotateY` chỉ có trong chuyển cảnh ngắn (nắp thùng, Tiến hóa) và khi đang hover (nghiêng 3D); trạng thái nghỉ luôn là `transform: none`, nên ảnh tĩnh luôn `1:1` với `image-rendering: pixelated`. Không xoay sprite món lệch bội số `90°`. Màu chỉ Endesga 32.
    - **R4 — Màn Battle theo N3:** trong `app/arena/` mọi chuyển động 2.5D (rung theo chiều sâu, mục 7.1) là `computed()` từ frame của `BattleReplayScheduler`; không timer, không `effect()`, không Web Animations API.
    - **R5 — `prefers-reduced-motion: reduce`:** xem bullet `prefers-reduced-motion` dưới đây.
    - **R6 — Ngân sách:** tối đa `24` node FX DOM sống cùng lúc (như Lớp FX), tính cả nắp thùng, Tiến hóa và dấu `fx` ở Shop; tối đa `256` hạt Canvas mỗi frame và `6` voice SFX khởi phát mỗi frame (Phase 5 T6, T6b). Replay `4x` của 1 trận Round 18 không có long task `> 50ms`. Lô W giữ nguyên 3 con số này và cài thêm trần `230 400` pixel đục mỗi frame của màn Battle (mục 7.1 "Ngân sách diện tích"). Hiệu ứng nghỉ theo bậc Rarity không thêm node DOM nên không tính vào `24` node.
    - **Thứ tự lớp màn Shop** (sau ra trước): `market-bg-far` → `market-bg-mid` → dây đèn mái bạt → mặt phẳng thao tác → trang trí trên mặt phẳng (song lồng, bảng "Mèo đi vắng", tấm bạt quét, nắp thùng, Tiến hóa, Dì Tư, bong bóng thoại, Không khí Shop) → lớp món đang kéo + Tooltip. **Màn Battle:** `arena-bg` → lớp tối của món `GODLY` / `UNIQUE` (lô W, W2) → 2 Balo + 2 Hero panel → 2 nhân vật Class → Canvas VFX (Phase 5 T6) → bóng món và số damage DOM → thanh điều khiển.
  - **Nền Shop đứng yên (Phase 5 V4, QV10, thay parallax của T5):** 2 ảnh `market-bg-far` / `market-bg-mid` (`1312×736`) đặt cố định ở `(−16, −8)` so với khung `1280×720` và không dịch theo con trỏ. Không có listener `pointermove` hay CSS custom property nào cho nền, và không có tùy chọn bật lại parallax. 2 ảnh đã duyệt giữ nguyên, không cắt lại.
  - **Thùng hàng hiếm (Phase 5 T5):** offer Rarity `EPIC`, `LEGENDARY`, `GODLY` vừa xuất hiện (lần mở sạp đầu Round, hoặc ô vừa được Roll; ô Reserve không tính) được phủ nắp `ui/market/crate-lid-<rarity>.png` (`128×136`) trên `.skin` của ô. Nắp có trong DOM ngay lúc client áp offer mới, đóng trong lúc bạt quét, và bắt đầu mở khi bạt bị giật đi (lúc mở sạp: khi bạt kéo ra khỏi sạp): `rotateX 0 → −110°` quanh bản lề trên (`transform-origin: top`), `perspective(400px)`, `320ms` `steps(8)`, kèm vệt lóe màu Rarity bằng gradient bậc màu Endesga 32 (không blur); nắp rời DOM `≤ 400ms` sau lúc bắt đầu mở. Lúc nắp bắt đầu mở, Dì Tư nhận event `RARE_REVEAL` (bảng "Dì Tư Mèo"). `pointerdown` vào ô còn nắp: nắp rời DOM và món được nhấc trong cùng frame (R2). Ô có nắp vẫn nhận hover, Tooltip và kéo như ô thường.
  - **Nghiêng 3D (Phase 5 T5):** hover 1 offer Rarity `EPIC+` trên sạp: `.skin` của ô thay độ nghiêng `±4°` của mục "Shop" bằng `transform: perspective(600px) rotateX(a) rotateY(b)` (vẫn nhấc `4px`), `a`, `b` là số độ nguyên trong `±6°` theo vị trí con trỏ so với tâm hitbox (con trỏ ở mép phải → `b = +6`, mép trên → `a = +6`). Rời chuột hoặc bắt đầu kéo: `.skin` về `transform: none` trong cùng frame.
  - **Nút xúc giác (Phase 5 T5):** utility `tactile` cho mọi `btn-pixel` và dây giật bạt. `pointerdown` (nút chuột chính) vào nút bật trạng thái nhấn ngay, không đợi `click`: đổi sang sprite `btn-*-pressed` và hạ nhãn `2px`; `pointerup`, `pointercancel` hoặc con trỏ rời nút thì nảy về trạng thái thường. `keydown` `Enter` / `Space` khi nút đang focus cho cùng trạng thái nhấn, `keyup` nhả. Lúc bắt đầu nhấn gọi `navigator.vibrate(8)` khi `navigator.vibrate` tồn tại. Nút `disabled` không vào trạng thái nhấn. Trạng thái nhấn chỉ là hình: hành động của nút vẫn chạy ở `click` như cũ (dây giật bạt theo luật kéo và giữ phím của mục 7.1 "Dây giật bạt"; ĐÁNH! theo đếm ngược của mục 7.1 "Nút chính ĐÁNH!").
  - **Bậc Rarity lúc nghỉ (lô W, W2; bảng B.3 của `docs/tickets/ui-audit-phase-5.md`):** món hiếm khác món thường cả khi không ai chạm vào. Mỗi bậc gồm mọi thứ của bậc dưới. Hiệu ứng chỉ là hình, không đổi luật, và không thêm node DOM (số phần tử `[data-fx]` không tăng).
    - **Trong lưới** (Balo và Storage Box ở Shop, 2 Balo ở Battle): giữ viền `1px` `#c0cbdc` do user chọn (U2) và luật "món trong lưới không có khung Rarity". Không đổi màu viền, không ký hiệu Rarity trên món, không nhuộm ô. Hiệu ứng chỉ đặt trên phần tử lá vẽ sprite và pseudo-element của nó (R1). Khi lá là `<img>` (không có pseudo-element), lá đổi thành phần tử vẽ sprite bằng `background-image` cùng kích thước và giữ nguyên `data-testid`. Computed `filter` của lá ở Shop vẫn đúng 4 `drop-shadow` `#c0cbdc`.

      | Bậc | Hiệu ứng nghỉ trong lưới |
      | :-- | :-- |
      | `COMMON` | không có |
      | `RARE` | vệt lóe: 1 sọc chéo `45°` màu `#ffffff` rộng `4px`, chỉ hiện trên pixel đục của sprite (mặt nạ là chính sprite), quét hết món trong `360ms` theo bậc `6`, mỗi `4800ms` 1 lần |
      | `EPIC` | thêm 2 đốm `4×4px` màu `fx.color`, đối xứng qua tâm món, chạy dọc mép trong của hộp bao sprite (cách mép `2px`) qua 16 vị trí, 1 vòng `2400ms` |
      | `LEGENDARY` | vệt lóe thành 2 sọc liền nhau `#ffffff` và `#fee761`, mỗi sọc `4px`; 4 đốm |
      | `GODLY` | vệt lóe mỗi `2400ms`; đốm chạy 1 vòng `1200ms` |
      | `UNIQUE` | như `GODLY`, sọc thứ 2 màu `#2ce8f5` |

      - Vệt và đốm dịch theo pixel nguyên bằng `background-position`, không dùng `transform` (R3: sprite lúc nghỉ vẫn `transform: none`). Đây là ngoại lệ của luật "chỉ animate `transform`, `opacity`, `filter`" của Lớp FX, vì `transform` trên pseudo-element kéo theo cả mặt nạ sprite. Đốm nằm ngoài pixel đục của sprite nhận cùng viền (Shop) hoặc bóng cứng (Battle) với sprite, vì `filter` nằm trên lá.
      - Độ dài bóng cứng của sprite không dùng cho bậc Rarity: ở Battle nó là tín hiệu "sắp bắn" (mục 7.1 "Món kích hoạt"), và ở Shop `filter` của lá phải giữ đúng 4 `drop-shadow`.
      - Ở Shop, hiệu ứng chạy bằng CSS `steps()`, mỗi món lệch pha `chỉ số món × 400ms` để các món không nháy cùng lúc. Ở Battle (N3, R4) pha là hàm thuần của đồng hồ `BattleReplayScheduler`: thời gian replay tính bằng ms (`tick × 100` cộng phần đã chạy của tick quy về `100ms`) cộng `chỉ số món × 400`, chia lấy dư cho chu kỳ; phần tử lá mang `data-rest-step`. Trong 2 Balo của màn Battle không có CSS animation nào chạy theo thời gian thực. Ended và Skip đứng ở pha không có vệt.
      - Món đang cầm (L4) không có hiệu ứng nghỉ.
    - **Trên sạp:** hiệu ứng đặt trên `.skin` của ô, khăn lót, hoặc pseudo-element của chúng (R1).

      | Bậc | Hiệu ứng nghỉ trên sạp |
      | :-- | :-- |
      | `COMMON` | chỉ khăn lót và ký hiệu Rarity `24×24` trên thẻ giá (mục 7.1 "Cỡ đọc được trên sạp") |
      | `RARE` | vệt lóe như trong lưới |
      | `EPIC` | 2 đốm như trong lưới |
      | `LEGENDARY` | sọc đôi và 4 đốm như trong lưới; quầng đáy: 1 elip dưới món vẽ bằng 3 bậc màu cứng (`#181425`, màu Rarity của khăn lót, `#fee761`), đổi giữa 2 trạng thái rộng `96px` / `112px` mỗi `1200ms` |
      | `GODLY` | nhịp nhanh như trong lưới; 3 tia lửa `2×6px` màu `#fee761` bay lên `24px` trong `900ms` theo bậc `6`, so le `300ms` |
      | `UNIQUE` | không lên sạp: bảng Roll (mục 2.4) không có bậc này |

      - Thùng hàng hiếm và Nghiêng 3D của T5 giữ nguyên và chạy cùng các hiệu ứng này.
    - `prefers-reduced-motion: reduce`: không hiệu ứng nghỉ nào chạy ở sạp, trong lưới hay ở Battle; món hiện tĩnh.
  - **`prefers-reduced-motion: reduce`:** Không xu bay, nghiêng, rung, lunge, đẩy lùi, so le hay squash; không bạt quét và dây không giãn (Roll vẫn chạy); tắt lớp Không khí Shop và bỏ Chuyển cảnh; state đổi hiện ngay. Từ Phase 5 T5 cũng tắt: nắp thùng (món hiếm hiện thẳng, khăn lót Rarity vẫn sáng tĩnh; `RARE_REVEAL` phát lúc offer hiện), nghiêng 3D, cú nảy của nút xúc giác (sprite `pressed` và nhãn hạ `2px` vẫn đổi tức thì), Tiến hóa Auto-Craft (mục "Tiến hóa Auto-Craft") và rung theo chiều sâu. Từ Phase 5 T6 / T6b cũng tắt: hạt và tia Canvas (`0` hạt), Finisher (tick cuối phát theo tốc độ đang chọn) và dấu `fx` DOM ở Shop; từ V5 cũng tắt bóng món, icon status bay, vết đập và vòng sáng Buff (mục 7.1 "Đòn nhìn thấy được"); từ V6 màn kết quả Round hiện thẳng trạng thái cuối. Đếm ngược ĐÁNH! (V4) vẫn đếm đủ `3000ms`. Âm thanh không phụ thuộc motion: SFX, BGM, crossfade, ducking và foley vẫn phát (chỉ cài đặt của mục "Âm thanh" tắt tiếng). Từ lô W cũng tắt: tư thế lấy đà và bóng cứng dài ra của món, dư ảnh, mọi dấu va chạm và mảnh vỡ, rung thanh Máu, đoạn Máu trễ co dần, số damage bật, icon status pop và bay, cột sáng Buff, các lớp của bậc Rarity khi kích hoạt và mọi hiệu ứng nghỉ theo bậc Rarity; dải Cooldown, viền tĩnh của món kích hoạt và viền Debuff vẫn hiện (mục 7.1 "Hiệu ứng trận v2"). Highlight tĩnh (`★` sáng, viền chớp, sprite nút, mood Dì Tư) giữ nguyên.
- **Âm thanh (Phase 5 T6; 3 kênh, BGM và foley từ lô V: V2, V3; QV4–QV7, QV14, QV15):** thay mục "Web Audio SFX" của T6. Chỉ là âm thanh phía client, không đổi luật game (D1–D5, A1–A3, N1–N3); cue trong trận vẫn đi qua `sfxCues` của `BattleReplayScheduler` (N3). Luật `sfxCues`, nối chuỗi và danh sách cue tổng hợp ở mục 7.1 "Cue âm thanh trong trận và ở Shop".
  - **Chỗ đặt code:** `AudioContext`, `OfflineAudioContext`, và từ V2 cả `new Audio(`, `HTMLAudioElement` và thẻ `<audio>`, chỉ được có trong `app/audio/` (ESLint `meow/audio-only-in-audio`). Mọi âm thanh đi qua `AudioManager` của thư mục này.
  - **Khởi tạo:** bật mặc định (Q9). `AudioContext` chỉ được tạo và `resume()` ở `pointerdown` / `keydown` đầu tiên của trang (luật autoplay của trình duyệt); trước đó không có `AudioContext` nào và `0` lần `start()`. Sau thao tác đầu tiên, BGM của cảnh hiện tại `start()` trong `≤ 1000ms`.
    - **Thứ tự tải file:** sau thao tác đầu tiên, client tải và giải mã loop của cảnh hiện tại trước, rồi mọi cue `FILE` của kênh `sfx` và `voice`. Loop của cảnh khác tải khi vào cảnh đó; 2 stinger tải khi vào cảnh `BATTLE`. Mỗi file tải 1 lần mỗi phiên trang. Cue chưa giải mã xong thì bỏ lần phát đó, không xếp hàng để phát trễ.
  - **3 kênh:** mỗi kênh là 1 `GainNode`; cả 3 vào master gain `0.6` → `DynamicsCompressor` → output.

    | Kênh | Nội dung |
    | :-- | :-- |
    | `music` | 3 loop BGM và 2 stinger. Loop đi qua thêm 1 `GainNode` `musicDuck` (ducking) trước gain kênh |
    | `sfx` | mọi cue tổng hợp của T6 / T6b (mục 7.1), foley theo chất liệu, `sfx.coin`, `sfx.misplace` |
    | `voice` | `voice.cageMeow` ("meo?" khi hover lồng, QV15) và từ V7 blip của Dì Tư, dùng chính buffer đó. Không có câu nói thu âm |

  - **Cài đặt:** lưu ở `localStorage` khóa `meowmeta.audio.v1`, giá trị JSON `{ "masterMuted": boolean, "channels": { "music" | "sfx" | "voice": { "volume": số nguyên 0–100, "muted": boolean } } }`. Mặc định: `masterMuted: false`; `music` `50`, `sfx` `80`, `voice` `80`, không kênh nào tắt. Gain của kênh là `volume / 100`, hoặc `0` khi kênh `muted` hoặc `masterMuted`.
    - **Parse ở biên** (1 lần lúc khởi động): khóa vắng mặt hoặc giá trị không phải JSON đúng dạng → mặc định. 1 kênh sai (`volume` không phải số nguyên trong `0–100`, `muted` không phải boolean) → chỉ kênh đó về mặc định, kênh khác giữ.
    - **Khóa cũ của T6:** `meowmeta.sfx = "off"` đổi đúng 1 lần thành `masterMuted: true`; sau đó xóa khóa `meowmeta.sfx` (giá trị khác thì chỉ xóa).
    - Kênh tắt hoặc tắt tổng: `0` lần `start()` trên kênh đó (không phát rồi mới hạ gain).
  - **Nút:** `data-testid="sfx-toggle"` giữ nguyên chỗ (HUD Shop, thanh điều khiển Battle) và icon `ui/icon-sfx-{on,off}.png`; từ V2 nó bật / tắt `masterMuted` (QV14), `aria-pressed="true"` khi đang tắt tổng. Cạnh nó là nút "Âm lượng" `data-testid="audio-settings-open"` (`btn-wood`, chữ `16px`) mở bảng `data-testid="audio-settings"` (khung `frame-parchment`): 3 thanh trượt `audio-volume-{music,sfx,voice}` (`0–100`, bước `1`) và 3 nút `audio-mute-{music,sfx,voice}` (`aria-pressed`). Đổi giá trị thì áp vào gain và ghi `localStorage` ngay. Đóng bằng nút Đóng, `Esc` hoặc click ra ngoài. Bảng không đổi state Run và dùng được trong lúc đếm ngược ĐÁNH!.
  - **Manifest (chỗ duy nhất user sửa để đổi file):** `frontend/public/assets/audio/audio-manifest.json`, client tải lúc chạy (`GET /assets/audio/audio-manifest.json`) và parse 1 lần ở biên. Dạng `{ "$schema": "./audio-manifest.schema.json", "version": 1, "cues": { "<cueId>": Cue } }`, khóa `$schema` là tùy chọn (xem "Schema" dưới đây); `cues` là object nên không thể có 2 cue trùng id. `Cue` phân nhánh theo `source`:
    - `FILE`: `channel` (`music` / `sfx` / `voice`), `path` (tương đối với `assets/audio/`, bắt đầu bằng `<channel>/`), `gainPermille` (`0–1000`), `license` (`CC0` hoặc `CC-BY-4.0`), `sourceUrl` (trang nguồn). `CC-BY-4.0` chỉ hợp lệ ở kênh `music` và phải kèm `attribution`. Loop BGM có thêm `loopStartMs` và `loopEndMs` (số nguyên, `loopStartMs < loopEndMs`).
    - `SYNTH_PLACEHOLDER`: `channel`, `gainPermille`, `synth` `{ "wave": SINE / SQUARE / SAWTOOTH / TRIANGLE / NOISE, "stepMs": 40–2000, "notesHz": 1–32 số nguyên, mỗi số là 0 (nghỉ) hoặc 40–2000 }` và `reason` (vì sao chưa có file). Không có `path`. Client tổng hợp chuỗi nốt này (loop BGM lặp lại chuỗi). Đây là âm **tạm**: `/dev/audio` gắn nhãn "tạm" và `tools/tests/test_audio_manifest.py` in danh sách các cue này.

    ```json
    {
      "$schema": "./audio-manifest.schema.json",
      "version": 1,
      "cues": {
        "music.shop": { "source": "FILE", "channel": "music", "path": "music/shop.mp3", "gainPermille": 800, "loopStartMs": 0, "loopEndMs": 96000, "license": "CC0", "sourceUrl": "https://opengameart.org/content/town-theme-rpg" },
        "foley.METAL.HANDLE.0": { "source": "FILE", "channel": "sfx", "path": "sfx/foley/metal-handle-0.ogg", "gainPermille": 1000, "license": "CC0", "sourceUrl": "https://kenney.nl/assets/rpg-audio" },
        "voice.cageMeow": { "source": "SYNTH_PLACEHOLDER", "channel": "voice", "gainPermille": 700, "synth": { "wave": "SINE", "stepMs": 80, "notesHz": [620, 780] }, "reason": "Chưa có file mèo kêu có license đã kiểm" }
      }
    }
    ```

    - **Tập cue id cố định:** `music.menu`, `music.shop`, `music.battle` (loop), `music.win`, `music.lose` (stinger), `sfx.coin`, `sfx.misplace`, `voice.cageMeow`, và `foley.<Material>.<HANDLE|IMPACT>.<n>` với `n` liên tục từ `0`, mỗi cặp (chất liệu, nhóm) có `2` hoặc `3` biến thể (QV6). Ví dụ trên chỉ minh họa dạng: số (`gainPermille`, `loopEndMs`) và cue `SYNTH_PLACEHOLDER` trong đó không phải giá trị thật. Manifest hiện có `55` cue (`8` cue có tên và `47` cue foley), cả `55` là `FILE`, `0` cue `SYNTH_PLACEHOLDER`.
    - **Schema (chỗ duy nhất định nghĩa dạng manifest):** `frontend/public/assets/audio/audio-manifest.schema.json` (JSON Schema). `audio-manifest.json` mang khóa `$schema` tùy chọn ở gốc trỏ tới file này, để editor của user báo lỗi ngay khi user đổi file trong manifest. `tools/tests/test_audio_manifest.py`, `tools/audio_report.py` và parser của client (`app/audio/audio-manifest.ts`) đều theo schema này; fixture hợp lệ và không hợp lệ dùng chung nằm ở `tools/tests/fixtures/audio-manifest/`. Ngoài các luật ở trên, schema ghi: khóa lạ bị từ chối (ở gốc, trong từng cue và trong `synth`); cue `FILE` không có `synth` hay `reason`; `sourceUrl` bắt đầu bằng `https://`; `path` chỉ gồm `[a-z0-9/-]` cộng đuôi file và nằm trong thư mục của kênh mình. `loopStartMs < loopEndMs` do `test_audio_manifest.py` kiểm, vì JSON Schema không diễn đạt được.
    - **Manifest hỏng** (không phải JSON, thiếu cue id bắt buộc, cue sai dạng, có id lạ): không tạo `AudioContext`, không phát gì; `sfx-toggle` và `audio-settings-open` `disabled`, `title` ghi "Manifest âm thanh lỗi: {cue id hoặc lý do}". Game vẫn chơi được. `test_audio_manifest.py` chặn manifest hỏng trước khi commit.
    - **File không tải hoặc không giải mã được:** cue `FILE` có file tải lỗi hoặc giải mã lỗi không được thay bằng âm tổng hợp. Lỗi nổi lên thành error ghi cue id và URL, thấy được ở console và ở `/dev/audio`; cue đó ở trạng thái chưa giải mã nên mọi lần phát bị bỏ (luật "Thứ tự tải file"). Trong các cue của manifest, chỉ cue ghi `SYNTH_PLACEHOLDER` mới phát âm tổng hợp; cue tổng hợp của T6 / T6b (mục 7.1) không nằm trong manifest và giữ nguyên.
    - **Các bước đổi 1 file:** (1) chép file mới vào `frontend/public/assets/audio/<kênh>/`; (2) trong manifest, sửa `path` của cue đó (cue đang là `SYNTH_PLACEHOLDER` thì đổi `source` thành `FILE`, thêm `path`, `license`, `sourceUrl`, bỏ `synth` và `reason`); (3) thêm 1 dòng nguồn và license vào `frontend/public/assets/ui/LICENSES.md`; (4) chạy `(cd tools && .venv/bin/python -m pytest tests/test_audio_manifest.py)`; (5) tải lại trang, mở `/dev/audio` và bấm cue đó: phải nghe được file mới (không nghe được thì xem "File không tải hoặc không giải mã được" ở trên). Không sửa code, không build lại.
  - **Định dạng và cỡ (QV5):** ưu tiên `.ogg` Vorbis; `.mp3` chỉ được dùng ở kênh `music` khi nguồn không có `.ogg`. `sfx` / `voice`: mỗi file `≤ 64 KB` và `≤ 1.5s`, ưu tiên mono. Loop BGM `≤ 4 MB`, stinger `≤ 200 KB`, tổng `assets/audio/` `≤ 10 MB`, commit thẳng vào Git. Máy không có `ffmpeg`, `ffprobe`, `sox`, `oggenc`; chuyển mã chỉ làm bằng `tools/normalize_audio.py` (thư viện `soundfile`: đổi `.wav` sang `.ogg`, trộn về mono, cắt độ dài) và chỉ trên nguồn CC0. File vẫn không đạt cỡ thì không commit, cue đó là `SYNTH_PLACEHOLDER` và file vào danh sách "user cần cấp". Peak `≤ −1 dBFS` tính sau `gainPermille` của manifest. Spectral centroid `> 3000 Hz` của file `sfx` / `voice` không loại file: `tools/audio_report.py` in các file đó thành danh sách "user nghe lại" (tiếng kim loại leng keng vốn có centroid cao).
  - **Nguồn và license (QV4):** `sfx` và `voice` chỉ dùng CC0 (Kenney, OpenGameArt lọc CC0). BGM chỉ dùng nhạc có license ghi rõ: ưu tiên CC0; CC-BY 4.0 chỉ là ứng viên, user duyệt từng bài rồi mới dùng. Tải không được thì liệt kê file user cần tải và dùng `SYNTH_PLACEHOLDER`. Mỗi file `FILE` có 1 dòng trong `frontend/public/assets/ui/LICENSES.md` (URL và license). Danh sách nguồn: `docs/tickets/audio-sources-phase-5.md`.
  - **BGM theo cảnh (V2):** 3 loop: `music.menu`, `music.shop` (chợ đêm, vui, nhẹ), `music.battle` (nhanh hơn). Cảnh là hàm thuần của màn đang hiện:

    | Cảnh | Màn | Nhạc |
    | :-- | :-- | :-- |
    | `MENU` | Màn chọn Class (route `/`); Victory modal và Game Over summary | loop `music.menu` |
    | `SHOP` | Màn Shop, kể cả khi modal chọn Subclass, modal Victory choice, Overlay Auto-Craft, Sổ Công Thức hay đếm ngược ĐÁNH! đang hiện, và trong lúc `POST /battles` đang chờ | loop `music.shop` |
    | `BATTLE` | Màn Battle từ lúc replay bắt đầu phát tới hết `Ended`; route `replays/:battleId` | loop `music.battle` |
    | `RESULT` | Màn kết quả Round | không loop, chỉ stinger |

    - Combat Log không đổi cảnh: nó giữ cảnh của màn đã mở nó.
    - **Crossfade:** đổi cảnh thì loop cũ đi `1 → 0` theo `cos`, loop mới đi `0 → 1` theo `sin` (equal-power) trong `800ms`, lên lịch 1 lần bằng `AudioParam.setValueCurveAtTime` lúc đổi cảnh, không timer. Nguồn cũ `stop()` ở cuối fade. Vào `RESULT` thì loop cũ fade về `0` và không có loop mới. Không lúc nào có quá 2 nguồn loop đang chạy: đổi cảnh giữa lúc đang fade thì nguồn đang tắt dần `stop()` ngay. Loop phát lại từ đầu mỗi lần vào cảnh, lặp theo `loopStartMs` / `loopEndMs`.
  - **Stinger (V2):** `music.win` và `music.lose` phát 1 lần, không lặp, trên kênh `music`.
    - **Màn kết quả Round:** đúng lúc màn hiện cho 1 trận (`Ended → RoundResult`, `docs/STATECHART.md` mục 5): `WIN` phát `music.win`, `LOSS` phát `music.lose`, `DRAW` không phát. Mỗi trận đúng 1 `start()`: quay lại từ Combat Log không phát lại, `pointerdown` bỏ hoạt ảnh không cắt stinger. Bấm "Tiếp tục" khi stinger còn phát thì nó fade về `0` trong `800ms` cùng crossfade.
    - **Màn kết thúc:** khi Victory modal hoặc Game Over summary hiện trong phiên trang sau "Tiếp tục" của màn kết quả, hoặc sau `STOP` của Victory choice: Victory phát `music.win`, Game Over phát `music.lose`, đúng 1 lần; loop `music.menu` được lên lịch `start(when)` đúng lúc stinger hết (`when` = lúc phát + thời lượng buffer) rồi fade vào `800ms`, không timer. Survival kết thúc vì hết Tim vẫn là Victory (N2): màn kết quả phát `music.lose`, Victory modal phát `music.win`.
    - Mở thẳng màn kết thúc sau reload: không stinger, `music.menu` vào ngay sau thao tác đầu tiên. Route replay chia sẻ không có màn kết quả nên không có stinger.
  - **Ducking khi Dì Tư nói (V2):** "Dì Tư nói" là mỗi lần `shopkeeper-bubble` hiện 1 câu (1 event được hiện theo luật Ưu tiên của "Dì Tư Mèo"), tính từ lúc câu hiện tới lúc bong bóng ẩn, tức đúng `2400ms` cho mọi câu.
    - Lúc câu hiện (`t0`), `AudioManager.duckMusicFor(2400)` lên lịch trên `musicDuck.gain`, không timer: xuống `0.4` trong `150ms`, giữ tới `t0 + 2400ms`, rồi về `1.0` trong `300ms`. Trong lúc giữ, loop BGM nghe ở `≤ 0.4 ×` mức đặt của kênh `music`.
    - Câu mới hiện khi đang duck: hủy lịch cũ (`cancelScheduledValues`) và lên lịch lại từ giá trị hiện tại, nên mốc trả về là `t0` mới `+ 2400ms`.
    - Rời cảnh `SHOP` giữa lúc duck: `musicDuck` về `1.0` trong `300ms` ngay lúc đó. `musicDuck` chỉ nhân lên loop; thanh trượt và nút tắt của kênh `music` không đổi. Stinger không đi qua `musicDuck`.
    - **Từ V7 (chốt 30/12), thay luật giữ cố định `2400ms` ở trên:** "Dì Tư nói" là lúc câu đang gõ (mục "Dì Tư Mèo", "Gõ chữ và blip"), không còn là cả lúc bong bóng hiện. Lúc câu hiện gọi `duckMusicFor(typingMs)` với `typingMs = ceil(n × 1000 / 30)` (`n` là số grapheme của câu), nên nhạc về `1.0` trong `300ms` kể từ lúc câu gõ xong; bong bóng còn hiện `2400ms` sau đó với nhạc ở mức đặt. Câu hiện hết sớm vì `pointerdown` (QV13): `musicDuck` về `1.0` trong `300ms` ngay lúc đó, như lúc rời cảnh `SHOP`. Câu mới giữa lúc duck lên lịch lại với `typingMs` của câu mới. `prefers-reduced-motion: reduce` (`typingMs = 0`) không gọi `duckMusicFor`. Mức `0.4`, ramp `150ms` / `300ms` và việc không dùng timer giữ nguyên. Duck theo việc gõ chữ, kể cả khi kênh `voice` tắt.
  - **Foley theo chất liệu (V3, QV6, QV7):** mỗi món và mỗi Túi mang `material` (`catalog/schema/common.schema.json` `Material`): `METAL` (leng keng), `CLOTH` (sột soạt), `LEATHER`, `PAPER`, `WOOD`, `GLASS`, `CERAMIC`, `FOOD`, `CAT` (meo). Giá trị từng món và từng Túi ở Phụ lục D. `battle-engine` và `game-server` đọc rồi bỏ qua trường này, như `DAMAGE.visual`.
    - Luật dữ liệu (`tools/validate_catalog.py`): món có tag `CAT` thì `material` là `CAT`; món có tag `FOOD` thì là `FOOD`. Túi chỉ mang `CLOTH` hoặc `LEATHER` (`bag.schema.json`).
    - Mỗi chất liệu có 2 nhóm âm, mỗi nhóm `2–3` biến thể: `HANDLE` (cầm nắm) và `IMPACT` (va đập).
    - Hàm thuần `foleyCue(material, action, index)` trả cue id `foley.<material>.<nhóm>.<index mod n>` (`n` = số biến thể của nhóm trong manifest) cùng `playbackRate` và gain theo bảng. Không rút ngẫu nhiên: cùng chuỗi thao tác, hoặc cùng replay, luôn ra cùng danh sách file.

      | `action` | Khi nào | Nhóm | `playbackRate` | Gain | Cue kèm |
      | :-- | :-- | :-- | :-: | :-: | :-- |
      | `PICK_UP` | Nhấc món hoặc Túi (từ sạp, lưới, Storage Box) | `HANDLE` | `1.12` | `0.7` | không |
      | `PLACE` | Thả hợp lệ vào lưới hoặc Storage Box (gồm Mua bằng thả và Auto-Swap) | `HANDLE` | `0.94` | `1.0` | không |
      | `MISPLACE` | Thả sai hoặc Snap-back | `HANDLE` | `0.8` | `0.8` | `sfx.misplace` (tiếng "bụp" chung) |
      | `SELL` | Bán thành công | `HANDLE` | `1.0` | `0.9` | `sfx.coin` (tiếng xu chung) |
      | `HIT` | `AttackResolved` không trượt | `IMPACT` | `1.0` | `1.0` | không |

    - `index`: ở Shop là số thao tác foley (`PICK_UP`, `PLACE`, `MISPLACE`, `SELL`) đã phát trong Round này ở phiên trang, đếm từ `0`; ở Battle là chỉ số của event `AttackResolved` trong `events` của replay.
    - Shop gọi foley từ event handler, lúc client áp state (kể cả áp lạc quan). Battle: `HIT` là 1 cue của `sfxCues`, họ `IMPACT:<material>`, theo `material` của món tấn công (`itemInstanceId` → catalog), chịu chung luật nối chuỗi, gộp ở `4x`, Skip và ngân sách `6` voice mỗi frame (R6).
    - `fx.voice` của món (mục 7.1 "fx theo từng món") giữ nguyên ở `ItemTriggered` và ở Shop, nhưng từ V3 phát qua low-pass `2000 Hz` để không chói.
    - `voice.cageMeow`: hover 1 ngăn lồng có mèo phát cue này trên kênh `voice`, mỗi ngăn tối đa 1 lần mỗi `600ms` (so bằng `AudioContext.currentTime`).
  - **Trang nghe thử:** route `/dev/audio` chỉ có trong build dev và e2e (cùng cờ với `/dev/fx`), liệt kê mọi cue của manifest theo kênh, ghi `source`, `path`, license; bấm thì phát. Agent không nghe được, nên user duyệt âm thanh ở trang này; số đo khách quan của từng file do `tools/audio_report.py` ghi.
- **Dì Tư Mèo (Phase 5 T4b, chỉ hình ảnh và chữ; không đổi luật Shop mục 2.5):** mèo mướp mập đội nón lá, áo bà ba tím, cầm quạt nan, ngồi ghế nhựa đỏ cạnh lon tiền, quay về phía chiếu. Phần tử `data-testid="shopkeeper"` mang `data-mood` ∈ `idle`, `happy`, `wow`, `sweep`, `whisper`, `sad`, `angry`, `sleepy`, `shrug`, mỗi mood là ảnh `ui/market/shopkeeper-<mood>.png` `192×192` hiển thị `1:1`. Dì Tư và bong bóng thoại là lớp trang trí, `pointer-events: none`, không code nào chờ chúng (R1, R2 của `docs/tickets/phase-5.md`). Dì Tư thở idle bằng CSS `steps()` chu kỳ khoảng `1200ms` theo pixel nguyên, như nhân vật Class.
  - **Phản ứng:** hàm thuần `shopkeeperReaction(event, context)` trả `{ mood, lineKey }`, `lineKey` trùng tên event. Event phát ngay lúc client áp state (kể cả áp lạc quan), không chờ reply hay animation.

    | Event | Khi nào | Mood | Ưu tiên |
    | :-- | :-- | :-- | :-: |
    | `NOT_ENOUGH_GOLD` | Món kéo từ sạp Snap-back vì `gold < ShopOffer.price` (`docs/STATECHART.md` mục 2), không gửi request. Câu có "Ê, chưa trả tiền nha!" | `angry` | 1 |
    | `ROLL_REFUSED` | Lần kéo dây hoặc giữ phím đủ ngưỡng Roll (mục 7.1 "Dây giật bạt") khi `freeRolls = 0` và `gold < rollCost`, không gửi request | `angry` | 1 |
    | `BROKE` | Xét ngay sau `BUY`, `BUY_RARE`, `ROLL`, `ROLL_FREE` và lời chào mở sạp: `freeRolls = 0`, `gold < rollCost`, và `gold` nhỏ hơn giá mọi ô còn món (hoặc không còn ô nào có món). Câu có "Hết tiền rồi hả con?" | `sad` | 2 |
    | `BUY_RARE` | Mua món Rarity `EPIC`, `LEGENDARY`, `GODLY` hoặc `UNIQUE` | `wow` | 3 |
    | `BUY` | Mua món hoặc Túi Rarity `COMMON` / `RARE` | `happy` | 4 |
    | `ROLL` | Roll khi `freeRolls = 0` | `sweep` | 4 |
    | `ROLL_FREE` | Roll khi `freeRolls > 0` | `happy` | 4 |
    | `SELL` | Bán, tiền hoàn `> 2g` | `happy` | 4 |
    | `SELL_CHEAP` | Bán, tiền hoàn `≤ 2g` (gồm Relic `0g`). Câu có "Đồ này dì mua cho vui thôi" | `shrug` | 4 |
    | `RESERVE` | Bật Reserve 1 ô (tắt Reserve không phát) | `happy` | 4 |
    | `RECIPE_HINT` | Con trỏ vào 1 ô sạp còn món, không đang cầm gì, và `recipeHint` trả 1 món đang có | `whisper` | 5 |
    | `STREAK_LOSS` | Mở sạp với `economy.lossStreak ≥ 2` (an ủi) | `sad` | 6 |
    | `LOST_LAST` | Từ V7 (QV19): mở sạp với `economy.lossStreak = 1` (thua trận trước) | `sad` | 6 |
    | `RARE_REVEAL` | Phase 5 T5: nắp thùng hàng hiếm bắt đầu mở (mục "Thùng hàng hiếm"); nhiều nắp cùng lúc phát 1 lần | `wow` | 7 |
    | `STREAK_WIN` | Mở sạp với `economy.winStreak ≥ 2` | `happy` | 8 |
    | `INTEREST` | Mở sạp với `economy.lastIncome.interest > 0` | `happy` | 8 |
    | `SHOP_OPEN` | Mở sạp, không có `STREAK_LOSS`, `LOST_LAST`, `STREAK_WIN` hay `INTEREST`. Câu có "Hàng mới về nè!" | `idle` | 8 |
    | `IDLE` | `20 000ms` không có `pointerdown`, `pointermove` hay `keydown` trên màn Shop | `sleepy` | 9 |

    - "Mở sạp" là lần đầu màn Shop hiện 1 Round trong phiên trang (sau tạo Run, sau trận, sau reload). Lời chào chọn đúng 1 event theo thứ tự `STREAK_LOSS`, `LOST_LAST` (từ V7), `STREAK_WIN`, `INTEREST`, `SHOP_OPEN` (đọc `economy` của `RunState`, mục 1.2), rồi mới xét `BROKE`.
    - **Ưu tiên:** `1` cao nhất. Event mới thay event đang hiện khi ưu tiên của nó cao hơn hoặc bằng (bằng thì event mới thắng); thấp hơn thì bị bỏ. Không có event đang hiện thì luôn hiện.
    - **`RARE_REVEAL` xếp `7`:** nắp mở ngay sau lời chào mở sạp hoặc sau Roll, nên `wow` thay được lời chào `STREAK_WIN`, `INTEREST`, `SHOP_OPEN`, còn `sad` của `STREAK_LOSS`, `LOST_LAST` và mood của Roll giữ nguyên. Ưu tiên khác nhau nên kết quả không phụ thuộc event nào phát trước (kể cả khi `prefers-reduced-motion: reduce` phát `RARE_REVEAL` lúc offer hiện).
    - **Thời gian:** mood và bong bóng giữ `2400ms` tính từ event bằng timer của Shop (ngoài `app/arena/`, nên được phép), rồi mood về `idle` và bong bóng ẩn; từ V7, `2400ms` tính từ lúc câu gõ xong (mục "Gõ chữ và blip"). `sleepy` giữ tới thao tác kế tiếp rồi về `idle`. CSS chỉ làm hiệu ứng hiện / ẩn của bong bóng, không quyết định lúc ẩn, nên `prefers-reduced-motion: reduce` vẫn đổi mood và ẩn bong bóng đúng giờ mà không có animation nào chạy.
  - **Câu thoại:** tiếng Việt trong `shopkeeper-lines.ts` (từ V7: `app/i18n/shopkeeper-lines.vi.json`, import lúc build, parse ở biên thành kiểu suy ra từ union `ShopkeeperEvent`; thiếu hoặc thừa 1 `lineKey` thì test đỏ), mỗi `lineKey` ít nhất 2 câu (chứa các câu bắt buộc ở bảng trên). Chọn câu thứ `h mod n`, `h` là hash 32-bit tất định của chuỗi `${runId}:${round}:${actionCount}`, `actionCount` = số event đã phát trong Round này ở phiên trang. Cùng input luôn ra cùng câu.
  - **Gõ chữ và blip (V7; QV13, QV14, QV15):** câu hiện dần `30` grapheme mỗi giây, đếm bằng `Intl.Segmenter` để chữ có dấu không bị tách, chạy bằng timer của Shop; câu `n` grapheme gõ xong sau `ceil(n × 1000 / 30)` ms. `pointerdown` ở bất kỳ đâu trên màn Shop hiện hết câu đang gõ ngay, và thao tác đó vẫn chạy bình thường (bong bóng giữ `pointer-events: none`, R2). Blip: cứ 3 grapheme không phải khoảng trắng thì 1 blip trên kênh `voice`, tối đa `10` blip mỗi giây; blip thứ `i` của câu (từ `0`) phát `80ms` đầu của buffer `voice.cageMeow` với `playbackRate` `(900 + 50 × (i mod 5)) / 1000`, nên manifest không thêm cue hay file nào và không có câu nói thu âm. Kênh `voice` tắt hoặc tắt tổng thì `0` blip, chữ vẫn gõ đúng nhịp. `prefers-reduced-motion: reduce`: cả câu hiện ngay, phát 1 blip. Ducking theo việc gõ chữ ở mục "Âm thanh".
  - **Bong bóng** `data-testid="shopkeeper-bubble"` (`ui/market/bubble.png` 9-slice `8` + `bubble-tail.png`, chữ HTML `VT323`) luôn có trong DOM với `aria-live="polite"`, rỗng và ẩn khi không có câu, `pointer-events: none`.
  - **Mách nước công thức:** hàm thuần `recipeHint(offerCode, ownedCodes, recipes)` duyệt `catalog/recipes.json` theo thứ tự mảng; công thức đầu tiên có `offerCode` là 1 nguyên liệu và nguyên liệu kia nằm trong `ownedCodes` (món trong lưới và Storage Box) cho ra mã nguyên liệu đang có đó, không có thì không gợi ý. Công thức chưa khám phá (Sổ Công Thức `???`, mục 7.1): "Món này ghép với {tên `vi` của món đang có} ra món ngon lắm nghen". Từ T5, công thức đã khám phá: "Món này ghép với {tên `vi` của món đang có} ra {tên `vi` của món đích} đó nghen" (ví dụ "… ra Pop Cat Phun Lửa đó nghen"). Ví dụ: `POP_CAT` trong Balo, hover `BIRD_EYE_CHILI` → gợi ý `POP_CAT` (công thức index `0`).
  - **Lồng mèo có hồn:** mỗi con mèo trong lồng nhún idle `steps()` lệch pha theo `slotIndex`; hover thì `.skin` nhích ra `2px` về phía người chơi và hiện bong bóng nhỏ "meo?" của mèo (không phải `shopkeeper-bubble`), từ V3 kèm cue `voice.cageMeow` trên kênh `voice` (mục "Âm thanh", QV15); nhấc mèo ra khỏi lồng thì `ui/market/cage-door.png` (trang trí) bật mở rồi đóng lại; ngăn lồng mà `marketLayout` đặt ô đã mua hiện `sold-out-sign` ghi "Đã có chủ" thay cho "ĐÃ BÁN"; khi `marketLayout` không đặt ô nào vào lồng, ô giữ chỗ của lồng (`data-testid="cage-empty"`) hiện `ui/market/fish-bowl.png` và bảng "Mèo đi vắng". Bảng "Mèo đi vắng" nằm trên song lồng `cage-bars` theo thứ tự lớp (B03): `document.elementFromPoint` ở tâm bảng trả chính bảng. Mọi chuyển động chỉ ở `.skin` hoặc lớp trang trí (R1), tắt hết khi `prefers-reduced-motion: reduce`.
- **Tooltip (lô W, W4):** Tooltip của 1 ô sạp mở phía trên sạp: hình chữ nhật của nó không giao hình chữ nhật của bất kỳ `shop-slot-*` nào và nằm trọn trong khung game (W-09; trước đó Tooltip của ô `0` che trọn ô `1` và ô `2`). Chữ Rarity trong Tooltip dùng `#ead4aa` cho cả 6 bậc, kèm ký hiệu Rarity `16×16` và 1 gạch chân `2px` màu Rarity của bậc đó (W-14; trước đó `RARE` và `UNIQUE` cùng màu chữ `#2ce8f5`, vì `#0099db` trên `#3e2731` chỉ `4.27:1`). Gạch chân là phần tử hình nên chỉ cần `≥ 3:1`.
- **Màn chọn Class (lô W, W5; QW5 user chốt 30/12):** bấm 1 băng rôn chỉ đổi Class đang xem (như `←` / `→` / "Đổi Mèo": `0` request, băng rôn mang `aria-pressed`); chỉ "VÀO CHỢ NGAY!" tạo Run. Câu "bấm băng rôn vẫn tạo Run" ở các đoạn dưới không còn hiệu lực. Thẻ tác giả giữ nguyên (QW6).
  - **Dữ liệu và đổi Class (V8, QV18):** màn user dựng ở commit `abba7ec` (nền tiêu đề, 4 băng rôn, "Đổi Mèo", "VÀO CHỢ NGAY!", khung đồ khởi đầu, thẻ tác giả) là màn chọn Class của game và giữ nguyên thiết kế. Hàm thuần `classCardView(catalog, classCode)` cấp tên Class, Túi Class kèm dòng hiệu ứng, từng món `starterItems` kèm tên `vi`, và mọi con số màn này hiện; không tên hay con số nào trong đó được viết cứng dưới `app/class-select/` hay trong `strings.vi.ts`. Phím `←` / `→` và nút "Đổi Mèo" (`data-testid="switch-hero-button"`) đổi Class đang xem theo thứ tự 4 băng rôn và quay vòng (`←` lùi, `→` và "Đổi Mèo" tiến), không gửi request. "VÀO CHỢ NGAY!" (`data-testid="play-now-button"`) gửi đúng 1 `POST /api/runs` với Class đang xem.
  - **Băng rôn của Class đang xem (W-17):** nhấc `12px`, viền cứng `2px` `#feae34`, và có mũi tên pixel `ui/select-arrow.png` (`16×16`) phía trên. 3 băng còn lại vẽ tối bằng `filter: brightness(0.6)`. Băng đang hover nhấc `6px`, luôn thấp hơn băng đang xem. Không băng nào có `drop-shadow` độ nhòe `> 0` (trước đó bóng nhòe `8px`, trái R3).
  - **Dòng số liệu (W-19, cập nhật Phase 6.5):** "92 món · 30 công thức · 12 thánh vật" là 1 dòng chữ thường dưới tagline, không khung `pixel-well`. Ghi chú vàng theo luật `1A`: `7g đầu trận` với Class có `interestCap = 0`, và `7g đầu trận · Lãi tối đa 3g` với `RICH`.
  - **Đồ khởi đầu (W-20):** 1 khung duy nhất thay 2 khung "Balo khởi đầu" và "Hồ sơ Mèo". Khung chỉ vẽ Túi Class và các món `starterItems` của Class đang xem (`catalog/classes.json`), mỗi món 1 sprite kèm tên `vi`; không có ô rỗng.
  - Logo theo mục "Typography" (W-21).
- **Đầy đủ luồng Màn hình & Modal:** (1) Màn chọn 1/4 Class khởi đầu; (2) Màn chơi chính Shop/Battle kèm **Rich Hover Tooltip** khung `frame-parchment` khi hover món ở Balo, Storage Box và trên sạp, và từ U3 khi hover món trong 2 Balo của màn Battle (chỉ đọc catalog, không đổi đồng hồ replay) (đủ thông tin món từ catalog: tên, Rarity, tag, giá, footprint `W×H`, `cooldownMs` và `staminaCostMilli` khi món có, ô `★` và tag nhận, 1 dòng mỗi effect, `X/Y ★ active`, và dòng công thức "Ghép với … → …" / "Ghép từ … + …" theo `catalog/recipes.json`; từ Phase 5 T5, "→ …" của công thức chưa khám phá ghi `???`); (3) Màn kết quả Round sau trận (từ Phase 5 V6, mục 7.1) rồi Overlay báo kết quả Auto-Craft; (4) Modal chọn 1/3 Subclass ở Round 5; (5) Modal Victory 10 Cúp (Dừng / Survival 11–18) & Game Over Summary.

---

## Phụ lục A: Bộ MVP Phase 2 (D4)

Phase 2 chỉ nạp vào `catalog/` đúng bộ dưới đây. 60 món còn lại thuộc Phase 5: T0a nạp `Cỏ 4 Lá`, T1 nạp 25 món gốc và 2 Túi theo Phụ lục B, T2 nạp 20 món ghép, 20 công thức và 12 Relic theo Phụ lục C. Tiêu chí (6) chỉ áp cho bộ MVP: từ T2 một món có thể là nguyên liệu của nhiều công thức (mục 5.6).

**Tiêu chí chọn:** (1) đủ 9 món khởi đầu của 4 Class; (2) mỗi Class có ít nhất 1 công thức dùng món khởi đầu của mình; (3) dùng tới đủ 11 status; (4) có đủ shape `1×1`, `1×2`, `2×1`, `2×2`, `1×3`; (5) có 1 công thức mà món đích lớn hơn món chính; (6) mỗi nguyên liệu chỉ thuộc 1 công thức.

**6 công thức:**

| # | Món đích | Nguyên Liệu 1 (món chính) + Nguyên Liệu 2 |
| :-: | :--- | :--- |
| 55 | Pop Cat Phun Lửa | `Pop Cat` + `Ớt Chỉ Thiên` |
| 58 | Dép Tổ Ong Lửa Thiêng | `Dép Tổ Ong` + `Đá Ruby Cháy` |
| 65 | Beluga Tỉ Phú | `Beluga` + `Heo Đất Tiết Kiệm` (`1×1 → 2×1`) |
| 73 | Mũ Bảo Hiểm Gai Nhọn | `Mũ Bảo Hiểm` + `Áo Giáp Bìa Carton` |
| 62 | Banana Cat Độc Hoàng | `Banana Cat` + `Đá Emerald Độc` |
| 59 | Chổi Lông Gà Điện Quang | `Chổi Lông Gà` + `Pin Dự Phòng 20000mAh` |

**20 món gốc:** 12 nguyên liệu của 6 công thức trên + `Khẩu Trang Y Tế`, `Huh Cat`, `Cá Khô`, `El Gato` (`VAMPIRISM`), `Trà Sữa Full Topping` (`REGEN`, Stamina), `Khiên Nắp Nồi` (đỡ đòn theo tỉ lệ), `Bongo Cat` (buff `★`), `Phóng Lợn Pixel` (`1×3`, xuyên Block).

**Túi (không tính vào 20 món):** `STARTER_BACKPACK`, 4 Túi Class (Túi Bô Độ, Vali Tiền Mặt, Túi Đựng Nước Mắt, Balo Cáp Sạc), Túi Da Thường, Túi Đai Lưng.

Quy tắc greedy D2 vẫn được kiểm thử bằng ca 2 `Pop Cat` cùng kề 1 `Ớt Chỉ Thiên`.

---

## Phụ lục B: 25 món gốc và 2 Túi của Phase 5 T1 (Effect DSL)

`engine-dev` chép nguyên 2 khối JSON dưới đây: khối đầu nối vào cuối `catalog/items.json`, khối sau nối vào cuối `catalog/bags.json` (sau `BELT_POUCH`), giữ đúng thứ tự. Sau khi nạp, `items.json` có `52` món (46 gốc + 6 ghép), `bags.json` có `9` Túi. Mã món trùng tên file sprite đã có trong `frontend/public/assets/sprites/`. Luật chạy của mọi Trigger, Condition, Action ở mục 6.3.

Quyết định ánh xạ (không đổi D1–D5, A1–A3, N1–N3):
- **Q4:** `BANANA_ICE_CREAM` và `MECHANICAL_KEYBOARD` có `classPool` `ALL` (bảng 5.3, 5.5 đã sửa).
- **`MAFIA_CAT` "mỗi `10g` đang giữ `+2` dmg":** `DAMAGE_BONUS` `THIS_ITEM` `amount 2` `perGoldHeld 10` dưới `PASSIVE`. Đây là trường mới duy nhất của schema; `goldHeld` đến từ `Loadout` (mục 1.3), ghost snapshot lưu Vàng, BOT có `goldHeld = 0`.
- **`GIGACHAD_CAT` "miễn nhiễm `BLIND`"**, **`COOL_SUNGLASSES` "kháng `50%` `BLIND`":** `REDUCE_INCOMING_STATUS` `BLIND` `1000` / `500`, không thêm action.
- **`TOPAZ_GEM` cạnh Giáp:** `INCOMING_CRIT_REDUCTION 200` (bảng 5.5 đã sửa chữ).
- **`MECHANICAL_KEYBOARD` "khi bị đánh 4 lần, bắn `5` dmg":** `ON_HIT_TAKEN` + `EVERY_NTH_TRIGGER 4` → đòn phản `DAMAGE 5–5` `cannotMiss` (mục 6.3 "Đòn phản").
- **`KARAOKE_SPEAKER` "mỗi `3.5s` gây `3` dmg xuyên giáp và áp `2 Blind`":** món có `cooldownMs 3500`, `staminaCostMilli 0`, `DAMAGE 3–3` `ignoreBlockPermille 1000`, `Blind` là `ON_HIT` (luật "Hiệu ứng kèm đòn" Phần 5).
- **`THUMBS_UP_CAT` "HP < 50% nhận gấp đôi":** effect `ON_COOLDOWN` thứ 2 cùng action, có `HP_BELOW 500`.
- **`HOLY_CONICAL_HAT` "xóa `3` Debuff khi HP < 50%":** `ON_HP_BELOW 500` → `CLEANSE SELF DEBUFF 3`.
- **`KEYBOARD_CAT` hồi sinh:** `REVIVE 200` dưới `PASSIVE`.
- **`MAXWELL_CAT` "`+15%` tốc độ cho món ở `★`":** `PASSIVE` `SPEED_MODIFIER` `STAR_TARGETS 150` trên 8 ô `★` trực giao; `Burn` chạy theo Cooldown.
- **Đòn `DAMAGE`:** "Bắn / Ném / Khịa / Laser" là `RANGED`, "Đấm" là `MELEE`. `NYAN_CAT` chạy `DAMAGE` trước các buff, giống `BELUGA`.
- **"Đầu trận" trên món gây sát thương** (`MAFIA_CAT`, `GIGACHAD_CAT`) là `BATTLE_START`. Luật "Hiệu ứng kèm đòn" chỉ tách `ON_HIT` với `ON_COOLDOWN`, nên test roster chỉ cấm action lên bản thân nằm dưới `ON_HIT` (trừ món "đánh trúng" như `EL_GATO`), không cấm `BATTLE_START`.

```json
[
  {
    "code": "THUMBS_UP_CAT",
    "name": {
      "vi": "Thumbs Up Cat",
      "en": "Thumbs Up Cat"
    },
    "tags": [
      "CAT"
    ],
    "rarity": "RARE",
    "classPool": "EMO",
    "price": 6,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "cooldownMs": 3000,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 5
          },
          {
            "type": "GAIN_STATUS",
            "status": "REGEN",
            "stacks": 2
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "conditions": [
          {
            "type": "HP_BELOW",
            "permille": 500
          }
        ],
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 5
          },
          {
            "type": "GAIN_STATUS",
            "status": "REGEN",
            "stacks": 2
          }
        ]
      }
    ]
  },
  {
    "code": "DEV_CAT",
    "name": {
      "vi": "Dev Cat",
      "en": "Dev Cat"
    },
    "tags": [
      "CAT"
    ],
    "rarity": "RARE",
    "classPool": "TECH",
    "price": 7,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": -1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 1,
        "dy": -1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 0,
        "dy": 1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 1,
        "dy": 1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      }
    ],
    "cooldownMs": 3000,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "RETRIGGER",
            "count": 1
          }
        ]
      }
    ]
  },
  {
    "code": "CRYING_CAT",
    "name": {
      "vi": "Crying Cat",
      "en": "Crying Cat"
    },
    "tags": [
      "CAT",
      "WEAPON"
    ],
    "rarity": "RARE",
    "classPool": "EMO",
    "price": 5,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "cooldownMs": 2400,
    "staminaCostMilli": 500,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 3,
            "max": 4,
            "delivery": "RANGED"
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HIT"
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "POISON",
            "stacks": 1
          },
          {
            "type": "APPLY_STATUS",
            "status": "BLIND",
            "stacks": 1
          }
        ]
      }
    ]
  },
  {
    "code": "SMUDGE_CAT",
    "name": {
      "vi": "Smudge Cat",
      "en": "Smudge Cat"
    },
    "tags": [
      "CAT",
      "WEAPON"
    ],
    "rarity": "RARE",
    "classPool": "RICH",
    "price": 6,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      }
    ],
    "cooldownMs": 2600,
    "staminaCostMilli": 800,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 5,
            "max": 7,
            "delivery": "RANGED"
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HIT"
        },
        "actions": [
          {
            "type": "DESTROY_ENEMY_BLOCK",
            "amount": 5
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "conditions": [
          {
            "type": "ENEMY_HAS_STATUS",
            "status": "BLOCK",
            "atLeast": 1
          }
        ],
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "THORNS",
            "stacks": 2
          }
        ]
      }
    ]
  },
  {
    "code": "MAFIA_CAT",
    "name": {
      "vi": "Mafia Cat",
      "en": "Mafia Cat"
    },
    "tags": [
      "CAT",
      "WEAPON"
    ],
    "rarity": "EPIC",
    "classPool": "RICH",
    "price": 9,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "cooldownMs": 3200,
    "staminaCostMilli": 1000,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 7,
            "max": 10,
            "delivery": "RANGED"
          }
        ]
      },
      {
        "trigger": {
          "type": "BATTLE_START"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 14
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "DAMAGE_BONUS",
            "target": "THIS_ITEM",
            "amount": 2,
            "perGoldHeld": 10
          }
        ]
      }
    ]
  },
  {
    "code": "MAXWELL_CAT",
    "name": {
      "vi": "Maxwell Cat",
      "en": "Maxwell Cat"
    },
    "tags": [
      "CAT"
    ],
    "rarity": "EPIC",
    "classPool": "CHAOS",
    "price": 9,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": -1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 1,
        "dy": -1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 2,
        "dy": 0,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 2,
        "dy": 1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 0,
        "dy": 2,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 1,
        "dy": 2,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": -1,
        "dy": 0,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": -1,
        "dy": 1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      }
    ],
    "cooldownMs": 2800,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "BURN",
            "stacks": 3
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "SPEED_MODIFIER",
            "target": "STAR_TARGETS",
            "permille": 150
          }
        ]
      }
    ]
  },
  {
    "code": "NYAN_CAT",
    "name": {
      "vi": "Nyan Cat",
      "en": "Nyan Cat"
    },
    "tags": [
      "CAT",
      "WEAPON"
    ],
    "rarity": "LEGENDARY",
    "classPool": "TECH",
    "price": 11,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      }
    ],
    "cooldownMs": 2600,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 5,
            "max": 5,
            "delivery": "RANGED"
          },
          {
            "type": "GAIN_STATUS",
            "status": "HASTE",
            "stacks": 1
          },
          {
            "type": "GAIN_STATUS",
            "status": "LUCK",
            "stacks": 2
          },
          {
            "type": "GAIN_STATUS",
            "status": "REGEN",
            "stacks": 2
          }
        ]
      }
    ],
    "staminaCostMilli": 500
  },
  {
    "code": "KEYBOARD_CAT",
    "name": {
      "vi": "Keyboard Cat",
      "en": "Keyboard Cat"
    },
    "tags": [
      "CAT"
    ],
    "rarity": "LEGENDARY",
    "classPool": "TECH",
    "price": 12,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "cooldownMs": 3000,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "HEAL",
            "amount": 6
          },
          {
            "type": "GAIN_STATUS",
            "status": "EMPOWER",
            "stacks": 2
          },
          {
            "type": "GAIN_STATUS",
            "status": "HASTE",
            "stacks": 2
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "REVIVE",
            "hpPermille": 200
          }
        ]
      }
    ]
  },
  {
    "code": "GIGACHAD_CAT",
    "name": {
      "vi": "Gigachad Cat",
      "en": "Gigachad Cat"
    },
    "tags": [
      "CAT",
      "WEAPON"
    ],
    "rarity": "GODLY",
    "classPool": "ALL",
    "price": 14,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "cooldownMs": 2600,
    "staminaCostMilli": 1500,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 12,
            "max": 15,
            "delivery": "MELEE"
          }
        ]
      },
      {
        "trigger": {
          "type": "BATTLE_START"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "EMPOWER",
            "stacks": 3
          },
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 14
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "REDUCE_INCOMING_STATUS",
            "statuses": [
              "BLIND"
            ],
            "permille": 1000
          }
        ]
      }
    ]
  },
  {
    "code": "INSTANT_NOODLES",
    "name": {
      "vi": "Mì Tôm Hảo Hảo",
      "en": "Hao Hao Instant Noodles"
    },
    "tags": [
      "FOOD"
    ],
    "rarity": "COMMON",
    "classPool": "EMO",
    "price": 3,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "cooldownMs": 3200,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "HEAL",
            "amount": 3
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "conditions": [
          {
            "type": "ENEMY_HAS_STATUS",
            "status": "POISON",
            "atLeast": 1
          }
        ],
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "POISON",
            "stacks": 1
          }
        ]
      }
    ]
  },
  {
    "code": "ICED_MILK_COFFEE",
    "name": {
      "vi": "Cà Phê Sữa Đá",
      "en": "Iced Milk Coffee"
    },
    "tags": [
      "FOOD"
    ],
    "rarity": "RARE",
    "classPool": "TECH",
    "price": 6,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      }
    ],
    "cooldownMs": 3500,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "STAMINA",
            "milliStamina": 1200
          },
          {
            "type": "GAIN_STATUS",
            "status": "HASTE",
            "stacks": 2
          }
        ]
      }
    ]
  },
  {
    "code": "SIZZLING_BANH_MI",
    "name": {
      "vi": "Bánh Mì Chảo",
      "en": "Sizzling Pan Banh Mi"
    },
    "tags": [
      "FOOD"
    ],
    "rarity": "RARE",
    "classPool": "ALL",
    "price": 6,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      }
    ],
    "cooldownMs": 4200,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "EMPOWER",
            "stacks": 2
          },
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 4
          },
          {
            "type": "HEAL",
            "amount": 3
          }
        ]
      }
    ]
  },
  {
    "code": "BANANA_ICE_CREAM",
    "name": {
      "vi": "Kem Chuối",
      "en": "Banana Ice Cream"
    },
    "tags": [
      "FOOD"
    ],
    "rarity": "RARE",
    "classPool": "ALL",
    "price": 4,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "cooldownMs": 3200,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "COLD",
            "stacks": 3
          },
          {
            "type": "HEAL",
            "amount": 2
          }
        ]
      }
    ]
  },
  {
    "code": "ENERGY_DRINK",
    "name": {
      "vi": "Nước Tăng Lực Bò Húc",
      "en": "Bull Energy Drink"
    },
    "tags": [
      "FOOD"
    ],
    "rarity": "RARE",
    "classPool": "CHAOS",
    "price": 5,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "cooldownMs": 3800,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "STAMINA",
            "milliStamina": 1000
          },
          {
            "type": "GAIN_STATUS",
            "status": "HASTE",
            "stacks": 2
          },
          {
            "type": "GAIN_STATUS",
            "status": "EMPOWER",
            "stacks": 1
          }
        ]
      }
    ]
  },
  {
    "code": "PEARL_YOGURT",
    "name": {
      "vi": "Sữa Chua Trân Châu",
      "en": "Pearl Yogurt"
    },
    "tags": [
      "FOOD"
    ],
    "rarity": "EPIC",
    "classPool": "EMO",
    "price": 5,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "cooldownMs": 3500,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "CLEANSE",
            "from": "SELF",
            "kind": "DEBUFF",
            "count": 2
          },
          {
            "type": "GAIN_STATUS",
            "status": "REGEN",
            "stacks": 2
          }
        ]
      }
    ]
  },
  {
    "code": "BEEF_PHO",
    "name": {
      "vi": "Phở Bò Tái Lăn",
      "en": "Seared Beef Pho"
    },
    "tags": [
      "FOOD"
    ],
    "rarity": "EPIC",
    "classPool": "ALL",
    "price": 9,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "cooldownMs": 4500,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "HEAL",
            "amount": 8
          },
          {
            "type": "STAMINA",
            "milliStamina": 1200
          },
          {
            "type": "GAIN_STATUS",
            "status": "EMPOWER",
            "stacks": 2
          },
          {
            "type": "GAIN_STATUS",
            "status": "REGEN",
            "stacks": 2
          },
          {
            "type": "GAIN_STATUS",
            "status": "LUCK",
            "stacks": 2
          }
        ]
      }
    ]
  },
  {
    "code": "COOL_SUNGLASSES",
    "name": {
      "vi": "Kính Râm Ngầu Lòi",
      "en": "Cool Sunglasses"
    },
    "tags": [
      "ARMOR"
    ],
    "rarity": "RARE",
    "classPool": "RICH",
    "price": 6,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "REDUCE_INCOMING_STATUS",
            "statuses": [
              "BLIND"
            ],
            "permille": 500
          }
        ]
      },
      {
        "trigger": {
          "type": "BATTLE_START"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "LUCK",
            "stacks": 3
          }
        ]
      }
    ]
  },
  {
    "code": "BODY_PILLOW",
    "name": {
      "vi": "Gối Ôm Chống Sốc",
      "en": "Shockproof Body Pillow"
    },
    "tags": [
      "ARMOR"
    ],
    "rarity": "RARE",
    "classPool": "EMO",
    "price": 5,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "BATTLE_START"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 10
          },
          {
            "type": "GAIN_STATUS",
            "status": "REGEN",
            "stacks": 2
          }
        ]
      },
      {
        "trigger": {
          "type": "EVERY_MS",
          "intervalMs": 4000
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 4
          }
        ]
      }
    ]
  },
  {
    "code": "GRAB_JACKET",
    "name": {
      "vi": "Áo Khoác Grab",
      "en": "Grab Jacket"
    },
    "tags": [
      "ARMOR"
    ],
    "rarity": "EPIC",
    "classPool": "CHAOS",
    "price": 8,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "BATTLE_START"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 14
          },
          {
            "type": "GAIN_STATUS",
            "status": "HASTE",
            "stacks": 3
          }
        ]
      },
      {
        "trigger": {
          "type": "EVERY_MS",
          "intervalMs": 3500
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "HASTE",
            "stacks": 1
          }
        ]
      }
    ]
  },
  {
    "code": "HOLY_CONICAL_HAT",
    "name": {
      "vi": "Nón Lá Thần Thánh",
      "en": "Holy Conical Hat"
    },
    "tags": [
      "ARMOR"
    ],
    "rarity": "LEGENDARY",
    "classPool": "ALL",
    "price": 11,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "BATTLE_START"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 26
          },
          {
            "type": "DIVINE_SHIELD",
            "charges": 1,
            "minDamage": 8
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HP_BELOW",
          "permille": 500
        },
        "actions": [
          {
            "type": "CLEANSE",
            "from": "SELF",
            "kind": "DEBUFF",
            "count": 3
          }
        ]
      }
    ]
  },
  {
    "code": "MECHANICAL_KEYBOARD",
    "name": {
      "vi": "Bàn Phím Cơ",
      "en": "Mechanical Keyboard"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "RARE",
    "classPool": "ALL",
    "price": 6,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": -1,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      },
      {
        "dx": 1,
        "dy": -1,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      },
      {
        "dx": 0,
        "dy": 1,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      },
      {
        "dx": 1,
        "dy": 1,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "DAMAGE_BONUS",
            "target": "STAR_TARGETS",
            "amount": 2
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HIT_TAKEN"
        },
        "conditions": [
          {
            "type": "EVERY_NTH_TRIGGER",
            "n": 4
          }
        ],
        "actions": [
          {
            "type": "DAMAGE",
            "min": 5,
            "max": 5,
            "delivery": "RANGED",
            "cannotMiss": true
          }
        ]
      }
    ]
  },
  {
    "code": "RGB_GAMING_MOUSE",
    "name": {
      "vi": "Chuột Gaming RGB",
      "en": "RGB Gaming Mouse"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "RARE",
    "classPool": "TECH",
    "price": 5,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": -1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 1,
        "dy": 0,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 0,
        "dy": 1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": -1,
        "dy": 0,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "CRIT_BONUS",
            "target": "STAR_TARGETS",
            "permille": 150
          },
          {
            "type": "SPEED_MODIFIER",
            "target": "STAR_TARGETS",
            "permille": 100
          }
        ]
      }
    ]
  },
  {
    "code": "KARAOKE_SPEAKER",
    "name": {
      "vi": "Loa Kẹo Kéo",
      "en": "Karaoke Speaker"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "EPIC",
    "classPool": "CHAOS",
    "price": 8,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "cooldownMs": 3500,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 3,
            "max": 3,
            "delivery": "RANGED",
            "ignoreBlockPermille": 1000
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HIT"
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "BLIND",
            "stacks": 2
          }
        ]
      }
    ]
  },
  {
    "code": "SAPPHIRE_GEM",
    "name": {
      "vi": "Đá Sapphire Lạnh",
      "en": "Frost Sapphire"
    },
    "tags": [
      "GEM"
    ],
    "rarity": "RARE",
    "classPool": "ALL",
    "price": 5,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": -1,
        "accepts": [
          "WEAPON",
          "ARMOR"
        ]
      },
      {
        "dx": 1,
        "dy": 0,
        "accepts": [
          "WEAPON",
          "ARMOR"
        ]
      },
      {
        "dx": 0,
        "dy": 1,
        "accepts": [
          "WEAPON",
          "ARMOR"
        ]
      },
      {
        "dx": -1,
        "dy": 0,
        "accepts": [
          "WEAPON",
          "ARMOR"
        ]
      }
    ],
    "effects": [
      {
        "starTag": "WEAPON",
        "trigger": {
          "type": "ON_HIT"
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "COLD",
            "stacks": 2
          }
        ]
      },
      {
        "starTag": "ARMOR",
        "trigger": {
          "type": "EVERY_MS",
          "intervalMs": 3500
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 4
          }
        ]
      }
    ]
  },
  {
    "code": "TOPAZ_GEM",
    "name": {
      "vi": "Đá Topaz Tốc Độ",
      "en": "Swift Topaz"
    },
    "tags": [
      "GEM"
    ],
    "rarity": "RARE",
    "classPool": "ALL",
    "price": 5,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": -1,
        "accepts": [
          "WEAPON",
          "ARMOR"
        ]
      },
      {
        "dx": 1,
        "dy": 0,
        "accepts": [
          "WEAPON",
          "ARMOR"
        ]
      },
      {
        "dx": 0,
        "dy": 1,
        "accepts": [
          "WEAPON",
          "ARMOR"
        ]
      },
      {
        "dx": -1,
        "dy": 0,
        "accepts": [
          "WEAPON",
          "ARMOR"
        ]
      }
    ],
    "effects": [
      {
        "starTag": "WEAPON",
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "SPEED_MODIFIER",
            "target": "STAR_TARGETS",
            "permille": 150
          }
        ]
      },
      {
        "starTag": "ARMOR",
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "INCOMING_CRIT_REDUCTION",
            "permille": 200
          }
        ]
      }
    ]
  }
]
```

```json
[
  {
    "code": "LONG_BACKPACK",
    "name": { "vi": "Túi Dài Ba Lô", "en": "Long Backpack" },
    "rarity": "COMMON",
    "classPool": "ALL",
    "price": 4,
    "shopEligible": true,
    "sellable": true,
    "movable": true,
    "cells": [{ "dx": 0, "dy": 0 }, { "dx": 0, "dy": 1 }, { "dx": 0, "dy": 2 }],
    "effects": []
  },
  {
    "code": "HASTE_POUCH",
    "name": { "vi": "Túi Tăng Tốc", "en": "Haste Pouch" },
    "rarity": "RARE",
    "classPool": "ALL",
    "price": 5,
    "shopEligible": true,
    "sellable": true,
    "movable": true,
    "cells": [{ "dx": 0, "dy": 0 }, { "dx": 0, "dy": 1 }],
    "effects": [
      {
        "trigger": { "type": "PASSIVE" },
        "actions": [{ "type": "SPEED_MODIFIER", "target": "BAG_CONTENTS", "permille": 100 }]
      }
    ]
  }
]
```

---

## Phụ lục C: 20 món ghép, 12 Subclass Relic và 20 công thức của Phase 5 T2 (Effect DSL)

`engine-dev` chép nguyên 3 khối JSON dưới đây, giữ đúng thứ tự: khối 1 (20 món ghép, thứ tự mục 5.6) rồi khối 2 (12 Relic, thứ tự `catalog/subclasses.json`) nối vào cuối `catalog/items.json`; khối 3 (20 công thức) nối vào cuối `catalog/recipes.json`, sau 6 công thức cũ giữ index `0–5`. Sau khi nạp: `items.json` có `84` mục (46 gốc + 26 ghép + 12 Relic), `recipes.json` có `26`. `catalog/subclasses.json` (3 Subclass mỗi Class, mã Subclass trùng mã Relic) đã có trong repo. Mã món trùng tên file sprite đã có trong `frontend/public/assets/sprites/`. Luật chạy của mọi Trigger, Condition, Action ở mục 6.3. KPI Relic của `BalanceKpiTest` đo ở Round 5 và Round 10 (Subclass chọn ở Round 5, mục 1.2).

Quyết định ánh xạ (không đổi D1–D5, A1–A3, N1–N3):
- **Món ghép:** `shopEligible: false`, `price` = tổng giá 2 nguyên liệu (mục 2.3), `classPool` của món chính (như 6 món ghép MVP). "Món ghép" của *Mecha Forger* là `OWN_CRAFTED_ITEMS`: món có mã là `result` của 1 công thức, không thêm cờ.
- **Relic:** `1×1`, `UNIQUE`, `price 0`, `shopEligible: false`, `classPool` = Class của Subclass, tag `ACCESSORY` (mục 5.5 "Phụ Kiện, Đá Quý & Thánh Vật"; schema đòi ít nhất 1 tag). Relic không có `cooldownMs`. Đòn của Relic là `DAMAGE` ngoài `ON_COOLDOWN` của món không mang `WEAPON`/`CAT`, nên không nhận `EMPOWER` và không chạy `ON_HIT`.
- **A1:** món ghép gây sát thương có tag `CAT` thì mang thêm `WEAPON` (`DJ_BONGO_CAT`, `COSMIC_MAXWELL_CAT` dù Bongo Cat / Maxwell Cat gốc chỉ có `CAT`).
- **Hai công thức chung món chính** (`HONEYCOMB_SANDAL` ở index `1` với `RUBY_GEM` và index `7` với `TOPAZ_GEM`): D2 sắp theo index sau anchor món chính, nên Dép Tổ Ong kề cả Ruby và Topaz chỉ ra `SACRED_FLAME_SANDAL`; cặp Topaz chuyển tia Xanh. Tương tự `MECHANICAL_KEYBOARD` (phụ ở index `8`, chính ở index `22`), `TOPAZ_GEM`, `ICED_MILK_COFFEE`, `BEEF_PHO`, `BIRD_EYE_CHILI`, `RUBY_GEM`, `EMERALD_GEM`, `POP_CAT` thuộc nhiều công thức.
- **"Kích hoạt gấp đôi khi HP < 50%"** (`INVINCIBLE_THUMBS_UP_CAT`): effect `ON_COOLDOWN` thứ 2 cùng action, có `HP_BELOW 500`, như `THUMBS_UP_CAT`.
- **"Phản `6` dmg khi bị đánh"** (`KEYBOARD_WARRIOR`): mọi đòn nhận (`ON_HIT_TAKEN`), đòn phản `cannotMiss`; **"phản `8` dmg mỗi 3 đòn nhận"** (`GODLY_GAMING_GEAR`): `EVERY_NTH_TRIGGER 3`. Cả hai giống `MECHANICAL_KEYBOARD`.
- **"Sau `12s` phát nổ `20` dmg"** (`COSMIC_MAXWELL_CAT`): `AT_MS 12000` → `DAMAGE 20–20` `RANGED`, 1 lần/trận. `BURN` của nó vẫn là `ON_COOLDOWN` vì món không có `DAMAGE` dưới `ON_COOLDOWN`: test roster "enemy rider dùng `ON_HIT`" chỉ áp cho món có `DAMAGE` dưới `ON_COOLDOWN`.
- **`SUPREME_GIGACHAD_CAT` "`6 Empower`, `20 Block`":** `BATTLE_START`, theo mẫu "đầu trận nhận" của `GIGACHAD_CAT`; "không thể né" là `cannotMiss`; hồi sinh là `REVIVE 350`.
- **`GODFATHER_MAFIA_CAT`** không giữ bonus theo Vàng của `MAFIA_CAT` (mục 5.6 không ghi). **`VAMPIRE_EL_GATO`** nhận `3 Vampirism` ở `ON_COOLDOWN` (mô tả không ghi "đánh trúng"), `2 Burn` là `ON_HIT`.
- **`FROST_POT_LID_SHIELD`:** cả 3 hiệu ứng nằm trong `CHANCE 450`, như `POT_LID_SHIELD`. **`IMMORTAL_CONICAL_HAT`** "xóa hết Debuff" là `CLEANSE SELF DEBUFF ALL`.
- **`GODLY_GAMING_GEAR`:** 6 ô `★` (trên, dưới, trái, phải của khối `2×1`) nhận `WEAPON`, `CAT`.
- **`DRIFT_KING`** "món ở `★` gây `3` dmg khi kích hoạt": Relic tự gây `3` sau mỗi lần kích hoạt `ON_COOLDOWN` của món ở ô `★` (`ON_OWN_ITEM_TRIGGERED` `STAR_TARGETS`), tránh cấp `starTag` theo từng tag (món `CAT` + `WEAPON` sẽ nhận 2 lần, A2).
- **`PYRO_CAT`:** `ON_CRIT` → `APPLY_STATUS BURN 2`; `+18%` mỗi `5 Burn` là `DAMAGE_AMPLIFY` `OWN_ITEMS` `targetTags [WEAPON, CAT]` `perStatusStacks { ENEMY, BURN, 5 }`.
- **`NITRO_CHAOS`:** ô `★` nhận `WEAPON`; quá tải là `SPEED_MODIFIER` `RANDOM_OWN_ITEM` `400` `durationMs 3000` dưới `EVERY_MS 4000`.
- **`SHARK_TYCOON`:** `GAIN_STATUS BLOCK` `stacks 3` `perGoldHeld 2` `maxStacks 45` (mục 3.2 đã sửa chữ). Mẫu BOT mang Relic này nhận `0` Block vì BOT có `goldHeld = 0`.
- **`GODFATHER`:** `ON_BLOCK_GAINED per 10`. **`GEM_MOGUL`:** ô `★` nhận `GEM`, `ACCESSORY`; `EFFECT_AMPLIFY 1000`; cướp Block ở `AFTER_BATTLE_START` để không phụ thuộc tung xu.
- **`ABYSSAL_CRY`:** `ENEMY_STATUS_TICK_INTERVAL POISON 1700` thay ca đặc biệt cũ ở mục 6.1 Bước 4; `ON_ENEMY_STATUS_AT_LEAST POISON 15` → `3 Blind`, 1 lần/trận.
- **`NIGHT_OWL`:** `DAMAGE_BONUS` `OWN_ITEMS` `targetTags [WEAPON, CAT]` `amount 1` `perStatusStacks { SELF, VAMPIRISM, 3 }`.
- **`FATIGUE_MONARCH`:** `FATIGUE_DAMAGE_REDUCTION 500` thay ca đặc biệt cũ ở mục 6.1 Bước 5; `ON_FATIGUE_START` → `6 Regen`, `18 Block`.
- **`OVERCLOCKER`:** `SPEED_MODIFIER` `OWN_ITEMS` `targetTags [FOOD, CAT] 200`; năng lượng là bộ đếm của `EVERY_NTH_TRIGGER 10` trên `ON_OWN_ITEM_TRIGGERED` `OWN_ITEMS` (D5: state nội bộ, không phải status).
- **`ZERO_DAY_CAT`, `MECHA_FORGER`** dùng action có sẵn (`FREEZE_ITEM MOST_EXPENSIVE_ENEMY_ITEM 2000`, `STEAL_STATUS`) và mới (`DAMAGE_AMPLIFY` / `STATUS_GAIN_AMPLIFY` `OWN_CRAFTED_ITEMS 350`).
- **Test roster cần sửa ở T2:** `test_d4_6_each_ingredient_fills_exactly_one_recipe_slot` chỉ còn đúng cho 6 công thức MVP; `appendix_a_recipes()` và `appendix_b_blocks()` phải dừng trước `## Phụ lục B` / `## Phụ lục C`; `test_t1_items_are_46_base_plus_6_crafted_results` và `test_t1_catalog_passes_schema_validator` (thêm `subclasses.json`) theo số mới.

```json
[
  {
    "code": "FROST_POP_CAT",
    "name": {
      "vi": "Pop Cat Băng Giá",
      "en": "Frost Pop Cat"
    },
    "tags": [
      "CAT",
      "WEAPON"
    ],
    "rarity": "EPIC",
    "classPool": "CHAOS",
    "price": 8,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      }
    ],
    "cooldownMs": 1900,
    "staminaCostMilli": 800,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 5,
            "max": 7,
            "delivery": "RANGED"
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HIT"
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "COLD",
            "stacks": 3
          },
          {
            "type": "FREEZE_STAMINA",
            "durationMs": 700
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "SPEED_MODIFIER",
            "target": "THIS_ITEM",
            "permille": 100,
            "perStarMatch": true
          }
        ]
      }
    ],
    "starSlots": [
      {
        "dx": -1,
        "dy": 0,
        "accepts": [
          "FOOD"
        ]
      },
      {
        "dx": 1,
        "dy": 0,
        "accepts": [
          "FOOD"
        ]
      },
      {
        "dx": -1,
        "dy": 1,
        "accepts": [
          "FOOD"
        ]
      },
      {
        "dx": 1,
        "dy": 1,
        "accepts": [
          "FOOD"
        ]
      }
    ]
  },
  {
    "code": "LEGENDARY_SANDAL",
    "name": {
      "vi": "Dép Tổ Ong Huyền Thoại",
      "en": "Legendary Honeycomb Sandal"
    },
    "tags": [
      "WEAPON"
    ],
    "rarity": "EPIC",
    "classPool": "ALL",
    "price": 9,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      }
    ],
    "cooldownMs": 1700,
    "staminaCostMilli": 900,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 6,
            "max": 8,
            "delivery": "MELEE",
            "cannotMiss": true
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HIT"
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "BLIND",
            "stacks": 2
          }
        ]
      }
    ]
  },
  {
    "code": "KEYBOARD_WARRIOR",
    "name": {
      "vi": "Anh Hùng Bàn Phím",
      "en": "Keyboard Warrior"
    },
    "tags": [
      "CAT",
      "WEAPON"
    ],
    "rarity": "LEGENDARY",
    "classPool": "EMO",
    "price": 11,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      }
    ],
    "cooldownMs": 2200,
    "staminaCostMilli": 700,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 7,
            "max": 10,
            "delivery": "RANGED"
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HIT"
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "POISON",
            "stacks": 2
          },
          {
            "type": "APPLY_STATUS",
            "status": "BLIND",
            "stacks": 2
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HIT_TAKEN"
        },
        "conditions": [
          {
            "type": "EVERY_NTH_TRIGGER",
            "n": 2
          }
        ],
        "actions": [
          {
            "type": "DAMAGE",
            "min": 6,
            "max": 6,
            "delivery": "RANGED",
            "cannotMiss": true
          }
        ]
      }
    ]
  },
  {
    "code": "FULLSTACK_DEV_CAT",
    "name": {
      "vi": "Dev Cat Full-Stack",
      "en": "Full-Stack Dev Cat"
    },
    "tags": [
      "CAT"
    ],
    "rarity": "LEGENDARY",
    "classPool": "TECH",
    "price": 13,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": -1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 1,
        "dy": -1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 0,
        "dy": 1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 1,
        "dy": 1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      }
    ],
    "cooldownMs": 3000,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "RETRIGGER",
            "count": 2
          },
          {
            "type": "STAMINA",
            "milliStamina": 800
          },
          {
            "type": "GAIN_STATUS",
            "status": "HASTE",
            "stacks": 1
          }
        ]
      }
    ]
  },
  {
    "code": "INVINCIBLE_THUMBS_UP_CAT",
    "name": {
      "vi": "Thumbs Up Bất Bại",
      "en": "Invincible Thumbs Up Cat"
    },
    "tags": [
      "CAT"
    ],
    "rarity": "LEGENDARY",
    "classPool": "EMO",
    "price": 11,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "cooldownMs": 2600,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 9
          },
          {
            "type": "GAIN_STATUS",
            "status": "REGEN",
            "stacks": 3
          },
          {
            "type": "CLEANSE",
            "from": "SELF",
            "kind": "DEBUFF",
            "count": 2
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "conditions": [
          {
            "type": "HP_BELOW",
            "permille": 500
          }
        ],
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 9
          },
          {
            "type": "GAIN_STATUS",
            "status": "REGEN",
            "stacks": 3
          },
          {
            "type": "CLEANSE",
            "from": "SELF",
            "kind": "DEBUFF",
            "count": 2
          }
        ]
      }
    ]
  },
  {
    "code": "DJ_BONGO_CAT",
    "name": {
      "vi": "Bongo Cat DJ Quẩy",
      "en": "DJ Bongo Cat"
    },
    "tags": [
      "CAT",
      "WEAPON"
    ],
    "rarity": "LEGENDARY",
    "classPool": "CHAOS",
    "price": 14,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": -1,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      },
      {
        "dx": 1,
        "dy": -1,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      },
      {
        "dx": 2,
        "dy": 0,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      },
      {
        "dx": 2,
        "dy": 1,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      },
      {
        "dx": 0,
        "dy": 2,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      },
      {
        "dx": 1,
        "dy": 2,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      },
      {
        "dx": -1,
        "dy": 0,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      },
      {
        "dx": -1,
        "dy": 1,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      }
    ],
    "cooldownMs": 2600,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 5,
            "max": 5,
            "delivery": "RANGED"
          },
          {
            "type": "GAIN_STATUS",
            "status": "EMPOWER",
            "stacks": 1
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HIT"
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "BLIND",
            "stacks": 2
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "SPEED_MODIFIER",
            "target": "STAR_TARGETS",
            "permille": 200
          }
        ]
      }
    ],
    "staminaCostMilli": 600
  },
  {
    "code": "GODFATHER_MAFIA_CAT",
    "name": {
      "vi": "Mafia Bố Già",
      "en": "Godfather Mafia Cat"
    },
    "tags": [
      "CAT",
      "WEAPON"
    ],
    "rarity": "GODLY",
    "classPool": "RICH",
    "price": 15,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "cooldownMs": 2800,
    "staminaCostMilli": 1100,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 10,
            "max": 14,
            "delivery": "RANGED"
          }
        ]
      },
      {
        "trigger": {
          "type": "BATTLE_START"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 24
          },
          {
            "type": "GAIN_STATUS",
            "status": "LUCK",
            "stacks": 5
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "DAMAGE_BONUS",
            "target": "THIS_ITEM",
            "amount": 2,
            "perGoldHeld": 10
          },
          {
            "type": "REDUCE_INCOMING_STATUS",
            "statuses": [
              "BLIND"
            ],
            "permille": 1000
          }
        ]
      }
    ]
  },
  {
    "code": "COSMIC_MAXWELL_CAT",
    "name": {
      "vi": "Maxwell Nổ Vũ Trụ",
      "en": "Cosmic Maxwell Cat"
    },
    "tags": [
      "CAT"
    ],
    "rarity": "GODLY",
    "classPool": "CHAOS",
    "price": 14,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": -1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 1,
        "dy": -1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 2,
        "dy": 0,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 2,
        "dy": 1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 0,
        "dy": 2,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 1,
        "dy": 2,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": -1,
        "dy": 0,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": -1,
        "dy": 1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      }
    ],
    "cooldownMs": 2600,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "BURN",
            "stacks": 4
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "SPEED_MODIFIER",
            "target": "STAR_TARGETS",
            "permille": 200
          }
        ]
      },
      {
        "trigger": {
          "type": "AT_MS",
          "atMs": 10000
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 20,
            "max": 20,
            "delivery": "RANGED"
          }
        ]
      }
    ]
  },
  {
    "code": "VAMPIRE_EL_GATO",
    "name": {
      "vi": "El Gato Ma Cà Rồng",
      "en": "Vampire El Gato"
    },
    "tags": [
      "CAT",
      "WEAPON"
    ],
    "rarity": "LEGENDARY",
    "classPool": "ALL",
    "price": 13,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      }
    ],
    "cooldownMs": 2100,
    "staminaCostMilli": 1100,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 8,
            "max": 11,
            "delivery": "MELEE"
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HIT"
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "BURN",
            "stacks": 2
          },
          {
            "type": "GAIN_STATUS",
            "status": "VAMPIRISM",
            "stacks": 2
          }
        ]
      }
    ]
  },
  {
    "code": "VENOM_PIG_SPEAR",
    "name": {
      "vi": "Phóng Lợn Độc Dược",
      "en": "Venom Pig Spear"
    },
    "tags": [
      "WEAPON"
    ],
    "rarity": "LEGENDARY",
    "classPool": "CHAOS",
    "price": 12,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 0,
        "dy": 2
      }
    ],
    "cooldownMs": 2200,
    "staminaCostMilli": 1300,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 12,
            "max": 16,
            "delivery": "MELEE",
            "ignoreBlockPermille": 600
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HIT"
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "POISON",
            "stacks": 4
          }
        ]
      }
    ]
  },
  {
    "code": "ROYAL_PEARL_COFFEE",
    "name": {
      "vi": "Cà Phê Trân Châu Hoàng Gia",
      "en": "Royal Pearl Coffee"
    },
    "tags": [
      "FOOD"
    ],
    "rarity": "LEGENDARY",
    "classPool": "TECH",
    "price": 11,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      }
    ],
    "cooldownMs": 3400,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "STAMINA",
            "milliStamina": 1400
          },
          {
            "type": "HEAL",
            "amount": 4
          },
          {
            "type": "GAIN_STATUS",
            "status": "HASTE",
            "stacks": 2
          },
          {
            "type": "GAIN_STATUS",
            "status": "REGEN",
            "stacks": 1
          }
        ]
      }
    ]
  },
  {
    "code": "SPICY_BANH_MI",
    "name": {
      "vi": "Bánh Mì Siêu Cay",
      "en": "Extra Spicy Banh Mi"
    },
    "tags": [
      "FOOD"
    ],
    "rarity": "EPIC",
    "classPool": "ALL",
    "price": 10,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      }
    ],
    "cooldownMs": 3500,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "EMPOWER",
            "stacks": 3
          },
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 6
          },
          {
            "type": "APPLY_STATUS",
            "status": "BURN",
            "stacks": 3
          }
        ]
      }
    ]
  },
  {
    "code": "SPECIAL_NOODLE_PHO",
    "name": {
      "vi": "Mì Tôm Phở Đặc Biệt",
      "en": "Special Noodle Pho"
    },
    "tags": [
      "FOOD"
    ],
    "rarity": "GODLY",
    "classPool": "EMO",
    "price": 12,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "cooldownMs": 3800,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "HEAL",
            "amount": 14
          },
          {
            "type": "STAMINA",
            "milliStamina": 1800
          },
          {
            "type": "GAIN_STATUS",
            "status": "EMPOWER",
            "stacks": 3
          },
          {
            "type": "GAIN_STATUS",
            "status": "REGEN",
            "stacks": 3
          },
          {
            "type": "GAIN_STATUS",
            "status": "LUCK",
            "stacks": 3
          },
          {
            "type": "APPLY_STATUS",
            "status": "POISON",
            "stacks": 2
          }
        ]
      }
    ]
  },
  {
    "code": "FROST_POT_LID_SHIELD",
    "name": {
      "vi": "Khiên Nắp Nồi Băng Giá",
      "en": "Frost Pot Lid Shield"
    },
    "tags": [
      "ARMOR"
    ],
    "rarity": "EPIC",
    "classPool": "ALL",
    "price": 11,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "ON_HIT_TAKEN"
        },
        "conditions": [
          {
            "type": "CHANCE",
            "permille": 500
          }
        ],
        "actions": [
          {
            "type": "REDUCE_INCOMING_DAMAGE",
            "amount": 9
          },
          {
            "type": "APPLY_STATUS",
            "status": "COLD",
            "stacks": 2
          },
          {
            "type": "DRAIN_ENEMY_STAMINA",
            "milliStamina": 700
          }
        ]
      }
    ]
  },
  {
    "code": "TURBO_GRAB_JACKET",
    "name": {
      "vi": "Áo Khoác Grab Siêu Tốc",
      "en": "Turbo Grab Jacket"
    },
    "tags": [
      "ARMOR"
    ],
    "rarity": "LEGENDARY",
    "classPool": "CHAOS",
    "price": 13,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "BATTLE_START"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 22
          },
          {
            "type": "GAIN_STATUS",
            "status": "HASTE",
            "stacks": 6
          }
        ]
      },
      {
        "trigger": {
          "type": "EVERY_MS",
          "intervalMs": 3000
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "HASTE",
            "stacks": 2
          }
        ]
      }
    ]
  },
  {
    "code": "IMMORTAL_CONICAL_HAT",
    "name": {
      "vi": "Nón Lá Bất Tử",
      "en": "Immortal Conical Hat"
    },
    "tags": [
      "ARMOR"
    ],
    "rarity": "GODLY",
    "classPool": "ALL",
    "price": 15,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "BATTLE_START"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 38
          },
          {
            "type": "GAIN_STATUS",
            "status": "LUCK",
            "stacks": 5
          },
          {
            "type": "DIVINE_SHIELD",
            "charges": 2,
            "minDamage": 8
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HP_BELOW",
          "permille": 500
        },
        "actions": [
          {
            "type": "HEAL",
            "amount": 22
          },
          {
            "type": "CLEANSE",
            "from": "SELF",
            "kind": "DEBUFF",
            "count": "ALL"
          }
        ]
      }
    ]
  },
  {
    "code": "GODLY_GAMING_GEAR",
    "name": {
      "vi": "Gaming Gear Thần Thánh",
      "en": "Godly Gaming Gear"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "LEGENDARY",
    "classPool": "ALL",
    "price": 11,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": -1,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      },
      {
        "dx": 1,
        "dy": -1,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      },
      {
        "dx": 2,
        "dy": 0,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      },
      {
        "dx": 0,
        "dy": 1,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      },
      {
        "dx": 1,
        "dy": 1,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      },
      {
        "dx": -1,
        "dy": 0,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "DAMAGE_BONUS",
            "target": "STAR_TARGETS",
            "amount": 4
          },
          {
            "type": "CRIT_BONUS",
            "target": "STAR_TARGETS",
            "permille": 250
          },
          {
            "type": "SPEED_MODIFIER",
            "target": "STAR_TARGETS",
            "permille": 200
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HIT_TAKEN"
        },
        "conditions": [
          {
            "type": "EVERY_NTH_TRIGGER",
            "n": 3
          }
        ],
        "actions": [
          {
            "type": "DAMAGE",
            "min": 8,
            "max": 8,
            "delivery": "RANGED",
            "cannotMiss": true
          }
        ]
      }
    ]
  },
  {
    "code": "MIND_HACK_HUH_CAT",
    "name": {
      "vi": "Huh Cat Hack Não",
      "en": "Mind Hack Huh Cat"
    },
    "tags": [
      "CAT"
    ],
    "rarity": "EPIC",
    "classPool": "TECH",
    "price": 7,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "cooldownMs": 3200,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "BLIND",
            "stacks": 3
          },
          {
            "type": "APPLY_STATUS",
            "status": "COLD",
            "stacks": 2
          },
          {
            "type": "CLEANSE",
            "from": "ENEMY",
            "kind": "BUFF",
            "count": 1
          },
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 4
          }
        ]
      }
    ]
  },
  {
    "code": "GALAXY_NYAN_CAT",
    "name": {
      "vi": "Nyan Cat Thiên Hà",
      "en": "Galaxy Nyan Cat"
    },
    "tags": [
      "CAT",
      "WEAPON"
    ],
    "rarity": "GODLY",
    "classPool": "TECH",
    "price": 20,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "cooldownMs": 2400,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 10,
            "max": 10,
            "delivery": "RANGED"
          },
          {
            "type": "GAIN_STATUS",
            "status": "HASTE",
            "stacks": 2
          },
          {
            "type": "GAIN_STATUS",
            "status": "LUCK",
            "stacks": 3
          },
          {
            "type": "GAIN_STATUS",
            "status": "REGEN",
            "stacks": 2
          },
          {
            "type": "GAIN_STATUS",
            "status": "EMPOWER",
            "stacks": 1
          },
          {
            "type": "HEAL",
            "amount": 6
          }
        ]
      }
    ],
    "staminaCostMilli": 800
  },
  {
    "code": "SUPREME_GIGACHAD_CAT",
    "name": {
      "vi": "Gigachad Tối Thượng",
      "en": "Supreme Gigachad Cat"
    },
    "tags": [
      "CAT",
      "WEAPON"
    ],
    "rarity": "UNIQUE",
    "classPool": "ALL",
    "price": 26,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "cooldownMs": 2500,
    "staminaCostMilli": 1600,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 18,
            "max": 24,
            "delivery": "MELEE",
            "cannotMiss": true
          }
        ]
      },
      {
        "trigger": {
          "type": "BATTLE_START"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "EMPOWER",
            "stacks": 5
          },
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 24
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "REVIVE",
            "hpPermille": 350
          }
        ]
      }
    ]
  },
  {
    "code": "BOOMERANG_SANDAL",
    "name": {
      "vi": "Dép Lào Boomerang",
      "en": "Boomerang Sandal"
    },
    "tags": [
      "WEAPON"
    ],
    "rarity": "RARE",
    "classPool": "ALL",
    "price": 6,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      }
    ],
    "starSlots": [
      {
        "dx": 1,
        "dy": 1,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      }
    ],
    "cooldownMs": 2400,
    "staminaCostMilli": 900,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 5,
            "max": 7,
            "delivery": "RANGED"
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HIT"
        },
        "conditions": [
          {
            "type": "CHANCE",
            "permille": 350
          }
        ],
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "BLIND",
            "stacks": 1
          },
          {
            "type": "APPLY_STATUS",
            "status": "COLD",
            "stacks": 1
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "CRIT_BONUS",
            "target": "STAR_TARGETS",
            "permille": 150
          }
        ]
      }
    ]
  },
  {
    "code": "BANH_CHUNG_TRIO",
    "name": {
      "vi": "Mâm Bánh Chưng Dưa Hành",
      "en": "Banh Chung Trio"
    },
    "tags": [
      "FOOD"
    ],
    "rarity": "RARE",
    "classPool": "ALL",
    "price": 6,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "starSlots": [
      {
        "dx": 1,
        "dy": 0,
        "accepts": [
          "CAT",
          "WEAPON"
        ]
      }
    ],
    "cooldownMs": 4200,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "HEAL",
            "amount": 6
          },
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 5
          },
          {
            "type": "STAMINA",
            "milliStamina": 700
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "STAMINA_COST_REDUCTION",
            "target": "STAR_TARGETS",
            "permille": 150
          }
        ]
      }
    ]
  },
  {
    "code": "CAT_TREE_TOWER",
    "name": {
      "vi": "Trụ Cào Móng Chữ T",
      "en": "T-Shaped Cat Tree Tower"
    },
    "tags": [
      "ACCESSORY",
      "ARMOR"
    ],
    "rarity": "LEGENDARY",
    "classPool": "EMO",
    "price": 11,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 2,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": 1,
        "accepts": [
          "CAT"
        ]
      },
      {
        "dx": 2,
        "dy": 1,
        "accepts": [
          "CAT"
        ]
      },
      {
        "dx": 0,
        "dy": -1,
        "accepts": [
          "CAT"
        ]
      },
      {
        "dx": 2,
        "dy": -1,
        "accepts": [
          "CAT"
        ]
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "BATTLE_START"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 18
          }
        ]
      },
      {
        "trigger": {
          "type": "EVERY_MS",
          "intervalMs": 3500
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "REGEN",
            "stacks": 1
          },
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 3
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "SPEED_MODIFIER",
            "target": "STAR_TARGETS",
            "permille": 150
          },
          {
            "type": "DAMAGE_BONUS",
            "target": "STAR_TARGETS",
            "amount": 2
          }
        ]
      }
    ]
  },
  {
    "code": "STREET_BARRICADE_Z",
    "name": {
      "vi": "Rào Chắn Phố Đi Bộ",
      "en": "Street Barricade Z"
    },
    "tags": [
      "ARMOR"
    ],
    "rarity": "LEGENDARY",
    "classPool": "RICH",
    "price": 11,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 1
      },
      {
        "dx": 2,
        "dy": 1
      }
    ],
    "starSlots": [
      {
        "dx": 2,
        "dy": 0,
        "accepts": [
          "ARMOR",
          "ACCESSORY"
        ]
      },
      {
        "dx": 0,
        "dy": 1,
        "accepts": [
          "ARMOR",
          "ACCESSORY"
        ]
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "BATTLE_START"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 24
          },
          {
            "type": "GAIN_STATUS",
            "status": "THORNS",
            "stacks": 3
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HIT_TAKEN",
          "meleeOnly": true
        },
        "conditions": [
          {
            "type": "CHANCE",
            "permille": 300
          }
        ],
        "actions": [
          {
            "type": "REDUCE_INCOMING_DAMAGE",
            "amount": 6
          },
          {
            "type": "GAIN_STATUS",
            "status": "THORNS",
            "stacks": 1
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "STATUS_GAIN_AMPLIFY",
            "target": "STAR_TARGETS",
            "statuses": [
              "BLOCK"
            ],
            "permille": 250
          }
        ]
      }
    ]
  },
  {
    "code": "OVERCLOCK_CIRCUIT_Z",
    "name": {
      "vi": "Bo Mạch Câu Dây Đồng",
      "en": "Overclock Circuit Z"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "EPIC",
    "classPool": "TECH",
    "price": 8,
    "shopEligible": true,
    "cells": [
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 2,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": 0,
        "accepts": [
          "WEAPON",
          "CAT",
          "FOOD"
        ]
      },
      {
        "dx": 2,
        "dy": 1,
        "accepts": [
          "WEAPON",
          "CAT",
          "FOOD"
        ]
      },
      {
        "dx": 1,
        "dy": -1,
        "accepts": [
          "WEAPON",
          "CAT",
          "FOOD"
        ]
      },
      {
        "dx": 1,
        "dy": 2,
        "accepts": [
          "WEAPON",
          "CAT",
          "FOOD"
        ]
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "EVERY_MS",
          "intervalMs": 4000
        },
        "actions": [
          {
            "type": "STAMINA",
            "milliStamina": 700
          },
          {
            "type": "APPLY_STATUS",
            "status": "COLD",
            "stacks": 1
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "SPEED_MODIFIER",
            "target": "STAR_TARGETS",
            "permille": 150
          }
        ]
      }
    ]
  },
  {
    "code": "SCOOTER_EXHAUST_L",
    "name": {
      "vi": "Pô Độ Ống Khói Chữ L",
      "en": "Scooter Exhaust L"
    },
    "tags": [
      "WEAPON"
    ],
    "rarity": "LEGENDARY",
    "classPool": "CHAOS",
    "price": 11,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 0,
        "dy": 2
      },
      {
        "dx": 1,
        "dy": 2
      }
    ],
    "starSlots": [
      {
        "dx": 1,
        "dy": 0,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      },
      {
        "dx": 1,
        "dy": 1,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      }
    ],
    "cooldownMs": 2500,
    "staminaCostMilli": 1200,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 9,
            "max": 12,
            "delivery": "RANGED"
          },
          {
            "type": "GAIN_STATUS",
            "status": "HASTE",
            "stacks": 1
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HIT"
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "BURN",
            "stacks": 3
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "DAMAGE_BONUS",
            "target": "STAR_TARGETS",
            "amount": 2
          },
          {
            "type": "SPEED_MODIFIER",
            "target": "STAR_TARGETS",
            "permille": 100
          }
        ]
      }
    ]
  },
  {
    "code": "FORTUNE_CAT_SHRINE_U",
    "name": {
      "vi": "Khám Thờ Mèo Thần Tài",
      "en": "Fortune Cat Shrine U"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "EPIC",
    "classPool": "ALL",
    "price": 9,
    "shopEligible": true,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 2,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      },
      {
        "dx": 2,
        "dy": 1
      }
    ],
    "starSlots": [
      {
        "dx": 1,
        "dy": 0,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "ACCESSORY",
          "GEM"
        ]
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "BATTLE_START"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 12
          },
          {
            "type": "GAIN_STATUS",
            "status": "LUCK",
            "stacks": 2
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "EFFECT_AMPLIFY",
            "target": "STAR_TARGETS",
            "permille": 400
          },
          {
            "type": "SPEED_MODIFIER",
            "target": "STAR_TARGETS",
            "permille": 200
          }
        ]
      }
    ]
  },
  {
    "code": "HOTPOT_FIVE_TOPPING_PLUS",
    "name": {
      "vi": "Nồi Lẩu Thái Siêu To",
      "en": "Five-Topping Hotpot Plus"
    },
    "tags": [
      "FOOD"
    ],
    "rarity": "GODLY",
    "classPool": "ALL",
    "price": 14,
    "shopEligible": true,
    "cells": [
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      },
      {
        "dx": 2,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 2
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": 0,
        "accepts": [
          "FOOD",
          "CAT",
          "WEAPON"
        ]
      },
      {
        "dx": 2,
        "dy": 0,
        "accepts": [
          "FOOD",
          "CAT",
          "WEAPON"
        ]
      },
      {
        "dx": 0,
        "dy": 2,
        "accepts": [
          "FOOD",
          "CAT",
          "WEAPON"
        ]
      },
      {
        "dx": 2,
        "dy": 2,
        "accepts": [
          "FOOD",
          "CAT",
          "WEAPON"
        ]
      }
    ],
    "cooldownMs": 3600,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "HEAL",
            "amount": 10
          },
          {
            "type": "STAMINA",
            "milliStamina": 1200
          },
          {
            "type": "GAIN_STATUS",
            "status": "REGEN",
            "stacks": 2
          },
          {
            "type": "GAIN_STATUS",
            "status": "EMPOWER",
            "stacks": 2
          },
          {
            "type": "APPLY_STATUS",
            "status": "BURN",
            "stacks": 2
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "SPEED_MODIFIER",
            "target": "THIS_ITEM",
            "permille": 150,
            "perStarMatch": true
          },
          {
            "type": "SPEED_MODIFIER",
            "target": "STAR_TARGETS",
            "permille": 150
          }
        ]
      }
    ]
  },
  {
    "code": "DRAGON_BOOMERANG_SANDAL",
    "name": {
      "vi": "Dép Hồi Quy Thần Long",
      "en": "Dragon Boomerang Sandal"
    },
    "tags": [
      "WEAPON"
    ],
    "rarity": "EPIC",
    "classPool": "ALL",
    "price": 11,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      }
    ],
    "starSlots": [
      {
        "dx": 1,
        "dy": 1,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      }
    ],
    "cooldownMs": 2000,
    "staminaCostMilli": 1000,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 8,
            "max": 11,
            "delivery": "RANGED",
            "cannotMiss": true
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HIT"
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "BLIND",
            "stacks": 2
          },
          {
            "type": "APPLY_STATUS",
            "status": "COLD",
            "stacks": 1
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "CRIT_BONUS",
            "target": "STAR_TARGETS",
            "permille": 250
          },
          {
            "type": "SPEED_MODIFIER",
            "target": "STAR_TARGETS",
            "permille": 150
          }
        ]
      }
    ]
  },
  {
    "code": "TET_FEAST_PLATTER_T",
    "name": {
      "vi": "Mâm Cỗ Tết Đầy Đủ",
      "en": "Tet Feast Platter T"
    },
    "tags": [
      "FOOD"
    ],
    "rarity": "LEGENDARY",
    "classPool": "ALL",
    "price": 12,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 2,
        "dy": 0
      },
      {
        "dx": 1,
        "dy": 1
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": 1,
        "accepts": [
          "CAT",
          "WEAPON"
        ]
      },
      {
        "dx": 2,
        "dy": 1,
        "accepts": [
          "CAT",
          "WEAPON"
        ]
      }
    ],
    "cooldownMs": 3800,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "HEAL",
            "amount": 9
          },
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 10
          },
          {
            "type": "STAMINA",
            "milliStamina": 1200
          },
          {
            "type": "GAIN_STATUS",
            "status": "EMPOWER",
            "stacks": 2
          },
          {
            "type": "GAIN_STATUS",
            "status": "REGEN",
            "stacks": 1
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "STAMINA_COST_REDUCTION",
            "target": "STAR_TARGETS",
            "permille": 200
          },
          {
            "type": "SPEED_MODIFIER",
            "target": "STAR_TARGETS",
            "permille": 100
          }
        ]
      }
    ]
  },
  {
    "code": "NITRO_EXHAUST_BAZOOKA_L",
    "name": {
      "vi": "Đại Bác Pô Lửa Đua Đêm",
      "en": "Nitro Exhaust Bazooka L"
    },
    "tags": [
      "WEAPON"
    ],
    "rarity": "GODLY",
    "classPool": "CHAOS",
    "price": 16,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 0,
        "dy": 2
      },
      {
        "dx": 1,
        "dy": 2
      }
    ],
    "starSlots": [
      {
        "dx": 1,
        "dy": 0,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      },
      {
        "dx": 1,
        "dy": 1,
        "accepts": [
          "WEAPON",
          "CAT"
        ]
      }
    ],
    "cooldownMs": 2300,
    "staminaCostMilli": 1400,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 13,
            "max": 17,
            "delivery": "RANGED",
            "ignoreBlockPermille": 400
          },
          {
            "type": "GAIN_STATUS",
            "status": "HASTE",
            "stacks": 2
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_HIT"
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "BURN",
            "stacks": 5
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "DAMAGE_BONUS",
            "target": "STAR_TARGETS",
            "amount": 3
          },
          {
            "type": "SPEED_MODIFIER",
            "target": "STAR_TARGETS",
            "permille": 200
          }
        ]
      }
    ]
  },
  {
    "code": "ROYAL_GOLDEN_HOTPOT_PLUS",
    "name": {
      "vi": "Lẩu Cung Đình Thập Cẩm",
      "en": "Royal Golden Hotpot Plus"
    },
    "tags": [
      "FOOD"
    ],
    "rarity": "UNIQUE",
    "classPool": "ALL",
    "price": 23,
    "shopEligible": false,
    "cells": [
      {
        "dx": 1,
        "dy": 0
      },
      {
        "dx": 0,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 1
      },
      {
        "dx": 2,
        "dy": 1
      },
      {
        "dx": 1,
        "dy": 2
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": 0,
        "accepts": [
          "FOOD",
          "CAT",
          "WEAPON",
          "ARMOR"
        ]
      },
      {
        "dx": 2,
        "dy": 0,
        "accepts": [
          "FOOD",
          "CAT",
          "WEAPON",
          "ARMOR"
        ]
      },
      {
        "dx": 0,
        "dy": 2,
        "accepts": [
          "FOOD",
          "CAT",
          "WEAPON",
          "ARMOR"
        ]
      },
      {
        "dx": 2,
        "dy": 2,
        "accepts": [
          "FOOD",
          "CAT",
          "WEAPON",
          "ARMOR"
        ]
      }
    ],
    "cooldownMs": 3200,
    "effects": [
      {
        "trigger": {
          "type": "ON_COOLDOWN"
        },
        "actions": [
          {
            "type": "HEAL",
            "amount": 16
          },
          {
            "type": "STAMINA",
            "milliStamina": 1800
          },
          {
            "type": "GAIN_STATUS",
            "status": "REGEN",
            "stacks": 3
          },
          {
            "type": "GAIN_STATUS",
            "status": "EMPOWER",
            "stacks": 3
          },
          {
            "type": "GAIN_STATUS",
            "status": "LUCK",
            "stacks": 2
          },
          {
            "type": "CLEANSE",
            "from": "SELF",
            "kind": "DEBUFF",
            "count": 1
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "SPEED_MODIFIER",
            "target": "THIS_ITEM",
            "permille": 200,
            "perStarMatch": true
          },
          {
            "type": "SPEED_MODIFIER",
            "target": "STAR_TARGETS",
            "permille": 200
          },
          {
            "type": "DAMAGE_BONUS",
            "target": "STAR_TARGETS",
            "targetTags": [
              "WEAPON",
              "CAT"
            ],
            "amount": 2
          }
        ]
      }
    ]
  }
]
```

```json
[
  {
    "code": "DRIFT_KING",
    "name": {
      "vi": "Vua Bão Đêm",
      "en": "Drift King"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "UNIQUE",
    "classPool": "CHAOS",
    "price": 0,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": -1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 1,
        "dy": 0,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 0,
        "dy": 1,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": -1,
        "dy": 0,
        "accepts": [
          "CAT",
          "WEAPON",
          "FOOD",
          "ARMOR",
          "GEM",
          "ACCESSORY"
        ]
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "EVERY_MS",
          "intervalMs": 3500
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "HASTE",
            "stacks": 2
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "SPEED_MODIFIER",
            "target": "STAR_TARGETS",
            "permille": 150
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_OWN_ITEM_TRIGGERED",
          "scope": "STAR_TARGETS"
        },
        "actions": [
          {
            "type": "DAMAGE",
            "min": 2,
            "max": 2,
            "delivery": "RANGED"
          }
        ]
      }
    ]
  },
  {
    "code": "PYRO_CAT",
    "name": {
      "vi": "Pháo Thủ Đường Phố",
      "en": "Pyro Cat"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "UNIQUE",
    "classPool": "CHAOS",
    "price": 0,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "ON_CRIT"
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "BURN",
            "stacks": 2
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "DAMAGE_AMPLIFY",
            "target": "OWN_ITEMS",
            "targetTags": [
              "WEAPON",
              "CAT"
            ],
            "permille": 180,
            "perStatusStacks": {
              "hero": "ENEMY",
              "status": "BURN",
              "stacks": 5
            }
          }
        ]
      }
    ]
  },
  {
    "code": "NITRO_CHAOS",
    "name": {
      "vi": "Xăng Pha Nhớt",
      "en": "Nitro Chaos"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "UNIQUE",
    "classPool": "CHAOS",
    "price": 0,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": -1,
        "accepts": [
          "WEAPON"
        ]
      },
      {
        "dx": 1,
        "dy": 0,
        "accepts": [
          "WEAPON"
        ]
      },
      {
        "dx": 0,
        "dy": 1,
        "accepts": [
          "WEAPON"
        ]
      },
      {
        "dx": -1,
        "dy": 0,
        "accepts": [
          "WEAPON"
        ]
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "STAMINA_COST_REDUCTION",
            "target": "STAR_TARGETS",
            "permille": 250
          }
        ]
      },
      {
        "trigger": {
          "type": "EVERY_MS",
          "intervalMs": 4000
        },
        "actions": [
          {
            "type": "SPEED_MODIFIER",
            "target": "RANDOM_OWN_ITEM",
            "permille": 400,
            "durationMs": 3000
          }
        ]
      }
    ]
  },
  {
    "code": "SHARK_TYCOON",
    "name": {
      "vi": "Cá Mập Phố Wall",
      "en": "Shark Tycoon"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "UNIQUE",
    "classPool": "RICH",
    "price": 0,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "BATTLE_START"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 3,
            "perGoldHeld": 2,
            "maxStacks": 45
          }
        ]
      },
      {
        "trigger": {
          "type": "EVERY_MS",
          "intervalMs": 4000
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "LUCK",
            "stacks": 2
          }
        ]
      }
    ]
  },
  {
    "code": "GODFATHER",
    "name": {
      "vi": "Ông Trùm Bảo Kê",
      "en": "Godfather"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "UNIQUE",
    "classPool": "RICH",
    "price": 0,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "ON_BLOCK_GAINED",
          "per": 10
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "THORNS",
            "stacks": 1
          },
          {
            "type": "DAMAGE",
            "min": 3,
            "max": 3,
            "delivery": "RANGED"
          }
        ]
      }
    ]
  },
  {
    "code": "GEM_MOGUL",
    "name": {
      "vi": "Tỉ Phú Kim Cương",
      "en": "Gem Mogul"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "UNIQUE",
    "classPool": "RICH",
    "price": 0,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "starSlots": [
      {
        "dx": 0,
        "dy": -1,
        "accepts": [
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 1,
        "dy": 0,
        "accepts": [
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": 0,
        "dy": 1,
        "accepts": [
          "GEM",
          "ACCESSORY"
        ]
      },
      {
        "dx": -1,
        "dy": 0,
        "accepts": [
          "GEM",
          "ACCESSORY"
        ]
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "EFFECT_AMPLIFY",
            "target": "STAR_TARGETS",
            "permille": 1000
          }
        ]
      },
      {
        "trigger": {
          "type": "AFTER_BATTLE_START"
        },
        "actions": [
          {
            "type": "STEAL_BLOCK",
            "permille": 300
          }
        ]
      }
    ]
  },
  {
    "code": "ABYSSAL_CRY",
    "name": {
      "vi": "Chúa Tể Ưu Tư",
      "en": "Abyssal Cry"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "UNIQUE",
    "classPool": "EMO",
    "price": 0,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "ENEMY_STATUS_TICK_INTERVAL",
            "status": "POISON",
            "intervalMs": 1700
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_ENEMY_STATUS_AT_LEAST",
          "status": "POISON",
          "atLeast": 15
        },
        "actions": [
          {
            "type": "APPLY_STATUS",
            "status": "BLIND",
            "stacks": 3
          }
        ]
      }
    ]
  },
  {
    "code": "NIGHT_OWL",
    "name": {
      "vi": "Ma Cà Rồng Khuya",
      "en": "Night Owl"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "UNIQUE",
    "classPool": "EMO",
    "price": 0,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "BATTLE_START"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "VAMPIRISM",
            "stacks": 4
          }
        ]
      },
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "DAMAGE_BONUS",
            "target": "OWN_ITEMS",
            "targetTags": [
              "WEAPON",
              "CAT"
            ],
            "amount": 1,
            "perStatusStacks": {
              "hero": "SELF",
              "status": "VAMPIRISM",
              "stacks": 3
            }
          }
        ]
      }
    ]
  },
  {
    "code": "FATIGUE_MONARCH",
    "name": {
      "vi": "Bất Tử Trầm Luân",
      "en": "Fatigue Monarch"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "UNIQUE",
    "classPool": "EMO",
    "price": 0,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "FATIGUE_DAMAGE_REDUCTION",
            "permille": 500
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_FATIGUE_START"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "REGEN",
            "stacks": 6
          },
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 18
          }
        ]
      }
    ]
  },
  {
    "code": "OVERCLOCKER",
    "name": {
      "vi": "Kiến Trúc Sư Quá Xung",
      "en": "Overclocker"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "UNIQUE",
    "classPool": "TECH",
    "price": 0,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "SPEED_MODIFIER",
            "target": "OWN_ITEMS",
            "targetTags": [
              "FOOD",
              "CAT"
            ],
            "permille": 150
          }
        ]
      },
      {
        "trigger": {
          "type": "ON_OWN_ITEM_TRIGGERED",
          "scope": "OWN_ITEMS"
        },
        "conditions": [
          {
            "type": "EVERY_NTH_TRIGGER",
            "n": 10
          }
        ],
        "actions": [
          {
            "type": "DAMAGE",
            "min": 10,
            "max": 10,
            "delivery": "RANGED"
          }
        ]
      }
    ]
  },
  {
    "code": "ZERO_DAY_CAT",
    "name": {
      "vi": "Hacker Mũ Mèo",
      "en": "Zero-Day Cat"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "UNIQUE",
    "classPool": "TECH",
    "price": 0,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "BATTLE_START"
        },
        "actions": [
          {
            "type": "FREEZE_ITEM",
            "selector": "MOST_EXPENSIVE_ENEMY_ITEM",
            "durationMs": 2000
          }
        ]
      },
      {
        "trigger": {
          "type": "EVERY_MS",
          "intervalMs": 4500
        },
        "actions": [
          {
            "type": "STEAL_STATUS",
            "kind": "BUFF",
            "stacks": 1
          }
        ]
      }
    ]
  },
  {
    "code": "MECHA_FORGER",
    "name": {
      "vi": "Kỹ Sư Cơ Khí",
      "en": "Mecha Forger"
    },
    "tags": [
      "ACCESSORY"
    ],
    "rarity": "UNIQUE",
    "classPool": "TECH",
    "price": 0,
    "shopEligible": false,
    "cells": [
      {
        "dx": 0,
        "dy": 0
      }
    ],
    "effects": [
      {
        "trigger": {
          "type": "PASSIVE"
        },
        "actions": [
          {
            "type": "DAMAGE_AMPLIFY",
            "target": "OWN_CRAFTED_ITEMS",
            "permille": 250
          },
          {
            "type": "STATUS_GAIN_AMPLIFY",
            "target": "OWN_CRAFTED_ITEMS",
            "statuses": [
              "BLOCK"
            ],
            "permille": 250
          }
        ]
      },
      {
        "trigger": {
          "type": "BATTLE_START"
        },
        "actions": [
          {
            "type": "GAIN_STATUS",
            "status": "BLOCK",
            "stacks": 16
          }
        ]
      }
    ]
  }
]
```

```json
[
  {
    "code": "FROST_POP_CAT",
    "primary": "POP_CAT",
    "secondary": "BANANA_ICE_CREAM",
    "result": "FROST_POP_CAT"
  },
  {
    "code": "LEGENDARY_SANDAL",
    "primary": "HONEYCOMB_SANDAL",
    "secondary": "TOPAZ_GEM",
    "result": "LEGENDARY_SANDAL"
  },
  {
    "code": "KEYBOARD_WARRIOR",
    "primary": "CRYING_CAT",
    "secondary": "MECHANICAL_KEYBOARD",
    "result": "KEYBOARD_WARRIOR"
  },
  {
    "code": "FULLSTACK_DEV_CAT",
    "primary": "DEV_CAT",
    "secondary": "ICED_MILK_COFFEE",
    "result": "FULLSTACK_DEV_CAT"
  },
  {
    "code": "INVINCIBLE_THUMBS_UP_CAT",
    "primary": "THUMBS_UP_CAT",
    "secondary": "PEARL_YOGURT",
    "result": "INVINCIBLE_THUMBS_UP_CAT"
  },
  {
    "code": "DJ_BONGO_CAT",
    "primary": "BONGO_CAT",
    "secondary": "KARAOKE_SPEAKER",
    "result": "DJ_BONGO_CAT"
  },
  {
    "code": "GODFATHER_MAFIA_CAT",
    "primary": "MAFIA_CAT",
    "secondary": "COOL_SUNGLASSES",
    "result": "GODFATHER_MAFIA_CAT"
  },
  {
    "code": "COSMIC_MAXWELL_CAT",
    "primary": "MAXWELL_CAT",
    "secondary": "ENERGY_DRINK",
    "result": "COSMIC_MAXWELL_CAT"
  },
  {
    "code": "VAMPIRE_EL_GATO",
    "primary": "EL_GATO",
    "secondary": "RUBY_GEM",
    "result": "VAMPIRE_EL_GATO"
  },
  {
    "code": "VENOM_PIG_SPEAR",
    "primary": "PIXEL_PIG_SPEAR",
    "secondary": "EMERALD_GEM",
    "result": "VENOM_PIG_SPEAR"
  },
  {
    "code": "ROYAL_PEARL_COFFEE",
    "primary": "ICED_MILK_COFFEE",
    "secondary": "BUBBLE_MILK_TEA",
    "result": "ROYAL_PEARL_COFFEE"
  },
  {
    "code": "SPICY_BANH_MI",
    "primary": "SIZZLING_BANH_MI",
    "secondary": "BIRD_EYE_CHILI",
    "result": "SPICY_BANH_MI"
  },
  {
    "code": "SPECIAL_NOODLE_PHO",
    "primary": "INSTANT_NOODLES",
    "secondary": "BEEF_PHO",
    "result": "SPECIAL_NOODLE_PHO"
  },
  {
    "code": "FROST_POT_LID_SHIELD",
    "primary": "POT_LID_SHIELD",
    "secondary": "SAPPHIRE_GEM",
    "result": "FROST_POT_LID_SHIELD"
  },
  {
    "code": "TURBO_GRAB_JACKET",
    "primary": "GRAB_JACKET",
    "secondary": "TOPAZ_GEM",
    "result": "TURBO_GRAB_JACKET"
  },
  {
    "code": "IMMORTAL_CONICAL_HAT",
    "primary": "HOLY_CONICAL_HAT",
    "secondary": "FOUR_LEAF_CLOVER",
    "result": "IMMORTAL_CONICAL_HAT"
  },
  {
    "code": "GODLY_GAMING_GEAR",
    "primary": "MECHANICAL_KEYBOARD",
    "secondary": "RGB_GAMING_MOUSE",
    "result": "GODLY_GAMING_GEAR"
  },
  {
    "code": "MIND_HACK_HUH_CAT",
    "primary": "HUH_CAT",
    "secondary": "MEDICAL_MASK",
    "result": "MIND_HACK_HUH_CAT"
  },
  {
    "code": "GALAXY_NYAN_CAT",
    "primary": "NYAN_CAT",
    "secondary": "BEEF_PHO",
    "result": "GALAXY_NYAN_CAT"
  },
  {
    "code": "SUPREME_GIGACHAD_CAT",
    "primary": "GIGACHAD_CAT",
    "secondary": "KEYBOARD_CAT",
    "result": "SUPREME_GIGACHAD_CAT"
  },
  {
    "code": "DRAGON_BOOMERANG_SANDAL",
    "primary": "BOOMERANG_SANDAL",
    "secondary": "TOPAZ_GEM",
    "result": "DRAGON_BOOMERANG_SANDAL"
  },
  {
    "code": "TET_FEAST_PLATTER_T",
    "primary": "BANH_CHUNG_TRIO",
    "secondary": "SIZZLING_BANH_MI",
    "result": "TET_FEAST_PLATTER_T"
  },
  {
    "code": "NITRO_EXHAUST_BAZOOKA_L",
    "primary": "SCOOTER_EXHAUST_L",
    "secondary": "ENERGY_DRINK",
    "result": "NITRO_EXHAUST_BAZOOKA_L"
  },
  {
    "code": "ROYAL_GOLDEN_HOTPOT_PLUS",
    "primary": "HOTPOT_FIVE_TOPPING_PLUS",
    "secondary": "BEEF_PHO",
    "result": "ROYAL_GOLDEN_HOTPOT_PLUS"
  }
]
```

---

## Phụ lục D: `fx` và `material` của 96 món, `material` của 9 Túi (Phase 5 T6b, QU6; V3, QV6, QV7)

`engine-dev` thêm `fx` dưới đây vào đúng món trong `catalog/items.json` (`catalog/schema/item.schema.json` `Fx`, luật chạy ở mục 7.1 "fx theo từng món"), và `visual` vào action `DAMAGE` của 7 món ở mục 7.1 "Canvas VFX theo hệ". Khối JSON của Phụ lục B và C giữ nguyên, không có `fx` và `visual`; test so khớp nguyên văn của 2 phụ lục so sánh sau khi bỏ 2 trường này khỏi catalog. `tools/validate_catalog.py` kiểm: đủ 96 món có `fx`; không 2 món nào trùng cả 4 phần; 2 món cùng `style` khác nhau ở ít nhất 2 trong 3 phần `color`, `size`, `voice`. Bảng dưới thỏa luật vì mỗi món có `pitchHz` riêng và trong cùng `style` mỗi món có `color` riêng.

| # | Món | `style` | `color` | `size` | `voice.wave` | `voice.pitchHz` | `voice.durationMs` | `material` |
| :-: | :-- | :-- | :-- | :-- | :-- | --: | --: | :-- |
| 1 | `POP_CAT` | `BUBBLE` | `#ead4aa` | `SMALL` | `SINE` | 880 | 60 | `CAT` |
| 2 | `BIRD_EYE_CHILI` | `BURST` | `#e43b44` | `SMALL` | `NOISE` | 1400 | 90 | `FOOD` |
| 3 | `HONEYCOMB_SANDAL` | `SLAM` | `#0099db` | `MEDIUM` | `NOISE` | 220 | 90 | `LEATHER` |
| 4 | `RUBY_GEM` | `BURST` | `#a22633` | `SMALL` | `TRIANGLE` | 1245 | 120 | `GLASS` |
| 5 | `BELUGA` | `SLAM` | `#ffffff` | `MEDIUM` | `SINE` | 110 | 180 | `CAT` |
| 6 | `PIGGY_BANK` | `RAIN` | `#e8b796` | `SMALL` | `SINE` | 1568 | 80 | `CERAMIC` |
| 7 | `FOUR_LEAF_CLOVER` | `SPARKLE` | `#63c74d` | `SMALL` | `SINE` | 1319 | 100 | `PAPER` |
| 8 | `MOTORBIKE_HELMET` | `SHIELD` | `#be4a2f` | `SMALL` | `SQUARE` | 262 | 80 | `WOOD` |
| 9 | `CARDBOARD_ARMOR` | `SHIELD` | `#c28569` | `MEDIUM` | `NOISE` | 180 | 110 | `PAPER` |
| 10 | `BANANA_CAT` | `RAIN` | `#fee761` | `SMALL` | `TRIANGLE` | 494 | 160 | `CAT` |
| 11 | `EMERALD_GEM` | `RAIN` | `#3e8948` | `SMALL` | `TRIANGLE` | 1109 | 120 | `GLASS` |
| 12 | `FEATHER_DUSTER` | `SWING` | `#f6757a` | `SMALL` | `TRIANGLE` | 523 | 70 | `WOOD` |
| 13 | `POWER_BANK` | `SPARKLE` | `#2ce8f5` | `SMALL` | `SQUARE` | 1047 | 90 | `METAL` |
| 14 | `MEDICAL_MASK` | `SHIELD` | `#0099db` | `SMALL` | `SINE` | 698 | 90 | `CLOTH` |
| 15 | `HUH_CAT` | `WAVE` | `#f6757a` | `SMALL` | `SINE` | 622 | 110 | `CAT` |
| 16 | `DRIED_FISH` | `SPARKLE` | `#c28569` | `SMALL` | `TRIANGLE` | 587 | 80 | `FOOD` |
| 17 | `EL_GATO` | `SWING` | `#c0cbdc` | `MEDIUM` | `SAWTOOTH` | 440 | 100 | `CAT` |
| 18 | `BUBBLE_MILK_TEA` | `BUBBLE` | `#b86f50` | `SMALL` | `SINE` | 392 | 120 | `FOOD` |
| 19 | `POT_LID_SHIELD` | `SHIELD` | `#c0cbdc` | `MEDIUM` | `SQUARE` | 784 | 70 | `METAL` |
| 20 | `BONGO_CAT` | `SPARKLE` | `#e8b796` | `SMALL` | `TRIANGLE` | 330 | 60 | `CAT` |
| 21 | `PIXEL_PIG_SPEAR` | `STAB` | `#c0cbdc` | `MEDIUM` | `SQUARE` | 349 | 110 | `METAL` |
| 22 | `POP_CAT_FLAMETHROWER` | `BEAM` | `#f77622` | `MEDIUM` | `NOISE` | 700 | 220 | `CAT` |
| 23 | `SACRED_FLAME_SANDAL` | `SLAM` | `#f77622` | `LARGE` | `NOISE` | 196 | 120 | `LEATHER` |
| 24 | `TYCOON_BELUGA` | `RAIN` | `#feae34` | `LARGE` | `SINE` | 1661 | 140 | `CAT` |
| 25 | `SPIKED_HELMET` | `SHIELD` | `#8b9bb4` | `LARGE` | `SAWTOOTH` | 277 | 120 | `METAL` |
| 26 | `VENOM_KING_BANANA_CAT` | `RAIN` | `#63c74d` | `MEDIUM` | `TRIANGLE` | 466 | 170 | `CAT` |
| 27 | `ELECTRIC_FEATHER_DUSTER` | `SWING` | `#2ce8f5` | `MEDIUM` | `SAWTOOTH` | 659 | 90 | `WOOD` |
| 28 | `THUMBS_UP_CAT` | `SHIELD` | `#e4a672` | `MEDIUM` | `TRIANGLE` | 415 | 140 | `CAT` |
| 29 | `DEV_CAT` | `SPARKLE` | `#0099db` | `SMALL` | `SQUARE` | 932 | 60 | `CAT` |
| 30 | `CRYING_CAT` | `THROW` | `#0099db` | `SMALL` | `TRIANGLE` | 554 | 120 | `CAT` |
| 31 | `SMUDGE_CAT` | `WAVE` | `#c0cbdc` | `MEDIUM` | `SAWTOOTH` | 370 | 150 | `CAT` |
| 32 | `MAFIA_CAT` | `SHOT` | `#5a6988` | `MEDIUM` | `SQUARE` | 233 | 70 | `CAT` |
| 33 | `MAXWELL_CAT` | `BURST` | `#d77643` | `MEDIUM` | `NOISE` | 300 | 130 | `CAT` |
| 34 | `NYAN_CAT` | `BEAM` | `#b55088` | `MEDIUM` | `SQUARE` | 1175 | 160 | `CAT` |
| 35 | `KEYBOARD_CAT` | `SPARKLE` | `#fee761` | `MEDIUM` | `SQUARE` | 740 | 120 | `CAT` |
| 36 | `GIGACHAD_CAT` | `SLAM` | `#e8b796` | `LARGE` | `SQUARE` | 98 | 180 | `CAT` |
| 37 | `INSTANT_NOODLES` | `BUBBLE` | `#f77622` | `SMALL` | `TRIANGLE` | 311 | 120 | `FOOD` |
| 38 | `ICED_MILK_COFFEE` | `BUBBLE` | `#c28569` | `SMALL` | `SINE` | 294 | 100 | `FOOD` |
| 39 | `SIZZLING_BANH_MI` | `BURST` | `#feae34` | `MEDIUM` | `NOISE` | 1600 | 140 | `FOOD` |
| 40 | `BANANA_ICE_CREAM` | `RAIN` | `#ffffff` | `SMALL` | `SINE` | 1480 | 110 | `FOOD` |
| 41 | `ENERGY_DRINK` | `BUBBLE` | `#e43b44` | `MEDIUM` | `SAWTOOTH` | 831 | 100 | `FOOD` |
| 42 | `PEARL_YOGURT` | `BUBBLE` | `#c0cbdc` | `MEDIUM` | `TRIANGLE` | 988 | 100 | `FOOD` |
| 43 | `BEEF_PHO` | `SPARKLE` | `#be4a2f` | `MEDIUM` | `SINE` | 247 | 160 | `FOOD` |
| 44 | `COOL_SUNGLASSES` | `SPARKLE` | `#ffffff` | `SMALL` | `TRIANGLE` | 1760 | 60 | `GLASS` |
| 45 | `BODY_PILLOW` | `SHIELD` | `#f6757a` | `MEDIUM` | `SINE` | 165 | 150 | `CLOTH` |
| 46 | `GRAB_JACKET` | `SHIELD` | `#63c74d` | `MEDIUM` | `TRIANGLE` | 600 | 100 | `CLOTH` |
| 47 | `HOLY_CONICAL_HAT` | `SHIELD` | `#fee761` | `LARGE` | `TRIANGLE` | 1397 | 200 | `PAPER` |
| 48 | `MECHANICAL_KEYBOARD` | `SHOT` | `#2ce8f5` | `SMALL` | `SQUARE` | 1200 | 40 | `WOOD` |
| 49 | `RGB_GAMING_MOUSE` | `SPARKLE` | `#ff0044` | `SMALL` | `SQUARE` | 1500 | 50 | `WOOD` |
| 50 | `KARAOKE_SPEAKER` | `WAVE` | `#fee761` | `MEDIUM` | `SAWTOOTH` | 147 | 160 | `WOOD` |
| 51 | `SAPPHIRE_GEM` | `SPARKLE` | `#124e89` | `SMALL` | `SINE` | 1300 | 120 | `GLASS` |
| 52 | `TOPAZ_GEM` | `SPARKLE` | `#feae34` | `SMALL` | `TRIANGLE` | 1700 | 70 | `GLASS` |
| 53 | `FROST_POP_CAT` | `BUBBLE` | `#2ce8f5` | `MEDIUM` | `SINE` | 1000 | 80 | `CAT` |
| 54 | `LEGENDARY_SANDAL` | `SLAM` | `#fee761` | `LARGE` | `SQUARE` | 250 | 80 | `LEATHER` |
| 55 | `KEYBOARD_WARRIOR` | `THROW` | `#8b9bb4` | `MEDIUM` | `SQUARE` | 1100 | 60 | `CAT` |
| 56 | `FULLSTACK_DEV_CAT` | `SPARKLE` | `#3e8948` | `MEDIUM` | `SQUARE` | 860 | 80 | `CAT` |
| 57 | `INVINCIBLE_THUMBS_UP_CAT` | `SHIELD` | `#feae34` | `LARGE` | `TRIANGLE` | 208 | 180 | `CAT` |
| 58 | `DJ_BONGO_CAT` | `WAVE` | `#ff0044` | `LARGE` | `SQUARE` | 131 | 180 | `CAT` |
| 59 | `GODFATHER_MAFIA_CAT` | `SHOT` | `#c0cbdc` | `LARGE` | `SQUARE` | 185 | 90 | `CAT` |
| 60 | `COSMIC_MAXWELL_CAT` | `BURST` | `#b55088` | `LARGE` | `NOISE` | 65 | 400 | `CAT` |
| 61 | `VAMPIRE_EL_GATO` | `SWING` | `#a22633` | `LARGE` | `SAWTOOTH` | 400 | 130 | `CAT` |
| 62 | `VENOM_PIG_SPEAR` | `STAB` | `#63c74d` | `LARGE` | `SAWTOOTH` | 320 | 140 | `METAL` |
| 63 | `ROYAL_PEARL_COFFEE` | `BUBBLE` | `#feae34` | `LARGE` | `SINE` | 450 | 140 | `FOOD` |
| 64 | `SPICY_BANH_MI` | `BURST` | `#ff0044` | `MEDIUM` | `NOISE` | 1800 | 120 | `FOOD` |
| 65 | `SPECIAL_NOODLE_PHO` | `SPARKLE` | `#f77622` | `LARGE` | `SINE` | 230 | 200 | `FOOD` |
| 66 | `FROST_POT_LID_SHIELD` | `SHIELD` | `#2ce8f5` | `LARGE` | `SQUARE` | 1150 | 90 | `METAL` |
| 67 | `TURBO_GRAB_JACKET` | `SHIELD` | `#3e8948` | `LARGE` | `SAWTOOTH` | 500 | 120 | `CLOTH` |
| 68 | `IMMORTAL_CONICAL_HAT` | `SHIELD` | `#ffffff` | `LARGE` | `SINE` | 1900 | 240 | `PAPER` |
| 69 | `GODLY_GAMING_GEAR` | `SHOT` | `#ff0044` | `MEDIUM` | `SQUARE` | 1350 | 50 | `WOOD` |
| 70 | `MIND_HACK_HUH_CAT` | `WAVE` | `#2ce8f5` | `MEDIUM` | `SINE` | 900 | 130 | `CAT` |
| 71 | `GALAXY_NYAN_CAT` | `BEAM` | `#68386c` | `LARGE` | `SQUARE` | 1260 | 200 | `CAT` |
| 72 | `SUPREME_GIGACHAD_CAT` | `SLAM` | `#feae34` | `LARGE` | `SQUARE` | 82 | 220 | `CAT` |
| 73 | `BOOMERANG_SANDAL` | `THROW` | `#f77622` | `MEDIUM` | `TRIANGLE` | 520 | 140 | `LEATHER` |
| 74 | `BANH_CHUNG_TRIO` | `SPARKLE` | `#3e8948` | `LARGE` | `SINE` | 460 | 160 | `FOOD` |
| 75 | `CAT_TREE_TOWER` | `SHIELD` | `#b86f50` | `LARGE` | `TRIANGLE` | 210 | 220 | `WOOD` |
| 76 | `STREET_BARRICADE_Z` | `SHIELD` | `#e4a672` | `LARGE` | `SQUARE` | 170 | 200 | `METAL` |
| 77 | `OVERCLOCK_CIRCUIT_Z` | `WAVE` | `#2ce8f5` | `LARGE` | `SAWTOOTH` | 740 | 150 | `METAL` |
| 78 | `SCOOTER_EXHAUST_L` | `SHOT` | `#f77622` | `LARGE` | `NOISE` | 260 | 210 | `METAL` |
| 79 | `FORTUNE_CAT_SHRINE_U` | `SPARKLE` | `#fee761` | `LARGE` | `TRIANGLE` | 960 | 190 | `CERAMIC` |
| 80 | `HOTPOT_FIVE_TOPPING_PLUS` | `BUBBLE` | `#e43b44` | `LARGE` | `NOISE` | 420 | 240 | `FOOD` |
| 81 | `DRAGON_BOOMERANG_SANDAL` | `THROW` | `#fee761` | `LARGE` | `SAWTOOTH` | 680 | 170 | `LEATHER` |
| 82 | `TET_FEAST_PLATTER_T` | `BURST` | `#63c74d` | `LARGE` | `TRIANGLE` | 580 | 230 | `FOOD` |
| 83 | `NITRO_EXHAUST_BAZOOKA_L` | `BEAM` | `#ff0044` | `LARGE` | `NOISE` | 190 | 280 | `METAL` |
| 84 | `ROYAL_GOLDEN_HOTPOT_PLUS` | `BUBBLE` | `#fee761` | `LARGE` | `SINE` | 820 | 260 | `FOOD` |
| 85 | `DRIFT_KING` | `BEAM` | `#2ce8f5` | `LARGE` | `SAWTOOTH` | 560 | 180 | `METAL` |
| 86 | `PYRO_CAT` | `BURST` | `#f77622` | `LARGE` | `SAWTOOTH` | 175 | 160 | `PAPER` |
| 87 | `NITRO_CHAOS` | `BURST` | `#be4a2f` | `MEDIUM` | `NOISE` | 140 | 200 | `GLASS` |
| 88 | `SHARK_TYCOON` | `WAVE` | `#124e89` | `LARGE` | `SINE` | 73 | 300 | `LEATHER` |
| 89 | `GODFATHER` | `SHOT` | `#feae34` | `MEDIUM` | `SQUARE` | 155 | 90 | `METAL` |
| 90 | `GEM_MOGUL` | `SPARKLE` | `#b55088` | `LARGE` | `TRIANGLE` | 1950 | 140 | `GLASS` |
| 91 | `ABYSSAL_CRY` | `RAIN` | `#68386c` | `LARGE` | `SAWTOOTH` | 120 | 300 | `GLASS` |
| 92 | `NIGHT_OWL` | `SPARKLE` | `#a22633` | `MEDIUM` | `SAWTOOTH` | 210 | 160 | `CLOTH` |
| 93 | `FATIGUE_MONARCH` | `SHIELD` | `#5a6988` | `LARGE` | `NOISE` | 90 | 260 | `METAL` |
| 94 | `OVERCLOCKER` | `BEAM` | `#ff0044` | `MEDIUM` | `SQUARE` | 1450 | 120 | `METAL` |
| 95 | `ZERO_DAY_CAT` | `WAVE` | `#63c74d` | `MEDIUM` | `SQUARE` | 960 | 80 | `CLOTH` |
| 96 | `MECHA_FORGER` | `SLAM` | `#8b9bb4` | `MEDIUM` | `SQUARE` | 125 | 120 | `METAL` |

**`material` (Phase 5 V3, QV6, QV7):** `engine-dev` thêm `material` của cột cuối vào đúng món trong `catalog/items.json`, và `material` của bảng dưới vào đúng Túi trong `catalog/bags.json` (`catalog/schema/common.schema.json` `Material`, luật chạy ở mục 7.1.1 "Âm thanh"). Như `fx`, khối JSON của Phụ lục B và C không có `material`; test so khớp nguyên văn so sánh sau khi bỏ cả `material`.
- Cột `material` thỏa 2 luật của `tools/validate_catalog.py` theo `tags` của `items.json` lúc viết: món có tag `CAT` mang `CAT`, món có tag `FOOD` mang `FOOD`. 12 Relic (dòng 73–84) có tag `ACCESSORY`, nên mang chất liệu của vật trong hình, không mang `CAT`.
- Enum không có nhựa và cao su. Món nhựa cứng (mũ bảo hiểm, bàn phím, chuột, loa) và cán tre mang `WOOD` (tiếng "cộp"); dép cao su mang `LEATHER`; lá (Cỏ 4 Lá, nón lá), bìa carton và pháo giấy mang `PAPER`.

| # | Túi | `material` |
| :-: | :-- | :-- |
| 1 | `STARTER_BACKPACK` | `CLOTH` |
| 2 | `CHAOS_POTTY_BAG` | `LEATHER` |
| 3 | `RICH_CASH_SUITCASE` | `LEATHER` |
| 4 | `EMO_TEAR_POUCH` | `CLOTH` |
| 5 | `TECH_CHARGER_BACKPACK` | `CLOTH` |
| 6 | `LEATHER_POUCH` | `LEATHER` |
| 7 | `BELT_POUCH` | `LEATHER` |
| 8 | `LONG_BACKPACK` | `CLOTH` |
| 9 | `HASTE_POUCH` | `CLOTH` |

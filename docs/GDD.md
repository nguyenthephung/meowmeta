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
  - Đạt **10 Cúp** → **Victory** (lưu Balo vào **Hall of Fame**).
  - Sau khi đạt 10 Cúp, người chơi được chọn **Dừng ăn mừng** hoặc tiếp tục **Survival Mode (Round 11 → 18)** để săn điểm Rank cao và hoàn thiện các công thức Thần Thoại.
  - Mất hết **5 Tim** → **Game Over**.
  - **Hết Round 18 mà chưa đủ 10 Cúp:** Lượt chơi chuẩn (`status IN_PROGRESS`) xong Round 18 mà còn Tim và dưới 10 Cúp (chỉ xảy ra khi có trận Hòa) → **Game Over** (`status GAME_OVER`, `phase ENDED`), không có Round 19. Đạt 10 Cúp ngay ở Round 18 vẫn là **Victory**.
  - **Kết thúc Survival (N2):** Survival kết thúc khi xong Round 18 hoặc khi mất hết Tim. Cả hai trường hợp giữ nguyên trạng thái **Victory** đã đạt ở 10 Cúp (không chuyển thành Game Over).
- **Chỉ số Hero theo Round:**
  - **Max HP Hero:** `heroHp.base + (Round - 1) × heroHp.perRound`, hai số lấy từ `catalog/rules.json` (`catalog/schema/rules.schema.json`). Áp cho mọi Hero: người chơi, ghost và BOT. Số khởi điểm theo `docs/BALANCE_NOTES.md` 2.1 là `base = 35`, `perRound = 12` (Round 1 = `35 HP`, Round 10 = `143 HP`, Round 18 = `239 HP`); số chốt sau Balance Simulator ghi ở `docs/BALANCE_NOTES.md` mục "Kết quả T0a".
  - **Thể lực (Stamina):** Tối đa `5.0`, đầu trận luôn đầy `5.0` (`5000` milli-stamina), tốc độ hồi cơ bản `1.0 / giây` (tăng thêm bởi `HASTE`, Nước uống và Phụ kiện). Nếu Vũ khí/Mèo hết Stamina khi hồi chiêu xong → đòn đánh bị **Hụt Stamina (Out of Stamina)** và mất `0.5s` hồi lại trước khi thử lại.

### 1.2. Cấu trúc 1 Round (2 Pha)
1. **Shop Phase (Mua sắm, Xếp Balo 2D & Ghép Công Thức):**
   - **Thu nhập Round:** `base + interest + streak` Vàng, số lấy từ `economy` trong `catalog/rules.json` (`catalog/schema/rules.schema.json`). **Vàng dư được cộng dồn** sang Round sau giống Backpack Battles.
     - `base = 6 + min(Round, 5)` (`roundGold`): `7g` ở Round 1, tối đa `11g` từ Round 5.
     - `interest = min(floor(G / 5), cap)` (`interest`): `+1g` mỗi `5g` đang giữ, `cap = 3`, riêng Class `RICH` `cap = 5` (`classCap`). Ví dụ `14g → +2`, `15g → +3`, `40g → +3`, `RICH` `40g → +5`.
     - `streak` (`streakGold`): chuỗi Thắng hoặc chuỗi Thua dài `2–3` trận → `+1g`, `≥ 4` trận → `+2g`, dưới `2` → `0`.
     - **Thời điểm tính (chốt T0b):** Thu nhập cộng đúng 1 lần, khi Run sang Round mới (`round += 1`, `docs/STATECHART.md` mục 1), trước `SHOP_START` của Round đó. `G` là Vàng Run giữ ngay sau khi ghi kết quả trận của Round trước: Vàng còn lại khi rời Shop, đã gồm Vàng của `SHOP_END` (mục 2.5). Trận, Auto-Craft, chọn Subclass và Victory choice không đổi Vàng, nên `G` không đổi từ lúc ghi kết quả tới lúc cộng. Vàng của `SHOP_START` (ví dụ Vali Tiền Mặt) cộng sau thu nhập, nên không nằm trong `G` của chính Round đó.
     - Round 1: `base = 7`, `interest = 0`, `streak = 0` (chưa có trận). Run kết thúc ở Round 18 (hoặc Victory / Game Over) thì không cộng thu nhập.
     - `RunState.economy.lastIncome` ghi `base`, `interest`, `streak` của lần cộng gần nhất (`docs/API_CONTRACT.yaml`).
   - **Chuỗi Thắng / Thua (chốt T0b):** `RunState.economy.winStreak` / `lossStreak` cập nhật cùng lúc với Cúp và Tim (mục 1.1). `WIN`: `winStreak += 1`, `lossStreak = 0`. `LOSS`: `lossStreak += 1`, `winStreak = 0`. **`DRAW` cắt mọi chuỗi:** `winStreak = 0` và `lossStreak = 0`, nên Round sau có `streak = 0` và không có Roll miễn phí từ chuỗi. Vì vậy tối đa 1 trong 2 bộ đếm khác `0`. Ví dụ `W W → +1`, `W W W W → +2`, `W W D → 0`, `L L L → +1` kèm Roll miễn phí.
   - **Roll miễn phí:** Mỗi lần sang Round mới, `shop.freeRolls` đặt bằng `1` nếu `lossStreak ≥ 3` (`freeRoll.minLossStreak`), ngược lại `0`. Không cộng dồn: lượt chưa dùng mất khi sang Round sau.
   - Shop có **5 ô hiển thị** (kèm tỉ lệ xuất hiện **Giảm giá 50% — On Sale** ở 10% mỗi ô, cộng thêm bonus `SHOP_ROLL` như `Cỏ 4 Lá`, mục 2.5).
   - Thao tác: Mua đồ kéo thẳng vào **Balo 2D** hoặc **Storage Box (Hộp chứa tạm)**, Xoay 90° (`R` / chuột phải), Roll Shop (`0g` và `freeRolls -= 1` khi `freeRolls > 0`, ngược lại `2g`), Khóa ô (**Reserve**, `0g`), Bán đồ (hoàn **50% giá gốc**, làm tròn xuống; Túi mở rộng cũng bán được nếu đang trống).
   - **Chọn Subclass (Round 5):** Đầu Round 5 (`subclassPickRound` trong `catalog/rules.json`), Shop tặng miễn phí lựa chọn **1 trong 3 Thánh Vật Chuyển Chức (Subclass Relic)** độc quyền theo Class của bạn.
2. **Battle Phase (Chiến đấu Real-Time Deterministic Tick):**
   - Bấm **FIGHT!** → Server lưu **Ghost Snapshot** của Balo hiện tại, ghép với 1 Ghost người chơi khác cùng Round, ưu tiên Ghost lệch Cúp `≤ 1` (hoặc **Bot Fallback** theo bậc Round khi cold-start), mục 1.3.
   - Chạy mô phỏng trên `battle-engine` (Pure Java 21, `100ms/tick`, tối đa `600 ticks = 60s`), trả về `BattleEvent[]` và `CombatStatsSummary` để Angular diễn hoạt mượt mà ở tốc độ `1x / 2x / 4x` hoặc **Skip**.
   - Sau trận: Toàn bộ các cặp đồ đang kích hoạt **tia nối Vàng kim** sẽ tự động **Dung hợp (Craft)** thành món mới trong Balo (nếu thiếu ô tự đẩy ra Storage Box).

### 1.3. Seed của Run, Ghost Matchmaking & Bot Fallback
- **Seed của Run:** Khi tạo Run, server sinh 1 `runSeed` 64-bit và lưu cùng Run. Mọi ngẫu nhiên phía server của Run (Shop, ghép đối thủ, trận đấu) dẫn xuất từ `runSeed`, nên cùng `runSeed` và cùng chuỗi thao tác luôn cho cùng kết quả.
- **Seed con:** `subSeed(domain, round, n)` = lần rút đầu tiên của `SeededRng(runSeed XOR tag)` (mục 6.1), với `tag = domain × 2^48 + round × 2^32 + n` và `0 ≤ n < 2^32`. `domain`: `1` = Shop (mục 2.5), `2` = ghép đối thủ, `3` = trận đấu.
- **`battleSeed`:** `subSeed(3, round, 0)`.
- **Ghost snapshot:** Lúc FIGHT, sau `SHOP_END` (mục 2.5), server lưu ghost snapshot của Run: Class, Round, số Cúp của Run lúc FIGHT (trước khi ghi kết quả trận này), các Túi và món đang nằm trong lưới. Storage Box không tham chiến nên không có trong snapshot.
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

  Phase 5 dùng lại luật này để đặt Subclass Relic.

### 2.2. Hệ thống Ô Sao Liên Kết (`★` Star Adjacency)
- Nhiều Mèo, Đồ ăn và Phụ kiện có các **ô Sao (`★`)** ở các tọa độ xung quanh chúng (tối đa 4–8 sao).
- Khi đặt **đúng loại mục tiêu** (ví dụ: *Đồ ăn*, *Vũ khí*, *Mèo*, hoặc *Bất kỳ*) chạm vào ô Sao → ô Sao phát sáng **Vàng kim** và kích hoạt hiệu ứng cộng dồn (ví dụ: *"Mỗi Đồ ăn ở ô `★` tăng `+10%` tốc độ kích hoạt"*).
- **Quy tắc chống đếm trùng:** Một món đồ lớn (`2×2`) chạm vào 2 ô Sao của cùng 1 món chỉ tính là **1 liên kết** (tránh exploit).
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

### 2.4. Hệ thống 6 Độ Hiếm (Rarity) & Tỉ lệ Roll Shop theo Round

| Round | `COMMON` | `RARE` | `EPIC` | `LEGENDARY` | `GODLY` |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **1 – 2** | 80% | 20% | 0% | 0% | 0% |
| **3 – 4** | 55% | 35% | 10% | 0% | 0% |
| **5 – 7** | 35% | 35% | 22% | 8% | 0% |
| **8 – 11** | 20% | 30% | 28% | 17% | 5% |
| **12 – 18** | 10% | 22% | 30% | 25% | 13% |

*(Độ hiếm thứ 6: **`UNIQUE`** — chỉ nhận từ Subclass Relic ở Round 5 hoặc một số Công thức Thần Thoại).*

### 2.5. Kinh tế Shop
- **Pool:** món (`catalog/items.json`) và Túi (`catalog/bags.json`) có `shopEligible: true` và `classPool` là `ALL` hoặc Class của Run.
- **Bucket độ hiếm rỗng:** Bucket độ hiếm không còn món nào trong Pool bị bỏ; tỉ lệ được chia lại trên các bucket còn món theo trọng số của bảng mục 2.4. Ví dụ bộ MVP không có món `LEGENDARY`, nên Round 5–7 rút `COMMON` : `RARE` : `EPIC` = `35 : 35 : 22` trên tổng `92`.
- **Roll:** Khi `shop.freeRolls > 0`, Roll trừ `0g` và giảm `freeRolls` đi `1`; khi `freeRolls = 0`, Roll trừ `rollCost` (`2g`), thiếu Vàng trả `422 NOT_ENOUGH_GOLD` và giữ nguyên state. Cách `freeRolls` được đặt ở đầu Round nằm ở mục 1.2.
- **Seed Shop:** Lần mở Shop đầu Round dùng `SeededRng(subSeed(1, round, 0))` (mục 1.3); lần Roll thứ `k` trong Round (`k` đếm từ `1`, gộp cả Roll miễn phí và Roll trả tiền) dùng `SeededRng(subSeed(1, round, k))`. Roll miễn phí chỉ đổi giá, không đổi seed hay thứ tự rút. Các ô được roll lại xử lý theo `slotIndex` tăng dần, mỗi ô rút 3 lần theo thứ tự:
  1. Độ hiếm: `draw mod W`, với `W` = tổng trọng số các bucket còn món, duyệt bucket theo thứ tự `Rarity`.
  2. Món: `draw mod m` trên `m` món của bucket đó theo thứ tự catalog (`items.json` rồi `bags.json`).
  3. On Sale khi `draw mod 1000 < min(1000, 100 + onSaleBonus)` (10% mỗi ô khi `onSaleBonus = 0`, mục 1.2) và món có `onSaleEligible` khác `false` (`catalog/schema/item.schema.json`, mặc định `true`). Món `onSaleEligible: false` (`PIGGY_BANK`, Q3 Phase 5) vẫn rút lần thứ 3 này để giữ thứ tự rút, nhưng luôn có `onSale: false` và bán đúng giá catalog.
- **Tăng tỉ lệ On Sale (`SHOP_ROLL`):** Mỗi lần Shop roll (lần mở Shop đầu Round và mỗi lần Roll trả tiền), `onSaleBonus` = tổng `permille` của mọi action `ON_SALE_CHANCE_BONUS` trong effect `SHOP_ROLL` có condition đạt, của các món và Túi đang nằm trong lưới lúc roll. Bonus cộng tuyến tính theo điểm phần trăm, chặn ở `1000`, và áp như nhau cho mọi ô được roll lại trong lần đó; ô Reserve không được roll lại nên giữ nguyên `onSale`. Mỗi ô vẫn rút đúng 3 lần như trên, nên thứ tự rút và kết quả độ hiếm / món không đổi; chỉ ngưỡng On Sale đổi. Ví dụ: `1` `Cỏ 4 Lá` (`permille 100`) đưa ngưỡng lên `200` (`20%` mỗi ô); `2` cái lên `300`.
- **Giá On Sale:** `floor(price × 500 / 1000)`. `ShopOffer.price` là giá phải trả.
- **Bán:** hoàn `floor(price × sellRefundPermille / 1000)` trên giá gốc `price` trong catalog (mục 2.3), mặc định `sellRefundPermille = 500`; Túi không khai báo trường này nên hoàn theo mặc định. Mua lúc On Sale không đổi tiền hoàn.
- **Ô đã mua:** để trống tới lần Roll hoặc Round sau. Mua ô đang Reserve thì bỏ Reserve của ô đó.
- **Reserve:** ô Reserve giữ nguyên món qua Roll và qua Round. Reserve ô trống trả `422 SHOP_SLOT_EMPTY` và giữ nguyên state. Vì vậy không ô nào vừa Reserve vừa trống.
- **`SHOP_START`:** chạy mỗi lần mở Shop của một Round, sau khi cộng thu nhập Round (`base + interest + streak`, mục 1.2).
- **`SHOP_END`:** chạy lúc FIGHT, trước khi chụp ghost snapshot (mục 1.3).
- `SHOP_START`, `SHOP_END`, `SHOP_ROLL` và action `GOLD`, `ON_SALE_CHANCE_BONUS` chỉ chạy cho món và Túi trong lưới (Storage Box không tạo vàng, mục 2.1). Condition xét như mục 6.3.

---

## Phần 3: 4 Đại Sư Mèo (Classes) & 12 Chuyển Chức (Subclasses)

Mỗi Run bắt đầu bằng việc chọn **1 trong 4 Class**. Class quyết định **Túi khởi đầu**, **2–3 món khởi đầu**, và **Pool đồ độc quyền** xuất hiện trong Shop. Đến **Round 5**, chọn **1 trong 3 Subclass Relic (`1×1`, `UNIQUE`, `0g`)** để định hình lối chơi từ giữa Run trở đi.

### 3.1. Tổ Lái (`CHAOS`) — *Tốc đánh, Bạo kích, Cháy (Burn) & Nổ sát thương*
- **Túi khởi đầu:** **Túi Bô Độ (`2×2`)** — Món đặt bên trong tăng `+10%` tốc độ kích hoạt.
- **Đồ khởi đầu:** `Pop Cat` (`1×2`) + `Dép Tổ Ong` (`1×2`).
- **3 Subclasses (Round 5):**
  1. **Vua Bão Đêm (Drift King):** Mỗi `3.0s` nhận `2 Haste`; mỗi món ở ô `★` tăng `+15%` tốc độ kích hoạt và gây `2` sát thương khi kích hoạt.
  2. **Pháo Thủ Đường Phố (Pyro Cat):** Mọi đòn Crit áp thêm `2 Burn`; mỗi `5 Burn` trên địch tăng `+10%` sát thương cho toàn bộ Vũ khí/Mèo.
  3. **Xăng Pha Nhớt (Nitro Chaos):** Giảm `25%` tiêu hao Stamina cho Vũ khí ở ô `★`; mỗi `4.0s` kích hoạt quá tải `+40%` tốc độ trong `3s` cho 1 món ngẫu nhiên.

### 3.2. Tư Bản (`RICH`) — *Khiên (Block), Vàng, May mắn (Luck) & Phản đòn (Thorns)*
- **Túi khởi đầu:** **Vali Tiền Mặt (`2×2`)** — Đầu mỗi Shop Phase tặng `+1 Vàng` nếu chứa từ 2 món trở lên; đầu trận tặng `6 Block`.
- **Đồ khởi đầu:** `Beluga` (`1×1`) + `Cỏ 4 Lá` (`1×1`), thứ tự `starterItems` là `BELUGA`, `FOUR_LEAF_CLOVER`. Cả hai nằm trong Vali (mục 2.1), nên Run `RICH` mới có `+1g` từ Vali ở `SHOP_START` Round 1.
- **3 Subclasses (Round 5):**
  1. **Cá Mập Phố Wall (Shark Tycoon):** Đầu trận nhận `Block = 1.5 × Vàng đang giữ` (tối đa `45 Block`); mỗi `4.0s` nhận `2 Luck`.
  2. **Ông Trùm Bảo Kê (Godfather):** Mỗi khi nhận đủ `10 Block`, tự nhận `2 Thorns` và bắn `4` sát thương vào địch.
  3. **Tỉ Phú Kim Cương (Gem Mogul):** Các Đá Quý & Phụ kiện ở ô `★` tăng `+100%` hiệu lực; đầu trận đánh cắp `30% Block` của địch về mình.

### 3.3. Trầm Cảm (`EMO`) — *Độc (Poison), Hồi máu (Regen), Hút máu (Vampirism), Mù (Blind) & Fatigue*
- **Túi khởi đầu:** **Túi Đựng Nước Mắt (`2×2`)** — Mỗi `4.0s` áp `1 Poison` lên địch và hồi `2 HP` cho bản thân.
- **Đồ khởi đầu:** `Banana Cat` (`1×2`) + `Khẩu Trang Y Tế` (`1×1`).
- **3 Subclasses (Round 5):**
  1. **Chúa Tể Ưu Tư (Abyssal Cry):** Độc (`Poison`) trên địch gây sát thương nhanh hơn `25%` (`1.5s/lần` thay vì `2.0s`); khi địch đạt `15+ Poison`, tự động áp `3 Blind`.
  2. **Ma Cà Rồng Khuya (Night Owl):** Đầu trận nhận `4 Vampirism`; mỗi `3 Vampirism` bạn đang có tăng `+1` sát thương cho mọi đòn đánh Vũ khí/Mèo.
  3. **Bất Tử Trầm Luân (Fatigue Monarch):** Khi vào giai đoạn **Fatigue (tick `fatigue.startTick`, mục 6.1 Bước 5)**, bạn chịu ít hơn `50%` sát thương Fatigue, đồng thời nhận ngay `6 Regen` và `18 Block`.

### 3.4. Chế Đạo (`TECH`) — *Cường hóa (Empower), Lạnh (Cold), Combo Ô Sao (`★`) & Đồ Ăn/Thức Uống*
- **Túi khởi đầu:** **Balo Cáp Sạc (`2×2`)** — Đầu trận nhận `2 Empower`; các món trong túi nhận hiệu ứng từ ô `★` mạnh hơn `+30%`.
- **Đồ khởi đầu:** `Huh Cat` (`1×1`) + `Cá Khô` (`1×1`) + `Chổi Lông Gà` (`1×2`).
- **3 Subclasses (Round 5):**
  1. **Kiến Trúc Sư Quá Xung (Overclocker):** Toàn bộ Đồ ăn & Mèo kích hoạt nhanh hơn `+20%`; mỗi lần bất kỳ món nào kích hoạt, nạp `1` năng lượng — đủ `10` năng lượng bắn tia Laser `12` sát thương.
  2. **Hacker Mũ Mèo (Zero-Day Cat):** Đầu trận khóa (đóng băng Cooldown `3.5s`) món đắt tiền nhất của địch; mỗi `4.5s` đánh cắp `2` stack Buff ngẫu nhiên từ địch.
  3. **Kỹ Sư Cơ Khí (Mecha Forger):** Toàn bộ đồ chế tạo từ **Công thức (Crafted Items)** tăng `+35%` sát thương và `+35%` Block; đầu trận tạo `20 Block`.

---

## Phần 4: Hệ thống 11 Trạng thái (Buffs, Debuffs & Block)

Tất cả các phép tính sử dụng **số nguyên cố định (fixed-point integer)** trong Java để đảm bảo 100% deterministic.

| # | Trạng thái | Loại | Cơ chế chính xác trong Battle Engine |
| :-: | :--- | :---: | :--- |
| 1 | **`BLOCK`** | Giáp | Hấp thụ sát thương từ Vũ khí, Mèo, `BURN`, `THORNS`, Laser. **Không chặn** `POISON` và `FATIGUE`. |
| 2 | **`HASTE`** | Buff | Mỗi stack tăng **`+2%`** tốc độ Cooldown & tốc độ hồi Stamina. Hệ số tốc độ ròng với `COLD`: `clamp(1000 + 20·HASTE − 20·COLD, 250, 3000)` permille. |
| 3 | **`EMPOWER`** | Buff | Mỗi stack cộng thẳng **`+1`** sát thương cho mọi đòn đánh từ Vũ khí/Mèo. |
| 4 | **`REGEN`** | Buff | Mỗi **`2.0s` (20 ticks)** hồi HP bằng đúng số stack `REGEN`, giảm bởi `BURN` (không vượt Max HP). Stack giữ nguyên sau mỗi lần tick. |
| 5 | **`LUCK`** | Buff | Mỗi stack tăng **`+5%`** độ chính xác (triệt tiêu `BLIND`) và **`+3%`** tỉ lệ Bạo kích (`Crit = 1.5× dmg`, làm tròn xuống). |
| 6 | **`VAMPIRISM`** | Buff | Khi đòn đánh Vũ khí/Mèo gây sát thương lên HP hoặc Block địch, hồi HP bằng `min(sát thương thực, stacks)`, giảm bởi `BURN`. Chạy trước `THORNS`. |
| 7 | **`THORNS`** | Buff | Khi bị đánh bởi Vũ khí/Mèo cận chiến, phản `min(sát thương nhận, stacks)` sát thương, trừ Block rồi HP của bên tấn công. Sát thương nhận = `blockAbsorbed + hpLost` của đòn đó. Sát thương phản không kích hoạt `VAMPIRISM` và không bị `THORNS` phản ngược. |
| 8 | **`POISON`** | Debuff | Mỗi **`2.0s` (20 ticks)** gây sát thương **xuyên Block** bằng đúng số stack `POISON`. Stack giữ nguyên sau mỗi lần tick. |
| 9 | **`BURN`** | Debuff | Mỗi **`1.5s` (15 ticks)** gây sát thương (bị chặn bởi Block) bằng số stack `BURN`, sau đó giảm `1` stack. Giảm hồi máu nhận vào: `healed = heal × max(0, 1000 − 30·BURN) / 1000`, làm tròn xuống (từ `34 BURN` hồi `0`). Áp cho `REGEN`, `VAMPIRISM` và action `HEAL`, trước khi chặn ở Max HP. |
| 10 | **`BLIND`** | Debuff | Mỗi stack giảm **`-5%`** độ chính xác của địch (tỉ lệ trúng tối thiểu `20%`). |
| 11 | **`COLD`** | Debuff | Mỗi stack làm chậm **`-2%`** tốc độ Cooldown & hồi Stamina của địch; kẹp chung với `HASTE` trên kết quả ròng (xem `HASTE`). |

**Vũ khí/Mèo:** `EMPOWER`, `VAMPIRISM`, `THORNS` chỉ áp cho đòn `DAMAGE` của món có tag `WEAPON` hoặc `CAT` (mục 2.2).

**Trạng thái ngoài enum (D5):** `StatusType` giữ đúng 11 giá trị trên. Các cơ chế sau là kiểu riêng, không phải stack status:
- **`DivineShield`:** Bộ đếm riêng của Hero (Nón Lá). Mỗi điểm chặn hoàn toàn 1 đòn `≥ 8` dmg trước khi trừ `BLOCK`. Thay đổi phát event `DivineShieldChanged`; đòn bị chặn ghi `divineShieldBroken: true` trong `AttackResolved`.
- **Đóng băng món (Stun):** Timer `FrozenUntilTick` gắn với từng món (Hacker Mũ Mèo). Món không cộng tiến trình Cooldown ở mọi tick `t < untilTick`. Phát event `ItemFrozen`.
- **Đóng băng hồi Stamina:** Timer `FrozenUntilTick` gắn với Hero (Pop Cat Băng Giá). Hero không hồi Stamina ở mọi tick `t < untilTick`. Phát event `StaminaFrozen`.
- **State nội bộ:** Năng lượng Overclocker và cờ hồi sinh 1 lần/trận là state riêng của Subclass/món, không xuất hiện như status.

---

## Phần 5: Kho 80 Món Đồ Hoàn Chỉnh (Full Roster + 26 Công Thức Ghép)

> **Quy ước bảng:** `Class`: `ALL` (dùng chung) hoặc độc quyền `CHAOS` / `RICH` / `EMO` / `TECH`. `CD`: Cooldown (giây); `—` là món không có Cooldown. `Sta`: Stamina tiêu hao mỗi đòn.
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
| 11 | **Huh Cat** | `1×1` | `4g` | `COMMON` | `TECH` | `3.2s / 0.0` | "Hả?" áp `2 Blind` + `2 Cold` lên địch; xóa `1` Buff địch. |
| 12 | **Beluga** | `1×1` | `5g` | `COMMON` | `RICH` | `3.5s / 0.0` | Mèo gây sát thương nên mang tag `CAT` + `WEAPON` (A1). Mỗi lần kích hoạt (`3.5s`): đánh cận chiến `10–13` dmg (`MELEE`), rồi nhận `2 Luck` và `3 Block` (`ON_COOLDOWN`, chạy cả khi đòn trượt); cuối Shop tặng `+1g`. Số sát thương do Balance Simulator chốt (`docs/BALANCE_NOTES.md` "Kết quả T0a"). |
| 13 | **Dép Tổ Ong** | `1×2` | `4g` | `COMMON` | `ALL` | `1.9s / 0.9` | Đánh cận chiến `4–6` dmg. Có `20%` tỉ lệ gây thêm `1 Blind`. |
| 14 | **Chổi Lông Gà** | `1×2` | `4g` | `COMMON` | `ALL` | `1.6s / 0.7` | Quất `3–4` dmg tốc độ cao; nhận `1 Haste` mỗi 2 lần đánh. |
| 15 | **Bongo Cat** | `2×1` | `6g` | `RARE` | `CHAOS` | `—` | Gõ bàn (nội tại, tính ở Tick `0`): cộng `+1` sát thương và `+10%` tốc độ cho món ở ô `★` (nhận Vũ khí/Mèo). |
| 16 | **Thumbs Up Cat** | `2×2` | `6g` | `RARE` | `EMO` | `3.0s / 0.0` | "Ổn mà": nhận `5 Block`, `2 Regen`; nếu HP < 50%, nhận gấp đôi. |
| 17 | **Dev Cat** | `2×1` | `7g` | `RARE` | `TECH` | `3.0s / 0.0` | Kích hoạt lại hiệu ứng 1 món ngẫu nhiên ở ô `★` (không tốn Stamina). |
| 18 | **Crying Cat** | `1×1` | `5g` | `RARE` | `EMO` | `2.4s / 0.5` | Ném nước mắt `3–4` dmg, áp `1 Poison` và `1 Blind`. |
| 19 | **Smudge Cat** | `1×2` | `6g` | `RARE` | `RICH` | `2.6s / 0.8` | Khịa địch `5–7` dmg; nếu địch có ≥ 5 Debuff, nhận `2 Thorns`. |
| 20 | **Phóng Lợn Pixel** | `1×3` | `7g` | `RARE` | `CHAOS` | `2.4s / 1.4` | Đâm `8–11` dmg; bỏ qua `50% Block` của địch. |
| 21 | **Mafia Cat** | `2×2` | `9g` | `EPIC` | `RICH` | `3.2s / 1.0` | Bắn `7–10` dmg; đầu trận tạo `14 Block`; cứ mỗi `10g` đang giữ cộng `+2` dmg. |
| 22 | **Maxwell Cat** | `2×2` | `9g` | `EPIC` | `CHAOS` | `2.8s / 0.0` | Xoay vòng phát nhạc: áp `3 Burn`, tăng `+15%` tốc độ cho các món ở `★`. |
| 23 | **El Gato** | `1×2` | `8g` | `EPIC` | `ALL` | `2.1s / 1.0` | Chém `6–9` dmg; đánh trúng kích hoạt `1 Vampirism` + `1 Luck`. |
| 24 | **Nyan Cat** | `2×1` | `11g` | `LEGENDARY` | `TECH` | `2.2s / 0.0` | Cầu vồng: tặng `2 Haste`, `2 Luck`, `2 Regen` và bắn `5` dmg Laser. |
| 25 | **Keyboard Cat** | `2×2` | `12g` | `LEGENDARY` | `TECH` | `3.0s / 0.0` | Chơi đàn: hồi `6 HP`, tặng `2 Empower` + `2 Haste`; khi bạn tụt xuống `0 HP` lần đầu, hồi sinh với `20% Max HP` (1 lần/trận). |
| 26 | **Gigachad Cat** | `2×2` | `14g` | `GODLY` | `ALL` | `2.5s / 1.5` | Đấm `14–18` dmg; miễn nhiễm `BLIND`, đầu trận nhận `4 Empower` + `12 Block`. |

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
| 33 | **Kem Chuối** | `1×1` | `4g` | `RARE` | `TECH` | `3.2s` | Áp `3 Cold` lên địch và hồi `2 HP`. |
| 34 | **Nước Tăng Lực Bò Húc** | `1×1` | `5g` | `RARE` | `CHAOS` | `3.8s` | Hồi `+1.0 Stamina`, tặng `2 Haste` và `1 Empower`. |
| 35 | **Sữa Chua Trân Châu** | `1×1` | `5g` | `EPIC` | `EMO` | `3.5s` | Xóa `2` Debuff ngẫu nhiên trên bản thân và nhận `2 Regen`. |
| 36 | **Phở Bò Tái Lăn** | `2×2` | `9g` | `EPIC` | `ALL` | `4.5s` | Hồi `8 HP`, `+1.2 Stamina`, tặng `2 Empower` + `2 Regen` + `2 Luck`. |

### 5.4. Giáp, Khiên & Phòng Thủ (Armor & Shields — 8 loại)

| # | Tên Giáp / Khiên | Shape | Giá | Rarity | Class | Cơ chế |
| :-: | :--- | :---: | :-: | :---: | :---: | :--- |
| 37 | **Mũ Bảo Hiểm** | `2×2` | `5g` | `COMMON` | `ALL` | Đầu trận nhận `12 Block`; giảm `20%` sát thương Bạo kích địch. |
| 38 | **Khẩu Trang Y Tế** | `1×1` | `3g` | `COMMON` | `ALL` | Đầu trận nhận `4 Block`; chặn `2` stack `POISON` hoặc `BLIND` đầu tiên. |
| 39 | **Khiên Nắp Nồi** | `2×2` | `6g` | `COMMON` | `ALL` | Khi bị đánh: `35%` tỉ lệ chặn `5` dmg và trừ `0.4 Stamina` của địch. |
| 40 | **Áo Giáp Bìa Carton** | `2×2` | `6g` | `RARE` | `ALL` | Đầu trận nhận `16 Block`; khi hết Block lần đầu, nhận `3 Thorns`. |
| 41 | **Kính Râm Ngầu Lòi** | `2×1` | `6g` | `RARE` | `RICH` | Kháng `50%` hiệu ứng `BLIND`; đầu trận nhận `3 Luck`. |
| 42 | **Gối Ôm Chống Sốc** | `1×2` | `5g` | `RARE` | `EMO` | Đầu trận nhận `8 Block` + `2 Regen`; mỗi `4.0s` nhận thêm `3 Block`. |
| 43 | **Áo Khoác Grab** | `2×2` | `8g` | `EPIC` | `CHAOS` | Đầu trận nhận `14 Block` + `3 Haste`; mỗi `3.5s` tăng `+1 Haste`. |
| 44 | **Nón Lá Thần Thánh** | `2×2` | `11g` | `LEGENDARY` | `ALL` | Đầu trận nhận `20 Block` + `1 Divine Shield` (chặn hoàn toàn 1 đòn lớn ≥ 8 dmg) + xóa `3` Debuff khi HP < 50%. |

### 5.5. Phụ Kiện, Đá Quý & Thánh Vật (Accessories & Gems — 10 loại)
*(4 viên Đá Quý `1×1` có hiệu ứng kép: gắn cạnh Vũ khí ở ô `★` cho hiệu ứng Tấn công; gắn cạnh Giáp ở ô `★` cho hiệu ứng Phòng thủ!)*

**Đá Quý (A2):** Mỗi Đá Quý khai báo 4 ô `★` trực giao `(0,-1)`, `(1,0)`, `(0,1)`, `(-1,0)` tương đối với ô của nó, với 2 nhóm hiệu ứng gắn theo tag đích (`WEAPON` → Tấn công, `ARMOR` → Phòng thủ). Mỗi nhóm áp đúng 1 lần cho mỗi món đích (xem mục 2.2).

| # | Tên Phụ kiện / Đá Quý | Shape | Giá | Rarity | Class | Hiệu ứng |
| :-: | :--- | :---: | :-: | :---: | :---: | :--- |
| 45 | **Bàn Phím Cơ** | `2×1` | `6g` | `RARE` | `TECH` | Vũ khí/Mèo ở `★` tăng `+2` dmg; khi bị đánh 4 lần, bắn `5` dmg phản đòn. |
| 46 | **Chuột Gaming RGB** | `1×1` | `5g` | `RARE` | `TECH` | Tăng `+15%` tỉ lệ Crit và `+10%` tốc độ cho món ở ô `★`. |
| 47 | **Pin Dự Phòng 20000mAh** | `1×2` | `6g` | `RARE` | `TECH` | Mỗi `3.0s` sạc `+0.8 Stamina` và cộng `+1` sát thương cho món ở ô `★`. |
| 48 | **Heo Đất Tiết Kiệm** | `2×1` | `4g` | `COMMON` | `RICH` | Đầu mỗi Shop Phase tặng `+1g` (+1g nữa nếu ở ô `★` có 2 món). Bán lại hoàn `100%` giá. Không bao giờ On Sale (`onSaleEligible: false`, mục 2.5), nên không mua `2g` bán `4g` được. |
| 49 | **Cỏ 4 Lá** | `1×1` | `4g` | `COMMON` | `RICH` | Tag `ACCESSORY`, không có Cooldown, không có ô `★`. Đầu trận tặng `2 Luck`; khi nằm trong lưới, mỗi ô Shop được roll có thêm `+10` điểm phần trăm tỉ lệ On Sale (`SHOP_ROLL` → `ON_SALE_CHANCE_BONUS 100`: `10%` → `20%`, mục 2.5). Đồ khởi đầu của `RICH`. |
| 50 | **Loa Kẹo Kéo** | `2×2` | `8g` | `EPIC` | `CHAOS` | Mỗi `3.5s` gây `3` dmg xuyên giáp và áp `2 Blind` lên địch. |
| 51 | **Đá Ruby Cháy** | `1×1` | `5g` | `RARE` | `ALL` | Cạnh Vũ khí: đánh trúng áp `1 Burn`. Cạnh Giáp: mỗi `4s` hồi `3 HP`. |
| 52 | **Đá Emerald Độc** | `1×1` | `5g` | `RARE` | `ALL` | Cạnh Vũ khí: đánh trúng áp `1 Poison`. Cạnh Giáp: giảm `20%` Poison nhận vào. |
| 53 | **Đá Sapphire Lạnh** | `1×1` | `5g` | `RARE` | `ALL` | Cạnh Vũ khí: đánh trúng áp `2 Cold`. Cạnh Giáp: mỗi `3.5s` nhận `4 Block`. |
| 54 | **Đá Topaz Tốc Độ** | `1×1` | `5g` | `RARE` | `ALL` | Cạnh Vũ khí: tăng `+15%` tốc độ. Cạnh Giáp: `20%` né đòn Crit. |

---

### 5.6. 26 Công Thức Ghép Đồ Huyền Thoại (Recipes — 26 Crafted Items)

Đặt 2 món nguyên liệu cạnh nhau trong Balo qua 1 trận đấu để dung hợp thành các món **Epic / Legendary / Godly / Unique** sau. Giá món đích bằng tổng giá 2 nguyên liệu (mục 2.3).

| # | Món Sau Khi Ghép (Crafted) | Nguyên Liệu 1 + Nguyên Liệu 2 | Shape | Rarity | Hiệu ứng đột phá |
| :-: | :--- | :--- | :---: | :---: | :--- |
| 55 | **Pop Cat Phun Lửa** | `Pop Cat` + `Ớt Chỉ Thiên` | `1×2` | `EPIC` | `1.8s / 0.8`: Bắn `6–8` dmg + áp `3 Burn`; mỗi `★` Đồ ăn tăng `+15%` tốc độ. |
| 56 | **Pop Cat Băng Giá** | `Pop Cat` + `Kem Chuối` | `1×2` | `EPIC` | `1.9s / 0.8`: Bắn `5–7` dmg + áp `4 Cold`; đóng băng hồi Stamina địch `0.5s`. |
| 57 | **Dép Tổ Ong Huyền Thoại** | `Dép Tổ Ong` + `Đá Topaz Tốc Độ` | `1×2` | `EPIC` | `1.4s / 0.7`: Đánh siêu tốc `6–9` dmg + `2 Blind`; không bao giờ trượt. |
| 58 | **Dép Tổ Ong Lửa Thiêng** | `Dép Tổ Ong` + `Đá Ruby Cháy` | `1×2` | `EPIC` | `1.8s / 0.9`: Đánh `7–10` dmg + `3 Burn`; đốt `2 Block` của địch mỗi đòn. |
| 59 | **Chổi Lông Gà Điện Quang** | `Chổi Lông Gà` + `Pin Dự Phòng` | `1×2` | `EPIC` | `1.2s / 0.5`: Quất `5–6` dmg cực nhanh; mỗi đòn tặng `1 Haste`. |
| 60 | **Anh Hùng Bàn Phím** | `Crying Cat` + `Bàn Phím Cơ` | `2×1` | `LEGENDARY` | `2.0s / 0.6`: Gõ phím `7–10` dmg + `2 Poison` + `2 Blind`; phản `6` dmg khi bị đánh. |
| 61 | **Dev Cat Full-Stack** | `Dev Cat` + `Cà Phê Sữa Đá` | `2×1` | `LEGENDARY` | `2.4s / 0.0`: Kích hoạt lại 2 món ở `★`, hồi `+1.2 Stamina` và tặng `2 Haste`. |
| 62 | **Banana Cat Độc Hoàng** | `Banana Cat` + `Đá Emerald Độc` | `1×2` | `EPIC` | `2.4s / 0.0`: Khóc độc áp `4 Poison`, hồi `5 HP` và tặng `1 Regen`. |
| 63 | **Thumbs Up Bất Bại** | `Thumbs Up Cat` + `Sữa Chua Trân Châu` | `2×2` | `LEGENDARY` | `2.6s / 0.0`: Nhận `9 Block`, `3 Regen`, xóa `2` Debuff; HP < 50% kích hoạt gấp đôi. |
| 64 | **Bongo Cat DJ Quẩy** | `Bongo Cat` + `Loa Kẹo Kéo` | `2×2` | `LEGENDARY` | `2.2s / 0.0`: Buff `+2 Empower`, `+20%` tốc độ cho `★`, đồng thời gây `5` dmg + `2 Blind`. |
| 65 | **Beluga Tỉ Phú** | `Beluga` + `Heo Đất Tiết Kiệm` | `2×1` | `EPIC` | Đầu Shop tặng `+3g`; đầu trận nhận `4 Luck` + `10 Block`. |
| 66 | **Mafia Bố Già** | `Mafia Cat` + `Kính Râm Ngầu Lòi` | `2×2` | `GODLY` | `2.8s / 1.0`: Bắn `12–16` dmg, kháng `100% Blind`, đầu trận nhận `24 Block` + `5 Luck`. |
| 67 | **Maxwell Nổ Vũ Trụ** | `Maxwell Cat` + `Nước Tăng Lực Bò Húc` | `2×2` | `GODLY` | `2.2s / 0.0`: Áp `5 Burn`, buff `+25%` tốc độ toàn `★`, sau `12s` phát nổ `20` dmg. |
| 68 | **El Gato Ma Cà Rồng** | `El Gato` + `Đá Ruby Cháy` | `1×2` | `LEGENDARY` | `1.9s / 0.9`: Chém `10–13` dmg + `3 Vampirism` + `2 Burn`. |
| 69 | **Phóng Lợn Độc Dược** | `Phóng Lợn Pixel` + `Đá Emerald Độc` | `1×3` | `LEGENDARY` | `2.2s / 1.3`: Đâm `12–16` dmg xuyên `60% Block` + áp `4 Poison`. |
| 70 | **Cà Phê Trân Châu Hoàng Gia** | `Cà Phê Sữa Đá` + `Trà Sữa Full Topping` | `1×2` | `LEGENDARY` | `3.0s`: Hồi `+2.0 Stamina`, `7 HP`, tặng `3 Haste` + `2 Regen`. |
| 71 | **Bánh Mì Siêu Cay** | `Bánh Mì Chảo` + `Ớt Chỉ Thiên` | `2×1` | `EPIC` | `3.5s`: Tặng `3 Empower`, `6 Block`, áp `3 Burn` lên địch. |
| 72 | **Mì Tôm Phở Đặc Biệt** | `Mì Tôm Hảo Hảo` + `Phở Bò Tái Lăn` | `2×2` | `GODLY` | `3.8s`: Hồi `14 HP`, `+1.8 Stamina`, tặng `3 Empower`, `3 Regen`, `3 Luck`, `2 Poison` lên địch. |
| 73 | **Mũ Bảo Hiểm Gai Nhọn** | `Mũ Bảo Hiểm` + `Áo Giáp Bìa Carton` | `2×2` | `EPIC` | Đầu trận nhận `28 Block` + `4 Thorns`; giảm `35%` sát thương Crit. |
| 74 | **Khiên Nắp Nồi Băng Giá** | `Khiên Nắp Nồi` + `Đá Sapphire Lạnh` | `2×2` | `EPIC` | `45%` chặn `8` dmg, áp `3 Cold` và trừ `0.6 Stamina` của địch khi bị đánh. |
| 75 | **Áo Khoác Grab Siêu Tốc** | `Áo Khoác Grab` + `Đá Topaz Tốc Độ` | `2×2` | `LEGENDARY` | Đầu trận nhận `22 Block` + `6 Haste`; cứ `3.0s` tăng `+2 Haste`. |
| 76 | **Nón Lá Bất Tử** | `Nón Lá Thần Thánh` + `Cỏ 4 Lá` | `2×2` | `GODLY` | Đầu trận `30 Block` + `5 Luck` + `2 Divine Shield`; HP < 50% hồi `15 HP` & xóa hết Debuff. |
| 77 | **Gaming Gear Thần Thánh** | `Bàn Phím Cơ` + `Chuột Gaming RGB` | `2×1` | `LEGENDARY` | Món ở `★` tăng `+4` dmg, `+25%` Crit, `+20%` tốc độ; phản `8` dmg mỗi 3 đòn nhận. |
| 78 | **Huh Cat Hack Não** | `Huh Cat` + `Khẩu Trang Y Tế` | `1×1` | `EPIC` | `2.6s`: Áp `4 Blind` + `3 Cold`, xóa `2` Buff địch và nhận `6 Block`. |
| 79 | **Nyan Cat Thiên Hà** | `Nyan Cat` + `Phở Bò Tái Lăn` | `2×2` | `GODLY` | `2.0s`: Tặng `3 Haste`, `3 Luck`, `3 Regen`, `2 Empower`, hồi `6 HP` và bắn `10` dmg Laser. |
| 80 | **Gigachad Tối Thượng** | `Gigachad Cat` + `Keyboard Cat` | `2×2` | `UNIQUE` | `2.2s / 1.2`: Đấm `22–28` dmg không thể né, `6 Empower`, `20 Block`, hồi sinh `35% HP` 1 lần/trận. |

---

## Phần 6: Đặc tả Java Deterministic Tick Battle Engine (`backend/battle-engine`)

### 6.1. Chu trình Tick Cố Định (`TICK_MS = 100ms`, `MAX_TICKS = 600`)
Mọi phép tính dùng số nguyên (`int`/`long`), mọi ngẫu nhiên lấy từ `SeededRng(battleSeed)`.

1. **Tick `0` (`START_OF_BATTLE`):**
   - Tính ma trận liên kết **Ô Sao (`★`)** và hiệu ứng **Túi (Bags)** của cả 2 Balo.
   - Kích hoạt toàn bộ hiệu ứng đầu trận (Giáp, Vali Tiền, Subclass, Hacker Stun...) theo thứ tự: tung đồng xu chọn bên đi trước bằng lần rút `SeededRng` đầu tiên (bit `0` bằng `0` → `LEFT` đi trước, ngược lại `RIGHT`), trong cùng Balo quét từ trên xuống dưới, trái sang phải `(y, x)`. `PASSIVE` được tính trước, cùng ma trận Ô Sao; Túi và món quét chung (mục 6.3).
2. **Mỗi Tick `t = 1 .. 600` (`0.1s` → `60.0s`):**
   - **Bước 1 — Hồi Stamina:** `stamina += 100 * speedMultiplier(hero) / 1000` (milli-stamina, trần `5000`), với `speedMultiplier(hero) = heroSpeedPermille` (mục 4, `HASTE`). Action `STAMINA` cộng riêng (mục 6.3).
   - **Bước 2 — Tiến trình Cooldown:** Mỗi món có `CD > 0` (không bị Stun) cộng `progress += 100 * itemSpeedMultiplier / 1000`, với `itemSpeedMultiplier = itemSpeedPermille × heroSpeedPermille / 1000` (`itemSpeedPermille` ở mục 6.3, `SPEED_MODIFIER`). Mỗi phép chia làm tròn xuống.
   - **Bước 3 — Kích hoạt Món Sẵn Sàng:** Các món có `progress >= cooldownMs` kích hoạt theo thứ tự `(y, x)`:
     - Kiểm tra Stamina → nếu thiếu: chỉ phát `OutOfStamina` (không phát `ItemTriggered`, không tăng bộ đếm kích hoạt của món, không trừ Stamina), lùi `progress -= 500ms`; món tự thử lại khi `progress` lại đạt `cooldownMs`.
     - Kiểm tra Độ chính xác (`100% + 5%*Luck - 5%*Blind`, sàn `20%`) → nếu trượt: phát `AttackResolved` với `isMissed: true`, `isCrit: false`, `rawDamage: 0` (không có event `AttackMissed` riêng, N1).
     - **`rawDamage`:** sát thương rút trong khoảng của món cộng mọi bonus phẳng (`DAMAGE_BONUS` qua ô `★`/Đá Quý và `EMPOWER`), trước Crit `×1.5` và trước `Divine Shield`/`Block`.
     - Tính Crit (`3%*Luck + itemCritBonus`, `rawDamage × 1.5` làm tròn xuống, rồi `INCOMING_CRIT_REDUCTION`) → `ON_HIT_TAKEN` của bên bị đánh (`REDUCE_INCOMING_DAMAGE`) → trừ `Divine Shield` → trừ `Block` (trừ phần bị `ignoreBlockPermille` bỏ qua) → trừ `HP` → kích hoạt `Vampirism` rồi `Thorns`. Công thức từng bước ở mục 6.3. Effect `ON_HIT`, kể cả của Đá Quý cạnh Vũ khí, chạy theo thứ tự D1 bên dưới.
     - **Hiệu ứng kèm đòn:** Hiệu ứng lên địch đi kèm đòn đánh là `ON_HIT`. Ví dụ: Dép Tổ Ong (`20%` gây `1 Blind`), Pop Cat Phun Lửa (`3 Burn`), Dép Tổ Ong Lửa Thiêng (`3 Burn`, đốt `2 Block`). Hiệu ứng kèm đòn chỉ chạy khi đòn trúng. Đòn trượt (`isMissed: true`) bỏ qua mọi effect `ON_HIT` của món đó. Hiệu ứng lên bản thân (nhận Block, Luck, hồi HP/Stamina, Haste "mỗi đòn") là `ON_COOLDOWN`. Hiệu ứng `ON_COOLDOWN` chạy mỗi lần món kích hoạt, dù đòn trúng hay trượt. Mô tả ghi rõ "đánh trúng" (ví dụ El Gato) vẫn là `ON_HIT`.
   - **Bước 4 — Status Ticks:**
     - `t % 15 == 0`: Xử lý `BURN` (gây dmg lên Block/HP, giảm `1` stack).
     - `t % 20 == 0` (hoặc `t % 15 == 0` nếu bên gây độc có Subclass *Abyssal Cry*): Xử lý `POISON` (xuyên Block, giữ nguyên stack).
     - `t % 20 == 0`: Xử lý `REGEN` (hồi HP, giảm bởi `BURN`, giữ nguyên stack).
   - **Bước 5 — Fatigue (`t >= fatigue.startTick`, số lấy từ `catalog/rules.json`; khởi điểm `180`, tức `18.0s`):**
     - Ở mọi tick `t >= fatigue.startTick` có `(t - fatigue.startTick) mod 10 = 0` (cứ `10 ticks` = `1.0s`), cả 2 Hero chịu sát thương **Fatigue xuyên Block** tăng dần: `1, 2, 3, 4...` (`(t - fatigue.startTick) / 10 + 1`, giảm 50% nếu có Subclass *Fatigue Monarch*). Trigger `ON_FATIGUE_START` chạy ở tick `fatigue.startTick`.
   - **Bước 6 — Kiểm tra Kết thúc:**
     - Nếu 1 Hero về `0 HP` → kiểm tra hồi sinh (`Keyboard Cat` / `Gigachad Tối Thượng`). Nếu vẫn `0 HP` → kết thúc trận (`winner` = `LEFT` / `RIGHT` / `DRAW`).

**Thứ tự xử lý trong 1 tick (D1, bắt buộc cho engine và Replay):**
- **Bên đi trước:** Bên thắng tung xu ở Tick `0` luôn xử lý trước trong Bước 3 ở **mọi** tick; trong mỗi bên, các món quét theo `(y, x)` của anchor.
- **Tối đa 1 lần/tick:** Với mỗi món, trigger `ON_COOLDOWN` (và `EVERY_MS`) kích hoạt tối đa **1 lần** mỗi tick, kể cả khi `HASTE` cao; `ON_HIT_TAKEN` chạy theo từng đòn nhận vào (có thể nhiều lần trong 1 tick). Phần dư được giữ: `progress -= cooldownMs` (không reset về `0`).
- **Thứ tự event trong 1 lần kích hoạt:** `ItemTriggered` trước, sau đó event của từng action theo đúng thứ tự action khai báo trong catalog. Effect của chính món chạy trước; effect mà món khác cấp qua ô `★` chạy sau, theo `(y, x)` anchor của món nguồn, mỗi effect giữ thứ tự action trong catalog của món nguồn.
- **Status:** Bên đi trước chạy đủ `BURN → POISON → REGEN` của mình (theo chu kỳ ở Bước 4), rồi mới tới bên kia. Áp cả khi nhiều status trùng tick (ví dụ `t = 60`, hoặc `BURN` và `POISON` cùng chu kỳ `15` với *Abyssal Cry*).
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
- `ItemTriggered(tick, side, itemInstanceId, itemCode, targetSide, triggeredStarCount, milliStaminaAfter)` *(`targetSide` = bên địch nếu effect được kích hoạt có ít nhất 1 action nhắm địch (`DAMAGE`, `APPLY_STATUS`, `DESTROY_ENEMY_BLOCK`, `DRAIN_ENEMY_STAMINA`, `FREEZE_ITEM`, `FREEZE_STAMINA`, `STEAL_STATUS`, `CLEANSE` với `from: ENEMY`), ngược lại = `side`; món vừa nhắm địch vừa tự buff lấy bên địch. `triggeredStarCount` `0..8` = số liên kết Sao từ món kích hoạt: số món đích khác nhau nằm trên các ô `★` đang sáng của nó, món lớn chạm nhiều ô `★` chỉ tính 1 (mục 2.2); bằng số liên kết của món trong ma trận Ô Sao ở Tick `0` và số mà `STAR_TARGET_COUNT_AT_LEAST` đếm. `milliStaminaAfter` = Stamina của Hero `side` lúc phát event: với `ON_COOLDOWN` là sau khi trả Stamina (mục 6.3); trigger khác không tốn Stamina nên là Stamina đang có)*
- `AttackResolved(tick, side, itemInstanceId, rawDamage, isCrit, isMissed, divineShieldBroken, blockAbsorbed, hpLost, vampirismHealed, thornsReflected, thornsBlockAbsorbed, thornsHpLost)` *(`side` = bên tấn công; `blockAbsorbed`, `hpLost` trừ ở bên bị đánh; `vampirismHealed`, `thornsBlockAbsorbed`, `thornsHpLost` tính ở bên tấn công)*
- `OutOfStamina(tick, side, itemInstanceId, milliStamina)` *(`milliStamina` = Stamina của Hero lúc kiểm tra, luôn nhỏ hơn `staminaCostMilli` của món)*
- `StatusChanged(tick, side, statusType, delta, newTotal, sourceItemId?)` *(phát khi `GAIN_STATUS`, `APPLY_STATUS`, khi `BURN` giảm `1` stack sau mỗi lần tick (ngay sau `StatusTicked` tương ứng), khi `CLEANSE` xóa stack và khi `DESTROY_ENEMY_BLOCK` trừ Block. Không phát khi `delta` bằng `0` (ví dụ `APPLY_STATUS` bị chặn hết). Không phát khi Block bị đòn hoặc `BURN` trừ; phần đó đã nằm trong `AttackResolved.blockAbsorbed` / `StatusTicked.blockAbsorbed`)*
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

### 6.3. Effect DSL trong trận (bộ MVP)
Mục này chốt cách engine chạy các Trigger, Condition và Action mà 26 món và 7 Túi ở Phụ lục A dùng. `SHOP_START`, `SHOP_END`, `SHOP_ROLL`, `GOLD` và `ON_SALE_CHANCE_BONUS` không chạy trong trận; thời điểm chạy ở Shop Phase nằm ở mục 2.5.

**Nguồn và thứ tự quét:**
- Nguồn effect là món và Túi đang nằm trong lưới. Mỗi bên quét nguồn theo `(y, x)` anchor; Túi đứng trước món khi trùng anchor. Thứ tự này dùng ở Tick `0`, Bước 3 và mọi chỗ nhiều nguồn cùng phản ứng.
- Một món **thuộc** Túi phủ ô anchor của nó (dùng cho `BAG_CONTENTS` và `BAG_ITEM_COUNT_AT_LEAST`).
- Effect có `starTag` được cấp 1 lần cho mỗi món đích mang tag đó (A2); các món đích theo `(y, x)` anchor.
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

**Chuỗi đòn `DAMAGE`:**
1. Rút `accuracy → crit → damage` (mục 6.1). Trượt: phát `AttackResolved` với `isMissed: true` và dừng.
2. `rawDamage` = sát thương rút + tổng `DAMAGE_BONUS` của món + `EMPOWER` (chỉ món `WEAPON`/`CAT`).
3. Crit: `d = floor(floor(rawDamage × 1500 / 1000) × (1000 − critReduction) / 1000)`, với `critReduction` = tổng `INCOMING_CRIT_REDUCTION` của bên bị đánh, kẹp `[0, 1000]`. Không Crit: `d = rawDamage`.
4. `ON_HIT_TAKEN` của bên bị đánh; `d = max(0, d − tổng REDUCE_INCOMING_DAMAGE đã chạy)`.
5. `Divine Shield` (D5) xét trên `d`.
6. `usableBlock = floor(Block × (1000 − ignoreBlockPermille) / 1000)`, `blockAbsorbed = min(d, usableBlock)`, phần còn lại trừ HP (sàn `0`). Block bị bỏ qua giữ nguyên.
7. `VAMPIRISM` rồi `THORNS` (mục 4).
8. Thứ tự event: event `ON_HIT_TAKEN` → `AttackResolved` → `ON_BLOCK_DEPLETED_FIRST` → effect tiếp theo của lần kích hoạt (gồm `ON_HIT`).

| Action | Luật |
| :--- | :--- |
| `DAMAGE` | Chuỗi đòn ở trên. |
| `GAIN_STATUS` | Cộng stack cho Hero mình, phát `StatusChanged`. Không bị giảm hay chặn. |
| `APPLY_STATUS` | Stack gửi sang địch thành `floor(stacks × (1000 − R) / 1000)`, với `R` = tổng `REDUCE_INCOMING_STATUS` của địch cho status đó, kẹp `[0, 1000]`. Phần còn lại trừ vào quỹ `NEGATE_INCOMING_STATUS` của địch theo thứ tự quét, rồi mới cộng. `StatusChanged` ghi phần thực cộng. |
| `HEAL` | Hồi Hero mình: giảm bởi `BURN`, chặn ở Max HP, `0` khi Hero ở `0 HP`. Phát `HeroHealed`. |
| `STAMINA` | Cộng Stamina Hero mình, trần `5000`, không nhân tốc độ. Phát `StaminaChanged` khi giá trị đổi. |
| `DRAIN_ENEMY_STAMINA` | Trừ `min(milliStamina, Stamina địch)`. Phát `StaminaChanged` cho địch khi phần trừ `> 0`. |
| `DESTROY_ENEMY_BLOCK` | Trừ `min(amount, Block địch)`, phát `StatusChanged(BLOCK, −phần trừ)` có `sourceItemId`. Không tính vào `blockAbsorbed`. |
| `CLEANSE` | Lặp `count` lượt: liệt kê status thuộc `kind` đang có stack trên Hero `from` theo thứ tự `StatusType`, rút 1 lần `SeededRng` lấy chỉ số `draw mod n`, xóa hết stack của status đó (`StatusChanged`). Hết status thì dừng, không rút. `ALL` xóa tất cả theo thứ tự `StatusType`, không rút. `BUFF` = `HASTE, EMPOWER, REGEN, LUCK, VAMPIRISM, THORNS`; `DEBUFF` = `POISON, BURN, BLIND, COLD`; `BLOCK` không thuộc loại nào. |
| `SPEED_MODIFIER` | `itemSpeedPermille = 1000 +` tổng permille của mọi `SPEED_MODIFIER` cục bộ áp lên món (ô `★`, Túi chứa món, Food Combo A3), cộng tuyến tính. `perStarMatch` nhân với số liên kết Sao của món nguồn. Chỉ tác dụng lên món có `cooldownMs`; không ảnh hưởng hồi Stamina và `EVERY_MS`. |
| `DAMAGE_BONUS` | Cộng phẳng vào `rawDamage` của mọi action `DAMAGE` của món đích, không xét tag. `PASSIVE` có hiệu lực từ Tick `0`; trigger khác cộng dồn từ lúc chạy tới hết trận. Không phát event. `EMPOWER` khác ở chỗ là status toàn Hero và chỉ áp cho món `WEAPON`/`CAT`. |
| `STAR_EFFECT_AMPLIFY` | Món đích nhân từng giá trị `amount` / `stacks` / `permille` / `milliStamina` nó nhận từ món khác qua ô `★` (action nhắm `STAR_TARGETS`, effect `starTag`) với `(1000 + A) / 1000`, làm tròn xuống từng giá trị; `A` = tổng permille các nguồn áp lên món. Không áp cho `perStarMatch` trên `THIS_ITEM`, Food Combo và hiệu ứng Túi. |
| `INCOMING_CRIT_REDUCTION` | Bước 3 của chuỗi đòn. Không đổi tỉ lệ Crit. |
| `REDUCE_INCOMING_DAMAGE` | Chỉ dưới `ON_HIT_TAKEN`, bước 4 của chuỗi đòn. |
| `NEGATE_INCOMING_STATUS` | Mỗi nguồn có quỹ `stacks` cho cả trận, dùng chung cho các status liệt kê (xem `APPLY_STATUS`). |
| `REDUCE_INCOMING_STATUS` | Xem `APPLY_STATUS`. |

| Condition | Luật |
| :--- | :--- |
| `CHANCE` | 1 lần rút, đạt khi `draw mod 1000 < permille`. |
| `EVERY_NTH_TRIGGER` | `count` = số lần trigger của effect đã bắn cho món (món nguồn, hoặc món đích nếu có `starTag`), tính cả lần này và không phụ thuộc condition khác; đạt khi `count mod n = 0`. Với `ON_COOLDOWN`, `count` là số `ItemTriggered` của món. |
| `STAR_TARGET_COUNT_AT_LEAST` | Số liên kết Sao của món, bằng `triggeredStarCount`. |
| `BAG_ITEM_COUNT_AT_LEAST` | Số món thuộc Túi. |

**Thứ tự rút `SeededRng`:** Sau tung xu chỉ có 3 loại lần rút: 3 lần cho mỗi đòn đã qua kiểm tra Stamina, 1 lần cho mỗi `CHANCE` được xét, và 1 lần cho mỗi lượt `CLEANSE` còn status để chọn. Thứ tự rút theo thứ tự xử lý ở trên. Ví dụ, `CHANCE` của `ON_HIT_TAKEN` rút sau 3 lần rút của đòn và trước `CHANCE` của `ON_HIT` bên tấn công.

---

## Phần 7: Giao diện Angular 21, Quy chuẩn Đồ họa & Kiến trúc Kỹ thuật

### 7.1. Màn hình Chơi chính Angular 21 (Backpack Battles UX)
- **HUD Top Bar:** Tim (`icon-heart`, `5/5`), Cúp (`icon-trophy`, `0/10` hoặc `Survival 11–18`), Round, Class & Subclass badge, Vàng hiện có (`icon-gold`) kèm chip thu nhập Round (`base` / `interest` / `streak` từ `RunState.economy.lastIncome`, mục 1.2), nút `1x / 2x / 4x`, nút **Skip**, nút Âm thanh (SFX), nút **Công thức (Recipe Book)**, và nút **Toàn màn hình** ở đầu phải thanh.
  - **Công thức (Recipe Book):** mở bảng giấy da liệt kê mọi công thức của `catalog/recipes.json` (6 ở v0.1, 26 từ Phase 5), mỗi dòng gồm món chính + món phụ → món đích kèm tên. Chỉ mở được ở Shop Phase, không mở được ở Battle. Đóng bằng nút Đóng, `Esc` hoặc click ra ngoài bảng. Bảng chỉ đọc catalog, không đổi state Run.
  - **Toàn màn hình:** nút `data-testid="fullscreen-button"` bật / tắt chế độ toàn màn hình của trình duyệt, `aria-pressed` theo trạng thái hiện tại. Không đổi state Run.
- **Center Dual-Arena:**
  - **Shop Phase:**
    - **Balo Lưới 2D (`7×9`):** Kéo thả mượt (*optimistic UI*), xoay 90° (`R` / chuột phải), hiện bóng hình khối (xanh = đặt được, đỏ = vướng), ô Sao `★` sáng vàng tức thời khi khớp loại, **tia nối Recipe (Xanh/Vàng)** kèm nút khóa ghép.
    - **Live Build Stats Bar:** Hiển thị `DPS ước tính`, `Stamina tiêu thụ / giây` và `Stamina hồi / giây` từ `RunState.buildStats`, mỗi số hiện tối đa 1 chữ số thập phân. `battle-engine` tính tĩnh từ layout trong lưới (ô Sao, Túi, Food Combo), bỏ qua status, Crit và độ chính xác; frontend chỉ hiển thị, không tính lại luật tốc độ.
      - Mỗi món có `cooldownMs`: `itemSpeedPermille` lấy từ các `SPEED_MODIFIER` `PASSIVE` đúng như Tick `0` (mục 6.3), tốc độ Hero `1000`. `progressPerTick = floor(100 × itemSpeedPermille / 1000)` (Bước 2, mục 6.1). Quy đổi lượng `q` mỗi lần kích hoạt sang mỗi giây: `rate(q) = floor(q × progressPerTick × 10 / cooldownMs)`.
      - `dpsMilli = Σ rate(d)` trên các món, với `d` = tổng `(min + max) × 500 + bonus × 1000` trên các action `DAMAGE` của effect `ON_COOLDOWN` không có condition, `bonus` = tổng `DAMAGE_BONUS` `PASSIVE` áp lên món.
      - `staminaUseMilliPerSec = Σ rate(staminaCostMilli)` trên các món.
      - `staminaRegenMilliPerSec = 1000 + Σ rate(milliStamina)` của action `STAMINA` trong effect `ON_COOLDOWN` không có condition `+ Σ floor(milliStamina × 1000 / intervalMs)` của action `STAMINA` trong effect `EVERY_MS` không có condition, trên mọi món và Túi trong lưới. `1000` là hồi cơ bản `100` milli-stamina mỗi tick (Bước 1).
      - Thanh Stamina chuyển đỏ khi `staminaUseMilliPerSec > staminaRegenMilliPerSec`.
      - Ví dụ: Pop Cat đứng một mình cho `dpsMilli = rate(4000) = floor(4000 × 100 × 10 / 2000) = 2000`; thêm 1 Đồ ăn ở ô `★` đưa `itemSpeedPermille` lên `1100` và `dpsMilli` lên `2200`.
    - **Storage Box (Bên cạnh):** Khu cất đồ tạm ngoài Balo.
  - **Battle Phase:**
    - **Bố cục face-off (Q5 (a), kiểu Backpack Battles):** Màn Battle chỉ vẽ ô mở (ô Túi) của mỗi Balo, không có khung lưới tối rỗng, Balo trái và phải trên nền `arena-bg.png` `1280×720` hiển thị `1:1` trong khung `1280×720` canh giữa, phần viewport ngoài khung là `page-bg-tile` (mục 7.1.1 "UI kit"). Ô `64px` (sprite `1:1` như Shop) khi bounding box ô mở của cả hai Balo vừa nửa của mình ở vùng trên; không vừa thì cả hai lùi thẳng về `32px` (downscale đúng `1:2`). Hai bên luôn cùng cỡ ô nên màn luôn vừa trọn `1280×720`.
      - Dải giữa cao `52px` trong khung `frame-well`: nút `Open Log` (icon log-book), Round / Cúp / Tim, nút tốc độ `1x / 2x / 4x / Skip`.
      - Nửa dưới: 2 nhân vật Class ở 2 mép ngoài quay mặt vào nhau. Mỗi nhân vật là ảnh tĩnh `assets/sprites/heroes/<CLASS>.png` hiển thị `160×240` ở `1:1` với `image-rendering: pixelated`; nhân vật bên phải lật ngang bằng CSS. Nhân vật thở idle bằng CSS animation chu kỳ khoảng `1200ms`, timing `steps()`, `translate` / `scale` theo số pixel nguyên. Nhịp thở chạy theo thời gian thực, không nhân theo `1x / 2x / 4x` và không đi qua `BattleReplayScheduler` vì nó không phải timing replay; không timer JS, không `effect()` (N3). Icon Class `assets/sprites/<CLASS>.png` chỉ dùng ở màn chọn Class và màn kết thúc. Giữa 2 nhân vật là 2 Hero panel `frame-parchment` rộng tối đa `430px`, mỗi panel có `ribbon-banner` ghi tên Hero kèm kiếm chéo, hiện Health, Stamina (và Block), và 2 hàng icon status Buffs và Debuffs, mỗi icon kèm số stack. Màn ghi loại đối thủ (`GHOST` / `BOT`) và Class của nó. Mỗi thanh ghi số hiện tại. Giá trị lấy theo "State Hero trong Replay" (mục 6.2).
      - Chia Buff/Debuff theo luật `CLEANSE` (mục 6.3): Buffs = `HASTE, EMPOWER, REGEN, LUCK, VAMPIRISM, THORNS`; Debuffs = `POISON, BURN, BLIND, COLD`. `BLOCK` hiện bằng số Block, không có icon.
    - Mỗi món trong Balo có **vòng/lớp phủ Cooldown** chạy mượt theo `BattleReplayScheduler`, giật nảy khi kích hoạt, bắn đạn/pháo hoa/laser sang Hero địch, số damage bật nảy.
    - **Vòng Cooldown:** Chỉ món có `cooldownMs` có vòng. Mốc của món là các tick có `ItemTriggered` hoặc `OutOfStamina` của món đó. Giữa 2 mốc liên tiếp, tỉ lệ vòng = số tick đã chạy / số tick của khoảng, đi từ `0` tại mốc trước lên đầy tại mốc sau. Khoảng đầu tính từ Tick `0`. Sau mốc cuối, vòng dùng lại độ dài khoảng ngay trước và kẹp ở đầy. Tick nằm trong khoảng `ItemFrozen` (`t < untilTick`) không được đếm, nên vòng đứng yên khi món bị đóng băng. Món không có mốc nào thì không có vòng. Vòng không đổi hợp đồng: client chỉ đọc event, không tính lại luật tốc độ.
    - **Số damage và dấu hiệu:** Mỗi `AttackResolved` không trượt bật số `blockAbsorbed + hpLost` trên Hero bị đánh. Đòn trượt (`isMissed: true`) hiện dấu trượt; `OutOfStamina` hiện dấu hết Stamina trên món. Mỗi `AttackResolved` có `isCrit: true` gây Crit flash, hitstop `60ms` và screen shake.
    - **Nhịp phát:** `1x` = `100ms` thời gian thực mỗi tick, `2x` = `50ms`, `4x` = `25ms`. Mọi event của tick `t` hiện khi đồng hồ phát tới `t`. Mỗi `AttackResolved` có `isCrit: true` ở tick `t` giữ đồng hồ đứng ở `t` thêm `60ms` thời gian thực, cố định ở mọi tốc độ. Đổi tốc độ giữ nguyên tick hiện tại. **Skip** nhảy thẳng tới state của `BattleEnded` (`leftFinal` / `rightFinal`), bỏ hitstop và hiệu ứng của các tick bị bỏ qua. Đồng hồ phát và mọi timing chạy qua `BattleReplayScheduler` (N3).
    - **Game Feel Battle (chỉ hình ảnh, không đổi luật):** Luật chung của lớp FX và `prefers-reduced-motion` ở mục 7.1.1 "Game Feel & Micro-interaction".
      - Mỗi `ItemTriggered` có action `DAMAGE`: món mà `DAMAGE` có `delivery: MELEE` (catalog, `catalog/schema/effect.schema.json`) lấy đà lùi `4px` ra xa đối thủ trong 1 tick, lao `12px` về phía đối thủ trong 1 tick, về chỗ trong 2 tick; `delivery: RANGED` bắn đạn `ui/fx-projectile.png` theo đường cong tới Hero panel đối thủ trong 3 tick. Món không có `DAMAGE` giữ cú nảy khi kích hoạt.
      - Hero trúng đòn chớp trắng 1 tick (CSS `filter`, không blur), bị đẩy lùi `6px` ra xa phía tấn công rồi về chỗ trong 2 tick, tia `ui/fx-impact.png` hiện ở chỗ trúng.
      - Thanh HP trễ: thanh nhạt vẽ sau thanh đỏ, giá trị là HP lớn nhất trong 6 tick gần nhất; ở Ended và Skip bằng HP thật.
      - Số damage có cỡ chữ tăng theo damage từ `×1.0` tới tối đa `×1.4`, màu theo loại: mất HP đỏ, chỉ trừ Block xanh dương, hồi máu xanh lá bay lên. Crit: số `×1.6`, màu ember kèm `!`, bật có vượt đà; rung màn theo trauma `= min(1, 4 × damage / maxHp)`, độ lệch `round(8 × trauma²)` px nguyên, giảm về `0` trong 4 tick.
      - Món gây status hoặc hồi máu chớp viền đúng tick của event.
      - FX là hàm thuần của (tick của event, tick hiện tại, ms elapsed của `BattleReplayScheduler`), render qua `computed()`; trong `app/arena/` không timer, không `effect()`, không Web Animations API (N3). Thời lượng FX tính bằng tick nên co giãn theo `1x / 2x / 4x`. Hitstop giữ đúng `60ms` thời gian thực mỗi Crit như "Nhịp phát". Skip và Ended gỡ mọi FX tạm; `leftFinal` / `rightFinal` và frame replay không đổi.
    - **Post-Battle Combat Log:** Biểu đồ ngang thống kê từng món gây bao nhiêu dmg / tạo bao nhiêu Block / hồi bao nhiêu HP, lấy nguyên `damageDealt`, `blockGained`, `hpHealed` của `summary.left` và `summary.right` theo thứ tự trong `summary`.
    - **Overlay Auto-Craft:** Hiện sau Combat Log khi `crafted` không rỗng. Mỗi dòng ghi tên món đích (`name` trong catalog của `resultItemCode`) và nơi đặt theo `placedIn` (`GRID` = Balo, `STORAGE` = Storage Box).
    - **Sau trận:** Luồng màn hình từ FIGHT tới Shop Round mới, Victory hoặc Game Over nằm ở `docs/STATECHART.md` mục 5.
    - **Màn kết thúc trước Phase 5:** Victory modal không có nút Survival (`docs/STATECHART.md` mục 1). Victory modal và Game Over summary cùng ghi Round, Cúp, Tim, Class lấy từ `RunState`, và cùng có nút "Run mới" về màn chọn Class.
- **Shop Dock (Phía dưới):** 5 ô Shop (hiện badge `-50% SALE`, nút **Reserve** khóa ô), khu vực **Bán đồ (Sell)** hiện giá hoàn 50%, nút **Roll** (`2g`, hoặc "Miễn phí" kèm số `shop.freeRolls` khi `freeRolls > 0`, mục 1.2) và nút **FIGHT!**.

### 7.2. Quy chuẩn Đồ họa 0 đồng (`tools/pixelize.py`)
- Ảnh gốc sinh từ AI lưu vào `raw-assets/` (gitignored), chạy `tools/pixelize.py` xuất ra `frontend/public/assets/sprites/`.
- Tự động scale theo đúng kích thước ô lưới `64px/ô` (`1×1 → 64×64`, `1×2 → 64×128`, `2×1 → 128×64`, `2×2 → 128×128`, `1×3 → 64×192`, `4×3 → 256×192`) bằng **`BOX`** với premultiplied alpha (tránh ám viền từ pixel trong suốt), xóa nền `rembg`, ép bảng màu **Endesga 32**, viền đen `1px`.
- Angular render bằng `image-rendering: pixelated;`.
- UI kit (nền màn, khung, ribbon, ô Túi, ô khóa, nút, thẻ Shop, badge giảm giá, ô Bán, icon, con trỏ) không đi qua `pixelize.py`: `shop-bg.png` và `arena-bg.png` do user vẽ tay; khung, `ribbon-banner`, `page-bg-tile`, ô Túi, `cell-locked`, nút `btn-{fight,gold,wood,blue}-{idle,hover,pressed}` và `btn-disabled`, thẻ Shop `card-<rarity>`, `badge-sale`, ô Bán `sell-zone` / `sell-zone-active` và icon HUD `icon-gold`, `icon-heart`, `icon-trophy`, `icon-craft` và con trỏ `cursor-default`, `cursor-grab` vẽ bằng code trong `tools/build_ui_kit.py`; 13 file 7Soul1 (2 icon + 11 icon status) giữ CC0 (mục 7.1.1 "UI kit").
- Ảnh nhân vật Class `frontend/public/assets/sprites/heroes/<CLASS>.png` (`160×240`) do user vẽ tay và không đi qua `pixelize.py`.
- Ảnh Chợ Cóc (Phase 5): 2 lớp nền `ui/market/market-bg-{far,mid}.png` (`1312×736`) và 9 ảnh Người bán `ui/market/shopkeeper-<mood>.png` (`192×192`) sinh bằng Google Gemini theo yêu cầu của user. Ảnh gốc lưu `raw-assets/market/` (gitignored), chuẩn hóa bằng chế độ ảnh UI của `tools/pixelize.py` (đúng khung, Endesga 32, alpha `0`/`255`), user duyệt từng file trước khi commit.

### 7.3. Kiến trúc Backend, 4 Chốt chặn Lauren Tan & An toàn Tài khoản Kiro
- **Cấu trúc Monorepo:**
  - `AGENTS.md` (<80 dòng — quy tắc làm việc cho AI agents).
  - `docs/GDD.md`, `docs/STATECHART.md`, `docs/API_CONTRACT.yaml` (sinh TypeScript DTO cho Angular), `docs/FEATURE_MAP.md`.
  - `catalog/` (Data-Driven JSON/YAML cho 80 món đồ, 26 công thức, 4 Class & 12 Subclass).
  - `tools/pixelize.py` (pipeline chuẩn hóa pixel art Endesga 32).
  - `backend/battle-engine`: Pure Java 21 (zero Spring/JPA, fixed-point integer math).
  - `backend/game-server`: Spring Boot 4, PostgreSQL + Flyway, Redis + Redisson (Distributed Lock cho Shop/Grid API: `tryLock` không chờ theo `runId`, tranh chấp trả `409 RUN_LOCKED`; Ghost Matchmaking cache + Bot Fallback). Bản ghi Idempotency nằm trong bảng Postgres, ghi cùng transaction DB với mutation.
  - Phase 6: Kafka + Prometheus/Grafana dựng **Meta Winrate Dashboard** (Winrate theo Class, Subclass, Crafted Item).
  - `frontend`: Angular 21 (Standalone, Signals, OnPush, Tailwind CSS).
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
- **Visual Direction (Chống phong cách SaaS mặc định):** Cozy Retro Pixel / Bàn gỗ ấm (`#1F1712`), ô Balo mở (`#3A2A1E`), ô khóa gỗ tối tương phản thấp (`cell-locked.png`, Endesga `#181425` / `#3e2731`) hiển thị trong mờ để `shop-bg` lộ qua, viền sắc `2px` (`rounded-sm`), phân màu viền theo 6 Rarity (`COMMON` xám, `RARE` xanh lam, `EPIC` tím, `LEGENDARY` cam vàng, `GODLY` đỏ, `UNIQUE` ngọc/vàng kim) ở thẻ Shop và Tooltip.
- **Typography hỗ trợ tiếng Việt:** `VT323` (`@fontsource/vt323`, subset `vietnamese`) cho tiêu đề, HUD, nút và số damage + `Be Vietnam Pro` cho chữ thân (mô tả tooltip).
- **Cơ chế Kéo–Thả–Xoay (CẤM HTML5 Native Drag & CDK Drag):**
  - Bắt buộc xây bằng **Pointer Events (`pointerdown/move/up`)** trên CSS Grid cố định (`64px/ô`) + Floating Layer bám chuột để hỗ trợ xoay `90°` tức thì bằng phím `R` hoặc **chuột phải** (có `preventDefault()` chặn context menu).
  - Tách riêng chế độ kéo **Túi (`Bag Mode`)** để tránh kéo nhầm Túi khi đang xếp đồ; khi thả đồ đè lên đúng 1 món thì **Auto-Swap** (nhấc món cũ lên tay), đè ≥ 2 món hoặc ra ngoài ô mở thì **Snap-back**.
- **Phân tầng 4 Layers của Balo:** `L1` Lưới `7×9` & ô Túi (`pocket-tile` khi Bag Mode tắt) → `L2` Sprite đồ & lớp phủ Cooldown → `L3` SVG Overlay (Ô Sao `★` xám/vàng + Tia nối Recipe Xanh/Vàng + nút Lock) → `L4` Ghost Preview xanh/đỏ, rồi món đang kéo vẽ trên Ghost (sprite món cầm không bị nhuộm màu), rồi Tooltip + VFX/Damage số.
- **Sprite trên lưới `64px`:** Ô lưới `64px`. Sprite xuất ở `64px/ô` (mục 7.2) và hiển thị `1:1` ở màn Shop, không scale, với `image-rendering: pixelated` (màn Battle xem mục 7.1). Lưới `9×7` rộng `576×448px`. Mọi món trong `catalog/` (26 món, gồm 6 món ghép) và mọi Túi đều có sprite `<CODE>.png`; khối màu kèm tên của Phase 3 bị bỏ. Món vẽ bằng sprite, xoay theo `rotation` của món. Món đặt trong lưới Balo (Shop và Battle) không có khung Rarity; sprite có bóng đổ pixel cứng (blur `0`) trên da Túi.
- **Túi theo Bag Mode:** Bag Mode tắt thì lưới không vẽ sprite Túi dưới món; mỗi ô mở của Túi là 1 `pocket-tile` phẳng (biến thể theo `classPool` của Túi) kèm viền Túi. Sprite Túi đầy đủ `<CODE>.png` chỉ vẽ khi Bag Mode bật, cho Túi đang cầm (L4), và ở ảnh thu nhỏ Shop / Storage Box. Đường chỉ của `pocket-tile` có tương phản thấp. Đường lưới `7×9` chỉ hiện rõ khi Bag Mode bật hoặc khi đang kéo Túi.
- **Cảm giác app game:** Toàn app đặt `user-select: none` và `-webkit-user-drag: none`; không có thanh cuộn ở `1280×720` và `1440×900`. Con trỏ pixel `ui/cursor-default.png` (hotspot `0 0`) và `ui/cursor-grab.png` (hotspot `15 18`), cả hai `32×32`.
- **UI kit:** Nền màn, khung, ribbon tên, ô Túi, ô khóa, nút, thẻ Shop, badge giảm giá, ô Bán, icon HUD, icon log-book và kiếm chéo, 11 icon status dùng ảnh chất liệu thật, không dùng khối CSS phẳng. File nằm trong `frontend/public/assets/ui/`, chỉ dùng màu Endesga 32, render `image-rendering: pixelated`, ghi nguồn và licence trong `frontend/public/assets/ui/LICENSES.md`.
  - **User vẽ tay:** `shop-bg.png` (nền màn Shop) và `arena-bg.png` (nền màn Battle, Combat Log, Auto-Craft, Victory, Game Over), `1280×720`, hiển thị `1:1` trong khung `1280×720` canh giữa. `tools/build_ui_kit.py` không ghi đè 2 file này.
  - **Vẽ bằng code trong `tools/build_ui_kit.py`:** khung 9-slice qua CSS `border-image` `frame-wood.png`, `frame-parchment.png` (Hero panel, Combat Log, Tooltip, modal Victory / Game Over), `frame-well.png`; `ribbon-banner.png` (ribbon tên, 3-slice); nền lặp `page-bg-tile.png` cho phần viewport ngoài khung `1280×720`; `pocket-tile.png` (Túi có `classPool` `ALL`) và `pocket-tile-{CHAOS,RICH,EMO,TECH}.png` (Túi Class, viền và đường chỉ nhuộm màu Class); `cell-locked.png` (ô lưới bị khóa); nút 9-slice `btn-{fight,gold,wood,blue}-{idle,hover,pressed}.png` và `btn-disabled.png`; thẻ Shop theo Rarity `card-<rarity>.png`, hiển thị `144×112`; `badge-sale.png` (chữ `-50% SALE` là HTML); ô Bán `sell-zone.png` và `sell-zone-active.png` (khi món đang cầm đè lên); icon HUD `icon-gold.png`, `icon-heart.png`, `icon-trophy.png`, `icon-craft.png`; con trỏ `cursor-default.png` và `cursor-grab.png`.
  - **CC0:** 13 file từ pack 7Soul1 "496 pixel art icons" trên OpenGameArt, dựng bằng `tools/build_ui_kit.py` và đổi màu về Endesga 32: `icon-log-book.png`, `icon-crossed-swords.png` và `status/<StatusType>.png` `32×32` cho đủ 11 giá trị `StatusType`.
  - `tools/tests/test_ui_kit.py` kiểm mọi pixel thuộc Endesga 32, mọi `StatusType` có icon `32×32`, mọi asset có 1 dòng trong `LICENSES.md`.
- **Game Feel & Micro-interaction (chỉ hình ảnh; không đổi luật game, D1–D5, A1–A3, N1–N3):**
  - **Lớp FX:** Hiệu ứng làm bằng DOM, CSS và Web Animations API (không Canvas, không WebGL), nằm trong lớp FX có `pointer-events: none`. Không hiệu ứng nào chặn input, state, HTTP hay bước test; không code nào chờ animation xong. Chỉ animate `transform`, `opacity` và `filter` không blur, độ lệch pixel nguyên, màu Endesga 32, giữ `image-rendering: pixelated`; tối đa `24` node FX sống cùng lúc. Micro-interaction Shop ngoài `app/arena/` dùng CSS transition / keyframes hoặc `element.animate()` gọi từ event handler; FX màn Battle theo mục 7.1 "Game Feel Battle". `ui/fx-projectile.png` và `ui/fx-impact.png` vẽ bằng code trong `tools/build_ui_kit.py`.
  - **Xu bay:** Mua, Bán và thưởng cuối Round bay tối đa `5` đồng `ui/icon-gold.png` theo Bézier bậc 2, mỗi đồng `450ms ± 50`, so le `40ms`. Mua: `min(price, 5)` đồng từ icon vàng HUD tới thẻ vừa mua. Bán thành công: `min(refund, 5)` đồng từ ô Bán về icon vàng. Shop mở sau trận với vàng tăng: `min(số vàng tăng, 5)` đồng từ giữa Dock về icon vàng. Sau mỗi lượt số vàng nảy `1 → 1.25 → 1` trong `160ms` và chạy tới giá trị mới trong `≤ 400ms`; `data-value` mang giá trị server ngay.
  - **Kéo / thả / xoay:** Món đang cầm scale `1.07` (cho phép `1.06–1.08`), bóng cứng `drop-shadow(0 4px 0 <màu tối Endesga 32>)`, nghiêng theo vận tốc con trỏ trong `±8°` (số độ nguyên), về `0°` trong `150ms` khi con trỏ dừng. Thả hợp lệ: squash `1.12×0.88 → 0.94×1.06 → 1×1` trong `180ms`. Thả sai hoặc Snap-back: rung ngang `3px × 2` trong `≤ 200ms`. Xoay: tween `90°` trong `120ms`, vượt đà khoảng `6°`; ghost và state xoay đổi ngay.
  - **`★` và Recipe:** Ô `★` sáng nhịp `steps()` chu kỳ khoảng `600ms`; tia Recipe mới vẽ dần bằng `stroke-dashoffset` trong `200ms`.
  - **Shop:** Hover thẻ Shop nhấc `4px`, nghiêng về phía con trỏ trong `±4°`. Roll: 5 thẻ cũ rơi ra (`+24px`, opacity `0`, `120ms`), 5 thẻ mới bật vào (từ `16px`, scale `0.9 → 1` có vượt đà, `180ms`), so le `40ms` từ trái sang phải; thẻ mới kéo được ngay.
  - **Auto-Craft:** Shop mở sau trận và `crafted` khác rỗng: bóng 2 nguyên liệu ở anchor trước trận chớp trắng `2 × 60ms`, trượt tới anchor món kết quả trong `250ms`, tia `ui/fx-impact.png` hiện, món kết quả bật `0 → 1.15 → 1` trong `200ms`; tổng `≤ 800ms`. Lưới hiện state server từ frame đầu.
  - **Không khí Shop:** Lớp phủ `pointer-events: none` gồm vignette bậc, đèn nhấp nháy nhẹ và tối đa `8` hạt bụi vàng, làm bằng DOM / CSS (không Canvas).
  - **Chuyển cảnh:** Màn tối khoảng `250ms` khi chuyển Shop ↔ Battle, không chặn input hay state.
  - **`prefers-reduced-motion: reduce`:** Không xu bay, nghiêng, rung, lunge, đẩy lùi, so le hay squash; tắt lớp Không khí Shop và bỏ Chuyển cảnh; state đổi hiện ngay. Highlight tĩnh (`★` sáng, viền chớp) giữ nguyên.
- **Đầy đủ luồng Màn hình & Modal:** (1) Màn chọn 1/4 Class khởi đầu; (2) Màn chơi chính Shop/Battle kèm **Rich Hover Tooltip** khung `frame-parchment` khi hover món ở Balo, Storage Box và thẻ Shop (đủ thông tin món từ catalog: tên, Rarity, tag, giá, footprint `W×H`, `cooldownMs` và `staminaCostMilli` khi món có, ô `★` và tag nhận, 1 dòng mỗi effect, `X/Y ★ active`, và dòng công thức "Ghép với … → …" / "Ghép từ … + …" theo `catalog/recipes.json`); (3) Overlay báo kết quả Auto-Craft sau trận; (4) Modal chọn 1/3 Subclass ở Round 5; (5) Modal Victory 10 Cúp (Dừng / Survival 11–18) & Game Over Summary.

---

## Phụ lục A: Bộ MVP Phase 2 (D4)

Phase 2 chỉ nạp vào `catalog/` đúng bộ dưới đây. 60 món còn lại thuộc Phase 5.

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

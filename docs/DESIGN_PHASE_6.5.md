# MeowMeta — Thiết kế Cân bằng, Kinh tế, Mở rộng Polyomino & Discovery UX (Phase 6.5)

> **Vai trò tài liệu:** Bản đặc tả hệ thống đầu vào cho 4 ticket thực thi tại [`docs/tickets/phase-6.5.md`](./tickets/phase-6.5.md). Mọi số liệu được kiểm toán trực tiếp trên `catalog/`, `backend/battle-engine/`, `backend/game-server/` và `frontend/src/app/` cuối Phase 6.
>
> **Quyết định đã chốt (User duyệt 1 lượt):**
> - **1A — Lãi suất:** Bỏ Lãi suất chung (`cap = 0` cho `CHAOS`/`EMO`/`TECH`); biến Lãi suất thành đặc quyền của `RICH` (`+1g / 10g`, `classCap: { "RICH": 3 }`).
> - **2A — `BLIND` & `COLD`:** Mỗi lần địch đánh **Trượt (`isMissed: true`)** khi có `BLIND > 0` sẽ tiêu hao `1` stack `BLIND` (`StatusChanged(BLIND, -1)`); `HASTE` và `COLD` chỉ tác động **tốc độ Cooldown** (tách hoàn toàn khỏi hồi Stamina).
> - **3A — Sổ Công Thức Tự Khám Phá (Ẩn tiến bộ):** Với công thức chưa khám phá, nếu đang sở hữu 1 nguyên liệu trong Balo/Sọt thì hiện đúng nguyên liệu đó + `??? → ???`; chưa sở hữu món nào thì hiện `??? + ??? → ???`.
> - **4A — Liên Kết Giáp (Armor Interlock):** Để dành sang Phase 7.5 để giữ Phase 6.5 tinh gọn, tập trung vào cân bằng lõi.
> - **5A — Giá Roll leo thang & Flyway `V8`:** Thêm cột `paid_shop_rolls` (Flyway `V8__paid_shop_rolls.sql`) để lượt Roll miễn phí từ chuỗi 3 thua không làm tăng giá lượt Roll trả phí đầu tiên (`0g → 2g → 3g → 4g → 5g → 6g`).
> - **Mở rộng kho đồ Polyomino:** Bổ sung **12 món hình khối phi chữ nhật mới** (`8` món gốc `shopEligible: true` + `4` món ghép mới, nâng kho đồ từ **80 → 92 món cốt lõi**, **26 → 30 công thức**, giữ **12 Thánh Vật**).

---

## 1. Chẩn đoán 6 Vấn đề Gốc từ Playtest Phase 6

| # | Triệu chứng Playtest | Nguyên nhân gốc xác minh từ code & catalog |
| :-: | :--- | :--- |
| 1 | Lạm phát vàng (`> 50g` dư cuối trận) | Thu nhập rộng (`base = 6 + min(r, 5)` = `188g`, Lãi `+1g / 5g` chạm trần `+3g` chỉ ở `15g`, `RICH` chạm `+5g` + Vali + Beluga + Heo Đất = `333g IN` vs `~194g OUT`), giá Roll phẳng `2g`, và `FOUR_LEAF_CLOVER` cộng On Sale không có trần (`1000‰ = 100%` trong `ShopRoller.java`). |
| 2 | Ngập `LEGENDARY`/`GODLY` & Túi ra lệch nhịp | Trước mở rộng, pool `shopEligible: true` của `CHAOS`/`RICH`/`EMO` chỉ có **1** `LEGENDARY` (`HOLY_CONICAL_HAT`) và **1** `GODLY` (`GIGACHAD_CAT`), nhưng bảng Round 12–18 gán `25% LEGENDARY` + `13% GODLY` mỗi ô → xác suất gặp Nón Lá đạt **`77.5%`/lượt** và Gigachad đạt **`55.3%`/lượt**. Túi bị gộp chung bucket `COMMON`/`RARE` khiến tỉ lệ Túi rơi từ `1.1/lượt` (R1) xuống `0.24/lượt` (R14). |
| 3 | Giao tranh cuối trận nổ `< 5 giây` & rối màn hình | (1) `Speed.java` cho `MAX_SPEED = 3000` (`3×`) nhân với `itemSpeed` không trần → tốc thực `5×–8×`; (2) `HeroState.regenerateStamina()` lấy `Speed.of(statuses)` khiến `HASTE` đẩy hồi Stamina lên `3.0/s`, vô hiệu hóa van tiết lưu; (3) nhiều món sát thương lớn tốn `0 Stamina`; (4) đường cong HP tuyến tính `90 + 11(r - 1)` quá thấp ở Round 15 (`244 HP` vs `~80–100 DPS` người chơi = `2.8–4.0s`). |
| 4 | Lệch 80 món & `TECH` thắng 3–0 ở Round 15 | `BELUGA` (`COMMON`, `1×1`, `0 Sta`) đạt `3.29 DPS/ô` — cao nhất toàn game — nhưng ghép lên `TYCOON_BELUGA` lại thành `0 DPS`; `GODFATHER_MAFIA_CAT` mất nội tại `+2 dmg / 10g`; `FROST_POP_CAT` mất cả `4 ★`; `KEYBOARD_WARRIOR` phản `6` dmg `cannotMiss` trên **mọi đòn**; `SMUDGE_CAT` đòi địch `≥ 5 Debuff` dù `RICH` có `0` món Debuff; `TECH` snowball với `ELECTRIC_FEATHER_DUSTER`, `ROYAL_PEARL_COFFEE`, `MIND_HACK_HUH_CAT`. |
| 5 | Lưới Sao rối & Ghép đồ quá lộ | `backpack-grid.html` bật toàn bộ sao của cả bàn cờ khi kéo bất kỳ món nào và không hiện sao khi hover; `star-solver.ts` tô vàng cả 2 ô sao khi 1 món `2×2` chạm 2 sao của cùng nguồn dù `StarSolver.java` chỉ tính `1` liên kết. `recipe-book-rows.ts` và `tooltip-view.ts` hiện tên thật nguyên liệu của công thức chưa khám phá. |
| 6 | Màn kết quả Cúp/Tim bật quá gấp | `arena-screen.ts` mở `RoundResult` ngay tick cuối (`0ms` chờ sau đòn kết liễu); `round-result.ts` bắn banner (`0ms`), Cúp/Tim (`200ms`), Xu (`300ms`) và nút Tiếp tục (`0ms`) chồng lên nhau. |

---

## 2. Kiểm toán 80 Món Hiện Có, Bảng Tinh Chỉnh & Mở rộng 12 Món Polyomino (80 → 92 Món)

### 2.1. Ma trận Vai trò & Stamina trên Kho 80 Món Hiện Tại
Cơ cấu cuối Phase 6: `8` Túi (ngoài `STARTER_BACKPACK`) + `46` Món gốc (`shopEligible: true`) + `26` Món ghép = **80 món cốt lõi** (`+ 1 STARTER_BACKPACK + 12 Relic` = `84` mục `items.json`, `9` mục `bags.json`).

| Nhóm / Class | Số món | Sát thương trực tiếp (`DAMAGE`) | DoT (`BURN`/`POISON`) | Phòng thủ / Giáp / Counter | Hồi phục (`HEAL`/`REGEN`/`VAMP`) | Buff / Hỗ trợ / Stamina | Debuff / Khắc chế | Kinh tế |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| **Món gốc (`BASE`)** | 46 | 13 | 7 | 19 | 14 | 25 | 13 | 3 |
| **Món ghép (`CRAFT`)** | 26 | **14 (54%)** | **9 (35%)** | 10 | 7 | 15 | 14 | 1 |
| **Tổng 72 món (phi Relic)** | 72 | 27 | 16 | 29 | 21 | 40 | 27 | 4 |
| **12 Subclass Relic** | 12 | 3 | 1 | 5 | 2 | 8 | 3 | 0 |
| — Pool `ALL` | 29 | 11 | 5 | 15 | 9 | 14 | 11 | 0 |
| — Pool `CHAOS` | 14 | 8 | 5 | 2 | **0** | 10 | 8 | 0 |
| — Pool `RICH` | 8 | 4 | **0** | 6 | **0** | 6 | **0** | 4 |
| — Pool `EMO` | 10 | 2 | 6 | 4 | 8 | 1 | 6 | 0 |
| — Pool `TECH` | 11 | 2 | **0** | 2 | 4 | 9 | 2 | 0 |

### 2.2. Bảng Tinh Chỉnh Chi Tiết trên 80 Món & 12 Relic Sẵn Có

| Món (`ItemCode`) | Trước (Phase 6) | **Chốt Phase 6.5** | Lý do |
| :--- | :--- | :--- | :--- |
| **`BELUGA`** (`COMMON`, `1c`, `5g`) | `10–13` dmg / `3.5s`, `0 Sta` (`3.29 DPS/ô`), `+2 Luck`, `+3 Block`, `SHOP_END +1g` | **`5–7` dmg / `3.2s`**, **`staminaCostMilli: 500`** (`1.88 DPS/ô`), giữ `+2 Luck`, `+3 Block`, `SHOP_END +1g` | Hạ DPS/ô cao nhất game trên món `COMMON` `1×1`; buộc đi qua van Stamina. |
| **`TYCOON_BELUGA`** (`EPIC`, `2c`, `9g`) | `0` dmg, không CD; `SHOP_START +3g`, `BATTLE_START 4 Luck, 10 Block`, `tags: [CAT]` | **`tags: [CAT, WEAPON]`**, **`cd: 3000`**, **`sta: 600`**: `ON_COOLDOWN` **`9–12` dmg (`MELEE`) + `3 Luck` + `6 Block`**, `SHOP_START +2g` | Sửa lỗi ghép lên yếu hơn món gốc; hạ vàng sinh thêm `+3g → +2g` chống lạm phát. |
| **`GODFATHER_MAFIA_CAT`** (`GODLY`, `4c`, `15g`) | `12–16` dmg / `2.8s`, `1.0 Sta`, `24 Block`, `5 Luck`, miễn `BLIND` | **`10–14` dmg / `2.8s`**, **`sta: 1100`**, **khôi phục `PASSIVE: DAMAGE_BONUS(+2 / 10g held)`**, giữ `24 Block`, `5 Luck`, miễn `BLIND` | Giữ trọn bản sắc tích vàng của `MAFIA_CAT` (ở `30g` đạt `16–20` dmg). |
| **`FROST_POP_CAT`** (`EPIC`, `2c`, `8g`) | `5–7` dmg / `1.9s`, `0.8 Sta`, `4 Cold`, `FreezeStamina 500ms`, `0 ★` | **Khôi phục `4 ★` (`FOOD`)** cùng `PASSIVE: SPEED_MODIFIER(+100 perStarMatch)`, `COLD 4 → 3`, `FreezeStamina 500 → 700ms` | Không làm hỏng bàn Food-star của `POP_CAT` khi ghép nhánh Băng. |
| **`SMUDGE_CAT`** (`RARE`, `2c`, `6g`) | `5–7` dmg / `2.6s`, `0.8 Sta`; nếu địch `≥ 5 Debuff` → `+2 Thorns` | Giữ `5–7` dmg / `2.6s`, `0.8 Sta`; thêm **`ON_HIT: DESTROY_ENEMY_BLOCK(5)`** và đổi điều kiện `+2 Thorns` sang **`ENEMY_HAS_STATUS(BLOCK ≥ 1)`** | Xóa điều kiện chết vì `RICH` không có món Debuff; tạo vai trò khắc chế Giáp. |
| **`KEYBOARD_WARRIOR`** (`LEGENDARY`, `2c`, `11g`) | `7–10` dmg / `2.0s`, `0.6 Sta`; `ON_HIT_TAKEN` phản `6` dmg `cannotMiss` **mọi đòn** | `cd: 2200`, `sta: 700`; thêm **`conditions: [{ type: "EVERY_NTH_TRIGGER", n: 2 }]`** cho `ON_HIT_TAKEN` | Chặn phản đòn miễn phí ăn `EMPOWER`/`VAMPIRISM`/`CRIT` liên hoàn khi gặp build tốc độ cao. |
| **`NYAN_CAT`** (`LEGENDARY`, `2c`, `11g`) | `5` dmg + `2 Haste + 2 Luck + 2 Regen` / `2.2s`, `0 Sta` | **`cd: 2600`**, **`sta: 500`**, `HASTE 2 → 1` (giữ `5` dmg, `2 Luck`, `2 Regen`) | Chặn sát thương ăn `EMPOWER` ở `0 Sta` và kìm tốc độ tích Haste. |
| **`GALAXY_NYAN_CAT`** (`GODLY`, `4c`, `20g`) | `10` dmg + `3 Haste + 3 Luck + 3 Regen + 2 Empower + 6 Heal` / `2.0s`, `0 Sta` | **`cd: 2400`**, **`sta: 800`**, `HASTE 3 → 2`, `EMPOWER 2 → 1`, `REGEN 3 → 2` (giữ `10` dmg, `3 Luck`, `6 Heal`) | Đưa súng laser late-game của `TECH` về đúng van Stamina & tốc độ. |
| **`DJ_BONGO_CAT`** (`LEGENDARY`, `4c`, `14g`) | `5` dmg + `2 Empower + 2 Blind` / `2.2s`, `0 Sta`, `+20%` speed `8 ★` | **`cd: 2600`**, **`sta: 600`**, `EMPOWER 2 → 1` (giữ `5` dmg, `2 Blind`, `+20%` speed `8 ★`) | Chặn tự bơm `EMPOWER` + đánh `0 Sta`. |
| **`COSMIC_MAXWELL_CAT`** (`GODLY`, `4c`, `14g`) | `5 Burn` / `2.2s`, `+25%` speed `8 ★`, `AT_MS 8000ms: 20 dmg`, `tags: [CAT, WEAPON]` | `cd: 2600`, `BURN 5 → 4`, `SPD +250 → +200`, `AT_MS 10000ms: 20 dmg`, **`tags: [CAT]`** | Kéo đỉnh bùng nổ về giữa trận (10s), đồng bộ tags với `MAXWELL_CAT`. |
| **`ELECTRIC_FEATHER_DUSTER`** (`EPIC`, `2c`, `10g`) | `5–6` dmg / `1.2s`, `0.5 Sta`, `+1 Haste` **mọi đòn** | **`cd: 1400`**, **`sta: 700`**, thêm **`EVERY_NTH_TRIGGER: 2`** cho `+1 Haste` | Xóa vòng lặp tự tích Haste vô hạn của `TECH` ở Round 15. |
| **`ROYAL_PEARL_COFFEE`** (`LEGENDARY`, `2c`, `11g`) | `+2.0 Sta`, `4 HP`, `+3 Haste`, `1 Regen` / `3.0s` | **`cd: 3400`**, `STAMINA 2000 → 1400`, `HASTE 3 → 2` (giữ `4 HP`, `1 Regen`) | 1 món đồ uống không thể tự gánh Stamina cho cả 4 vũ khí. |
| **`FULLSTACK_DEV_CAT`** (`LEGENDARY`, `2c`, `13g`) | `RETRIGGER 2` + `+1.2 Sta` + `+2 Haste` / `2.4s` | **`cd: 3000`**, `STAMINA 1200 → 800`, `HASTE 2 → 1` (giữ `RETRIGGER 2`) | Giữ bản sắc kích hoạt kép mà không kiêm máy bơm Stamina/Haste. |
| **`HUH_CAT`** (`COMMON`, `1c`) & **`MIND_HACK_HUH_CAT`** (`EPIC`, `1c`, `7g`) | Base: `2 Blind, 2 Cold, Cleanse 1` / `3.2s`. Crafted: `4 Blind, 3 Cold, Cleanse 2, 6 Block` / `2.6s` | Base: **`cd: 3600`**, `BLIND 1`, `COLD 1`, `CLEANSE 1`. Crafted: **`cd: 3200`**, `BLIND 3`, `COLD 2`, `CLEANSE 1`, `BLOCK 4` | Cân lại giá trị vượt khung của món `1×1` và giảm áp lực xóa sạch Buff liên tục. |
| **`VAMPIRE_EL_GATO`** (`LEGENDARY`, `2c`, `13g`) | `10–13` dmg / `1.9s`, `0.9 Sta`, `ON_COOLDOWN +3 VAMP` | **`8–11` dmg / `2.1s`**, **`sta: 1100`**, chuyển `+2 VAMP` sang **`ON_HIT`** (cùng `BURN 2`; thêm vào `GDD_DANH_TRUNG_DAMAGE_ITEMS`) | Hạ DPS/ô (`3.03 → 2.26`) và mở khắc chế bằng `BLIND`. |
| **`LEGENDARY_SANDAL`** (`EPIC`, `2c`, `9g`) | `6–9` dmg / `1.4s`, `0.7 Sta`, `cannotMiss`, `2 Blind` | **`6–8` dmg / `1.7s`**, **`sta: 900`** (giữ `cannotMiss`, `2 Blind`) | Giữ vai trò khắc chế `BLIND` nhưng không vượt trần DPS `EPIC`. |
| **`GIGACHAD_CAT`** (`14g`) & **`SUPREME_GIGACHAD_CAT`** (`26g`) | Base: `14–18` / `2.5s`, `1.5 Sta`, `4 Emp, 12 Blk`. Supreme: `22–28` / `2.2s`, `1.2 Sta`, `6 Emp, 20 Blk` | Base: `12–15` / `2.6s`, `1.5 Sta`, `3 Emp, 14 Blk`. Supreme: **`18–24` / `2.5s`**, **`sta: 1600`**, `5 Emp, 24 Blk`, giữ `REVIVE` | Sửa lỗi bản Supreme tốn ít Stamina hơn bản gốc; ngăn 3-shot trong 4s. |
| **`PIGGY_BANK`** (`COMMON`, `2c`, `4g`) | `SHOP_START +1g` + `+1g` khi `≥ 2 ★` | Giữ `+1g` nền; vàng thứ 2 nâng lên **`STAR_TARGET_COUNT_AT_LEAST: 3`** | Đòi hỏi đầu tư xếp hình 3 món bao quanh mới nhận `+2g`/round. |
| **3 Subclass Relic (`DRIFT_KING`, `OVERCLOCKER`, `MECHA_FORGER`)** | `DRIFT_KING`: `3` dmg / `3s`; `OVERCLOCKER`: `+20%` spd, `12` dmg; `MECHA_FORGER`: `+35%` dmg/Blk, `20` Blk | `DRIFT_KING`: **`2` dmg**, `3.5s`; `OVERCLOCKER`: **`+15%` spd**, **`10` dmg**; `MECHA_FORGER`: **`+25%` dmg/Blk**, **`16` Blk** | Cân bằng sức mạnh giữa 12 Relic và chấm dứt ưu thế áp đảo của `TECH` ở Round 15. |
| **Buff 8 món Phòng thủ & Khắc chế** | Block/giảm sát thương hiện quá mỏng ở late-game | `MOTORBIKE_HELMET`: Block `12→16`, Anti-Crit `20→25%`; `CARDBOARD_ARMOR`: Block `16→20`, Thorns `3→4`; `SPIKED_HELMET`: Block `28→34`, Thorns `4→5`, Anti-Crit `35→40%`; `POT_LID_SHIELD`: proc `35→40%`, giảm `5→6`, hút Sta `400→500`; `FROST_POT_LID_SHIELD`: proc `45→50%`, giảm `8→9`, Cold `3→2`, hút Sta `600→700`; `HOLY_CONICAL_HAT`: Block `20→26`; `IMMORTAL_CONICAL_HAT`: Block `30→38`, Heal `15→22`; `BODY_PILLOW`: Block `8→10`, mỗi `4s` `+4` | Kéo dài TTK late-game, tăng giá trị phản đòn/hút Stamina/chống Crit. |

---

### 2.3. Mở rộng 12 Món Polyomino Phi Chữ Nhật Mới (80 → 92 Món, 26 → 30 Công Thức)

Mục tiêu kép của 12 món mới:
1. **Tăng chiều sâu xếp hình 2D:** Khai thác trực tiếp engine polyomino tổng quát (`Polyomino.java` / `polyomino.ts` đã hỗ trợ sẵn 4-connected bất kỳ) với đầy đủ **6 hình khối mới**: **L-3 (góc tam giác 3 ô)**, **T-4 (chữ T)**, **Z-4 / S-4 (chữ Z)**, **L-4 (chữ L dài)**, **U-5 (chữ U / móng ngựa)** và **Plus `+` (dấu cộng 5 ô)**. Mọi hình đều đặt ô Sao `★` ngay vào **hốc lõm hình học** để tạo khoảnh khắc *"nhét khít vào hốc"* cực đã tay!
2. **Lấp triệt để lỗ hổng Pool Rarity × Class:** Đưa `LEGENDARY` của `CHAOS`/`RICH`/`EMO` từ `1 → 2` món, `GODLY` của mọi Class từ `1 → 2` món, `EPIC` của `TECH` từ `2 → 4` món, đồng thời bổ sung đồ **Phòng thủ / Hỗ trợ / Hồi máu** cho các Class đang thiếu.

> **Ràng buộc Catalog:** 12 món mới được chèn **trước 12 Subclass Relic** trong `catalog/items.json` (giữ bất biến Relic là 12 phần tử cuối). Mọi món dùng 100% Action DSL sẵn có (`catalog/schema/effect.schema.json`), đã kiểm chứng **0 đụng độ `fx`**, tuân thủ `material` bắt buộc cho `CAT`/`FOOD`, `result.price == primary.price + secondary.price`, và `ON_HIT` cho rider lên địch.

#### A. 8 Món Gốc Mới (`shopEligible: true`)

| # | Mã (`ItemCode`) & Tên Việt | Hình khối & Ô (`cells`, bbox) | Class / Rarity / Giá / Material / Tags | CD / Sta | Cơ chế, Ô Sao `★` & `fx` chốt |
| :-: | :--- | :--- | :--- | :-: | :--- |
| 81 | **`BOOMERANG_SANDAL`**<br>*Dép Lào Boomerang* | **L-3 (Góc tam giác, 3 ô)**<br>`[(0,0),(1,0),(0,1)]`<br>bbox `2×2` (`128×128`) | `ALL` · `RARE` · `6g`<br>`LEATHER` · `[WEAPON]` | `2.4s` / `0.9` | `ON_COOLDOWN`: `5–7` dmg (`RANGED`); `ON_HIT` (`35%`): `1 Blind` + `1 Cold`. **1 `★` góc lõm `(1,1)`** (`WEAPON`/`CAT`): `+15%` Crit (`CRIT_BONUS 150`).<br>`fx`: `THROW · #f77622 · MEDIUM · TRIANGLE 520Hz 140ms` |
| 82 | **`BANH_CHUNG_TRIO`**<br>*Mâm Bánh Chưng Dưa Hành* | **L-3 (Góc tam giác, 3 ô)**<br>`[(0,0),(0,1),(1,1)]`<br>bbox `2×2` (`128×128`) | `ALL` · `RARE` · `6g`<br>`FOOD` · `[FOOD]` | `4.2s` / `0` | `ON_COOLDOWN`: Hồi `6 HP`, `+5 Block`, `+0.7 Sta` (`700`). **1 `★` góc lõm `(1,0)`** (`CAT`/`WEAPON`): giảm `15%` tiêu hao Stamina (`STAMINA_COST_REDUCTION 150`).<br>`fx`: `SPARKLE · #3e8948 · LARGE · SINE 460Hz 160ms` |
| 83 | **`CAT_TREE_TOWER`**<br>*Trụ Cào Móng Chữ T* | **T-4 (Chữ T, 4 ô)**<br>`[(0,0),(1,0),(2,0),(1,1)]`<br>bbox `3×2` (`192×128`) | `EMO` · **`LEGENDARY`** · `11g`<br>`WOOD` · `[ACCESSORY, ARMOR]` | `—` | `BATTLE_START`: `+18 Block`; `EVERY_MS(3500)`: `+1 Regen`, `+3 Block`. **4 `★`** tại `(0,1),(2,1),(0,-1),(2,-1)` (`CAT`): `+15%` tốc độ (`SPEED_MODIFIER 150`) và `+2` sát thương (`DAMAGE_BONUS 2`).<br>`fx`: `SHIELD · #b86f50 · LARGE · TRIANGLE 210Hz 220ms` |
| 84 | **`STREET_BARRICADE_Z`**<br>*Rào Chắn Phố Đi Bộ* | **Z-4 (Chữ Z, 4 ô)**<br>`[(0,0),(1,0),(1,1),(2,1)]`<br>bbox `3×2` (`192×128`) | `RICH` · **`LEGENDARY`** · `11g`<br>`METAL` · `[ARMOR]` | `—` | `BATTLE_START`: `+24 Block`, `+3 Thorns`; `ON_HIT_TAKEN` (`meleeOnly`, `30%`): giảm `6` dmg + `+1 Thorns`. **2 `★` hốc lõm `(2,0),(0,1)`** (`ARMOR`/`ACCESSORY`): `+25%` Block tạo ra (`STATUS_GAIN_AMPLIFY BLOCK 250`).<br>`fx`: `SHIELD · #e4a672 · LARGE · SQUARE 170Hz 200ms` |
| 85 | **`OVERCLOCK_CIRCUIT_Z`**<br>*Bo Mạch Câu Dây Đồng* | **S-4 (Chữ Z ngược, 4 ô)**<br>`[(1,0),(2,0),(0,1),(1,1)]`<br>bbox `3×2` (`192×128`) | `TECH` · **`EPIC`** · `8g`<br>`METAL` · `[ACCESSORY]` | `—` | `EVERY_MS(4000)`: `+0.7 Sta` (`700`) + áp `1 Cold` lên địch. **4 `★`** tại `(0,0),(2,1),(1,-1),(1,2)` (`WEAPON`/`CAT`/`FOOD`): `+15%` tốc độ (`SPEED_MODIFIER 150`).<br>`fx`: `WAVE · #2ce8f5 · LARGE · SAWTOOTH 740Hz 150ms` |
| 86 | **`SCOOTER_EXHAUST_L`**<br>*Pô Độ Ống Khói Chữ L* | **L-4 (Chữ L dài, 4 ô)**<br>`[(0,0),(0,1),(0,2),(1,2)]`<br>bbox `2×3` (`128×192`) | `CHAOS` · **`LEGENDARY`** · `11g`<br>`METAL` · `[WEAPON]` | `2.5s` / `1.2` | `ON_COOLDOWN`: `9–12` dmg (`RANGED`, `visual: LASER`) + `+1 Haste`; `ON_HIT`: `3 Burn`. **2 `★` hốc lõm `(1,0),(1,1)`** (`WEAPON`/`CAT`): `+2` dmg (`DAMAGE_BONUS 2`) + `+10%` tốc độ (`SPEED_MODIFIER 100`).<br>`fx`: `SHOT · #f77622 · LARGE · NOISE 260Hz 210ms` |
| 87 | **`FORTUNE_CAT_SHRINE_U`**<br>*Khám Thờ Mèo Thần Tài* | **U-5 (Chữ U, 5 ô)**<br>`[(0,0),(2,0),(0,1),(1,1),(2,1)]`<br>bbox `3×2` (`192×128`) | `ALL` · **`EPIC`** · `9g`<br>`CERAMIC` · `[ACCESSORY]` | `—` | `BATTLE_START`: `+12 Block`, `+2 Luck`. **1 `★` lòng chữ U `(1,0)`** (`CAT`/`WEAPON`/`FOOD`/`ARMOR`/`ACCESSORY`/`GEM`): khuếch đại **`+40%` toàn bộ hiệu lực** (`EFFECT_AMPLIFY 400`) + **`+20%` tốc độ** (`SPEED_MODIFIER 200`) cho món nằm lọt lòng!<br>`fx`: `SPARKLE · #fee761 · LARGE · TRIANGLE 960Hz 190ms` |
| 88 | **`HOTPOT_FIVE_TOPPING_PLUS`**<br>*Nồi Lẩu Thái Siêu To* | **Plus `+` (Dấu cộng, 5 ô)**<br>`[(1,0),(0,1),(1,1),(2,1),(1,2)]`<br>bbox `3×3` (`192×192`) | `ALL` · **`GODLY`** · `14g`<br>`FOOD` · `[FOOD]` | `3.6s` / `0` | `ON_COOLDOWN`: Hồi `10 HP`, `+1.2 Sta` (`1200`), `+2 Regen`, `+2 Empower`, áp `2 Burn` lên địch. **4 `★` góc chéo `(0,0),(2,0),(0,2),(2,2)`** (`FOOD`/`CAT`/`WEAPON`): `+15%` tốc độ cho chính Nồi Lẩu mỗi sao khớp (`perStarMatch: true`) **VÀ** `+15%` tốc độ cho các món ở 4 góc.<br>`fx`: `BUBBLE · #e43b44 · LARGE · NOISE 420Hz 240ms` |

#### B. 4 Món Ghép Polyomino Mới (`shopEligible: false`, Công thức #27 → #30)

| # | Mã (`ItemCode`) & Tên Việt | Công thức (`Nguyên liệu 1 + Nguyên liệu 2`) | Hình khối & Ô (`cells`, bbox) | Class / Rarity / Giá / Material / Tags | CD / Sta | Cơ chế, Ô Sao `★` & `fx` chốt |
| :-: | :--- | :--- | :--- | :--- | :-: | :--- |
| 89 | **`DRAGON_BOOMERANG_SANDAL`**<br>*Dép Hồi Quy Thần Long* | `#27`: `BOOMERANG_SANDAL` (`6g`) + `TOPAZ_GEM` (`5g`) | **L-3 (3 ô)**<br>`[(0,0),(1,0),(0,1)]`<br>bbox `2×2` (`128×128`) | `ALL` · `EPIC` · `11g`<br>`LEATHER` · `[WEAPON]` | `2.0s` / `1.0` | `ON_COOLDOWN`: `8–11` dmg (`RANGED`, `cannotMiss`); `ON_HIT`: `2 Blind`, `1 Cold`. **1 `★` góc lõm `(1,1)`** (`WEAPON`/`CAT`): `+25%` Crit + `+15%` tốc độ.<br>`fx`: `THROW · #fee761 · LARGE · SAWTOOTH 680Hz 170ms` |
| 90 | **`TET_FEAST_PLATTER_T`**<br>*Mâm Cỗ Tết Đầy Đủ* | `#28`: `BANH_CHUNG_TRIO` (`6g`) + `SIZZLING_BANH_MI` (`6g`) | **T-4 (4 ô)**<br>`[(0,0),(1,0),(2,0),(1,1)]`<br>bbox `3×2` (`192×128`) | `ALL` · `LEGENDARY` · `12g`<br>`FOOD` · `[FOOD]` | `3.8s` / `0` | `ON_COOLDOWN`: Hồi `9 HP`, `+10 Block`, `+1.2 Sta` (`1200`), `+2 Empower`, `+1 Regen`. **2 `★` hốc lõm `(0,1),(2,1)`** (`CAT`/`WEAPON`): giảm `20%` tiêu hao Stamina + `+10%` tốc độ.<br>`fx`: `BURST · #63c74d · LARGE · TRIANGLE 580Hz 230ms` |
| 91 | **`NITRO_EXHAUST_BAZOOKA_L`**<br>*Đại Bác Pô Lửa Đua Đêm* | `#29`: `SCOOTER_EXHAUST_L` (`11g`) + `ENERGY_DRINK` (`5g`) | **L-4 (4 ô)**<br>`[(0,0),(0,1),(0,2),(1,2)]`<br>bbox `2×3` (`128×192`) | `CHAOS` · `GODLY` · `16g`<br>`METAL` · `[WEAPON]` | `2.3s` / `1.4` | `ON_COOLDOWN`: `13–17` dmg (`RANGED`, `ignoreBlock 40%`, `visual: LASER`) + `+2 Haste`; `ON_HIT`: `5 Burn`. **2 `★` hốc lõm `(1,0),(1,1)`** (`WEAPON`/`CAT`): `+3` dmg + `+20%` tốc độ.<br>`fx`: `BEAM · #ff0044 · LARGE · NOISE 190Hz 280ms` |
| 92 | **`ROYAL_GOLDEN_HOTPOT_PLUS`**<br>*Lẩu Cung Đình Thập Cẩm* | `#30`: `HOTPOT_FIVE_TOPPING_PLUS` (`14g`) + `BEEF_PHO` (`9g`) | **Plus `+` (5 ô)**<br>`[(1,0),(0,1),(1,1),(2,1),(1,2)]`<br>bbox `3×3` (`192×192`) | `ALL` · **`UNIQUE`** · `23g`<br>`FOOD` · `[FOOD]` | `3.2s` / `0` | `ON_COOLDOWN`: Hồi `16 HP`, `+1.8 Sta` (`1800`), `+3 Regen`, `+3 Empower`, `+2 Luck`, xóa `1` Debuff bản thân (`CLEANSE SELF DEBUFF 1`). **4 `★` góc chéo `(0,0),(2,0),(0,2),(2,2)`** (`FOOD`/`CAT`/`WEAPON`/`ARMOR`): `+20%` tốc độ cho chính Nồi Lẩu mỗi sao khớp (`perStarMatch: true`), `+20%` tốc độ cho cả 4 góc và `+2` dmg cho `WEAPON`/`CAT` ở 4 góc.<br>`fx`: `BUBBLE · #fee761 · LARGE · SINE 820Hz 260ms` |

---

## 3. Thiết kế lại Kinh tế & Tỉ lệ Roll (Gold In vs. Gold Out)

### 3.1. Pool `shopEligible: true` Mới sau khi Mở rộng 92 Món (`54` Món gốc + `4` Túi)

| Rarity | `ALL` (Món) | `CHAOS` | `RICH` | `EMO` | `TECH` | **Tổng Món / Class (`C / R / E / T`)** | Túi (`ALL`) |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: | :--- |
| `COMMON` | 7 | 2 | 3 | 2 | 1 | `9 / 10 / 9 / 8` | `3` (`LEATHER_POUCH`, `BELT_POUCH`, `LONG_BACKPACK`) |
| `RARE` | 10 | 3 | 2 | 3 | 4 | `13 / 12 / 13 / 14` | `1` (`HASTE_POUCH`) |
| `EPIC` | 3 | 3 | 1 | 1 | 1 | **`6 / 4 / 4 / 4`** | `0` |
| `LEGENDARY` | 1 | 1 | 1 | 1 | 2 | **`2 / 2 / 2 / 3`** | `0` |
| `GODLY` | 2 | 0 | 0 | 0 | 0 | **`2 / 2 / 2 / 2`** | `0` |

### 3.2. Luật Kinh tế Chốt (`catalog/rules.json`)

| Quy tắc | Trước (Phase 6) | **Chốt Phase 6.5** | Ghi chú triển khai |
| :--- | :--- | :--- | :--- |
| **Thu nhập nền (`economy.roundGold`)** | `6 + min(r, 5)` (`7g → 11g`, tổng 18R = `188g`) | **`6 + min(r, 4)`** (`7g, 8g, 9g, 10g…10g`, tổng 18R = `174g`) | Giữ Round 1 = `7g` (`F-01` không đổi). |
| **Lãi suất (`economy.interest`) — 1A** | `+1g / 5g`, trần `+3g` (`RICH` `+5g`) | **`goldPerStep: 10`, `cap: 0`, `classCap: { "RICH": 3 }`** | Chỉ `RICH` có lãi suất (tối đa `+3g` ở `30g`), khớp mốc `SHARK_TYCOON` (`45 Block` ở `30g`) & `MAFIA_CAT`/`GODFATHER_MAFIA_CAT`. |
| **Chuỗi (`streakGold` & `freeRoll`)** | `2–3`: `+1g`; `4+`: `+2g`; `3` thua: `+1` free roll | **Giữ nguyên** | Đảm bảo nhịp gỡ gạc mà không gây thừa tiền. |
| **Giá Roll leo thang (`economy.rollCost`) — 5A** | Phẳng `2g` | **`{ "base": 2, "step": 1, "cap": 6 }`** → `min(cap, base + paidShopRolls * step)` = **`2g, 3g, 4g, 5g, 6g`** | Reset `paidShopRolls = 0` khi vào Round mới; dùng `freeRolls` trừ `0g` và **không** tăng `paidShopRolls`. Lưu cột `paid_shop_rolls` qua Flyway `V8`. |
| **Trần On Sale (`shop.onSaleCapPermille`)** | `1000` (`100%`) | **`baseOnSalePermille: 100`, `onSaleCapPermille: 400`** (`40%`) | Chặn `FOUR_LEAF_CLOVER` đẩy On Sale lên `100%`. |

### 3.3. Bảng Dòng Tiền Dự Kiến (Round 1 → 18)
*Hồ sơ người chơi chuẩn: mua `8` Túi trong R1–R9 (`34g`), mua/nâng cấp đồ ròng `108g` (đã trừ bán lại `50%` và On Sale) cho bàn ~42–46 ô, Roll 0–1 lần/Round ở Early, 1–2 lần/Round ở Mid, 2 lần/Round ở Late:*

| Chỉ số (R1 → R18) | `Non-RICH` (Phase 6 — có lãi `15g`) | **`Non-RICH` (Phase 6.5)** | `RICH` (Phase 6) | **`RICH` (Phase 6.5 — build tích vàng)** |
| :--- | :-: | :-: | :-: | :-: |
| Tổng Base Gold | `188g` | `174g` | `188g` | `174g` |
| Tổng Lãi suất | `46g` | **`0g`** | `65g` | **`10g`** |
| Tổng Chuỗi + Đồ sinh vàng | `14g` | `14g` | `80g` (`14 + 66`) | `59g` (`14 + 45`) |
| **Tổng Gold IN** | `248g` | **`188g`** | `333g` | **`243g`** |
| **Tổng Gold OUT (Túi + Đồ + Roll)** | `186g` (`142 + 44`) | **`185g`** (`142 + 43`) | `194g` (`142 + 52`) | **`204g`** (`142 + 62`) |
| **Vàng dư Round 10 / Round 18** | `22g` / **`+62g`** | **`1–6g` / `+3–12g`** | `52g` / **`+139g`** | **`6–14g` / `+25–39g`** |

### 3.4. Thuật toán Roll Tách Riêng Balo/Túi & Bảng Xác Suất (Kiểm chứng Monte Carlo N = 15.000)

Mỗi ô không Reserve rút **4 lần cố định (`DRAWS_PER_SLOT = 4`)** từ `SeededRng(subSeed(1, round, shopRolls))`:
1. `kindDraw = rng.below(1000)` → nếu `< bagChancePermille(round)` **và** còn ít nhất 1 Túi ngoài tập loại trừ `E` → rút từ **Pool Túi**; ngược lại → rút từ **Pool Món**.
2. `rarityDraw` → rút theo trọng số các bucket còn trống của loại vừa chọn.
3. `codeDraw` → chọn mã thứ `draw mod m'` chưa thuộc `E` theo thứ tự catalog.
4. `saleDraw = rng.below(1000) < min(onSaleCapPermille, baseOnSalePermille + onSaleBonus)` kết hợp `onSaleEligible`.

| Bậc Round | `bagChancePermille` | Trọng số Túi (`COMMON : RARE`) | Món `COMMON` | Món `RARE` | Món `EPIC` | Món `LEGENDARY` | Món `GODLY` |
| :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| **1 – 2** | **`220`** (`22%`) | `90 : 10` | `82` | `18` | `0` | `0` | `0` |
| **3 – 4** | **`200`** (`20%`) | `80 : 20` | `58` | `34` | `8` | `0` | `0` |
| **5 – 7** | **`160`** (`16%`) | `70 : 30` | `40` | `38` | `19` | **`3`** | `0` |
| **8 – 11** | **`120`** (`12%`) | `60 : 40` | `26` | `35` | `29` | **`8`** | **`2`** |
| **12 – 18** | **`80`** (`8%`) | `55 : 45` | `16` | `30` | `36` | **`13`** | **`5`** |

**Kết quả đo trên Pool 92 món (5 ô/lượt, không trùng mã):**

| Round | Túi / lượt | `P(≥ 1 Túi)` | `P(≥ 1 LEGENDARY)` (`CHAOS` / `TECH`) | `P(≥ 1 GODLY)` (`CHAOS` / `TECH`) |
| :-: | :-: | :-: | :-: | :-: |
| **R1** | `1.10` | `71.0%` | `0.0%` / `0.0%` | `0.0%` / `0.0%` |
| **R3** | `1.00` | `67.5%` | `0.0%` / `0.0%` | `0.0%` / `0.0%` |
| **R6** | `0.80` | `58.2%` | **`11.7%`** / **`11.6%`** *(cũ `34.2%`)* | `0.0%` / `0.0%` |
| **R9** | `0.60` | `47.6%` | **`30.6%`** / **`30.7%`** *(cũ `61.5%`)* | **`8.2%`** / **`8.8%`** *(cũ `24.4%`)* |
| **R14** | `0.40` | `34.0%` | **`47.0%`** / **`47.4%`** *(cũ `77.5%`)* | **`20.9%`** / **`20.5%`** *(cũ `55.3%`)* |

---

## 4. Thiết kế lại Nhịp Trận Late-Game (Mục tiêu TTK 18–28s)

Tất cả công thức dùng **100% số nguyên fixed-point** (`battle-engine` giữ zero `float`/`double`, zero Spring/JPA, pass 6 `jqwik` properties):

1. **Đường cong Máu Hero 2 độ dốc (`HeroHpCurve` trong `catalog/rules.json`):**
   $$\text{MaxHP}(r) = \text{base} + \min(r - 1,\, \text{earlyRounds}) \times \text{earlyPerRound} + \max(0,\, r - 1 - \text{earlyRounds}) \times \text{latePerRound}$$
   - Tham số: `base = 90`, `earlyRounds = 4` (điểm gãy tại Round 5), `earlyPerRound = 12`, `latePerRound = 30`.
   - Mốc HP: **R1 `90`**, **R5 `138`**, **R8 `228`**, **R10 `288`**, **R15 `438`**, **R18 `528`**.
2. **Mốc Fatigue (`fatigue.startTick`):** Nâng từ `180` (`18.0s`) → **`210` (`21.0s`)**.
   - Từ tick `210` tới `600` có `40` lần Fatigue gây tổng `820` sát thương xuyên Giáp (`400` sau khi `FATIGUE_MONARCH` giảm `50%`), bảo đảm chấm dứt cả kèo siêu phòng thủ trước tick `600`.
3. **Tách `HASTE` & `COLD` khỏi Hồi Stamina (`Speed.java` & `HeroState.java` — 2A):**
   - Bước 1 hồi Stamina cộng cố định **`100` milli-stamina/tick (`1.0 / giây`)** khi không bị `StaminaFrozen`, hoàn toàn không nhân theo `HASTE`/`COLD`.
   - `HASTE` (`+2%`/stack) và `COLD` (`-2%`/stack) chỉ điều chỉnh tốc độ Cooldown → càng nhiều `HASTE`, vũ khí càng tiêu Stamina nhanh hơn, biến Stamina thành **van tiết lưu thực thụ** giới hạn số vũ khí chạy song song xuống `2–3` món chủ lực.
4. **Trần tốc độ kép (`Speed.java` & `BuildStats.java`):**
   - `heroSpeed = clamp(1000 + 20 * HASTE - 20 * COLD, 250, 1750)` (trần **`1.75×`** thay vì `3.0×`).
   - `combinedSpeed = clamp(itemSpeed * heroSpeed / 1000, 250, 2000)` (trần tổng **`2.0×`** cho mọi món). `BuildStats.java` dùng cùng trần `2000` để DPS & Thể lực ở Shop khớp engine.
5. **Phạt Hụt Stamina & Tiêu hao `BLIND` (2A):**
   - `ItemRuntime.OUT_OF_STAMINA_BACKOFF`: nâng từ `500ms` → **`700ms`**.
   - `AttackResolver` / `ActionHandlers`: khi đòn đánh `isMissed: true` và bên đánh có `BLIND > 0`, tiêu hao **`1` stack `BLIND`** và phát event `StatusChanged(side, BLIND, -1, newTotal, Optional.empty())`. Tạo cao trào *"trượt để xả Blind, đòn sau nổ Crit"* thay vì khóa mù vĩnh viễn.

---

## 5. Đặc tả UX: Sao Chọn Lọc, Ghép Đồ Tự Khám Phá & Staged Reveal Cúp/Tim

Tuân thủ tuyệt đối **`R1–R6`**, **`N3`** (chỉ `BattleReplayScheduler` điều khiển đồng hồ trong `app/arena/`), **`prefers-reduced-motion: reduce`**, font `VT323` và bảng màu **Endesga 32**.

### 5.1. Sao (`★`) Chọn Lọc & Đồng bộ Luật `1 Liên Kết / Nguồn`
- **Đồng bộ Star Idempotency trong `star-solver.ts`:** Thêm trạng thái `{ kind: 'DEDUPED'; target: InstanceId }`. Duyệt `starSlots` của từng `source` theo thứ tự catalog: ô sao đầu tiên chạm `target` hợp lệ → `LIT` (vàng `#feae34`); ô sao thứ 2 trở đi của cùng `source` chạm cùng `target` → `DEDUPED` (vẽ mờ viền chấm `#5a6988`, không tô vàng) → số sao vàng luôn bằng đúng số liên kết thật `active / N ★`.
- **Hiển thị chọn lọc theo `StarFocus` trong `backpack-view.ts` & `backpack-grid`:**
  - **Nghỉ (không hover, không cầm):** Hiện **`0` ô sao**.
  - **Hover 1 món đã đặt trong Balo (không ở Bag Mode):** Chỉ hiện:
    1. Các ô sao **của món đang hover** (`data-star-role="outgoing"`: `LIT` `#feae34`, `IDLE` nét đứt `#8b9bb4`, `DEDUPED` `#5a6988`).
    2. Các ô sao **từ món khác đang chiếu vào món đang hover** (`data-star-role="incoming"`, viền ngọc `#2ce8f5`).
  - **Đang cầm/kéo 1 món (từ Shop, Sọt hoặc Balo):** Chỉ hiện:
    1. Các ô sao **của món đang cầm** tại vị trí ghost hợp lệ trên lưới (`outgoing`).
    2. Các ô sao **trên các món đã đặt có `accepts` khớp ít nhất 1 tag của món đang cầm** (`incoming`: `#2ce8f5` khi chờ, sáng `#feae34` khi ghost đặt trúng vào ô đó).

### 5.2. Ghép Đồ Tự Khám Phá (3A — Ẩn Tiến Bộ + Tín Hiệu Khi Cầm)
- **Sổ Công Thức (`recipe-book-rows.ts`, `recipe-book.html`):**
  - Đã khám phá (`discovered.has(code)`): hiện đủ `Nguyên liệu 1 + Nguyên liệu 2 → Món đích`, xếp lên đầu nếu đang sở hữu nguyên liệu.
  - Chưa khám phá (`!discovered.has(code)`): nguyên liệu **đang sở hữu** trong Balo/Sọt hiện tên + sprite + nhãn `"đang có"`; nguyên liệu **chưa sở hữu** và món đích đều ẩn thành **`???`** với ô dấu hỏi pixel trung tính `#3a4466` (**không dùng silhouette sprite gốc** để tránh đoán hình). Công thức chưa có nguyên liệu nào hiện **`??? + ??? → ???`**.
- **Tín hiệu trực quan khi cầm vật phẩm (`craft-hint.ts`, `backpack-grid`, `storage-box`):**
  - Khi `HOLDING_ITEM` với mã `X`, tìm mọi món đối tác `Y` trong Balo/Sọt có công thức với `X`.
  - Gắn `data-craft-hint="undiscovered" | "discovered"` lên `Y`: vẽ viền cộng hưởng pixel trên lá sprite (giữ R1 phẳng tuyệt đối) màu **`#2ce8f5`** (chưa khám phá) hoặc **`#feae34`** (đã khám phá), nhịp `steps(2)` chu kỳ `600ms` (tĩnh khi `reduced-motion`), kèm huy hiệu `✦`.
  - Khi ghost của `X` nằm ở ô hợp lệ kề cạnh trực giao với `Y`: `L3` SVG vẽ ngay **tia dự kiến nét đứt** (`#2ce8f5` hoặc `#feae34`) nối tâm ghost tới tâm `Y` trước khi thả tay.
- **Tooltip & Dì Tư:**
  - `tooltip-view.ts`: công thức chưa khám phá **không hiện tên đối tác**, chỉ hiện 1 dòng `"✦ Có thể dung hợp (còn {n} công thức bí mật)"`. Công thức đã khám phá giữ `"Ghép với {partner} → {result}"`.
  - `shopkeeper-lines.vi.json`: `RECIPE_HINT.unnamed` chỉ gợi mở không nêu tên nguyên liệu; `ROLL_REFUSED` bỏ số cứng `"2 đồng"`.

### 5.3. Nhịp Hiện Kết Quả Cúp/Tim (Post-KO Hold + 4 Chặng Staged Reveal)
- **Stage 0 — Nhịp thở sau đòn kết liễu (`playback-clock.ts` — tuân thủ `N3` & `R4`):**
  - Thêm `postEndHoldMs = 700` vào `PlaybackTimeline` (`0` khi `reducedMotion` hoặc khi bấm **Skip**). Sau `lastTick`, đồng hồ giữ trạng thái `HOLDING_END` suốt `700ms` để thanh HP rút xong và người chơi thấy rõ kết cục trên sân đấu trước khi chuyển sang `ENDED`.
- **4 Chặng trong `round-result.ts` (WAAPI, mọi `pointerdown`/`keydown` gọi `settle()` hoàn tất ngay trong 1 frame; `reduced-motion` hiện thẳng trạng thái cuối):**
  1. **Chặng 1 (`0 – 450ms`):** Nền mờ vào (`0–200ms`) + Banner `"Thắng!" / "Thua!" / "Hòa"` bật nảy (`steps(6)`) + Stinger âm thanh + dòng `"Máu còn lại"` (`250ms`).
  2. **Chặng 2 (`550 – 1450ms`):** Cúp mới bay từ Banner vào ô đích (`650–1250ms`) bật sáng `#fee761` + đếm Cúp; hoặc Tim mất rung ngang (`600–800ms`) rồi nứt vỡ 4 frame (`800–1350ms`, `steps(4, end)`) + giảm số Tim.
  3. **Chặng 3 (`1550 – 2150ms`):** *(Khi `incomeGold !== undefined`)* Hiện chip thu nhập kèm breakdown + xu bay (`1600–2100ms`, tối đa 5 đồng).
  4. **Chặng 4 (`2200 – 2450ms`, hoặc `1550ms` nếu không có thu nhập):** Hai nút `"Nhật ký trận"` và `"Tiếp tục"` trượt nhẹ `+8px → 0` (`steps(4)`), focus sẵn `"Tiếp tục"`.

---

## 6. Định hướng Mở rộng Phase 7.5 (Khung Kiến trúc — CHƯA làm trong Phase 6.5)

Tham chiếu *Backpack Battles*, *The Bazaar* và *Balatro*, sau khi lõi 92 món & kinh tế của Phase 6.5 đã ổn định và vận hành trên production (Phase 7):

1. **Khảm Ngọc 3 Ngữ Cảnh (Gem Socketing — Weapon / Armor / Bag):**
   - Thêm `socketCapacity: 0..3` vào `item.schema.json`/`bag.schema.json`, `sockets: ItemCode[]` vào `ItemPlacement`/`BagPlacement` (`API_CONTRACT.yaml` + Flyway bảng `run_inventory_sockets`), và `socketContext: "WEAPON" | "ARMOR" | "BAG"` trong `effect.schema.json` — tái sử dụng 100% Action DSL hiện có.
   - Nâng cấp Ngọc 3 bậc (`Chipped → Regular → Flawless`) tái sử dụng nguyên `RecipeCrafter` (D2) với công thức cùng loại.
2. **Chuỗi Đồ Uống Phản Ứng (*Backpack Battles* Potion Chains):** Đồ uống đặt dọc theo sao mũi tên 1 chiều kích hoạt dây chuyền khi `ON_HP_BELOW` hoặc `OutOfStamina` (tận dụng DSL `ON_HP_BELOW` + `RETRIGGER`).
3. **Rổ Hàng Gầm Bàn của Dì Tư (*Balatro* Vouchers + *The Bazaar* Encounters — Round 3 & 8):** Phase `AUGMENT_SELECT` (theo khuôn `SUBCLASS_SELECT`) cho chọn 1 trong 3 thẻ bẻ luật Run.
4. **Liên Kết Giáp (Armor Interlock — từ 4A) & Túi Chuyên Dụng `EPIC`:** Đưa 3 Túi `EPIC` (Túi Giữ Nhiệt `FOOD`, Túi Cách Điện kháng `COLD`/`BURN`, Hộp Đựng Ngọc) vào Pool Túi tách riêng đã xây sẵn ở `6.5-T1`, cân chỉnh theo số liệu Grafana Meta Winrate sống.

**Cam kết Zero Technical Debt từ Phase 6.5:** Toàn bộ bảng tỉ lệ Túi/Món/Roll ở `rules.json` (data-driven), `A2` (`starTag`) tách bạch với `socketContext`, và logic sao/gợi ý ghép ở Frontend là các hàm thuần độc lập với `drag-machine.ts`.

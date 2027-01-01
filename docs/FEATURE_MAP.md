# Feature Map — Playwright Verification Flows

An agent may report UI work done only after walking every flow of the `[ACTIVE]` phase (see `docs/ROADMAP.md`) in a real browser via Playwright MCP.

**Pass criteria for every flow:**
- `0` console errors and `0` uncaught page errors (read them with `browser_console_messages`).
- Every "Expect" line observed in the live page, not inferred from code.
- Evidence attached in the report: final screenshot path plus the console summary. Screenshots are not committed.

**Names in the flows (Phase 5 lô U):** "FIGHT" is the button `data-testid="fight-button"`, labelled "ĐÁNH!" since U1 (QU3); "Run mới" is `data-testid="new-run-button"`, labelled "Ván mới" since U4. Since U4 every on-screen label follows the table of GDD 7.1.1 "Chữ UI tiếng Việt" (Skip → "Bỏ qua", Open Log → "Nhật ký trận", ...); the flows keep the GDD concept names and every `data-testid` is unchanged.

**Since Phase 5 lô V:**
- **FIGHT (V4, QV8, GDD 7.1 "Nút chính ĐÁNH!", STATECHART section 5 `FightCountdown`):** "press FIGHT" means press `fight-button`, see it read "Hủy · 3" with `fight-countdown`, and wait about `3000ms` until `POST /api/runs/{runId}/battles` is sent. The countdown itself is checked in F-06 step 1.
- **Roll (V4, QV9, GDD 7.1 "Dây giật bạt"):** "pull the dây giật bạt" means drag `roll-button` down at least `40px` and release (or hold `Enter` / `Space` `400ms` while it has focus). A plain click does not Roll.
- **Combat Log (V6, QV12, GDD 7.1 "Màn kết quả Round"):** the Combat Log no longer opens by itself after a battle. "Continue" means press `round-result-continue` on the round result screen (F-12); the Combat Log opens from `round-result-log` there.

**Since Phase 5 lô W** (GDD 7.1 "Hiệu ứng trận v2", 7.1.1 "Bậc Rarity lúc nghỉ"; tickets W1–W5 in `docs/tickets/phase-5.md`): no new flow. The steps marked "lô W" in F-01, F-02, F-05, F-06, F-08 and F-12 check the new battle feedback timing and the readability fixes. Picking a class by clicking its banner still starts the run (QW5 is open).

**Setup unless stated otherwise:** `docker compose up -d`, `cd backend && ./gradlew :game-server:bootRun` (export the same `MEOWMETA_PG_PORT`/`MEOWMETA_REDIS_PORT` to both if the default ports are taken), `cd frontend && npm start`, viewport `1280×720`, open `http://localhost:4200`.

| ID | Flow | Phase |
| :-- | :-- | :-: |
| F-00 | App shell boots | 1 |
| F-01 | Choose a class and enter Round 1 | 3 |
| F-02 | Buy, place, rotate, auto-swap, snap-back | 3 |
| F-03 | Bag Mode: move and rotate an empty bag | 3 |
| F-04 | Star `★` highlight and recipe lines | 3 |
| F-05 | Sell, roll, reserve | 3 |
| F-06 | Fight and watch the replay | 4 |
| F-07 | Post-battle auto-craft overlay | 4 |
| F-08 | Full run to Victory or Game Over | 4 |
| F-09 | Round 5 Subclass pick | 5 |
| F-10 | Victory choice and Survival | 5 |
| F-11 | Open a replay link | 5 |
| F-12 | Round result | 5 |
| F-13 | Audio: channels, music, ducking, foley | 5 |
| F-14 | Stack deploy chơi được | 6 |
| F-15 | Meta Winrate Dashboard | 6 |
| F-16 | Guest Mode, Rate Limit `429` & FTUE Round 1 | 7 |
| F-17 | Trang `/meta` khớp API & PWA | 7 |
| F-18 | Prod Subdomain Proxy & Grafana Anonymous Viewer | 7 |

**Fixture setup (F-09, F-10, `npm run e2e` since Phase 5 T3):** start the backend with the `e2e` profile, `cd backend && ./gradlew :game-server:bootRun --args='--spring.profiles.active=e2e'`. `POST /api/test-fixtures/runs` (`docs/API_CONTRACT.yaml` `createFixtureRun`) then creates a run in the Shop of a later Round; open the app on that run the way `frontend/e2e/` does. Without the profile the route answers `404`.

## F-00 App shell boots (Phase 1)
Setup: only `cd frontend && npm start` (no backend needed).
1. Open `http://localhost:4200` at `1280×720`.
2. Expect the heading `MeowMeta` in `VT323` (the only UI font since U4, body text and Tooltips included) on the wood background `#1F1712`.
3. Expect `0` console errors and `0` page errors. Take a screenshot.

## F-01 Choose a class and enter Round 1 (Phase 3)
1. On the class screen, pick each of the 4 classes in a fresh run.
   - Since Phase 5 lô W (W5, GDD 7.1.1 "Màn chọn Class"): before picking, expect the previewed class banner `12px` higher than the other 3 with a `2px` `#feae34` outline and the pixel arrow above it, a hovered banner raised less than that, one starter frame listing only the starter items of that class with their names (no empty slot), and the line "92 món · 30 công thức · 12 thánh vật" (updated from 80/26 in Phase 6.5) as plain text.
   - Since Phase 6.5 (`1A`): expect the gold note on `CHAOS`, `EMO`, `TECH` to read "7g đầu trận" (no interest), and on `RICH` to read "7g đầu trận · Lãi tối đa 3g".
   - Since Phase 5 V8 (GDD 7.1.1 "Màn chọn Class"): press `→` 4 times, then `←`, then `switch-hero-button` ("Đổi Mèo"); expect the previewed class to step through all 4 classes and wrap, with `0` requests. Click a class banner; expect that class previewed with `0` requests (QW5, user ruling 30 Dec: a banner click no longer creates the run). Press `play-now-button` ("VÀO CHỢ NGAY!"); expect exactly one `POST /api/runs` with the previewed `classCode`.
2. Expect HUD `5/5` hearts, `0/10` trophies, Round `1`, and `7` gold for `CHAOS`, `EMO` and `TECH` (income base `6 + min(1, 4)`, GDD 1.2). `RICH` shows `8` gold: `7` plus `+1g` from `RICH_CASH_SUITCASE`, which holds 2 starter items at `SHOP_START` of Round 1 (GDD 2.5, 5.1).
   - Expect `data-testid="income-breakdown"` in the HUD with `data-base="7"`, `data-interest="0"` and `data-streak="0"` for every class, equal to `economy.lastIncome` of `GET /api/runs/{runId}`; the Vali `+1g` of `RICH` is not part of it.
   - Expect `data-testid="roll-button"` with `data-free-rolls="0"` and a `2g` cost.
3. Expect `STARTER_BACKPACK` at `(2,2)`, the class bag at `(6,2)`, and the starter items at `0°` on these anchors `(x, y)` (GDD 2.1 starter layout rule):
   - `CHAOS`: `POP_CAT` `(6,2)`, `HONEYCOMB_SANDAL` `(7,2)`.
   - `RICH`: `BELUGA` `(6,2)` and `FOUR_LEAF_CLOVER` `(7,2)`, both in the class bag `RICH_CASH_SUITCASE`.
   - `EMO`: `BANANA_CAT` `(6,2)`, `MEDICAL_MASK` `(7,2)`.
   - `TECH`: `FEATHER_DUSTER` `(6,2)`, `HUH_CAT` `(7,2)`, `DRIED_FISH` `(7,3)`.
4. Expect every starter item drawn as its pixel sprite `assets/sprites/<CODE>.png` at `0°` with a `1px` `#c0cbdc` outline (four `drop-shadow`s, blur `0`, on the sprite element only), no rarity border and no colour block with a name, both bags drawn as pocket tiles (`assets/ui/pocket-tile*.png`, the class variant for the class bag; since Phase 5 V9 the atlases `assets/ui/pocket-patch-*.png`, with a stitched seam around the outline of each bag and none between two cells of the same bag) with Bag Mode off (GDD 7.1.1), and no image request failing with `404`.
5. Resize the viewport to `1280×720`, then to `1440×900`, then (since Phase 5 lô U, QU2) to `1920×1080`.
   - At `1920×1080` expect the `1280×720` game frame shown at `1:1` (integer scale `1`, GDD 7.1.1 "Màn lớn hơn khung"), centred, with `page-bg-tile` around it.
   - Expect at every size `document.documentElement.scrollWidth <= document.documentElement.clientWidth`, and the whole `576×448` grid, every Top bar button, the Stamina bar and the Sell zone inside the viewport (`getBoundingClientRect`).
   - Expect `fullscreen-button` as the rightmost Top bar button with `aria-pressed="false"`, and the computed `cursor` of `body` using `assets/ui/cursor-default.png` with hotspot `0 0`.

## F-02 Buy, place, rotate, auto-swap, snap-back (Phase 3)
Since Phase 5 T4 the shop is the Chợ Cóc stall (GDD 7.1 "Sạp Chợ Cóc"): `shop-dock` wraps the mat `market-mat` and the cage `market-cage`; every offer keeps `shop-slot-<slotIndex>`.
1. Drag a shop item from `market-mat`, and a `CAT` offer from `market-cage`, over the grid; expect a green ghost on open cells and red over locked cells, with the held sprite drawn above the ghost and not tinted.
   - Expect every offer whose item has tag `CAT` inside `market-cage` and every other offer inside `market-mat`, each area in `slotIndex` order left to right.
   - Since Phase 5 lô W (W4, W2; GDD 7.1 "Cỡ đọc được trên sạp", 7.1.1 "Tooltip", "Bậc Rarity lúc nghỉ"): hover each offer without holding anything; expect its Tooltip above the stall, not intersecting the rectangle of any `shop-slot-*`. Expect each price at `20px` and a `24×24` rarity symbol on its price tag. Roll until an offer of rarity `RARE` or above shows; expect at least 1 animation running on it at rest and none on a `COMMON` offer.
   - Drop it on open cells; expect the purchase, coins flying from the HUD gold icon into `money-tin` (none under `prefers-reduced-motion: reduce`), and the HUD gold dropping by the price paid.
   - Since Phase 5 T4b (GDD 7.1.1 "Dì Tư Mèo"): expect `shopkeeper` `data-mood="happy"` after the buy, or `wow` when the item's rarity is `EPIC` or above, and a line in `shopkeeper-bubble` (`aria-live="polite"`); `2400ms` later expect `data-mood="idle"` and the bubble empty. Since Phase 5 V7: the line types at `30` graphemes per second and the `2400ms` count from the moment it is fully typed; a `pointerdown` on an item while the line types shows the whole line at once and still picks the item up. `document.elementFromPoint` at the bubble's centre returns an element under it, not the bubble.
   - With gold below an offer's price, drag that offer onto open cells and release; expect snap-back, no request, gold unchanged, `data-mood="angry"` and a bubble line containing "Ê, chưa trả tiền nha!".
   - In a fresh `CHAOS` run (`POP_CAT` in the grid), hover a `BIRD_EYE_CHILI` offer (roll until offered); expect `data-mood="whisper"` and a bubble line naming "Pop Cat".
2. Press `R` and right-click while holding; expect a 90° clockwise rotation each time and no context menu.
3. Drop onto exactly one item; expect auto-swap (the old item is now held).
4. Drop overlapping two items; expect snap-back to origin and gold unchanged.
5. Reload; expect the server state to match what is on screen.

## F-03 Bag Mode (Phase 3)
1. Toggle Bag Mode; drag an empty starter bag and rotate it; expect it to move.
   - Expect each bag's full sprite `assets/sprites/<CODE>.png` shown while Bag Mode is on, and hidden again (pocket tiles only) after toggling it off.
2. Try with a non-empty bag; expect it not to lift.
3. Try to sell a starter bag; expect a refusal.

## F-04 Star `★` highlight and recipe lines (Phase 3; updated Phase 6.5)
1. When idle (no hover, not holding any item), expect `0` star markers shown on the grid (Phase 6.5 selective star focus).
2. Place Pop Cat, then hover Pop Cat and place a food item on one of its stars; expect only Pop Cat's outgoing stars and stars pointing into Pop Cat to show, that star gold (`[data-star="lit"]`), and the tooltip `1/N ★ active`. While holding a food item, expect compatible incoming stars on placed items (`#2ce8f5`) to light up `#feae34` when the ghost covers them.
3. Place a 2×2 item touching two stars of the same item and hover that source item; expect only the first touching star to be `[data-star="lit"]` (gold), the second `[data-star="deduped"]` (muted), and the tooltip counting the item once.
4. Place two Pop Cats adjacent to one Chili; expect one gold line (lower `(y, x)` Pop Cat) and one blue line.
5. Lock the gold line; expect it to turn blue.
6. Note the Live Build Stats Bar DPS, then place a food item on a free star of a Pop Cat; expect the DPS to rise (GDD 7.1).
7. Add weapons until stamina use per second exceeds stamina regen per second; expect the stamina bar to turn red.
8. Rotate a Polyomino item (`L-3`, `T-4`, `Z-4`, `L-4`, `U-5`, or `+`) through `0°/90°/180°/270°` and place it on the grid; expect the ghost and placed footprint to match with `0px` offset.

## F-05 Sell, roll, reserve (Phase 3)
Since Phase 5 T4 (GDD 7.1 "Sạp Chợ Cóc"): the Sell zone is the thúng Thu mua (`sell-zone`) with the chalkboard `sell-chalkboard`, and Roll is the dây giật bạt (`roll-button`) with the sweeping tarp `roll-tarp`.
1. Since Phase 5 lô W (W4, GDD 7.1 "Nhãn và Tooltip của bảng phấn và lon tiền"): before holding anything, expect the label "Giá thu" above `sell-chalkboard` and the board reading "Trả 50% giá gốc". Hold an item over the thúng Thu mua; expect `sell-chalkboard` showing "Dì trả {refund}g". Drop it there; expect `floor(price × sellRefundPermille / 1000)` refunded, equal to the chalkboard number, using the item's catalog `price` (not the On Sale price paid) and its `sellRefundPermille` (default `500`, GDD 2.5). A `5g` item at the default refunds half rounded down, `2g`; `PIGGY_BANK` (`1000`) refunds its full `4g`.
   - Expect coins flying from `money-tin` to the HUD gold icon (none under `prefers-reduced-motion: reduce`).
   - Since Phase 5 T4b: expect `shopkeeper` `data-mood="shrug"` with a line containing "Đồ này dì mua cho vui thôi" when the refund is `≤ 2g` (the `5g` item), and `data-mood="happy"` when it is above `2g` (`PIGGY_BANK`, `4g`).
2. Reserve a slot and pull the dây giật bạt (drag it down `45px` and release) with `shop.freeRolls` `0`; expect exactly one roll `POST` in `browser_network_requests`, `-2` gold, `roll-tarp` sweeping over `market-mat` and `market-cage`, the reserved slot unchanged and shown above the tarp while it sweeps.
   - Since Phase 5 T4b: expect `data-mood="happy"` right after the Reserve, then `data-mood="sweep"` on the Roll.
   - Since Phase 5 V4 (QV9): click the rope; expect no request, gold unchanged, and the rope tag reading "Kéo xuống để bày lại". Drag it down `30px` and release; expect the rope springing back and no request. With the rope focused, tap `Enter` (about `100ms`); expect no request. Hold `Enter` `400ms`; expect exactly one Roll.
   - Since Phase 6.5 (`5A`): expect escalating paid roll costs within a Round (`2g → 3g → 4g → 5g → 6g`) reflected immediately on the `roll-button` tag and `shop.rollCost`, resetting to `2g` on entering the next Round.
   - With gold below `shop.rollCost` and `shop.freeRolls` `0`, pull the rope; expect no request, gold unchanged and (since Phase 5 T4b) `data-mood="angry"` (line without a hardcoded `"2 đồng"`).
   - Since Phase 5 T4b: spend gold until it is below `2` and below the price of every offer left, with `shop.freeRolls` `0`; expect `data-mood="sad"` and a bubble line containing "Hết tiền rồi hả con?" right after the last buy or Roll.
   - Since Phase 5 T4b: with no `CAT` offer on the stall (roll until none), expect `cage-empty` inside `market-cage` showing the fish bowl and "Mèo đi vắng"; with a `CAT` offer, buy it and expect its cage compartment showing "Đã có chủ".
3. Free roll (GDD 1.2, 2.5): in a fresh `CHAOS` run (its class bag deals no damage), move every grid item to the Storage Box, then FIGHT, Skip and Continue until 3 battles in a row end in `LOSS` (start a new run if one is not a `LOSS`).
   - Expect in the Round 4 Shop `roll-button` with `data-free-rolls="1"` and the rope tag "Miễn phí", and `income-breakdown` `data-streak="1"`.
   - Since Phase 5 T4b: on opening this Round 4 Shop expect `data-mood="sad"` (`STREAK_LOSS`, GDD 7.1.1). Since Phase 5 V7: the Shop opened after the first `LOSS` also shows `data-mood="sad"` (`LOST_LAST`).
   - Pull the dây giật bạt; expect gold unchanged, `data-free-rolls="0"` and `shop.freeRolls` `0` in the reply, and (since Phase 5 T4b) `data-mood="happy"` (`ROLL_FREE`). Pull it again; expect `-2` gold.

## F-06 Fight and watch the replay (Phase 4)
Rules: GDD 6.2 "State Hero trong Replay", GDD 7.1 Battle Phase, STATECHART section 5. "The reply" is the `201` body of `POST /api/runs/{runId}/battles`, read with `browser_network_requests`.
1. In a fresh Round 1 run, press FIGHT.
   - Since Phase 5 V4 (QV8, STATECHART section 5 `FightCountdown`), first cancel: about `1500ms` after the press, press `fight-button` again; expect no `POST /battles` in the next `5s`, the Shop usable again (an item lifts), and `GET /api/runs/{runId}` equal to before the press. Press FIGHT again and cancel with `Esc`; expect the same.
   - Press FIGHT and let it count; expect `fight-button` reading "Hủy · 3", then "Hủy · 2", "Hủy · 1", `pointerdown` on a grid item lifting nothing, no `POST /battles` in `browser_network_requests` during the first `2900ms`, and the request sent `3000 ± 150ms` after the press.
   - Expect the Battle screen in the GDD 7.1 face-off layout: only the open cells of both backpacks, left and right on the arena background (`assets/ui/arena-bg.png`), with no empty dark grid frame; the control bar `battle-controls` with `Open Log`, Round / trophies / hearts and `1x/2x/4x/Skip` (since U5 entirely at `y < 120`, and both class heroes facing each other with their centres in `x 400–880`; before U5 a middle strip); two parchment Hero panels, each under a name ribbon, showing Health, Stamina and Block plus a Buffs row and a Debuffs row of status icons with stack counts.
   - Expect the opponent kind and class equal to the reply's `opponent`, and HP starting at `maxHp` of `BattleStarted`.
   - Expect at `1280×720` every element of the Battle screen inside the viewport (`getBoundingClientRect`) and `document.documentElement.scrollWidth <= document.documentElement.clientWidth`.
2. At `1x`, watch the first item with `cooldownMs` that fires.
   - Expect its cooldown ring empty on the tick of its `ItemTriggered`, then filling until its next trigger, and the item bouncing each time it fires.
   - Since Phase 5 lô W (W1, GDD 7.1 "Hình lớp phủ Cooldown", "Món kích hoạt"): at `64px` cells expect the charge edge drawn as a `5px` band (`1px` `#ffffff`, `3px` `#fee761`, `1px` `#181425`), and `arena-item-sprite` lifted `2px` then `4px` on the 2 ticks before each `ItemTriggered` of that item.
3. Watch a hit (`AttackResolved` with `isMissed: false`).
   - Expect a damage number equal to `blockAbsorbed + hpLost` over the hit hero, and that hero's Block and HP numbers dropping by those amounts.
   - Since Phase 5 lô W (W1, GDD 7.1 "Va chạm", "Mất Máu"): on the tick the `hero-hp` number changes, expect the centre of `fx-ghost` within `8px` of the centre of the hit hero's Health bar and the damage number starting at the cut end of that bar; then `hero-hp-drain` yellow (`#fee761`) for 3 ticks and shrinking to the real HP over the next 4.
4. Watch a crit (`AttackResolved` with `isCrit: true`); if the reply has none, fight the next rounds until one does.
   - Expect a crit flash and a screen shake on that hit.
5. Press `2x`, then `4x`.
   - Expect the pressed button marked active and the cooldown rings filling twice, then four times, as fast as at `1x`.
6. Press Skip.
   - Expect both heroes' HP and Block numbers equal to `hp` and `block` of `leftFinal` and `rightFinal` in the reply's `BattleEnded`.
7. Since Phase 5 V6: expect the round result screen `round-result` (F-12) instead of the Combat Log. Press `round-result-log` and read the Combat Log Breakdown.
   - Expect one row per entry of `summary.left` and `summary.right`, in that order, with damage, Block and healing equal to `damageDealt`, `blockGained` and `hpHealed`.
   - Close the Combat Log; expect `round-result` again.
8. Press Continue (`round-result-continue`; no gold recipe line, so `crafted` is empty).
   - Expect the Shop of the next Round with Round, gold, hearts and trophies equal to `GET /api/runs/{runId}`, and `income-breakdown` `data-base`, `data-interest`, `data-streak` equal to its `economy.lastIncome`.
9. Press FIGHT again and reload the page while the replay plays.
   - Expect the Shop of the Round after that, from the server `RunState`, with no replay, Combat Log or craft overlay shown.

## F-07 Post-battle auto-craft overlay (Phase 4)
1. In a fresh `CHAOS` run, buy `BIRD_EYE_CHILI` (Ớt Chỉ Thiên; roll until offered) and place it on a star cell of `POP_CAT`.
   - Expect a gold recipe line between `POP_CAT` and `BIRD_EYE_CHILI`.
2. Press FIGHT, press Skip and press Continue on the round result.
   - Expect the craft overlay naming "Pop Cat Phun Lửa" and showing Balo or Storage Box as given by `crafted[].placedIn` in the reply.
3. Close the overlay.
   - Expect the `POP_CAT_FLAMETHROWER` sprite at the former `POP_CAT` anchor and rotation when `placedIn` is `GRID`, or in the Storage Box when it is `STORAGE`, and neither ingredient left.
   - Since Phase 6.5 (`3A`, replacing Phase 5 T5's black silhouette and named-ingredient reveal), in a fresh browser context (empty `localStorage`):
     - Before the fight, open the Recipe Book (`30` recipes) and expect undiscovered recipes with no owned ingredient to show `??? + ??? → ???` with neutral `#3a4466` question tiles (no real-sprite silhouettes), and undiscovered recipes where 1 ingredient is owned (e.g. `POP_CAT`) to show that owned ingredient + `??? → ???`.
     - Hover `POP_CAT` and expect its tooltip to read `"✦ Có thể dung hợp (còn {n} công thức bí mật)"` without naming `BIRD_EYE_CHILI`.
     - Lift `BIRD_EYE_CHILI` while `POP_CAT` is in the grid/storage; expect `POP_CAT` to show `[data-craft-hint="undiscovered"]` (`#2ce8f5` resonance border) and, when the ghost is orthogonally adjacent to `POP_CAT`, a dashed preview craft line in the SVG overlay before dropping.
     - After closing the craft overlay, expect the evolution with the "Công thức mới!" banner (all gone within `1200ms`), `localStorage["meowmeta.discoveredRecipes.v1"]` equal to `["POP_CAT_FLAMETHROWER"]`, the Recipe Book row of Pop Cat Phun Lửa showing both ingredients and the result sprite/name, and lifting `BIRD_EYE_CHILI` next to a second `POP_CAT` showing `[data-craft-hint="discovered"]` (`#feae34`).
   - Repeat the craft in a new run of the same context; expect the evolution without the banner, gone within `800ms`. Set the key to `not json` and reload; expect every undiscovered recipe back to progressive `???` hiding and the key rewritten to `[]`.

## F-08 Full run (Phase 4)
Scripted check (Q1): with the Setup stack running, `cd frontend && npm run e2e` plays one full run and passes. The Playwright MCP walk below is still required for the console evidence.
0. Since Phase 5 U1 (QU9, GDD 7.1 "Ván mới", STATECHART section 5 `NewRunConfirm`): in the Shop of a fresh run, press `new-run-button` in the HUD.
   - Expect the in-page dialog `new-run-confirm` with focus on `new-run-cancel`, and no request in `browser_network_requests`.
   - Press `new-run-cancel`; expect the dialog closed, the same Shop, and `GET /api/runs/{runId}` unchanged. Press `new-run-button` then `Esc`; expect the same.
   - Press `new-run-button` then `new-run-accept`; expect the class screen and still no `POST /api/runs` until a class is picked. Pick a class and continue with step 1 in that run.
1. In a fresh run, each Round press FIGHT, press Skip, press Continue on the round result and close any craft overlay, until the run ends.
   - Since Phase 5 V6: expect `round-result` after every battle, with `data-trophies` and `data-hearts` equal to `trophies` and `hearts` of `GET /api/runs/{runId}`.
   - Since Phase 5 T3: on entering Round 5 expect the Subclass modal (F-09); pick the first card and go on.
   - At `10` trophies before Round 18 expect the Victory choice modal (F-10); press "Dừng ăn mừng" and expect the Victory modal. Expect the Victory modal directly at `10` trophies in Round 18, or the Game Over summary at `0` hearts or after Round `18`.
2. Read the end screen.
   - Expect Round, trophies, hearts and class equal to `GET /api/runs/{runId}`, and no Survival button on the Victory modal.
   - Since Phase 5 lô W (W5, GDD 7.1 "Màn kết thúc"): read trophies and hearts from `data-trophies` and `data-hearts` of the end screen and from its two rows; expect no separate "CÚP" / "TIM" number tile, and `new-run-button` at least `48px` tall.
   - Since Phase 5 V6: expect the row of 10 trophy slots and the row of 5 heart slots (GDD 7.1 "Màn kết thúc") matching those numbers, with no animation running (`document.getAnimations()` empty after `1s`).
3. Reload the page.
   - Expect the same end screen.
4. Press "Run mới" (`new-run-button` on the end screen).
   - Expect the class screen directly, with no confirmation dialog (the run is already `ENDED`), and picking a class starts Round 1 as in F-01.

## F-09 Round 5 Subclass pick (Phase 5)
Rules: GDD 1.2 "Chọn Subclass", GDD 2.1 "Đặt Relic", STATECHART sections 1 and 5. Fixture setup above.
1. Create a fixture run `{ classCode: "EMO", round: 4, trophies: 0, hearts: 5 }` and open it. Press FIGHT, Skip, Continue on the round result, and close any craft overlay.
   - Since Phase 5 V6: on the round result before that, expect `round-result-income` equal to `base + interest + streak` of `economy.lastIncome` (`phase` `SUBCLASS_SELECT` credits the Round 5 income).
   - Expect HUD Round `5`, the gold of `GET /api/runs/{runId}` (income credited, no `SHOP_START` yet), `phase` `SUBCLASS_SELECT` and a modal with exactly 3 cards in `subclassOffer` order: `ABYSSAL_CRY`, `NIGHT_OWL`, `FATIGUE_MONARCH`, each drawn with its relic sprite and showing the relic's full Rich Hover Tooltip on hover.
   - Expect the Shop behind the modal not reacting to drags or the dây giật bạt; with `page.request`, `POST /api/runs/{runId}/shop/roll` returns `422` with code `WRONG_PHASE` and `POST /api/runs/{runId}/subclass` with `PYRO_CAT` returns `422` with code `SUBCLASS_NOT_OFFERED`, both leaving `GET /api/runs/{runId}` unchanged.
2. Reload; expect the same modal.
3. Pick `NIGHT_OWL`.
   - Expect the modal closed, the Shop of Round 5 open, `subclassCode` `NIGHT_OWL` with no `subclassOffer` in `GET /api/runs/{runId}`, and the HUD Subclass badge naming "Ma Cà Rồng Khuya".
   - Expect one `NIGHT_OWL` item at `0°` on the free cell with the smallest `(y, x)` of the class bag (`(7,3)` when the starter layout is unchanged: the bag at `(6,2)` holds `BANANA_CAT` on `(6,2)`–`(6,3)` and `MEDICAL_MASK` on `(7,2)`).
- The "Hết chỗ" case (GDD 2.1) cannot be reached by hand before Round 5 (Rounds 1–4 do not pay for 12 stored items plus full starter bags), so it is covered by the Testcontainers test and a unit test of the modal warning, not by this walk.

## F-10 Victory choice and Survival (Phase 5)
Rules: GDD 1.1 "Victory choice" and "Survival", N2, STATECHART sections 1 and 5. Fixture setup above.
1. Create a fixture run `{ classCode: "CHAOS", round: 10, trophies: 10, hearts: 5, subclassCode: "DRIFT_KING" }` (created in `VICTORY_CHOICE` of Round 10) and open it.
   - Expect the Victory choice modal with "Dừng ăn mừng" and "Survival", `phase` `VICTORY_CHOICE` and `status` `IN_PROGRESS` in `GET /api/runs/{runId}`, and the same Round as the winning battle. Reload; expect the same modal.
2. Press "Survival".
   - Expect the Shop of the next Round (Round `11` when the win came in Round 10), `status` `SURVIVAL`, the income credited in `income-breakdown`, and the HUD trophy slot reading `Survival {round}/18`.
3. Keep fighting until the run ends.
   - Expect the Victory modal, not the Game Over summary, both when the hearts reach `0` and when Round 18 is played (N2), with `status` `VICTORY` and `phase` `ENDED`.

## F-11 Open a replay link (Phase 5)
Rules: GDD 7.1 "Chia sẻ replay", STATECHART section 5.1, `docs/API_CONTRACT.yaml` `getBattleReplay`.
1. In any run, FIGHT, Skip, open the Combat Log with `round-result-log` (since Phase 5 V6), and press `share-replay` in it.
   - Expect "Đã chép link" and the clipboard holding `<origin>/replays/<battleId>`, with `battleId` from the reply of `POST /api/runs/{runId}/battles`.
2. Open that link in a new browser context (no stored run).
   - Expect the Battle screen replaying the same battle to `BattleEnded` at `1x`, with `1x/2x/4x/Skip` working, and `leftFinal` / `rightFinal` matching the original reply after Skip.
   - Expect in `browser_network_requests` one `GET /api/battles/{battleId}/replay` whose body has no `runId`, `crafted`, `outcome`, `trophyDelta`, `heartsRemaining` or `runStatus`, and no request to `/api/runs/**`.
   - Open and close the Combat Log; expect to stay on the replay, not a Shop. Press "Về MeowMeta"; expect `/`.
3. Open `/replays/00000000-0000-4000-8000-000000000000` and `/replays/not-a-uuid`.
   - Expect "Không tìm thấy trận này" with "Về MeowMeta" and no halt for both. Expect one `GET` answered `404` for the UUID and no request for `not-a-uuid`. The only console error allowed in this step is the browser's own "Failed to load resource" line for that `404`; nothing logged by the app.

## F-12 Round result (Phase 5)
Rules: GDD 7.1 "Màn kết quả Round" and "Màn kết thúc", STATECHART section 5 `ReadRun` and `RoundResult` (QV12, Phase 5 V6). Fixture setup above for steps 5 and 6. This flow checks pictures and text only; the win and lose stingers (Phase 5 V2) are checked in F-13 step 5, and there is no class meow (QV15).
1. In a fresh Round 1 run, note `trophies` and `hearts`, press FIGHT and let it finish at `1x` (or Skip).
   - Since Phase 6.5 (Post-KO Hold + 4-stage reveal): at `1x` without Skip or `prefers-reduced-motion: reduce`, expect the Arena to hold at `lastTick` for `~700ms` (`HOLDING_END`) before `round-result` appears, and expect `round-result` to reveal in 4 stages (Banner → Trophy/Heart → Income+Coins → Buttons). On Skip, expect `round-result` within `500ms` of `Ended` with `0ms` post-KO hold.
   - Expect one `GET /api/runs/{runId}` sent right at `Ended`.
   - Expect `data-outcome` equal to the reply's `outcome` and the banner "Thắng!", "Thua!" or "Hòa"; a row of 10 trophy slots labelled "Cúp" and a row of 5 heart slots labelled "Tim".
   - Expect `data-trophies` and `data-hearts` equal to `trophies` and `hearts` of that `GET`: on `WIN` `data-trophies` is the noted count `+ 1`, on `LOSS` `data-hearts` is the noted count `− 1`, on `DRAW` both are unchanged.
   - Expect `round-result-income` reading "+{n}g" with `n = base + interest + streak` of `economy.lastIncome` in that `GET`.
   - Since Phase 5 lô W (W5, GDD 7.1 "Màn kết quả Round"): expect `round-result-hp` showing the two numbers `hp` of `leftFinal` and `rightFinal` of the reply's `BattleEnded`, and `document.activeElement` being `round-result-continue`. Press `Enter`; expect the same next screen as pressing Continue.
2. In the next Round, press FIGHT and Skip, then click an empty spot of the round result while it animates.
   - Expect `document.getAnimations()` of the screen empty on the next frame and the final trophy and heart rows shown.
3. Press `round-result-log`; expect the Combat Log. Close it; expect `round-result` again in its final state. Press `round-result-continue`; expect the craft overlay when the reply's `crafted` is not empty, else the Shop of the next Round.
4. Press FIGHT, Skip, and reload while `round-result` is shown.
   - Expect the screen `RunCheck` picks from `GET /api/runs/{runId}` (here the Shop of the next Round), with no round result, replay or Combat Log.
5. Create a fixture run `{ classCode: "CHAOS", round: 10, trophies: 9, hearts: 5 }` and open it. Press FIGHT, Skip; repeat in a new fixture run until one battle is a `WIN`.
   - Expect `data-trophies="10"`, ten full trophy slots and no `round-result-income`, because `phase` is `VICTORY_CHOICE` and no income is credited until Survival (GDD 1.1). Press Continue; expect the Victory choice modal.
   - Press "Survival", then FIGHT and Skip in Round 11. Expect `round-result-income` present (`phase` `SHOP`), and on a `WIN` the ten full trophy slots followed by "+1".
6. Emulate `prefers-reduced-motion: reduce`, press FIGHT and Skip.
   - Expect the final state at once and `document.getAnimations().length === 0` after `1s`.
7. Play on until the run ends (F-08) and press Continue on the last round result.
   - Expect the Victory modal or Game Over summary showing the same trophy and heart rows in their final state, with no animation.

## F-13 Audio: channels, music, ducking, foley (Phase 5)
Rules: GDD 7.1.1 "Âm thanh" and GDD 7.1 "Cue âm thanh trong trận và ở Shop" (QV4–QV7, QV14, QV15; Phase 5 V2 and V3), sources in `docs/tickets/audio-sources-phase-5.md`. Fixture setup above.

An agent cannot hear. This walk checks what the page exposes: `localStorage`, `aria-pressed`, `browser_network_requests` for `/assets/audio/**`, and the cue list of `/dev/audio`. Counts of `start()` per channel, gain ramps and decoded buffers are asserted by `frontend/e2e/audio.spec.ts` and `frontend/e2e/sfx.spec.ts` with spies installed by `page.addInitScript`; run both and attach their summary line. The user approves the sound itself by ear on `/dev/audio`.
1. Open the class screen in a fresh browser profile and do not touch the page.
   - Expect one `GET /assets/audio/audio-manifest.json` answered `200`, and no request for any `.ogg` or `.mp3` yet.
   - Click once. Expect a request for the `path` of cue `music.menu` within `1s`.
2. Pick a class. Press `audio-settings-open`.
   - Expect `audio-settings` with 3 sliders `audio-volume-{music,sfx,voice}` reading `50`, `80`, `80` and 3 buttons `audio-mute-{music,sfx,voice}` with `aria-pressed="false"`; a request for the `path` of `music.shop`.
   - Set `audio-volume-music` to `20`, press `audio-mute-voice`, reload, click once, open the panel again. Expect `20`, `aria-pressed="true"` on `audio-mute-voice`, and the same values under `localStorage` key `meowmeta.audio.v1`.
3. Press `sfx-toggle`.
   - Expect `aria-pressed="true"`, `masterMuted: true` in `meowmeta.audio.v1`, and the same state after a reload. Press it again before the next step.
   - In a fresh profile set `localStorage` `meowmeta.sfx` to `"off"` and load the app. Expect `sfx-toggle` `aria-pressed="true"` and no `meowmeta.sfx` key left.
4. In the Shop, buy an item so that Dì Tư speaks (`shopkeeper-bubble` shows a line), then pick up, place, misplace and sell items of 2 different materials, and hover a cage cat.
   - Expect, by now, one `200` request for the `path` of every `FILE` cue of channels `sfx` and `voice` (they load after the first gesture), each requested once, and no `404`. `sfx.spec.ts` asserts that each action plays the foley buffer of that item's material (GDD Phụ lục D).
   - `audio.spec.ts` asserts the ducking: while the bubble shows, the music gain target is at most `0.4 ×` the set level, and it returns to the set level `2400ms` after the line appeared plus a `300ms` ramp. Since Phase 5 V7 the duck follows the typing instead: at most `0.4 ×` while the line types, and back at the set level `300ms` after it is fully typed, while the bubble still shows.
5. Press FIGHT, let the replay run at `1x`, then Skip.
   - Expect requests for the `path` of `music.battle`, `music.win` and `music.lose` when the replay starts. `audio.spec.ts` asserts the stinger: one `start()` of `music.win` on `WIN` or `music.lose` on `LOSS` when `round-result` shows, none on `DRAW`, and no second one after opening and closing the Combat Log from `round-result-log`.
   - Play on until the run ends (F-08). `audio.spec.ts` asserts the end screen: `music.win` on the Victory modal or `music.lose` on the Game Over summary, then `music.menu`. Reload on the end screen and click once; expect `music.menu` only.
6. Open `/dev/audio` (dev and e2e builds only).
   - Expect one row per cue of the manifest, grouped by channel, each with its `source`, `path` and license; every `SYNTH_PLACEHOLDER` row labelled "tạm". Press 3 rows of different channels; expect no console error. Copy the list of `SYNTH_PLACEHOLDER` cues into the report.
7. With the e2e manifest fixture that changes the `path` of one cue, reload and trigger that cue.
   - Expect the request to go to the new URL and none to the old one.

## F-14 Stack deploy chơi được (Phase 6)
Rules: GDD 7.3 "Topology Deploy".
Setup: create `.env` from `.env.example`, start the production deploy stack with `docker compose -f docker-compose.yml -f compose.deploy.yml up -d --build`, wait until `docker compose -f docker-compose.yml -f compose.deploy.yml ps` reports every service `healthy`, viewport `1280×720`, open `http://localhost:${MEOWMETA_WEB_PORT:-8080}` (default `http://localhost:8080`).
1. Open `http://localhost:8080/`.
   - Expect the class screen rendered cleanly, `GET /api/catalog` answered `200` through the nginx `/api/` proxy, no `404` on `/assets/**`, and `0` console errors / `0` page errors.
2. Verify the `e2e` profile is disabled in deploy: send `POST http://localhost:8080/api/test-fixtures/runs` with a valid `Idempotency-Key` and body.
   - Expect HTTP `404`.
3. Pick a class, enter Round 1 Shop, press FIGHT, wait out the countdown, watch or Skip the replay until `round-result` shows, and record `battleId` from the `201` reply of `POST /api/runs/{runId}/battles`.
4. Open `http://localhost:8080/replays/<battleId>` directly in a fresh browser context (no stored run).
   - Expect nginx SPA fallback to serve `index.html`, `GET /api/battles/<battleId>/replay` answered `200`, the shared replay playing to `BattleEnded` with `0` console errors and `0` page errors. Take a screenshot.

## F-15 Meta Winrate Dashboard (Phase 6)
Rules: GDD 7.3 "Pipeline Analytics, Bảng Metric & Topology Deploy" (Q1–Q4).
Setup: dev stack (`docker compose up -d` + `bootRun` for `game-server` and `meta-analytics` + `cd frontend && npm start`) or deploy stack (`docker compose -f docker-compose.yml -f compose.deploy.yml up -d --build`). Open Grafana at `http://localhost:${MEOWMETA_GRAFANA_PORT:-3000}` (default `http://localhost:3000`) and sign in with the credentials from `.env` (`GF_SECURITY_ADMIN_USER` / `GF_SECURITY_ADMIN_PASSWORD`).
1. Play battles in the UI and record the exact player-side counts by `class_code`, `subclass_code`, `item_code` (crafted items in the backpack grid at FIGHT time, excluding post-battle `crafted[]`), `outcome`, and `opponent_kind`.
   - With `1–2` battles recorded for a Class, open Grafana's provisioned dashboard **Meta Winrate** at default `min_samples = 3`; expect that Class NOT to show a noisy winrate row yet, while **Total Battles** reflects the exact battle count.
   - Continue playing until `>= 3` battles are recorded for a Class (and for full 3-panel verification at default `min_samples = 3`, craft 1 item after Round 1 and play `>= 3` battles with that crafted item equipped in the grid at FIGHT time, or play into Round 5+ to also exercise a chosen `subclass_code` alongside `NONE`). Wait one Prometheus scrape interval.
2. In Grafana, open the provisioned dashboard **Meta Winrate** (zero manual datasource or dashboard setup).
   - Expect `0` console errors, `0` page errors, and every panel rendered without Prometheus query errors:
     - **Total Battles** (`meowmeta_battles_total`) equals the total number of battles played.
     - **Rejected Events (DLT)** (`meowmeta_analytics_rejected_total`) shows `0` for valid gameplay battles.
     - **Class Winrate** (`meowmeta_battles_total`, labels `class_code`, `outcome`, `opponent_kind`) displays each Class with `>= min_samples` battles, showing both battle count and winrate `WIN / (WIN + LOSS + DRAW)` matching the battles played.
     - **Subclass Winrate** (`meowmeta_battles_total`, labels `subclass_code`, `outcome`, `opponent_kind`) displays each Subclass (including `NONE` for pre-Round-5 battles) with `>= min_samples` battles, matching the battles played.
     - **Crafted Item Winrate** (`meowmeta_crafted_item_battles_total`, labels `item_code`, `outcome`, `opponent_kind`) displays each crafted item equipped in the grid at FIGHT time across `>= min_samples` battles, matching the battles played (multiple copies in one battle counted once; post-battle auto-crafts excluded).
3. Switch the `opponent_kind` dashboard variable between `All`, `GHOST`, and `BOT`; expect **Total Battles** and all 3 winrate panels to filter strictly to battles matching the selected `opponent_kind`. Take a screenshot.

## F-16 Guest Mode, Rate Limit `429` & FTUE Round 1 (Phase 7)
Rules: GDD 7.3 "Phase 7 — Launch Hardening, Bot Army, In-Game `/meta`, PWA & Subdomain Proxy" (Q1).
1. Open the app in a fresh browser context (`localStorage` empty), pick a class and enter Round 1 Shop.
   - Expect `localStorage["meowmeta.guestId.v1"]` populated with a canonical UUID and the `POST /api/runs` request carrying header `X-Guest-Id` equal to that UUID.
   - Expect the FTUE coach card (`data-testid="ftue-coach"`) shown at step `1/3` without blocking backpack drag-and-drop (`R2`: dragging a shop item onto open grid cells succeeds while FTUE is open).
2. Click `data-testid="ftue-next"` through the steps or click `data-testid="ftue-skip"`.
   - Expect `localStorage["meowmeta.ftue.v1"] === "done"`, `ftue-coach` hidden, and remaining hidden after reload and in Round `2+`.
3. With `meowmeta.rate-limit.enabled=true` (non-`e2e` profile), verify ownership and rate limiting via `page.request`:
   - Sending a mutation on that Run with a different `X-Guest-Id` or without `X-Guest-Id` returns HTTP `403` (`application/problem+json`, `code: "FORBIDDEN"`).
   - Exceeding `10 req/phút` on `POST /api/runs` returns HTTP `429` (`application/problem+json`, `code: "RATE_LIMITED"`, header `Retry-After >= 1`), and UI displays a Vietnamese notice with `0` uncaught console/page errors.

## F-17 Trang `/meta` khớp API & PWA (Phase 7)
Rules: GDD 7.3 "Phase 7 — Launch Hardening, Bot Army, In-Game `/meta`, PWA & Subdomain Proxy".
1. From the class screen, click `data-testid="open-meta-button"` (or open `/meta` directly).
   - Expect `GET /api/meta/stats?opponentKind=ALL` answered `200`, `totalBattles` and the 3 tables (Class, Subclass, Crafted Item) matching the API payload, and `data-testid="open-grafana-link"` carrying `target="_blank"`, `rel="noopener noreferrer"`, and `href` matching `<meta name="meowmeta-grafana-url">`.
2. Switch the opponent filter between `ALL`, `GHOST`, and `BOT`.
   - Expect matching `GET /api/meta/stats?opponentKind=<value>` requests and updated table counts/winrates, with `0` console errors and `0` page errors.
3. Verify PWA metadata on the production build (`web` container or `dist/frontend/browser`):
   - `GET /manifest.webmanifest` returns HTTP `200` with `theme_color: "#1F1712"` and valid `icons[]`; every icon URL returns HTTP `200` (`192×192`, `512×512`, `512×512` maskable).
   - `GET /ngsw-worker.js` and `GET /ngsw.json` return HTTP `200` with `Cache-Control: no-cache`.

## F-18 Prod Subdomain Proxy & Grafana Anonymous Viewer (Phase 7)
Rules: GDD 7.3 "Phase 7 — Launch Hardening, Bot Army, In-Game `/meta`, PWA & Subdomain Proxy" (Q3).
Setup: start the production proxy overlay (`docker compose -f docker-compose.yml -f compose.deploy.yml -f compose.prod.yml up -d --build`, using `MEOWMETA_SCHEME=http` and a local domain such as `meowmeta.local` for local HTTP smoke testing).
1. Send requests through Caddy with `Host: play.<domain>` and `Host: api.<domain>`:
   - `GET /` with `Host: play.<domain>` serves the Angular app with `<meta name="meowmeta-grafana-url" content="http(s)://grafana.<domain>" />`.
   - `GET /api/catalog` with `Host: api.<domain>` returns HTTP `200` and honours CORS for `Origin: http(s)://play.<domain>`.
2. Send requests through Caddy with `Host: grafana.<domain>`:
   - Opening the home dashboard **Meta Winrate** works without login (Anonymous Read-Only Viewer) with `0` console/page errors.
   - `POST /api/dashboards/db` with `Host: grafana.<domain>` returns HTTP `401` or `403` (editing locked for anonymous viewers).


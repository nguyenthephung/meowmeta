# Feature Map — Playwright Verification Flows

An agent may report UI work done only after walking every flow of the `[ACTIVE]` phase (see `docs/ROADMAP.md`) in a real browser via Playwright MCP.

**Pass criteria for every flow:**
- `0` console errors and `0` uncaught page errors (read them with `browser_console_messages`).
- Every "Expect" line observed in the live page, not inferred from code.
- Evidence attached in the report: final screenshot path plus the console summary. Screenshots are not committed.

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
| F-09 | Round 8 Subclass pick | 5 |
| F-10 | Victory choice and Survival | 5 |

## F-00 App shell boots (Phase 1)
Setup: only `cd frontend && npm start` (no backend needed).
1. Open `http://localhost:4200` at `1280×720`.
2. Expect the heading `MeowMeta` in Chakra Petch on the wood background `#1F1712`.
3. Expect `0` console errors and `0` page errors. Take a screenshot.

## F-01 Choose a class and enter Round 1 (Phase 3)
1. On the class screen, pick each of the 4 classes in a fresh run.
2. Expect HUD `5/5` hearts, `0/10` trophies, Round `1`, `11` gold.
3. Expect `STARTER_BACKPACK` at `(2,2)`, the class bag at `(6,2)`, and the starter items at `0°` on these anchors `(x, y)` (GDD 2.1 starter layout rule):
   - `CHAOS`: `POP_CAT` `(6,2)`, `HONEYCOMB_SANDAL` `(7,2)`.
   - `RICH`: `MOTORBIKE_HELMET` `(6,2)` filling the class bag, `BELUGA` `(2,2)` in `STARTER_BACKPACK`.
   - `EMO`: `BANANA_CAT` `(6,2)`, `MEDICAL_MASK` `(7,2)`.
   - `TECH`: `FEATHER_DUSTER` `(6,2)`, `HUH_CAT` `(7,2)`, `DRIED_FISH` `(7,3)`.

## F-02 Buy, place, rotate, auto-swap, snap-back (Phase 3)
1. Drag a shop item over the grid; expect a green ghost on open cells and red over locked cells.
2. Press `R` and right-click while holding; expect a 90° clockwise rotation each time and no context menu.
3. Drop onto exactly one item; expect auto-swap (the old item is now held).
4. Drop overlapping two items; expect snap-back to origin and gold unchanged.
5. Reload; expect the server state to match what is on screen.

## F-03 Bag Mode (Phase 3)
1. Toggle Bag Mode; drag an empty starter bag and rotate it; expect it to move.
2. Try with a non-empty bag; expect it not to lift.
3. Try to sell a starter bag; expect a refusal.

## F-04 Star `★` highlight and recipe lines (Phase 3)
1. Place Pop Cat, then a food item on one of its stars; expect that star gold and the tooltip `1/N ★ active`.
2. Place a 2×2 item touching two stars of the same item; expect it counted once.
3. Place two Pop Cats adjacent to one Chili; expect one gold line (lower `(y, x)` Pop Cat) and one blue line.
4. Lock the gold line; expect it to turn blue.
5. Note the Live Build Stats Bar DPS, then place a food item on a free star of a Pop Cat; expect the DPS to rise (GDD 7.1).
6. Add weapons until stamina use per second exceeds stamina regen per second; expect the stamina bar to turn red.

## F-05 Sell, roll, reserve (Phase 3)
1. Sell an item; expect `floor(price × sellRefundPermille / 1000)` refunded, using the item's catalog `price` (not the On Sale price paid) and its `sellRefundPermille` (default `500`, GDD 2.5). A `5g` item at the default refunds half rounded down, `2g`; `PIGGY_BANK` (`1000`) refunds its full `4g`.
2. Reserve a slot and roll; expect `-2` gold and the reserved slot unchanged.

## F-06 Fight and watch the replay (Phase 4)
1. Press FIGHT; expect cooldown overlays, damage numbers, HP/Block/Stamina bars driven by the replay.
2. Switch `1x/2x/4x`, then Skip; expect the final HP to equal the `BattleEnded` state.
3. Expect the Combat Log Breakdown to list damage, block and healing per item.

## F-07 Post-battle auto-craft overlay (Phase 4)
1. Fight with a gold recipe line; expect the overlay naming the crafted item and its location (grid or storage).

## F-08 Full run (Phase 4)
1. Play rounds until 10 trophies or 0 hearts; expect the Victory modal or the Game Over summary.

## F-09 Round 8 Subclass pick (Phase 5)
1. Reach Round 8; expect a modal with exactly 3 relics of the run's class; pick one and expect its `1×1` relic in the backpack or storage.

## F-10 Victory choice and Survival (Phase 5)
1. Reach 10 trophies; choose Survival; expect Round 11.
2. Lose all hearts in Survival; expect the Victory summary, not Game Over (N2).

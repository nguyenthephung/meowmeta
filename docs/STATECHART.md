# MeowMeta Statecharts

State names match `RunStatus` / `RunPhase` in `docs/API_CONTRACT.yaml`. Rules come from `docs/GDD.md`; decision IDs (D1–D5, N2) refer to its locked decisions.

## 1. Run lifecycle

```mermaid
stateDiagram-v2
    [*] --> ClassSelect
    ClassSelect --> Shop: POST /api/runs {classCode}, round 1, gold = income base 7, streaks 0, freeRolls 0, then SHOP_START
    state "Shop (phase SHOP)" as Shop
    state "Battle (POST /battles, synchronous)" as Battle
    state "PostBattleCraft (D2 auto-craft)" as PostBattleCraft
    state "SubclassSelect (phase SUBCLASS_SELECT)" as SubclassSelect
    state "VictoryChoice (phase VICTORY_CHOICE)" as VictoryChoice
    state "Survival rounds 11-18 (status SURVIVAL)" as Survival
    state "Victory (status VICTORY)" as Victory
    state "GameOver (status GAME_OVER)" as GameOver

    Shop --> Battle: FIGHT
    Battle --> PostBattleCraft: BattleEnded, trophies, hearts and streaks updated
    PostBattleCraft --> RoundResult
    state RoundResult <<choice>>
    RoundResult --> GameOver: hearts == 0 and status IN_PROGRESS, phase ENDED
    RoundResult --> Victory: status IN_PROGRESS and trophies == 10 and round == 18, phase ENDED
    RoundResult --> VictoryChoice: status IN_PROGRESS and trophies == 10 and round < 18
    RoundResult --> GameOver: status IN_PROGRESS and round == 18 and hearts > 0 and trophies < 10, phase ENDED
    RoundResult --> Victory: status SURVIVAL and (round == 18 or hearts == 0), phase ENDED
    RoundResult --> SubclassSelect: round + 1 == subclassPickRound and no subclass, round += 1, credit round income, subclassOffer set
    RoundResult --> Shop: otherwise (round < 18), round += 1, credit round income, then SHOP_START
    SubclassSelect --> Shop: POST /subclass in subclassOffer, place relic (GDD 2.1), then SHOP_START and open the shop
    SubclassSelect --> SubclassSelect: POST /subclass outside subclassOffer (422 SUBCLASS_NOT_OFFERED) or any other mutation (422 WRONG_PHASE), state unchanged
    VictoryChoice --> Victory: POST /victory-choice STOP, phase ENDED
    VictoryChoice --> Survival: POST /victory-choice SURVIVAL, status SURVIVAL
    VictoryChoice --> VictoryChoice: any other mutation (422 WRONG_PHASE), state unchanged
    Survival --> Shop: round += 1, credit round income, then SHOP_START
    Victory --> [*]
    GameOver --> [*]
```

- Win `+1` trophy, loss `-1` heart, draw changes neither (GDD 1.1).
- Streaks are updated with trophies and hearts, at `BattleEnded` (GDD 1.2): `WIN` sets `winStreak += 1`, `lossStreak = 0`; `LOSS` sets `lossStreak += 1`, `winStreak = 0`; `DRAW` sets both to `0`.
- "Credit round income" (GDD 1.2) happens exactly once per new Round, on the transition that does `round += 1`, and before that Round's `SHOP_START`. In one step the server reads `G` = current gold, adds `base = 6 + min(round, 4)` (new round), `interest = min(floor(G / 10), cap)` (`cap = 0` by default, `3` for `RICH`) and `streak` (`+1` for a streak of `2–3`, `+2` for `4+`), stores the three parts in `economy.lastIncome`, resets `paidShopRolls = 0` (so the first paid roll of the new Round costs `economy.rollCost.base = 2g`), and sets `shop.freeRolls` to `1` if `lossStreak >= 3`, else `0`. Nothing between `SHOP_END` of the previous Shop and this step changes gold: battle, auto-craft, subclass pick and victory choice leave it alone. So `G` is the gold held when the battle result is recorded, `SHOP_END` gold included, and `SHOP_START` gold of the new Round comes after interest. Round 1 (run creation) credits `base = 7` only. A run that ends (`VICTORY` or `GAME_OVER`) credits nothing.
- In every phase, a standard run (`status IN_PROGRESS`) that finishes Round 18 with `hearts > 0` and `trophies < 10` ends with `status GAME_OVER`, `phase ENDED` (GDD 1.1). Every Round-18 result therefore leaves through an explicit branch, so `otherwise` only fires with `round < 18`.
- N2: once Victory is reached at 10 trophies, Survival can only end in `VICTORY`, never `GAME_OVER`.
- Survival rounds reuse the same `Shop → Battle → PostBattleCraft` loop with `status = SURVIVAL`; trophies keep counting (GDD 1.1).
- `RoundResult` branches are checked top to bottom. Hearts and trophies cannot both hit their limit in one battle (a win loses no heart). A standard run reaching 10 trophies in Round 18 has no Survival round left, so it ends in `VICTORY` without `VictoryChoice` (GDD 1.1).
- `RoundResult → SubclassSelect` is the transition that does `round += 1` and credits the round income for Round `subclassPickRound` (`catalog/rules.json`, `5`), exactly like `RoundResult → Shop`; `SubclassSelect → Shop` changes no round and credits no income, and only `SHOP_START` changes gold. It fires once per run: from Round 5 on the run has a subclass, so selling the relic never reopens it (GDD 1.2).
- `VictoryChoice` keeps `round`, `status IN_PROGRESS` and gold; income is credited only on `Survival → Shop`.
- Survival needs 10 trophies, so it starts at Round 11 or later and `SubclassSelect` (Round 5) is unreachable from it.
- While `phase` is `SUBCLASS_SELECT`, `VICTORY_CHOICE` or `ENDED`, every Shop, Grid, Crafting and Battle mutation returns `422 WRONG_PHASE` with the state unchanged; `POST /subclass` and `POST /victory-choice` are accepted only in their own phase, else `422 WRONG_PHASE`. Both run under the run lock with an `Idempotency-Key` like every mutation.

## 2. Shop interaction (client, pointer events)

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> HoldingItem: pointerdown on item (grid, storage, or shop slot)
    Idle --> Idle: pointerdown on a shop or stored bag (refused, BAG_MODE_REQUIRED)
    Idle --> BagMode: toggle Bag Mode
    BagMode --> HoldingBag: pointerdown on a movable bag (shop slot, Storage Box, or empty grid bag)
    BagMode --> Idle: toggle Bag Mode

    state HoldingItem {
        [*] --> GhostEvaluate
        GhostEvaluate --> GhostValid: all cells on open cells, overlaps <= 1 item
        GhostEvaluate --> GhostInvalid: off grid, on locked cell, or overlaps >= 2 items
        GhostValid --> GhostEvaluate: pointermove / R / right-click rotate
        GhostInvalid --> GhostEvaluate: pointermove / R / right-click rotate
    }

    HoldingItem --> Placed: pointerup on GhostValid, no overlap
    HoldingItem --> AutoSwap: pointerup on GhostValid, overlaps exactly 1 item
    HoldingItem --> SnapBack: pointerup on GhostInvalid
    HoldingItem --> SnapBack: pointerup from a shop slot on GhostValid or over Storage Box (gold < offer price), no request sent
    HoldingItem --> SnapBack: pointerup from a shop slot over Sell zone (NOT_OWNED), no request sent
    HoldingItem --> SnapBack: pointerup outside the grid, Storage Box and Sell zone (NO_DROP_ZONE), no request sent
    HoldingItem --> SnapBack: shop slot offer changed under the held piece (Roll reply or slot emptied), no request sent
    HoldingItem --> SnapBack: any failed mutation (409/422, other HTTP error, or network failure) drops queued commands and rolls back to server state, held piece no longer at its origin
    HoldingItem --> Sold: pointerup over Sell zone (owned item, from grid or Storage Box)
    HoldingItem --> Stored: pointerup over Storage Box (not full)
    AutoSwap --> HoldingItem: displaced item is now held
    Placed --> Idle
    SnapBack --> Idle: item returns to its origin, or after a rollback is shown where server state has it (gone if the server never had it)
    Sold --> Idle
    Stored --> Idle

    state "Bag placed" as BagPlaced
    state "Bag stored" as BagStored
    state "Bag sold" as BagSold
    state "Bag snap back" as BagSnapBack

    HoldingBag --> BagPlaced: pointerup on a valid bag ghost, grid or stored bag moved, shop bag bought onto the grid
    HoldingBag --> BagStored: pointerup over Storage Box (not full), shop bag bought into it or stored bag kept
    HoldingBag --> BagSold: pointerup over Sell zone (grid or stored bag, sellable)
    HoldingBag --> BagSnapBack: pointerup on an invalid bag ghost (off grid or overlaps a bag) or outside every zone
    HoldingBag --> BagSnapBack: pointerup from a shop slot on a valid bag ghost or over Storage Box (gold < offer price), no request sent
    HoldingBag --> BagSnapBack: pointerup over Storage Box (grid bag, BAG_STAYS_ON_GRID)
    HoldingBag --> BagSnapBack: pointerup over Sell zone (shop bag, or sellable false)
    HoldingBag --> BagSnapBack: shop slot offer changed under the held bag (Roll reply or slot emptied), no request sent
    HoldingBag --> BagSnapBack: any failed mutation (409/422, other HTTP error, or network failure) drops queued commands and rolls back to server state, held bag no longer at its origin
    BagPlaced --> BagMode
    BagStored --> BagMode
    BagSold --> BagMode
    BagSnapBack --> BagMode: bag returns to its origin, or after a rollback is shown where server state has it (gone if the server never had it)
```

- Every terminal transition (`Placed`, `AutoSwap`, `Sold`, `Stored`, buy) is applied optimistically and sent with an `Idempotency-Key`; any failed mutation (`409`/`422`, other HTTP error, or network failure) drops the queued commands and rolls the UI back to the last server `RunState`.
- Bags: `sellable: false` bags never reach `Sold`; only empty `movable: true` bags enter `HoldingBag` (D3).
- Every bag lifts only in `BagMode`, including a shop bag being bought. A grid bag never moves into the Storage Box: no request does that, so the client snaps it back.
- A drag from a shop slot is released against `gold >= ShopOffer.price`, which is already the sale price when `onSale` (GDD 2.5). Below that price the piece snaps back and no request is sent, so a shop drag reaches `Placed`, `AutoSwap`, `Stored`, `Bag placed` or `Bag stored` only when the run can pay.
- Replies can land while a piece is held: mutations apply optimistically, and a just-bought item or bag carries a provisional instance id until its buy reply arrives. When a reply renames the held piece's instance id from the provisional id to the server id, the piece stays held under the server id and the drag continues.
- A server reply that breaks `docs/API_CONTRACT.yaml` is not a failed mutation; it halts the client. That covers a malformed `RunState`, a `409`/`422` with a malformed problem body, and a buy reply that does not add exactly one new instance id. The error is reported once, a held piece snaps back as after a rollback, the screen shows the last confirmed server `RunState` and asks the player to reload, and no later mutation is predicted or sent. Only a page reload leaves the halted client.

## 3. Battle tick (engine, D1)

```mermaid
stateDiagram-v2
    [*] --> Tick0
    state "Tick 0: coin toss (SeededRng), star matrix, bag effects, BATTLE_START then AFTER_BATTLE_START effects per side in (y,x)" as Tick0
    Tick0 --> Stamina
    state "t = 1..600" as Loop {
        state "1. Stamina regen (+100 milli-stamina fixed, skip if StaminaFrozen)" as Stamina
        state "2. Cooldown progress (combinedSpeed capped at 2000, skip if ItemFrozen)" as Cooldown
        state "3. Trigger ready items: first side, then other; each side (y,x); max 1 per item per tick; progress -= cooldownMs" as Trigger
        state "4. Status ticks in order BURN (t%15), POISON (t%20, or ENEMY_STATUS_TICK_INTERVAL of the other side), REGEN (t%20); first side first" as Status
        state "5. Fatigue (t >= fatigue.startTick from catalog/rules.json, every 10 ticks, less FATIGUE_DAMAGE_REDUCTION)" as Fatigue
        state "6. End check: revive, then HP == 0" as EndCheck
        Stamina --> Cooldown
        Cooldown --> Trigger
        Trigger --> Status
        Status --> Fatigue
        Fatigue --> EndCheck
    }
    state EndResult <<choice>>
    EndCheck --> EndResult
    EndResult --> Ended: one side at 0 HP (winner is the other side) or both at 0 HP (DRAW)
    EndResult --> Ended: t == 600 (DRAW)
    EndResult --> Stamina: otherwise t += 1
    Ended --> [*]
```

- Inside step 3 an attack resolves: stamina check (`OutOfStamina` only, no `ItemTriggered`, no stamina spent, progress `-= 700`, retried once progress reaches `cooldownMs` again) → accuracy (`AttackResolved.isMissed`; on miss with `BLIND > 0`, consumes `1` stack of `BLIND` and emits `StatusChanged(BLIND, -1)`) → crit → DivineShield → Block → HP → Vampirism, Thorns → `ON_CRIT` on a crit → gem on-hit. `ON_OWN_ITEM_TRIGGERED` runs after the whole activation (GDD 6.3).
- Subclass relics have no engine branch: Abyssal Cry and Fatigue Monarch behave through `ENEMY_STATUS_TICK_INTERVAL` and `FATIGUE_DAMAGE_REDUCTION` in their catalog data (GDD Phụ lục C).
- HP floors at `0`. Death is only evaluated at step 6, so both heroes can reach `0` HP in the same tick (DRAW).

## 4. Post-battle crafting (D2)

```mermaid
stateDiagram-v2
    [*] --> CollectPairs
    state "Collect adjacent pairs matching a recipe (primary = Nguyen Lieu 1)" as CollectPairs
    state "Sort by primary anchor (y,x), then recipes.json index, then secondary anchor (y,x)" as Sort
    state "Next pair" as Next
    state Eligible <<choice>>
    state "Craft: consume both, place result at primary anchor + rotation" as Craft
    state "Fits in grid?" as Fits
    state FitChoice <<choice>>
    state "Place in grid" as InGrid
    state "Place in Storage Box" as InStorage
    state "Skip (line stays BLUE)" as Skip

    CollectPairs --> Sort
    Sort --> Next
    Next --> Eligible
    Eligible --> Skip: locked, or an ingredient already consumed
    Eligible --> Fits: otherwise
    Fits --> FitChoice
    FitChoice --> InGrid: fits at primary anchor
    FitChoice --> InStorage: does not fit, storage < 12
    FitChoice --> Skip: does not fit, storage full
    InGrid --> Craft
    InStorage --> Craft
    Craft --> Next
    Skip --> Next
    Next --> [*]: no pairs left
```

- A Lock covers one pair (one recipe line) only and does not reserve its two items: an ingredient that also belongs to another eligible pair can still be crafted through that pair. To keep an item out of every craft, lock every pair that contains it.
- Results created in this pass never join another pair in the same pass (no chaining).
- Each craft consumes exactly 2 items and creates exactly 1 (recipe conservation invariant).

## 5. Replay player (client)

```mermaid
stateDiagram-v2
    state "Shop (phase SHOP)" as Shop
    state "FightCountdown (3000ms, no request yet, Shop and Grid input locked)" as FightCountdown
    state "Fighting (POST /battles in flight)" as Fighting
    state "Halted (contract-breaking reply, section 2)" as Halted
    state "Playing (100ms per tick at 1x, 50ms at 2x, 25ms at 4x)" as Playing
    state "Hitstop (clock held 60ms real time per crit)" as Hitstop
    state "Finisher (last 3 ticks of a won battle, 200ms real time per tick)" as Finisher
    state "HoldingEnd (HOLDING_END, 700ms post-KO hold at totalTicks, 0ms on Skip or reduced motion)" as HoldingEnd
    state "NewRunConfirm (in-page dialog, Shop input locked)" as NewRunConfirm
    state "Ended (state of BattleEnded leftFinal and rightFinal)" as Ended
    state "ReadRun (GET /api/runs/runId, sent at Ended)" as ReadRun
    state "RoundResult (trophies, hearts, income of the round)" as RoundResult
    state "CombatLog (Combat Log Breakdown from summary)" as CombatLog
    state CraftCheck <<choice>>
    state "CraftOverlay (crafted item names and placedIn)" as CraftOverlay
    state RunCheck <<choice>>
    state "SubclassSelect modal (phase SUBCLASS_SELECT, 3 relic cards)" as SubclassModal
    state "VictoryChoice modal (phase VICTORY_CHOICE, Stop or Survival)" as VictoryChoiceModal
    state "Victory modal (status VICTORY, no Survival button)" as Victory
    state "GameOver summary (status GAME_OVER)" as GameOver

    [*] --> Shop
    Shop --> NewRunConfirm: New run button, no request
    NewRunConfirm --> Shop: Stay, Esc or click outside, run kept
    NewRunConfirm --> ClassSelect: Abandon run
    Shop --> FightCountdown: FIGHT, no request
    FightCountdown --> Shop: FIGHT again (Cancel) or Esc, no request, run unchanged
    FightCountdown --> Fighting: 3000ms elapsed, POST /battles with Idempotency-Key
    Fighting --> Shop: 409/422, other HTTP error, or network failure, rolled back to the last server RunState
    Fighting --> Halted: reply breaks docs/API_CONTRACT.yaml
    Fighting --> Playing: 201 BattleReplay parsed, clock at tick 0
    Playing --> Playing: 1x / 2x / 4x, current tick kept
    Playing --> Hitstop: clock reaches a tick with AttackResolved isCrit true
    Hitstop --> Playing: 60ms per crit of that tick elapsed
    Playing --> Finisher: clock reaches tick max(1, totalTicks - 2), winner LEFT or RIGHT, no reduced motion
    Finisher --> Finisher: crit holds the clock 60ms, speed change kept
    Finisher --> HoldingEnd: clock passes totalTicks, no reduced motion
    Finisher --> Ended: Skip
    Playing --> HoldingEnd: clock passes totalTicks, no reduced motion
    Playing --> Ended: clock passes totalTicks with reduced motion
    Playing --> Ended: Skip
    Hitstop --> Ended: Skip, remaining hitstop dropped
    HoldingEnd --> Ended: 700ms elapsed
    HoldingEnd --> Ended: Skip
    Ended --> ReadRun
    ReadRun --> RoundResult: RunState parsed
    ReadRun --> Halted: reply breaks docs/API_CONTRACT.yaml
    RoundResult --> RoundResult: pointerdown or keydown, animations jump to the final state
    RoundResult --> CombatLog: Battle log button
    CombatLog --> RoundResult: close, final state
    RoundResult --> CraftCheck: Continue
    CraftCheck --> CraftOverlay: crafted not empty
    CraftCheck --> RunCheck: crafted empty
    CraftOverlay --> RunCheck: close
    RunCheck --> Shop: phase SHOP, next round
    RunCheck --> SubclassModal: phase SUBCLASS_SELECT
    RunCheck --> VictoryChoiceModal: phase VICTORY_CHOICE
    RunCheck --> Victory: status VICTORY, phase ENDED
    RunCheck --> GameOver: status GAME_OVER, phase ENDED
    SubclassModal --> Shop: POST /subclass 200, RunState applied
    SubclassModal --> SubclassModal: 409/422, other HTTP error, or network failure, last server RunState kept
    SubclassModal --> Halted: reply breaks docs/API_CONTRACT.yaml
    VictoryChoiceModal --> Victory: POST /victory-choice STOP 200
    VictoryChoiceModal --> Shop: POST /victory-choice SURVIVAL 200, next round
    VictoryChoiceModal --> VictoryChoiceModal: 409/422, other HTTP error, or network failure, last server RunState kept
    VictoryChoiceModal --> Halted: reply breaks docs/API_CONTRACT.yaml
    Victory --> ClassSelect: New run
    GameOver --> ClassSelect: New run
    ClassSelect --> [*]
```

- A FIGHT failure follows section 2: a `409`/`422`, other HTTP error or network failure rolls the Shop back to the last server `RunState`; a reply that breaks `docs/API_CONTRACT.yaml` halts the client.
- Playback timing is GDD 7.1 "Nhịp phát": hitstop is `60ms` real time per `AttackResolved` with `isCrit: true` at every speed, and Skip jumps to the `BattleEnded` state without hitstop. Only `BattleReplayScheduler` drives the clock (N3).
- `Finisher` is GDD 7.1 "Đòn kết liễu" (Q9, Phase 5 T6): when `BattleEnded.winner` is `LEFT` or `RIGHT`, ticks `max(1, totalTicks − 2) .. totalTicks` play at `200ms` real time each at every speed, crit hitstop still adds `60ms`. A `DRAW`, Skip or `prefers-reduced-motion: reduce` never enters it. It changes only the clock; events, hero state and `leftFinal` / `rightFinal` are unchanged.
- `NewRunConfirm` is GDD 7.1 "Ván mới" (QU9): the HUD button sends no request; only "Bỏ Run" leaves for the class screen, where picking a class sends `POST /api/runs`. The end screens' new-run button goes to the class screen without this dialog, because the run is already `ENDED`.
- `FightCountdown` is GDD 7.1 "Nút chính ĐÁNH!" (QV8, Phase 5 V4): FIGHT starts a `3000ms` Shop timer instead of sending the request; the button reads "Hủy · 3/2/1". Pressing it again or `Esc` returns to `Shop` with no request and the run unchanged. While counting, every Shop and Grid input of section 2 is refused (no piece lifts, no Roll, Reserve or Bag Mode) and the "Ván mới" and "Công thức" buttons are disabled. `prefers-reduced-motion: reduce` still counts the full `3000ms`. A reload during the countdown reopens the Shop with no battle. This is the only exception to R2 (GDD 7.1.1).
- `HoldingEnd` (Phase 6.5, GDD 7.1 "Nhịp phát"): after `totalTicks`, `BattleReplayScheduler` holds at `lastTick` for `700ms` real time (`postEndHoldMs = 700`) so the HP drain and KO state settle before entering `Ended`. `Skip` or `prefers-reduced-motion: reduce` sets `postEndHoldMs = 0` and enters `Ended` immediately.
- `RoundResult` here is the client screen of GDD 7.1 "Màn kết quả Round" (QV12, Phase 5 V6; upgraded to a 4-stage WAAPI reveal in Phase 6.5: Banner `0–450ms` → Trophy/Heart `550–1450ms` → Income+Coins `1550–2150ms` → Buttons `2200–2450ms`, or `1550ms` without income); it is not the server choice of the same name in section 1. It adds no mutation. `ReadRun` now runs right at `Ended` so the screen can show `economy.lastIncome`. "Continue" (`round-result-continue`) goes on the way closing the Combat Log did before V6; "Battle log" (`round-result-log`) opens the Combat Log, and closing it returns to `RoundResult` in its final state. The round income line is shown only when the parsed `RunState` has `phase` `SHOP` or `SUBCLASS_SELECT`: `ENDED` credits no income, and `VICTORY_CHOICE` credits it only on Survival (section 1), so its `lastIncome` is the previous Round's.
- `CraftOverlay` is entered only when `BattleReplay.crafted` is not empty.
- `POST /battles` advances the run on the server before it replies, so a reload anywhere from `Fighting` to `CraftOverlay`, `RoundResult` included, opens straight from the current `RunState`: the replay, round result, Combat Log and overlay are not shown again. A reload on `Victory` or `GameOver` shows the same screen.
- `RunCheck` covers every `phase` of section 1. A reload on `SubclassModal` or `VictoryChoiceModal` opens the same modal from `RunState`, so both are reached either after a battle or straight from a reload.
- The Victory modal and the Game Over summary both show Round, trophies, hearts and class from `RunState` (GDD 7.1).

### 5.1 Shared replay link (client, route `replays/:battleId`)

```mermaid
stateDiagram-v2
    state "Loading (GET /api/battles/battleId/replay)" as Loading
    state "NotFound (message and a link to /)" as NotFound
    state "Halted (contract-breaking reply, section 2)" as SharedHalted
    state "Playing (same clock, speeds, hitstop and Skip as section 5)" as SharedPlaying
    state "Ended (BattleEnded state, Open Log shows the Combat Log)" as SharedEnded

    [*] --> NotFound: battleId is not a UUID, no request sent
    [*] --> Loading: battleId is a UUID
    Loading --> NotFound: 404 or 400 problem, or network failure
    Loading --> SharedHalted: reply breaks docs/API_CONTRACT.yaml
    Loading --> SharedPlaying: 200 PublicReplay parsed, clock at tick 0
    SharedPlaying --> SharedEnded: clock passes totalTicks, or Skip
    SharedEnded --> SharedEnded: open and close the Combat Log
    SharedEnded --> [*]: Ve MeowMeta button navigates to /
    NotFound --> [*]: Ve MeowMeta button navigates to /
```

- The route never calls `/api/runs/**` and never changes a run: closing the Combat Log returns to `SharedEnded`, not to a Shop (GDD 7.1 "Chia sẻ replay").
- `PublicReplay` has no `runId`, `crafted` or run-progress fields, so a link holder cannot address a run (`docs/API_CONTRACT.yaml`).

## 6. Analytics outbox row lifecycle (Phase 6, Q4)

```mermaid
stateDiagram-v2
    state "PENDING (published_at NULL)" as Pending
    state "PUBLISHED (published_at set)" as Published

    [*] --> Pending: battle transaction commits (battles, runs, idempotency_records, analytics_outbox)
    Pending --> Pending: relay publish fails or times out, attempts += 1, last_error recorded
    Pending --> Published: Kafka broker acks message keyed by battleId, attempts += 1, last_error cleared
    Published --> [*]
```

- One `analytics_outbox` row is inserted in the same PostgreSQL transaction as `POST /api/runs/{runId}/battles` (`BattleService.fight`). Replaying the same `Idempotency-Key` returns the stored `201` response without inserting a second outbox row (GDD 7.3).
- When Kafka is down, `POST /battles` still commits and returns `201` with the outbox row in `PENDING`. The background relay polls batches of `PENDING` rows ordered by `created_at ASC` using `FOR UPDATE SKIP LOCKED` and retries until Kafka acknowledges the record.
- Delivery is at-least-once: a crash after broker ack before the `PUBLISHED` update leaves the row `PENDING` and causes a resend on the next poll. `meta-analytics` deduplicates by `battleId` so winrate counters increment at most once per battle (GDD 7.3).


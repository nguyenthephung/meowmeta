# MeowMeta Statecharts

State names match `RunStatus` / `RunPhase` in `docs/API_CONTRACT.yaml`. Rules come from `docs/GDD.md`; decision IDs (D1–D5, N2) refer to its locked decisions.

## 1. Run lifecycle

```mermaid
stateDiagram-v2
    [*] --> ClassSelect
    ClassSelect --> Shop: POST /api/runs {classCode}
    state "Shop (phase SHOP)" as Shop
    state "Battle (POST /battles, synchronous)" as Battle
    state "PostBattleCraft (D2 auto-craft)" as PostBattleCraft
    state "SubclassSelect (phase SUBCLASS_SELECT)" as SubclassSelect
    state "VictoryChoice (phase VICTORY_CHOICE)" as VictoryChoice
    state "Survival rounds 11-18 (status SURVIVAL)" as Survival
    state "Victory (status VICTORY)" as Victory
    state "GameOver (status GAME_OVER)" as GameOver

    Shop --> Battle: FIGHT
    Battle --> PostBattleCraft: BattleEnded
    PostBattleCraft --> RoundResult
    state RoundResult <<choice>>
    RoundResult --> GameOver: hearts == 0 and status IN_PROGRESS
    RoundResult --> GameOver: status IN_PROGRESS and round == 18 and hearts > 0 and trophies < 10, phase ENDED
    RoundResult --> Victory: before Phase 5, trophies == 10 and status IN_PROGRESS, phase ENDED
    RoundResult --> VictoryChoice: from Phase 5, trophies == 10 and status IN_PROGRESS
    RoundResult --> Victory: status SURVIVAL and (round == 18 or hearts == 0)
    RoundResult --> SubclassSelect: from Phase 5, next round == 8 and no subclass
    RoundResult --> Shop: otherwise (round < 18), round += 1, gold += 10 + min(round, 6)
    SubclassSelect --> Shop: POST /subclass (1 of 3 relics)
    VictoryChoice --> Victory: STOP
    VictoryChoice --> Survival: SURVIVAL
    Survival --> Shop: round += 1
    Victory --> [*]
    GameOver --> [*]
```

- Win `+1` trophy, loss `-1` heart, draw changes nothing (GDD 1.1).
- In every phase, a standard run (`status IN_PROGRESS`) that finishes Round 18 with `hearts > 0` and `trophies < 10` ends with `status GAME_OVER`, `phase ENDED` (GDD 1.1). Every Round-18 result therefore leaves through an explicit branch, so `otherwise` only fires with `round < 18`.
- N2: once Victory is reached at 10 trophies, Survival can only end in `VICTORY`, never `GAME_OVER`.
- Survival rounds reuse the same `Shop → Battle → PostBattleCraft` loop with `status = SURVIVAL`.
- Phase-dependent branches: `SubclassSelect` and `VictoryChoice` are enabled from Phase 5. Before Phase 5, reaching 10 trophies sets `status VICTORY` and `phase ENDED`, round 8 is an ordinary Shop round, and Survival is unreachable.

## 2. Shop interaction (client, pointer events)

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> HoldingItem: pointerdown on item (grid, storage, or shop slot)
    Idle --> BagMode: toggle Bag Mode
    BagMode --> HoldingBag: pointerdown on an empty movable bag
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
    HoldingItem --> Sold: pointerup over Sell zone
    HoldingItem --> Stored: pointerup over Storage Box (not full)
    AutoSwap --> HoldingItem: displaced item is now held
    Placed --> Idle
    SnapBack --> Idle: item returns to its origin
    Sold --> Idle
    Stored --> Idle

    HoldingBag --> BagMode: pointerup (valid: placed, invalid: snap back)
```

- Every terminal transition (`Placed`, `AutoSwap`, `Sold`, `Stored`, buy) is applied optimistically and sent with an `Idempotency-Key`; a `409`/`422` reply rolls the UI back to server state.
- Bags: `sellable: false` bags never reach `Sold`; only empty `movable: true` bags enter `HoldingBag` (D3).

## 3. Battle tick (engine, D1)

```mermaid
stateDiagram-v2
    [*] --> Tick0
    state "Tick 0: coin toss (SeededRng), star matrix, bag effects, BATTLE_START effects per side in (y,x)" as Tick0
    Tick0 --> Stamina
    state "t = 1..600" as Loop {
        state "1. Stamina regen (skip if StaminaFrozen)" as Stamina
        state "2. Cooldown progress (skip if ItemFrozen)" as Cooldown
        state "3. Trigger ready items: first side, then other; each side (y,x); max 1 per item per tick; progress -= cooldownMs" as Trigger
        state "4. Status ticks in order BURN (t%15), POISON (t%20, Abyssal Cry t%15), REGEN (t%20); first side first" as Status
        state "5. Fatigue (t >= 180, every 10 ticks)" as Fatigue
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

- Inside step 3 an attack resolves: stamina check (`OutOfStamina` only, no `ItemTriggered`, no stamina spent, progress `-= 500`, retried once progress reaches `cooldownMs` again) → accuracy (`AttackResolved.isMissed`) → crit → DivineShield → Block → HP → Vampirism, Thorns, gem on-hit.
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

- Results created in this pass never join another pair in the same pass (no chaining).
- Each craft consumes exactly 2 items and creates exactly 1 (recipe conservation invariant).

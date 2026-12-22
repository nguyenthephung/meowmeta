---
inclusion: fileMatch
fileMatchPattern: "backend/battle-engine/**"
---

# Battle Engine Rules (Pure Java 21)

- Keep `backend/battle-engine` 100% framework-free: pure Java 21 only (zero Spring, Jakarta, or JPA imports).
- Use fixed-point integer arithmetic (`int`/`long`, e.g., milli-stamina and milliseconds) for every cooldown, speed multiplier, damage, crit, and status calculation; keep `float`/`double` out of combat math.
- Draw every random decision from `SeededRng(battleSeed)`; keep wall-clock time (`Instant.now()`, `System.currentTimeMillis()`) and unseeded RNG out of the engine.
- Read item, bag, recipe, class, and subclass definitions from data-driven `catalog/` models so adding content requires zero engine rewrites.
- Preserve all 6 `jqwik` invariants: determinism, `<= 600` tick termination (Fatigue at tick 180), valid non-overlapping `7×9` grid & 4×90° rotation identity, bounded non-negative stats, star (`★`) idempotency per target item, and exact 2-to-1 recipe conservation.
- Emit complete `BattleEvent` records (sealed interface) plus `CombatStatsSummary` so the Angular replay player never drifts from server state.

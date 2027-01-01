# MeowMeta — Architecture Deep Dive

This document explains the **5 core architectural decisions** behind MeowMeta, why each boundary exists, how it is enforced mechanically, and where it lives in the codebase.

---

## 1. Pure Java 21 Fixed-Point Deterministic Engine

### Problem
In an async PvP auto-battler with shareable replays (`GET /api/battles/{battleId}/replay`), combat simulation must be **100% reproducible** across JVMs, CPU architectures, and future replays. Floating-point drift, wall-clock calls, unseeded randomness, or accidental Spring/JPA coupling inside combat logic would break replay determinism and prevent running fast property-based tests.

### Design
- **Isolated Gradle module:** [`backend/battle-engine/`](../backend/battle-engine/) has zero Spring, Jakarta, or persistence dependencies.
- **Fixed-point integer simulation:** Defined in [`EngineLimits.java`](../backend/battle-engine/src/main/java/dev/meowmeta/engine/EngineLimits.java):
  - `TICK_MS = 100` (10 ticks per second)
  - `MAX_TICKS = 600` (hard 60-second combat cap with fatigue escalation)
  - `STAMINA_CAP_MILLI = 5_000` (milli-stamina integers; permille `1000 = 100%`)
  - `GRID_COLUMNS = 9`, `GRID_ROWS = 7`
- **Explicit deterministic RNG:** Every random roll flows through `SeededRng` (`backend/battle-engine/src/main/java/dev/meowmeta/engine/rng/`) initialized from a `battleSeed` derived per run/round.
- **Data-driven execution:** `BattleSimulator`, `EffectInterpreter`, `StarSolver`, and `RecipeCrafter` execute purely over typed records loaded from `catalog/*.json`.

```mermaid
flowchart LR
  Catalog["catalog/*.json\n(96 items, 30 recipes,\n9 bags, 4 classes, 12 subclasses)"]
  Loadout["Player & Opponent\n7x9 Loadout + SeededRng"]
  Sim["BattleSimulator\n(100ms fixed-point tick,\nMAX_TICKS = 600)"]
  Out["BattleEvent[] +\nCombatStatsSummary"]

  Catalog --> Sim
  Loadout --> Sim
  Sim --> Out
```

### Mechanical Enforcement
- **4 ArchUnit Rules** in [`EngineArchitectureRules.java`](../backend/battle-engine/src/test/java/dev/meowmeta/engine/architecture/EngineArchitectureRules.java), executed by [`EngineArchitectureTest.java`](../backend/battle-engine/src/test/java/dev/meowmeta/engine/architecture/EngineArchitectureTest.java) and negatively verified by [`EngineArchitectureRulesFireTest.java`](../backend/battle-engine/src/test/java/dev/meowmeta/engine/architecture/EngineArchitectureRulesFireTest.java):
  1. `NO_FRAMEWORK_DEPENDENCIES` (`org.springframework..`, `jakarta..`, `javax.persistence..`)
  2. `NO_UNSEEDED_RANDOMNESS` (`Math.random`, `StrictMath.random`, `Random`, `SecureRandom`, `ThreadLocalRandom`)
  3. `NO_WALL_CLOCK` (`System.currentTimeMillis`, `nanoTime`, `java.time.*.now()`, `Clock`, `InstantSource`)
  4. `NO_FLOATING_POINT_SIGNATURES` (`float`, `double`, `Float`, `Double` fields/params/returns)
- **Property-Based Testing (`jqwik`):** **17** `@Property` tests across `BattleProperties`, `StatusProperties`, `CraftProperties`, `GridProperties`, and `StarProperties` verifying **6 core invariants** (byte-identical determinism, termination `<= 600` ticks, non-overlapping `7×9` grid + 4×90° rotation identity, bounded non-negative stats, star idempotency, recipe conservation).
- **Measured Test Suite:** **838** tests passing (`0` failed, `95.09s` across `44` suites).

---

## 2. Concurrency & Abuse Control: Redisson Lock, Idempotency & RFC 9457 Rate Limiting

### Problem
Shop and backpack mutations (`buy`, `sell`, `roll`, `place`, `rotate`, `battles`) mutate gold, inventory, and run phase. Double-clicks, network retries, or concurrent browser tabs on the same run could duplicate gold, double-buy an offer, or trigger duplicate battles. Because MeowMeta uses **zero-login Guest Mode** (`X-Guest-Id`), public endpoints also need fair abuse protection without introducing OAuth friction.

### Design
Every state-mutating request passes through a strict outer-to-inner pipeline in `backend/game-server/src/main/java/dev/meowmeta/server/web/`:

1. **Redis Token-Bucket Rate Limiting ([`RateLimitFilter.java`](../backend/game-server/src/main/java/dev/meowmeta/server/web/RateLimitFilter.java)):**
   - Uses Redisson `RRateLimiter` (`RateType.OVERALL`, 1-minute window) keyed by `meowmeta:rl:{bucket}:{guest:<id>|ip:<addr>}`.
   - Three independent buckets configured via [`RateLimitProperties.java`](../backend/game-server/src/main/java/dev/meowmeta/server/web/RateLimitProperties.java):
     - `create-run` (`POST /api/runs`): `10 req/min`
     - `mutations` (all non-GET `/api/runs/{runId}/...`): `180 req/min`
     - `public-read` (`GET /api/meta/stats`, `GET /api/battles/{id}/replay`): `60 req/min`
   - Rejects overflow with HTTP `429 Too Many Requests`, `Retry-After: 60`, and RFC 9457 `application/problem+json` (`code: RATE_LIMITED`).
2. **Per-Run Distributed Lock ([`RunLock.java`](../backend/game-server/src/main/java/dev/meowmeta/server/web/RunLock.java)):**
   - Acquires Redisson `RLock` (`meowmeta:run-lock:{runId}`) with non-blocking `tryLock()`.
   - Concurrent mutations fail fast with HTTP `409 Conflict` (`RUN_LOCKED`) rather than queueing and mutating stale state.
3. **Soft Guest Ownership & Transactional Idempotency ([`RunMutations.java`](../backend/game-server/src/main/java/dev/meowmeta/server/web/RunMutations.java), [`IdempotencyStore.java`](../backend/game-server/src/main/java/dev/meowmeta/server/web/IdempotencyStore.java)):**
   - Validates `X-Guest-Id` ownership, then executes the domain mutation and persists the `Idempotency-Key` response payload inside the same PostgreSQL transaction.

```mermaid
sequenceDiagram
  participant Client as Angular Client
  participant RL as RateLimitFilter (Redisson RRateLimiter)
  participant Lock as RunLock (Redisson RLock)
  participant Idem as IdempotencyStore + Postgres

  Client->>RL: POST /api/runs/{runId}/shop/buy (X-Guest-Id, Idempotency-Key)
  alt Bucket exhausted
    RL-->>Client: 429 application/problem+json (Retry-After: 60)
  else Allowed
    RL->>Lock: tryLock("meowmeta:run-lock:{runId}")
    alt Contention
      Lock-->>Client: 409 RUN_LOCKED
    else Acquired
      Lock->>Idem: Check owner + Idempotency-Key in DB transaction
      alt Replay of seen key
        Idem-->>Client: Stored response (no re-execution)
      else New key
        Idem->>Idem: Mutate Run + Save Idempotency record
        Idem-->>Client: 200 OK (RunState)
      end
      Lock->>Lock: unlock()
    end
  end
```

---

## 3. Async PvP Ghost Matchmaking: Quality Gate, Balance Versioning & 72-Bot Army

### Problem
In async PvP, players fight snapshots ("ghosts") of other players' boards at the same round. Three failure modes ruin gameplay:
1. Empty or intentionally thrown boards polluting the matchmaking pool.
2. Stale ghosts from an older balance patch breaking fairness after tuning.
3. Cold-start launches where high rounds (Rounds 11–18 Survival Mode) have too few human ghosts.

### Design
- **Ghost Quality Gate ([`GhostSanityGate.java`](../backend/game-server/src/main/java/dev/meowmeta/server/battle/GhostSanityGate.java)):** A player board is only eligible for the matchmaking pool if it has at least `MIN_GRID_ITEMS = 2` items placed on the `7×9` grid **and** a total catalog gold value of at least:
  - `min(6 + 3 * (round - 1), 42)` gold.
- **Balance Versioning (`V10__ghost_balance_version.sql`):** Every ghost row carries `balance_version` (currently `6.5`) and `source` (`PLAYER` or `SEED_BOT`), isolating pools cleanly across balance patches.
- **Deterministic 3-Tier Cascade + Bot Fallback ([`GhostMatchmaker.java`](../backend/game-server/src/main/java/dev/meowmeta/server/battle/GhostMatchmaker.java)):**
  - Draws a deterministic index via `SeededRng(runSeed.subSeed(MATCHMAKING, round, 0))`.
  - Queries candidate pools in order:
    1. `nearTrophies`: same `balance_version`, same `round`, trophy gap `<= 1`, excluding self.
    2. `sameRound`: same `balance_version`, same `round`, excluding self.
    3. `adjacentRounds`: same `balance_version`, `round ± 1`, excluding self.
    4. `BotGhostFactory`: deterministic fallback if the DB pool is empty.
- **Idempotent 72-Bot Army Seeder ([`BotArmySeeder.java`](../backend/game-server/src/main/java/dev/meowmeta/server/battle/BotArmySeeder.java), [`BotArmyGenerator.java`](../backend/game-server/src/main/java/dev/meowmeta/server/battle/BotArmyGenerator.java)):**
  - Uses the real `battle-engine` and Phase 6.5 catalog to deterministically generate **72** valid bot ghosts (`4` classes × `18` rounds) and inserts them idempotently (`insertSeedIfAbsent`), ensuring immediate matchmaking across both Standard (Rounds 1–10) and Survival (Rounds 11–18).

```mermaid
flowchart TD
  Start["FIGHT Requested\n(Run, Round, Trophies)"]
  Gate["GhostSanityGate\n>= 2 grid items &\nvalue >= min(6 + 3*(r-1), 42)"]
  Save["Save Player Ghost\n(balance_version = 6.5)"]
  T1{"Pool 1: Same Round\n& Trophy Gap <= 1?"}
  T2{"Pool 2: Same Round?"}
  T3{"Pool 3: Adjacent Rounds\n(round +/- 1)?"}
  Pick["Deterministic SeededRng Pick\n(GhostSnapshot)"]
  Bot["BotGhostFactory Fallback"]
  Sim["BattleSimulator.simulate()"]

  Start --> Gate
  Gate -- "Pass" --> Save
  Start --> T1
  T1 -- "Count > 0" --> Pick
  T1 -- "Empty" --> T2
  T2 -- "Count > 0" --> Pick
  T2 -- "Empty" --> T3
  T3 -- "Count > 0" --> Pick
  T3 -- "Empty" --> Bot
  Pick --> Sim
  Bot --> Sim
```

---

## 4. Transactional Outbox → Kafka → Isolated `meta-analytics` → Prometheus/Grafana

### Problem
Directly publishing Kafka messages inside a battle HTTP handler creates dual-write drift (DB commits while Kafka fails, or vice versa). Conversely, coupling Prometheus winrate aggregation into `game-server` mixes write-heavy gameplay traffic with analytics processing.

### Design
- **Transactional Outbox (`V7__analytics_outbox.sql`, [`AnalyticsOutbox.java`](../backend/game-server/src/main/java/dev/meowmeta/server/analytics/AnalyticsOutbox.java)):** When `BattleService` persists a battle result, it writes a `BattleRecorded` JSON event into the `analytics_outbox` table inside the **same PostgreSQL transaction**.
- **Scheduled Relay ([`OutboxRelay.java`](../backend/game-server/src/main/java/dev/meowmeta/server/analytics/OutboxRelay.java)):** Polls every `500ms` (`meowmeta.analytics.relay-delay-ms`), claims up to `50` pending rows per transaction, publishes to Kafka topic `meowmeta.battle-recorded.v1` keyed by `battleId`, and marks rows published or records truncated error details on failure.
- **Dedicated Consumer Service (`backend/meta-analytics/`):**
  - Exposes **zero** game REST endpoints.
  - [`BattleRecordedListener.java`](../backend/meta-analytics/src/main/java/dev/meowmeta/analytics/BattleRecordedListener.java) validates payloads via `BattleRecordedParser` (sealed `ParseResult.Valid | Invalid`) and routes malformed records to the dead-letter topic `meowmeta.battle-recorded.v1.dlt`.
  - [`WinrateCounters.java`](../backend/meta-analytics/src/main/java/dev/meowmeta/analytics/WinrateCounters.java) deduplicates by `battleId` and increments Micrometer counters (`meowmeta.battles`, `meowmeta.crafted.item.battles`, `meowmeta.analytics.rejected`).
- **Observability & In-Game Meta:**
  - Prometheus scrapes `meta-analytics` (`/actuator/prometheus`); Grafana provisions [`ops/grafana/dashboards/meta-winrate.json`](../ops/grafana/dashboards/meta-winrate.json) behind an Anonymous Read-Only Viewer (`compose.prod.yml`).
  - Separately, `game-server` serves `GET /api/meta/stats` (aggregated from PostgreSQL with a 60-second Redis cache) for the in-game `/meta` screen without coupling `meta-analytics` to gameplay HTTP traffic.

```mermaid
flowchart LR
  Battle["BattleService\n(PostgreSQL TX)"]
  Outbox[("analytics_outbox\n(V7 Migration)")]
  Relay["OutboxRelay\n(500ms, batch 50)"]
  Topic[("Kafka Topic\nmeowmeta.battle-recorded.v1")]
  DLT[("Kafka DLT\nmeowmeta.battle-recorded.v1.dlt")]
  Consumer["BattleRecordedListener\n(meta-analytics)"]
  Counters["WinrateCounters\n(Micrometer, dedup by battleId)"]
  Prom["Prometheus"]
  Graf["Grafana Dashboard\n(Anonymous Read-Only)"]

  Battle --> Outbox
  Outbox --> Relay
  Relay --> Topic
  Topic --> Consumer
  Consumer -- "Invalid JSON/Schema" --> DLT
  Consumer -- "Valid" --> Counters
  Prom -- "Scrape" --> Counters
  Graf --> Prom
```

---

## 5. Schema-First Contracts & Deterministic Verification Guardrails

### Problem
In a full-stack monorepo spanning Java 21, TypeScript/Angular 21, JSON game data, Docker Compose overlays, and documentation, silent drift between backend DTOs, frontend models, catalog files, and UI architecture rules quickly compounds into runtime bugs.

### Design
1. **Catalog JSON Schema (`catalog/schema/`):** Every change to `items.json` (96 entries), `bags.json` (9), `recipes.json` (30), `classes.json` (4), or `subclasses.json` (12) is validated by [`tools/validate_catalog.py`](../tools/validate_catalog.py) and loaded into strongly typed Java records (`ItemCode`, `ClassCode`, `Effect`).
2. **OpenAPI Contract-First (`docs/API_CONTRACT.yaml`):**
   - Linted with `@redocly/cli@2.98.0` across all **18** operations.
   - Angular DTOs in `frontend/src/app/api/generated/` are generated via `npm run gen:api`; both [`scripts/verify.sh`](../scripts/verify.sh) and [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) fail if generated types drift from the YAML contract.
3. **Custom Frontend ESLint Rules (`frontend/eslint-rules/rules/`):** **8** project-specific `meow/*` rules (with Vitest tests in `frontend/eslint-rules/tests/`) mechanically enforce UI architecture:
   - `no-arena-timers`, `no-arena-effect`, `no-arena-web-animations` (battle replay timing must go through `BattleReplayScheduler` and `computed()`, never ad-hoc timers or effects)
   - `no-native-drag` (custom pointer drag/drop/rotate for `7×9` polyomino precision)
   - `canvas-only-in-vfx`, `audio-only-in-audio` (strict rendering and Web Audio boundaries)
   - `no-hardcoded-ui-text`, `no-justification-comments`
4. **Unified Local & CI Gate:**
   - [`scripts/verify.sh`](../scripts/verify.sh) runs agent mirror checks, catalog validation, Python `pytest`, Redocly OpenAPI lint, generated API drift check, Docker Compose config validation (`docker-compose.yml` + `compose.deploy.yml` + `compose.prod.yml`), all Gradle suites (`battle-engine`, `game-server`, `meta-analytics`), and all Angular checks (Prettier, ESLint, lint-rule tests, **85** unit test specs, production build).
   - [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) splits these into **4 parallel jobs** (`lint-and-contracts`, `frontend`, `battle-engine`, `backend-integration`) with Gradle, npm, and Python venv caching.

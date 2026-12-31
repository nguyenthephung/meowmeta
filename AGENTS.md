# MeowMeta — Agent Operating Manual

Async PvP 2D Backpack-Battles Meme-Cat Auto-Battler.
Stack: Pure Java 21 (`battle-engine`), Spring Boot 4 (`game-server`), PostgreSQL + Flyway, Redis + Redisson, Angular 21 (Standalone, Signals, OnPush, Tailwind CSS).

## Phase Scope (Read First)
- `docs/ROADMAP.md` marks one phase `[ACTIVE]`. Build only its outputs; anything in a later phase or its "Out of scope" list is forbidden until that phase is active.
- Locked decisions D1–D5, A1–A3, N1–N3 live in `docs/GDD.md`. Changing one needs user approval plus a GDD edit in the same diff.
- The user, not an agent, marks a phase complete.

## Authoritative Docs (Read Before Editing Matching Scope)
- **Game rules, 80 items, 26 recipes, classes, tick combat, locked decisions:** `docs/GDD.md`
- **Run / Shop / Battle / Crafting state transitions:** `docs/STATECHART.md`
- **REST & Replay payloads (source for Angular DTOs):** `docs/API_CONTRACT.yaml`
- **Catalog data shapes and shared enums:** `catalog/schema/`
- **Kafka event schemas & fixtures (Phase 6):** `docs/events/`
- **E2E flows required before claiming done:** `docs/FEATURE_MAP.md`

## Monorepo Boundaries
- `backend/battle-engine/` — Pure Java 21 deterministic tick simulation (`100ms/tick`, fixed-point integers, `SeededRng`). Zero Spring/JPA imports.
- `backend/game-server/` — Spring Boot 4 API, Redisson lock + idempotency for Shop/Grid mutations, Ghost Matchmaking + Bot Fallback, Flyway migrations.
- `backend/meta-analytics/` — Spring Boot 4 Kafka consumer & Micrometer/Prometheus metrics for Meta Winrate (no game REST).
- `frontend/` — Angular 21 UI, 2D `7×9` backpack grid, Star (`★`) preview, recipe lines, `BattleReplayScheduler`.
- `catalog/` — Data-driven JSON for items, bags, recipes, classes, subclasses.
- `ops/` — Prometheus scrape config and provisioned Grafana datasources/dashboards.
- `tools/` — `pixelize.py` sprite pipeline (`raw-assets/` → `frontend/public/assets/sprites/`), catalog validator, agent mirror check, hooks.

## Core Engineering Principles
1. **Prove It Works:** Verify against the live artifact (tests, Playwright, real output, the diff); "it compiles" is never proof.
2. **Fix Root Causes:** Trace failures to the first wrong decision; reject silent guards, swallowed errors, or clamps that mask illegal states.
3. **Attack the Premise:** After 2 failed fixes sharing one assumption, write the premise down and test it before a third fix.
4. **Type System Discipline:** Make illegal states unrepresentable; brand semantic primitives; parse external data at boundaries; derive types from the owning schema.
5. **Subtract Before You Add:** Remove dead code, redundant validators, and speculative abstractions before building.
6. **Guard the Context Window:** Keep diffs scoped; delegate bulk exploration to subagents and return concise summaries.

## Deterministic Gates (Must Stay Green)
- **ArchUnit + source scan (`battle-engine`, Phase 1+):** Zero `org.springframework.*` / `jakarta.*`, zero `Math.random()` / `java.util.Random` / wall-clock time, zero `float`/`double`.
- **jqwik (`battle-engine`, Phase 2+):** 6 invariants: byte-identical determinism, termination `<= 600` ticks, valid non-overlapping grid + 4×90° rotation identity, non-negative bounded stats, star idempotency, recipe conservation.
- **ESLint `meow/*` (`frontend`, Phase 1+):** No timers or `effect()` in `arena/` (use `BattleReplayScheduler`, `computed()`); no native drag or CDK drag-drop; no justification comments (`hack`, `workaround`, `temporary`, `for now`).
- **Playwright loop (UI work):** Walk the matching `docs/FEATURE_MAP.md` flow in a real browser with `0` console/page errors and attach evidence.

## Commands
- `./scripts/verify.sh` — every gate; run before claiming done. `--full` also renders all Mermaid in `docs/`.
- `docker compose up -d` — local Postgres (`meow`/`meow`/`meowmeta`) and Redis. If 5432/6379 are taken, export `MEOWMETA_PG_PORT`/`MEOWMETA_REDIS_PORT` for both Compose and `./gradlew :game-server:bootRun`.
- `docker compose -f docker-compose.yml -f compose.deploy.yml up -d --build` — local production-image deploy stack (publishes only `web` and `grafana`; secrets in `.env` from `.env.example`).
- `python3.12 -m venv tools/.venv && tools/.venv/bin/pip install -r tools/requirements.txt` — Python tooling.
- `.kiro/hooks/post-write-checks.json` runs `tools/hooks/post_write_check.py` after every agent write (ESLint, javac, catalog, OpenAPI, agent mirror, py_compile). Treat its block reason as a failing test.

## Subagents (`.kiro/agents/`, mirrored in `.agents/agents/`)
- `architect` — contracts in `docs/` and `catalog/schema/`.
- `engine-dev` — `backend/battle-engine`, `backend/game-server`, `backend/meta-analytics`, `backend/gradle`, `catalog/` (schema changes need `architect` review), `ops/`, `tools/`.
- `ui-dev` — `frontend/`.
- `qa-slop-hunter` — read-only gate: verify, Playwright, `comment-sicko`, unslop.
- Edit an agent or steering file in `.kiro/` and its mirror in `.agents/` together; `tools/check_agent_mirror.py` fails on drift.

## Kiro & Cross-Tool Safety
- Only invoke external MCP servers (`playwright`, `context7`, `postgres`, `github`); never allow external agents/tools to call MCP back into Kiro.
- Parallelize Phase 3 via Kiro Crew / Orca worktrees; cross-review with Antigravity manually via Git diff only. Never invoke `/arena`.

# MeowMeta

[![CI](https://github.com/nguyenthephung/meowmeta/actions/workflows/ci.yml/badge.svg)](https://github.com/nguyenthephung/meowmeta/actions/workflows/ci.yml)

**Async PvP 2D Backpack-Battles Meme-Cat Auto-Battler** built with a pure Java 21 deterministic fixed-point tick engine, Spring Boot 4, PostgreSQL + Flyway, Redis + Redisson, Kafka, Prometheus/Grafana, and Angular 21.

- **Play Online:** https://meowmeta-play.thephung.io.vn
- **Showcase:** https://meowmeta.thephung.io.vn
- **Live Meta Dashboard:** https://meowmeta-grafana.thephung.io.vn
- **Desktop Releases (`.dmg` / `.exe`):** https://github.com/nguyenthephung/meowmeta/releases/latest

![MeowMeta 8-second gameplay preview](docs/assets/demo-preview.gif)

---

## System Architecture

```mermaid
flowchart LR
  User["Player Browser / Desktop"]

  subgraph Edge["Public Domains (4 Subdomains)"]
    Landing["meowmeta.thephung.io.vn\n(Static Showcase)"]
    Caddy["Caddy 2 Reverse Proxy\nTLS + Routing"]
    Play["meowmeta-play.thephung.io.vn"]
    Api["meowmeta-api.thephung.io.vn"]
    Graf["meowmeta-grafana.thephung.io.vn"]
  end

  subgraph Core["Application Services"]
    Web["web (Angular 21 PWA)\nNginx :8080"]
    Server["game-server (Spring Boot 4)\n+ Pure Java 21 battle-engine"]
    Analytics["meta-analytics\n(Spring Boot 4 Kafka Consumer)"]
  end

  subgraph Infra["Data, Messaging & Observability"]
    PG[("PostgreSQL 16\n10 Flyway Migrations\n+ Outbox Table")]
    Redis[("Redis 7\nRedisson Lock / Rate Limit\n+ Meta Cache")]
    Kafka[("Apache Kafka\nbattle-recorded.v1 + DLT")]
    Prom["Prometheus\nMetrics Scraper"]
    Grafana["Grafana\nAnonymous Read-Only Viewer"]
  end

  User --> Landing
  User --> Play --> Caddy
  User --> Api --> Caddy
  User --> Graf --> Caddy

  Caddy --> Web
  Caddy --> Server
  Caddy --> Grafana

  Server --> PG
  Server --> Redis
  Server -- "OutboxRelay (500ms)" --> Kafka
  Kafka --> Analytics
  Prom -- "Scrape /actuator/prometheus" --> Analytics
  Grafana --> Prom
```

---

## Engineering Highlights

All figures below are measured directly from this repository's catalog, test suites, and build gates:

| Dimension | Verified Metric | Source / Enforcement |
| :--- | :--- | :--- |
| **Deterministic Combat Engine** | `100ms/tick`, `MAX_TICKS = 600`, `0` Spring/JPA imports, `0` `float`/`double`, `0` wall-clock or unseeded RNG | `backend/battle-engine` + 4 ArchUnit rules (`EngineArchitectureRules`) |
| **Engine Verification** | **838** JUnit 5 & jqwik tests (`0` failed, `95.09s`, `44` suites), including **17** `@Property` tests across **6** invariants | `backend/battle-engine/src/test` |
| **Data-Driven Content** | **96** item definitions (`54` shop-eligible + `30` crafted outputs + `12` subclass relics), **30** recipes, **9** bags, **4** classes, **12** subclasses | `catalog/*.json` validated against `catalog/schema/` |
| **Backend & Persistence** | **10** Flyway SQL migrations (`V1`–`V10`), **18** OpenAPI 3.1 endpoints, **72** deterministically seeded bot ghosts (`balance_version = 6.5`) | `docs/API_CONTRACT.yaml`, `backend/game-server` |
| **Backend Integration** | **5** `game-server` Testcontainers tests (`0` failed, `15.95s`) + **6** `meta-analytics` Kafka/Micrometer tests (`0` failed, `8.27s`) | `backend/game-server`, `backend/meta-analytics` |
| **Concurrency & Abuse Control** | Per-run Redisson `RLock` (`409 RUN_LOCKED`), transactional `Idempotency-Key`, Redisson `RRateLimiter` (`10 / 180 / 60 req/min`, RFC 9457 `429`) | `RunLock`, `RunMutations`, `IdempotencyStore`, `RateLimitFilter` |
| **Frontend Quality Gates** | **85** Angular unit test specs, **36** Playwright E2E specs, **8** custom `meow/*` ESLint rules, OpenAPI-generated TypeScript DTOs | `frontend/src`, `frontend/e2e`, `frontend/eslint-rules` |
| **Continuous Verification** | 4-job parallel GitHub Actions CI (`lint-and-contracts`, `frontend`, `battle-engine`, `backend-integration`) + single-command `./scripts/verify.sh` | `.github/workflows/ci.yml`, `scripts/verify.sh` |

---

## Quick Start (3 Commands)

Run the full production-image stack locally (PostgreSQL, Redis, Kafka, `game-server`, `meta-analytics`, Prometheus, Grafana, and Angular `web`):

```bash
# 1. Create local environment file from template
cp .env.example .env

# 2. Build and start the full stack
docker compose -f docker-compose.yml -f compose.deploy.yml up -d --build

# 3. Run the deterministic verification suite (optional, requires Java 21, Node 22+, Python 3.12+)
./scripts/verify.sh
```

Once running, open:
- **Game Client:** `http://localhost:8080`
- **Grafana Meta Dashboard:** `http://localhost:3000`

---

## Repository Map

- `backend/battle-engine/` — Pure Java 21 fixed-point tick simulator (`7×9` polyomino grid, `★` star solver, recipe crafter, `SeededRng`, 11 statuses).
- `backend/game-server/` — Spring Boot 4 REST API, Redisson locks/rate limiting, Ghost matchmaking + 72-bot seeder, Flyway migrations, transactional outbox.
- `backend/meta-analytics/` — Standalone Spring Boot 4 Kafka consumer exporting Micrometer/Prometheus winrate counters (no game REST endpoints).
- `frontend/` — Angular 21 Standalone/Signals/OnPush PWA (`7×9` backpack drag/drop/rotate, live star & recipe preview, `BattleReplayScheduler`, `/meta` view).
- `catalog/` — JSON Schema–validated definitions for items, bags, recipes, classes, and subclasses.
- `ops/` — Caddy 2 subdomain reverse proxy, Prometheus scrape config, and provisioned Grafana dashboards.
- `tools/` — Pixel-art sprite pipeline (`pixelize.py`), catalog validator, Playwright demo recorder (`record_demo.mjs`), and GIF builder (`frames_to_gif.py`).

---

## Documentation

- [Architecture Deep Dive (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md) — 5 core architectural decisions with Mermaid diagrams and exact code references.
- [Portfolio & Showcase Kit (`docs/PORTFOLIO_KIT.md`)](docs/PORTFOLIO_KIT.md) — Bilingual ATS CV bullets (EN/VN), 60–90s demo video script, and Vietnamese engineering case study.
- [Game Design Document (`docs/GDD.md`)](docs/GDD.md) — Complete game rules, classes, combat mechanics, economy, and locked design decisions (`D1–D5`, `A1–A3`, `N1–N3`).
- [OpenAPI Contract (`docs/API_CONTRACT.yaml`)](docs/API_CONTRACT.yaml) — Authoritative REST and battle replay schema.
- [Statechart (`docs/STATECHART.md`)](docs/STATECHART.md) & [Feature Map (`docs/FEATURE_MAP.md`)](docs/FEATURE_MAP.md) — Run lifecycle transitions and E2E verification flows.

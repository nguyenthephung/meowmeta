---
inclusion: fileMatch
fileMatchPattern: "backend/game-server/**"
---

# Game Server Rules (Spring Boot 4)

- Every Shop/Grid/Crafting/Subclass/Battle mutation takes an `Idempotency-Key` header and runs under a Redisson lock keyed by `runId`. Lock contention returns `409`.
- Errors are RFC 9457 Problem Details (`application/problem+json`), matching `docs/API_CONTRACT.yaml`.
- Request/response DTOs mirror `docs/API_CONTRACT.yaml`; change the contract first, then the code.
- Flyway migrations in `src/main/resources/db/migration` own the DB schema; never use `ddl-auto` to create or alter tables.
- Combat runs only inside `battle-engine`; the server stores ghost snapshots and replays, it never re-implements combat rules.
- Integration tests use Testcontainers (Postgres, Redis) via `@ServiceConnection`, not mocks of the database or Redis.

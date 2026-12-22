---
trigger: always_on
---

# Phase Scope

- `docs/ROADMAP.md` marks exactly one phase `[ACTIVE]`. Read it before starting work and build only that phase's outputs.
- Everything listed under a later phase, or under the active phase's "Out of scope", is forbidden until that phase becomes active. Propose it to the user instead of building it.
- Locked design decisions D1–D5, A1–A3, N1–N3 live in `docs/GDD.md`. Changing one needs explicit user approval and a GDD edit in the same diff.
- A phase is done only when `./scripts/verify.sh --full` exits 0 and every `docs/FEATURE_MAP.md` flow for that phase passes in Playwright with 0 console/page errors. The user, not an agent, marks a phase complete in `docs/ROADMAP.md`.

---
trigger: always_on
---

# Engineering Principles

## Prove It Works
- Verify against the real artifact: run the feature, read the actual value, inspect the diff. "It compiles", file mtimes, cached output, and self-reports are not proof.
- When a check fails, suspect the observation method before the system. Script repeatable checks into `scripts/verify.sh`.

## Fix Root Causes
- Reproduce first, then ask "why" until the answer is a wrong decision in code. Instrument and read actual state when stuck.
- If the triggering state is legitimate, handle it where the code broke. If it should never exist, find what produced it; guards, retries, swallowed errors, and clamps there hide the bug.
- Fix every instance of the same fault. If the deciding fact took a deep dig, propose a cheap always-on signal that would have shown it.

## Attack the Premise
- After 2 failed fixes that share one premise, write that premise down as one sentence and test it with an observation that would differ if it were false. No third fix before that test.

## Type System Discipline
- Make illegal states unrepresentable; exhaust variants with sealed types / discriminated unions.
- Brand semantic primitives (ticks, milli-stamina, permille, item codes) so they cannot be swapped. Validate once at creation.
- Parse external data (JSON, HTTP, config, env, DB rows) at the boundary into typed models.
- Derive types from the owning schema (`catalog/schema/`, `docs/API_CONTRACT.yaml`); never hand-roll a parallel shape.

## Subtract Before You Add
- Remove dead code, redundant validators, and stub references before building. Cut before you polish.
- Design for observed usage; no speculative validators, parsers, guards, or abstractions beyond the spec. Delete references with no novel content.

## Guard the Context Window
- Size phases and cap scope: few files per step, scoped diffs. Route bulk exploration to subagents and keep only summaries in the main thread.

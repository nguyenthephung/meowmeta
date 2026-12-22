---
inclusion: fileMatch
fileMatchPattern: "frontend/**"
---

# Angular 21 Frontend & Arena Rules

- Use Angular 21 Standalone Components, Signals (`signal`, `computed`), `ChangeDetectionStrategy.OnPush`, and Tailwind CSS.
- Derive all API and `BattleEvent` TypeScript types directly from `docs/API_CONTRACT.yaml`; never hand-roll parallel DTOs.
- Inside `arena/`, drive all replay timing, hitstop (`60ms`), cooldown sweeps, and playback speeds (`1x`/`2x`/`4x`/Skip) through `BattleReplayScheduler`; express derived UI state with `computed()` instead of imperative `effect()` chains or ad-hoc `setTimeout`/`setInterval`.
- Only `src/app/arena/replay/battle-replay-scheduler.ts` may call `requestAnimationFrame`; ESLint rules `meow/no-arena-timers` and `meow/no-arena-effect` enforce this.
- Drag, drop, and rotate use Pointer Events (`pointerdown/move/up`) on a fixed `48px` CSS grid plus a floating layer. HTML5 native drag (`draggable`, `dragstart`, `drop`) and `@angular/cdk/drag-drop` are banned by lint.
- Desktop-first (`>= 1280×720`); the `7×9` grid is not made responsive for mobile.
- Render all pixel-art sprites from `frontend/public/assets/sprites/` with `image-rendering: pixelated;`.
- Verify every UI change against `docs/FEATURE_MAP.md` in Playwright with `0` console or uncaught page errors before reporting done.

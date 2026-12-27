# MeowMeta Roadmap & Scope Boundaries

Rule: Chỉ code trong phạm vi Phase đang Active. Mọi tính năng thuộc Phase sau là OUT OF SCOPE.

## [x] Phase 1: Foundation & Guardrails
- Output: `AGENTS.md` (<80 dòng), `.kiro/` & `.agents/` (rules, 4 subagents, hooks cuối Phase 1), `docs/STATECHART.md`, `docs/FEATURE_MAP.md`, `docs/API_CONTRACT.yaml`, `catalog/` JSON schema, Docker Compose (Postgres, Redis), skeleton `backend/battle-engine` + `backend/game-server` + `frontend`, ArchUnit, ESLint instructive rules, `tools/pixelize.py`.
- Out of scope: Combat simulation, Shop API, UI gameplay, nội dung 80 món.

## [x] Phase 2: Pure Java Data-Driven Tick Engine
- Output: Grid `7×9` Polyomino, Rotate `90°` + normalize, Star `★` Solver, Recipe Crafter, Fixed-point Tick `100ms` (`MAX_TICKS = 600`), 11 Statuses, Stamina, Fatigue, `SeededRng`, `BattleEvent[]` + `CombatStatsSummary`. Nạp bộ MVP trong `catalog/`: 20 món lõi + 6 công thức + 4 Class. Pass 60+ JUnit 5 tests & 6 `jqwik` properties.
- Out of scope: Spring Boot controllers, DB, Angular UI, Subclasses Round 8, 60 món mở rộng.

## [x] Phase 3: Shop Backend & 2D Backpack UI
- Output: Shop & Grid API (mua/bán/roll/reserve/đặt/xoay/Storage Box/auto-craft sau trận) + Redisson Lock & Idempotency + Ghost Matchmaking (kèm Bot Fallback) + Testcontainers. Frontend: Pure TS Grid Geometry (tested), Angular 21 Balo `7×9` Drag-Drop-Rotate, ô Sao `★` sáng live, tia nối Recipe (Xanh/Vàng + Lock), Stamina/DPS meter, gen DTO từ OpenAPI.
- Out of scope: Battle Replay animation, SFX, Kafka.

## [x] Phase 4: Tick Replay Player & MVP v0.1
- Output: Angular Tick Replay Player (vòng Cooldown, hitstop `60ms`, Crit flash, `1x/2x/4x`, Skip, Post-Battle Combat Log Breakdown), nạp 20 sprite pixel qua `pixelize.py`, Playwright E2E chơi trọn 1 Run, dọn `/unslop` & `/no-comments`.
- Exit gate: Tag `v0.1-playable`.

## [ACTIVE] Phase 4.5: UI & Art Polish Pass
- Output: Nền vẽ tay (`shop-bg`, `arena-bg`); nền lặp `page-bg-tile` và khung 9-slice (gỗ, giấy da, well, ribbon, ô Túi, ô khóa) vẽ bằng code trong `tools/build_ui_kit.py`, thay ảnh dựng từ pack Kenney; bộ nút mới (vẽ bằng code) có trạng thái hover / pressed / disabled; font game hỗ trợ tiếng Việt cho tiêu đề và số; khung thẻ Shop theo Rarity; 4 ảnh mèo Class toàn thân vẽ tay, thở idle bằng CSS animation ở màn Battle; toàn bộ Game Feel & micro-interaction hình ảnh (xu bay khi mua / bán, nhấc / nghiêng / squash khi kéo thả, Roll so le, Auto-Craft, lunge / đạn / đẩy lùi, thanh HP trễ, rung theo độ mạnh cú đánh, số damage), tôn trọng `prefers-reduced-motion`, hitstop giữ `60ms` (không đổi luật); ảnh chụp Playwright, `./scripts/verify.sh` và QA. Ticket: `docs/tickets/phase-4.5.md`.
- Ranh giới kỹ thuật: mọi art UI và Game Feel của Phase 4.5 làm bằng DOM, CSS và Web Animations API, không WebGL, không Canvas; giữ `image-rendering: pixelated` và bảng màu Endesga 32.
- Out of scope: Mọi thay đổi gameplay, luật trận, hợp đồng (`docs/API_CONTRACT.yaml`, `catalog/schema/`) và dữ liệu `catalog/`; món mới, Subclass, Survival Mode, SFX Web Audio (kể cả pitch tăng dần theo chuỗi event), hiệu ứng hạt Canvas / WebGL, Share Replay Link (vẫn thuộc Phase 5).
- Exit gate: User duyệt ảnh chụp; `./scripts/verify.sh --full < /dev/null` exit 0; `qa-slop-hunter` báo READY TO MERGE.

## [ ] Phase 5: Full 80 Items, 12 Subclasses & Game Feel
- Output: Mở rộng trọn bộ 80 món + 26 công thức + 12 Subclass Relic (Round 8) + Survival Mode (Round 11–18), nạp đủ 80 sprite pixel, Web Audio API SFX (pitch tăng dần khi event nối chuỗi), hiệu ứng hạt trên Canvas & Share Replay Link.
- Ranh giới với Phase 4.5: Game Feel ở Phase 5 chỉ gồm âm thanh Web Audio (kèm pitch tăng dần) và hạt trên Canvas. Sprite mèo Class toàn thân và mọi Game Feel bằng DOM / CSS / Web Animations API (micro-interaction Shop, lunge, đạn, đẩy lùi, thanh HP trễ, rung, số damage) đã làm ở Phase 4.5; Phase 5 không làm lại phần đó.
- Hiệu ứng hạt trên Canvas phải là **Procedural Canvas VFX phân loại theo hệ/event** (vẽ hoàn toàn bằng code theo bảng màu Endesga 32, không dùng thêm ảnh AI): có hiệu ứng riêng rõ rệt cho Lửa (`BURN`), Độc (`POISON`), Hồi máu (`HEAL`/`REGEN`), Hút máu (`VAMPIRISM`), Giáp/Phản đòn (`BLOCK`/`THORNS`), Đóng băng (`COLD`/`ItemFrozen`), Vỡ Khiên (`DivineShield`), Hồi sinh (`HeroRevived`) và tia Laser/Sét cho các món công nghệ.
## [ ] Phase 6: Meta Analytics & Deploy
- Output: Kafka event pipeline, Prometheus + Grafana Meta Winrate Dashboard (Class, Subclass, Crafted Item), multi-stage Docker deploy.
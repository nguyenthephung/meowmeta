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

## [x] Phase 4.5: UI & Art Polish Pass
- Output: Nền vẽ tay (`shop-bg`, `arena-bg`); nền lặp `page-bg-tile` và khung 9-slice (gỗ, giấy da, well, ribbon, ô Túi, ô khóa) vẽ bằng code trong `tools/build_ui_kit.py`, thay ảnh dựng từ pack Kenney; bộ nút mới (vẽ bằng code) có trạng thái hover / pressed / disabled; font game hỗ trợ tiếng Việt cho tiêu đề và số; khung thẻ Shop theo Rarity; 4 ảnh mèo Class toàn thân vẽ tay, thở idle bằng CSS animation ở màn Battle; toàn bộ Game Feel & micro-interaction hình ảnh (xu bay khi mua / bán, nhấc / nghiêng / squash khi kéo thả, Roll so le, Auto-Craft, lunge / đạn / đẩy lùi, thanh HP trễ, rung theo độ mạnh cú đánh, số damage), tôn trọng `prefers-reduced-motion`, hitstop giữ `60ms` (không đổi luật); ảnh chụp Playwright, `./scripts/verify.sh` và QA. Ticket: `docs/tickets/phase-4.5.md`.
- Ranh giới kỹ thuật: mọi art UI và Game Feel của Phase 4.5 làm bằng DOM, CSS và Web Animations API, không WebGL, không Canvas; giữ `image-rendering: pixelated` và bảng màu Endesga 32.
- Out of scope: Mọi thay đổi gameplay, luật trận, hợp đồng (`docs/API_CONTRACT.yaml`, `catalog/schema/`) và dữ liệu `catalog/`; món mới, Subclass, Survival Mode, SFX Web Audio (kể cả pitch tăng dần theo chuỗi event), hiệu ứng hạt Canvas / WebGL, Share Replay Link (vẫn thuộc Phase 5).
- Exit gate: User duyệt ảnh chụp; `./scripts/verify.sh --full < /dev/null` exit 0; `qa-slop-hunter` báo READY TO MERGE.

## [x] Phase 5: Full 80 Items, 12 Subclasses & Game Feel
- Output: Trước hết cân bằng theo `docs/BALANCE_NOTES.md` (Balance Simulator có KPI, đường cong HP, kinh tế lãi / chuỗi, Bot theo bậc, ghép theo Cúp, sửa 5 lỗi thiết kế). Sau đó mở rộng trọn bộ 80 món + 26 công thức + 12 Subclass Relic (Round 5) + Survival Mode (Round 11–18), nạp đủ 80 sprite pixel, màn Shop "Chợ Cóc Mèo Meme" (sạp chiếu cói, lồng mèo, Người bán "Dì Tư Mèo", Roll bằng dây giật bạt), lớp hiệu ứng 2.5D trên pixel art (nắp thùng món hiếm, nghiêng 3D, nút xúc giác, Tiến hóa Auto-Craft, Sổ Công Thức `???`), Web Audio API SFX (pitch tăng dần khi event nối chuỗi), hiệu ứng hạt trên Canvas, slow-mo đòn kết liễu & Share Replay Link. Lô V (V1, V4, V5, V6): Shop roll không trùng món, chống bấm nhầm ĐÁNH! (đếm ngược `3s` hủy được) và Bày lại (phải kéo dây), bỏ parallax Shop (nền đứng yên), đòn đánh và buff nhìn thấy được ở màn Battle, màn kết quả Round có cúp và tim. Lô V âm thanh (V0, V2, V3): audio manager 3 kênh (`music`, `sfx`, `voice`) có âm lượng và nút tắt từng kênh, BGM gồm 3 loop (menu, Shop "chợ đêm, vui, nhẹ", Battle "nhanh hơn") và 2 stinger (thắng, thua), crossfade khi đổi cảnh, nhạc nhỏ lại (ducking) khi Dì Tư nói, foley theo chất liệu món từ file mẫu CC0. Lô W (W1–W5, theo `docs/tickets/ui-audit-phase-5.md`): hiệu ứng trận v2 (lớp phủ Cooldown, món kích hoạt có lấy đà, va chạm đúng tick, mất Máu và số damage, phản hồi status) làm bằng CSS transform và đúng 1 Canvas 2D của màn Battle; bậc Rarity có hiệu ứng riêng lúc nghỉ và lúc kích hoạt, mỗi món 1 chữ ký hiệu ứng ghép từ dữ liệu `fx` đã có (không đổi `catalog/`); sửa độ dễ đọc ở Battle, Shop, màn chọn Class, màn kết quả Round và màn kết thúc. Lô V phần còn lại (V8, V7, V9; user chốt 30/12): màn chọn Class đọc mọi tên và số từ catalog, đổi Class bằng phím `←` / `→`; câu thoại Dì Tư gõ từng chữ kèm blip trên kênh `voice`, nhạc nhỏ lại trong lúc gõ; ô Túi ở màn Shop vẽ thành 1 mảnh vải khâu cho mỗi Túi. Ticket: `docs/tickets/phase-5.md`.
- Ranh giới với Phase 4.5: Sprite mèo Class toàn thân và mọi Game Feel đã làm ở Phase 4.5 (micro-interaction Shop, lunge, đạn, đẩy lùi, thanh HP trễ, rung, số damage) không làm lại. Phase 5 thêm: âm thanh Web Audio, hạt trên Canvas, màn Chợ Cóc và lớp 2.5D bằng CSS 3D transform. Lưới Balo `7×9`, kéo – thả – xoay và mọi vùng thả giữ phẳng 2D (không tổ tiên nào có `transform` / `perspective` / `filter`), mọi lớp trang trí `pointer-events: none`, tôn trọng `prefers-reduced-motion: reduce`, không WebGL.
- Hiệu ứng hạt trên Canvas phải là **Procedural Canvas VFX phân loại theo hệ/event** (vẽ hoàn toàn bằng code theo bảng màu Endesga 32, không dùng thêm ảnh AI): có hiệu ứng riêng rõ rệt cho Lửa (`BURN`), Độc (`POISON`), Hồi máu (`HEAL`/`REGEN`), Hút máu (`VAMPIRISM`), Giáp/Phản đòn (`BLOCK`/`THORNS`), Đóng băng (`COLD`/`ItemFrozen`), Vỡ Khiên (`DivineShield`), Hồi sinh (`HeroRevived`) và tia Laser/Sét cho các món công nghệ.
## [ACTIVE] Phase 6: Meta Analytics & Deploy
- Output: Kafka event pipeline, Prometheus + Grafana Meta Winrate Dashboard (Class, Subclass, Crafted Item), multi-stage Docker deploy. Ticket: `docs/tickets/phase-6.md`.
- Out of scope: Deploy lên host / cloud thật (Kubernetes, Terraform, CD pipeline), tài khoản và đăng nhập người chơi, alert rule, màn analytics trong Angular, mọi thay đổi gameplay / `battle-engine` / `catalog/` / `catalog/schema/` / REST trong `docs/API_CONTRACT.yaml`. "Deploy" của Phase 6 là chạy trọn stack bằng image production trên máy local qua `docker compose`.
- Exit gate: `./scripts/verify.sh --full < /dev/null` exit 0; F-14 và F-15 pass trong Playwright với `0` console / page error; đối soát Prometheus ↔ Postgres của T6 lệch `0`; `qa-slop-hunter` báo READY TO MERGE.

## [ACTIVE] Phase 6.5: Core Balance, Economy, Polyomino Expansion & Discovery UX
- Output: Kinh tế mới (`roundGold` `6 + min(r, 4)`, lãi suất độc quyền `RICH` `1A`, giá Roll leo thang `2g–6g` qua Flyway `V8` `5A`, tách pool Túi/Món và trần On Sale `40%`); nhịp trận late-game TTK `18–28s` (đường cong HP 2 độ dốc, `fatigue.startTick = 210`, tách `HASTE`/`COLD` khỏi hồi Stamina, trần tốc độ kép `1.75×`/`2.0×`, `BLIND` tiêu hao khi trượt `2A`); cân bằng 80 món + mở rộng 12 món Polyomino phi chữ nhật (`80 → 92 món`, `26 → 30 công thức`) đạt KPI cả 4 Round `1, 5, 10, 15` + 12 Subclass + `LateGameStressPacingTest`; Frontend UX Sao chọn lọc (`DEDUPED`), Ghép đồ Tự khám phá `3A` (`???` ẩn tiến bộ + `craft-hint` + tia dự kiến nét đứt) và Post-KO Hold `700ms` + 4 chặng Staged Reveal cho `round-result`. Thiết kế: `docs/DESIGN_PHASE_6.5.md`, ticket: `docs/tickets/phase-6.5.md`.
- Out of scope: Liên Kết Giáp (Armor Interlock `4A`), Khảm Ngọc 3 ngữ cảnh, Chuỗi Đồ Uống phản ứng, Rổ Hàng Gầm Bàn (Vouchers/Augments), Túi `EPIC` mới — để sang Phase 7.5.
- Exit gate: `./scripts/verify.sh --full < /dev/null` exit 0; `cd frontend && npm run e2e` pass trên stack deploy local; đối soát Prometheus ↔ Postgres lệch `0` (gồm công thức mới `#27–#30`); Playwright MCP pass `F-01`, `F-04`, `F-05`, `F-07`, `F-12`, `F-14`, `F-15` với `0` console / page error; user tự đánh dấu `[x]`.

## [ ] Phase 7.5: Gem Socketing, Potion Chains, Vouchers & Armor Interlock (Blueprint)
- Định hướng khung (CHƯA kích hoạt, xem `docs/DESIGN_PHASE_6.5.md` mục 6):
  1. Khảm Ngọc 3 Ngữ Cảnh (`socketCapacity: 0..3`, `socketContext: WEAPON | ARMOR | BAG`, nâng cấp Ngọc 3 bậc dùng lại `RecipeCrafter`).
  2. Chuỗi Đồ Uống Phản Ứng (`ON_HP_BELOW` + `RETRIGGER` dọc theo sao mũi tên).
  3. Rổ Hàng Gầm Bàn của Dì Tư (`phase AUGMENT_SELECT` ở Round 3 & 8).
  4. Liên Kết Giáp (Armor Interlock từ `4A`) & 3 Túi Chuyên Dụng `EPIC` (Túi Giữ Nhiệt `FOOD`, Túi Cách Điện, Hộp Đựng Ngọc) vào Pool Túi tách riêng.

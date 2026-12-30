# Phase 5 Tickets: Full 80 Items, 12 Subclasses & Game Feel

Trạng thái: **chờ user duyệt bản cuối**. Q1–Q10 đã chốt (user đồng ý toàn bộ đề xuất Q1–Q9 và đổi nguồn ảnh ở Q10). Bản này thêm thiết kế sạp Chợ Cóc chi tiết (Roll bằng dây giật bạt, lon tiền, bảng phấn Thu mua, lồng mèo có hồn, Dì Tư mách nước công thức) và tách T4 thành T4 + T4b. 11 ảnh của Asset Manifest A đổi nguồn từ "User vẽ tay" sang "Sinh bằng Gemini, user duyệt" (Q10); chưa ảnh nào có trong repo.

Phạm vi theo `docs/ROADMAP.md` Phase 5: trọn 80 món (46 món gốc + 26 món ghép + 8 Túi), 26 công thức, 12 Subclass Relic chọn ở Round 5, Survival Mode, đủ sprite, màn Shop "Chợ Cóc Mèo Meme", lớp hiệu ứng 2.5D trên pixel art, Web Audio SFX (pitch tăng dần khi event nối chuỗi), Procedural Canvas VFX theo hệ, slow-mo đòn kết liễu, Share Replay Link. Thứ tự bắt buộc: T0a/T0b cân bằng theo `docs/BALANCE_NOTES.md` chạy trước mọi nội dung mới.

Không ticket nào đổi D1–D5, A1–A3, N1–N3 (Q5: chưa thêm decay debuff). Sprite của cả 80 món, 12 Relic và `STARTER_BACKPACK` đã có trong `sprites/` (97 file + `heroes/`), nên các ticket nội dung chỉ nạp `catalog/` và kiểm sprite, không vẽ thêm.

Số ticket là 17. 9 ticket gốc (T0a–T6) đã vượt khung 6–8 ban đầu: phần sạp Chợ Cóc user giao thêm không vừa 1 phiên nếu gộp chung với Dì Tư Mèo, nên tách T4 (sạp và Roll) và T4b (Dì Tư và lồng mèo). Sau T5 user giao thêm **lô U** (U0–U6, 7 ticket) để sửa UI/UX theo 16 lỗi ở `docs/tickets/bugs-phase-5.md`, và T6b (`fx` theo từng món) để hoàn tất VFX/SFX. Lô U và T6b chạy nối tiếp theo "Quy trình lô U"; mọi ticket chỉ bắt đầu khi các câu hỏi ở "Câu hỏi mở cho user" mà ticket đó cần đã có câu trả lời. Sau đó user giao **lô V**; theo QV1 (đã sửa) 7 ticket V1, V4, V5, V6 và 3 ticket âm thanh V0, V2, V3 nằm trong Phase 5; user chốt 30/12: V7, V8, V9 cũng làm trong Phase 5, theo thứ tự V8 → V7 → V9 sau khi đóng QW9. Sau audit UI (`docs/tickets/ui-audit-phase-5.md`) user giao **lô W** (W1–W5): hiệu ứng trận v2, bậc Rarity và chữ ký hiệu ứng từng món, và sửa độ dễ đọc của mọi màn. Lô W chạy sau V2 và V3 theo "Quy trình lô W".

Viết tắt đường dẫn:
- `engine/` = `backend/battle-engine/src/main/java/dev/meowmeta/engine/`, `engine-test/` = `backend/battle-engine/src/test/`
- `server/` = `backend/game-server/src/main/java/dev/meowmeta/server/`, `server-test/` = `backend/game-server/src/test/java/dev/meowmeta/server/`
- `app/` = `frontend/src/app/`, `ui/` = `frontend/public/assets/ui/`, `sprites/` = `frontend/public/assets/sprites/`

| # | Ticket | Subagent | Lane | Bị chặn bởi | Chạy song song được với |
|:-:|:--|:--|:-:|:--|:--|
| T0a | Balance Simulator, nhịp trận & sửa lỗi khởi đầu Class | `architect` → `engine-dev` | Backend | Phase 5 `[ACTIVE]` | Không (chạy một mình) |
| T0b | Kinh tế Lãi / Chuỗi, Bot theo bậc, ghép theo Cúp, vá Heo Đất | `architect` → `engine-dev` + `ui-dev` | Full-stack | T0a | Không (chạy một mình) |
| T1 | Trọn 46 món gốc + 8 Túi, Effect DSL đầy đủ | `architect` → `engine-dev` | Backend | T0b | T4, T4b hoặc T5 |
| T2 | 26 công thức + 12 Subclass Relic (nội dung và cơ chế) | `architect` → `engine-dev` | Backend | T1 | T4, T4b hoặc T5 |
| T3 | Luồng Run Phase 5: chọn Subclass, Victory choice, Survival, Share Replay Link | `architect` → `engine-dev` + `ui-dev` | Full-stack | T2, T5 | Không |
| T4 | Sạp Chợ Cóc: chiếu, lồng, dây giật bạt Roll, lon tiền, bảng phấn Thu mua | `architect` → `engine-dev` (`tools/`) + `ui-dev` | Frontend | T0b; user đăng nhập Gemini và duyệt 2 ảnh nền | T1 hoặc T2 |
| T4b | Dì Tư Mèo sống động & lồng mèo có hồn | `architect` → `engine-dev` (`tools/`) + `ui-dev` | Frontend | T4; user duyệt 9 ảnh Dì Tư | T1 hoặc T2 |
| T5 | Lớp 2.5D & Tactile UI, Tiến hóa Auto-Craft, Sổ Công Thức `???` | `architect` → `engine-dev` (`tools/`) + `ui-dev` | Frontend | T4b | T1 hoặc T2 |
| U0 | Phân tích: chơi trọn Run, chạy cổng, lập sổ lỗi `bugs-phase-5.md` | `qa-slop-hunter` → `architect` | Docs | T5 | Không |
| U1 | Lỗi Critical: HUD tràn chữ, chữ thúng Thu mua, lớp lồng trống, nút FIGHT và "Run mới" | `architect` → `engine-dev` (`tools/`) + `ui-dev` | Frontend | U0 | Không |
| U2 | Bố cục Shop: Balo làm tâm, Storage Box, sạp, màu ô, ký hiệu Rarity, Bag Mode | `architect` → `engine-dev` (`tools/`) + `ui-dev` | Frontend | U1 | Không |
| U3 | Kéo thả: preview khớp ô, xanh / đỏ, bóng món nhấc, "Bán +Xg", Tooltip | `architect` → `ui-dev` | Frontend | U2 | Không |
| U4 | HUD gọn, mọi chữ UI tiếng Việt trong 1 file, 1 font, tối đa 3 cỡ chữ | `architect` → `ui-dev` | Frontend | U3 | Không |
| U5 | Màn Battle: thanh điều khiển lên trên, 2 mascot đối đầu giữa màn, Balo lớn hơn | `architect` → `ui-dev` | Frontend | U4 | Không |
| T6 | Procedural Canvas VFX, Web Audio SFX nối chuỗi, đòn kết liễu slow-mo | `architect` → `engine-dev` + `ui-dev` | Frontend (+ 1 trường catalog) | T3, U5 | Không |
| T6b | `fx` theo từng món: dữ liệu 84 món, preset VFX / SFX, trang xem trước | `architect` → `engine-dev` + `ui-dev` | Full-stack | T6 | Không |
| U6 | Báo cáo asset dựa trên meme hoặc nhân vật có thật (chỉ báo cáo, không xóa) | `architect` | Docs | T6b | Không |
| V1 | Shop roll không trùng món (QV2, QV3) | `architect` → `engine-dev` + `ui-dev` | Full-stack | QV2, QV3 | Không |
| V4 | Chống bấm nhầm ĐÁNH! và Bày lại, bỏ parallax (QV8, QV9, QV10) | `architect` → `ui-dev` | Frontend | V1; QV8, QV9, QV10 | Không |
| V5 | Đòn đánh và buff nhìn thấy được (QV11) | `architect` → `ui-dev` | Frontend | QV11; số đo "trước" do orchestrator chụp (V0 để sau) | Không |
| V6 | Màn kết quả Round và màn kết thúc có cúp, tim (QV12); chỉ hình và chữ | `architect` → `engine-dev` (`tools/`) + `ui-dev` | Frontend | V5; QV12 | Không |
| V0 | Nguồn âm thanh CC0 (`audio-sources-phase-5.md`) | `architect` | Docs | QV1, QV4, QV5, QV6, QV15 (phần "meo?") | Không |
| V2 | Audio manager 3 kênh, BGM, crossfade, ducking, stinger (QV4, QV5, QV14 phần `sfx-toggle`) | `architect` → `engine-dev` (`tools/`, file âm thanh) + `ui-dev` | Frontend | V0, V6 | Không |
| V3 | Foley theo chất liệu (QV6, QV7) | `architect` → `engine-dev` + `ui-dev` | Full-stack | V2 | Không |
| V8, V7, V9 | Phần còn lại của màn chọn Class (QV18), hội thoại gõ chữ, ô Balo vải khâu; làm theo thứ tự này (QV1, user chốt 30/12) | `architect` → `engine-dev` (`tools/`, chỉ V9) + `ui-dev` | Frontend | QW9 và 4 finding MINOR đã đóng | Không |
| W1 | Hiệu ứng trận v2: Cooldown, món kích hoạt, va chạm, mất Máu, status (P-01 → P-05) | `architect` → `ui-dev` | Frontend | V3 | Không |
| W2 | Bậc Rarity và chữ ký hiệu ứng từng món (B.3, W-27) | `architect` → `ui-dev` | Frontend | W1 | Không |
| W3 | Dễ đọc ở Battle: khe giữa 2 nhân vật, ô Túi tối, số stack (W-04, W-05, W-07) | `architect` → `engine-dev` (`tools/`) + `ui-dev` | Frontend | W2 | Không |
| W4 | Dễ đọc ở Shop: giá, Rarity, Tooltip, bảng phấn, nền lưới, Sổ Công Thức (W-08, W-09, W-11 → W-15) | `architect` → `engine-dev` (`tools/`) + `ui-dev` | Frontend | W3 | Không |
| W5 | Màn chọn Class, kết quả Round, kết thúc; số và nút chính `20px` (W-17, W-19 → W-24, phần W-25) | `architect` → `engine-dev` (`tools/`) + `ui-dev` | Frontend | W4 | Không |

Đồ thị phụ thuộc:

```
T0a ──► T0b ──┬──► T1 ──► T2 ─────────┐            (lane Backend)
              │                       ├──► T3 ─────────────────────────────────────┐
              └──► T4 ──► T4b ──► T5 ─┘                                            │
                                  └──► U0 ──► U1 ──► U2 ──► U3 ──► U4 ──► U5 ──────┴──► T6 ──► T6b ──► U6 ──► Cổng Phase 5

Lô V (chạy nối tiếp theo phiên của "Quy trình lô V", trước Cổng Phase 5):
V1 ──► V4 ──► V5 ──► V6 ──► V0 ──► V2 ──► V3 ──► Cổng lô V ──► Cổng Phase 5
QW9 + 4 MINOR ──► V8 ──► V7 ──► V9 ──► Cổng Phase 5   (QV1, user chốt 30/12)

Lô W (sau V2 và V3, chạy nối tiếp theo phiên của "Quy trình lô W", trước Cổng Phase 5):
V3 ──► W1 ──► W2 ──► W3 ──► W4 ──► W5 ──► Cổng lô W ──► Cổng Phase 5
```

- T0a → T0b nối tiếp: T0b dùng `catalog/bots.json` và đường cong HP T0a chốt.
- Sau T0b có 2 lane độc lập. Lane Backend: T1 → T2. Lane Frontend: T4 → T4b → T5. Bất kỳ ticket nào của lane này chạy song song được với bất kỳ ticket nào của lane kia. Cặp đề xuất: **T1 ∥ T4**, rồi **T2 ∥ T4b**; T5 chạy tiếp, song song với phần còn lại của T2 nếu T2 chưa xong.
- T3 cần T2 (Relic có trong catalog) và T5 (lane Frontend rảnh, vì T3 sửa HUD, modal và route). T6 cần T3 vì T3 sửa màn Battle (route xem lại replay).
- Lô U chạy nối tiếp, không song song: U0 sau T5 (cần màn Shop / Battle đã xong để chơi và chụp ảnh "trước"), rồi U1 → U2 → U3 → U4 → U5, mỗi ticket sửa đúng các file mà ticket trước vừa đổi. T6 cần thêm U5: U5 dời Balo, Hero panel và 2 nhân vật Class trên màn Battle, nên tọa độ Canvas VFX (điểm xuất phát hạt, đích tia Laser / Sét) chỉ chốt được sau U5. T6b cần T6 (registry painter, `app/audio/`, bảng màu `endesga32.ts`). U6 chạy cuối và chỉ ghi báo cáo.

## Song song trên 1 nhánh (không Git Worktree)

Mọi ticket làm trên nhánh `feat/phase-5` tách từ `main`. Không dựng worktree. Session chính (orchestrator) gọi 2 subagent liên tiếp trong cùng 1 lượt để chúng chạy song song, rồi gộp kết quả ở **điểm đồng bộ**.

**Chủ sở hữu file trong 1 cửa sổ song song.** Mỗi agent chỉ sửa đúng glob của lane mình. File ngoài cả 2 cột không ai sửa trong cửa sổ đó.

| Lane Backend (T1, T2) | Lane Frontend (T4, T4b, T5) |
|:--|:--|
| `backend/**` | `frontend/**` **trừ** `app/api/**` và `app/catalog/**` |
| `catalog/**` (data và schema) | `ui/**` (gồm `ui/LICENSES.md`) |
| `app/catalog/**` (parser và chữ tooltip cho biến thể DSL mới) | `frontend/e2e/**`, `frontend/eslint-rules/**` |
| `tools/validate_catalog.py`, `tools/tests/test_validate_catalog.py`, `tools/tests/test_mvp_catalog.py` (đổi tên ở T1), `tools/tests/test_sprites.py` | `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `tools/pixelize.py`, `tools/tests/test_pixelize.py` |

- `app/catalog/**` nằm trong `frontend/` nhưng thuộc lane Backend: schema DSL đổi thì parser phải đổi trong cùng ticket, nếu không thì HEAD gộp không parse được `GET /api/catalog`. Lane Frontend không đọc hay sửa thư mục này trong cửa sổ đó (T4b đọc `recipes.json` qua `CatalogStore` hiện có, không sửa parser).
- `docs/**` chỉ `architect` sửa, và chỉ ở **bước hợp đồng** trước khi orchestrator giao việc song song: architect của cả 2 ticket chạy lần lượt, commit chung vào commit đầu của ticket tương ứng. Trong lúc 2 dev chạy, không ai sửa `docs/**`.
- Checkbox trong file này chỉ orchestrator tick, ở điểm đồng bộ.

**Luật Git cho 2 agent chung 1 working tree:**
- Cấm `git add -A`, `git add .`, `git commit -a`, `git stash`, `git reset`, `git checkout -- <path>`, `git restore`, rebase, amend, `git push`.
- Stage và commit theo pathspec của lane: `git add -- <glob lane>` rồi `git commit -m "<msg>" -- <glob lane>`. Commit có pathspec chỉ lấy đúng các path đó, nên không cuốn file agent kia đã stage.
- Gặp `.git/index.lock` thì chờ vài giây rồi thử lại. Không xóa file lock.

**Fast Check trong cửa sổ song song** (cổng đầy đủ chỉ chạy ở điểm đồng bộ, vì giữa chừng nửa kia của repo đang đổi):
- Lane Backend: `(cd backend && ./gradlew --console=plain -q :battle-engine:test :game-server:test) && tools/.venv/bin/python tools/validate_catalog.py && (cd tools && .venv/bin/python -m pytest --ignore=tests/test_ui_kit.py)`; nếu sửa `app/catalog/**` thì thêm `(cd frontend && npx ng test --watch=false --include='src/app/catalog/**/*.spec.ts')`.
- Lane Frontend: `(cd tools && .venv/bin/python -m pytest tests/test_ui_kit.py) && cd frontend && npx prettier --check src eslint-rules eslint.config.js e2e playwright.config.ts && npx ng lint && npm run test:lint-rules && npx ng test --watch=false && npx ng build && npm run e2e`.
- Chỉ lane Frontend chạy `bootRun` + `ng serve` cho Playwright, dựng từ commit đầu cửa sổ và không khởi động lại giữa chừng. Lane Backend chỉ dùng Testcontainers (cổng ngẫu nhiên), nên không tranh cổng `5432` / `6379` / `8080`.

**Điểm đồng bộ** (sau khi cả 2 agent commit): orchestrator chạy `./scripts/verify.sh < /dev/null`, khởi động lại stack theo Setup của FEATURE_MAP, chạy Playwright F-01 → F-08 (và flow mới của ticket) trên HEAD gộp, rồi tick checkbox. Đỏ thì owner của file gây lỗi sửa trong 1 commit `fix(...)` riêng trước khi mở cửa sổ kế.

## Kiến trúc lớp 2.5D / 3D trên nền pixel art (áp cho T4, T4b, T5, T6)

Chọn **CSS 3D transform + Canvas 2D + Web Audio**, không WebGL. Lý do: WebGL nội suy texture làm nhòe hạt pixel trừ khi dựng pipeline riêng, thêm bundle và một đường render thứ hai khó kiểm bằng Playwright. CSS 3D đủ cho lật, nghiêng, nắp thùng và chiều sâu parallax. Canvas 2D với `imageSmoothingEnabled = false` vẽ hạt theo pixel nguyên.

**R1 — Mặt phẳng thao tác phẳng tuyệt đối.** Lưới `7×9`, Storage Box, thúng Thu mua (Sell zone), dây giật bạt (nút Roll), hitbox món trên chiếu / trong lồng và lớp món đang kéo (`position: fixed`) nằm trên 1 mặt phẳng `z = 0`. Mọi tổ tiên của chúng có computed `transform`, `perspective`, `filter`, `contain` (paint / layout) và `will-change: transform` đều là `none` / `auto`. Lý do: transform trên tổ tiên làm `getBoundingClientRect` lệch khỏi ô thật và biến `position: fixed` của lớp kéo thành tương đối với tổ tiên. Hiệu ứng 3D chỉ đặt trên (a) lớp trang trí anh em (sibling) nằm sau hoặc trên mặt phẳng, hoặc (b) phần tử con `.skin` bên trong hitbox. Cả hai luôn có `pointer-events: none`.

**R2 — Không chặn thao tác.** Mọi lớp trang trí (parallax, tấm bạt quét, song lồng phía trước, nắp thùng, bong bóng thoại, Dì Tư Mèo, Canvas VFX, lớp Không khí Shop) có `pointer-events: none`. Không code nào chờ animation xong mới đổi state, gửi HTTP hay cho phép bước test kế. `pointerdown` giữa lúc nắp thùng đang mở hay bạt đang quét thì món vẫn được nhấc trong cùng frame.

**R3 — Giữ hạt pixel.** Dịch chuyển theo pixel nguyên, timing `steps()`, không `filter: blur`. Xoay 3D (`rotateX/Y`) chỉ có trong lúc chuyển cảnh ngắn; trạng thái nghỉ luôn là `transform: none`, nên ảnh tĩnh luôn `1:1` với `image-rendering: pixelated`. Không xoay lệch 90° cho sprite món. Màu chỉ Endesga 32.

**R4 — Màn Battle theo N3.** Trong `app/arena/` mọi chuyển động 2.5D (rung theo chiều sâu, slow-mo) là `computed()` từ frame của `BattleReplayScheduler`. Canvas vẽ qua registry painter mà scheduler gọi đồng bộ trong callback `requestAnimationFrame` duy nhất của nó. Trong `app/arena/` không timer, không `effect()`, không Web Animations API. Canvas chỉ ở `app/arena/vfx/`, `AudioContext` chỉ ở `app/audio/`; 2 luật ESLint mới khóa điều này (T6).

**R5 — `prefers-reduced-motion: reduce`.** Tắt parallax, nghiêng, lật / mở nắp (món hiếm hiện thẳng, khăn lót Rarity vẫn sáng tĩnh), bạt quét, dây co giãn, mèo nhún, Dì Tư thở, nhún nút, xoay 3D Tiến hóa, hạt Canvas và slow-mo kết liễu. State đổi hiện ngay. Highlight tĩnh (`★`, viền chớp, đổi sprite nút và mood Dì Tư) giữ nguyên. Âm thanh không phụ thuộc motion, có nút Mute riêng.

**R6 — Ngân sách.** Tối đa `24` node FX DOM (như Phase 4.5), `256` hạt Canvas mỗi frame, `6` voice SFX khởi phát mỗi frame. Replay `4x` của trận Round 18 không có long task `> 50ms`.

Thứ tự lớp màn Shop (sau ra trước): `market-bg-far` (parallax hệ số `0.5`) → `market-bg-mid` (hệ số `1.0`) → dây đèn mái bạt → **mặt phẳng thao tác** → trang trí trên mặt phẳng (song lồng, tấm bạt quét, nắp thùng, Dì Tư, bong bóng thoại, Không khí Shop) → lớp món đang kéo + Tooltip.
Thứ tự lớp màn Battle: `arena-bg` (rung `×0.5`) → Balo + Hero panel (rung `×1.0`) → nhân vật Class (rung `×1.25`) → Canvas VFX → số damage DOM → dải giữa.

## Thiết kế sạp Chợ Cóc (T4, T4b)

Mọi mục dưới đây chỉ đổi hình và cách thao tác, không đổi luật Shop của GDD 2.5 (giá, seed Roll, Reserve, hoàn tiền giữ nguyên).

Bố cục `1280×720` (ui-dev chỉnh từng pixel bằng ảnh chụp cho user duyệt; lưới giữ nguyên chỗ và cỡ):

```
y 0    ┌─ HUD: Tim · Cúp · Round · Vàng (+lãi/chuỗi) · Mute · Công thức · Toàn màn hình ────────────┐
y 24   │ ~ ~ dây đèn bóng tròn dọc mép mái bạt ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~  │
y 56   │ Lưới Balo 7×9  576×448, 64px/ô     │ Sọt tre cất đồ (Storage Box, 12 ô thumbnail)         │
       │ (mặt phẳng thao tác, R1)           ├──────────────────────────────────────────────────────┤
       │                                    │ [bảng phấn]  ┌Thúng THU MUA┐  (lon tiền)  Dì Tư Mèo │
y 504  │                                    │ "Dì trả 2g"  └─(Sell zone)─┘               ghế nhựa │
y 512  ├─ Chiếu cói: đồ thường, ô 128×128 + thẻ giá ──┬─ Lồng tre MÈO MEME (tag CAT) ─┬ dây ┬FIGHT!┤
y 712  └──────────────────────────────────────────────┴─── trên bạt sọc ────────────┴ bạt ┴──────┘
```

1. **Roll = giật dây bạt.** Nút Roll là 1 sợi dây thừng tua đỏ treo từ mái bạt ở mép phải chiếu, đeo thẻ gỗ ghi "Bày lại · 2g", "Miễn phí" (Roll miễn phí của T0b) hoặc chữ xám khi không đủ vàng. Vẫn là `<button data-testid="roll-button">`.
   - Click (thả mà không kéo) hoặc kéo dây xuống `≥ 24px` rồi thả thì Roll. **Thay bởi V4 (QV9):** chỉ kéo `≥ 40px` rồi thả mới Roll, click không Roll (GDD 7.1 "Dây giật bạt"). Dây giãn theo con trỏ tối đa `32px` (pixel nguyên); kéo `< 24px` rồi thả thì dây bật lại, không Roll. `Enter` / `Space` khi focus cũng Roll.
   - Request gửi ngay lúc thả, state mới áp ngay như hiện nay. Phần hình: tấm bạt sọc quét từ phải sang trái phủ chiếu và lồng (khoảng `140ms`), rồi bị giật đi (khoảng `160ms`), hàng mới bật vào so le như Roll của Phase 4.5. Món đang "Giữ hàng" nằm trên lớp bạt, không bị phủ. Bạt `pointer-events: none` (R2).
   - Không đủ vàng và không có Roll miễn phí: giật dây thì dây giật cục, không gửi request; từ T4b Dì Tư chuyển `angry`.
2. **Mở sạp đầu Round.** Khi Shop của Round mới mở, tấm bạt được kéo ra khỏi chiếu 1 lần và dây đèn bật sáng theo bậc. Từ T4b Dì Tư nói "Hàng mới về nè!" kèm câu theo chuỗi thắng / thua và tiền lãi.
3. **Lon tiền của Dì Tư.** Lon sữa bò cũ đặt cạnh ghế. Xu bay khi Mua đi từ icon vàng trên HUD vào lon; khi Bán, xu bay từ lon về HUD. Thay đích bay của Phase 4.5, giữ số đồng xu và nhịp cũ.
4. **Bảng phấn Thu mua.** Khi món đang cầm đè lên thúng Thu mua, bảng phấn nhỏ cạnh thúng ghi "Dì trả {refund}g" (số hoàn đang hiển thị ở ô Bán hiện nay).
5. **Dấu vết trên sạp.** Ô đã mua hiện bìa carton "ĐÃ BÁN". Món Reserve có nơ lạt đỏ ("Giữ hàng"). Món On Sale có bảng carton `-50%` viết tay, giá gốc gạch trên thẻ giá.
6. **Bày tay.** Mỗi món lệch `±4px` (pixel nguyên) theo `hash(round, slotIndex)`, đặt bằng `left` / `top` (không `transform`, R1), nên sạp trông như bày bằng tay mà vẫn tất định giữa các lần reload.
7. **Lồng mèo có hồn (T4b).** Mỗi con mèo nhún idle `steps()`, lệch pha theo `slotIndex`. Hover thì mèo nhích ra `2px` và hiện bong bóng "meo?". Kéo mèo ra thì cửa lồng (trang trí) bật mở rồi đóng lại. Ngăn vừa bán hiện bảng "Đã có chủ". Lồng trống hiện bát cá khô và bảng "Mèo đi vắng".
8. **Dì Tư mách nước (T4b).** Hover 1 món trên sạp mà món đó ghép được với món người chơi đang có (Balo hoặc Storage Box, đọc `recipes.json`): Dì Tư chuyển mood `whisper`, nói "Món này ghép với {món đang có} ra món ngon lắm nghen". Từ T5, công thức đã khám phá thì Dì Tư nói luôn tên món đích; chưa khám phá thì giữ bí mật (khớp Sổ Công Thức `???`).
9. **Dì Tư phản ứng (T4b).** Mua → `happy` (`wow` nếu `EPIC+`), Roll → `sweep`, bán → `happy`, kéo món khi thiếu vàng → `angry` ("Ê, chưa trả tiền nha!"), vàng không đủ Roll lẫn món rẻ nhất → `sad` ("Hết tiền rồi hả con?"), chuỗi thua → `sad` an ủi, Roll miễn phí → `happy`, `20s` không thao tác → `sleepy`.

Ý tưởng đổi luật, **không** nằm trong Phase 5 (cần GDD và user duyệt riêng): mặc cả giá với Dì Tư, Dì Tư tặng quà khi chuỗi thua dài, khách vãng lai (ghost người chơi khác) đi ngang mua tranh món trên sạp.

## Quyết định đã chốt

User đồng ý toàn bộ đề xuất Q1–Q9, rồi chốt thêm Q10.

- [x] **Q1 — Mốc chọn Subclass: Round 5.** Chữ trong `docs/ROADMAP.md`, `docs/GDD.md` (1.2, 2.4, 3, 7.1.1), `docs/STATECHART.md` (mục 1) và `docs/FEATURE_MAP.md` (F-09) đã đổi sang Round 5 trong commit `docs(phase-5)` này. Còn lại cho ticket: T2 sửa `description` của `catalog/schema/subclass.schema.json` ("Round 8 picks"); T3 thêm `subclassPickRound: 5` vào `catalog/rules.json` + schema và sửa `summary` của `POST /subclass` trong `docs/API_CONTRACT.yaml` (đi kèm `npm run gen:api`). Lịch sử Phase 2 trong ROADMAP giữ nguyên.
- [x] **Q2 — `RICH` khởi đầu.** `Beluga` thêm đòn `2–3` dmg mỗi `3.5s`; đồ khởi đầu thứ 2 đổi từ `Mũ Bảo Hiểm` sang `Cỏ 4 Lá` (`1×1`); điều kiện Vali Tiền Mặt `≥ 2 món`. Luật xếp đồ GDD 2.1 đặt `Beluga` `(6,2)` và `Cỏ 4 Lá` `(7,2)` trong Vali, nên Vali tặng `+1g` ngay từ `SHOP_START` Round 1. `Cỏ 4 Lá` chưa có trong catalog MVP nên T0a nạp nó, gồm cả hiệu ứng `+10%` tỉ lệ On Sale ở Shop. Simulator T0a có thể chỉnh số sát thương của `Beluga`.
- [x] **Q3 — `Heo Đất Tiết Kiệm`:** thêm `onSaleEligible: false` (T0b).
- [x] **Q4 — 3 công thức lệch Class:** `Kem Chuối`, `Bàn Phím Cơ`, `Khẩu Trang Y Tế` sang `classPool: ALL`. `Khẩu Trang Y Tế` đổi ở T0a (đã có trong catalog), 2 món còn lại đổi lúc T1 nạp.
- [x] **Q5 — Decay debuff:** chưa thêm. Chỉ mở lại nếu `BalanceKpiTest` của T0a cho thấy tỉ lệ thắng lệch vì cầu tuyết; khi đó dừng và hỏi user vì chạm D1.
- [x] **Q6 — Sổ Công Thức `???`:** lưu "đã khám phá" trong `localStorage` (`meowmeta.discoveredRecipes.v1`).
- [x] **Q7 — Concept:** "Dì Tư Mèo", mèo mướp mập đội nón lá, áo bà ba tím, cầm quạt nan, ngồi ghế nhựa đỏ; đồ thường bày trên chiếu cói, lồng mèo đặt trên bạt sọc xanh–trắng–đỏ.
- [x] **Q8 — E2E:** endpoint fixture `POST /api/test-fixtures/runs` chỉ có khi bật Spring profile `e2e`; test chứng minh bean vắng mặt ở profile mặc định (T3).
- [x] **Q9 — Slow-mo và SFX:** 3 tick cuối của trận có người thắng phát `200ms` thời gian thực mỗi tick ở mọi tốc độ (tổng `600ms`); bỏ qua khi Skip hoặc `prefers-reduced-motion: reduce`. SFX bật mặc định, master `0.6`; `AudioContext` tạo và `resume()` ở `pointerdown` / `keydown` đầu tiên (luật autoplay của trình duyệt); nút Mute trên HUD nhớ trạng thái trong `localStorage` (`meowmeta.sfx`) (T6).
- [x] **Q10 — Nguồn 11 ảnh của Asset Manifest A:** sinh bằng Google Gemini thay cho vẽ tay. Agent điều khiển Gemini qua Playwright MCP trong cửa sổ mà user tự đăng nhập (agent không nhập mật khẩu); ảnh gốc lưu `raw-assets/market/` (gitignored), chuẩn hóa bằng `tools/pixelize.py`, user duyệt từng file trước khi commit. GDD 7.2 đã ghi luật này. Quy trình ở Asset Manifest A.

Chỗ hở mà architect tự đóng trong bước hợp đồng của ticket (không cần user): Hòa có cắt chuỗi Thắng / Thua không (T0b); lãi tính trên vàng lúc nào (T0b); Relic đặt ở đâu khi cả Balo và Storage Box đều đầy (T3); đạt 10 Cúp đúng Round 18 thì có Victory choice không (T3); `GET /api/battles/{battleId}/replay` hiện trả `runId`. Chia sẻ link mà lộ `runId` thì người nhận gửi được mutation vào Run đó, nên reply công khai phải bỏ `runId` (T3).

## Asset Manifest

Luật chung cho mọi file mới (giống Phase 4.5): PNG RGBA; chỉ màu Endesga 32 (bảng `ENDESGA_32` trong `tools/pixelize.py`); không khử răng cưa, alpha chỉ `0` hoặc `255`, file "đục" alpha `255` ở mọi pixel; `1` pixel ảnh = `1` pixel màn, hiển thị `image-rendering: pixelated`, không scale; sprite và nhân vật có viền tối `1px`; cạnh 9-slice / 3-slice / tile nối liền mạch với chính nó (`border-image-repeat: round` hoặc `background-repeat`).

### A. Sinh bằng Gemini, user duyệt (11 file)

Quy trình (Q10), chạy ở bước đầu của ticket ghi ở cột "Ticket":
1. **Sinh:** orchestrator mở `gemini.google.com` bằng Playwright MCP. User tự đăng nhập Google trong cửa sổ đó; agent không nhập, không lưu mật khẩu hay cookie vào repo. Agent dán prompt (mục "Prompt" dưới đây), sinh `2–4` phương án mỗi file, tải về `raw-assets/market/<tên>-<n>.png`. `raw-assets/` đã gitignored nên ảnh gốc không bao giờ vào commit.
2. **Chọn:** agent chụp lưới các phương án, user chọn 1 (hoặc yêu cầu sinh lại với prompt sửa).
3. **Chuẩn hóa:** chạy `tools/pixelize.py` chế độ ảnh UI (T4 thêm chế độ này) từ file gốc đã chọn ra `ui/market/<tên>.png`: cắt / co bằng `BOX` về đúng khung (nền: phủ kín khung; nhân vật: vừa khung, canh chân ghế về `y = 188`), xóa nền bằng `rembg` cho file trong suốt, ép bảng Endesga 32, alpha về `0` / `255`, viền tối `1px` cho nhân vật (không cho ảnh nền). Cùng ảnh gốc và cùng tham số ra đúng từng byte.
4. **Duyệt:** agent chụp ảnh đã chuẩn hóa ở `1:1` và đặt thử trong màn Shop, user duyệt. Chỉ file đã duyệt mới được commit. Lệnh `pixelize.py` đã dùng (file gốc, tham số) ghi vào báo cáo của ticket để làm lại được.
5. **Ghi nguồn:** `ui/LICENSES.md` ghi "sinh bằng Google Gemini theo yêu cầu của user, chuẩn hóa bằng `tools/pixelize.py`, user duyệt".

Thiếu file đã duyệt nào thì ticket dừng ở bước đó, không dùng ảnh tạm. Agent không sửa tay pixel của file đã duyệt; muốn đổi thì sinh lại và duyệt lại.

| File | Kích thước (W×H) | Nền | Nội dung và vùng yên | Ticket |
|:--|:-:|:--|:--|:-:|
| `ui/market/market-bg-far.png` | 1312×736 | Đục | Lớp xa của Chợ Cóc: dãy nhà ống, dây điện, trời chiều, sạp phía xa. Dư `16px` mỗi bên ngang và `8px` mỗi bên dọc cho parallax. Trong khung nhìn `1280×720` (tức từ `x 16`, `y 8` của ảnh): vùng lưới `x 16–592, y 56–504` tối và ít tương phản; dải dưới `y 512–712` là mặt đất (gạch / đất nện) để trải chiếu. | T4 |
| `ui/market/market-bg-mid.png` | 1312×736 | Trong suốt | Lớp gần: mái bạt sọc chạy hết chiều ngang ở trên, đống thúng mủng / thùng gỗ ở 2 góc dưới. Không có dây đèn (dây đèn vẽ bằng code để bật sáng theo bậc). Lớp nằm sau mặt phẳng thao tác (R1) nên không che lưới. Vùng được có hình, theo tọa độ khung `1280×720` (tức từ `x 16`, `y 8` của ảnh): dải mái bạt `y < 232` (cả chiều ngang), góc trái dưới `x < 320, y ≥ 440` và góc phải dưới `x ≥ 960, y ≥ 440`; 3 vùng này kéo dài tới mép ảnh qua phần dư parallax. Mọi chỗ khác trong suốt hoàn toàn (alpha `0`): `x 320–960` với `y ≥ 232`, và cả chiều ngang ở `y 232–440`. Lưới dễ đọc nhờ ô khóa trong mờ (`cell-locked`) đè lên cả `market-bg-far` lẫn `market-bg-mid`. | T4 |
| `ui/market/shopkeeper-idle.png` | 192×192 | Trong suốt | Dì Tư ngồi ghế nhựa đỏ, quay về bên trái (phía chiếu), phe phẩy quạt nan. Ảnh gốc của 8 mood còn lại. | T4b |
| `ui/market/shopkeeper-happy.png` | 192×192 | Trong suốt | Cười híp mắt, giơ tiền: mua / bán thành công, Roll miễn phí. | T4b |
| `ui/market/shopkeeper-wow.png` | 192×192 | Trong suốt | Mắt sáng, há miệng: mua hoặc lộ món `EPIC+`. | T4b |
| `ui/market/shopkeeper-sweep.png` | 192×192 | Trong suốt | Vung tay giật tấm bạt: khi Roll. | T4b |
| `ui/market/shopkeeper-whisper.png` | 192×192 | Trong suốt | Nghiêng người, quạt che miệng nói nhỏ: mách nước công thức. | T4b |
| `ui/market/shopkeeper-sad.png` | 192×192 | Trong suốt | Rưng rưng: hết tiền, chuỗi thua. | T4b |
| `ui/market/shopkeeper-angry.png` | 192×192 | Trong suốt | Chống nạnh, quạt chỉ vào: kéo món khi thiếu vàng, giật dây khi không đủ tiền Roll. | T4b |
| `ui/market/shopkeeper-sleepy.png` | 192×192 | Trong suốt | Ngủ gật, nón lá trễ xuống: `20s` không thao tác. | T4b |
| `ui/market/shopkeeper-shrug.png` | 192×192 | Trong suốt | Nhún vai, xòe tay: bán món giá `≤ 2g` ("Đồ này dì mua cho vui thôi"). | T4b |

Luật riêng cho 9 file `shopkeeper-*`: cùng khung `192×192`, nhân vật chiếm khoảng `160×176`; ghế và thân giữ cùng vị trí ở mọi mood, chỉ mặt, tai, tay, quạt và vành nón đổi, để đổi mood không giật. Để Gemini giữ đúng nhân vật, sinh `shopkeeper-idle` trước, user duyệt, rồi 8 mood còn lại sinh bằng cách tải ảnh idle lên và yêu cầu Gemini chỉ đổi biểu cảm và tay. Sau chuẩn hóa, test kiểm hàng có pixel đục thấp nhất là `y = 188` và tâm ngang của ghế lệch không quá `2px` so với ảnh idle.

**Prompt.** Mọi prompt bắt đầu bằng phần phong cách chung, rồi tới phần chủ đề của từng file:
- Phong cách chung: `Pixel art, 16-bit retro game style, hard pixel edges, no anti-aliasing, no gradients, limited warm palette (Endesga 32 style), cozy Vietnamese street market at dusk, warm lantern light.`
- `market-bg-far`: `Wide 16:9 background, eye-level view of a Vietnamese "chợ cóc" street market: narrow tube houses, tangled electric wires, distant stalls, orange dusk sky. Large calm dark area on the left half, flat dirt/brick ground strip across the bottom quarter. No people, no text.`
- `market-bg-mid`: `Foreground layer on a plain solid magenta background: bamboo stall frame and a striped tarp awning along the top edge, woven baskets and crates only at the far left and far right edges. The whole center is empty magenta. No string lights, no people, no text.` (nền magenta để `rembg` / tách nền sạch)
- `shopkeeper-idle`: `Full-body chubby tabby cat street vendor "Dì Tư", wearing a Vietnamese conical hat (nón lá) and a purple áo bà ba, sitting on a small red plastic stool, facing left, holding a bamboo hand fan, friendly expression. Plain solid magenta background, character centered, whole stool visible.`
- 8 mood còn lại: tải `shopkeeper-idle` đã duyệt lên, prompt `Same character, same pose, same stool position and size, only change the face and arms: <mô tả mood ở bảng trên>. Plain solid magenta background.`

#### Lệnh chuẩn hóa ảnh Gemini

Chạy từ gốc repo. Ảnh gốc (`raw-assets/market/`, gitignored) đều là RGBA nhưng alpha `255` ở mọi pixel, nên không dùng `--no-rembg`. Nền magenta xóa bằng `--magenta-key` (pixel có `min(R, B) − G ≥ 64` thành trong suốt), không dùng `rembg` vì `rembg` để lại viền và lỗ magenta (giữa chân ghế, dưới cánh tay). 9 ảnh `shopkeeper-*` cùng một lệnh: `--source-box 0,156,1728,2088` là cùng một khung trên ảnh gốc `1728×2304` (đáy là hàng chân ghế cuối `y = 2087`), nên ghế không lệch giữa các mood; nhân vật ra khoảng `148×178` kể cả viền. Trong `shopkeeper-sweep`, tấm bạt vượt khỏi khung này nên bị cắt ở mép trên và mép trái.

2 ảnh nền `market-bg-*` (gốc `2688×1512`) có watermark ✦ của Gemini ở góc dưới phải, khung bao đo được trên ảnh gốc là `x 2523..2626`, `y 1351..1450`. `--source-box 0,56,2496,1456` cắt bỏ watermark (cách mép trái ✦ `27 px` ảnh gốc), giữ tỉ lệ `1312:736` và cắt đều trên dưới `56 px`. Không sửa pixel. `tools/tests/test_ui_kit.py` kiểm tra góc dưới phải `160×160` của cả 2 ảnh không còn màu `8b9bb4` (màu ✦ sau khi lượng tử về Endesga 32).

```sh
tools/.venv/bin/python tools/pixelize.py --input raw-assets/market/market-bg-far.png --frame 1312x736 --name market-bg-far --fit cover --source-box 0,56,2496,1456 --opaque
tools/.venv/bin/python tools/pixelize.py --input raw-assets/market/market-bg-mid.png --frame 1312x736 --name market-bg-mid --fit cover --source-box 0,56,2496,1456 --magenta-key
for mood in idle happy wow sweep whisper sad angry sleepy shrug; do
  tools/.venv/bin/python tools/pixelize.py --input "raw-assets/market/shopkeeper-$mood.png" --frame 192x192 --name "shopkeeper-$mood" --fit contain --baseline 188 --source-box 0,156,1728,2088 --magenta-key --outline
done
```

### B. `tools/build_ui_kit.py` vẽ bằng code (36 file)

`engine-dev` vẽ từng pixel, có chất liệu thật (sợi cói đan, đốt tre, lạt buộc, sợi thừng xoắn, vân carton, nhôm lon móp, đinh gỗ, bụi phấn), không tô phẳng; chạy lại script ra đúng từng byte. `tools/tests/test_ui_kit.py` thêm 1 dòng manifest cho mỗi file (kích thước, đục / trong suốt, cắt lát). `ui/LICENSES.md` ghi "vẽ bằng `tools/build_ui_kit.py`, thuộc MeowMeta". Chữ trên mọi bảng / thẻ là HTML (`VT323`), không vẽ vào ảnh.

| File | Kích thước | Nền | Cắt lát | Dùng ở | Ticket |
|:--|:-:|:--|:--|:--|:-:|
| `ui/market/mat-tile.png` | 32×32 | Đục | Tile 4 cạnh | Mặt chiếu cói bày đồ thường | T4 |
| `ui/market/mat-frame.png` | 48×48 | Giữa đục | 9-slice `16` | Viền chiếu nẹp vải đỏ | T4 |
| `ui/market/tarp-tile.png` | 32×32 | Đục | Tile 4 cạnh | Bạt sọc dưới lồng mèo và tấm bạt quét khi Roll | T4 |
| `ui/market/tarp-hem.png` | 24×32 | Trong suốt | Lặp dọc | Mép trước của tấm bạt quét (nếp gấp, khoen dây) | T4 |
| `ui/market/cage-frame.png` | 48×48 | Giữa trong suốt | 9-slice `16` | Khung lồng tre buộc lạt | T4 |
| `ui/market/cage-bars.png` | 16×128 | Trong suốt | Lặp ngang | Song tre phía trước mèo (`pointer-events: none`) | T4 |
| `ui/market/cage-sign.png` | 128×24 | Trong suốt | Không | Bảng gỗ treo lồng ("MÈO MEME") | T4 |
| `ui/market/price-tag.png` | 48×20 (W4 vẽ lại `48×24`) | Trong suốt | 3-slice `12` | Thẻ giá bìa carton dưới mỗi món | T4, W4 |
| `ui/market/sale-sign.png` | 48×28 | Trong suốt | Không | Bảng carton `-50%`. Thay `ui/badge-sale.png` | T4 |
| `ui/market/reserve-string.png` | 24×24 | Trong suốt | Không | Nơ lạt đỏ "Giữ hàng" | T4 |
| `ui/market/sold-out-sign.png` | 96×40 | Trong suốt | Không | Bìa carton "ĐÃ BÁN" / "Đã có chủ" ở ô đã mua | T4 |
| `ui/market/cloth-{common,rare,epic,legendary,godly,unique}.png` | 128×24 | Trong suốt | Không | Khăn lót dưới món, màu theo Rarity (6 file) | T4 |
| `ui/market/sell-basket.png`, `sell-basket-active.png` | 176×96 | Trong suốt | Không | Thúng "THU MUA" (Sell zone). Thay `ui/sell-zone*.png` (2 file) | T4 |
| `ui/market/chalkboard.png` | 48×48 | Giữa đục | 9-slice `16` | Bảng phấn "Dì trả Xg" | T4 |
| `ui/market/money-tin.png` | 48×64 | Trong suốt | Không | Lon tiền của Dì Tư, đích bay của xu | T4 |
| `ui/market/roll-rope.png` | 16×32 | Trong suốt | Lặp dọc | Sợi dây thừng giật bạt (co giãn bằng chiều cao) | T4 |
| `ui/market/roll-tassel.png` | 32×40 | Trong suốt | Không | Tua đỏ ở đầu dây | T4 |
| `ui/market/roll-tag.png` | 64×24 | Trong suốt | 3-slice `12` | Thẻ gỗ trên dây ("Bày lại · 2g" / "Miễn phí") | T4 |
| `ui/market/string-lights-off.png`, `string-lights-on.png` | 64×24 | Trong suốt | Lặp ngang | Dây đèn bóng tròn dọc mái bạt (2 file) | T4 |
| `ui/market/bubble.png` | 24×24 | Giữa đục | 9-slice `8` | Bong bóng thoại (Dì Tư, mèo) | T4 |
| `ui/market/bubble-tail.png` | 16×12 | Trong suốt | Không | Đuôi bong bóng thoại | T4 |
| `ui/market/cage-door.png` | 48×112 | Trong suốt | Không | Cửa lồng bật mở khi kéo mèo ra | T4b |
| `ui/market/fish-bowl.png` | 32×24 | Trong suốt | Không | Bát cá khô trong lồng trống | T4b |
| `ui/market/crate-lid-{epic,legendary,godly}.png` | 128×136 | Trong suốt | Không | Nắp thùng gỗ phủ món hiếm, mở bằng 3D (3 file) | T5 |
| `ui/icon-share.png` | 32×32 | Trong suốt | Không | Nút "Chia sẻ replay" ở Combat Log | T3 |
| `ui/icon-sfx-on.png`, `ui/icon-sfx-off.png` | 32×32 | Trong suốt | Không | Nút Mute trên HUD (2 file) | T6 |

Tổng: T4 `28` file, T4b `2`, T5 `3`, T3 `1`, T6 `2`. File cũ bị thay (`ui/badge-sale.png`, `ui/sell-zone.png`, `ui/sell-zone-active.png`, `ui/card-<rarity>.png` nếu Tooltip không còn dùng) được xóa trong ticket làm chúng hết chỗ dùng, kèm dòng `LICENSES.md`.

### C. Không cần asset

- Hạt Canvas VFX: vẽ hoàn toàn bằng code từ bảng `app/arena/vfx/endesga32.ts`; test Python kiểm bảng TS trùng `ENDESGA_32` của `tools/pixelize.py`.
- SFX (gồm tiếng giật dây, bạt phần phật, xu rơi vào lon, mèo kêu): tổng hợp bằng Web Audio (oscillator, noise buffer, envelope), không có file âm thanh. **Từ lô V (V2, V3):** BGM, stinger, foley theo chất liệu, tiếng xu, tiếng "bụp" và "meo?" ở lồng dùng file mẫu trong `frontend/public/assets/audio/` theo `audio-manifest.json` (GDD 7.1.1 "Âm thanh", nguồn ở `docs/tickets/audio-sources-phase-5.md`).
- Sprite 80 món, 12 Relic, 9 Túi, 4 icon Class, 4 nhân vật: đã có.

## [x] T0a: Balance Simulator, nhịp trận & sửa lỗi khởi đầu Class
- **Subagent:** `architect` (GDD 1.1, 2.1, 3.2, 5.x, 6.1 Bước 5; STATECHART 3; FEATURE_MAP F-01; `catalog/schema/`), rồi `engine-dev`
- **Bị chặn bởi:** Phase 5 `[ACTIVE]`
- **Song song:** không
- **Làm gì:**
  - `architect`: đưa HP Hero (`heroHp.base`, `heroHp.perRound`) và Fatigue (`fatigue.startTick`) vào `catalog/rules.json` + `rules.schema.json`; GDD 1.1 và 6.1 Bước 5 trỏ về đó thay cho hằng số. Thêm `catalog/bots.json` + `catalog/schema/bot.schema.json`: mẫu Bot theo Class × bậc (`EARLY` Round 1–4, `MID` 5–10, `LATE` 11–18), mỗi mẫu là Túi + món kèm anchor và góc xoay; parser kiểm layout hợp lệ (đủ ô mở, không đè). Ghi Q2 vào GDD 2.1 (bảng đồ khởi đầu), 3.2, 5.1 (Vali), 5.2 (`Beluga`), 5.5 (`Cỏ 4 Lá`); Q4 cho `Khẩu Trang Y Tế`; F-01 ghi anchor `RICH` mới và vàng Round 1 của `RICH` (cộng `+1g` của Vali). Thiết kế hiệu ứng Shop "tăng tỉ lệ On Sale" của `Cỏ 4 Lá` (schema + GDD 2.5).
  - `engine-dev`: harness `BalanceSimulation` trong `engine-test/` đọc catalog + `bots.json`. Với mỗi Round ∈ {1, 5, 10} và mỗi cặp Class có thứ tự, chạy `200` seed tất định (`subSeed` dẫn xuất từ Round, cặp, chỉ số), gom thời lượng trung bình, tỉ lệ `DRAW`, tỉ lệ thắng từng cặp; ghi `build/reports/balance/kpi.md`. `BalanceKpiTest` chạy trong `:battle-engine:test` (nên nằm trong `verify.sh`), ngân sách `< 60s`, assert KPI của BALANCE_NOTES 3.
  - Nạp `FOUR_LEAF_CLOVER` (sprite đã có), áp Q2 và Q4, cài hiệu ứng On Sale của `Cỏ 4 Lá` trong `ShopRoller`. Chỉnh `heroHp`, `fatigue.startTick` và số sát thương `Beluga` tới khi KPI đạt, bắt đầu từ `35 + (Round − 1) × 12` như BALANCE_NOTES 2.1. `server/run/Round.java` và `StarterLayout` đọc số mới từ catalog.
  - Sinh lại 4 golden replay (HP đổi), báo cáo diff của từng file. Ghi bảng KPI cuối và số đã chốt vào `docs/BALANCE_NOTES.md` mục "Kết quả T0a".
- **File dự kiến:** `catalog/{rules,bots,classes,items,bags}.json`, `catalog/schema/{rules,bot,effect}.schema.json`, `engine/catalog/{Rules,CatalogLoader}.java`, `engine/catalog/BotTemplate.java` (mới), `engine/battle/StatusTicker.java` (Fatigue), `engine/shop/ShopGoldEffects.java`, `engine-test/java/dev/meowmeta/engine/balance/*`, `engine-test/resources/dev/meowmeta/engine/golden/*.json`, `server/run/{Round,StarterLayout}.java`, `server/shop/ShopRoller.java`, `server-test/**`, `tools/validate_catalog.py`, `tools/tests/{test_validate_catalog,test_mvp_catalog}.py`, `app/catalog/*` (nếu schema hiệu ứng Shop đổi), `docs/{GDD,STATECHART,FEATURE_MAP,BALANCE_NOTES}.md`.
- **Commit:**
  1. `feat(engine): add deterministic balance simulator with a KPI gate`
  2. `fix(catalog): rebalance hero HP, fatigue and the RICH starter from simulator KPIs`

Tiêu chí pass:
- [x] `./gradlew :battle-engine:test --tests '*BalanceKpiTest'` xanh; `kpi.md` cho thời lượng trung bình `150–250` tick, `DRAW < 5%`, và ở Round 1, 5, 10 mỗi Class thắng (`> 50%`, gộp 2 phía ngồi) ít nhất 1, nhiều nhất 2 trong 3 Class còn lại (KPI "oẳn tù tì" thay cho "mọi cặp `40–60%`", user duyệt, BALANCE_NOTES 3).
- [x] Đặt tạm `heroHp.base = 25`, `perRound = 5` thì `BalanceKpiTest` đỏ; trả lại thì xanh (ghi kết quả vào báo cáo).
- [x] Grep công thức HP cứng (`25 +`, `* 5` gần `maxHp`) và `180` của Fatigue trong `engine/` và `server/` ra `0` dòng.
- [x] Test game-server: Run `RICH` mới có `Beluga` `(6,2)` mang action `DAMAGE` và `FOUR_LEAF_CLOVER` `(7,2)`; Vali tặng `+1g` ở `SHOP_START` Round 1; `Cỏ 4 Lá` trong lưới làm tỉ lệ On Sale đo trên `10 000` lần roll có seed tăng đúng như GDD 2.5 mới.
- [x] 6 property `jqwik` xanh; 4 golden đã sinh lại, diff có giải thích.
- [x] `./scripts/verify.sh < /dev/null` exit 0.
- [x] Playwright F-01 (anchor và vàng `RICH` mới) và F-06 (HP đầu trận = `maxHp` mới), `0` console/page error.

## [x] T0b: Kinh tế Lãi / Chuỗi, Bot theo bậc, ghép theo Cúp, vá Heo Đất
- **Subagent:** `architect` (GDD 1.2, 1.3, 2.5; `docs/API_CONTRACT.yaml`; STATECHART 1; FEATURE_MAP F-01, F-05), rồi `engine-dev` (game-server, Flyway), rồi `ui-dev` (HUD)
- **Bị chặn bởi:** T0a
- **Song song:** không (đổi hợp đồng, sinh lại `app/api/generated/`)
- **Làm gì:**
  - `architect`: Vàng đầu Round `6 + min(Round, 5)`; lãi `+1g` mỗi `5g` đang giữ, trần `+3g` (`RICH` `+5g`); chuỗi Thắng / Thua 2–3 trận `+1g`, 4+ trận `+2g`; từ chuỗi 3 thua, mỗi Round được `1` lượt Roll miễn phí (không cộng dồn). Đưa các số vào `rules.json` (`economy`). `RunState.economy { winStreak, lossStreak, lastIncome { base, interest, streak } }` và `ShopState.freeRolls`. Ghép đối thủ (GDD 1.3): ứng viên cùng Round và `|Cúp ghost − Cúp Run| ≤ 1`; không có thì mọi ghost cùng Round; không có nữa thì BOT. Ghost snapshot lưu Cúp. BOT lấy mẫu `bots.json` theo bậc của Round, không trùng mẫu trận ngay trước của Run đó; rút từ `subSeed(2, round, 0)` như cũ. Q3: `onSaleEligible` trong `item.schema.json`, `PIGGY_BANK` đặt `false`. Đóng 2 chỗ hở (Hòa và chuỗi, thời điểm tính lãi).
  - `engine-dev`: `server/run/{Round,RoundProgression}`, `server/shop/{ShopRoller,ShopService}`, `server/battle/{BotGhostFactory,GhostMatchmaker,GhostSnapshot}`, migration `V4__economy_and_matchmaking.sql` (chuỗi, Roll miễn phí, mẫu Bot gần nhất trên `runs`; Cúp trên `ghosts`).
  - `ui-dev`: `npm run gen:api`; parse `economy` ở `app/api/run-state.ts`; HUD hiện chip thu nhập Round (`data-testid="income-breakdown"`: cơ bản / lãi / chuỗi) và số Roll miễn phí trên nút Roll; sửa `frontend/e2e/*` theo vàng mới.
- **File dự kiến:** `docs/{GDD,STATECHART,FEATURE_MAP,API_CONTRACT}.*`, `catalog/{rules,items}.json`, `catalog/schema/{rules,item}.schema.json`, `server/run/*`, `server/shop/*`, `server/battle/*`, `server/api/RunState.java`, `backend/game-server/src/main/resources/db/migration/V4__economy_and_matchmaking.sql`, `server-test/**`, `app/api/{generated/api-contract,run-state}.ts`, `app/shop/hud/*`, `app/shop/shop-dock/*`, `frontend/e2e/full-run.spec.ts`.
- **Commit:**
  1. `feat(game-server): add interest, streaks, tiered bots and trophy matchmaking`
  2. `feat(frontend): show the round income breakdown and free rolls in the HUD`

Tiêu chí pass:
- [x] Test game-server: bảng thu nhập Round 1–18 khi `0g`; lãi `14g → +2`, `15g → +3`, `40g → +3`, `RICH` `40g → +5`; chuỗi `W W → +1`, `W×4 → +2`, `L×3 → +1` và `freeRolls = 1`; luật Hòa đúng chữ GDD.
- [x] Roll khi `freeRolls > 0` trừ `0g` và giảm `freeRolls`; lần sau trừ `2g`; mỗi lần vẫn dùng `subSeed(1, round, k)`.
- [x] `PIGGY_BANK` không bao giờ `onSale: true` trên `10 000` lần roll có seed.
- [x] Ghép đối thủ: 3 ghost cùng Round Cúp `{0, 3, 5}`, Run `4` Cúp → chỉ chọn trong `{3, 5}`; không ghost trong khoảng → mọi ghost cùng Round; không ghost → BOT; 20 trận BOT liên tiếp không có 2 trận liền nhau cùng mẫu.
- [x] Flyway `V4` chạy trên Testcontainers từ state `V3` có dữ liệu.
- [x] `./scripts/verify.sh < /dev/null` exit 0 (gồm kiểm `app/api/generated/` khớp `gen:api`).
- [x] Playwright F-01 (`7` vàng Round 1; `RICH` `8` vì Vali), F-05, F-08 xanh, `0` console/page error; `income-breakdown` khớp `economy.lastIncome` của `GET /api/runs/{runId}` sau 1 trận.

## [x] T1: Trọn 46 món gốc + 8 Túi, Effect DSL đầy đủ
- **Subagent:** `architect` (GDD 6.3 từ "bộ MVP" thành đủ bộ, Phụ lục A, `catalog/schema/effect.schema.json` nếu cần), rồi `engine-dev`
- **Bị chặn bởi:** T0b
- **Song song:** T4, T4b hoặc T5 (lane Backend)
- **Làm gì:**
  - `architect`: ánh xạ 25 món gốc mới còn lại + `LONG_BACKPACK`, `HASTE_POUCH` sang DSL; chỉ mở rộng schema khi không biến thể nào khớp. Ứng viên: bonus sát thương theo vàng đang giữ (`Mafia Cat`, cần `Loadout.goldHeld` và ghost snapshot lưu vàng), miễn nhiễm 1 status (`Gigachad Cat` với `BLIND`). Áp Q4 cho `BANANA_ICE_CREAM`, `MECHANICAL_KEYBOARD`.
  - `engine-dev`: cài mọi nhánh đang ném `EffectInterpreter.outsideMvp` (`ON_HP_BELOW`, `ON_FATIGUE_START`, `HP_BELOW`, `ENEMY_HAS_STATUS`, `ENEMY_DEBUFF_COUNT_AT_LEAST`, `CRIT_BONUS`, `DIVINE_SHIELD`, `FREEZE_ITEM`, `FREEZE_STAMINA`, `STEAL_STATUS`, `RETRIGGER`, `REVIVE`, `INCOMING_CRIT_REDUCTION`, `NEGATE_INCOMING_STATUS`, `REDUCE_INCOMING_STATUS`, `STAR_EFFECT_AMPLIFY`, `SPEED_MODIFIER` có `duration`, `DAMAGE` từ Túi), rồi xóa `outsideMvp`. Nạp 25 món + 2 Túi vào catalog. `bots.json` bậc `MID` / `LATE` dùng thêm món mới. `jqwik` sinh Balo từ toàn bộ catalog. Đổi tên `tools/tests/test_mvp_catalog.py` thành `test_catalog_roster.py`. Sửa `app/catalog/*` nếu schema mở rộng.
- **File dự kiến:** `catalog/{items,bags,bots}.json`, `catalog/schema/effect.schema.json`, `engine/battle/{ActionHandlers,EffectInterpreter,SourceEffects,AttackResolver,TriggerDispatcher,HeroState,Loadout,StatusTicker}.java`, `engine/catalog/{Action,Trigger,Condition,EffectParser}.java`, `engine-test/java/**/ItemBehaviourTest.java` (mới, bảng tham số theo `ItemCode`), `server/battle/{LoadoutMapper,GhostSnapshot}.java`, `backend/game-server/src/main/resources/db/migration/V5__ghost_gold.sql` (Vàng trên `ghosts`, GDD 1.3), `tools/tests/{test_catalog_roster,test_sprites}.py`, `app/catalog/{effect-parser,effect-text}.ts` (nếu cần), `app/api/generated/api-contract.ts` (`npm run gen:api` sau khi `effect.schema.json` thêm `perGoldHeld`; lane Backend giữ file này trong cửa sổ T1 ∥ T4), `docs/GDD.md`.
- **Hợp đồng đã chốt (bước architect):** DSL từng món ở GDD Phụ lục B; luật mọi biến thể ở GDD 6.3; trường schema mới duy nhất là `DAMAGE_BONUS.perGoldHeld`; `Loadout.goldHeld` theo GDD 1.3 (BOT `0`). `test_t1_self_actions_on_damage_items_use_on_cooldown_trigger_unless_danh_trung` phải nới theo Phụ lục B (chỉ cấm action lên bản thân dưới `ON_HIT`), vì `MAFIA_CAT` và `GIGACHAD_CAT` có `BATTLE_START`.
- **Commit:**
  1. `feat(engine): implement the full effect DSL and drop the MVP guard`
  2. `feat(catalog): load the remaining base items and 2 bags`

Tiêu chí pass:
- [x] `grep -rn outsideMvp backend/` ra `0` dòng.
- [x] `items.json` có `52` món (46 gốc + 6 ghép), `bags.json` có `9` Túi; `validate_catalog.py` và pytest xanh; mọi mã có sprite đúng kích thước shape.
- [x] `ItemBehaviourTest` có ít nhất 1 ca cho mỗi `ItemCode` trong catalog; 1 test đỏ khi catalog có mã chưa có ca (thử bằng cách bỏ 1 ca rồi trả lại).
- [x] `BalanceKpiTest` xanh với `bots.json` mới; 4 golden replay giống từng byte (`git diff --stat` thư mục `golden/` rỗng).
- [x] Shop Round 5–7 rút được món `LEGENDARY` (bucket không còn rỗng); test chia lại trọng số GDD 2.5 cập nhật.
- [x] Vitest `app/catalog`: chữ hiệu ứng của mọi món catalog không rỗng và không rơi vào nhánh dự phòng.
- [x] Điểm đồng bộ: `./scripts/verify.sh < /dev/null` exit 0; Playwright F-02, F-04, F-08 xanh; Tooltip của `NYAN_CAT`, `KEYBOARD_CAT`, `HOLY_CONICAL_HAT` hiện đủ dòng hiệu ứng.

## [x] T2: 26 công thức + 12 Subclass Relic (nội dung và cơ chế)
- **Subagent:** `architect` (GDD 3.1–3.4, 5.6, 6.1 Bước 4–5 bỏ ca đặc biệt *Abyssal Cry* / *Fatigue Monarch* để chuyển thành data; `catalog/schema/{effect,subclass}.schema.json` gồm sửa `description` "Round 8 picks"; `catalog/subclasses.json`), rồi `engine-dev`
- **Bị chặn bởi:** T1
- **Song song:** T4, T4b hoặc T5 (lane Backend)
- **Làm gì:**
  - `architect`: thiết kế phần DSL mà Relic và món ghép cần, ví dụ trigger khi Crit (*Pyro Cat*), bộ đếm "mỗi lần bất kỳ món nào kích hoạt" (*Overclocker*), bonus theo số stack status (*Pyro Cat*, *Night Owl*), ngưỡng Block nhận được (*Godfather*), giảm tiêu hao Stamina (*Nitro Chaos*), chu kỳ `POISON` (*Abyssal Cry*), giảm sát thương Fatigue (*Fatigue Monarch*), cướp `%` Block (*Gem Mogul*), Block theo vàng đang giữ (*Shark Tycoon*), bonus cho món ghép (*Mecha Forger*; "món ghép" suy ra từ món đích của `recipes.json`, không thêm cờ), nổ sau `12s` (`Maxwell Nổ Vũ Trụ`). 6 công thức hiện có giữ đầu mảng `recipes.json` theo đúng thứ tự cũ; 20 công thức mới nối sau theo thứ tự GDD 5.6, nên kết quả D2 của các ca cũ không đổi. Relic giờ vào từ Round 5 (Q1), nên KPI Relic đo ở Round 5 và Round 10.
  - `engine-dev`: cài DSL mới; nạp 20 món ghép, 12 món Relic (`1×1`, `UNIQUE`, `0g`, `shopEligible: false`) và `catalog/subclasses.json` (3 Subclass mỗi Class). Mỗi Relic và mỗi món ghép có ca trong `ItemBehaviourTest`. Thêm 2 golden replay cuối game (hồi sinh, Divine Shield, đóng băng món, Laser năng lượng). `bots.json` bậc `MID` mang Relic, bậc `LATE` mang món ghép và Relic; `BalanceKpiTest` thêm Round 5 và 10 có Relic, và Round 15. Sửa `app/catalog/*` cho biến thể DSL mới.
- **File dự kiến:** `catalog/{items,recipes,subclasses,bots}.json`, `catalog/schema/{effect,subclass,recipes}.schema.json`, `engine/catalog/*`, `engine/battle/*`, `engine/craft/RecipeCrafter.java`, `engine-test/**` (gồm 2 file golden mới), `tools/tests/{test_catalog_roster,test_validate_catalog}.py`, `tools/validate_catalog.py`, `app/catalog/{effect-parser,effect-text}.ts`, `docs/GDD.md`, `docs/STATECHART.md` (mục 3, nếu Bước 4–5 đổi chữ).
- **Commit:**
  1. `feat(engine): support subclass relic and late recipe mechanics in the effect DSL`
  2. `feat(catalog): add 20 recipes, 20 crafted items and 12 subclass relics`

Tiêu chí pass:
- [x] `items.json` `84` mục (46 gốc + 26 ghép + 12 Relic), `recipes.json` `26`, `subclasses.json` `12` (đúng 3 mỗi Class); validator và pytest xanh.
- [x] Test "ghép được": mỗi công thức có ít nhất 1 Class mua được cả 2 nguyên liệu (`shopEligible` và `classPool` ∈ {`ALL`, Class đó}). Test này đỏ trên data trước Q4.
- [x] 6 công thức cũ giữ index `0–5`; test D2 hiện có không đổi; ca greedy mới với `Dép Tổ Ong` kề cả `Đá Topaz` và `Đá Ruby` cho đúng 1 lần dung hợp theo thứ tự D2.
- [x] Grep `Abyssal Cry` / `ABYSSAL_CRY` / `FATIGUE_MONARCH` trong `engine/` ra `0` dòng (hành vi đến từ data).
- [x] `BalanceKpiTest` xanh (`docs/BALANCE_NOTES.md` mục 3): Round 1, 5, 10 giữ KPI thời lượng, `DRAW` và oẳn tù tì của T0a; KPI Subclass ở Round 5 và Round 10: mỗi Subclass thắng nhiều nhất 2 trong 3 Class kia, và 3 Subclass cùng Class có tỉ lệ thắng gộp chênh nhau không quá 15 điểm; Round 15 chỉ assert `DRAW < 5%` và mọi trận kết thúc trong `600` tick, ma trận Round 15 chỉ ghi vào `kpi.md` (mất cân bằng đã biết, BALANCE_NOTES mục 3 và 5.3).
- [x] 6 property `jqwik` xanh trên toàn catalog; 4 golden cũ giống từng byte; 2 golden mới đã commit.
- [x] Điểm đồng bộ: `./scripts/verify.sh < /dev/null` exit 0; Playwright F-04 (tia nối với công thức mới), F-07, F-08 xanh.

## [x] T3: Luồng Run Phase 5: chọn Subclass, Victory choice, Survival, Share Replay Link
- **Subagent:** `architect` (STATECHART 1 và 5 bỏ nhánh "before Phase 5"; API contract: `subclassOffer`, `summary` của `POST /subclass` sang Round 5, reply replay công khai không có `runId`, fixture profile `e2e`; `rules.json` `subclassPickRound: 5`; FEATURE_MAP F-09, F-10, thêm F-11 "Mở link replay"; GDD 1.1, 1.2, 7.1), rồi `engine-dev` (game-server), rồi `ui-dev`
- **Bị chặn bởi:** T2, T5
- **Song song:** không
- **Làm gì:**
  - `engine-dev`: `RoundProgression` vào `SUBCLASS_SELECT` đúng 1 lần ở Round `subclassPickRound` (`5`) khi Run chưa có Subclass, với `subclassOffer` = 3 Subclass của Class; vào `VICTORY_CHOICE` khi đạt 10 Cúp lúc `IN_PROGRESS`; Survival chạy Round kế tới 18, kết thúc ở Round 18 hoặc khi hết Tim, luôn ra `VICTORY` (N2). Bỏ `UnsupportedOperationException` của `SURVIVAL`. `POST /subclass` và `POST /victory-choice` có Redisson lock + Idempotency như mutation khác. Relic đặt theo luật xếp đồ GDD 2.1 (architect chốt chỗ khi đầy). Migration `V6` (`V5` thuộc T1). `GET /api/battles/{battleId}/replay` trả schema công khai không `runId`. Fixture `POST /api/test-fixtures/runs` chỉ đăng ký bean khi bật profile `e2e` (Q8).
  - `ui-dev`: modal chọn 1/3 Subclass (thẻ Relic + Tooltip đầy đủ), badge Subclass và bộ đếm `Survival 11–18` trên HUD, Victory modal có "Dừng ăn mừng" / "Survival" khi `VICTORY_CHOICE`, nhánh `RunCheck` mới; nút "Chia sẻ" (`data-testid="share-replay"`, `ui/icon-share.png`) ở Combat Log chép `<origin>/replays/<battleId>`; route `replays/:battleId` phát replay chỉ đọc (không đọc Run, không Combat Log → Shop), id lạ hiện thông báo thay vì halt. `npm run e2e` dùng fixture để vào thẳng Round 4 và Round 10 với 9 Cúp. `engine-dev` vẽ `icon-share`.
- **File dự kiến:** `docs/{STATECHART,FEATURE_MAP,GDD,API_CONTRACT}.*`, `catalog/rules.json`, `catalog/schema/rules.schema.json`, `server/run/*`, `server/battle/{BattleController,BattleService,ReplayRepository}.java`, `server/api/*`, `server/web/ErrorCode.java`, `server/fixture/*` (mới), `backend/game-server/src/main/resources/application-e2e.*`, `db/migration/V6__subclass_and_survival.sql`, `server-test/**`, `app/api/**`, `app/app.routes.ts`, `app/subclass-select/*` (mới), `app/run-end/**`, `app/shop/hud/*`, `app/arena/arena-screen/*`, `app/arena/combat-log/*`, `app/arena/shared-replay/*` (mới), `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `ui/icon-share.png`, `ui/LICENSES.md`, `frontend/e2e/*.spec.ts`, `frontend/playwright.config.ts`.
- **Commit:**
  1. `feat(game-server): add subclass pick, victory choice, survival rounds and public replays`
  2. `feat(frontend): add subclass and victory modals, survival HUD and share replay link`

Tiêu chí pass:
- [x] Testcontainers: `SUBCLASS_SELECT` đúng 1 lần ở Round 5; offer = 3 Subclass của Class; mã ngoài offer → `422 SUBCLASS_NOT_OFFERED`, state giữ nguyên; mutation Shop / Grid trong pha này bị từ chối theo mã của hợp đồng; gửi lại cùng `Idempotency-Key` trả cùng reply.
- [x] Relic nằm ở anchor theo luật GDD 2.1 (ca Túi Class trống, ca chỉ còn chỗ ở `STARTER_BACKPACK`, ca vào Storage Box, ca hết chỗ theo chữ architect).
- [x] Property test trên chuỗi kết quả ngẫu nhiên: khi Run đã qua `VICTORY_CHOICE` và chọn Survival thì trạng thái cuối luôn là `VICTORY`, không bao giờ `GAME_OVER`; dừng đúng ở Round 18 hoặc khi hết Tim.
- [x] Body `GET /api/battles/{battleId}/replay` không có `runId` (test hợp đồng); id không tồn tại → `404` problem.
- [x] Ở profile mặc định, `POST /api/test-fixtures/runs` trả `404` và context không có bean fixture (test).
- [x] Grep `UnsupportedOperationException` trong `server/run/` ra `0` dòng.
- [x] `./scripts/verify.sh < /dev/null` exit 0.
- [x] Playwright F-01 → F-11 xanh, `0` console/page error; mở link replay trong context trình duyệt mới phát đủ tới `BattleEnded`.

## [ ] T4: Sạp Chợ Cóc: chiếu, lồng, dây giật bạt Roll, lon tiền, bảng phấn Thu mua
- **Subagent:** `architect` (GDD 7.1 "Shop Dock" → "Sạp Chợ Cóc", 7.1.1 UI kit và Game Feel Shop (Roll bằng dây, đích xu bay là lon tiền), 7.2; FEATURE_MAP F-02, F-05 đổi chữ "ô Bán" thành "thúng Thu mua", "nút Roll" thành "dây giật bạt"), rồi `engine-dev` (`tools/`), rồi `ui-dev`
- **Bị chặn bởi:** T0b; user có mặt để đăng nhập Gemini và duyệt 2 ảnh nền (Asset Manifest A)
- **Song song:** T1 hoặc T2 (lane Frontend)
- **Làm gì** (mục 1–6 của "Thiết kế sạp Chợ Cóc"; vị trí Dì Tư để trống tới T4b):
  - `engine-dev`: thêm chế độ ảnh UI cho `tools/pixelize.py` (khung `W×H` tùy ý, phủ kín hoặc vừa khung, canh đáy theo `--baseline`, đục / trong suốt, viền `1px` bật / tắt) + `tools/tests/test_pixelize.py`. Chế độ sprite món hiện có không đổi đầu ra.
  - Chạy quy trình Asset Manifest A cho `market-bg-far` và `market-bg-mid` (user đăng nhập Gemini, chọn và duyệt). Chưa có 2 file đã duyệt thì dừng ở đây.
  - `engine-dev`: vẽ 28 file T4 ở Asset Manifest B; thêm dòng manifest vào `test_ui_kit.py`. `ui-dev` nối CSS sau khi test xanh.
  - Hàm thuần `marketLayout(offers, round)` (`app/shop/market/market-layout.ts`): offer có tag `CAT` vào lồng, còn lại lên chiếu, mỗi vùng giữ thứ tự `slotIndex` từ trái sang phải; ô `128×128` hiển thị bằng `thumbnailCellPx` hiện có (`1×1`, `1×2`, `2×1`, `2×2` ở `1:1`; `1×3` ở `1:2`); lệch bày tay `±4px` theo `hash(round, slotIndex)`; bề rộng lồng co theo số mèo, lồng trống vẫn hiện 1 ô. Dưới mỗi món: khăn lót Rarity, thẻ giá carton, bảng `-50%`, nơ "Giữ hàng", bìa "ĐÃ BÁN" ở ô đã mua. Song lồng phía trước mèo `pointer-events: none`; hitbox món nằm trên mặt phẳng thao tác.
  - Dây giật bạt: hàm thuần `ropePull(dyPx)` trả `{ stretchPx, fires }` (kẹp `0–32`, ngưỡng `24`, click không kéo thì `fires`); component `roll-rope` giữ `data-testid="roll-button"` và luồng Roll hiện có; tấm bạt quét là lớp trang trí. Mở sạp đầu Round dùng cùng tấm bạt và bật `string-lights-on`.
  - Lon tiền làm đích / nguồn của xu bay; bảng phấn hiện số hoàn khi món cầm đè thúng Thu mua.
  - Giữ mọi `data-testid` hiện có (`shop-dock`, `shop-slot-*`, `slot-sale`, `sell-zone`, `roll-button`, Reserve, FIGHT) để F-02 → F-08 và `npm run e2e` không phải viết lại; thêm `market-mat`, `market-cage`, `money-tin`, `sell-chalkboard`, `roll-tarp`.
  - Helper Playwright `assertFlatAncestors(locator)` trong `frontend/e2e/support/` kiểm R1 cho lưới, Storage Box, thúng Thu mua, dây giật bạt, từng hitbox món và lớp món đang kéo.
  - Xóa `ui/badge-sale.png`, `ui/sell-zone*.png` (và `ui/card-<rarity>.png` nếu Tooltip không dùng) cùng dòng `LICENSES.md`.
- **File dự kiến:** `ui/market/*`, `ui/LICENSES.md`, `tools/pixelize.py`, `tools/tests/test_pixelize.py`, `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `docs/GDD.md` (7.2 thêm chế độ ảnh UI), `app/shop/market/{market-layout,rope-pull}.ts` + component `market-floor`, `market-cage`, `roll-rope`, `roll-tarp`, `money-tin`, `app/shop/shop-dock/*` (thay bằng `market-floor` hoặc xóa), `app/shop/sell-zone/*`, `app/shop/shop-screen/*`, `app/shop/storage-box/*`, `app/shop/fx/{coin-flight,roll-stagger}/*`, `app/shop/atmosphere/*`, `frontend/src/styles.css`, `frontend/e2e/support/flat-plane.ts`, `frontend/e2e/market.spec.ts` (mới), `docs/{GDD,FEATURE_MAP}.md`.
- **Commit:**
  1. `feat(tools): add a UI art mode to pixelize and draw the Cho Coc market kit` (gồm 2 ảnh nền đã duyệt)
  2. `feat(frontend): rebuild the shop as the Cho Coc market stall with a rope-pull roll`

Tiêu chí pass:
- [x] `pytest tools/tests/test_pixelize.py` xanh: chế độ ảnh UI ra đúng khung, chỉ Endesga 32, alpha `0`/`255`, cùng input ra cùng byte; các test chế độ sprite món hiện có giữ nguyên và vẫn xanh.
- [x] User đã duyệt `market-bg-far` và `market-bg-mid`; 2 file đúng `1312×736`, `test_ui_kit.py` có dòng manifest cho chúng; lệnh `pixelize.py` đã dùng có trong báo cáo.
- [x] `pytest tools/tests/test_ui_kit.py` xanh: 28 file T4 đúng kích thước, chỉ Endesga 32, alpha `0`/`255`, cắt lát đúng manifest, dựng lại giống từng byte, mỗi file có 1 dòng `LICENSES.md`.
- [x] Vitest `marketLayout`: duyệt mọi tổ hợp 5 offer với footprint {`1×1`, `1×2`, `2×1`, `2×2`, `1×3`} × {CAT, không CAT}: offer `CAT` luôn trong lồng, thứ tự theo `slotIndex`, không ô nào chồng nhau kể cả sau lệch `±4px`, mọi ô nằm trong dải `y 512–712` và `x 0–1280`; cùng `round` → cùng lệch.
- [x] Vitest `ropePull`: `dy = 0` (click) → `fires`; `dy = 23` → không; `dy = 24` → `fires`; `dy = 80` → `stretchPx = 32`. **Thay bởi V4 (QV9):** click không còn Roll, ngưỡng `40`, giãn tối đa `48` (GDD 7.1 "Dây giật bạt").
- [x] Playwright ở `1280×720` và `1440×900`: mọi phần tử sạp nằm trong viewport, `scrollWidth <= clientWidth`; slot có offer tag `CAT` nằm trong `market-cage`.
- [x] Playwright Roll (**phần "click dây là Roll" và "kéo `30px` cũng Roll" thay bởi V4, QV9**): click dây trừ `2g` và đổi 5 offer (trừ ô Reserve) giống nút cũ; kéo dây `30px` rồi thả cũng Roll; kéo `10px` rồi thả không gửi request; khi vàng `< 2` và không có Roll miễn phí, giật dây không gửi request; món Reserve vẫn hiện trong lúc bạt quét.
- [x] Playwright: món cầm đè thúng Thu mua thì `sell-chalkboard` hiện đúng số hoàn của F-05; mua 1 món thì xu bay tới `money-tin`.
- [x] `assertFlatAncestors` xanh trên cả 6 nhóm mục tiêu; kéo 1 món từ chiếu và 1 con mèo từ lồng thả vào 4 ô góc của `STARTER_BACKPACK`: server đặt đúng ô đã nhắm (4/4 mỗi nguồn).
- [x] `prefers-reduced-motion: reduce`: không bạt quét, dây không giãn; sau `1s` không thao tác `document.getAnimations().length === 0`.
- [x] Playwright F-01 → F-08 xanh, `0` console/page error (không có `404` ảnh); `npm run e2e` xanh.
- [ ] Ảnh chụp Shop ở `1280×720` và `1440×900` (lồng đầy, lồng trống, giữa lúc bạt quét) gửi user duyệt.
- [x] Điểm đồng bộ: `./scripts/verify.sh < /dev/null` exit 0.

## [ ] T4b: Dì Tư Mèo sống động & lồng mèo có hồn
- **Subagent:** `architect` (GDD 7.1.1: Dì Tư, bảng mood, lồng mèo; FEATURE_MAP thêm bước kiểm mood vào F-02, F-05), rồi `engine-dev` (`tools/`), rồi `ui-dev`
- **Bị chặn bởi:** T4; user có mặt để duyệt 9 ảnh `shopkeeper-*` (Asset Manifest A)
- **Song song:** T1 hoặc T2 (lane Frontend)
- **Làm gì** (mục 7–9 của "Thiết kế sạp Chợ Cóc"):
  - Chạy quy trình Asset Manifest A cho 9 file `shopkeeper-*`: `shopkeeper-idle` trước, user duyệt, rồi 8 mood từ ảnh idle. Chưa đủ 9 file đã duyệt thì dừng ở đây.
  - `engine-dev`: vẽ `cage-door`, `fish-bowl` (Asset Manifest B) + dòng manifest.
  - Hàm thuần `shopkeeperReaction(event, context)` (`app/shop/market/shopkeeper.ts`) trả `{ mood, lineKey }` cho `SHOP_OPEN`, `BUY`, `BUY_RARE` (`EPIC+`), `ROLL`, `ROLL_FREE`, `ROLL_REFUSED`, `SELL`, `SELL_CHEAP` (`≤ 2g`), `RESERVE`, `NOT_ENOUGH_GOLD` (Snap-back vì `gold < price`), `BROKE` (vàng không đủ Roll và không đủ món rẻ nhất), `STREAK_WIN`, `STREAK_LOSS`, `INTEREST` (đọc `economy` của T0b), `RECIPE_HINT`, `IDLE` (`20s` không thao tác; timer ngoài `app/arena/` được phép). Event ưu tiên cao thay event thấp đang hiện.
  - Câu thoại tiếng Việt trong `shopkeeper-lines.ts`, mỗi `lineKey` vài câu, chọn tất định theo `(hash(runId), round, số thao tác) mod n`. Bong bóng thoại `aria-live="polite"`, tự ẩn sau khoảng `2.4s` bằng CSS animation. Dì Tư thở idle `steps()` như nhân vật Class.
  - Mách nước: hàm thuần `recipeHint(offerCode, ownedCodes, recipes)` trả nguyên liệu đang có ghép được với món trên sạp (theo thứ tự `recipes.json`), hoặc không có gì.
  - Lồng mèo: mèo nhún lệch pha theo `slotIndex`, hover nhích `2px` + bong bóng "meo?", kéo mèo ra thì cửa lồng bật mở, ngăn vừa bán hiện "Đã có chủ", lồng trống có bát cá khô và "Mèo đi vắng".
  - Thêm `data-testid` `shopkeeper` (`data-mood`), `shopkeeper-bubble`, `cage-empty`.
- **File dự kiến:** `ui/market/{cage-door,fish-bowl}.png`, `ui/market/shopkeeper-*.png` (Gemini, user duyệt), `ui/LICENSES.md`, `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `app/shop/market/{shopkeeper,shopkeeper-lines,recipe-hint}.ts` + component `shopkeeper`, `market-cage`, `app/shop/shop-screen/*`, `app/shop/interaction/drop-feedback.ts`, `frontend/src/styles.css`, `frontend/e2e/market.spec.ts`, `docs/{GDD,FEATURE_MAP}.md`.
- **Commit:**
  1. `feat(frontend): add Di Tu the reactive shopkeeper with recipe hints` (gồm 9 ảnh đã duyệt)
  2. `feat(frontend): bring the meme-cat cage to life`

Tiêu chí pass:
- [x] User đã duyệt đủ 9 file `shopkeeper-*`, mỗi file `192×192`; `test_ui_kit.py` xanh cho 9 file này và 2 file T4b vẽ bằng code, gồm kiểm chân ghế ở `y = 188` và tâm ghế lệch `≤ 2px` so với ảnh idle.
- [x] Vitest `shopkeeperReaction`: bảng 1 dòng mỗi event ra đúng `mood`; event ưu tiên cao thay event thấp; cùng input → cùng câu.
- [x] Vitest `recipeHint`: có `POP_CAT` trong Balo, offer `BIRD_EYE_CHILI` → gợi ý `POP_CAT`; món trong Storage Box cũng tính; offer không thuộc công thức nào → không gợi ý.
- [x] Playwright: mua → `data-mood="happy"` (`wow` nếu `EPIC+`), Roll → `sweep`, bán → `happy` (`shrug` nếu hoàn `≤ 2g`), kéo món khi thiếu vàng → `angry`, vàng không đủ Roll lẫn món rẻ nhất → `sad` kèm câu "hết tiền"; hover `BIRD_EYE_CHILI` trong Run `CHAOS` → `whisper` và bong bóng nhắc `Pop Cat`.
- [x] Playwright: bong bóng có `aria-live="polite"` và không chặn click (`elementFromPoint` ở tâm bong bóng trả phần tử bên dưới).
- [x] `prefers-reduced-motion: reduce`: Dì Tư và mèo không chuyển động, mood vẫn đổi; sau `1s` không thao tác `document.getAnimations().length === 0`.
- [x] `assertFlatAncestors` vẫn xanh; Playwright F-01 → F-08 xanh, `0` console/page error; `npm run e2e` xanh.
- [ ] Ảnh chụp 9 mood và lồng (đầy, trống) gửi user duyệt.
- [x] Điểm đồng bộ: `./scripts/verify.sh < /dev/null` exit 0.

## [ ] T5: Lớp 2.5D & Tactile UI, Tiến hóa Auto-Craft, Sổ Công Thức `???`
- **Subagent:** `architect` (GDD 7.1 Battle "Game Feel", 7.1.1 Game Feel: luật R1–R6, nhịp Auto-Craft mới, Sổ Công Thức `???`), rồi `engine-dev` (`tools/`), rồi `ui-dev`
- **Bị chặn bởi:** T4b
- **Song song:** T1 hoặc T2 (lane Frontend)
- **Làm gì:**
  - **Parallax Shop** (**xóa ở V4, QV10**; GDD 7.1.1 "Nền Shop đứng yên"): listener `pointermove` (passive) trên màn Shop ghi 2 CSS custom property cho lớp `market-bg-far` / `market-bg-mid`. Offset = `round(hệ số × vị trí con trỏ chuẩn hóa × biên)`, biên `±16px` ngang / `±8px` dọc, hệ số `0.5` / `1.0`, nhảy theo pixel nguyên. Chỉ 2 lớp nền dịch; mặt phẳng thao tác đứng yên (R1).
  - **Thùng hàng hiếm:** offer `EPIC` / `LEGENDARY` / `GODLY` xuất hiện dưới nắp thùng (`ui/market/crate-lid-<rarity>.png`) khi mở sạp hoặc sau khi bạt quét xong. Nắp mở bằng `rotateX` quanh bản lề trên, `perspective` khoảng `400px`, khoảng `320ms` `steps(8)`, kèm vệt lóe Rarity bằng gradient bậc màu Endesga, rồi rời DOM; Dì Tư chuyển `wow`. `pointerdown` vào ô lúc nắp đang mở thì bỏ nắp và nhấc món ngay (R2).
  - **Nghiêng 3D:** hover món hiếm thì `.skin` nghiêng `rotateX/rotateY` trong `±6°` theo con trỏ, `perspective` khoảng `600px`; rời chuột hoặc bắt đầu kéo thì về `transform: none` trong cùng frame.
  - **Nút xúc giác:** utility `tactile` cho `btn-pixel` và dây giật bạt: trạng thái nhấn bắt đầu từ `pointerdown` (không đợi `click`), đổi sang sprite `*-pressed` và hạ nhãn `2px`, nảy lại khi `pointerup` / `pointercancel`; `Enter` / `Space` cho cùng phản hồi; `navigator.vibrate(8)` khi trình duyệt hỗ trợ; nút disabled không nhấn.
  - **Tiến hóa Auto-Craft** (thay `craft-burst`): bóng đen 2 nguyên liệu (`filter: brightness(0)`) trượt về anchor, chớp trắng `2 × 60ms`, bóng món kết quả xoay `rotateY 0 → 360°` và phóng `0 → 1.15 → 1` theo `steps(12)`, rồi hiện màu. Công thức lần đầu ghép thêm băng "Công thức mới!" và mở dòng Sổ Công Thức. Tổng `≤ 1200ms` khi lần đầu, `≤ 800ms` khi đã biết; click bất kỳ đâu thì bỏ qua. Lưới hiện state server từ frame đầu (luật cũ).
  - **Sổ Công Thức `???`:** công thức chưa khám phá hiện nguyên liệu, còn món đích là bóng đen + `???`. Lưu trong `localStorage` `meowmeta.discoveredRecipes.v1` (Q6), parse ở biên: mã không có trong catalog bị bỏ, JSON hỏng thì coi là tập rỗng và ghi đè. Dì Tư mách nước nói tên món đích khi công thức đã khám phá.
  - **Rung theo chiều sâu ở Battle:** `arena-bg` rung `×0.5`, Balo và Hero panel `×1.0`, nhân vật Class `×1.25` của độ lệch shake hiện có, làm tròn pixel nguyên; tất cả là `computed()` từ frame scheduler (R4).
  - `engine-dev`: vẽ 3 file `crate-lid-*` (Asset Manifest B) + dòng manifest.
- **File dự kiến:** `app/shop/market/*`, `app/shop/fx/{craft-burst → craft-evolution,roll-stagger}/*`, `app/shop/recipe-book/*`, `app/shop/discovered-recipes.ts` (mới), `app/motion/{parallax,tactile}.ts` (mới), `app/shop/shop-screen/*`, `app/arena/arena-screen/*`, `app/arena/fx/battle-fx.ts`, `app/arena/replay/fx-curves.ts`, `frontend/src/styles.css`, `ui/market/crate-lid-*.png`, `ui/LICENSES.md`, `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `frontend/e2e/depth.spec.ts` (mới), `docs/GDD.md`.
- **Commit:**
  1. `feat(frontend): add parallax depth, rare crate reveal, 3D tilt and tactile buttons`
  2. `feat(frontend): add the auto-craft evolution and hide undiscovered recipes in the recipe book`

Tiêu chí pass:
- [x] `test_ui_kit.py` xanh cho 3 file `crate-lid-*`.
- [x] Vitest: offset parallax luôn là số nguyên trong `±16` / `±8` (**thay bởi V4, QV10:** parallax bị xóa, nền đứng yên ở `(−16, −8)`); timeline Tiến hóa `≤ 1200ms` / `≤ 800ms`; parse `discoveredRecipes` (JSON hỏng → rỗng, mã lạ bị bỏ); hệ số rung `0.5 / 1.0 / 1.25` cho pixel nguyên.
- [x] Playwright: đưa con trỏ tới 4 góc màn Shop thì transform của `market-bg-far` đổi, còn `getBoundingClientRect` của lưới trùng mốc ban đầu (lệch `0px`) ở cả 4 góc; `assertFlatAncestors` xanh. **Thay bởi V4 (QV10):** transform của 2 lớp nền không đổi ở 4 góc.
- [x] Quét thả (**phần "parallax lệch tối đa" thay bởi V4, QV10**; quét thả 12 ô vẫn giữ): khi parallax đang lệch tối đa, mua 1 món `1×1` thả lần lượt vào 12 ô của `STARTER_BACKPACK`: server đặt đúng 12/12.
- [x] Món hiếm: có nắp ngay sau Roll và nắp rời DOM trong `≤ 400ms`; `pointerdown` ở `50ms` sau Roll nhấc được món ngay (món cầm hiện trong frame kế).
- [x] Sổ Công Thức ở profile trình duyệt mới hiện `???` cho mọi món đích; sau F-07 dòng `Pop Cat Phun Lửa` hiện tên, và Dì Tư mách nước `BIRD_EYE_CHILI` nói tên "Pop Cat Phun Lửa".
- [x] `prefers-reduced-motion: reduce`: không nắp, không nghiêng, parallax `0` (parallax xóa ở V4); sau `1s` không thao tác `document.getAnimations().length === 0`; state và kết quả F-07 giống chế độ thường.
- [x] Battle: trong lúc rung Crit, offset `arena-bg` = `round(0.5 × offset Balo)` (đọc computed style ở 3 frame).
- [x] ESLint `meow/*` xanh (không timer, `effect()` hay Web Animations API trong `app/arena/`).
- [ ] Playwright F-01 → F-08 xanh, `0` console/page error; `npm run e2e` xanh 3 lần liên tiếp; ảnh chụp hoặc đoạn quay ngắn của nắp thùng, nghiêng, Tiến hóa gửi user duyệt.
- [x] Điểm đồng bộ: `./scripts/verify.sh < /dev/null` exit 0.

## Lô U: sửa UI/UX (U0–U5), rồi T6, T6b, U6
### Câu hỏi mở cho user
Mỗi câu có mặc định đề xuất. Ticket nào cần câu nào thì chỉ bắt đầu khi câu đó đã được trả lời, hoặc user chấp nhận mặc định.
- [x] **QU1 — Màu ô Balo:** yêu cầu `#262b44`, GDD 7.1.1 ghi ô mở `#3A2A1E`. Mặc định: đổi sang `#262b44`, sửa GDD 7.1.1 trong diff U2. User chấp nhận mặc định.
- [x] **QU2 — Màn 1920×1080:** GDD 7.1 cố định khung `1280×720` hiển thị `1:1` canh giữa; phóng `1.5×` làm nhòe pixel art. Mặc định: phóng theo bội số nguyên (`1×` ở 1920×1080, phần dư là `page-bg-tile`); Playwright chỉ kiểm không tràn và không cuộn ở 1920×1080. User chấp nhận mặc định.
- [x] **QU3 — Nhãn "ĐÁNH!":** đổi chữ hiển thị, giữ `data-testid="fight-button"` nên F-01 → F-11 không phải viết lại. Mặc định: đồng ý. User chấp nhận mặc định.
- [x] **QU4 — Cỡ chữ tối thiểu 16px:** U0 đo cỡ chữ hiện có và kiểm xem font hiện tại (`--font-display` / `--font-body` trong `styles.css`) có đủ dấu tiếng Việt không. Mặc định: giữ font nếu đủ dấu, gom về 3 cỡ 16/20/28px. User chấp nhận mặc định, và chốt thêm: chỉ dùng 1 font cho toàn bộ UI. Nếu cả `--font-display` lẫn `--font-body` đủ dấu thì giữ font display (pixel); không font nào đủ thì dừng và hỏi user. U4 đo được cả hai đều đủ dấu, nên dùng `VT323`.
- [x] **QU5 — U2 đổi bố cục làm vỡ tiêu chí T4/T5 gắn tọa độ:** dải `marketLayout` `y 512–712`, biên parallax, `assertFlatAncestors`, test vừa khung sạp. Mặc định: U2 sửa các con số đó trong GDD và test cùng diff; luật R1 (mặt phẳng thao tác phẳng) giữ nguyên. User chấp nhận mặc định.
- [x] **QU6 — `fx` cho "84 món" hay "mọi món có kích hoạt":** món PASSIVE và Relic không có trigger thì không có đòn để vẽ. Mặc định: cả 84 món đều có `fx`; món không kích hoạt chỉ dùng `fx` khi được mua, đặt vào Balo và trên Tooltip. User chấp nhận mặc định.
- [x] **QU7 — Đường nối synergy (U3):** GDD đã có kề ★ và tia công thức (F-04). Mặc định: U3 chỉ làm rõ 2 loại tia đã có, không thêm luật mới. User chấp nhận mặc định.
- [x] **QU8 — B09 bảng xanh và lon:** GDD định nghĩa `sell-chalkboard` là bảng hiện số hoàn và `money-tin` là đích của xu bay, nên đây là thiết kế có chủ ý. Mặc định: giữ cả hai, thêm nhãn "Thu mua" / "Lon tiền" và Tooltip. User chấp nhận mặc định.
- [x] **QU9 — Xác nhận "Run mới":** flow nào trong FEATURE_MAP bấm thẳng "Run mới" phải thêm bước xác nhận. Mặc định: thêm hộp xác nhận ngay trong trang, sửa FEATURE_MAP trong diff U1. User chấp nhận mặc định.
- [x] **QU10 — Phạm vi ROADMAP:** lô U và U6 nằm trong "Game Feel" của Phase 5. Mặc định: đồng ý; U6 chỉ ra báo cáo. User chấp nhận mặc định.
### Quy trình lô U (tiết kiệm token, user chốt)
- **Gom phiên:**
  - Architect chạy **1 lần** cho cả lô: chốt QU1–QU10 rồi sửa GDD, FEATURE_MAP và schema cho U1–U5, T6, T6b.
  - Sau đó có 4 phiên dev nối tiếp:
    - **P1** = U1 + U2 (Shop)
    - **P2** = U3 + U4 (kéo thả, HUD, chuỗi tiếng Việt)
    - **P3** = U5 + T6 (Battle, VFX, SFX)
    - **P4** = T6b
  - Mỗi phiên làm từng ticket theo thứ tự, mỗi ticket 1 commit riêng.
  - U0 rút gọn: 1 script chụp ảnh "trước" cộng grep tìm nguyên nhân, ghi vào `bugs-phase-5.md`.
  - U6 làm sau cùng và chỉ ra báo cáo.
- **Test theo tầng:**
  - **Sau mỗi ticket:** `cd frontend && npx prettier --check src e2e && npx ng lint && npx ng test --watch=false && npx ng build`. Thêm `npm run test:lint-rules` nếu sửa `eslint-rules/`; thêm `(cd tools && .venv/bin/python -m pytest)` nếu sửa `tools/` hoặc `catalog/`. Sau đó chạy riêng các spec Playwright của màn vừa sửa, cộng `e2e/ui-scan.spec.ts`.
  - **Cuối mỗi phiên:** cả bộ e2e 1 lần, chạy với `--max-failures=1`.
  - **Cuối lô, trước khi merge:** `verify.sh --full`, rồi cả bộ e2e 3 lượt liên tiếp.
  - Ticket nào sửa `docs/API_CONTRACT.yaml` hoặc `catalog/**` thì chạy thêm `verify.sh` (không `--full`) ngay sau ticket đó.
- **Bài test quét chung `e2e/ui-scan.spec.ts`** (viết ở U1, các ticket sau giữ xanh):
  - Mở Shop, Shop đang kéo món, Battle giữa trận và màn kết thúc, mỗi màn ở `1280×720` và `1920×1080`.
  - Với mọi phần tử chữ hiển thị, kiểm:
    - không `scrollWidth > clientWidth`, không tràn khung cha;
    - tương phản `≥ 4.5:1` theo màu chữ và nền thực;
    - cỡ chữ `≥ 16px`, toàn trang tối đa 3 cỡ;
    - `fontFamily` là `VT323` (1 font, chốt ở U4).
  - Thêm `0` console/page error.
  - Spec phụ thuộc nội dung Shop dùng fixture trong `e2e/support/fixtures.ts`.
- **Giới hạn cứng** (bắt buộc, không ngoại lệ):
  - Spec lẻ: `perl -e 'alarm 180; exec @ARGV' npx playwright test <file> --timeout=20000 --max-failures=1 --reporter=line > /tmp/e2e/<tên>.log 2>&1`
  - Cả bộ: `alarm 600`
  - `verify.sh --full`: `alarm 1500`
  - Log luôn ghi ra file. Phiên chính chỉ đọc dòng tổng kết và tối đa 20 dòng lỗi đầu tiên.
- **Stack** do orchestrator chạy 1 lần cho cả lô. Subagent không bật, tắt hay khởi động lại server.
  - Postgres `15432`, Redis `16379`, backend `18181` với `--spring.profiles.active=e2e`, `ng serve` `4200` trỏ proxy `/tmp/play/proxy.json` (cổng `8080` và `5432` của máy đã bị chiếm).
  - Nhánh không có server chạy thì báo lại, không tự bật.
- **Giới hạn sửa:** mỗi lỗi tối đa 2 lượt sửa. Còn đỏ thì ghi vào `HANDOFF.md` rồi dừng phiên, không thử lần 3. Không viết script dò tham số tự động, không chạy tiến trình nền ngoài stack.
- **Subagent:**
  - Prompt chỉ gồm đường dẫn ticket, quyết định đã chốt và giới hạn ở trên, không dán lại yêu cầu.
  - Trả lời tối đa 5 dòng: commit, kết quả test, việc còn dở.
- **Ảnh duyệt:** chụp trước/sau bằng 1 script Playwright (viewport `1280×720`, `reducedMotion: 'no-preference'`), lưu ở `raw-assets/review/<ticket>/`. Chỉ T6 và T6b quay video (`recordVideo` của Playwright). Không merge, không dừng chờ duyệt giữa các phiên.
- **Điểm dừng hỏi user:** phải đổi luật gameplay, phải xóa asset, hoặc GDD mâu thuẫn với yêu cầu. Lỗi đọc từ ảnh tĩnh phải xác nhận nguyên nhân trong code trước; nếu là thiết kế có chủ ý thì ghi lý do vào `bugs-phase-5.md`.
- **Sau mỗi ticket** cập nhật `docs/tickets/HANDOFF.md`: đã xong gì, commit nào, còn gì, vấn đề mở.
- **Ràng buộc chung:**
  - art direction chợ Việt, mèo meme, pixel art, bảng Endesga 32; không glassmorphism, không gradient kiểu SaaS;
  - vai trò màu: chữ `#ead4aa` trên `#3e2731`, tiền `#feae34`, hợp lệ `#63c74d`, nguy hiểm và CTA `#e43b44`;
  - không `Math.random`; `requestAnimationFrame` chỉ ở `BattleReplayScheduler`; replay đúng khi Skip, tua và đổi tốc độ.
## [x] U0: Phân tích lỗi
- **Subagent:** `qa-slop-hunter` (chơi và đo), rồi `architect` (ghi sổ lỗi)
- **Bị chặn bởi:** T5
- **Làm gì:**
  - Chơi trọn 1 Run Shop → Battle → kết thúc ở `1280×720` và `1920×1080`. Thử kéo thả, bán, Reserve, Bày lại, đổi tốc độ, Skip, Run mới, F5 giữa chừng.
  - Chạy `verify.sh --full`, ghi lại console error, test fail và warning đáng chú ý (bundle budget `531 kB > 500 kB`).
  - Điền `docs/tickets/bugs-phase-5.md` cho mỗi lỗi B01–B16, lỗi user ghi thêm và lỗi tự tìm: cách tái hiện, nguyên nhân gốc kèm `file:dòng`, cách sửa, test chống tái phát, trạng thái. Lỗi mới nhận ID kế tiếp và được xếp vào ticket phù hợp; lỗi làm hỏng luồng chơi xếp vào U1.
  - Chụp ảnh "trước" vào `raw-assets/review/U0/`.
- **Commit:** `docs(phase-5): record the UI/UX bug register from a full playthrough`
Tiêu chí pass:
- [x] Mỗi lỗi B01–B16 có trạng thái "đã tái hiện" kèm `file:dòng`, hoặc "chưa tái hiện"; không lỗi nào ghi "đã sửa" ở bước này.
- [x] Có ảnh "trước" của Shop, kéo thả, Battle ở cả 2 độ phân giải.
- [x] Mọi câu QU1–QU10 mà U1–U5 cần đã có câu trả lời, hoặc user chấp nhận mặc định.
## [x] U1: Lỗi Critical (B01, B02, B03, B05, B13)
- **Subagent:** `architect` (GDD 7.1 HUD, nút; FEATURE_MAP thêm bước xác nhận "Run mới"), rồi `ui-dev`
- **Bị chặn bởi:** U0
- **Làm gì:**
  - HUD không rớt dòng, không tràn khung: "Tư Bản · RICH", "Round 6", khối DPS/Stamina, "18g", "2/10"; kiểm "Ông Trùm Bảo".
  - Chữ "Chưa mua thì không bán được" đặt trên bảng nền tối.
  - Bảng "Mèo đi vắng" nằm trên song lồng.
  - "FIGHT!" đỏ `#e43b44` viền vàng `#feae34`, nhìn rõ là nút chính.
  - "Run mới" làm chìm, có xác nhận ngay trong trang.
- **Commit:** `fix(frontend): fix HUD overflow, sell warning contrast, cage layering and primary button emphasis`
Tiêu chí pass:
- [x] Viết `e2e/ui-scan.spec.ts` theo "Quy trình lô U"; spec đỏ trên HEAD trước U1 (B01, B02, B13) và xanh sau U1.
- [x] Kiểm tương phản `≥ 4.5:1` bật theo danh sách selector theo ticket trong `e2e/ui-scan.spec.ts`, không dùng `test.skip` (user chọn A + B). U1 kiểm HUD, thúng Thu mua (B02), lồng trống, ĐÁNH!, Ván mới và mọi nút `btn-wood`. U2 thêm sạp (giá, `-50%`, THU MUA, ★), U3 thêm Tooltip và preview, U4 thêm toàn bộ chữ (B17), U5 thêm Hero panel và thanh Battle. B02 chỉ ghi "đã sửa" khi phần kiểm của U1 xanh.
- [x] `btn-wood` (idle/hover/pressed) và nền chip thu nhập, DPS, Stamina đạt `≥ 4.5:1` với chữ của chúng; `tools/tests/test_ui_kit.py` kiểm `btn-wood`.
- [x] `elementFromPoint` ở tâm bảng "Mèo đi vắng" trả đúng bảng đó.
- [x] "Run mới" không gửi `POST /api/runs` khi chưa xác nhận; Hủy giữ nguyên Run hiện tại.
- [x] Test theo tầng của ticket xanh (xem "Quy trình lô U"), `e2e/ui-scan.spec.ts` xanh.
## [x] U2: Bố cục màn Shop (B06, B07, B08, B09, B14 phần nút)
- **Subagent:** `architect` (GDD 7.1, 7.1.1 màu và bố cục, QU1/QU5/QU8), rồi `engine-dev` (`tools/` nếu phải vẽ lại UI kit), rồi `ui-dev`
- **Bị chặn bởi:** U1
- **Làm gì:**
  - Balo là tâm điểm, giữ ô `64px` và sprite `1:1` (user chọn (a), giữ R3 và QU2). Storage Box thu nhỏ, dùng chung ô `64px` với Balo. Thúng Thu mua nằm ngay dưới Storage Box.
  - Hàng sạp ở dưới; "Bày lại" và "ĐÁNH!" cạnh nhau bên phải, "Bày lại" nhìn ra là nút.
  - Chiếu phẳng và tối hơn. Phố chợ phủ tối, giảm bão hòa `30–40%`. Lồng trống thì giảm bão hòa.
  - Rarity có thêm ký hiệu, không chỉ màu. Món trên sạp cho thấy hình dạng ô chiếm.
  - Ô Balo đổi màu (QU1) để món tách khỏi nền.
  - Bảng phấn và lon tiền có nhãn và Tooltip (QU8).
  - "Bag Mode" đặt sát khung Balo, nhãn nói rõ trạng thái.
- **Commit:** `feat(frontend): make the backpack the focal point of the Cho Coc shop`
Tiêu chí pass:
- [x] Vùng Balo có diện tích lớn nhất trong các vùng thao tác của màn Shop, lớn hơn Storage Box, sạp và thúng Thu mua (đo bằng `getBoundingClientRect`); ô Storage Box cùng `64px` với ô Balo (user chọn (a)).
- [x] Mỗi Rarity có ký hiệu riêng; Vitest kiểm 6 ký hiệu khác nhau.
- [x] Viền món (user chọn (1)): `tools/tests/test_ui_kit.py` kiểm `#c0cbdc` tương phản `≥ 3:1` với `#262b44`; Playwright kiểm món trong Balo và Storage Box có computed `filter` đúng 4 `drop-shadow` độ nhòe `0` màu `#c0cbdc`, chỉ trên phần tử lá vẽ sprite; Playwright chụp ô chứa `COOL_SUNGLASSES` và thấy pixel `#c0cbdc` sát mép sprite.
- [x] Test T4/T5 gắn tọa độ được cập nhật theo GDD mới; `assertFlatAncestors` vẫn xanh.
- [x] Test theo tầng của ticket xanh, `e2e/ui-scan.spec.ts` xanh, kèm ảnh trước/sau ở `raw-assets/review/U2/`.
## [x] U3: Phản hồi kéo thả (B04, B14 phần buff)
- **Subagent:** `architect` (GDD 7.1.1 kéo thả, QU7), rồi `ui-dev`
- **Bị chặn bởi:** U2
- **Làm gì:**
  - Khung preview khớp đúng các ô đích ở cả Balo lẫn Storage Box; xanh `#63c74d` nếu đặt được, đỏ `#e43b44` nếu không.
  - Món đang nhấc có bóng đổ.
  - Kéo món đã mua đè thúng Thu mua thì hiện "Bán +Xg".
  - Làm rõ tia ★ và tia công thức đã có (QU7).
  - Tooltip cho món (tên, chỉ số, hiệu ứng) và cho mọi buff/debuff.
- **Commit:** `feat(frontend): snap the drag preview to target cells with valid and invalid states`
Tiêu chí pass:
- [x] Vitest + Playwright: bounding box của preview trùng đúng các ô đích (lệch `0px`) ở 3 ca hợp lệ, chồng món, ra ngoài lưới, cả Balo lẫn Storage Box; màu xanh/đỏ đúng từng ca.
- [x] "Bán +Xg" chỉ hiện với món đã mua, số khớp số hoàn của F-05.
- [x] Mỗi icon buff/debuff trên Hero panel có Tooltip.
- [x] Test theo tầng của ticket xanh (xem "Quy trình lô U"), `e2e/ui-scan.spec.ts` xanh.
## [x] U4: HUD gọn, tiếng Việt, 1 font, tối đa 3 cỡ chữ (B10, B11, B17)
- **Subagent:** `architect` (GDD 7.1 HUD, QU4), rồi `ui-dev`
- **Bị chặn bởi:** U3
- **Làm gì:**
  - HUD: Tim, Cúp, Round bên trái; vàng và thu nhập ở giữa; Công thức và menu bên phải.
  - DPS và Stamina chuyển xuống cạnh Balo, mỗi chỉ số một nhãn.
  - Mọi chữ UI sang tiếng Việt (Reserve, Storage Box, Bag Mode, Run mới, Open Log, Skip, Buffs, Debuffs, Stamina), gom về `app/i18n/strings.vi.ts`. Tên riêng và DPS giữ nguyên.
  - Sửa "Không có" bị rơi về font thường, màu nhạt, và tìm mọi chỗ tương tự.
- **Commit:** `feat(frontend): compact the HUD and move every UI string to one Vietnamese strings file`
Tiêu chí pass:
- [x] Lint hoặc test mới báo lỗi khi có chữ UI viết cứng trong template ngoài file chuỗi (có danh sách ngoại lệ cho tên riêng).
- [x] `e2e/ui-scan.spec.ts` bật kiểm font, cỡ `≥ 16px`, tối đa 3 cỡ (U1 viết sẵn nhưng để tắt tới U4).
- [x] Test theo tầng của ticket xanh (xem "Quy trình lô U"), `e2e/ui-scan.spec.ts` xanh.
## [x] U5: Bố cục màn Battle (B12)
- **Subagent:** `architect` (GDD 7.1 "Bố cục face-off", STATECHART 5 nếu đổi), rồi `ui-dev`
- **Bị chặn bởi:** U4
- **Làm gì:**
  - Thanh điều khiển (log, tốc độ, Skip) lên mép trên, không chiếm giữa sân.
  - 2 nhân vật Class đối mặt nhau ở giữa sân; 2 lưới Balo lớn hơn.
  - Vạch cooldown giữ nguyên, giảm độ tối phủ lên món.
  - Tọa độ chốt ở U5 được ghi vào GDD để T6 dùng.
- **Commit:** `feat(frontend): move battle controls to the top and face the class heroes off in the centre`
Tiêu chí pass:
- [x] Playwright: thanh điều khiển nằm hoàn toàn ở `y < 120`; tâm 2 nhân vật nằm trong dải giữa `x 400–880`; vùng Balo mỗi bên ở Battle là `448×448` (GDD 7.1 "Tọa độ face-off"), lớn hơn khung nửa sân `592×316` của U0 về diện tích và chiều cao; ô giữ `64px` / `32px` theo GDD, sprite `1:1` (áp lựa chọn (a) của U2: không phóng lẻ ô).
- [x] Test replay hiện có (Skip, `4x`, `longtask`) vẫn xanh.
- [x] Kiểm tương phản của `e2e/ui-scan.spec.ts` chạy trên toàn trang, không còn danh sách selector theo ticket.
- [x] Test theo tầng của ticket xanh, `e2e/ui-scan.spec.ts` xanh, kèm ảnh trước/sau.
## [ ] T6: Procedural Canvas VFX, Web Audio SFX nối chuỗi, đòn kết liễu slow-mo
- **Subagent:** `architect` (GDD 7.1 "Nhịp phát" + "Game Feel Battle", 7.1.1 "Lớp FX" cho phép Canvas đúng 1 chỗ; STATECHART 5 thêm trạng thái `Finisher`; `effect.schema.json`: `DamageAction.visual` tùy chọn `LASER` / `LIGHTNING`, engine đọc rồi bỏ qua), rồi `engine-dev` (schema, data món công nghệ, parser engine, icon SFX), rồi `ui-dev`
- **Bị chặn bởi:** T3, U5. U5 dời Balo, Hero panel và nhân vật Class trên màn Battle; Canvas `1280×720` đọc các tọa độ này để đặt hạt và tia, nên làm T6 trước U5 thì phải đo lại mọi điểm neo. Gate của T6 trong lô U theo "Quy trình lô U" (thêm ảnh / clip vào `raw-assets/review/T6/` và cập nhật `docs/tickets/HANDOFF.md`).
- **Song song:** không
- **Làm gì:**
  - **Hook scheduler:** `BattleReplayScheduler` nhận `registerPainter(fn)`, gọi mọi painter đồng bộ sau khi cập nhật đồng hồ trong callback `requestAnimationFrame` duy nhất của nó, truyền `{ tick, msIntoTick, speed, skippedTo? }`. Không file nào khác gọi `requestAnimationFrame` (N3).
  - **Canvas VFX** (`app/arena/vfx/`): 1 `<canvas>` `1280×720`, `pointer-events: none`, `imageSmoothingEnabled = false`. `particlesAt(events, tick, ms)` là hàm thuần: mỗi event sinh hạt có vị trí giải tích `p0 + v·t + g·t²/2`, seed = SplitMix của `(seed trận, chỉ số event)` (không `Math.random`), nên Skip, đổi tốc độ và tua đều đúng mà không giữ state hạt. Bảng hệ:

    | Hệ / event | Hình | Màu Endesga 32 |
    |:--|:--|:--|
    | `BURN` (`StatusChanged` / `StatusTicked`) | Than hồng bay lên, lắc ngang | cam, đỏ, vàng |
    | `POISON` | Bong bóng sủi + giọt rơi | xanh lá đậm, xanh lá nhạt |
    | `HEAL` / `REGEN` (`HeroHealed`, `StatusTicked`) | Dấu `+` bay lên | xanh lá, trắng |
    | `VAMPIRISM` (`vampirismHealed > 0`) | Giọt máu bay vòng cung từ bên bị đánh về bên tấn công | đỏ đậm, đỏ |
    | `BLOCK` tăng / `THORNS` phản | Mảnh lục giác ghép vào panel / gai bắn ra | xanh dương / xám, trắng |
    | `COLD` / `ItemFrozen` / `StaminaFrozen` | Tinh thể băng + lớp sương phủ món bị đóng băng tới `untilTick` | xanh lơ, trắng |
    | `DivineShield` vỡ (`divineShieldBroken`) | Mảnh vàng vỡ tỏa tròn | vàng, kem |
    | `HeroRevived` | Cột sáng + lông vũ rơi | trắng, vàng |
    | `visual: LASER` / `LIGHTNING` | Tia Bresenham dày `2–4px` nhấp nháy / tia sét chia đoạn giữa (seed) trong 3 tick | hồng, xanh lơ / vàng, trắng |

  - **Web Audio SFX** (`app/audio/`): bật mặc định (Q9). `AudioContext` tạo và `resume()` ở `pointerdown` / `keydown` đầu tiên của trang; master gain `0.6` → `DynamicsCompressor`. Voice tổng hợp cho đòn, Crit, Block, mỗi hệ ở bảng trên, xu rơi vào lon, giật dây, bạt phần phật, mở nắp thùng, mèo kêu khi hover lồng, Tiến hóa, nút xúc giác, hết tiền. `sfxCues(events, fromTick, toTick)` là hàm thuần. Nối chuỗi: cue cùng họ cách nhau `≤ 3` tick thì bậc `+1`, cao độ `× 2^(min(bậc, 12) / 12)` (lên 1 nửa cung mỗi bậc, trần 1 quãng tám); cách `> 3` tick thì về bậc `0`. Tối đa `6` voice mỗi frame, `4x` gộp cue trùng. Skip không phát cue của tick bị bỏ. Shop gọi cue từ event handler. Nút Mute trên HUD (`data-testid="sfx-toggle"`, `aria-pressed`, icon `ui/icon-sfx-{on,off}.png`), nhớ trong `localStorage` `meowmeta.sfx`.
  - **Slow-mo kết liễu (Q9):** trận có người thắng thì 3 tick cuối phát `200ms` thời gian thực mỗi tick ở mọi tốc độ (tổng `600ms`); hitstop Crit `60ms` giữ nguyên; Skip và `prefers-reduced-motion: reduce` bỏ qua. Chữ STATECHART 5 và GDD "Nhịp phát" đổi trong cùng diff.
  - **ESLint:** `meow/canvas-only-in-vfx` (`getContext` chỉ trong `app/arena/vfx/`), `meow/audio-only-in-audio` (`AudioContext` / `OfflineAudioContext` chỉ trong `app/audio/`), kèm test trong `eslint-rules/tests/`.
  - Test Python kiểm `app/arena/vfx/endesga32.ts` trùng `ENDESGA_32`.
- **File dự kiến:** `catalog/schema/effect.schema.json`, `catalog/items.json` (`visual` cho `NYAN_CAT`, `GALAXY_NYAN_CAT`, `OVERCLOCKER`, …), `engine/catalog/{Action,EffectParser}.java`, `app/catalog/effect-parser.ts`, `app/arena/replay/battle-replay-scheduler.ts`, `app/arena/vfx/*` (mới), `app/arena/arena-screen/*`, `app/audio/*` (mới), `app/shop/hud/*`, `app/shop/**` (gọi cue), `frontend/eslint-rules/rules/{canvas-only-in-vfx,audio-only-in-audio}.js` + tests, `frontend/eslint.config.js`, `frontend/e2e/{vfx,sfx}.spec.ts` (mới), `tools/build_ui_kit.py`, `tools/tests/{test_ui_kit,test_vfx_palette}.py`, `ui/icon-sfx-*.png`, `ui/LICENSES.md`, `docs/{GDD,STATECHART}.md`.
- **Commit:**
  1. `feat(frontend): draw procedural canvas VFX per element from the replay scheduler`
  2. `feat(frontend): add Web Audio SFX with chained pitch and a finisher slow motion`

Tiêu chí pass:
- [x] Vitest: mỗi hệ trong bảng với 1 event mẫu sinh `≥ 1` hạt, chỉ màu Endesga 32, tọa độ nguyên; cùng input → cùng output; quá thời lượng → `0` hạt; ca xấu nhất (mọi event cùng 1 tick của trận Round 18) `≤ 256` hạt.
- [x] Vitest `sfxCues`: 5 đòn cách nhau 1 tick cho bậc `0, 1, 2, 3, 4`; cách 4 tick thì về `0`; đoạn bị Skip cho `0` cue; không frame nào quá `6` cue.
- [x] `test_vfx_palette.py` xanh; sửa 1 màu trong `endesga32.ts` thì đỏ.
- [x] Test lint-rule: `getContext` ngoài `app/arena/vfx/` và `new AudioContext()` ngoài `app/audio/` bị báo lỗi; `requestAnimationFrame` vẫn chỉ được phép trong scheduler.
- [x] Playwright (spy qua `page.addInitScript` lên `CanvasRenderingContext2D`, `AudioContext.prototype.resume` và `AudioScheduledSourceNode.prototype.start`, không thêm hook vào code app): trước thao tác đầu tiên không có `AudioContext` nào; sau click đầu tiên `state === "running"`; ở `1x`, tick có `BURN` có lệnh vẽ trên canvas; sau Skip, `getImageData` của canvas có tổng alpha `0`; Mute bật thì `0` lần `start()` trong cả replay, tắt thì `> 0`; reload giữ trạng thái Mute.
- [x] Slow-mo: ở `4x`, thời gian thực từ đầu 3 tick cuối tới `Ended` `≥ 600ms` (`performance.now()` trong trang); Skip và reduced-motion không có slow-mo; reduced-motion vẽ `0` hạt.
- [x] Replay `4x` của 1 trận Round 18: `PerformanceObserver` `longtask` không có task `> 50ms`.
- [x] `./scripts/verify.sh --full < /dev/null` exit 0.
- [ ] Playwright F-00 → F-11 xanh, `0` console/page error; đoạn quay ngắn từng hệ VFX gửi user duyệt.

## [x] T6b: `fx` theo từng món (84 món)
- **Subagent:** `architect` (`catalog/schema/{effect,item}.schema.json` thêm `fx`; bảng 84 món vào GDD, QU6), rồi `engine-dev` (data `items.json`, validator), rồi `ui-dev` (preset VFX/SFX, trang xem trước)
- **Bị chặn bởi:** T6
- **Làm gì:**
  - `fx` gồm 4 phần:
    - `style`: 1 trong 10–12 preset dựng sẵn (vung, đâm, ném, bắn đạn, tia, sóng, nổ, rơi từ trên…);
    - `color`: màu Endesga 32;
    - `size`;
    - `voice`: dạng sóng, cao độ, độ dài.
  - Thuần dữ liệu trong `items.json`, không viết code riêng cho từng món. Ví dụ Dép Tổ Ong đập "bốp", Pop Cat tiếng "pop" kèm bong bóng. Hiệu ứng theo hệ của T6 vẫn phủ thêm bên trên.
  - Trang xem trước (chỉ ở dev/e2e) để user bấm từng món, xem và nghe.
- **Commit:**
  1. `feat(catalog): give every item an fx signature`
  2. `feat(frontend): play per-item fx presets and add an fx preview page`
Tiêu chí pass:
- [x] Validator và pytest: đủ 84 món có `fx` hợp lệ; không hai món nào trùng cả 4 phần; hai món cùng `style` phải khác nhau ít nhất 2 trong 3 phần còn lại.
- [x] Giới hạn hạt, voice và hiệu năng như T6 (`≤ 256` hạt, `≤ 6` voice mỗi frame, không `longtask > 50ms` ở `4x`).
- [x] Reduced-motion vẽ `0` hạt; Mute cho `0` lần `start()`.
- [x] Trang xem trước mở được mọi món; Playwright bấm 3 món mẫu thì có lệnh vẽ canvas và có `start()`.
- [x] Test theo tầng của ticket xanh (xem "Quy trình lô U"), `e2e/ui-scan.spec.ts` xanh.
## [x] U6: Rà bản quyền asset (chỉ báo cáo)
- **Subagent:** `architect`
- **Bị chặn bởi:** T6b
- **Làm gì:**
  - Liệt kê mọi asset dựa trên meme hoặc nhân vật có thật (Grumpy Cat, Nyan Cat, Pop Cat, Smudge…) cùng trạng thái license trong `ui/LICENSES.md`.
  - Đề xuất mèo tự thiết kế để thay thế. Không xóa asset nào.
- **Commit:** `docs(phase-5): report meme-based assets and propose original replacements`
Tiêu chí pass:
- [x] `docs/tickets/asset-license-report.md` có 1 dòng cho mỗi sprite trong catalog: nguồn meme (nếu có), license, rủi ro, đề xuất thay thế.
## Lô V: âm thanh, màn kết quả và cảm giác chơi
Trạng thái: **QV1 đã sửa: Phase 5 làm V1, V4, V5, V6 (đã xong) và 3 ticket âm thanh V0, V2, V3**. **User chốt 30/12: V7, V8, V9 cũng làm trong Phase 5**, thứ tự V8 → V7 → V9; QV13–QV19 đã chốt (xem từng câu và khối "Chốt 30/12 cho V7, V8, V9" bên dưới) và bước hợp đồng của 3 ticket này đã xong. QV4–QV7 đã chốt. Bước hợp đồng của V0, V2, V3 đã xong (commit `docs(phase-5): settle audio contracts for V0, V2 and V3 and list CC0 sources`): GDD 7.1.1 "Âm thanh" (thay "Web Audio SFX"), Phụ lục D cột `material` cho 84 món và bảng 9 Túi; FEATURE_MAP F-13; `catalog/schema/` enum `Material`, `material` bắt buộc ở `item.schema.json` và `bag.schema.json`, fixture; `docs/API_CONTRACT.yaml` `Material`; ROADMAP Output Phase 5; `docs/tickets/audio-sources-phase-5.md`. `catalog/items.json` và `bags.json` chưa có `material` (commit 1 của V3), nên `validate_catalog.py` trên data thật và bước kiểm `gen:api` của `verify.sh` đỏ cho tới khi V3 xong phần data và `npm run gen:api`. Bước hợp đồng của 4 ticket V1, V4, V5, V6 đã xong 1 lần: GDD 2.5 "Không trùng món", 7.1 "Dây giật bạt", "Nút chính ĐÁNH!", "Đòn nhìn thấy được", "Màn kết quả Round", "Màn kết thúc", 7.1.1 "Nền Shop đứng yên" (thay "Parallax Shop") và ngoại lệ R2; STATECHART mục 5 `FightCountdown`, `ReadRun`, `RoundResult`; FEATURE_MAP F-05, F-06, F-07, F-08, F-09, F-11 và F-12 "Round result"; ROADMAP Output Phase 5. Không đổi `catalog/` hay schema. Bảng tổng ở đầu file đã có lô V.

10 ticket (V0–V9), gom theo yêu cầu của user:
- Âm thanh: A1 (V2), A2 (V3), A3 (V2, V6, V7).
- Màn hình: S1 (V6), S2 (V8), S3 (V7).
- Chống bấm nhầm và tắt parallax (V4), đòn đánh nhìn thấy được (V5), Shop roll không trùng (V1), ô Balo vải khâu (V9).
- V0 nghiên cứu nguồn âm thanh và đo trước.

Chỉ QV2, QV3 đổi luật gameplay (GDD 2.5 Kinh tế Shop). Không câu nào đổi D1–D5, A1–A3, N1–N3: foley và stinger trong trận đi qua `sfxCues` của `BattleReplayScheduler` (N3), màn kết quả Round và đếm ngược ĐÁNH! nằm ngoài `app/arena/`, còn `material` là dữ liệu mà `battle-engine` đọc rồi bỏ qua như `DAMAGE.visual`. QV8 thêm 1 ngoại lệ cho R2. R2 là luật UI của file này, không phải quyết định khóa.

### Câu hỏi mở cho user
Mỗi câu có mặc định đề xuất. Ticket nào cần câu nào thì chỉ bắt đầu khi câu đó đã được trả lời, hoặc user chấp nhận mặc định.
- [x] **QV1 — Phạm vi ROADMAP:** Phase 5 hiện ghi "Web Audio API SFX" nhưng chưa có BGM, kênh giọng nói, foley từ file mẫu, màn kết quả Round, màn chọn Class mới và luật roll không trùng. Mặc định: thêm cả lô V vào Output Phase 5; architect sửa dòng Phase 5 của ROADMAP ở bước hợp đồng. Phương án khác: tách V2, V3, V6, V7, V8 sang 1 phase mới sau Phase 5. User chốt lần 1: chỉ V1, V4, V5, V6 vào Phase 5; V0, V2, V3, V7, V8, V9 để sau (credit có hạn). **User chốt lại:** V0, V2, V3 cũng vào Phase 5; V7, V8, V9 vẫn để sau. **User chốt 30/12:** V7, V8, V9 cũng vào Phase 5 ("làm nốt các ticket còn lại"); ROADMAP Output Phase 5 đã thêm 3 ticket này. ROADMAP Output Phase 5 đã thêm: audio manager 3 kênh, BGM (3 loop: menu, Shop "chợ đêm, vui, nhẹ", Battle "nhanh hơn"; 2 stinger thắng / thua), crossfade khi đổi cảnh, nhạc nhỏ lại khi Dì Tư nói, foley theo chất liệu từ file CC0.
- [x] **QV2 — Định nghĩa "roll không trùng" (đổi luật GDD 2.5):** Mặc định: sau mỗi lần mở sạp hoặc Roll, 5 ô có `itemCode` đôi một khác nhau, tính cả ô Reserve (món và Túi dùng chung 1 tập mã). Không so với lần Roll trước, không so với món người chơi đang có. User chấp nhận mặc định (user chọn làm ngay V1, V4, V5, V6).
- [x] **QV3 — Thuật toán rút xác định và bucket cạn (đổi luật GDD 2.5):** Mặc định: User chấp nhận mặc định (user chọn làm ngay V1, V4, V5, V6).
  - Giữ đúng 3 lần rút mỗi ô và seed `subSeed(1, round, k)`.
  - Tập loại trừ `E` gồm mã các ô Reserve và mã đã rút trong lần này.
  - Rút độ hiếm `draw mod W'`, với `W'` là trọng số các bucket còn món ngoài `E`. Rút món `draw mod m'` trên các món ngoài `E` theo thứ tự catalog.
  - Bucket hết món ngoài `E` bị bỏ, như luật "Bucket độ hiếm rỗng".
  - Mọi bucket đều cạn thì ô để trống như ô đã mua. Pool hiện có không chạm ca này; test chứng minh điều đó.
- [x] **QV4 — Nguồn và license âm thanh:** Mặc định dưới đây. User chốt: chấp nhận mặc định. BGM chỉ dùng nhạc có license ghi rõ; CC-BY 4.0 chỉ là ứng viên liệt kê để user duyệt. Tải không được thì liệt kê file user cần tải, dùng `SYNTH_PLACEHOLDER` và nói rõ là tạm. Nguồn ghi ở `frontend/public/assets/ui/LICENSES.md`.
  - SFX và giọng nói chỉ dùng CC0 (Kenney, OpenGameArt lọc CC0). BGM ưu tiên CC0; CC-BY 4.0 chỉ dùng khi user duyệt từng bài, kèm dòng ghi công.
  - Agent tải bằng `curl` vào `raw-assets/audio/` (gitignored), rồi commit bản đã chuẩn hóa vào `frontend/public/assets/audio/`.
  - Tải không được thì liệt kê file cần tải và dùng âm tổng hợp tạm, đánh dấu `SYNTH_PLACEHOLDER` trong manifest.
- [x] **QV5 — Định dạng và cỡ tối đa:** Mặc định: chỉ dùng `.ogg` Vorbis (desktop-first, Safari chưa kiểm). SFX mono, mỗi file `≤ 64 KB` và `≤ 1.5s`. Mỗi loop BGM `≤ 1.5 MB`, mỗi stinger `≤ 200 KB`. Tổng `assets/audio/` `≤ 10 MB`, commit thẳng vào Git, không LFS. User chốt: chấp nhận mặc định, sửa 1 điểm vì máy này không có `ffmpeg`, `ffprobe`, `sox`, `oggenc`: ưu tiên `.ogg`; `.mp3` được dùng ở kênh `music` khi nguồn không có `.ogg`. Không bắt buộc chuyển mã; file không đạt cỡ thì không commit và vào danh sách "user cần cấp". Hệ quả architect ghi nhận: không có công cụ đổi stereo sang mono, nên "mono" là ưu tiên, không phải điều kiện loại file (GDD 7.1.1 "Định dạng và cỡ"). Orchestrator sửa sau khi `engine-dev` đo file thật (báo user): loop BGM `≤ 4 MB` (`battleThemeA.mp3` nặng `3.29 MB`, tổng vẫn `≤ 10 MB`); `soundfile` đã có trong `tools/requirements.txt` nên được chuyển mã nguồn CC0 bằng `tools/normalize_audio.py`; centroid `> 3000 Hz` chỉ vào danh sách "user nghe lại", không loại file.
- [x] **QV6 — Số file foley:** 9 chất liệu × 5 hành động × 3 biến thể là 135 file. Mặc định: mỗi chất liệu có 2 nhóm âm, mỗi nhóm 3 biến thể, tổng 54 file. User chốt: chấp nhận 2 nhóm `HANDLE` và `IMPACT`, mỗi nhóm `2–3` biến thể ("mỗi chất liệu 2–3 biến thể"), nên tổng là `36–54` cue. Biến thể chọn theo chỉ số event để replay nghe giống nhau mọi lần. Foley phát khi: nhấc, đặt vào Balo, đặt sai, bán, đánh trúng. 9 chất liệu: `METAL` (leng keng), `CLOTH` (sột soạt), `LEATHER`, `PAPER`, `WOOD`, `GLASS`, `CERAMIC`, `FOOD`, `CAT` (meo).
  - `HANDLE` dùng cho nhấc, đặt, đặt sai, bán. 4 hành động này phân biệt bằng `playbackRate` và gain; đặt sai thêm 1 tiếng "bụp" chung, bán thêm tiếng xu chung.
  - `IMPACT` dùng cho đòn đánh trúng.
- [x] **QV7 — Túi có `material` không:** Mặc định: có. 9 Túi trong `bags.json` mang `CLOTH` hoặc `LEATHER`, vì Túi cũng được nhấc, đặt và bán. User chốt: chấp nhận mặc định (giá trị từng Túi ở GDD Phụ lục D).
- [x] **QV8 — Độ dài chờ "ĐÁNH!" và cách hủy:** Mặc định: User chấp nhận mặc định (user chọn làm ngay V1, V4, V5, V6).
  - Shop đếm ngược `3s` rồi mới gửi `POST /battles`. Trận chạy đồng bộ ngay khi server nhận request, nên chỉ hủy được trước lúc gửi.
  - Trong lúc đếm, nút hiện "Hủy · 3". Bấm lại nút hoặc `Esc` thì dừng, không gửi request.
  - Thao tác Shop / Grid bị khóa trong lúc đếm. Reduced-motion vẫn đếm nhưng không có animation.
  - Ghi thành ngoại lệ của R2 trong GDD 7.1.1.
- [x] **QV9 — Tương tác "Bày lại":** Mặc định: User chấp nhận mặc định (user chọn làm ngay V1, V4, V5, V6).
  - Bỏ "click là Roll". Chỉ khi kéo dây xuống `≥ 40px` rồi thả mới Roll; dây giãn tối đa `48px`.
  - Click thì dây giật nhẹ và thẻ gỗ hiện "Kéo xuống để bày lại".
  - Trên bàn phím, giữ `Enter` / `Space` `≥ 400ms`.
- [x] **QV10 — Tắt parallax:** Mặc định: xóa hẳn code parallax của T5, không thêm tùy chọn bật lại. 2 ảnh nền đứng yên ở `(−16, −8)`. User chấp nhận mặc định (user chọn làm ngay V1, V4, V5, V6).
- [x] **QV11 — Hình đòn đánh:** Mặc định: User chấp nhận mặc định (user chọn làm ngay V1, V4, V5, V6).
  - Món có `DAMAGE` hiện bóng sprite của chính nó lao tới thanh máu đối thủ. Bóng này là DOM FX tính bằng `computed()` từ scheduler, trong ngân sách `24` node.
  - Canvas vẽ thêm vết đập và hạt to hơn.
  - Buff hiện vòng sáng và icon status bay lên ở panel bên mình.
- [x] **QV12 — Màn kết quả Round có chặn luồng không (STATECHART 5):** Mặc định: User chấp nhận mặc định (user chọn làm ngay V1, V4, V5, V6).
  - Thêm trạng thái client `RoundResult` giữa `Ended` và `CombatLog`, không thêm mutation.
  - `GET /api/runs/{runId}` gọi ngay lúc `Ended` để có `economy.lastIncome`.
  - Màn này thay việc tự mở Combat Log: "Tiếp tục" đi tiếp như đóng Combat Log hiện nay; "Nhật ký trận" mở Combat Log, đóng thì quay lại màn kết quả.
  - Hòa hiện băng "Hòa", cúp và tim không đổi.
- [x] **QV13 — "Bấm để hiện hết câu" với bong bóng `pointer-events: none` (R2):** Mặc định: `pointerdown` ở bất kỳ đâu trên màn Shop hiện hết câu đang gõ, và thao tác đó vẫn chạy bình thường (ví dụ nhấc món), nên bong bóng vẫn giữ R2. Orchestrator áp dụng mặc định 30/12, user đảo lại được.
- [x] **QV14 — Voice blip khi Mute:** Mặc định: blip thuộc kênh giọng nói. Tắt kênh giọng nói, hoặc bấm `sfx-toggle` (từ V2 là nút tắt tiếng tổng), thì có `0` blip; chữ vẫn gõ đúng nhịp. User chốt một phần (phần V2 cần): `sfx-toggle` thành nút tắt tiếng tổng. Phần blip: orchestrator áp dụng mặc định 30/12, user đảo lại được (blip im khi tắt kênh `voice` hoặc tắt tổng, chữ vẫn gõ).
- [x] **QV15 — Kênh giọng nói gồm gì ngoài blip:** Mặc định: tiếng "meo?" khi hover mèo trong lồng (thay tiếng tổng hợp của T6) và tiếng mèo Class ở màn kết quả Round. Không có câu nói thu âm. User chốt một phần: chỉ tiếng "meo?" khi hover lồng chuyển sang kênh `voice`; không có câu nói thu âm; không làm tiếng mèo Class. Blip: orchestrator áp dụng mặc định 30/12, user đảo lại được (blip đi kênh `voice`, dùng lại buffer của cue `voice.cageMeow`, không thêm cue hay file; không có câu nói thu âm).
- [x] **QV16 — Ô Balo vẽ bằng code hay Gemini:** Mặc định: vẽ bằng code trong `tools/build_ui_kit.py`, vì tile phải liền mạch, tất định và đúng `64px`. Orchestrator áp dụng mặc định 30/12 cho phần vẽ bằng code, user đảo lại được.
  - Mỗi Túi là 1 mảnh vải: atlas `4×4` ô chọn theo mặt nạ 4 láng giềng cùng Túi, nên đường may chỉ chạy quanh chu vi Túi.
  - 5 atlas (`ALL` + 4 Class) thay 5 file `pocket-tile*.png`. Việc xóa 5 file cũ **chưa được duyệt** (30/12): 5 file ở lại trên đĩa, màn Shop thôi tham chiếu chúng; danh sách file ghi ở `docs/tickets/HANDOFF.md` chờ user.
- [x] **QV17 — Giữ màu ô `#262b44` và viền món `#c0cbdc` (U2) không:** Ô vải sáng như ảnh Backpack Battles làm viền `#c0cbdc` mất tương phản. Mặc định: giữ cả hai, nên phép đo của U2 vẫn đúng; đường may và chỉ khâu dùng màu sáng hơn (`#3a4466`, `#8b9bb4`). Nếu chọn vải sáng thì architect chọn lại màu ô và màu viền bằng phép đo U2 trên 97 sprite, rồi sửa GDD 7.1.1 trong cùng diff. **Mặc định này đã cũ (user chốt 30/12):** user đã vẽ lại ô Túi ở commit `abba7ec` (`pocket_tile(tint)` trong `tools/build_ui_kit.py`, mỗi Class 1 ô vải có họa tiết). Atlas giữ đúng mặt vải, họa tiết đan và bảng màu `PocketTint` đó; đường may chỉ ở cạnh không có láng giềng cùng Túi. Viền món giữ `#c0cbdc` và phép kiểm viền của U2 phải xanh. Tỉ lệ tương phản viền / vải chỉ đo rồi báo user, không có ngưỡng `≥ 3:1`, vì user đã chọn vải này.
- [x] **QV18 — Nền màn chọn Class:** Mặc định: dùng lại `market-bg-far` đã duyệt (phủ tối như Shop) và 4 ảnh `heroes/<CLASS>.png`. Không sinh ảnh Gemini mới. **User chốt 30/12 (việc của chính user), mặc định trên không còn áp dụng:** màn user dựng ở commit `abba7ec` (nền tiêu đề, 4 băng rôn, "Đổi Mèo", "VÀO CHỢ NGAY!", khung đồ khởi đầu, thẻ tác giả) là màn mới và giữ nguyên thiết kế; W5 đã chỉnh lại màn đó. Phần còn lại của V8 ghi ở ticket.
- [x] **QV19 — Câu thoại "thua trận trước":** Dì Tư hiện chỉ an ủi khi `lossStreak ≥ 2`. Mặc định: thêm event `LOST_LAST` khi `lossStreak = 1`, mood `sad`, ưu tiên `6` như `STREAK_LOSS`. Orchestrator áp dụng mặc định 30/12, user đảo lại được.

User chốt thêm cho V2 (không thuộc câu QV nào, đã ghi vào GDD 7.1.1 "Âm thanh"):
- [x] **Ducking:** nhạc phải nhỏ lại khi Dì Tư nói. V7 (gõ chữ, blip) để sau, nên "đang nói" tính theo bong bóng thoại hiện có: mỗi câu mới hiện là `2400ms`; nhạc xuống `≤ 0.4 ×` mức đặt trong `150ms`, hết `2400ms` thì về mức đặt trong `300ms`.
- [x] **Stinger:** stinger thắng / thua phát ở màn kết quả Round của V6 (`WIN` / `LOSS`, `DRAW` không phát) và ở màn kết thúc (Victory / Game Over).
- [x] **Chỗ đổi file:** `frontend/public/assets/audio/audio-manifest.json` là chỗ duy nhất user sửa để đổi 1 file; dạng manifest và các bước đổi ở GDD 7.1.1.

Chốt 30/12 cho V7, V8, V9 (ngoài các câu QV ở trên):
- [x] **Ducking của V7 (orchestrator áp dụng, user đảo lại được):** luật V2 "mỗi câu giữ cố định `2400ms`" (`duckMusicFor(2400)`) bị thay. Từ V7 nhạc nhỏ trong lúc câu đang gõ và về mức đặt trong `300ms` kể từ lúc câu gõ xong; bong bóng còn hiện `2400ms` sau đó với nhạc đã ở mức đặt. Câu "V7 chỉ đổi `holdMs` thành thời gian gõ `+ 2400ms`" của ticket V7 cũng bị thay theo.
- [x] **Phạm vi V9 (orchestrator):** lưới Balo màn Shop, và Storage Box cùng khung đồ khởi đầu của màn chọn Class ở chỗ nào đang vẽ `pocket-tile*.png`. Màn Battle giữ `pocket-tile-dark*` của W3.
- [x] **Cách test V7–V9 (user, để tiết kiệm credit):** mỗi ticket chỉ chạy prettier, lint, unit test và build; các spec e2e mà ticket chạm chạy 1 lần ở cuối phiên dev; orchestrator chạy `verify.sh --full` và cả bộ e2e 1 lần ở cuối. Clip và ảnh duyệt của V7–V9 là tùy chọn. Luật này thay "test theo tầng" và phần "có clip / ảnh" trong tiêu chí của 3 ticket.

### Quy trình lô V
- **Gom phiên:**
  - Architect chạy **1 lần** cho cả lô sau khi user trả lời QV1–QV19. Việc gồm: sửa GDD (2.5, 7.1, 7.1.1, 7.2, Phụ lục D thêm cột `material`), STATECHART 5 (`FightCountdown`, `RoundResult`), FEATURE_MAP (flow có ĐÁNH!, Bày lại, Combat Log; thêm flow "Âm thanh" và "Kết quả Round"), `catalog/schema/` (`Material`) và ROADMAP nếu QV1 chọn thêm vào Phase 5.
  - Sau đó có 5 phiên dev nối tiếp:
    - **P1** = V0 + V1 (nguồn âm thanh, luật roll)
    - **P2** = V4 + V9 (Shop: chống bấm nhầm, bỏ parallax, ô Balo)
    - **P3** = V2 + V3 + V7 (âm thanh, foley, hội thoại)
    - **P4** = V5 + V6 (đòn đánh, màn kết quả)
    - **P5** = V8 (màn chọn Class)
  - Theo QV1, Phase 5 đã chạy V1 (phiên P1), V4 (phiên P2) và V5 + V6 (phiên P4). Theo QV1 đã sửa, chạy tiếp phiên âm thanh **PA** = V0 (tài liệu, đã xong ở bước hợp đồng) → commit 1 của V3 (`material` trong `catalog/`, validator, parser engine; làm trước để `validate_catalog.py` và `verify.sh` xanh lại) → V2 → commit 2 của V3. V7 của P3, P5 (V8) và V9 của P2 chạy sau Cổng lô W theo thứ tự V8 → V7 → V9 (user chốt 30/12).
  - Mỗi ticket 1 commit riêng (V1, V3 mỗi ticket 2 commit).
  - V1 có thể chạy song song với P2 theo "Song song trên 1 nhánh" nếu bước re-pin fixture dời sang điểm đồng bộ. Mặc định chạy riêng.
- **Test theo tầng:**
  - **Sau mỗi ticket:** test theo tầng của "Quy trình lô U".
    - Ticket sửa `backend/**` thêm `(cd backend && ./gradlew --console=plain -q :battle-engine:test :game-server:test)`.
    - Ticket sửa `catalog/**`, `tools/` hoặc `assets/audio/` thêm `(cd tools && .venv/bin/python -m pytest)`.
  - **Cuối mỗi phiên:** chạy cả bộ e2e 1 lần với `--max-failures=1`.
  - **Cuối lô:** chạy `verify.sh --full`, rồi cả bộ e2e 3 lượt liên tiếp.
  - Ticket sửa `docs/API_CONTRACT.yaml` hoặc `catalog/**` (V1, V3) chạy thêm `verify.sh` (không `--full`) ngay sau ticket đó.
- **Đo âm thanh bằng spy, không thêm hook vào code app:** Playwright dùng `page.addInitScript` để spy `AudioContext`, `AudioScheduledSourceNode.prototype.start`, `AudioParam.prototype.linearRampToValueAtTime` / `setTargetAtTime` / `setValueCurveAtTime` / `cancelScheduledValues` và `BaseAudioContext.prototype.decodeAudioData`. Mỗi lần `start()` được gán kênh theo `GainNode` đích. Agent không nghe được, nên mỗi file đã commit có số đo khách quan từ `tools/audio_report.py` (V2), còn user nghe và duyệt ở `/dev/audio`.
- **Giới hạn cứng** (bắt buộc, không ngoại lệ):
  - Spec lẻ, cả bộ e2e và `verify.sh --full` dùng đúng giới hạn của "Quy trình lô U" (`alarm 180` / `600` / `1500`). Log luôn ghi ra file; phiên chính chỉ đọc dòng tổng kết và tối đa 20 dòng lỗi đầu tiên.
  - Tải âm thanh: `curl --fail --max-time 60 --max-filesize 20M`, mỗi file tải tối đa 2 lần. Hỏng thì ghi vào `audio-sources-phase-5.md` và dùng `SYNTH_PLACEHOLDER`.
  - Không chạy tiến trình nền ngoài stack. Không viết script dò tham số tự động.
- **Stack:** như lô U (orchestrator chạy 1 lần; Postgres `15432`, Redis `16379`, backend `18181` profile `e2e`, `ng serve` `4200`). Subagent không bật, tắt hay khởi động lại server.
- **Giới hạn sửa:** mỗi lỗi tối đa 2 lượt sửa. Còn đỏ thì ghi vào `docs/tickets/HANDOFF.md` rồi dừng phiên.
- **Subagent:** prompt chỉ gồm đường dẫn ticket, câu QV đã chốt và giới hạn ở trên. Trả lời tối đa 5 dòng: commit, kết quả test, việc còn dở.
- **Ảnh, clip, âm duyệt:** viewport `1280×720`, `reducedMotion: 'no-preference'`, lưu ở `raw-assets/review/<ticket>/`. Quay video cho V4, V5, V6, V7. Chụp ảnh trước/sau cho V8, V9. Âm thanh duyệt ở `/dev/audio`. Không dừng chờ duyệt giữa các phiên.
- **Điểm dừng hỏi user:** phải đổi luật gameplay ngoài QV2/QV3; phải xóa asset ngoài QV16; file âm thanh có license không ghi rõ; GDD mâu thuẫn với yêu cầu; bất kỳ thay đổi nào chạm D1–D5, A1–A3, N1–N3.
- **Sau mỗi ticket:** cập nhật `docs/tickets/HANDOFF.md`.
- **Ràng buộc chung:**
  - Ràng buộc chung của lô U (art direction, vai trò màu, không `Math.random`, `requestAnimationFrame` chỉ ở scheduler).
  - Âm thanh chỉ phát sau thao tác đầu tiên; mọi âm thanh đi qua `app/audio/`.
  - Biến thể âm chọn theo chỉ số, không rút ngẫu nhiên.
## [x] V0: Nguồn âm thanh CC0
- **Subagent:** `architect` (dùng `web_fetch` đọc trang license, ghi tài liệu)
- **Bị chặn bởi:** QV1, QV4, QV5, QV6, QV15 (phần "meo?")
- **Đã bỏ khỏi V0:** số đo VFX "trước" và ảnh "trước" (2 mục cuối của "Làm gì" và 2 tiêu chí tương ứng). V5 và V6 đã xong, mốc `288–907` pixel đã ghi ở GDD 7.1 "Đòn nhìn thấy được". Blip "meo" (V7) và tiếng mèo Class (QV15: không làm) không còn trong danh sách cue.
- **Làm gì:**
  - Lập `docs/tickets/audio-sources-phase-5.md`, 1 dòng cho mỗi cue: 9 chất liệu × nhóm âm × biến thể (QV6), 3 loop BGM (menu / Shop chợ đêm vui nhẹ / Battle nhanh hơn), 2 stinger thắng / thua, "meo?" lồng mèo, tiếng "bụp" đặt sai, tiếng xu.
  - Mỗi dòng ghi: gói nguồn, URL trang gói, tên file trong gói, license kèm câu trích từ trang, thời lượng, dự kiến dung lượng sau chuẩn hóa.
  - Ứng viên cần kiểm license từng gói (chưa kiểm): Kenney "Impact Sounds", "RPG Audio", "Interface Sounds", "Music Jingles" (cho stinger); OpenGameArt lọc CC0 cho loop nhạc. Gói nào trang không ghi rõ CC0 (hoặc CC-BY 4.0 cho BGM theo QV4) thì bỏ.
  - Liệt kê mọi cue tổng hợp hiện có của T6 / T6b (dạng sóng, cao độ). Cue `square` / `sawtooth` hoặc cao độ `> 2000 Hz` là ứng viên thay thế cho tiếng "ting ting" chói, ví dụ hover lồng mèo.
  - (Đã bỏ) Ghi số đo VFX "trước" bằng 1 script Playwright và chụp ảnh "trước".
- **Commit:** `docs(phase-5): settle audio contracts for V0, V2 and V3 and list CC0 sources` (chung với bước hợp đồng của V2, V3)
Tiêu chí pass:
- [x] Mọi cue có ít nhất 1 nguồn với URL và câu trích license. Không dòng nào ghi license "không rõ". Cue thiếu nguồn ghi `SYNTH_PLACEHOLDER` kèm lý do.
- [x] Có danh sách cue tổng hợp chói. (Phần `fx.voice` đã có; bảng cue viết trong `app/audio/` do `ui-dev` bổ sung ở V2, xem `audio-sources-phase-5.md`.)
- [x] `engine-dev` xác nhận lại câu License trên trang từng gói bằng `curl` trước khi commit file (architect chỉ đọc được câu chung của kenney.nl và file `CREDITS.TXT` của OpenGameArt).
## [x] V1: Shop roll không trùng món (QV2, QV3)
- **Subagent:** `architect` (GDD 2.5 "Seed Shop", các ca test), rồi `engine-dev` (game-server), rồi `ui-dev` (re-pin fixture e2e)
- **Bị chặn bởi:** QV2, QV3
- **Làm gì:**
  - `architect`: viết luật QV2/QV3 vào GDD 2.5, giữ nguyên câu "mỗi ô rút 3 lần". Tìm và ghi vào báo cáo mọi chỗ gọi `ShopRoller`, để biết Balance Simulator và golden replay có đọc Shop không. Golden là trận đấu, nên dự kiến không đổi; Simulator dùng `bots.json`, nên dự kiến không đổi.
  - `engine-dev`: `server/shop/ShopRoller.java` dùng tập loại trừ `E` và trọng số `W'`. Không thêm migration: hình dạng state không đổi. Test dùng thuật toán cũ, viết lại trong file test, làm oracle.
  - `ui-dev`: chạy lại fixture `frontend/e2e/support/fixtures.ts` (`CHAOS_ROUND_1_SHOP`, `CHAOS_ROUND_1_FIRST_ROLL`, `TECH_ROUND_1_SHOP`). Ô nào đổi món thì ghim lại theo nội dung mới, ghi diff vào báo cáo.
- **File dự kiến:** `docs/GDD.md`, `server/shop/ShopRoller.java`, `server-test/**/shop/*Test.java`, `frontend/e2e/support/fixtures.ts`, `frontend/e2e/*.spec.ts` (nếu ô ghim đổi).
- **Commit:**
  1. `feat(game-server): roll shop offers without duplicate item codes`
  2. `test(frontend): re-pin shop fixtures for distinct offers`
Tiêu chí pass:
- [x] Test có seed: `10 000` seed × 4 Class × Round {1, 2, 5, 8, 12, 18}. Ở lần mở sạp và 20 lần Roll liên tiếp (mặt nạ Reserve sinh từ seed), 5 ô luôn có `itemCode` đôi một khác nhau, tính cả ô Reserve.
- [x] Ô có `W' = W` và `m' = m` ra đúng như thuật toán cũ (`itemCode`, `onSale`, `price`), kiểm bằng oracle trong test. (Bản trước của tiêu chí này đòi giống hệt trên mọi seed không trùng; điều đó sai với công thức `W'`/`m'` của QV3.)
- [x] Mỗi ô rút đúng 3 lần (đếm qua `SeededRng` bọc trong test). Thứ tự rút của các ô sau không lệch.
- [x] Ca Pool tổng hợp: 1 bucket chỉ có 1 món đã nằm trong `E` thì trọng số của bucket đó bị bỏ. Mọi bucket cạn thì ô trống. Pool thật của mọi Class ở mọi Round không bao giờ cho ô trống (test trên catalog thật).
- [x] `git diff --stat` thư mục `golden/` rỗng; `BalanceKpiTest` xanh.
- [x] `./scripts/verify.sh < /dev/null` exit 0; Playwright F-02, F-05 và mọi spec dùng `pinnedSlot` xanh, `0` console/page error.
## [x] V4: Chống bấm nhầm ĐÁNH! và Bày lại, bỏ parallax (QV8, QV9, QV10)
- **Subagent:** `architect` (STATECHART 5 thêm `FightCountdown`; GDD 7.1 "Nút chính ĐÁNH!", "Dây giật bạt"; 7.1.1 xóa mục "Parallax Shop" và phần parallax của R5, thêm ngoại lệ R2; FEATURE_MAP các bước bấm ĐÁNH! và Roll), rồi `ui-dev`
- **Bị chặn bởi:** V1, QV8, QV9, QV10
- **Làm gì:**
  - Xóa code parallax trước khi thêm gì: `app/motion/parallax.ts`, test của nó, và phần parallax trong `frontend/e2e/depth.spec.ts`. Tiêu chí parallax của T5 và tiêu chí "click dây là Roll" của T4 bị thay bởi ticket này; architect ghi chú tại chỗ ở bước hợp đồng.
  - Đếm ngược ĐÁNH! theo QV8: timer của Shop (ngoài `app/arena/`), trạng thái `idle | counting(remainingMs) | fighting` là discriminated union. `POST /battles` gửi đúng lúc đếm xong, kèm `Idempotency-Key` như cũ. Giữ `data-testid="fight-button"`; thêm `fight-countdown`.
  - Dây giật bạt theo QV9: sửa hàm thuần `ropePull(dyPx)` (ngưỡng `40`, giãn tối đa `48`, click không Roll); bàn phím phải giữ phím mới Roll.
  - Helper e2e `startFight(page)` chờ `POST /battles`. Ghi tổng thời gian thêm vào cả bộ e2e vào báo cáo.
- **File dự kiến:** `app/motion/parallax.ts` (xóa), `app/shop/shop-screen/*`, `app/shop/market/rope-pull.ts` + component `roll-rope`, `app/shop/fight-button/*` (hoặc chỗ nút hiện nằm), `app/i18n/strings.vi.ts`, `frontend/e2e/{depth,market}.spec.ts`, `frontend/e2e/support/*`, `docs/{GDD,STATECHART,FEATURE_MAP}.md`.
- **Commit:** `feat(frontend): add a cancellable fight countdown, require a rope pull to reroll and drop shop parallax`
Tiêu chí pass:
- [x] `grep -rn -i parallax frontend/src` ra `0` dòng. Đưa con trỏ tới 4 góc màn Shop thì computed `transform` của `market-bg-far` và `market-bg-mid` không đổi.
- [x] Bấm ĐÁNH!: không có `POST /battles` trong `2900ms` đầu; request gửi trong `3000 ± 150ms`. Ở `1500ms`, bấm lại nút hoặc nhấn `Esc` thì `0` request trong `5s` sau đó, Shop thao tác được, và `GET /api/runs/{runId}` giống hệt trước khi bấm.
- [x] Trong lúc đếm, `pointerdown` vào 1 món không nhấc được món. Đếm xong hoặc hủy thì nhấc được ngay.
- [x] Vitest `ropePull`: `dy = 0` → không Roll; `dy = 39` → không; `dy = 40` → Roll; `dy = 80` → `stretchPx = 48`. Playwright: click dây → `0` request `/roll`; kéo `45px` rồi thả → đúng 1 request; nhấn `Enter` `100ms` → `0`; giữ `400ms` → 1.
- [x] Reduced-motion: vẫn đếm `3s`; sau `1s` không thao tác thì `document.getAnimations().length === 0`.
- [x] `assertFlatAncestors` xanh; test theo tầng của ticket xanh; `npm run e2e` xanh; có clip ở `raw-assets/review/V4/`.
## [x] V9: Ô Balo vải khâu, mỗi Túi 1 mảnh vải (QV16, QV17)
- **Subagent:** `architect` (GDD 7.1.1 "Túi theo Bag Mode", "Visual Direction" nếu QV17 đổi màu, 7.2 danh sách UI kit), rồi `engine-dev` (`tools/`), rồi `ui-dev`
- **Bị chặn bởi:** V4, QV16, QV17
- **Làm gì:**
  - `engine-dev`: `tools/build_ui_kit.py` vẽ 5 atlas `ui/pocket-patch-{all,chaos,rich,emo,tech}.png`. Mỗi atlas `256×256` chứa `4×4` tile `64px`, 1 tile cho mỗi mặt nạ 4 bit (N, E, S, W là láng giềng cùng Túi).
  - Mặt nạ `m`: `N = 1`, `E = 2`, `S = 4`, `W = 8`; tile của `m` nằm ở cột `m mod 4`, hàng `floor(m / 4)` của atlas.
  - Mặt vải, họa tiết đan và bảng màu của từng atlas lấy đúng từ `pocket_tile(tint)` và `PocketTint` của Class đó (ô Túi user vẽ lại ở `abba7ec`, QV17); không thêm màu mới. Viền, vát và đường chỉ khâu của `pocket_tile` chỉ vẽ ở cạnh không có láng giềng cùng Túi. Cạnh có láng giềng thì mặt vải chạy tới mép và liền mạch sang tile bên cạnh. Bảng màu Endesga 32, giữ R1–R3.
  - Không xóa `ui/pocket-tile*.png` (QV16: chưa được duyệt): 5 file và dòng `LICENSES.md` của chúng giữ nguyên, `tools/build_ui_kit.py` vẫn dựng chúng. `pocket-tile-dark*` của màn Battle (W3) không đổi.
  - `ui-dev`: hàm thuần `pocketPatchMask(bagCells, cell)` trả mặt nạ, rồi `background-position` lấy theo mặt nạ. Áp cho lưới Balo màn Shop, và cho Storage Box cùng khung đồ khởi đầu của màn chọn Class ở chỗ nào đang vẽ `pocket-tile*.png` (ô đứng riêng dùng `m = 0`). Màn Battle giữ `battlePocketTileSrc`. `data-testid="pocket-tile"` giữ nguyên. Bag Mode giữ luật cũ: tắt thì vẽ mảnh vải, bật thì vẽ sprite Túi.
- **File dự kiến:** `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `ui/pocket-patch-*.png`, `ui/LICENSES.md` (thêm 5 dòng), `app/shop/piece-style.ts`, `app/shop/backpack-grid/*`, `app/shop/storage-box/*`, `app/class-select/*` (nếu khung đồ khởi đầu vẽ ô Túi), `frontend/src/styles.css`, `docs/GDD.md`.
- **Commit:** `feat(frontend): draw each bag as one stitched fabric patch`
Tiêu chí pass:
- [x] Pytest: 5 atlas đúng `256×256`, chỉ màu Endesga 32, alpha `0`/`255`, dựng lại giống từng byte, mỗi file có 1 dòng `LICENSES.md`. Với mọi cặp tile có bit `E` / `W` tương ứng, cột pixel mép phải của tile trái trùng cột mép trái của tile phải (cũng kiểm cặp `S` / `N`).
- [x] Vitest `pocketPatchMask` cho Túi `1×3`, `2×2`, `STARTER_BACKPACK` `4×3` và 1 Túi hình L tổng hợp: ô góc, ô cạnh, ô giữa ra đúng mặt nạ.
- [x] Playwright: 2 Túi đặt sát nhau thì ở cạnh chung có đường may ở cả 2 phía; trong cùng 1 Túi, cạnh giữa 2 ô không có đường may (lấy mẫu pixel trên ảnh chụp).
- [x] Màu ô và viền món theo QV17: viền món vẫn `#c0cbdc` và tiêu chí viền của U2 vẫn xanh. `test_ui_kit.py` đo tỉ lệ tương phản của `#c0cbdc` với màu mặt vải chiếm nhiều pixel nhất của từng atlas và in 5 tỉ lệ đó; orchestrator báo user. Không có ngưỡng, vì user đã chọn vải này.
- [x] `grep -rnE "ui/pocket-tile(\.png|-[^d])" frontend/src` ra `0` dòng: màn Shop và màn chọn Class không còn tham chiếu `pocket-tile*.png`; `pocket-tile-dark*` của màn Battle, tên utility CSS và `data-testid` `pocket-tile` không tính. 5 file `ui/pocket-tile*.png` vẫn có trên đĩa. `assertFlatAncestors` xanh; prettier, lint, unit test và build xanh (cách test 30/12); ảnh trước / sau ở `raw-assets/review/V9/` là tùy chọn.
## [x] V2: Audio manager 3 kênh và BGM (A1, A3)
- **Subagent:** `architect` (GDD 7.1.1 viết lại mục "Web Audio SFX" thành "Âm thanh": 3 kênh, manifest, BGM, crossfade, ducking; FEATURE_MAP thêm flow "Âm thanh"), rồi `engine-dev` (`tools/`, file âm thanh), rồi `ui-dev`
- **Bị chặn bởi:** V0, V6 (màn kết quả Round phát stinger), QV4, QV5, QV14 (phần `sfx-toggle`), commit 1 của V3 (`material` trong `catalog/`, để `verify.sh` xanh)
- **Hợp đồng đã chốt (bước architect):** GDD 7.1.1 "Âm thanh" là luật của ticket này (kênh, cài đặt, manifest, định dạng, BGM theo cảnh, crossfade, stinger, ducking, thứ tự tải file). Chỗ nào dưới đây khác GDD thì theo GDD.
- **Làm gì:**
  - `engine-dev`:
    - Tải nguồn theo `audio-sources-phase-5.md` vào `raw-assets/audio/`; trước đó xác nhận câu License trên trang từng gói (tiêu chí của V0).
    - Thêm `tools/audio_report.py` và `tools/normalize_audio.py` (`soundfile`: `.wav` sang `.ogg`, mono, cắt độ dài; chỉ nguồn CC0). File vẫn không đạt cỡ QV5 thì không commit, cue đó là `SYNTH_PLACEHOLDER` và file vào danh sách "user cần cấp". `.mp3` chỉ ở kênh `music`. `audio_report.py` ghi thời lượng, kênh, peak dBFS, RMS dBFS và spectral centroid (Hz) của mỗi file.
    - Ghi file vào `frontend/public/assets/audio/{music,sfx,voice}/`, thêm dòng vào `ui/LICENSES.md` theo yêu cầu của user, và viết `tools/tests/test_audio_manifest.py`.
  - Manifest `frontend/public/assets/audio/audio-manifest.json` là chỗ duy nhất user thay file. Dạng, tập cue id cố định, luật manifest hỏng và các bước đổi file ở GDD 7.1.1 "Manifest". Client parse manifest 1 lần ở biên thành discriminated union theo `source` (`FILE` / `SYNTH_PLACEHOLDER`). V2 ghi đủ mọi cue id; cue foley chưa có file ở V2 là `SYNTH_PLACEHOLDER` tới commit 2 của V3.
  - `ui-dev`: `app/audio/` có `AudioManager` với 3 `GainNode` kênh (`music`, `sfx`, `voice`) → master → `DynamicsCompressor`.
    - Cài đặt lưu ở `localStorage` `meowmeta.audio.v1`: mỗi kênh có âm lượng `0–100` và cờ tắt, thêm cờ tắt tổng. JSON hỏng thì dùng mặc định; giá trị sai của 1 kênh thì chỉ kênh đó về mặc định.
    - `meowmeta.sfx = "off"` cũ đổi 1 lần thành cờ tắt tổng, rồi xóa khóa cũ.
    - `sfx-toggle` giữ `data-testid` và thành nút tắt tiếng tổng. Nút "Âm lượng" (`data-testid="audio-settings-open"`) mở bảng cài đặt (`data-testid="audio-settings"`, khung `frame-parchment`) có 3 thanh trượt `audio-volume-{music,sfx,voice}` và 3 nút tắt `audio-mute-{music,sfx,voice}`.
  - BGM: `menu` cho màn chọn Class và màn kết thúc, `shop`, `battle`; màn kết quả Round không có loop. Đổi cảnh thì crossfade equal-power `800ms` bằng `AudioParam`, không timer.
  - Ducking (user chốt): mỗi câu Dì Tư hiện trong `shopkeeper-bubble` gọi `duckMusicFor(2400)`: `musicDuck` xuống `0.4` trong `150ms`, giữ tới hết `2400ms`, về `1.0` trong `300ms`; câu mới thì lên lịch lại; rời Shop thì về `1.0`. V7 sau này chỉ đổi `holdMs`.
  - Stinger (user chốt): `app/round-result/` gọi `app/audio/` lúc màn kết quả hiện (`WIN` → `music.win`, `LOSS` → `music.lose`, `DRAW` không phát, mỗi trận 1 lần); màn kết thúc phát stinger rồi `music.menu` theo GDD 7.1.1 "Stinger". Câu "màn kết quả không gọi `app/audio/`" của V6 hết hiệu lực từ ticket này.
  - Route `/dev/audio` (chỉ build dev / e2e, cùng cờ với `/dev/fx`) liệt kê mọi cue trong manifest, bấm thì nghe.
  - Mở rộng ESLint `meow/audio-only-in-audio`: `new Audio(`, `HTMLAudioElement` và thẻ `<audio>` ngoài `app/audio/` bị báo lỗi.
- **File dự kiến:** `tools/audio_report.py`, `tools/tests/test_audio_manifest.py`, `tools/requirements.txt` (nếu cần), `frontend/public/assets/audio/**`, `ui/LICENSES.md`, `app/audio/*`, `app/round-result/*` và `app/run-end/**` (stinger), `app/shop/market/*` (ducking từ component `shopkeeper`), `app/shop/hud/*`, `app/arena/arena-screen/*` (nút Âm thanh trên thanh điều khiển), `app/dev/audio-preview/*` (mới), `app/i18n/strings.vi.ts`, `frontend/eslint-rules/rules/audio-only-in-audio.js` + tests, `frontend/e2e/sfx.spec.ts`, `frontend/e2e/audio.spec.ts` (mới), `docs/{GDD,FEATURE_MAP}.md`.
- **Commit:** `feat(frontend): add a three-channel audio manager with persisted volumes and crossfaded music`
Tiêu chí pass:
- [x] Pytest `test_audio_manifest.py`: manifest đúng dạng GDD 7.1.1 và đủ tập cue id cố định; mọi đường dẫn trong manifest tồn tại; định dạng và cỡ theo QV5 đã sửa (`.ogg`, hoặc `.mp3` chỉ ở kênh `music`; không kiểm mono); mọi cue `FILE` có 1 dòng `LICENSES.md` với URL và license. Danh sách cue `SYNTH_PLACEHOLDER` in ra và chép vào báo cáo.
- [x] `audio_report.py` chạy trên mọi file đã commit: peak sau `gainPermille` `≤ −1 dBFS` (exit `1` nếu vượt); file `sfx` / `voice` có spectral centroid `> 3000 Hz` được in thành danh sách "user nghe lại" và chép vào báo cáo (không làm exit `1`; user duyệt bằng tai ở `/dev/audio`).
- [x] Vitest parse `meowmeta.audio.v1`: JSON hỏng → mặc định; âm lượng `150` của 1 kênh → kênh đó về mặc định, kênh khác giữ; `meowmeta.sfx = "off"` → cờ tắt tổng bật và khóa cũ bị xóa.
- [x] Playwright: trước thao tác đầu tiên có `0` `AudioContext` và `0` `start()`. Sau click đầu tiên, BGM của cảnh hiện tại `start()` trong `≤ 1s`. Đổi thanh trượt rồi reload thì gain kênh giữ đúng giá trị. Tắt 1 kênh → `0` `start()` trên kênh đó; tắt tổng → `0` `start()` trên mọi kênh.
- [x] Crossfade Shop → Battle: spy thấy gain BGM cũ về `0` và gain BGM mới lên mức đặt, cả hai trong `800 ± 50ms`; không lúc nào có quá 2 nguồn BGM đang chạy.
- [x] Ducking: khi `shopkeeper-bubble` hiện 1 câu, spy thấy gain `musicDuck` nhắm `≤ 0.4` trong `150 ± 50ms`, và nhắm lại `1.0` ở `2400 ± 100ms` sau lúc câu hiện, xong trong `300 ± 50ms`; câu thứ 2 hiện ở `1000ms` dời mốc trả về tới `3400 ± 100ms`. Gain của kênh `music` (thanh trượt) không đổi trong lúc đó.
- [x] Stinger: sau `Ended`, `WIN` cho đúng 1 `start()` của buffer `music.win` trên kênh `music`, `LOSS` cho 1 `start()` của `music.lose`, `DRAW` cho `0`; mở rồi đóng Combat Log không thêm `start()`. Victory modal và Game Over summary hiện sau "Tiếp tục" cho 1 stinger rồi `music.menu`; reload ở màn kết thúc cho `0` stinger. Tắt tổng → `0` `start()`.
- [x] Manifest hỏng (fixture e2e thiếu 1 cue id): `0` `AudioContext`, `sfx-toggle` `disabled`, `0` console/page error, Shop vẫn thao tác được.
- [x] Đổi đường dẫn 1 cue trong manifest (fixture e2e) thì client tải đúng URL mới.
- [x] Test lint-rule: `new Audio()` ngoài `app/audio/` bị báo lỗi; tiêu chí của T6 về `AudioContext` vẫn xanh.
- [x] Test theo tầng của ticket xanh; `e2e/ui-scan.spec.ts` xanh với bảng cài đặt đang mở.
## [x] V3: Foley theo chất liệu (A2, QV6, QV7)
- **Subagent:** `architect` (`catalog/schema/common.schema.json` thêm enum `Material` gồm `METAL, CLOTH, LEATHER, PAPER, WOOD, GLASS, CERAMIC, FOOD, CAT`; `item.schema.json` (và `bag.schema.json` theo QV7) có `material` bắt buộc; `docs/API_CONTRACT.yaml` `$ref`; GDD 7.1.1 bảng foley, Phụ lục D thêm cột `material`), rồi `engine-dev` (data, validator, parser engine, file âm thanh), rồi `ui-dev`
- **Bị chặn bởi:** QV6, QV7; commit 2 cần V2. Commit 1 (data, validator, parser engine) chạy ngay sau bước hợp đồng, trước V2, vì schema đã bắt buộc `material`.
- **Hợp đồng đã chốt (bước architect):** enum `Material` và `material` bắt buộc đã có trong `catalog/schema/` cùng fixture; giá trị 84 món và 9 Túi ở GDD Phụ lục D; bảng `foleyCue` (5 `action`, `playbackRate`, gain, cue kèm) ở GDD 7.1.1 "Foley theo chất liệu". `bag.schema.json` chỉ nhận `CLOTH` / `LEATHER`.
- **Làm gì:**
  - `engine-dev`:
    - Gán `material` cho 84 món trong `items.json` và 9 Túi trong `bags.json` đúng bảng GDD Phụ lục D.
    - `validate_catalog.py` thêm 2 luật: món có tag `CAT` thì `material` là `CAT`; món có tag `FOOD` thì là `FOOD`.
    - Parser catalog của `battle-engine` đọc rồi bỏ qua `material`.
    - Thêm file foley theo `audio-sources-phase-5.md` (QV6: mỗi nhóm `2–3` biến thể; hiện `55` cue đều là `FILE`, `0` cue `SYNTH_PLACEHOLDER`) cùng dòng manifest và `LICENSES.md`.
  - `ui-dev`:
    - Chạy `npm run gen:api` và parse `material` ở `app/catalog/`.
    - Hàm thuần `foleyCue(material, action, index)` chọn biến thể `index mod n`. Ở Battle, `index` là chỉ số event trong replay; ở Shop là số thao tác foley đã phát trong Round ở phiên trang (bộ đếm riêng, không dùng chung `actionCount` của câu thoại Dì Tư).
    - Gọi cue khi nhấc, thả hợp lệ, thả sai / Snap-back và bán. Thả sai kèm `sfx.misplace`, bán kèm `sfx.coin`; `sfx.coin` cũng thay voice tổng hợp "xu rơi vào lon" của T6. Ở Battle, `AttackResolved` không trượt phát `IMPACT` theo `material` của món tấn công, qua `sfxCues`.
    - Giữ nguyên `fx.voice` ở `ItemTriggered`, nhưng phát qua low-pass `2000 Hz`.
    - Tiếng hover lồng mèo đổi sang "meo?" của kênh giọng nói (QV15), mỗi ngăn tối đa 1 lần mỗi `600ms`.
- **File dự kiến:** `catalog/schema/{common,item,bag}.schema.json`, `catalog/{items,bags}.json`, `docs/API_CONTRACT.yaml`, `engine/catalog/CatalogLoader.java` (hoặc chỗ parse món), `tools/validate_catalog.py`, `tools/tests/{test_validate_catalog,test_catalog_roster,test_audio_manifest}.py`, `frontend/public/assets/audio/sfx/**`, `audio-manifest.json`, `ui/LICENSES.md`, `app/api/generated/api-contract.ts`, `app/catalog/*`, `app/audio/{foley,sfx-cues}.ts`, `app/shop/interaction/*`, `app/shop/market/market-cage*`, `frontend/e2e/sfx.spec.ts`, `docs/GDD.md`.
- **Commit:**
  1. `feat(catalog): give every item a material for foley`
  2. `feat(frontend): play material foley on pick up, drop, sell and hit`
Tiêu chí pass:
- [x] Validator và pytest: 84 món và 9 Túi có `material` đúng bảng GDD Phụ lục D (test so từng mã). Bỏ `material` của 1 món → đỏ; món `CAT` mang `METAL` → đỏ; món `FOOD` mang `CAT` → đỏ; Túi mang `METAL` → đỏ (schema).
- [x] `git diff --stat` thư mục `golden/` rỗng; 6 property `jqwik` xanh.
- [x] Vitest `foleyCue`: nhóm 3 biến thể, `index 0, 1, 2, 3` → biến thể `0, 1, 2, 0`; nhóm 2 biến thể → `0, 1, 0, 1`; 5 `action` ra đúng nhóm, `playbackRate` và gain của bảng GDD. Cùng replay chạy 2 lần cho cùng danh sách `(tick, file)`.
- [x] Playwright: nhấc, thả hợp lệ, thả sai và bán mỗi thao tác cho đúng 1 `start()` trên kênh `sfx` có buffer giải mã từ file foley của chất liệu món đó. (Sửa ở bước hợp đồng: bản trước đòi "đúng 1 `start()` trên kênh `sfx`", mâu thuẫn với QV6 và T6b.) Ngoài ra thả sai có thêm đúng 1 `start()` của `sfx.misplace`, bán có thêm đúng 1 của `sfx.coin`, và `fx.voice` của T6b ở Mua / thả hợp lệ vẫn phát, đi qua 1 `BiquadFilterNode` `lowpass` `2000 Hz`. Hover 1 ngăn lồng 5 lần trong `1s` cho `≤ 2` `start()` trên kênh `voice`.
- [x] Replay `4x` của 1 trận Round 18: `≤ 6` voice khởi phát mỗi frame, không `longtask > 50ms`. Tắt tổng → `0` `start()`.
- [x] `./scripts/verify.sh < /dev/null` exit 0; Playwright F-02, F-03, F-05, F-06 xanh, `0` console/page error.
## [x] V7: Hội thoại Dì Tư gõ chữ, voice blip, câu thoại JSON (S3, QV13, QV14, QV19)
- **Subagent:** `architect` (GDD 7.1.1 "Dì Tư Mèo": typewriter, blip, ducking, file JSON, event `LOST_LAST`), rồi `ui-dev`
- **Bị chặn bởi:** V3, QV13, QV14, QV19
- **Làm gì:**
  - Chuyển câu thoại từ `shopkeeper-lines.ts` sang `app/i18n/shopkeeper-lines.vi.json`, khóa theo `lineKey`. File được import lúc build (không fetch) và parse ở biên thành kiểu suy ra từ union `ShopkeeperEvent`. Các event user nêu (vào Shop, mua, hết tiền, Bày lại, thua trận trước) đã có `lineKey`, thêm `LOST_LAST`.
  - Typewriter `30` ký tự mỗi giây, đếm theo grapheme (`Intl.Segmenter`, để dấu tiếng Việt không bị tách), chạy bằng timer của Shop. Thời gian giữ bong bóng = thời gian gõ + `2400ms`.
  - `pointerdown` ở bất kỳ đâu trên màn Shop hiện hết câu đang gõ ngay, và thao tác đó vẫn chạy bình thường (QV13). `2400ms` giữ bong bóng tính từ lúc câu hiện hết. Reduced-motion hiện cả câu ngay và phát 1 blip.
  - Blip "meo" trên kênh `voice`, cứ 3 grapheme không phải khoảng trắng thì 1 blip, tối đa `10` blip mỗi giây. Blip phát `80ms` đầu của buffer `voice.cageMeow`, `playbackRate` theo chỉ số blip (tất định, công thức ở GDD 7.1.1 "Gõ chữ và blip"); không thêm cue hay file vào manifest, không có câu nói thu âm (QV15). Tắt kênh `voice` hoặc tắt tổng thì `0` blip, chữ vẫn gõ (QV14).
  - Ducking (chốt 30/12, thay luật giữ cố định `2400ms` của V2; GDD 7.1.1 "Ducking"): lúc câu hiện gọi `duckMusicFor(thời gian gõ)`; câu hiện hết sớm vì `pointerdown` thì nhả ngay như lúc rời cảnh `SHOP`. Nhạc về mức đặt trong `300ms` kể từ lúc câu gõ xong; mức `0.4 ×`, ramp `150ms` / `300ms` giữ nguyên. Reduced-motion (thời gian gõ `0`) không duck.
- **File dự kiến:** `app/i18n/shopkeeper-lines.vi.json` (mới), `app/shop/market/{shopkeeper,shopkeeper-lines}.ts` (xóa hoặc thay `shopkeeper-lines.ts`), component `shopkeeper`, `app/shop/market/typewriter.ts` (mới), `app/audio/*`, `frontend/e2e/market.spec.ts`, `docs/GDD.md`.
- **Commit:** `feat(frontend): type shopkeeper lines with meow blips and duck the music while she talks`
Tiêu chí pass:
- [x] Vitest: tập khóa của JSON bằng đúng tập `ShopkeeperEvent`; mỗi khóa `≥ 2` câu; các câu bắt buộc của GDD có mặt. Thiếu 1 khóa → test đỏ.
- [x] Vitest typewriter: sau `1000ms` hiện đúng `30` grapheme; chuỗi "Hết tiền rồi hả con?" không bao giờ hiện nửa chữ có dấu.
- [x] Playwright: câu `n` grapheme gõ xong trong `n / 30 s ± 100ms`. `pointerdown` vào 1 món giữa lúc gõ thì câu hiện hết trong cùng frame và món được nhấc. `elementFromPoint` ở tâm bong bóng trả phần tử bên dưới.
- [x] Blip: `≤ 10` `start()` mỗi giây trên kênh `voice`. Tắt kênh `voice` → `0` blip mà chữ vẫn gõ. Tắt tổng → `0`.
- [x] Ducking: trong lúc gõ, spy thấy gain `music` nhắm `≤ 0.4 ×` mức đặt; sau khi hết câu `300ms` thì nhắm lại đúng mức đặt.
- [x] Thua 1 trận (fixture) rồi mở sạp → `data-mood="sad"` với câu của `LOST_LAST`. Tiêu chí mood của T4b vẫn xanh.
- [x] Prettier, lint, unit test và build xanh (cách test 30/12); `e2e/market.spec.ts` và `e2e/audio.spec.ts` (mốc `2400ms` của bong bóng và của ducking đổi) chạy 1 lần ở cuối phiên dev; clip ở `raw-assets/review/V7/` là tùy chọn.
## [x] V5: Đòn đánh và buff nhìn thấy được (QV11)
- **Subagent:** `architect` (GDD 7.1 "Game Feel Battle", "Canvas VFX theo hệ", "fx theo từng món": vết đập ở thanh máu, vòng sáng buff, số đo tối thiểu), rồi `ui-dev`
- **Bị chặn bởi:** QV11. V0 để sau: số đo "trước" do orchestrator chụp ở `raw-assets/review/V0/`; đã đo tối đa `288–907` pixel đục mỗi frame trên localhost. Luật và số đo tối thiểu ở GDD 7.1 "Đòn nhìn thấy được".
- **Làm gì:**
  - Tìm nguyên nhân gốc trước khi sửa: vì sao mỗi frame chỉ có `288–907` pixel đục (cỡ hạt, tỉ lệ `size`, thời lượng, điểm neo, độ đục). Ghi nguyên nhân kèm `file:dòng` vào `docs/tickets/bugs-phase-5.md` với ID kế tiếp.
  - Sửa theo QV11 ở `app/arena/vfx/` và `app/arena/fx/`. Mọi thứ vẫn là hàm thuần của `(tick, ms)`, tính bằng `computed()` / painter của scheduler (N3, R4).
  - Đòn có `DAMAGE` kết thúc bằng vết đập trên thanh máu của `targetSide`. Buff `GAIN_STATUS` lên bản thân hiện vòng sáng ở panel của mình.
- **File dự kiến:** `app/arena/vfx/*`, `app/arena/fx/battle-fx.ts`, `app/arena/arena-screen/*`, `frontend/e2e/vfx.spec.ts`, `docs/GDD.md`, `docs/tickets/bugs-phase-5.md`.
- **Commit:** `fix(frontend): make item strikes and buffs readable on the battle screen`
Tiêu chí pass:
- [x] `bugs-phase-5.md` có nguyên nhân gốc kèm `file:dòng`.
- [x] Playwright ở `1x`, không reduced-motion (đếm pixel đục của Canvas cộng lớp FX DOM trên ảnh chụp từng frame):
  - Trong 3 tick sau `AttackResolved` của `Chổi Lông Gà`, vùng thanh máu đối thủ có `≥ 1500` pixel đục và cả màn có đỉnh `≥ 4000` pixel đục (mốc "trước" `288–907`).
  - Với `Dép Tổ Ong`, cùng 2 ngưỡng.
  - Buff `GAIN_STATUS` lên bản thân cho `≥ 1500` pixel đục trong panel của mình.
- [x] Không frame nào không có Crit flash có quá `230 400` pixel đục (`25%` của `1280×720`), để hiệu ứng không che Balo; frame có Crit flash được miễn (QW9, cách (a)). (QA: `e2e/vfx.spec.ts` mới kiểm trần này trong 3 cửa sổ quan sát. W1 cài trần thành luật và kiểm trên mọi tick của replay; ô này tick cùng tiêu chí đó của W1.)
- [x] Giữ ngân sách T6 / T6b: `≤ 256` hạt, `≤ 24` node FX, không `longtask > 50ms` ở `4x`. Skip → tổng alpha Canvas `0`. Reduced-motion → `0` hạt và `0` node FX bay.
- [x] Test theo tầng của ticket xanh; Playwright F-06 xanh; có clip ở `raw-assets/review/V5/` gửi user duyệt.
## [x] V6: Màn kết quả Round và màn kết thúc có cúp, tim (S1, QV12)
- **Subagent:** `architect` (STATECHART 5 thêm `RoundResult`, dời `ReadRun`; GDD 7.1 "Màn kết quả Round", "Màn kết thúc"; FEATURE_MAP F-06, F-08, F-09, F-10 và flow "Kết quả Round"), rồi `engine-dev` (`tools/`), rồi `ui-dev`
- **Bị chặn bởi:** V5, QV12. Không chờ V2 (để sau): V6 không có stinger và tiếng mèo, chỉ hình và chữ (GDD 7.1 "Màn kết quả Round").
- **Làm gì:**
  - `engine-dev`: `tools/build_ui_kit.py` vẽ:
    - `ui/round/heart-{full,crack-1,crack-2,broken}.png` (`48×48`) và `ui/round/trophy-{empty,full}.png` (`48×48`);
    - `ui/round/banner-{win,lose,draw}.png` (3-slice, dạng băng rôn).
  - `ui-dev`: `app/round-result/` (ngoài `app/arena/`, nên được dùng CSS keyframes và `element.animate()`). Hàm thuần `roundResultView(replay, run)` trả:
    - `outcome`, số Cúp trước / sau, số Tim trước / sau, lấy từ `outcome`, `trophyDelta`, `heartsRemaining` của `BattleReplay`;
    - `incomeGold = base + interest + streak` lấy từ `economy.lastIncome`, không có khi `phase ENDED`;
    - phần Survival: hàng cúp hiện tối đa 10, thêm `+{trophies − 10}`.
  - Hàng 10 cúp có nhãn "Cúp", hàng 5 tim có nhãn "Tim". Thua thì tim vỡ qua 4 khung `steps(4)` và số Tim giảm; thắng thì cúp bay vào bộ đếm. Hiện "+{incomeGold}g" với xu bay như Phase 4.5.
  - `pointerdown` hoặc `keydown` nhảy tới trạng thái cuối. "Tiếp tục" (`data-testid="round-result-continue"`) và "Nhật ký trận" (`data-testid="round-result-log"`) theo QV12. Không stinger, không tiếng mèo Class: màn kết quả không gọi `app/audio/` (chờ V2, để sau).
  - `incomeGold` chỉ có khi `phase` sau trận là `SHOP` hoặc `SUBCLASS_SELECT`; `VICTORY_CHOICE` chưa cộng thu nhập nên cũng không có (GDD 1.1, 7.1).
  - Victory và Game Over diễn cùng hàng cúp và tim.
- **File dự kiến:** `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `ui/round/*`, `ui/LICENSES.md`, `app/round-result/*` (mới), `app/run-end/**`, `app/arena/arena-screen/*` (chuyển sang `RoundResult`), `app/i18n/strings.vi.ts`, `frontend/e2e/{full-run,round-result}.spec.ts`, `docs/{GDD,STATECHART,FEATURE_MAP}.md`.
- **Commit:** `feat(frontend): add the round result screen with trophy and heart animations`
Tiêu chí pass:
- [x] `test_ui_kit.py` xanh cho mọi file `ui/round/*`.
- [x] Vitest `roundResultView`: bảng ca `WIN` / `LOSS` / `DRAW` × `IN_PROGRESS` / `SURVIVAL` / `ENDED` ra đúng số Cúp, số Tim và `incomeGold`; không có `incomeGold` khi `phase ENDED` hoặc `VICTORY_CHOICE`.
- [x] Playwright: sau `Ended`, `round-result` hiện trong `≤ 500ms`, có 10 ô cúp và 5 ô tim. Thua thì `data-hearts` giảm `1`; thắng thì `data-trophies` tăng `1`. Dòng vàng bằng tổng `economy.lastIncome` của `GET /api/runs/{runId}`.
- [x] Click giữa hoạt ảnh → `document.getAnimations()` của màn rỗng trong frame kế và hiện trạng thái cuối. "Tiếp tục" đi đúng nhánh `RunCheck` (Shop, modal Subclass, Victory choice, Victory, Game Over). (QA: nhánh Victory choice chưa có fixture thắng ở 9 Cúp. W5 thêm fixture đó; ô này tick cùng tiêu chí đó của W5.)
- [x] Reload khi đang ở màn kết quả thì vào đúng màn theo `RunCheck`, không kẹt.
- Tiêu chí stinger (thắng → 1 `start()` trên kênh `music`, Hòa → `0`) nằm ở V2 (trong Phase 5 theo QV1 đã sửa); từ V2 màn kết quả gọi `app/audio/` để phát stinger.
- [x] Reduced-motion: hiện ngay trạng thái cuối, `0` animation sau `1s`.
- [x] Playwright F-06, F-08, F-09, F-10, F-12 xanh, `0` console/page error; có clip ở `raw-assets/review/V6/`.
## [x] V8: Màn chọn Class mới (S2, QV18)
- **Subagent:** `architect` (GDD 7.1.1 "Màn chọn Class"; FEATURE_MAP F-01), rồi `ui-dev`
- **Bị chặn bởi:** V6, QV18
- **Làm gì:**
  - Màn user dựng ở commit `abba7ec` (nền tiêu đề, 4 băng rôn, "Đổi Mèo", "VÀO CHỢ NGAY!", khung đồ khởi đầu, thẻ tác giả) là màn mới và giữ nguyên thiết kế (QV18, user chốt 30/12); W5 đã chỉnh lại màn đó. V8 không đổi bố cục, ảnh hay câu chữ nào của màn.
  - Hàm thuần `classCardView(catalog, classCode)` cấp mọi thứ màn này hiện về 1 Class: tên Class, Túi Class kèm dòng hiệu ứng, từng món `starterItems` kèm sprite và tên `vi`, và mọi con số. Tên Class, tên Túi, tên món khởi đầu và con số không được viết cứng dưới `app/class-select/` hay trong `strings.vi.ts`.
  - Phím `←` / `→` và nút "Đổi Mèo" (`switch-hero-button`) đổi Class đang xem theo thứ tự 4 băng rôn và quay vòng (`←` lùi, `→` và "Đổi Mèo" tiến); đổi Class gửi `0` request. "VÀO CHỢ NGAY!" (`play-now-button`) gửi đúng 1 `POST /api/runs` với Class đang xem. Bấm 1 băng rôn chỉ đổi Class đang xem, `0` request (QW5, user chốt 30/12, commit `73f40c5`; bản trước ghi "vẫn tạo Run"). Giữ mọi `data-testid` hiện có; BGM `menu` của V2 không đổi.
- **File dự kiến:** `app/class-select/*`, `app/i18n/strings.vi.ts`, `tools/build_ui_kit.py` + `tools/tests/test_ui_kit.py` (nếu có asset mới), `frontend/e2e/*.spec.ts` (F-01), `docs/{GDD,FEATURE_MAP}.md`.
- **Commit:** `feat(frontend): read class select data from the catalog and switch class with arrow keys`
Tiêu chí pass:
- [x] Vitest `classCardView(catalog, classCode)` cho cả 4 Class khớp `classes.json`, `bags.json`, `rules.json`. Grep tên `vi` của 4 Class, của Túi Class và của món khởi đầu trong `app/class-select/` (trừ file test) và trong `app/i18n/strings.vi.ts` ra `0` dòng.
- [x] Playwright: phím `→` 4 lần đi qua đủ 4 Class rồi quay về Class đầu; phím `←` và "Đổi Mèo" cũng quay vòng. Đổi Class gửi `0` request; "VÀO CHỢ NGAY!" gửi đúng 1 `POST /api/runs` với `classCode` đang xem; bấm 1 băng rôn vẫn tạo Run với Class của băng đó.
- [x] `e2e/ui-scan.spec.ts` đã quét màn chọn Class từ W5 và vẫn xanh ở `1280×720` và `1920×1080`.
- [x] Playwright F-01 xanh, `0` console/page error. Prettier, lint, unit test và build xanh (cách test 30/12); ảnh ở `raw-assets/review/V8/` là tùy chọn.
### Cổng lô V
- [x] `./scripts/verify.sh --full < /dev/null` exit 0; cả bộ e2e xanh 3 lượt liên tiếp. (User chốt 30/12: e2e chạy lâu và tốn credit, 1 lượt xanh là đủ, không cần 3 lượt. Bằng chứng trên `2d3fbb2`: `verify.sh --full` exit `0`; cả bộ e2e `275` passed, `0` failed, `0` skipped trong `868s`, log `/tmp/e2e/gate-run1.log` (trong `275` có 1 test `test.fail()` của QW9: lỗi đã biết, được đếm là pass). Lượt 2 có 1 lỗi không do code: máy vào `Clamshell Sleep` lúc `11:38:37`, trang mất kết nối dev server lúc `11:38:32` nên không gửi `POST /battles`.) Lượt cuối 30/12 trên `912868d`: `verify.sh --full` exit `0` (`.verify/orch/verify-last.log`); cả bộ e2e 1 lượt `283` passed, `1` failed trong `969s` (`/tmp/e2e/gate-last.log`). Lỗi duy nhất là `economy.spec.ts:105` ("no CHAOS run lost 3 battles in a row"): test dựa vào đối thủ do ghép trận chọn, file không đổi từ `66a2fda`, chạy riêng lại thì pass (`/tmp/e2e/gate-last-economy.log`).
- [x] Danh sách cue `SYNTH_PLACEHOLDER` còn lại (có thể rỗng) đã gửi user, kèm danh sách file user cần cấp và lời ghi rõ đó là âm tạm. (Còn `0` cue tạm: `55` cue đều là file CC0; user không phải cấp file nào.)
- [x] Playwright F-13 xanh, `0` console/page error; `e2e/audio.spec.ts` và `e2e/sfx.spec.ts` xanh.
- [ ] User duyệt các clip của V4, V5, V6 và nghe duyệt âm thanh ở `/dev/audio`. Clip và ảnh của V7, V8, V9 là tùy chọn (user chốt 30/12).
## Lô W: hiệu ứng trận v2, bậc Rarity và độ dễ đọc của UI
Trạng thái: **bước hợp đồng xong, chưa commit** (phiên architect không có shell; danh sách file ở `docs/tickets/HANDOFF.md`). Nguồn: `docs/tickets/ui-audit-phase-5.md` (27 phát hiện W-01 → W-27, 5 đề xuất hiệu ứng P-01 → P-05, bảng bậc Rarity B.3). Ảnh và số đo "trước" ở `raw-assets/review/W0/`.

Yêu cầu của user: hiệu ứng trông rẻ tiền, nêu rõ lớp phủ Cooldown của món, hiệu ứng đòn trúng và hiệu ứng mất Máu; muốn cảm giác 3D đẹp nếu làm được; món Rarity cao có hiệu ứng riêng sắc nét; món nào cũng có hiệu ứng riêng; rà toàn bộ UI theo khuyến nghị thiết kế game UI rồi sửa. Yêu cầu này là lời duyệt của user để thêm lô W vào Phase 5 và sửa GDD 7.1 / 7.1.1.

Quyết định của orchestrator:
- **"3D" nằm trong ranh giới Phase 5:** CSS 3D transform và đúng 1 Canvas 2D của màn Battle, không WebGL. WebGL đổi ranh giới của ROADMAP, nên là câu hỏi mở QW7, mặc định "không".
- **Trong lô:**
  - **W1** hiệu ứng trận v2: P-01 Cooldown, P-02 món kích hoạt, P-03 va chạm, P-04 mất Máu và số damage, P-05 phản hồi status. Phủ W-01, W-02, W-06.
  - **W2** bậc Rarity và chữ ký từng món: bảng B.3 và W-27. Trong lưới Balo, lúc nghỉ, giữ viền `#c0cbdc` của user và luật GDD "món trong lưới không có khung Rarity": không đổi màu viền, không ký hiệu Rarity trên món. Bậc cao chỉ có hiệu ứng không phải khung, đặt trên phần tử lá vẽ sprite (R1, R3).
  - **W3** dễ đọc ở Battle: W-04, W-05, W-07.
  - **W4** dễ đọc ở Shop: W-08, W-09, W-11, W-12, W-13, W-14, W-15.
  - **W5** các màn còn lại: W-17, W-19, W-20, W-21, W-22, W-23, W-24, và phần của W-25 không cần duyệt (số, giá, nút chính lên `20px`).
- **Ngoài lô:** các câu hỏi mở QW1–QW8 dưới đây, mặc định "không làm" tới khi user trả lời. W-10 (sạp không ghi tên món) giữ như cũ theo chính audit.

Bước hợp đồng (architect, 1 lần cho cả lô):
- GDD 7.1: "Tọa độ face-off", "Ô Túi ở Battle", "Hình lớp phủ Cooldown", "Hiệu ứng trận v2", "Món kích hoạt", "Đòn nhìn thấy được" (gồm "Va chạm", "Ngân sách diện tích", "Ngân sách hạt"), "Mất Máu", "Status", "Chữ ký từng món", "Bậc Rarity khi kích hoạt", "Màn kết quả Round", "Màn kết thúc", "Công thức", "Cỡ đọc được trên sạp", "Lớp tối sau lưới", nhãn bảng phấn. Chỗ nào thay luật của V5 hay Phase 4.5 đều ghi "thay" ngay tại chỗ.
- GDD 7.1.1: "Cỡ chữ", "Sprite trên lưới", UI kit, R6, thứ tự lớp màn Battle, "Bậc Rarity lúc nghỉ", `prefers-reduced-motion`, "Tooltip", "Màn chọn Class".
- FEATURE_MAP: F-01, F-02, F-05, F-06, F-08, F-12 (không thêm flow). ROADMAP: Output Phase 5.
- Không đổi `catalog/`, `catalog/schema/`, `docs/API_CONTRACT.yaml`, `docs/STATECHART.md`. Không đổi D1–D5, A1–A3, N1–N3, R1–R6. Mọi thứ trong `app/arena/` vẫn là hàm thuần của frame `BattleReplayScheduler`. Ngân sách `24` node FX DOM, `256` hạt Canvas và trần `230 400` pixel đục mỗi frame giữ nguyên.

Chỗ GDD chốt khác audit (dev làm theo GDD, không theo audit):
- **Cột "Nghỉ: Balo" của B.3:** bỏ ký hiệu Rarity ở góc món và viền nhấp màu (QW3). Bỏ cả "bóng cứng `2px ↔ 3px`": ở Battle độ dài bóng là tín hiệu "sắp bắn" của P-01, và ở Shop `filter` của phần tử lá phải giữ đúng 4 `drop-shadow` (tiêu chí của U2). Thay bằng vệt lóe và đốm.
- **Hiệu ứng nghỉ ở Battle** chạy theo đồng hồ scheduler (`data-rest-step`), không phải CSS theo thời gian thực như audit đề xuất, để giữ N3 không ngoại lệ.
- **Số hạt:** cột "Hạt tối đa" (`14–64`) của B.3 nhỏ hơn tổng hạt nền của P-02 và P-03, nên GDD dùng trần `51` / `57` hạt mỗi lần kích hoạt. Mảnh vỡ tính theo cấp đòn (P-03), bậc `EPIC` trở lên cộng thêm 4. Số vòng sóng là `s + r`. Mẫu tia theo `hash(code) mod 4` cho mọi bậc (B.3 ghi "`COMMON` lõi 4 tia").
- **Viền `#000000` của sprite** không thuộc Endesga 32: bản sao sprite vẽ lên Canvas đổi nó thành `#181425`. Thiếu bước này thì tiêu chí "mọi pixel Canvas thuộc Endesga 32" của P-03 không đạt.
- **P-01 ở ô `32px`:** dải `1 + 2 + 1`. Phần ngắn hạn của W-03 ("giữ cỡ của ô `64px`") không làm; W-03 là QW2.
- **`ui/fx-projectile.png` và `ui/fx-impact.png`** không còn được vẽ: đạn tới sau va chạm sẽ lặp lại lỗi W-02. 2 file giữ nguyên tới QW8.
- **W-21:** logo dùng `28px` và `transform: scale(3)`, không vẽ ảnh, không thêm ngoại lệ cỡ chữ.
- **W-08:** ký hiệu `24×24` và thẻ giá cao `24px` cần asset vẽ lại, nên W4 có `engine-dev`.
- **`UNIQUE`:** lớp "màu Class" của B.3 bỏ, vì catalog không có màu Class. `UNIQUE` dùng `fx.color` và sọc `#2ce8f5`.

### Câu hỏi mở cho user (QW)
Đặt tên `QW…` để không lẫn với quyết định khóa D1–D5 của GDD. Mặc định của mọi câu là **không làm** trong Phase 5. Không ticket nào của lô W chờ các câu này.
- [ ] **QW1 — Phóng `1.5×` ở `1920×1080` (audit D1, W-26):** cho phép `k = 1.5` ở đúng `1920×1080` (ô `96px`, pixel không đều `1–2px`), hoặc thiết kế lại khung gốc. Chạm QU2 (chỉ phóng theo bội số nguyên). Mặc định: không làm, khung giữ `k = 1`.
- [ ] **QW2 — Bố cục Battle giữ ô `64px` (audit D2, W-03):** vùng Balo `576px`, dời nhân vật, vẽ lại `arena-bg`. Chạm Q5 (a), tọa độ U5 và `arena-bg` do user vẽ. Mặc định: không làm, Balo rộng hơn 7 cột vẫn lùi về `32px`.
- [ ] **QW3 — Ký hiệu Rarity hoặc viền nhấp màu trên món trong lưới (audit D3):** chạm luật "món trong lưới không có khung Rarity" và viền `#c0cbdc` user chọn ở U2. Mặc định: không làm; W2 chỉ dùng vệt lóe và đốm.
- [ ] **QW4 — Chữ thân và Tooltip lên `20px` (audit D4, phần còn lại của W-25):** chạm vai trò 3 cỡ chữ user chốt ở U4. Mặc định: không làm, giữ `16px`.
- [x] **QW5 — Bấm băng rôn chỉ xem trước, CTA mới tạo Run (audit D5, W-16):** đổi luồng chọn Class của FEATURE_MAP F-01 và các spec e2e đang bấm băng rôn để vào ván. User chốt 30/12: làm (user báo "bấm vào class nó nhảy thẳng vào trận"). Commit `73f40c5`.
- [ ] **QW6 — Thẻ tác giả thành 1 dòng link (W-18):** user chủ động thêm thẻ này ở commit `abba7ec`. Mặc định: không làm, giữ thẻ.
- [ ] **QW7 — WebGL cho hiệu ứng 3D thật:** đổi ranh giới kỹ thuật của ROADMAP Phase 5 ("không WebGL") và thêm 1 đường render khó kiểm bằng Playwright. Mặc định: không.
- [ ] **QW8 — Xóa `ui/fx-projectile.png` và `ui/fx-impact.png`:** sau W1 không code nào vẽ 2 file này. Xóa asset cần user duyệt. Mặc định: không xóa.
- [x] **QW9 — Crit flash và trần `230 400` pixel đục mỗi frame:** Crit flash là luật Phase 4 (GDD 7.1 "Số damage và dấu hiệu"), sáng `209 920` pixel trong tick trúng đòn; cộng với hiệu ứng lô W thì frame đó đạt `282 868`, vượt trần của V5 / W1. Hai cách: (a) GDD ghi trần chỉ áp cho hạt, dấu, bóng món và số, Crit flash là ngoại lệ dài 1–2 tick; (b) thu nhỏ Crit flash (ví dụ chỉ viền màn hoặc chỉ nửa sân bị đánh) để mọi frame dưới trần. Mặc định đề xuất: (a), vì Crit flash là chủ ý và chỉ kéo dài `≤ 200ms`. **Orchestrator áp dụng mặc định (a) 30/12, user đảo lại được:** trần áp cho hạt, dấu, bóng món và số; Crit flash là ngoại lệ duy nhất, dài tối đa 2 tick (GDD 7.1 "Ngân sách diện tích"). Ô trần pixel đục của W1 và V5 đã viết lại theo đó, chưa tick cho tới khi test ở `e2e/vfx.spec.ts` xanh mà không còn `test.fail()`.

### Quy trình lô W
Dùng nguyên "Quy trình lô V" cho giới hạn cứng (`alarm 180` / `600` / `1500`, log ghi ra file), test theo tầng, stack, giới hạn sửa 2 lượt, cách giao việc cho subagent và việc cập nhật `docs/tickets/HANDOFF.md` sau mỗi ticket. Riêng lô W:
- **Gom phiên:** architect đã chạy 1 lần. 3 phiên dev nối tiếp, sau V2 và V3: **PW1** = W1 + W2 (hiệu ứng trận), **PW2** = W3 + W4 (Battle, Shop), **PW3** = W5 (các màn còn lại). Mỗi ticket 1 commit. Ticket có `engine-dev` thì `engine-dev` vẽ asset và cho `tools/tests/test_ui_kit.py` xanh trước, `ui-dev` nối CSS sau, cùng 1 commit của ticket.
- **Xóa trước khi thêm:** mỗi ticket bỏ code bị thay (đường cong lunge cũ, thanh HP trễ 6 tick, vết đập `t + 2`, vòng sáng Buff, phần vẽ `fx-projectile` / `fx-impact`, 2 ô "CÚP" / "TIM", 3 chip) trong cùng commit.
- **Ảnh và clip duyệt:** viewport `1280×720`, `reducedMotion: 'no-preference'`, lưu ở `raw-assets/review/<ticket>/` (`W1/` … `W5/`). W1 và W2 quay video ở `1x` và `4x` trên cùng golden mà W0 đã quay (`tech-vs-chaos`, `zero-day-vs-supreme-gigachad`). W3, W4, W5 chụp ảnh trước / sau cùng cảnh với W0. Không dừng chờ duyệt giữa các phiên.
- **Điểm dừng hỏi user:** như lô V, thêm: cần đổi `catalog/` hoặc schema; cần WebGL; cần xóa asset (QW8); bất kỳ việc nào thuộc QW1–QW6; ngưỡng tương phản hoặc pixel đục của ticket không đạt sau 2 lượt sửa (không tự hạ ngưỡng).

## [x] W1: Hiệu ứng trận v2 (P-01 → P-05; W-01, W-02, W-06)
- **Subagent:** `architect` (GDD 7.1 "Hình lớp phủ Cooldown", "Hiệu ứng trận v2", "Món kích hoạt", "Va chạm", "Mất Máu", "Status", "Ngân sách diện tích", "Ngân sách hạt"; đã xong), rồi `ui-dev`
- **Bị chặn bởi:** V3 (commit 2). `ui-dev` đang sửa `app/audio/` và cue `IMPACT` của `sfxCues`; W1 không đổi tick phát cue.
- **Làm gì:**
  - Xóa trước: `LUNGE_CURVE` `0, −4, +12, 0` và cú nảy trong `replay/fx-curves.ts`, thanh HP trễ "lớn nhất trong 6 tick", vết đập `t + 2 .. t + 4`, vòng sáng Buff, phần vẽ `ui/fx-projectile.png` và `ui/fx-impact.png` (giữ 2 file), `item-flash` chỉ cho món status.
  - P-01: dải mép nạp `5px` (`4px` ở ô `32px`), màu `#2ce8f5` khi món bị đóng băng; không thêm node.
  - P-02: hàm thuần `strikePose(age, delivery)` theo bảng GDD; bóng món bay ở tick `t − 1` và đứng ở thanh máu ở tick `t`; dư ảnh; hạt miệng món; bản sao sprite cho Canvas (alpha `0` / `255`, `#000000` thành `#181425`) dựng trong `app/arena/vfx/`.
  - P-03: `marksAt` vẽ lõi, tia, vòng sóng 3 lớp màu đúng tick `t`; mảnh vỡ cắt từ sprite; tư thế nhân vật Class bị đánh; cấp đòn theo `traumaPermille`. Mẫu tia và `r` của W2 chưa có: W1 dùng mẫu 8 tia và `r = 0`.
  - P-04: hàm thuần `drainHpAt`; `hero-hp-drain` trắng rồi `#fee761`; rung khung thanh; 4 hạt mép cắt; số damage sinh tại mép cắt, cỡ nền `×1.0 / 1.4 / 1.8`, bật `×1.3`.
  - P-05: `data-pop` 3 tick, icon bay từ món nguồn, cột sáng 3 elip, viền Debuff `data-debuff-flash`, số `StatusTicked` cạnh icon, event tick `0` vẽ ở tick `3 .. 5`.
  - Ngân sách: `maxOpaquePx` cho từng loại node, dấu, hạt; bỏ phần tử theo thứ tự GDD khi vượt `230 400` pixel đục hoặc `256` hạt.
  - Lỗ hổng QA của V5: kiểm trần `230 400` trên mọi tick của replay, không chỉ trong 3 cửa sổ quan sát.
- **File dự kiến:** `app/arena/replay/fx-curves.ts`, `app/arena/arena-backpack/*`, `app/arena/arena-screen/*`, `app/arena/hero-panel/*`, `app/arena/status-row/*`, `app/arena/fx/battle-fx.ts`, `app/arena/fx/damage-numbers/*`, `app/arena/vfx/{vfx-frame,vfx-canvas,particle,fx-presets,endesga32}.ts`, `app/arena/vfx/sprite-copy.ts` (mới), `frontend/src/styles.css`, `frontend/e2e/{vfx,game-feel}.spec.ts`, `frontend/e2e/support/opaque-probe.ts`.
- **Commit:** `feat(frontend): rebuild battle strike, impact, health-loss and status feedback around the trigger tick`

Tiêu chí pass:
- [x] Vitest `strikePose`: đủ 6 mốc `age −3 .. 2` × 3 `delivery` đúng bảng GDD; ngoài khoảng trả `none`; 2 lần kích hoạt cách nhau 2 tick chọn đúng lần theo luật `|age|`.
- [x] Playwright ở ô `64px`, `1x`: cột pixel giữa ô tại mép nạp có lần lượt `#ffffff` × 1, `#fee761` × 3, `#181425` × 1 (ô `32px`: `1`, `2`, `1`); ở 2 tick trước mỗi `ItemTriggered` của món, `arena-item-sprite` có `translate` y `−2px` rồi `−4px`; trong khoảng `ItemFrozen`, phần thân của dải là `#2ce8f5`.
- [x] Playwright: ở tick `t` của 1 `AttackResolved` không trượt, tâm `fx-ghost` cách tâm thanh Máu đích `≤ 8px`, và chữ `hero-hp` đổi đúng tick đó, không sớm hơn.
- [x] Vitest `marksAt`: ở tuổi `0 .. 3` có đủ 3 màu của "3 lớp màu" (thân `#ffffff` và thân `#181425` dùng màu thay thế của GDD), tuổi `4` rỗng khi có 1 vòng sóng; đòn cấp nhẹ có `0` vòng, cấp vừa có `1`; mảnh vỡ `6 / 10 / 16` theo cấp đòn.
- [x] Playwright (`e2e/support/opaque-probe.ts`): trong `t .. t + 3` vùng thanh Máu nới `48px` có frame `≥ 3000` pixel đục; cả màn có đỉnh `≥ 4000`; 1 cột sáng Buff cho `≥ 1500` trong Hero panel; mọi pixel Canvas thuộc Endesga 32 với alpha `0` hoặc `255`.
- [x] Vitest `drainHpAt`: không tăng giữa 2 event làm đổi Máu, bằng Máu thật ở `t + 7` và ở Ended. Playwright: `hero-hp-drain[data-value]` có `≥ 3` giá trị khác nhau trong `t + 4 .. t + 7`; màu đoạn trễ so với màu thanh `≥ 3:1`; ở tick sinh, tâm số damage cách mép cắt của thanh `≤ 24px`.
- [x] Playwright: sau `StatusChanged` có `delta > 0`, `status-icon` mang `data-pop` đúng 3 tick, và điểm đầu của `fx-buff-icon` cách tâm món nguồn `≤ 32px`; Debuff cho `data-debuff-flash` đúng 2 tick. Vitest: event tick `0` cho dấu ở tick `3 .. 5`.
- [x] Trần pixel đục trên mọi tick (lỗ hổng V5): không frame nào không có Crit flash quá `230 400` pixel đục; frame có Crit flash được miễn (QW9, cách (a); GDD 7.1 "Ngân sách diện tích"). Số đo trên `2d3fbb2`, đếm Canvas cộng cả lớp FX DOM: frame có Crit flash đạt `282 868` (riêng Crit flash `209 920`), frame cao nhất không có Crit flash là `95 443`. **Còn mở:** `ui-dev` sửa test ở `e2e/vfx.spec.ts` cho bỏ qua frame có Crit flash và bỏ `test.fail()`; test xanh thì tick.
  - Vitest: với mỗi loại node, dấu và hạt, số pixel đục khi raster `≤ maxOpaquePx`.
  - Vitest: trên 2 replay golden của e2e, ở mọi tick và 2 mốc ms (`0`, giữa tick), tổng `maxOpaquePx` của các phần tử được vẽ `≤ 230 400`.
  - Playwright: phát hết `zero-day-vs-supreme-gigachad` ở `1x`, chụp liên tục từ tick `0` tới `Ended` (số frame `≥ totalTicks / 2`); không frame nào quá `230 400` pixel đục.
- [x] Giữ ngân sách: `≤ 256` hạt, `≤ 24` phần tử `[data-fx]`, không `longtask > 50ms` ở `4x` của 1 trận Round 18. Skip → tổng alpha Canvas `0`.
- [x] Reduced-motion: `0` hạt, `0` dấu, `0` node bay; `translate` của sprite là `none`; `hero-hp-drain` bằng Máu thật; món kích hoạt có viền tĩnh `2px` đúng 1 tick.
- [x] ESLint `meow/*` xanh; `grep -rn "fx-projectile\|fx-impact" frontend/src/app` ra `0` dòng, 2 file ảnh còn trong `ui/`.
- [x] Test theo tầng của ticket xanh; Playwright F-06 xanh, `0` console/page error; có clip `1x` và `4x` ở `raw-assets/review/W1/`.

## [x] W2: Bậc Rarity và chữ ký hiệu ứng từng món (B.3, W-27)
- **Subagent:** `architect` (GDD 7.1 "Chữ ký từng món", "Bậc Rarity khi kích hoạt"; 7.1.1 "Bậc Rarity lúc nghỉ"; đã xong), rồi `ui-dev`
- **Bị chặn bởi:** W1 (dấu, dư ảnh và mảnh vỡ của W1 là nền của các bậc)
- **Làm gì:**
  - Hàm thuần `signatureKey(item)` từ 6 trục của GDD; hình hạt theo tag; mẫu tia theo `FNV-1a 32-bit(itemCode) mod 4`. Không code riêng cho món nào, không đổi `catalog/`.
  - Bậc khi kích hoạt theo bảng GDD: `r` vòng sóng, dư ảnh và mảnh vỡ thêm của `EPIC`, viền panel địch của `LEGENDARY`, vệt lao và lớp tối của `GODLY`, viền nhân vật của `UNIQUE`. Màn Battle đọc `rarity` qua catalog (hiện `app/arena` chưa đọc).
  - Hiệu ứng nghỉ trong lưới (Balo, Storage Box, 2 Balo ở Battle): vệt lóe và đốm trên phần tử lá vẽ sprite hoặc pseudo-element của nó; lá `<img>` đổi thành phần tử dùng `background-image`, giữ `data-testid`. Ở Battle pha lấy từ đồng hồ scheduler (`data-rest-step`).
  - Hiệu ứng nghỉ trên sạp theo bảng GDD, trên `.skin`, khăn lót hoặc pseudo-element.
  - `/dev/fx` ghi bậc Rarity của từng món.
- **File dự kiến:** `app/arena/vfx/{signature,vfx-frame,particle}.ts` (`signature.ts` mới), `app/arena/arena-backpack/*`, `app/arena/arena-screen/*`, `app/shop/backpack-grid/*`, `app/shop/storage-box/*`, `app/shop/market/market-floor/*`, `app/dev/fx-preview/*`, `frontend/src/styles.css`, `frontend/e2e/{vfx,market}.spec.ts`, `frontend/e2e/rarity.spec.ts` (mới).
- **Commit:** `feat(frontend): give every rarity tier and every item its own battle signature and idle shine`

Tiêu chí pass:
- [x] Vitest: `signatureKey` của 84 món cho 84 giá trị khác nhau; `git diff --stat catalog/` rỗng.
- [x] Playwright trên `/dev/fx`: hash frame Canvas ở tuổi `1` của 84 món cho 84 giá trị khác nhau.
- [x] Playwright trên `/dev/fx`: với cùng `fx.size` và cùng cấp đòn, tổng pixel đục của 1 lần kích hoạt (cộng mọi frame `t−3..t+4`) tăng nghiêm ngặt `COMMON < RARE < EPIC < LEGENDARY < GODLY`; không frame nào quá `230 400`. (Orchestrator sửa sau PW1: bản trước đo frame đỉnh, mà `RARE` và `LEGENDARY` chỉ thêm vòng sóng ở `t+1..t+3`, sau frame đỉnh; số đo đỉnh PW1: `19 290 / 19 290 / 32 150 / 32 150 / 39 797`.) Vitest: số hạt của 1 lần kích hoạt `≤ 51` (`COMMON`, `RARE`) và `≤ 57` (`EPIC` trở lên).
- [x] Playwright ở Shop: ô sạp `RARE` trở lên có `≥ 1` animation bậc Rarity (`rest-*` / `stall-*`) đang chạy khi nghỉ, ô `COMMON` có `0` animation bậc Rarity, và `0` animation bất kỳ khi nằm ngoài lồng (orchestrator sửa sau QA: mèo trong lồng nhún theo GDD 7.1.1 "lồng mèo" bất kể bậc, nên bản trước "ô `COMMON` có `0`" mâu thuẫn với GDD); số `[data-fx]` sống cùng lúc `≤ 24`.
- [x] Playwright trong lưới Shop: món `RARE` trở lên trong Balo và trong Storage Box có `≥ 1` animation, món `COMMON` có `0`. Computed `filter` của phần tử lá vẫn đúng 4 `drop-shadow` `#c0cbdc` độ nhòe `0`; pixel viền sát mép sprite là `#c0cbdc` ở 3 thời điểm của 1 chu kỳ; trong món không có phần tử nào dùng `ui/rarity-*.png`. Tiêu chí viền của U2 và `assertFlatAncestors` vẫn xanh.
- [x] Playwright ở Battle: `arena-item-sprite[data-rest-step]` của món `RARE` trở lên đổi theo tick và cho cùng giá trị ở cùng tick sau khi đổi tốc độ `1x → 4x → 1x`; `getAnimations()` trong 2 `arena-backpack` rỗng; sau Skip không còn vệt.
- [x] Reduced-motion: mọi ô sạp và mọi món trong lưới có `0` animation; ở Battle không có lớp bậc Rarity nào.
- [x] Giữ ngân sách của W1 (`256` hạt, `24` node, không `longtask > 50ms` ở `4x`); ESLint `meow/*` xanh.
- [x] Test theo tầng của ticket xanh; Playwright F-02, F-06 xanh, `0` console/page error; có clip 6 bậc (sạp, lưới, kích hoạt) ở `raw-assets/review/W2/`.

## [x] W3: Dễ đọc ở Battle (W-04, W-05, W-07)
- **Subagent:** `architect` (GDD 7.1 "Tọa độ face-off", "Ô Túi ở Battle", số stack; đã xong), rồi `engine-dev` (`tools/build_ui_kit.py`: 5 file `pocket-tile-dark*`), rồi `ui-dev`
- **Bị chặn bởi:** W2
- **Làm gì:**
  - `engine-dev`: vẽ `ui/pocket-tile-dark.png` và `ui/pocket-tile-dark-{CHAOS,RICH,EMO,TECH}.png` cùng kích thước, cắt lát và họa tiết với `pocket-tile*.png`, mặt vải chỉ dùng `#733e39` và `#3e2731`; thêm dòng manifest vào `test_ui_kit.py` và dòng `LICENSES.md`.
  - `ui-dev`: `battleLayout` đặt tâm 2 nhân vật ở `x 544` và `x 736`; màn Battle dùng `pocket-tile-dark*`, màn Shop giữ `pocket-tile*`; số stack status cỡ `20px`.
  - Điểm neo của Canvas VFX và bóng món đọc `battleLayout`, nên không sửa tọa độ ở chỗ khác.
- **File dự kiến:** `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `ui/pocket-tile-dark*.png`, `ui/LICENSES.md`, `app/arena/battle-layout.ts`, `app/arena/arena-backpack/*`, `app/arena/status-row/*`, `frontend/e2e/{game-feel,ui-scan}.spec.ts`.
- **Commit:** `feat(frontend): separate the battle heroes, darken battle pockets and enlarge status stacks`

Tiêu chí pass:
- [x] `test_ui_kit.py` xanh cho 5 file mới: cùng kích thước với `pocket-tile.png`, chỉ màu Endesga 32, alpha `0` / `255`, dựng lại giống từng byte, mỗi file 1 dòng `LICENSES.md`.
- [x] Vitest `battleLayout`: hộp nhân vật trái `x 464–624`, phải `x 656–816`, khe `32px`, không giao vùng Balo `x 16–464` và `x 816–1264`.
- [x] Playwright ở Battle: ô Túi lấy từ atlas `pocket-patch` của `classPool` Túi với đúng mặt nạ (user chốt 30/12, commit `30ab7cc`: Battle dùng cùng Balo với Shop; tiêu chí cũ "độ sáng `≤ 0.08`" của W-05 bị bỏ).
- [x] Playwright: số stack status có computed `font-size` `20px`; `e2e/ui-scan.spec.ts` xanh ở Battle.
- [x] Các tiêu chí vị trí của W1 (bóng món ở thanh Máu, số damage ở mép cắt) vẫn xanh sau khi dời nhân vật.
- [x] Test theo tầng của ticket xanh; Playwright F-06 xanh, `0` console/page error; ảnh trước / sau ở `raw-assets/review/W3/`.

## [x] W4: Dễ đọc ở Shop (W-08, W-09, W-11, W-12, W-13, W-14, W-15)
- **Subagent:** `architect` (GDD 7.1 "Cỡ đọc được trên sạp", "Lớp tối sau lưới", nhãn bảng phấn, "Công thức"; 7.1.1 "Tooltip", "Cỡ chữ"; đã xong), rồi `engine-dev` (`tools/build_ui_kit.py`: 6 file `rarity-<rarity>-24`, `price-tag` `48×24`), rồi `ui-dev`
- **Bị chặn bởi:** W3
- **Làm gì:**
  - `engine-dev`: vẽ `ui/rarity-{common,rare,epic,legendary,godly,unique}-24.png` (`24×24`, cùng 6 hình với bản `16×16`) và vẽ `ui/market/price-tag-24.png` (`48×24`; file `price-tag.png` cũ giữ nguyên tới khi user duyệt xóa, `ui-dev` trỏ CSS sang file mới); cập nhật manifest và `LICENSES.md`.
  - W-08: giá `20px`, ký hiệu Rarity `24×24` trên thẻ giá, nút Giữ hàng `32×32`.
  - W-09: Tooltip của ô sạp mở phía trên sạp.
  - W-11: nhãn bảng phấn "Giá thu"; khi nghỉ bảng ghi "Trả 50% giá gốc" (số lấy từ `sellRefundPermille` mặc định).
  - W-12: lớp `#181425` độ đục `0.5` phủ đúng khung lưới, sau mặt phẳng thao tác.
  - W-13: chip thu nhập Round `20px`. "Ván mới" trên HUD giữ `16px`.
  - W-14: chữ Rarity của Tooltip `#ead4aa` cho mọi bậc, kèm ký hiệu và gạch chân `2px` màu Rarity.
  - W-15: tiêu đề Sổ Công Thức "Đã khám phá {x}/{n}"; hàm thuần `recipeBookRows`; nhãn "đang có".
- **File dự kiến:** `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `ui/rarity-*-24.png`, `ui/market/price-tag.png`, `ui/LICENSES.md`, `app/shop/market/market-floor/*`, `app/shop/tooltip/*`, `app/shop/sell-zone/*`, `app/shop/shop-screen/*`, `app/shop/hud/*`, `app/shop/recipe-book/*`, `app/i18n/strings.vi.ts`, `frontend/src/styles.css`, `frontend/e2e/{market,ui-scan}.spec.ts`.
- **Commit:** `feat(frontend): make shop prices, rarity, tooltips and the recipe book readable at rest`

Tiêu chí pass:
- [x] `test_ui_kit.py` xanh: 6 file `rarity-*-24.png` đúng `24×24` và đôi một khác nhau; `price-tag-24.png` đúng `48×24`, 3-slice `12`.
- [x] Playwright: giá của mọi ô sạp có `font-size` `20px`; ký hiệu Rarity `24×24`; nút Giữ hàng `≥ 32×32`; mọi phần tử của ô nằm trong hình chữ nhật của `shop-dock`.
- [x] Playwright: hover lần lượt `shop-slot-0 .. 4`, hình chữ nhật của Tooltip không giao hình chữ nhật của `shop-slot-*` nào và nằm trọn trong viewport.
- [x] Playwright: khi không cầm gì, nhãn bảng phấn là "Giá thu" và `sell-chalkboard` ghi "Trả 50% giá gốc"; cầm món đè thúng thì ghi "Dì trả {refund}g" (F-05); chữ "Thu mua" chỉ còn 1 lần trên màn Shop.
- [x] Playwright: lớp tối có hình chữ nhật trùng khung lưới và là anh em của mặt phẳng thao tác (`assertFlatAncestors` xanh). Trên ảnh chụp, tương phản nội tại của dải `y 60–150` trong khung lưới `≤ 2:1` (W0 đo `3.19:1`).
- [x] Playwright: chip thu nhập có `font-size` `20px`; HUD vẫn 1 hàng, không phần tử nào tràn (B01).
- [x] Vitest và Playwright: chữ Rarity của Tooltip là `#ead4aa` cho cả 6 bậc, có ký hiệu, và gạch chân của `RARE` khác màu gạch chân của `UNIQUE`.
- [x] Vitest `recipeBookRows`: công thức có nguyên liệu đang có đứng trước, trong mỗi nhóm giữ thứ tự `recipes.json`. Playwright ở Run `CHAOS` mới: tiêu đề ghi "Đã khám phá 0/26", dòng đầu là công thức của `POP_CAT` hoặc `HONEYCOMB_SANDAL`, nguyên liệu đó có `data-owned="true"`.
- [x] `e2e/ui-scan.spec.ts` xanh; test theo tầng của ticket xanh; Playwright F-02, F-04, F-05, F-07 xanh, `0` console/page error; ảnh trước / sau ở `raw-assets/review/W4/`.

## [x] W5: Màn chọn Class, kết quả Round, kết thúc; số và nút chính `20px` (W-17, W-19 → W-24, phần W-25)
- **Subagent:** `architect` (GDD 7.1 "Màn kết quả Round", "Màn kết thúc"; 7.1.1 "Màn chọn Class", "Cỡ chữ"; đã xong), rồi `engine-dev` (`tools/build_ui_kit.py`: `select-arrow`), rồi `ui-dev`
- **Bị chặn bởi:** W4
- **Làm gì:**
  - `engine-dev`: vẽ `ui/select-arrow.png` (`16×16`), dòng manifest và `LICENSES.md`.
  - Màn chọn Class: băng đang xem nhấc `12px`, viền `2px` `#feae34`, mũi tên; 3 băng còn lại `brightness(0.6)`; hover nhấc `6px`; bỏ bóng nhòe. 3 chip thành 1 dòng chữ. 1 khung đồ khởi đầu, không ô rỗng, tên cạnh sprite. Logo `28px` + `transform: scale(3)`. Bấm băng rôn vẫn tạo Run (QW5), thẻ tác giả giữ nguyên (QW6).
  - Màn kết quả Round: "Tiếp tục" `20px`, cao `48px`, rộng `≥ 200px`, nhận focus khi màn hiện, bỏ qua `keydown` có `repeat`; "Nhật ký trận" dùng `btn-wood`; dòng `round-result-hp`.
  - Màn kết thúc: bỏ 2 ô "CÚP" / "TIM", giữ ô Round; `data-trophies`, `data-hearts`; "Ván mới" `20px`, cao `48px`.
  - W-25: `e2e/ui-scan.spec.ts` thêm màn chọn Class và màn kết quả Round, và thêm luật "số và nút chính `≥ 20px`" theo danh sách selector của GDD 7.1.1 "Cỡ chữ".
  - Lỗ hổng QA của V6: fixture thắng ở 9 Cúp. Fixture `POST /api/test-fixtures/runs` không chọn được đối thủ, nên Run `{ round: 10, trophies: 9 }` với đồ khởi đầu gần như không thắng. `e2e/support/round-result-stubs.ts` dùng `page.route` (như `e2e/support/golden-fight.ts`) trả `POST /battles` bằng 1 `BattleReplay` ghi sẵn từ server thật và trả `GET /api/runs/{runId}` kế tiếp bằng `RunState` của nhánh cần kiểm. Mọi body đi qua parser thật của app; `RunState` lấy từ reply thật của fixture (ví dụ `CHAOS_VICTORY_CHOICE_ROUND_10`), không viết tay shape song song.
- **File dự kiến:** `tools/build_ui_kit.py`, `tools/tests/test_ui_kit.py`, `ui/select-arrow.png`, `ui/LICENSES.md`, `app/class-select/*`, `app/round-result/*`, `app/run-end/**`, `app/i18n/strings.vi.ts`, `frontend/src/styles.css`, `frontend/e2e/{round-result,full-run,ui-scan}.spec.ts`, `frontend/e2e/class-select.spec.ts` (mới nếu chưa có), `frontend/e2e/support/round-result-stubs.ts` (mới).
- **Commit:** `feat(frontend): clarify class select, round result and run end, and raise numbers and primary buttons to 20px`

Tiêu chí pass:
- [x] `test_ui_kit.py` xanh cho `ui/select-arrow.png` (`16×16`).
- [x] Playwright màn chọn Class: mép trên của băng đang xem cao hơn 3 băng còn lại đúng `12px` và có viền `2px` `#feae34`; băng đang hover nhấc `6px`; computed `filter` của 4 băng không có `drop-shadow` độ nhòe `> 0`; mũi tên nằm trên băng đang xem. Bấm 1 băng gửi đúng 1 `POST /api/runs`.
- [x] Playwright: dòng "80 món · 26 công thức · 12 thánh vật" không nằm trong phần tử `pixel-well` nào; số sprite trong khung đồ khởi đầu bằng `1 + số starterItems` của Class đang xem cho cả 4 Class, không ô rỗng, mỗi sprite có tên bên cạnh.
- [x] Playwright: logo có computed `font-size` `28px` và cao `≥ 72px` trên màn; `e2e/ui-scan.spec.ts` trên màn chọn Class đếm đúng 3 cỡ chữ.
- [x] Playwright màn kết quả Round: `round-result-continue` có `font-size` `20px`, cao `≥ 48px`, rộng `≥ 200px`, và là `document.activeElement` khi màn hiện; nhấn `Enter` đi tiếp; giữ `Enter` trên nút Bỏ qua của màn Battle không tự qua màn kết quả; `round-result-hp` ghi đúng `leftFinal.hp` và `rightFinal.hp`.
- [x] Fixture thắng ở 9 Cúp (lỗ hổng V6): với stub `WIN` và `RunState` `phase VICTORY_CHOICE`, `trophies 10`, màn kết quả có `data-trophies="10"`, 10 ô cúp đầy, không có `round-result-income`; "Tiếp tục" mở modal Victory choice. Cùng helper kiểm đủ 5 nhánh `RunCheck` (Shop, modal Subclass, Victory choice, Victory, Game Over).
- [x] Playwright màn kết thúc: không còn ô chữ "CÚP" / "TIM", còn ô Round; `data-trophies` và `data-hearts` khớp `GET /api/runs/{runId}`; `new-run-button` có `font-size` `20px` và cao `≥ 48px`.
- [x] `e2e/ui-scan.spec.ts`: mọi phần tử trong danh sách "số và nút chính" có `font-size ≥ 20px` trên Shop, Battle, kết quả Round và kết thúc; chữ thân và Tooltip vẫn `16px` (QW4).
- [x] Test theo tầng của ticket xanh; Playwright F-01, F-08, F-12 xanh, `0` console/page error; ảnh trước / sau ở `raw-assets/review/W5/`.

### Cổng lô W
- [x] `./scripts/verify.sh --full < /dev/null` exit 0; cả bộ e2e xanh 3 lượt liên tiếp. (User chốt 30/12: e2e chạy lâu và tốn credit, 1 lượt xanh là đủ, không cần 3 lượt. Bằng chứng trên `2d3fbb2`: `verify.sh --full` exit `0`; cả bộ e2e `275` passed, `0` failed, `0` skipped trong `868s`, log `/tmp/e2e/gate-run1.log` (trong `275` có 1 test `test.fail()` của QW9: lỗi đã biết, được đếm là pass). Lượt 2 có 1 lỗi không do code: máy vào `Clamshell Sleep` lúc `11:38:37`, trang mất kết nối dev server lúc `11:38:32` nên không gửi `POST /battles`.) Lượt cuối 30/12 trên `912868d`: `verify.sh --full` exit `0` (`.verify/orch/verify-last.log`); cả bộ e2e 1 lượt `283` passed, `1` failed trong `969s` (`/tmp/e2e/gate-last.log`). Lỗi duy nhất là `economy.spec.ts:105` ("no CHAOS run lost 3 battles in a row"): test dựa vào đối thủ do ghép trận chọn, file không đổi từ `66a2fda`, chạy riêng lại thì pass (`/tmp/e2e/gate-last-economy.log`).
- [x] Playwright F-01, F-02, F-05, F-06, F-08, F-12 xanh với các bước "lô W", `0` console/page error.
- [x] 2 ô còn mở của V5 ("không frame nào quá `230 400`") và V6 ("Tiếp tục" đi đúng nhánh `RunCheck`) được tick cùng tiêu chí tương ứng của W1 và W5. (Ô của V6 đã tick cùng W5. Ô của V5 còn mở cùng ô trần pixel đục của W1: QW9 đã chốt cách (a), chờ test ở `e2e/vfx.spec.ts` xanh mà không còn `test.fail()`.) Cả 2 ô đã tick sau QW9 (a).
- [ ] User duyệt clip của W1, W2 và ảnh trước / sau của W3, W4, W5.
- [ ] QW1–QW8 đã có câu trả lời của user, hoặc được ghi "để sau Phase 5" trong `docs/tickets/HANDOFF.md`.

## Cổng hoàn tất Phase 5
- [x] `./scripts/verify.sh --full < /dev/null` exit 0 trên `feat/phase-5`. (`2d3fbb2`, log `.verify/orch/verify-final.log`.) Lượt cuối 30/12 trên `912868d`: `verify.sh --full` exit `0` (`.verify/orch/verify-last.log`); cả bộ e2e 1 lượt `283` passed, `1` failed trong `969s` (`/tmp/e2e/gate-last.log`). Lỗi duy nhất là `economy.spec.ts:105` ("no CHAOS run lost 3 battles in a row"): test dựa vào đối thủ do ghép trận chọn, file không đổi từ `66a2fda`, chạy riêng lại thì pass (`/tmp/e2e/gate-last-economy.log`).
- [ ] `qa-slop-hunter` đi F-00 → F-13 trên `feat/phase-5`: `0` console/page error, `0` finding chưa xử lý từ `comment-sicko` và unslop, kết luận READY TO MERGE.
- [ ] User duyệt bộ ảnh chụp / đoạn quay của T4, T4b, T5, T6.
- [ ] User đánh dấu Phase 5 hoàn tất trong `docs/ROADMAP.md`.

Ngoài scope Phase 5: Kafka, Prometheus / Grafana, deploy Docker (Phase 6); WebGL; mặc cả, quà và khách vãng lai ở sạp (đổi luật Shop); tài khoản, Hall of Fame lưu bền và điểm Rank của Survival (GDD nhắc nhưng ROADMAP Phase 5 không liệt kê; đề xuất cho Phase sau); giao diện mobile.

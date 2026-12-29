# Phase 5 Tickets: Full 80 Items, 12 Subclasses & Game Feel

Trạng thái: **chờ user duyệt bản cuối**. Q1–Q10 đã chốt (user đồng ý toàn bộ đề xuất Q1–Q9 và đổi nguồn ảnh ở Q10). Bản này thêm thiết kế sạp Chợ Cóc chi tiết (Roll bằng dây giật bạt, lon tiền, bảng phấn Thu mua, lồng mèo có hồn, Dì Tư mách nước công thức) và tách T4 thành T4 + T4b. 11 ảnh của Asset Manifest A đổi nguồn từ "User vẽ tay" sang "Sinh bằng Gemini, user duyệt" (Q10); chưa ảnh nào có trong repo.

Phạm vi theo `docs/ROADMAP.md` Phase 5: trọn 80 món (46 món gốc + 26 món ghép + 8 Túi), 26 công thức, 12 Subclass Relic chọn ở Round 5, Survival Mode, đủ sprite, màn Shop "Chợ Cóc Mèo Meme", lớp hiệu ứng 2.5D trên pixel art, Web Audio SFX (pitch tăng dần khi event nối chuỗi), Procedural Canvas VFX theo hệ, slow-mo đòn kết liễu, Share Replay Link. Thứ tự bắt buộc: T0a/T0b cân bằng theo `docs/BALANCE_NOTES.md` chạy trước mọi nội dung mới.

Không ticket nào đổi D1–D5, A1–A3, N1–N3 (Q5: chưa thêm decay debuff). Sprite của cả 80 món, 12 Relic và `STARTER_BACKPACK` đã có trong `sprites/` (97 file + `heroes/`), nên các ticket nội dung chỉ nạp `catalog/` và kiểm sprite, không vẽ thêm.

Số ticket là 17. 9 ticket gốc (T0a–T6) đã vượt khung 6–8 ban đầu: phần sạp Chợ Cóc user giao thêm không vừa 1 phiên nếu gộp chung với Dì Tư Mèo, nên tách T4 (sạp và Roll) và T4b (Dì Tư và lồng mèo). Sau T5 user giao thêm **lô U** (U0–U6, 7 ticket) để sửa UI/UX theo 16 lỗi ở `docs/tickets/bugs-phase-5.md`, và T6b (`fx` theo từng món) để hoàn tất VFX/SFX. Lô U và T6b chạy nối tiếp theo "Quy trình lô U"; mọi ticket chỉ bắt đầu khi các câu hỏi ở "Câu hỏi mở cho user" mà ticket đó cần đã có câu trả lời.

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

Đồ thị phụ thuộc:

```
T0a ──► T0b ──┬──► T1 ──► T2 ─────────┐            (lane Backend)
              │                       ├──► T3 ─────────────────────────────────────┐
              └──► T4 ──► T4b ──► T5 ─┘                                            │
                                  └──► U0 ──► U1 ──► U2 ──► U3 ──► U4 ──► U5 ──────┴──► T6 ──► T6b ──► U6 ──► Cổng Phase 5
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
   - Click (thả mà không kéo) hoặc kéo dây xuống `≥ 24px` rồi thả thì Roll. Dây giãn theo con trỏ tối đa `32px` (pixel nguyên); kéo `< 24px` rồi thả thì dây bật lại, không Roll. `Enter` / `Space` khi focus cũng Roll.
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
| `ui/market/price-tag.png` | 48×20 | Trong suốt | 3-slice `12` | Thẻ giá bìa carton dưới mỗi món | T4 |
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
- SFX (gồm tiếng giật dây, bạt phần phật, xu rơi vào lon, mèo kêu): tổng hợp bằng Web Audio (oscillator, noise buffer, envelope), không có file âm thanh.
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
- [x] Vitest `ropePull`: `dy = 0` (click) → `fires`; `dy = 23` → không; `dy = 24` → `fires`; `dy = 80` → `stretchPx = 32`.
- [x] Playwright ở `1280×720` và `1440×900`: mọi phần tử sạp nằm trong viewport, `scrollWidth <= clientWidth`; slot có offer tag `CAT` nằm trong `market-cage`.
- [x] Playwright Roll: click dây trừ `2g` và đổi 5 offer (trừ ô Reserve) giống nút cũ; kéo dây `30px` rồi thả cũng Roll; kéo `10px` rồi thả không gửi request; khi vàng `< 2` và không có Roll miễn phí, giật dây không gửi request; món Reserve vẫn hiện trong lúc bạt quét.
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
  - **Parallax Shop:** listener `pointermove` (passive) trên màn Shop ghi 2 CSS custom property cho lớp `market-bg-far` / `market-bg-mid`. Offset = `round(hệ số × vị trí con trỏ chuẩn hóa × biên)`, biên `±16px` ngang / `±8px` dọc, hệ số `0.5` / `1.0`, nhảy theo pixel nguyên. Chỉ 2 lớp nền dịch; mặt phẳng thao tác đứng yên (R1).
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
- [x] Vitest: offset parallax luôn là số nguyên trong `±16` / `±8`; timeline Tiến hóa `≤ 1200ms` / `≤ 800ms`; parse `discoveredRecipes` (JSON hỏng → rỗng, mã lạ bị bỏ); hệ số rung `0.5 / 1.0 / 1.25` cho pixel nguyên.
- [x] Playwright: đưa con trỏ tới 4 góc màn Shop thì transform của `market-bg-far` đổi, còn `getBoundingClientRect` của lưới trùng mốc ban đầu (lệch `0px`) ở cả 4 góc; `assertFlatAncestors` xanh.
- [x] Quét thả: khi parallax đang lệch tối đa, mua 1 món `1×1` thả lần lượt vào 12 ô của `STARTER_BACKPACK`: server đặt đúng 12/12.
- [x] Món hiếm: có nắp ngay sau Roll và nắp rời DOM trong `≤ 400ms`; `pointerdown` ở `50ms` sau Roll nhấc được món ngay (món cầm hiện trong frame kế).
- [x] Sổ Công Thức ở profile trình duyệt mới hiện `???` cho mọi món đích; sau F-07 dòng `Pop Cat Phun Lửa` hiện tên, và Dì Tư mách nước `BIRD_EYE_CHILI` nói tên "Pop Cat Phun Lửa".
- [x] `prefers-reduced-motion: reduce`: không nắp, không nghiêng, parallax `0`; sau `1s` không thao tác `document.getAnimations().length === 0`; state và kết quả F-07 giống chế độ thường.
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
- [ ] Vitest: mỗi hệ trong bảng với 1 event mẫu sinh `≥ 1` hạt, chỉ màu Endesga 32, tọa độ nguyên; cùng input → cùng output; quá thời lượng → `0` hạt; ca xấu nhất (mọi event cùng 1 tick của trận Round 18) `≤ 256` hạt.
- [ ] Vitest `sfxCues`: 5 đòn cách nhau 1 tick cho bậc `0, 1, 2, 3, 4`; cách 4 tick thì về `0`; đoạn bị Skip cho `0` cue; không frame nào quá `6` cue.
- [ ] `test_vfx_palette.py` xanh; sửa 1 màu trong `endesga32.ts` thì đỏ.
- [ ] Test lint-rule: `getContext` ngoài `app/arena/vfx/` và `new AudioContext()` ngoài `app/audio/` bị báo lỗi; `requestAnimationFrame` vẫn chỉ được phép trong scheduler.
- [ ] Playwright (spy qua `page.addInitScript` lên `CanvasRenderingContext2D`, `AudioContext.prototype.resume` và `AudioScheduledSourceNode.prototype.start`, không thêm hook vào code app): trước thao tác đầu tiên không có `AudioContext` nào; sau click đầu tiên `state === "running"`; ở `1x`, tick có `BURN` có lệnh vẽ trên canvas; sau Skip, `getImageData` của canvas có tổng alpha `0`; Mute bật thì `0` lần `start()` trong cả replay, tắt thì `> 0`; reload giữ trạng thái Mute.
- [ ] Slow-mo: ở `4x`, thời gian thực từ đầu 3 tick cuối tới `Ended` `≥ 600ms` (`performance.now()` trong trang); Skip và reduced-motion không có slow-mo; reduced-motion vẽ `0` hạt.
- [ ] Replay `4x` của 1 trận Round 18: `PerformanceObserver` `longtask` không có task `> 50ms`.
- [ ] `./scripts/verify.sh --full < /dev/null` exit 0.
- [ ] Playwright F-00 → F-11 xanh, `0` console/page error; đoạn quay ngắn từng hệ VFX gửi user duyệt.

## [ ] T6b: `fx` theo từng món (84 món)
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
- [ ] Validator và pytest: đủ 84 món có `fx` hợp lệ; không hai món nào trùng cả 4 phần; hai món cùng `style` phải khác nhau ít nhất 2 trong 3 phần còn lại.
- [ ] Giới hạn hạt, voice và hiệu năng như T6 (`≤ 256` hạt, `≤ 6` voice mỗi frame, không `longtask > 50ms` ở `4x`).
- [ ] Reduced-motion vẽ `0` hạt; Mute cho `0` lần `start()`.
- [ ] Trang xem trước mở được mọi món; Playwright bấm 3 món mẫu thì có lệnh vẽ canvas và có `start()`.
- [ ] Test theo tầng của ticket xanh (xem "Quy trình lô U"), `e2e/ui-scan.spec.ts` xanh.
## [ ] U6: Rà bản quyền asset (chỉ báo cáo)
- **Subagent:** `architect`
- **Bị chặn bởi:** T6b
- **Làm gì:**
  - Liệt kê mọi asset dựa trên meme hoặc nhân vật có thật (Grumpy Cat, Nyan Cat, Pop Cat, Smudge…) cùng trạng thái license trong `ui/LICENSES.md`.
  - Đề xuất mèo tự thiết kế để thay thế. Không xóa asset nào.
- **Commit:** `docs(phase-5): report meme-based assets and propose original replacements`
Tiêu chí pass:
- [ ] `docs/tickets/asset-license-report.md` có 1 dòng cho mỗi sprite trong catalog: nguồn meme (nếu có), license, rủi ro, đề xuất thay thế.
## Cổng hoàn tất Phase 5
- [ ] `./scripts/verify.sh --full < /dev/null` exit 0 trên `feat/phase-5`.
- [ ] `qa-slop-hunter` đi F-00 → F-11 trên `feat/phase-5`: `0` console/page error, `0` finding chưa xử lý từ `comment-sicko` và unslop, kết luận READY TO MERGE.
- [ ] User duyệt bộ ảnh chụp / đoạn quay của T4, T4b, T5, T6.
- [ ] User đánh dấu Phase 5 hoàn tất trong `docs/ROADMAP.md`.

Ngoài scope Phase 5: Kafka, Prometheus / Grafana, deploy Docker (Phase 6); WebGL; mặc cả, quà và khách vãng lai ở sạp (đổi luật Shop); tài khoản, Hall of Fame lưu bền và điểm Rank của Survival (GDD nhắc nhưng ROADMAP Phase 5 không liệt kê; đề xuất cho Phase sau); giao diện mobile.

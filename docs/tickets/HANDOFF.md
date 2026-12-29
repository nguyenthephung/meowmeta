# Handoff Phase 5
## Trạng thái
- Nhánh `feat/phase-5`, chưa merge `main`, chưa push.
- Đã xong: T0a, T0b, T1, T2, T3. T4, T4b và T5 xong phần kỹ thuật, còn 3 ô chờ user duyệt ảnh. Ảnh duyệt ở `raw-assets/review/` (gitignored).
- Lô U: QU1–QU10 user chấp nhận mặc định; architect đã ghi vào GDD, FEATURE_MAP, STATECHART, schema (commit `4bd703b`, `verify.sh` xanh). U0 xong (`a6f10ad`, ảnh "trước" ở `raw-assets/review/U0/`). U1 xong: HUD, Thu mua, lồng, ĐÁNH!, hộp xác nhận "Ván mới"; `btn-wood` vẽ lại tối hơn, chip `#e8b796`; `e2e/ui-scan.spec.ts` kiểm tràn toàn trang và kiểm tương phản theo `CONTRAST_SCOPE` từng ticket (font/cỡ chữ `fixme` tới U4). U2 xong: Balo là vùng thao tác lớn nhất (`716×468`), Storage Box ô `64px`, ô Balo `#262b44`, viền món `#c0cbdc` (user chọn (1)), ký hiệu Rarity `ui/rarity-*.png`, nhãn "Thu mua"/"Lon tiền". Ảnh "sau" ở `raw-assets/review/U2/`. Cuối P1: cả bộ e2e 119 passed, 16 skipped (12 `fixme` chờ U4, 4 `review-capture`), 0 failed. U3 xong: preview bám đúng ô đích ở Balo và Storage Box (xanh/đỏ), nhãn "Bán +Xg", Tooltip buff/debuff và tia công thức (gắn ở nút giữa tia). Ảnh "sau" ở `raw-assets/review/U3/`. U4 xong: HUD 3 cụm, thanh DPS/Thể lực thành cột cạnh lưới Balo, mọi chữ UI trong `src/app/i18n/strings.vi.ts` (lint `meow/no-hardcoded-ui-text`), 1 font `VT323`, 3 cỡ 16/20/28px; đã gỡ `@fontsource/be-vietnam-pro`. Ảnh "sau" ở `raw-assets/review/U4/`. Cuối P2: sửa hồi quy `depth.spec.ts:532` (`motion/tactile.ts` nhả nút khi có `pointerout` bất kỳ, commit `f02f231`); cả bộ e2e 152 passed, 4 skipped (`review-capture`), 0 failed. U5 xong: thanh `battle-controls` `y 8–56`, nhân vật tâm `x 560`/`720`, vùng Balo `448×448`, Hero panel `y 520–712`, toàn bộ tọa độ lấy từ `app/arena/battle-layout.ts`; `ui-scan` kiểm tương phản toàn trang. Ảnh "sau" ở `raw-assets/review/U5/`. T6 xong phần kỹ thuật (`87ac445` VFX Canvas, `4872b36` SFX + Mute + slow-mo), `verify.sh` xanh; clip từng hệ ở `raw-assets/review/T6/` chờ user duyệt. T6b xong (`1ee41b9` `fx` cho 84 món + validator, commit preset/trang `/dev/fx`). Clip ở `raw-assets/review/T6b/`. U6 xong (`921ea5f`, `docs/tickets/asset-license-report.md`: 101 sprite, 13 rủi ro cao). Cuối P3: cả bộ e2e 162 passed. `verify.sh --full` exit 0 trên `1bf5487`+U6. Còn lại của cổng Phase 5: user khởi động lại backend (catalog mới), rồi cả bộ e2e 3 lượt liên tiếp, rồi `qa-slop-hunter` đi F-00 → F-11; user duyệt ảnh T4, T4b, T5, T6, T6b và đánh dấu Phase 5 trong ROADMAP.
- Sổ lỗi ở `docs/tickets/bugs-phase-5.md`: B01–B03, B05–B09, B13, B04, B14, B10, B11, B12, B17 đã sửa; B15, B16 đã làm (T6, T6b), T6, T6b.
## Lệnh
- Cổng đầy đủ: `perl -e 'alarm 1500; exec @ARGV' ./scripts/verify.sh --full < /dev/null`
- Stack:
  - `export MEOWMETA_PG_PORT=15432 MEOWMETA_REDIS_PORT=16379 && docker compose up -d`
  - backend: `(cd backend && ./gradlew :game-server:bootRun --args='--server.port=18181 [--spring.profiles.active=e2e]')`
  - frontend: `(cd frontend && npx ng serve --port 4200 --proxy-config /tmp/play/proxy.json)`, với proxy `{"/api":{"target":"http://localhost:18181","secure":false}}`
- e2e: `cd frontend && perl -e 'alarm 600; exec @ARGV' npx playwright test --timeout=20000 --reporter=line` (cần backend chạy profile `e2e`)
- Tắt stack chơi thử: `kill $(cat /tmp/play/ng.pid /tmp/play/boot.pid)`
## Vấn đề mở
- Backend `18181` (PID 43142) khởi động trước khi `catalog/items.json` có `visual`, nên `/api/catalog` trên stack chưa trả `visual`; tia LASER/LIGHTNING chỉ hiện sau khi khởi động lại backend. `e2e/vfx-review.spec.ts` thay catalog bằng file trong repo để quay clip.
- Dấu màu `fx` ở Shop và dòng "Hiệu ứng" trên Tooltip mới chỉ có unit test; cần chạy lại e2e sau khi backend phục vụ catalog mới.
- Bundle `534.9 kB` > budget `500 kB` (warning, `573 kB` sau T6b); user ghi nhận, chưa xử lý.
- Chập chờn khi chạy cả bộ, cùng dấu hiệu "Đang tải ván…" quá 5s sau khi mở hoặc reload Run: `market.spec.ts:403` (P1) và `game-feel.spec.ts:977` (P2). Chạy riêng đều xanh. Nghi GET run hoặc catalog chậm (không có timeout ở `run-store.ts`); chưa bắt được trace.
- `market/roll-tag.png` không còn dùng sau U2; chưa xóa (xóa asset cần user duyệt).
- B10 còn sót: `catalog/effect-text.ts` chưa dời vào file chuỗi; tên status (HASTE…) và tag (CAT…) vẫn tiếng Anh vì GDD chưa có bảng dịch; user chốt khoan dịch, để sau Phase 5; hộp xác nhận vẫn ghi "Bỏ Run" theo GDD.
- Round 15: TECH thắng cả 3 Class; KPI Round 15 chỉ kiểm DRAW (`docs/BALANCE_NOTES.md` §3).
- Cổng `8080` và `5432` trên máy này bị service khác chiếm; `frontend/proxy.conf.json` mặc định trỏ `8080`.
- Các spec e2e phụ thuộc nội dung Shop đã ghim vào fixture `e2e/support/fixtures.ts`. Seed của fixture lấy từ request, chỉ ở profile `e2e`.

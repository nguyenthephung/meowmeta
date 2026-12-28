# Handoff Phase 5
## Trạng thái
- Nhánh `feat/phase-5`, chưa merge `main`, chưa push.
- Đã xong: T0a, T0b, T1, T2, T3. T4, T4b và T5 xong phần kỹ thuật, còn 3 ô chờ user duyệt ảnh. Ảnh duyệt ở `raw-assets/review/` (gitignored).
- Lô U: QU1–QU10 user chấp nhận mặc định; architect đã ghi vào GDD, FEATURE_MAP, STATECHART, schema (commit `4bd703b`, `verify.sh` xanh). U0 xong (`a6f10ad`, ảnh "trước" ở `raw-assets/review/U0/`). U1 xong: HUD, Thu mua, lồng, ĐÁNH!, hộp xác nhận "Ván mới"; `btn-wood` vẽ lại tối hơn, chip `#e8b796`; `e2e/ui-scan.spec.ts` kiểm tràn toàn trang và kiểm tương phản theo `CONTRAST_SCOPE` từng ticket (font/cỡ chữ `fixme` tới U4). **U2 đang dở, chưa commit** (working tree: `tools/build_ui_kit.py` vẽ `pocket-tile*` nền `#262b44`, `mat-tile`/`mat-frame` tối hơn, test mới trong `tools/tests/test_ui_kit.py`; GDD 7.1.1 và tiêu chí U2 đã ghi "user chọn (a)"). Phần `frontend/` của U2 chưa làm.
- Sổ lỗi ở `docs/tickets/bugs-phase-5.md`: B01, B02, B03, B05, B13 đã sửa; còn lại đã tái hiện, chờ U2–U5, T6, T6b.
## Lệnh
- Cổng đầy đủ: `perl -e 'alarm 1500; exec @ARGV' ./scripts/verify.sh --full < /dev/null`
- Stack:
  - `export MEOWMETA_PG_PORT=15432 MEOWMETA_REDIS_PORT=16379 && docker compose up -d`
  - backend: `(cd backend && ./gradlew :game-server:bootRun --args='--server.port=18181 [--spring.profiles.active=e2e]')`
  - frontend: `(cd frontend && npx ng serve --port 4200 --proxy-config /tmp/play/proxy.json)`, với proxy `{"/api":{"target":"http://localhost:18181","secure":false}}`
- e2e: `cd frontend && perl -e 'alarm 600; exec @ARGV' npx playwright test --timeout=20000 --reporter=line` (cần backend chạy profile `e2e`)
- Tắt stack chơi thử: `kill $(cat /tmp/play/ng.pid /tmp/play/boot.pid)`
## Vấn đề mở
- Chặn U2: tiêu chí "màu trung bình sprite tương phản `≥ 3:1` với ô Balo" không đạt với bất kỳ màu ô nào. Trên 97 PNG trong `sprites/`: `#262b44` có 45 fail, `#3a2a1e` có 47, `#181425` có 30, `#c0cbdc` có 54. Thấp nhất là `COOL_SUNGLASSES` `1.12:1`. `pytest` có 43 fail ở `test_catalog_sprite_mean_colour_stands_out_on_the_pocket_face`. Chờ user chọn cách đo hoặc cách tách món khỏi nền.
- U2: user chọn (a), giữ ô `64px`; tiêu chí mới là vùng Balo lớn nhất (`getBoundingClientRect`), ô Storage Box `64px` (hiện `96px`).
- Bundle `534.9 kB` > budget `500 kB` (warning, tăng 4 kB ở U1); user ghi nhận, chưa xử lý.
- `e2e/market.spec.ts:403` fail 1 lần (không thấy `hud-round` sau `openFixtureRun`), 2 lần chạy lại đều 26/26. Chưa rõ nguyên nhân.
- Round 15: TECH thắng cả 3 Class; KPI Round 15 chỉ kiểm DRAW (`docs/BALANCE_NOTES.md` §3).
- Cổng `8080` và `5432` trên máy này bị service khác chiếm; `frontend/proxy.conf.json` mặc định trỏ `8080`.
- Các spec e2e phụ thuộc nội dung Shop đã ghim vào fixture `e2e/support/fixtures.ts`. Seed của fixture lấy từ request, chỉ ở profile `e2e`.

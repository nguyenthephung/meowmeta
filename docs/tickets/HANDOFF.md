# Handoff Phase 5
## Trạng thái
- Nhánh `feat/phase-5`, chưa merge `main`, chưa push.
- Đã xong: T0a, T0b, T1, T2, T3. T4, T4b và T5 xong phần kỹ thuật, còn 3 ô chờ user duyệt ảnh. Ảnh duyệt ở `raw-assets/review/` (gitignored).
- Lô U: QU1–QU10 user chấp nhận mặc định; architect đã ghi vào GDD, FEATURE_MAP, STATECHART, schema (commit `4bd703b`, `verify.sh` xanh). Ticket kế tiếp là **U0**, rồi P1 = U1 + U2.
- Sổ lỗi ở `docs/tickets/bugs-phase-5.md`; mọi lỗi đang "chưa tái hiện".
## Lệnh
- Cổng đầy đủ: `perl -e 'alarm 1500; exec @ARGV' ./scripts/verify.sh --full < /dev/null`
- Stack:
  - `export MEOWMETA_PG_PORT=15432 MEOWMETA_REDIS_PORT=16379 && docker compose up -d`
  - backend: `(cd backend && ./gradlew :game-server:bootRun --args='--server.port=18181 [--spring.profiles.active=e2e]')`
  - frontend: `(cd frontend && npx ng serve --port 4200 --proxy-config /tmp/play/proxy.json)`, với proxy `{"/api":{"target":"http://localhost:18181","secure":false}}`
- e2e: `cd frontend && perl -e 'alarm 600; exec @ARGV' npx playwright test --timeout=20000 --reporter=line` (cần backend chạy profile `e2e`)
- Tắt stack chơi thử: `kill $(cat /tmp/play/ng.pid /tmp/play/boot.pid)`
## Vấn đề mở
- Chặn U2/U5: ticket đòi lưới Balo `≥ 1.6×` diện tích, nhưng GDD 7.1.1 và R3 bắt sprite `1:1` trên ô `64px`, còn QU2 cấm phóng lẻ. Ô `128px` thì không vừa `720px`. Chờ user chọn.
- Backend `18181` đang chạy profile `default` (khởi động 17:29). U0/U1 cần profile `e2e`; user khởi động lại.
- Round 15: TECH thắng cả 3 Class; KPI Round 15 chỉ kiểm DRAW (`docs/BALANCE_NOTES.md` §3).
- Cổng `8080` và `5432` trên máy này bị service khác chiếm; `frontend/proxy.conf.json` mặc định trỏ `8080`.
- Các spec e2e phụ thuộc nội dung Shop đã ghim vào fixture `e2e/support/fixtures.ts`. Seed của fixture lấy từ request, chỉ ở profile `e2e`.
- Bundle `531 kB`, vượt budget `500 kB` (warning).

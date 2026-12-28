# Handoff Phase 5
## Trạng thái
- Nhánh `feat/phase-5`, chưa merge `main`, chưa push.
- Đã xong: T0a, T0b, T1, T2, T3. T4, T4b và T5 xong phần kỹ thuật, còn 3 ô chờ user duyệt ảnh. Ảnh duyệt ở `raw-assets/review/` (gitignored).
- Lô U, T6, T6b và U6 đã ghi trong `docs/tickets/phase-5.md`, chưa làm. Ticket kế tiếp là **U0**, chạy theo "Quy trình lô U (tiết kiệm token)" với 4 phiên P1–P4. Trước khi bắt đầu, user cần trả lời (hoặc chấp nhận mặc định) các câu QU1–QU10.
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
- Round 15: TECH thắng cả 3 Class; KPI Round 15 chỉ kiểm DRAW (`docs/BALANCE_NOTES.md` §3).
- Cổng `8080` và `5432` trên máy này bị service khác chiếm; `frontend/proxy.conf.json` mặc định trỏ `8080`.
- Các spec e2e phụ thuộc nội dung Shop đã ghim vào fixture `e2e/support/fixtures.ts`. Seed của fixture lấy từ request, chỉ ở profile `e2e`.
- Bundle `531 kB`, vượt budget `500 kB` (warning).

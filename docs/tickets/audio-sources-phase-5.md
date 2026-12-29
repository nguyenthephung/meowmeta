# Nguồn âm thanh Phase 5 (V0)

Tài liệu của ticket V0 (`docs/tickets/phase-5.md`). Luật dùng file ở GDD 7.1.1 "Âm thanh" (QV4, QV5, QV6). `engine-dev` tải file ở V2 / V3 theo bảng này; architect không tải gói nào.

## Cách đã kiểm license, và giới hạn của nó

- Công cụ có trong phiên này chỉ là `web_fetch` và tìm kiếm web; không có shell nên không chạy được `curl`. `web_fetch` chỉ trả phần chữ của trang.
- **Kenney:** trang từng gói (`kenney.nl/assets/<gói>`) có tồn tại, nhưng `web_fetch` chỉ đọc được hộp "Consider a donation", không đọc được dòng License và link tải của gói. Câu license đã đọc được là câu chung của site ở `https://kenney.nl/support`: "Yes, all game assets on the asset pages are public domain licensed (CC0)." Cả 5 gói dưới đây nằm trên các trang asset đó. Mỗi gói còn kèm `License.txt` trong file zip.
- **OpenGameArt:** `web_fetch` không đọc được ô "License(s)" và danh sách file của trang `opengameart.org/content/<bài>`. License của 6 bài nhạc dưới đây đọc từ file credits do chính OpenGameArt sinh ra cho 1 collection, `https://opengameart.org/collection/85603/CREDITS.TXT`, mỗi bài có dòng: "License(s): * CC0 ( http://creativecommons.org/publicdomain/zero/1.0/legalcode )" cùng tên file. File này tự ghi nó chỉ để tham khảo và khuyên xem lại trang bài.
- **Việc `engine-dev` làm trước khi commit file (V2, V3):** với mỗi gói, chạy `curl -sS -A '<browser UA>' --fail --max-time 60 <trang gói>` và chép câu License của trang vào `frontend/public/assets/ui/LICENSES.md`; với gói Kenney, mở `License.txt` trong zip. Trang nào không ghi CC0 thì bỏ gói đó, cue thành `SYNTH_PLACEHOLDER`, và báo user.
- **Chưa đo:** thời lượng và dung lượng của mọi file ("chưa đo" trong bảng), vì chưa tải. `tools/audio_report.py` (V2) đo sau khi tải; file vượt cỡ QV5 thì không commit và vào danh sách "User cần cấp".
- **Tên file trong gói Kenney** là tên dự kiến theo cách đặt tên của gói, trang gói không liệt kê tên file. `engine-dev` đối chiếu sau khi giải nén; tên nào không có thì lấy file kế tiếp cùng nhóm (ví dụ `impactMetal_medium_003`) và sửa bảng này.
- Agent không nghe được. Mọi lựa chọn file dưới đây là theo tên và mô tả; user nghe và duyệt ở `/dev/audio`, đổi file bằng manifest (GDD 7.1.1 "Các bước đổi 1 file").

## Gói nguồn

| ID | Gói | Tác giả | Trang gói | URL tải trực tiếp | License và câu trích |
| :-- | :-- | :-- | :-- | :-- | :-- |
| K1 | Impact Sounds | Kenney | https://kenney.nl/assets/impact-sounds | Chưa đọc được (xem dưới bảng) | CC0. kenney.nl/support: "Yes, all game assets on the asset pages are public domain licensed (CC0)." |
| K2 | RPG Audio | Kenney | https://kenney.nl/assets/rpg-audio (bản trên OpenGameArt: https://opengameart.org/content/50-rpg-sound-effects) | Chưa đọc được | CC0, cùng câu của K1 |
| K3 | Interface Sounds | Kenney | https://kenney.nl/assets/interface-sounds | Chưa đọc được | CC0, cùng câu của K1 |
| K4 | Casino Audio | Kenney | https://kenney.nl/assets/casino-audio | Chưa đọc được | CC0, cùng câu của K1 |
| K5 | Music Jingles | Kenney | https://kenney.nl/assets/music-jingles | Chưa đọc được | CC0, cùng câu của K1 |
| O1 | Town Theme RPG | cynicmusic | https://opengameart.org/content/town-theme-rpg | https://opengameart.org/sites/default/files/TownTheme.mp3 (đã thử: trả `audio/mpeg`) | CC0. CREDITS.TXT: "License(s): * CC0 ( http://creativecommons.org/publicdomain/zero/1.0/legalcode )". Tác giả xin ghi "cynicmusic.com pixelsphere.org" |
| O2 | Battle Theme A | cynicmusic | https://opengameart.org/content/battle-theme-a | https://opengameart.org/sites/default/files/battleThemeA.mp3 (theo mẫu URL của O1, chưa thử) | CC0, cùng dòng CREDITS.TXT. Tác giả xin ghi "cynicmusic.com pixelsphere.org" |
| O3 | Crystal Cave (song18) | cynicmusic | https://opengameart.org/content/crystal-cave-song18 | https://opengameart.org/sites/default/files/song18.mp3 (theo mẫu, chưa thử) | CC0, cùng dòng CREDITS.TXT. Tác giả xin: "Credit pixelsphere.org / The Cynic Project. Please link to my website and notify me if you use the music." |
| O4 | 5 Chiptunes (Action) | SubspaceAudio (Juhani Junkala) | https://opengameart.org/content/5-chiptunes-action | `https://opengameart.org/sites/default/files/5 Action Chiptunes By Juhani Junkala.zip` (theo mẫu, chưa thử; mã hóa dấu cách thành `%20`) | CC0, cùng dòng CREDITS.TXT |
| O5 | Menu Music | mrpoly | https://opengameart.org/content/menu-music | https://opengameart.org/sites/default/files/awesomeness.wav (theo mẫu, chưa thử) | CC0, cùng dòng CREDITS.TXT |
| O6 | Loading screen loop | Brandon Morris | https://opengameart.org/content/loading-screen-loop | https://opengameart.org/sites/default/files/TremLoadingloopl.wav (theo mẫu, chưa thử) | CC0, cùng dòng CREDITS.TXT |
| X1 | Cat Purr & Meow | Kerzoven | https://opengameart.org/content/cat-purr-meow | Chưa đọc được | **Chưa kiểm.** Trang chỉ cho đọc phần mô tả: "I could not find suiteable cat mews with CC0 licence, so I took the day to record some with my limited equipment." Ô License của trang chưa đọc được |

- **URL tải của gói Kenney:** link zip trên trang gói có đoạn hash đổi theo bản phát hành. Lấy bằng `curl -sS -A '<browser UA>' --fail --max-time 60 https://kenney.nl/assets/<gói> | grep -o 'https://kenney.nl/media/pages/assets/[^"]*\.zip'`, rồi tải bằng `curl --fail --max-time 60 --max-filesize 20M` ("Quy trình lô V"). Gói Kenney là `.ogg`.
- Mẫu URL OpenGameArt là `https://opengameart.org/sites/default/files/<tên file trong CREDITS.TXT>`; mới thử với `TownTheme.mp3`.
- Ghi công theo lời xin của cynicmusic không bắt buộc với CC0; đề xuất vẫn ghi vào `LICENSES.md`.
- Không có ứng viên CC-BY 4.0 nào trong danh sách này, nên chưa có bài nào cần user duyệt theo QV4.

## Bảng cue

Cột "Gói" trỏ về bảng trên (trang gói, URL tải, câu license). `<M>.<G>.<n>` là cue `foley.<M>.<G>.<n>` của manifest.

### BGM và stinger (kênh `music`)

| Cue | Gói | File | Định dạng | Thời lượng / cỡ | Ghi chú |
| :-- | :-- | :-- | :-- | :-- | :-- |
| `music.menu` | O3 | `song18.mp3` | `.mp3` (nguồn không có `.ogg`, QV5 cho phép) | chưa đo; trần `1.5 MB` | Nhạc êm. Dự phòng: O5 `awesomeness.wav`, O6 `TremLoadingloopl.wav` (cả hai là `.wav`: QV5 không nhận, cần user chuyển sang `.ogg`) |
| `music.shop` | O1 | `TownTheme.mp3` | `.mp3` | chưa đo; trần `1.5 MB` | Nhạc phố vui, nhẹ |
| `music.battle` | O2 | `battleThemeA.mp3` | `.mp3` | chưa đo; trần `1.5 MB` | Nhanh hơn nhạc Shop. Dự phòng: O4 (zip, chưa biết định dạng file bên trong) |
| `music.win` | K5 | `jingles_STEEL00.ogg` | `.ogg` | chưa đo; trần `200 KB` | Chưa nghe được: chọn tạm theo tên. Gói có 5 bộ `jingles_{HIT,NES,PIZZI,SAX,STEEL}NN`; user chọn bản vui ở `/dev/audio` |
| `music.lose` | K5 | `jingles_SAX07.ogg` | `.ogg` | chưa đo; trần `200 KB` | Chưa nghe được: chọn tạm theo tên; user chọn bản buồn |

`loopStartMs` / `loopEndMs` của 3 loop: `engine-dev` đặt `0` và thời lượng file do `audio_report.py` đo; user chỉnh trong manifest nếu nghe thấy vấp ở điểm lặp.

### Cue chung (kênh `sfx`, `voice`)

| Cue | Gói | File | Thời lượng / cỡ | Ghi chú |
| :-- | :-- | :-- | :-- | :-- |
| `sfx.coin` | K2 | `handleCoins.ogg` (dự phòng `handleCoins2.ogg`; K4 `chipLay1.ogg`) | chưa đo | Tiếng xu khi Bán và khi xu rơi vào lon |
| `sfx.misplace` | K1 | `impactGeneric_light_002.ogg` (dự phòng `impactPunch_medium_000.ogg`) | chưa đo | Tiếng "bụp" khi đặt sai |
| `voice.cageMeow` | — | — | — | **`SYNTH_PLACEHOLDER`.** Lý do: ứng viên X1 chưa kiểm được ô License; Kenney không có tiếng mèo. Tạm: `{ "wave": "SINE", "stepMs": 80, "notesHz": [620, 780] }` |

### Foley theo chất liệu (kênh `sfx`, QV6: 2 nhóm, mỗi nhóm 2–3 biến thể)

Mỗi dòng là 3 cue `.0`, `.1`, `.2` theo thứ tự file (riêng `CAT` có 2 biến thể). Mọi file `.ogg`, thời lượng và cỡ chưa đo; trần `64 KB` và `1.5s` mỗi file.

| Chất liệu | Nhóm | Gói | File cho `.0`, `.1`, `.2` | Ghi chú |
| :-- | :-- | :-- | :-- | :-- |
| `METAL` | `HANDLE` | K2 | `metalClick`, `metalLatch`, `metalPot1` | Leng keng |
| `METAL` | `IMPACT` | K1 | `impactMetal_medium_000`, `_001`, `_002` | |
| `CLOTH` | `HANDLE` | K2 | `cloth1`, `cloth2`, `cloth3` | Sột soạt |
| `CLOTH` | `IMPACT` | K1 | `impactSoft_medium_000`, `_001`, `_002` | |
| `LEATHER` | `HANDLE` | K2 | `handleSmallLeather`, `handleSmallLeather2`, `beltHandle1` | |
| `LEATHER` | `IMPACT` | K1 | `impactPunch_medium_000`, `_001`, `_002` | Dự phòng: K2 `dropLeather` |
| `PAPER` | `HANDLE` | K4 | `cardSlide1`, `cardSlide2`, `cardPlace1` | |
| `PAPER` | `IMPACT` | K2 | `bookPlace1`, `bookPlace2`, `bookPlace3` | |
| `WOOD` | `HANDLE` | K1 | `impactWood_light_000`, `_001`, `_002` | |
| `WOOD` | `IMPACT` | K1 | `impactWood_medium_000`, `_001`, `_002` | |
| `GLASS` | `HANDLE` | K3 | `glass_001`, `glass_002`, `glass_003` | |
| `GLASS` | `IMPACT` | K1 | `impactGlass_medium_000`, `_001`, `_002` | |
| `CERAMIC` | `HANDLE` | K1 | `impactPlate_light_000`, `_001`, `_002` | |
| `CERAMIC` | `IMPACT` | K1 | `impactPlate_medium_000`, `_001`, `_002` | |
| `FOOD` | `HANDLE` | K3 | `drop_001`, `drop_002`, `drop_003` | Chưa có tiếng đồ ăn riêng; user nghe lại |
| `FOOD` | `IMPACT` | K1 | `impactSoft_heavy_000`, `_001`, `_002` | |
| `CAT` | `HANDLE` | — | — | **`SYNTH_PLACEHOLDER`** cho `.0`, `.1`. Lý do như `voice.cageMeow`. Tạm: `SINE`, `stepMs 70`, `[660, 880]` và `[700, 940]` |
| `CAT` | `IMPACT` | — | — | **`SYNTH_PLACEHOLDER`** cho `.0`, `.1`. Tạm: `TRIANGLE`, `stepMs 60`, `[520, 390]` và `[560, 420]` |

Tổng: `8 × 2 × 3 = 48` cue foley từ file, `4` cue foley `CAT` tạm, `2` cue chung từ file, `1` cue `voice` tạm, `5` cue nhạc từ file.

## Cue `SYNTH_PLACEHOLDER` và việc user cần làm

| Cue | Lý do | Cần gì để bỏ nhãn tạm |
| :-- | :-- | :-- |
| `voice.cageMeow` | Chưa có nguồn mèo kêu có license đã kiểm | Xác nhận ô License của X1 là CC0 (mở trang bằng trình duyệt hoặc `curl`), hoặc user cấp file `.ogg` mèo kêu `≤ 64 KB`, `≤ 1.5s` |
| `foley.CAT.HANDLE.0`, `.1` | Như trên | Như trên (2 tiếng "meo" ngắn, nhẹ) |
| `foley.CAT.IMPACT.0`, `.1` | Như trên | Như trên (2 tiếng "méo" gắt hơn) |

Có thể thành tạm sau khi `engine-dev` tải và đo (chưa biết lúc viết):
- 3 loop `music.*` nếu file `.mp3` vượt `1.5 MB`. Máy không có công cụ chuyển mã, nên khi đó user cần cấp bản `.ogg` nhỏ hơn của chính bài đó, hoặc chọn bài khác.
- Bất kỳ file `sfx` nào vượt `64 KB` hoặc `1.5s`, hoặc có tên không tồn tại trong gói và không có file kế tiếp cùng nhóm.
- Mọi cue của 1 gói nếu trang gói hoặc `License.txt` không ghi CC0.

## Cue tổng hợp hiện có (T6, T6b)

- `fx.voice` của 84 món ở GDD Phụ lục D: `37` món dùng sóng `SQUARE` (`24`) hoặc `SAWTOOTH` (`13`), là nhóm dễ chói; không món nào quá `2000 Hz` (trần của `item.schema.json`). V3 xử lý cả nhóm bằng low-pass `2000 Hz` thay vì đổi dữ liệu từng món.
- Tiếng mèo khi hover lồng và tiếng xu của T6 được thay bằng `voice.cageMeow` và `sfx.coin`.
- Chưa lập bảng dạng sóng và cao độ của các cue Shop / Battle viết trong `app/audio/` (giật dây, bạt, nắp thùng, Tiến hóa, nút xúc giác, hết tiền, đòn, Crit, Block, từng hệ): phiên này không đọc code frontend. `ui-dev` ghi bảng đó vào báo cáo V2.

## Phần của V0 đã bỏ

Số đo VFX "trước" và ảnh "trước" (Canvas, lưới Balo, màn chọn Class, màn sau replay, Victory, Game Over) không làm: V5 và V6 đã xong và mốc `288–907` pixel đục mỗi frame do orchestrator đo đã ghi ở GDD 7.1 "Đòn nhìn thấy được".

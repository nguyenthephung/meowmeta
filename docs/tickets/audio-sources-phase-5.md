# Nguồn âm thanh Phase 5 (V0)

Tài liệu của ticket V0 (`docs/tickets/phase-5.md`). Luật dùng file ở GDD 7.1.1 "Âm thanh" (QV4, QV5, QV6). Architect lập danh sách ứng viên; `engine-dev` đã kiểm license bằng `curl`, tải, đo và sửa file này theo số đo thật ngày 2026-12-30. Cue nào đang là file, cue nào là tạm: xem `frontend/public/assets/audio/audio-manifest.json`.

## Cách đã kiểm license

- **OpenGameArt:** mỗi trang gói tải bằng `curl -sS --fail --max-time 60` (không cần User-Agent trình duyệt, trả `200`). Ô license của mọi trang dưới đây ghi "License(s): CC0" và trỏ tới `http://creativecommons.org/publicdomain/zero/1.0/`.
- **kenney.nl không đọc được trong phiên này:** lệnh `curl` kèm User-Agent trình duyệt bị lớp chặn lệnh của Kiro từ chối; `curl` không kèm User-Agent đó nhận `403`. Không thử cách khác.
- **Gói Kenney lấy từ bản do chính Kenney đăng trên OpenGameArt** (trang ghi tác giả "Kenney"): K2, K3, K4, K5. Mỗi zip có file license ghi CC0, câu trích ở `frontend/public/assets/ui/LICENSES.md`.
- **K1 Impact Sounds không có nguồn tải được:** tìm `opengameart.org/art-search-advanced?keys=kenney` (loại Sound Effect và Music) ra 10 bài, không có Impact Sounds; `opengameart.org/content/impact-sounds` trả `404`. Mọi cue của K1 là `SYNTH_PLACEHOLDER`.
- Agent không nghe được. File chọn theo tên của bảng architect; user nghe và duyệt ở `/dev/audio`, đổi file bằng manifest (GDD 7.1.1 "Các bước đổi 1 file").

## Gói nguồn

| ID | Gói | Tác giả | Trang đã đọc license | File tải (byte) | License | Dùng |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| K1 | Impact Sounds | Kenney | https://kenney.nl/assets/impact-sounds (chưa đọc được) | chưa tải được | chưa kiểm | không; 28 cue tạm |
| K2 | 50 RPG sound effects (RPG Audio) | Kenney | https://opengameart.org/content/50-rpg-sound-effects | `RPGsounds_Kenney.zip` (690952), 51 file `.ogg` | CC0, trang và `license.txt` | có |
| K3 | Interface Sounds | Kenney | https://opengameart.org/content/interface-sounds | `kenney_interfaceSounds.zip` (834536), 100 file `.ogg` | CC0, trang và `License.txt` | có |
| K4 | 54 Casino sound effects (Casino Audio) | Kenney | https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips | `kenney_casino-audio.zip` (876839), 55 file `.ogg` | CC0, trang và `License.txt` | có |
| K5 | 85 Short music jingles (Music Jingles) | Kenney | https://opengameart.org/content/85-short-music-jingles | `jingleSounds_Kenney.zip` (1089319), 85 file `.ogg` | CC0, trang và `license.txt` | có |
| O1 | Town Theme RPG | cynicmusic | https://opengameart.org/content/town-theme-rpg | `TownTheme.mp3` (1316581) | CC0. Trang: "Attribution Instructions: cynicmusic.com pixelsphere.org" | có |
| O2 | Battle Theme A | cynicmusic | https://opengameart.org/content/battle-theme-a | `battleThemeA.mp3` (3289143; `95852 ms`) | CC0 | không: vượt `1.5 MB` |
| O3 | Crystal Cave (song18) | cynicmusic | https://opengameart.org/content/crystal-cave-song18 | `song18_0.mp3` (534852; trang hiện tên `song18.mp3`) | CC0. Trang: "Attribution Instructions: Credit pixelsphere.org / The Cynic Project. Please link to my website and notify me if you use the music." | có |
| O4 | 5 Chiptunes (Action) | SubspaceAudio | https://opengameart.org/content/5-chiptunes-action | `5 Action Chiptunes By Juhani Junkala.zip`, trang ghi `49.6 Mb` | CC0 | không: vượt trần tải `20 MB`, chưa tải |
| O5 | Menu Music | mrpoly | https://opengameart.org/content/menu-music | `awesomeness.wav`, trang ghi `8.4 Mb` | CC0 | không: `.wav`, chưa tải |
| O6 | Loading screen loop | HaelDB (trang ghi; bảng cũ ghi Brandon Morris) | https://opengameart.org/content/loading-screen-loop | `TremLoadingloopl.wav` `3.6 Mb`, `b423b42.wav` `4 Mb` | CC0 | không: `.wav`, chưa tải |
| X1 | Cat Purr & Meow | Kerzoven | https://opengameart.org/content/cat-purr-meow | 6 file `.wav` (bảng dưới) | CC0 | không: `.wav` và quá `64 KB` |

- URL tải của OpenGameArt là `https://opengameart.org/sites/default/files/<tên file>`.
- Ghi công theo lời xin của cynicmusic và Kenney không bắt buộc với CC0; câu xin đã chép vào `LICENSES.md`.
- Không có bài CC-BY 4.0 nào, nên không có bài nào cần user duyệt theo QV4.

## File đã commit và số đo

Số đo của `tools/.venv/bin/python tools/audio_report.py`. Mỗi file là bản sao nguyên byte của file nguồn, chỉ đổi tên. `gainPermille` đặt bằng `min(1000, ⌊1000 × 10^((−1 − peak) / 20)⌋)` để peak lúc phát `≤ −1 dBFS`.

### Kênh `music`

| Cue | Gói | File nguồn | Đường dẫn | Byte | ms | Kênh | Peak dBFS | RMS dBFS | Centroid Hz | `gainPermille` |
| :-- | :-- | :-- | :-- | --: | --: | :-: | --: | --: | --: | --: |
| `music.menu` | O3 | `song18_0.mp3` | `music/menu.mp3` | 534852 | 49562 | 2 | -0.00 | -15.65 | 556 | 891 |
| `music.shop` | O1 | `TownTheme.mp3` | `music/shop.mp3` | 1316581 | 97454 | 2 | -0.07 | -15.64 | 1267 | 898 |
| `music.win` | K5 | `jingles_STEEL00.ogg` | `music/win.ogg` | 15691 | 933 | 2 | -2.62 | -18.98 | 1248 | 1000 |
| `music.lose` | K5 | `jingles_SAX07.ogg` | `music/lose.ogg` | 30900 | 1740 | 2 | -10.55 | -20.00 | 1408 | 1000 |

- `loopStartMs` / `loopEndMs` của `music.menu` và `music.shop` là `0` và thời lượng đo được. User chỉnh trong manifest nếu nghe thấy vấp ở điểm lặp (file `.mp3` có khoảng lặng của bộ mã hóa ở đầu và cuối).
- `music.win` và `music.lose` chọn theo tên, chưa ai nghe. Gói K5 có 5 bộ, mỗi bộ 17 file: `jingles_{HIT,NES,PIZZA,SAX,STEEL}00`–`16` (bảng cũ ghi `PIZZI`).

### Kênh `sfx`

| Cue | Gói | File nguồn | Đường dẫn | Byte | ms | Kênh | Peak dBFS | RMS dBFS | Centroid Hz | `gainPermille` |
| :-- | :-- | :-- | :-- | --: | --: | :-: | --: | --: | --: | --: |
| `sfx.coin` | K2 | `handleCoins.ogg` | `sfx/coin.ogg` | 25394 | 846 | 2 | 0.19 | -28.83 | 8501 | 871 |
| `foley.METAL.HANDLE.0` | K2 | `metalClick.ogg` | `sfx/foley/metal-handle-0.ogg` | 13615 | 446 | 2 | -6.93 | -34.33 | 6367 | 1000 |
| `foley.METAL.HANDLE.1` | K2 | `metalLatch.ogg` | `sfx/foley/metal-handle-1.ogg` | 10208 | 261 | 2 | 1.62 | -20.44 | 8235 | 740 |
| `foley.METAL.HANDLE.2` | K2 | `metalPot1.ogg` | `sfx/foley/metal-handle-2.ogg` | 31619 | 1460 | 2 | 1.83 | -15.86 | 3864 | 722 |
| `foley.CLOTH.HANDLE.0` | K2 | `cloth1.ogg` | `sfx/foley/cloth-handle-0.ogg` | 16508 | 661 | 2 | -3.49 | -24.56 | 2320 | 1000 |
| `foley.CLOTH.HANDLE.1` | K2 | `cloth2.ogg` | `sfx/foley/cloth-handle-1.ogg` | 11787 | 415 | 2 | -7.94 | -28.71 | 2419 | 1000 |
| `foley.CLOTH.HANDLE.2` | K2 | `cloth3.ogg` | `sfx/foley/cloth-handle-2.ogg` | 12432 | 477 | 2 | -10.09 | -29.28 | 2074 | 1000 |
| `foley.LEATHER.HANDLE.0` | K2 | `handleSmallLeather.ogg` | `sfx/foley/leather-handle-0.ogg` | 10492 | 338 | 2 | -11.62 | -35.73 | 3885 | 1000 |
| `foley.LEATHER.HANDLE.1` | K2 | `handleSmallLeather2.ogg` | `sfx/foley/leather-handle-1.ogg` | 10028 | 307 | 2 | -16.47 | -39.92 | 6209 | 1000 |
| `foley.LEATHER.HANDLE.2` | K2 | `beltHandle1.ogg` | `sfx/foley/leather-handle-2.ogg` | 10820 | 277 | 2 | -3.29 | -28.23 | 11673 | 1000 |
| `foley.PAPER.HANDLE.0` | K4 | `card-slide-1.ogg` | `sfx/foley/paper-handle-0.ogg` | 8833 | 601 | 2 | -1.49 | -27.62 | 3301 | 1000 |
| `foley.PAPER.HANDLE.1` | K4 | `card-slide-2.ogg` | `sfx/foley/paper-handle-1.ogg` | 9042 | 584 | 2 | -0.96 | -25.49 | 4782 | 995 |
| `foley.PAPER.HANDLE.2` | K4 | `card-place-1.ogg` | `sfx/foley/paper-handle-2.ogg` | 9624 | 689 | 2 | -1.11 | -27.11 | 4057 | 1000 |
| `foley.PAPER.IMPACT.0` | K2 | `bookPlace1.ogg` | `sfx/foley/paper-impact-0.ogg` | 9901 | 277 | 2 | 0.76 | -17.99 | 3637 | 816 |
| `foley.PAPER.IMPACT.1` | K2 | `bookPlace2.ogg` | `sfx/foley/paper-impact-1.ogg` | 11185 | 354 | 2 | 0.66 | -18.22 | 3069 | 826 |
| `foley.PAPER.IMPACT.2` | K2 | `bookPlace3.ogg` | `sfx/foley/paper-impact-2.ogg` | 9570 | 261 | 2 | 1.01 | -17.41 | 3942 | 793 |
| `foley.GLASS.HANDLE.0` | K3 | `glass_001.ogg` | `sfx/foley/glass-handle-0.ogg` | 6103 | 278 | 1 | -1.03 | -20.09 | 2203 | 1000 |
| `foley.GLASS.HANDLE.1` | K3 | `glass_002.ogg` | `sfx/foley/glass-handle-1.ogg` | 4917 | 125 | 1 | -1.04 | -19.04 | 2298 | 1000 |
| `foley.GLASS.HANDLE.2` | K3 | `glass_003.ogg` | `sfx/foley/glass-handle-2.ogg` | 5732 | 124 | 1 | -0.95 | -16.36 | 2047 | 993 |
| `foley.FOOD.HANDLE.0` | K3 | `drop_001.ogg` | `sfx/foley/food-handle-0.ogg` | 5859 | 110 | 2 | -0.89 | -20.38 | 2100 | 987 |
| `foley.FOOD.HANDLE.1` | K3 | `drop_002.ogg` | `sfx/foley/food-handle-1.ogg` | 6411 | 191 | 2 | -1.06 | -19.83 | 795 | 1000 |
| `foley.FOOD.HANDLE.2` | K3 | `drop_003.ogg` | `sfx/foley/food-handle-2.ogg` | 6288 | 191 | 2 | -1.11 | -19.67 | 850 | 1000 |

- Tên file thật khác bảng cũ ở gói K4: `card-slide-1.ogg`, `card-slide-2.ogg`, `card-place-1.ogg` (bảng cũ ghi `cardSlide1`, `cardSlide2`, `cardPlace1`).
- Mọi file đạt QV5: `.ogg`, `≤ 64 KB`, `≤ 1.5s`. Chỉ 3 file `glass_*` là mono; QV5 không loại file stereo.

### Ngưỡng của V2 chưa đạt

- **Spectral centroid `≤ 3000 Hz`:** 13 file `sfx` vượt ngưỡng: `sfx.coin` (`8501`), 3 `METAL.HANDLE` (`6367`, `8235`, `3864`), 3 `LEATHER.HANDLE` (`3885`, `6209`, `11673`), 3 `PAPER.HANDLE` (`3301`, `4782`, `4057`), 3 `PAPER.IMPACT` (`3637`, `3069`, `3942`). `audio_report.py` trả exit `1` vì các file này.
  - Đã đo mọi file của K2, K3, K4: không file kim loại, da, bài, sách hay xu nào dưới `3000 Hz` (thấp nhất: `metalPot2` `3622`, `dropLeather` `3763`, `card-slide-1` `3301`, `bookPlace2` `3069`, `handleCoins2` `7278`). `chip-lay-3.ogg` của K4 (`1846 Hz`, `244 ms`) là tiếng chip duy nhất dưới ngưỡng; chưa dùng cho `sfx.coin` vì chưa ai nghe.
  - Không chuyển mã được nên không lọc được file. User nghe ở `/dev/audio` rồi chọn: giữ file, đổi cue về `SYNTH_PLACEHOLDER`, nâng ngưỡng, hoặc cho `ui-dev` thêm low-pass cho foley như đã làm với `fx.voice`.
- **Peak `≤ −1 dBFS`:** 11 file có peak của chính file trên `−1 dBFS` (cao nhất `metalPot1` `+1.83`, 2 loop `.mp3` `−0.00` và `−0.07`). `gainPermille` trong manifest hạ peak lúc phát của mọi cue xuống `≤ −1 dBFS`; `audio_report.py` kiểm peak lúc phát (cột `playedPeakDbfs`), không kiểm peak của file.

## Cue `SYNTH_PLACEHOLDER` (34 trong 60 cue) và file user cần cấp

Mọi cue tạm có `reason` trong manifest; `(cd tools && .venv/bin/python -m pytest tests/test_audio_manifest.py)` in danh sách này.

| Cue | Lý do | User cần cấp |
| :-- | :-- | :-- |
| `sfx.misplace`; 3 cue của mỗi nhóm `METAL.IMPACT`, `CLOTH.IMPACT`, `LEATHER.IMPACT`, `WOOD.HANDLE`, `WOOD.IMPACT`, `GLASS.IMPACT`, `CERAMIC.HANDLE`, `CERAMIC.IMPACT`, `FOOD.IMPACT` (28 cue) | Chưa tải được K1 Impact Sounds | `kenney_impact-sounds.zip`, tải bằng trình duyệt từ https://kenney.nl/assets/impact-sounds, đặt vào `raw-assets/audio/downloads/`. Tên file dự kiến của architect: `impactMetal_medium_000`–`002`, `impactSoft_medium_000`–`002`, `impactPunch_medium_000`–`002`, `impactWood_light_000`–`002`, `impactWood_medium_000`–`002`, `impactGlass_medium_000`–`002`, `impactPlate_light_000`–`002`, `impactPlate_medium_000`–`002`, `impactSoft_heavy_000`–`002`, `impactGeneric_light_002` |
| `voice.cageMeow`, `foley.CAT.HANDLE.0`, `.1`, `foley.CAT.IMPACT.0`, `.1` (5 cue) | X1 là CC0 nhưng chỉ có `.wav`, mọi file quá `64 KB`; không chuyển mã được | 5 file `.ogg` mono `≤ 64 KB`, `≤ 1.5s`, chuyển từ X1. Đã đo: `cat_mewfood.wav` `99450` byte `1127 ms`; `cat_mewpurr.wav` `124464` byte `1411 ms`; `cat_mewpurr2.wav` `213444` byte `2420 ms` và `cat_softmew.wav` `218620` byte `2478 ms` (2 file này cần cắt còn `≤ 1.5s`). Chưa tải `cat_purrsleepy_loop.wav` (`498.7 Kb`) và `cat_purractive_loop.wav` (`733.2 Kb`) |
| `music.battle` (1 cue) | O2 `battleThemeA.mp3` nặng `3289143` byte, vượt `1.5 MB`; O4 vượt trần tải | Bản `.ogg` hoặc `.mp3` `≤ 1.5 MB` của `battleThemeA.mp3` (`95852 ms`, tức bitrate `≤ 125 kbps`), hoặc 1 bài CC0 khác |

Âm tạm của từng cue (`wave`, `stepMs`, `notesHz`) nằm trong manifest. `CAT` và `voice.cageMeow` dùng giá trị của architect; 28 cue K1 và `music.battle` do `engine-dev` đặt, chưa ai nghe.

File có sẵn trong K2 có thể thay 1 phần K1 nếu user muốn, chưa dùng vì mỗi nhóm cần `2–3` biến thể: `dropLeather.ogg` (`11695` byte, `415 ms`, centroid `3763 Hz`) cho `LEATHER.IMPACT`.

## Cue tổng hợp hiện có (T6, T6b)

- `fx.voice` của 84 món ở GDD Phụ lục D: `37` món dùng sóng `SQUARE` (`24`) hoặc `SAWTOOTH` (`13`), là nhóm dễ chói; không món nào quá `2000 Hz` (trần của `item.schema.json`). V3 xử lý cả nhóm bằng low-pass `2000 Hz` thay vì đổi dữ liệu từng món.
- Tiếng mèo khi hover lồng và tiếng xu của T6 được thay bằng `voice.cageMeow` và `sfx.coin`.
- Chưa lập bảng dạng sóng và cao độ của các cue Shop / Battle viết trong `app/audio/` (giật dây, bạt, nắp thùng, Tiến hóa, nút xúc giác, hết tiền, đòn, Crit, Block, từng hệ): phiên này không đọc code frontend. `ui-dev` ghi bảng đó vào báo cáo V2.

## Phần của V0 đã bỏ

Số đo VFX "trước" và ảnh "trước" (Canvas, lưới Balo, màn chọn Class, màn sau replay, Victory, Game Over) không làm: V5 và V6 đã xong và mốc `288–907` pixel đục mỗi frame do orchestrator đo đã ghi ở GDD 7.1 "Đòn nhìn thấy được".

# Nguồn âm thanh Phase 5 (V0)

Tài liệu của ticket V0 (`docs/tickets/phase-5.md`). Luật dùng file ở GDD 7.1.1 "Âm thanh" (QV4, QV5, QV6). Architect lập danh sách ứng viên; `engine-dev` đã kiểm license bằng `curl`, tải, đo và sửa file này theo số đo thật ngày 2026-12-30 (2 lượt: lượt đầu K2–K5, O1, O3; lượt 2 sau khi GDD 7.1.1 "Định dạng và cỡ" nâng trần loop lên `4 MB` và cho chuyển mã bằng `tools/normalize_audio.py`). Cue nào đang là file, cue nào là tạm: xem `frontend/public/assets/audio/audio-manifest.json`.

## Cách đã kiểm license

- **OpenGameArt:** mỗi trang gói và mỗi file tải bằng `curl --fail --max-time 60 --max-filesize 20M`, không thêm header nào, tối đa 2 lần mỗi file (mọi file được ngay lần đầu, trả `200`). Ô license của mọi trang đã dùng chỉ ghi "License(s): CC0".
- **kenney.nl:** site trả `403` cho client không phải trình duyệt và đặt link tải sau 1 bước trên trình duyệt. Không giả User-Agent và không script link tải của site này: gói nào chỉ có ở kenney.nl thì user tự tải bằng tay trên trình duyệt.
- **Gói Kenney lấy từ bản do chính Kenney đăng trên OpenGameArt** (trang ghi tác giả "Kenney"): K2, K3, K4, K5. Mỗi zip có file license ghi CC0, câu trích ở `frontend/public/assets/ui/LICENSES.md`.
- **K1 Impact Sounds không có trên OpenGameArt** (tìm `opengameart.org/art-search-advanced?keys=kenney` ra 10 bài, không có gói này; `opengameart.org/content/impact-sounds` trả `404`), nên nó là file user tự tải bằng tay nếu muốn dùng. 28 cue từng chờ K1 nay lấy từ các gói CC0 khác của OpenGameArt (R1, R2, R3, A1, V1 dưới đây).
- **Chuyển mã:** chỉ `tools/normalize_audio.py` (`soundfile`): `.wav` sang `.ogg` Vorbis, trộn về mono, cắt còn `1.5s` kèm fade `20 ms` ở chỗ cắt. Chỉ chạy trên nguồn CC0 (X1, A1, V1). File `.ogg` / `.mp3` nguồn được chép nguyên byte.
- Agent không nghe được. File chọn theo tên của bảng architect; user nghe và duyệt ở `/dev/audio`, đổi file bằng manifest (GDD 7.1.1 "Các bước đổi 1 file").

## Gói nguồn

| ID | Gói | Tác giả | Trang đã đọc license | File tải (byte) | License | Dùng |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| K1 | Impact Sounds | Kenney | https://kenney.nl/assets/impact-sounds (agent không đọc được, xem trên) | user tự tải bằng trình duyệt nếu muốn | chưa kiểm | không |
| K2 | 50 RPG sound effects (RPG Audio) | Kenney | https://opengameart.org/content/50-rpg-sound-effects | `RPGsounds_Kenney.zip` (690952), 51 file `.ogg` | CC0, trang và `license.txt` | có |
| K3 | Interface Sounds | Kenney | https://opengameart.org/content/interface-sounds | `kenney_interfaceSounds.zip` (834536), 100 file `.ogg` | CC0, trang và `License.txt` | có |
| K4 | 54 Casino sound effects (Casino Audio) | Kenney | https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips | `kenney_casino-audio.zip` (876839), 55 file `.ogg` | CC0, trang và `License.txt` | có |
| K5 | 85 Short music jingles (Music Jingles) | Kenney | https://opengameart.org/content/85-short-music-jingles | `jingleSounds_Kenney.zip` (1089319), 85 file `.ogg` | CC0, trang và `license.txt` | có |
| O1 | Town Theme RPG | cynicmusic | https://opengameart.org/content/town-theme-rpg | `TownTheme.mp3` (1316581) | CC0. Trang: "Attribution Instructions: cynicmusic.com pixelsphere.org" | có |
| O2 | Battle Theme A | cynicmusic | https://opengameart.org/content/battle-theme-a | `battleThemeA.mp3` (3289143; `95852 ms`) | CC0. Trang: "CC0 Public Domain license is the best!" | có (`music.battle`, trần loop `4 MB`) |
| O3 | Crystal Cave (song18) | cynicmusic | https://opengameart.org/content/crystal-cave-song18 | `song18_0.mp3` (534852; trang hiện tên `song18.mp3`) | CC0. Trang: "Attribution Instructions: Credit pixelsphere.org / The Cynic Project. Please link to my website and notify me if you use the music." | có |
| O4 | 5 Chiptunes (Action) | SubspaceAudio | https://opengameart.org/content/5-chiptunes-action | `5 Action Chiptunes By Juhani Junkala.zip`, trang ghi `49.6 Mb` | CC0 | không: vượt trần tải `20 MB`, chưa tải |
| O5 | Menu Music | mrpoly | https://opengameart.org/content/menu-music | `awesomeness.wav`, trang ghi `8.4 Mb` | CC0 | không: `.wav`, chưa tải |
| O6 | Loading screen loop | HaelDB (trang ghi; bảng cũ ghi Brandon Morris) | https://opengameart.org/content/loading-screen-loop | `TremLoadingloopl.wav` `3.6 Mb`, `b423b42.wav` `4 Mb` | CC0 | không: `.wav`, chưa tải |
| X1 | Cat Purr & Meow | Kerzoven | https://opengameart.org/content/cat-purr-meow | 4 file `.wav` đã tải: `cat_mewfood.wav` (99450), `cat_mewpurr.wav` (124464), `cat_mewpurr2.wav` (213444), `cat_softmew.wav` (218620) | CC0. Trang: "I could not find suiteable cat mews with CC0 licence, so I took the day to record some with my limited equipment." | có, qua `normalize_audio.py` |
| R1 | 75 CC0 breaking / falling / hit sfx | rubberduck | https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx | `sfx_breaking_and_falling.zip` (1624406), 75 file `.ogg` | CC0 | có |
| R2 | 80 CC0 RPG SFX | rubberduck | https://opengameart.org/content/80-cc0-rpg-sfx | `80-CC0-RPG-SFX_0.zip` (1845114), 80 file `.ogg` | CC0 | có |
| R3 | 100 CC0 SFX | rubberduck | https://opengameart.org/content/100-cc0-sfx | `100-CC0-SFX_0.zip` (2921904), 100 file `.ogg` | CC0 | có |
| A1 | RPG Sound Pack | artisticdude | https://opengameart.org/content/rpg-sound-pack | `rpg_sound_pack.zip` (12465564), 96 file `.wav` | CC0 | có, qua `normalize_audio.py` |
| V1 | Fantasy Weapons and Apparel SFX Library | Vehicle | https://opengameart.org/content/fantasy-weapons-and-apparel-sfx-library | `weapons-apparel.zip` (12608099), 126 file `.wav` | CC0, trang và `readme.txt`: "Distributed under Creative Commons Zero" | có, qua `normalize_audio.py` |
| R4 | 100 CC0 metal and wood SFX | rubberduck | https://opengameart.org/content/100-cc0-metal-and-wood-sfx | `100-CC0-wood-metal-SFX.zip` (1990361), 100 file `.ogg` | CC0 | không: đủ file từ R1, R2; để dự phòng |
| R5 | 100 CC0 SFX #2 | rubberduck | https://opengameart.org/content/100-cc0-sfx-2 | `sfx_100_v2.zip` (2367871), 100 file `.ogg` | CC0 | không; để dự phòng |
| V2 | Fantasy Sound Effects (Tinysized SFX) | Vehicle | https://opengameart.org/content/fantasy-sound-effects-tinysized-sfx | `tinysized.zip` (13235099), 96 file `.wav` | CC0 | không; để dự phòng |
| I1 | 37 hits/punches | Independent.nu | https://opengameart.org/content/37-hitspunches | `independent_nu_ljudbank-hits_and_punches.7z` (1684480), 37 file `.flac` | CC0 | không: `.flac`, `normalize_audio.py` chỉ nhận `.wav` |
| Q1 | 12 wet towel hitting/falling/punching floor sounds | qubodup | https://opengameart.org/content/12-wet-towel-hittingfallingpunching-floor-sounds | `wet_towel_on_floor.7z` (1206466), 12 file `.flac` | CC0 trên trang ("Also available under CC0 as of 2024-08-24. Ignore the txt file in the 7z that says otherwise."); file txt trong gói ghi MIT/ZLIB/newBSD | không: `.flac` |

- URL tải của OpenGameArt là `https://opengameart.org/sites/default/files/<tên file>`.
- Ghi công theo lời xin của cynicmusic và Kenney không bắt buộc với CC0; câu xin đã chép vào `LICENSES.md`.
- Không có bài CC-BY 4.0 nào, nên không có bài nào cần user duyệt theo QV4.

## File đã commit và số đo

Số đo của `tools/.venv/bin/python tools/audio_report.py` trên file đã commit (55 file, tổng `5926124` byte, trần `10 MB`). File nguồn `.ogg` / `.mp3` là bản sao nguyên byte, chỉ đổi tên; file ghi "(chuyển mã)" do `tools/normalize_audio.py` tạo từ `.wav`. `gainPermille` đặt bằng `min(1000, ⌊1000 × 10^((−1 − peak) / 20)⌋)` để peak lúc phát `≤ −1 dBFS`.

### Kênh `music`

| Cue | Gói | File nguồn | Đường dẫn | Byte | ms | Kênh | Peak dBFS | RMS dBFS | Centroid Hz | `gainPermille` |
| :-- | :-- | :-- | :-- | --: | --: | :-: | --: | --: | --: | --: |
| `music.menu` | O3 | `song18_0.mp3` | `music/menu.mp3` | 534852 | 49562 | 2 | -0.00 | -15.65 | 556 | 891 |
| `music.shop` | O1 | `TownTheme.mp3` | `music/shop.mp3` | 1316581 | 97454 | 2 | -0.07 | -15.64 | 1267 | 898 |
| `music.battle` | O2 | `battleThemeA.mp3` | `music/battle.mp3` | 3289143 | 95852 | 2 | -0.65 | -13.09 | 2982 | 960 |
| `music.win` | K5 | `jingles_STEEL00.ogg` | `music/win.ogg` | 15691 | 933 | 2 | -2.62 | -18.98 | 1248 | 1000 |
| `music.lose` | K5 | `jingles_SAX07.ogg` | `music/lose.ogg` | 30900 | 1740 | 2 | -10.55 | -20.00 | 1408 | 1000 |

- `loopStartMs` / `loopEndMs` của 3 loop là `0` và thời lượng đo được. User chỉnh trong manifest nếu nghe thấy vấp ở điểm lặp (file `.mp3` có khoảng lặng của bộ mã hóa ở đầu và cuối).
- `music.win` và `music.lose` chọn theo tên, chưa ai nghe. Gói K5 có 5 bộ, mỗi bộ 17 file: `jingles_{HIT,NES,PIZZA,SAX,STEEL}00`–`16` (bảng cũ ghi `PIZZI`).

### Kênh `voice`

| Cue | Gói | File nguồn | Đường dẫn | Byte | ms | Kênh | Peak dBFS | RMS dBFS | Centroid Hz | `gainPermille` |
| :-- | :-- | :-- | :-- | --: | --: | :-: | --: | --: | --: | --: |
| `voice.cageMeow` | X1 | `cat_softmew.wav` (chuyển mã) | `voice/cage-meow.ogg` | 17044 | 1500 | 1 | -1.51 | -18.25 | 1490 | 1000 |

### Kênh `sfx`

| Cue | Gói | File nguồn | Đường dẫn | Byte | ms | Kênh | Peak dBFS | RMS dBFS | Centroid Hz | `gainPermille` |
| :-- | :-- | :-- | :-- | --: | --: | :-: | --: | --: | --: | --: |
| `sfx.coin` | K2 | `handleCoins.ogg` | `sfx/coin.ogg` | 25394 | 846 | 2 | 0.19 | -28.83 | 8501 | 871 |
| `sfx.misplace` | R3 | `hit_04.ogg` | `sfx/misplace.ogg` | 22089 | 451 | 2 | -4.94 | -23.84 | 1459 | 1000 |
| `foley.METAL.HANDLE.0` | K2 | `metalClick.ogg` | `sfx/foley/metal-handle-0.ogg` | 13615 | 446 | 2 | -6.93 | -34.33 | 6367 | 1000 |
| `foley.METAL.HANDLE.1` | K2 | `metalLatch.ogg` | `sfx/foley/metal-handle-1.ogg` | 10208 | 261 | 2 | 1.62 | -20.44 | 8235 | 740 |
| `foley.METAL.HANDLE.2` | K2 | `metalPot1.ogg` | `sfx/foley/metal-handle-2.ogg` | 31619 | 1460 | 2 | 1.83 | -15.86 | 3864 | 722 |
| `foley.METAL.IMPACT.0` | R1 | `bfh1_metal_hit_02.ogg` | `sfx/foley/metal-impact-0.ogg` | 23524 | 550 | 2 | -2.09 | -22.30 | 3395 | 1000 |
| `foley.METAL.IMPACT.1` | R1 | `bfh1_metal_hit_05.ogg` | `sfx/foley/metal-impact-1.ogg` | 15916 | 330 | 2 | -4.05 | -23.56 | 3341 | 1000 |
| `foley.METAL.IMPACT.2` | R1 | `bfh1_metal_hit_06.ogg` | `sfx/foley/metal-impact-2.ogg` | 18001 | 371 | 2 | -2.20 | -25.07 | 3922 | 1000 |
| `foley.CLOTH.HANDLE.0` | K2 | `cloth1.ogg` | `sfx/foley/cloth-handle-0.ogg` | 16508 | 661 | 2 | -3.49 | -24.56 | 2320 | 1000 |
| `foley.CLOTH.HANDLE.1` | K2 | `cloth2.ogg` | `sfx/foley/cloth-handle-1.ogg` | 11787 | 415 | 2 | -7.94 | -28.71 | 2419 | 1000 |
| `foley.CLOTH.HANDLE.2` | K2 | `cloth3.ogg` | `sfx/foley/cloth-handle-2.ogg` | 12432 | 477 | 2 | -10.09 | -29.28 | 2074 | 1000 |
| `foley.CLOTH.IMPACT.0` | A1 | `cloth-heavy.wav` (chuyển mã) | `sfx/foley/cloth-impact-0.ogg` | 6768 | 408 | 1 | -1.58 | -19.48 | 2505 | 1000 |
| `foley.CLOTH.IMPACT.1` | A1 | `cloth.wav` (chuyển mã) | `sfx/foley/cloth-impact-1.ogg` | 7476 | 458 | 1 | -0.65 | -20.72 | 2053 | 960 |
| `foley.LEATHER.HANDLE.0` | K2 | `handleSmallLeather.ogg` | `sfx/foley/leather-handle-0.ogg` | 10492 | 338 | 2 | -11.62 | -35.73 | 3885 | 1000 |
| `foley.LEATHER.HANDLE.1` | K2 | `handleSmallLeather2.ogg` | `sfx/foley/leather-handle-1.ogg` | 10028 | 307 | 2 | -16.47 | -39.92 | 6209 | 1000 |
| `foley.LEATHER.HANDLE.2` | K2 | `beltHandle1.ogg` | `sfx/foley/leather-handle-2.ogg` | 10820 | 277 | 2 | -3.29 | -28.23 | 11673 | 1000 |
| `foley.LEATHER.IMPACT.0` | V1 | `boots-leather-jump-01.wav` (chuyển mã) | `sfx/foley/leather-impact-0.ogg` | 8312 | 496 | 1 | -0.01 | -20.68 | 1782 | 892 |
| `foley.LEATHER.IMPACT.1` | V1 | `boots-leather-jump-02.wav` (chuyển mã) | `sfx/foley/leather-impact-1.ogg` | 10325 | 857 | 1 | -0.05 | -24.29 | 1292 | 896 |
| `foley.LEATHER.IMPACT.2` | V1 | `boots-leather-jump-03.wav` (chuyển mã) | `sfx/foley/leather-impact-2.ogg` | 7627 | 461 | 1 | -0.04 | -25.37 | 1018 | 895 |
| `foley.PAPER.HANDLE.0` | K4 | `card-slide-1.ogg` | `sfx/foley/paper-handle-0.ogg` | 8833 | 601 | 2 | -1.49 | -27.62 | 3301 | 1000 |
| `foley.PAPER.HANDLE.1` | K4 | `card-slide-2.ogg` | `sfx/foley/paper-handle-1.ogg` | 9042 | 584 | 2 | -0.96 | -25.49 | 4782 | 995 |
| `foley.PAPER.HANDLE.2` | K4 | `card-place-1.ogg` | `sfx/foley/paper-handle-2.ogg` | 9624 | 689 | 2 | -1.11 | -27.11 | 4057 | 1000 |
| `foley.PAPER.IMPACT.0` | K2 | `bookPlace1.ogg` | `sfx/foley/paper-impact-0.ogg` | 9901 | 277 | 2 | 0.76 | -17.99 | 3637 | 816 |
| `foley.PAPER.IMPACT.1` | K2 | `bookPlace2.ogg` | `sfx/foley/paper-impact-1.ogg` | 11185 | 354 | 2 | 0.66 | -18.22 | 3069 | 826 |
| `foley.PAPER.IMPACT.2` | K2 | `bookPlace3.ogg` | `sfx/foley/paper-impact-2.ogg` | 9570 | 261 | 2 | 1.01 | -17.41 | 3942 | 793 |
| `foley.WOOD.HANDLE.0` | R2 | `item_wood_01.ogg` | `sfx/foley/wood-handle-0.ogg` | 22789 | 542 | 2 | 0.02 | -23.33 | 3984 | 888 |
| `foley.WOOD.HANDLE.1` | R2 | `item_wood_02.ogg` | `sfx/foley/wood-handle-1.ogg` | 13988 | 263 | 2 | -6.73 | -28.26 | 3359 | 1000 |
| `foley.WOOD.HANDLE.2` | R2 | `item_wood_03.ogg` | `sfx/foley/wood-handle-2.ogg` | 18291 | 326 | 2 | -0.39 | -20.77 | 4184 | 931 |
| `foley.WOOD.IMPACT.0` | R1 | `bfh1_wood_hit_01.ogg` | `sfx/foley/wood-impact-0.ogg` | 11603 | 248 | 2 | -1.63 | -21.72 | 1545 | 1000 |
| `foley.WOOD.IMPACT.1` | R1 | `bfh1_wood_hit_02.ogg` | `sfx/foley/wood-impact-1.ogg` | 13514 | 281 | 2 | -2.06 | -18.71 | 1684 | 1000 |
| `foley.WOOD.IMPACT.2` | R1 | `bfh1_wood_hit_03.ogg` | `sfx/foley/wood-impact-2.ogg` | 14848 | 403 | 2 | -2.27 | -25.93 | 2236 | 1000 |
| `foley.GLASS.HANDLE.0` | K3 | `glass_001.ogg` | `sfx/foley/glass-handle-0.ogg` | 6103 | 278 | 1 | -1.03 | -20.09 | 2203 | 1000 |
| `foley.GLASS.HANDLE.1` | K3 | `glass_002.ogg` | `sfx/foley/glass-handle-1.ogg` | 4917 | 125 | 1 | -1.04 | -19.04 | 2298 | 1000 |
| `foley.GLASS.HANDLE.2` | K3 | `glass_003.ogg` | `sfx/foley/glass-handle-2.ogg` | 5732 | 124 | 1 | -0.95 | -16.36 | 2047 | 993 |
| `foley.GLASS.IMPACT.0` | R1 | `bfh1_glass_hit_01.ogg` | `sfx/foley/glass-impact-0.ogg` | 11267 | 302 | 2 | -2.08 | -23.25 | 6459 | 1000 |
| `foley.GLASS.IMPACT.1` | R1 | `bfh1_glass_hit_02.ogg` | `sfx/foley/glass-impact-1.ogg` | 14091 | 333 | 2 | -3.46 | -20.76 | 6912 | 1000 |
| `foley.CERAMIC.HANDLE.0` | R3 | `dishes_02.ogg` | `sfx/foley/ceramic-handle-0.ogg` | 28322 | 612 | 2 | 0.03 | -21.99 | 4816 | 887 |
| `foley.CERAMIC.HANDLE.1` | R3 | `dishes_04.ogg` | `sfx/foley/ceramic-handle-1.ogg` | 27675 | 612 | 2 | -1.94 | -24.15 | 3937 | 1000 |
| `foley.CERAMIC.IMPACT.0` | R3 | `dishes_01.ogg` | `sfx/foley/ceramic-impact-0.ogg` | 35324 | 794 | 2 | 0.05 | -22.15 | 4641 | 886 |
| `foley.CERAMIC.IMPACT.1` | R3 | `dishes_03.ogg` | `sfx/foley/ceramic-impact-1.ogg` | 33915 | 729 | 2 | -1.60 | -23.96 | 4135 | 1000 |
| `foley.FOOD.HANDLE.0` | K3 | `drop_001.ogg` | `sfx/foley/food-handle-0.ogg` | 5859 | 110 | 2 | -0.89 | -20.38 | 2100 | 987 |
| `foley.FOOD.HANDLE.1` | K3 | `drop_002.ogg` | `sfx/foley/food-handle-1.ogg` | 6411 | 191 | 2 | -1.06 | -19.83 | 795 | 1000 |
| `foley.FOOD.HANDLE.2` | K3 | `drop_003.ogg` | `sfx/foley/food-handle-2.ogg` | 6288 | 191 | 2 | -1.11 | -19.67 | 850 | 1000 |
| `foley.FOOD.IMPACT.0` | R3 | `plop_01.ogg` | `sfx/foley/food-impact-0.ogg` | 14327 | 300 | 2 | 0.08 | -27.45 | 1962 | 882 |
| `foley.FOOD.IMPACT.1` | R3 | `plop_02.ogg` | `sfx/foley/food-impact-1.ogg` | 17177 | 359 | 2 | 0.08 | -21.96 | 2511 | 883 |
| `foley.CAT.HANDLE.0` | X1 | `cat_mewpurr.wav` (chuyển mã) | `sfx/foley/cat-handle-0.ogg` | 17288 | 1411 | 1 | -2.54 | -17.04 | 2233 | 1000 |
| `foley.CAT.HANDLE.1` | X1 | `cat_mewpurr2.wav` (chuyển mã) | `sfx/foley/cat-handle-1.ogg` | 17523 | 1500 | 1 | -5.47 | -21.35 | 1958 | 1000 |
| `foley.CAT.IMPACT.0` | X1 | `cat_mewfood.wav` (chuyển mã) | `sfx/foley/cat-impact-0.ogg` | 14582 | 1127 | 1 | -5.23 | -25.49 | 2217 | 1000 |
| `foley.CAT.IMPACT.1` | X1 | `cat_softmew.wav` (chuyển mã) | `sfx/foley/cat-impact-1.ogg` | 17044 | 1500 | 1 | -1.51 | -18.25 | 1490 | 1000 |

- Tên file thật khác bảng cũ ở gói K4: `card-slide-1.ogg`, `card-slide-2.ogg`, `card-place-1.ogg` (bảng cũ ghi `cardSlide1`, `cardSlide2`, `cardPlace1`).
- Mọi file đạt QV5: `.ogg`, `≤ 64 KB`, `≤ 1.5s`. 13 file mono (3 `glass_*` của K3 và 10 file chuyển mã); QV5 không loại file stereo.
- 5 nhóm có 2 biến thể vì gói nguồn không có file thứ 3 hợp tên: `CLOTH.IMPACT`, `GLASS.IMPACT`, `CERAMIC.HANDLE`, `CERAMIC.IMPACT`, `FOOD.IMPACT` (cùng 2 nhóm `CAT`). Manifest vì thế có `55` cue thay cho `60`.
- `cat_softmew.wav` dùng cho 2 cue (`voice.cageMeow` và `foley.CAT.IMPACT.1`, 2 file `.ogg` giống nhau): X1 có 4 bản thu tiếng kêu cho 5 cue. `cat_mewpurr2.wav` (`2420 ms`) và `cat_softmew.wav` (`2478 ms`) bị cắt còn `1500 ms` đầu.

### Kiểm của `audio_report.py`

- **Peak `≤ −1 dBFS` sau `gainPermille`:** mọi file đạt, exit `0`. 22 file có peak của chính file trên `−1 dBFS` (cao nhất `metalPot1` `+1.83`); `gainPermille` hạ peak lúc phát xuống `≤ −1 dBFS` (cột `playedPeakDbfs` của tool).
- **Danh sách "user nghe lại"** (file `sfx` / `voice` có spectral centroid `> 3000 Hz`, không làm exit `1`): 25 file. `sfx.coin` (`8501`); `METAL.HANDLE` (`6367`, `8235`, `3864`); `METAL.IMPACT` (`3395`, `3341`, `3922`); `LEATHER.HANDLE` (`3885`, `6209`, `11673`); `PAPER.HANDLE` (`3301`, `4782`, `4057`); `PAPER.IMPACT` (`3637`, `3069`, `3942`); `WOOD.HANDLE` (`3984`, `3359`, `4184`); `GLASS.IMPACT` (`6459`, `6912`); `CERAMIC.HANDLE` (`4816`, `3937`); `CERAMIC.IMPACT` (`4641`, `4135`). User nghe ở `/dev/audio`.

## Cue `SYNTH_PLACEHOLDER` (0 trong 55 cue) và file user cần cấp

`(cd tools && .venv/bin/python -m pytest tests/test_audio_manifest.py)` in danh sách cue tạm (hiện rỗng) và danh sách "user nghe lại".

Không cue nào còn thiếu file, nên danh sách "user cần cấp" rỗng. Agent không nghe được; các cue dưới đây chọn theo tên file và thời lượng đo, tên file không khớp hẳn với nghĩa của cue, user nên nghe trước:

| Cue | File đã chọn | Vì sao cần nghe | Thay bằng gì nếu không hợp |
| :-- | :-- | :-- | :-- |
| `sfx.misplace` | R3 `hit_04.ogg` | tên chỉ ghi "hit"; chọn vì centroid thấp nhất (`1459 Hz`) trong 4 file `hit_*` | K1 `impactGeneric_light_002` (user tự tải), hoặc R1 `bfh1_hit_02.ogg` (`984 Hz`, `797 ms`) |
| `foley.CLOTH.IMPACT.0`, `.1` | A1 `cloth-heavy.wav`, `cloth.wav` | là tiếng vải ở túi đồ, không phải tiếng va đập | K1 `impactSoft_medium_000`–`002`; hoặc Q1 (khăn ướt rơi xuống sàn, `.flac`) nếu cho `normalize_audio.py` nhận `.flac` |
| `foley.LEATHER.IMPACT.0`–`.2` | V1 `boots-leather-jump-01`–`03.wav` | là tiếng giày da tiếp đất | K1 `impactPunch_medium_000`–`002`; K2 `dropLeather.ogg` (chỉ có 1 file); I1 (`.flac`) |
| `foley.CERAMIC.HANDLE.*`, `foley.CERAMIC.IMPACT.*` | R3 `dishes_01`–`04.ogg` | tên không tách cầm / va đập; 2 file ngắn hơn (`612 ms`) vào `HANDLE` | K1 `impactPlate_light_*`, `impactPlate_medium_*` |
| `foley.FOOD.IMPACT.0`, `.1` | R3 `plop_01.ogg`, `plop_02.ogg` | "plop" có thể là tiếng rơi xuống nước | K1 `impactSoft_heavy_000`–`002` |
| `foley.CAT.IMPACT.1` | X1 `cat_softmew.wav` | trùng âm với `voice.cageMeow` | 1 bản thu mèo CC0 khác |

Muốn dùng K1 thì user tải `kenney_impact-sounds.zip` bằng trình duyệt từ https://kenney.nl/assets/impact-sounds, đặt vào `raw-assets/audio/downloads/`, rồi đổi file theo GDD 7.1.1 "Các bước đổi 1 file".

## Cue tổng hợp hiện có (T6, T6b)

- `fx.voice` của 84 món ở GDD Phụ lục D: `37` món dùng sóng `SQUARE` (`24`) hoặc `SAWTOOTH` (`13`), là nhóm dễ chói; không món nào quá `2000 Hz` (trần của `item.schema.json`). V3 xử lý cả nhóm bằng low-pass `2000 Hz` thay vì đổi dữ liệu từng món.
- Tiếng mèo khi hover lồng và tiếng xu của T6 được thay bằng `voice.cageMeow` và `sfx.coin`.
- Chưa lập bảng dạng sóng và cao độ của các cue Shop / Battle viết trong `app/audio/` (giật dây, bạt, nắp thùng, Tiến hóa, nút xúc giác, hết tiền, đòn, Crit, Block, từng hệ): phiên này không đọc code frontend. `ui-dev` ghi bảng đó vào báo cáo V2.

## Phần của V0 đã bỏ

Số đo VFX "trước" và ảnh "trước" (Canvas, lưới Balo, màn chọn Class, màn sau replay, Victory, Game Over) không làm: V5 và V6 đã xong và mốc `288–907` pixel đục mỗi frame do orchestrator đo đã ghi ở GDD 7.1 "Đòn nhìn thấy được".

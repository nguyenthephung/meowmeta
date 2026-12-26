# UI kit sources

Every file in this directory is built by `tools/build_ui_kit.py` from the packs below, all released under
[CC0 1.0 Universal (Public Domain Dedication)](https://creativecommons.org/publicdomain/zero/1.0/).
The build recolours each pixel to the Endesga 32 palette; no other artwork is used.

| Output | Pack | Author | Source | Licence |
| :-- | :-- | :-- | :-- | :-- |
| `pocket-tile.png`, `pocket-tile-{CHAOS,RICH,EMO,TECH}.png` (tile 14 plus a stitch ring) | UI Pack - Pixel Adventure | Kenney (kenney.nl) | https://kenney.nl/assets/ui-pack-pixel-adventure | CC0 1.0 |
| `panel-parchment.png` (tile 13) | UI Pack - Pixel Adventure | Kenney (kenney.nl) | https://kenney.nl/assets/ui-pack-pixel-adventure | CC0 1.0 |
| `panel-wood.png` (tile 1) | UI Pack - Pixel Adventure | Kenney (kenney.nl) | https://kenney.nl/assets/ui-pack-pixel-adventure | CC0 1.0 |
| `ribbon-banner.png` (tiles 56, 57, 58) | UI Pack - Pixel Adventure | Kenney (kenney.nl) | https://kenney.nl/assets/ui-pack-pixel-adventure | CC0 1.0 |
| `arena-bg.png` (floor, wall, window, rug, table and chair tiles) | Roguelike RPG Pack | Kenney (kenney.nl) | https://kenney.nl/assets/roguelike-rpg-pack | CC0 1.0 |
| `status/*.png`, `icon-log-book.png`, `icon-crossed-swords.png` | 496 pixel art icons for medieval/fantasy RPG | Henrique Lazarini (7Soul1) | https://opengameart.org/content/496-pixel-art-icons-for-medievalfantasy-rpg | CC0 1.0 |

Icon picks (source file in the 496-icon pack):

| Output | Source |
| :-- | :-- |
| `status/BLOCK.png` | `E_Wood01.png` |
| `status/HASTE.png` | `S_Thunder01.png` |
| `status/EMPOWER.png` | `S_Buff08.png` |
| `status/REGEN.png` | `S_Holy03.png` |
| `status/LUCK.png` | `I_Clover.png` |
| `status/VAMPIRISM.png` | `I_BatWing.png` |
| `status/THORNS.png` | `S_Earth04.png` |
| `status/POISON.png` | `S_Poison05.png` |
| `status/BURN.png` | `S_Fire03.png` |
| `status/BLIND.png` | `I_Eye.png` |
| `status/COLD.png` | `S_Ice02.png` |
| `icon-log-book.png` | `W_Book01.png` |
| `icon-crossed-swords.png` | `S_Magic08.png` |

To rebuild: download each pack, unzip it into `raw-assets/ui-kit/` (`ui-pack-pixel-adventure/`,
`roguelike-rpg-pack/`, `oga496/`), then run `tools/.venv/bin/python tools/build_ui_kit.py`.

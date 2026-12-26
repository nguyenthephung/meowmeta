"""Build frontend/public/assets/ui/ from the CC0 packs listed in its LICENSES.md.

Unzip each pack into raw-assets/ui-kit/<pack-dir>/ first (raw-assets/ is git-ignored).
Every output pixel is an Endesga 32 colour: tiles go through a hand-picked colour map,
icons and the arena background through nearest-colour quantization.
"""

from __future__ import annotations

import argparse
import sys
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from pathlib import Path

from PIL import Image

import pixelize

REPO_ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = REPO_ROOT / "raw-assets" / "ui-kit"
OUT_DIR = REPO_ROOT / "frontend" / "public" / "assets" / "ui"

ADVENTURE_TILES = Path("ui-pack-pixel-adventure/Tiles/Large tiles/Thick outline")
RPG_ICONS = Path("oga496")
RPG_SHEET = Path("roguelike-rpg-pack/Spritesheet/roguelikeSheet_transparent.png")
RPG_SHEET_COLUMNS = 57
RPG_TILE_PX = 16
RPG_TILE_PITCH = 17
ICON_PX = 32
ARENA_SIZE = (320, 180)

Rgb = tuple[int, int, int]
ColourMap = Mapping[str, str]

PARCHMENT: ColourMap = {
    "fff1d2": "ead4aa",
    "e8d0ac": "ead4aa",
    "c58747": "b86f50",
    "a3703a": "733e39",
    "6d4b27": "3e2731",
}
WOOD: ColourMap = {
    "c58747": "733e39",
    "a3703a": "3e2731",
    "6d4b27": "181425",
}
RIBBON: ColourMap = {
    "fff1d2": "ead4aa",
    "e2665b": "e43b44",
    "c6594f": "a22633",
    "8e3f38": "3e2731",
    "7b342e": "733e39",
}


@dataclass(frozen=True)
class PocketTint:
    bevel: str
    stitch: str


POCKET_TINTS: Mapping[str, PocketTint] = {
    "pocket-tile": PocketTint(bevel="b86f50", stitch="e4a672"),
    "pocket-tile-CHAOS": PocketTint(bevel="f77622", stitch="feae34"),
    "pocket-tile-RICH": PocketTint(bevel="feae34", stitch="fee761"),
    "pocket-tile-EMO": PocketTint(bevel="b55088", stitch="f6757a"),
    "pocket-tile-TECH": PocketTint(bevel="0099db", stitch="2ce8f5"),
}
POCKET_FILL = "733e39"
POCKET_RIM = "3e2731"
POCKET_STITCH_INSET = 5

STATUS_ICONS: Mapping[str, str] = {
    "BLOCK": "E_Wood01",
    "HASTE": "S_Thunder01",
    "EMPOWER": "S_Buff08",
    "REGEN": "S_Holy03",
    "LUCK": "I_Clover",
    "VAMPIRISM": "I_BatWing",
    "THORNS": "S_Earth04",
    "POISON": "S_Poison05",
    "BURN": "S_Fire03",
    "BLIND": "I_Eye",
    "COLD": "S_Ice02",
}
EMBLEM_ICONS: Mapping[str, str] = {
    "icon-log-book": "W_Book01",
    "icon-crossed-swords": "S_Magic08",
}

ARENA_COLOURS: ColourMap = {
    "b98b5e": "3e2731",
    "a87e54": "181425",
    "d9caa9": "733e39",
    "b4a78c": "3e2731",
    "e6dabf": "b86f50",
    "908570": "3e2731",
    "8f673f": "181425",
    "404040": "262b44",
    "c8a480": "733e39",
    "c66527": "a22633",
    "4ba86d": "193c3e",
    "57b57a": "265c42",
}

FLOOR, WALL_CAP, WALL_HIGH, WALL_LOW = 120, 699, 874, 869
WINDOW_TOP, WINDOW_BOTTOM = 159, 216
RUG = ((923, 924, 925), (980, 981, 982), (1037, 1038, 1039))
RUG_WIDTH = 8
CHAIRS_ROW, TABLE_ROW = (191, 191, 191), (198, 199, 313)
CHAIRS_BELOW = (192, 192, 192)
RUG_ORIGIN = (6, 8)


def hex_rgb(code: str) -> Rgb:
    return int(code[0:2], 16), int(code[2:4], 16), int(code[4:6], 16)


def recolour(image: Image.Image, colour_map: ColourMap) -> Image.Image:
    table = {hex_rgb(src): hex_rgb(dst) for src, dst in colour_map.items()}
    out = Image.new("RGBA", image.size, pixelize.TRANSPARENT)
    for y in range(image.height):
        for x in range(image.width):
            red, green, blue, alpha = image.getpixel((x, y))
            if alpha < pixelize.ALPHA_THRESHOLD:
                continue
            rgb = (red, green, blue)
            if rgb not in table:
                raise ValueError(f"colour #{red:02x}{green:02x}{blue:02x} has no Endesga 32 mapping")
            out.putpixel((x, y), (*table[rgb], 255))
    return out


def redmean_distance(a: Rgb, b: Rgb) -> int:
    mean_red = (a[0] + b[0]) // 2
    dr, dg, db = a[0] - b[0], a[1] - b[1], a[2] - b[2]
    return ((512 + mean_red) * dr * dr >> 8) + 4 * dg * dg + ((767 - mean_red) * db * db >> 8)


def quantize_to(image: Image.Image, palette: Iterable[Rgb]) -> Image.Image:
    colours = tuple(palette)
    cache: dict[Rgb, Rgb] = {}
    out = Image.new("RGBA", image.size, pixelize.TRANSPARENT)
    for y in range(image.height):
        for x in range(image.width):
            red, green, blue, alpha = image.getpixel((x, y))
            if alpha < pixelize.ALPHA_THRESHOLD:
                continue
            rgb = (red, green, blue)
            if rgb not in cache:
                cache[rgb] = min(colours, key=lambda colour: redmean_distance(colour, rgb))
            out.putpixel((x, y), (*cache[rgb], 255))
    return out


def adventure_tile(raw: Path, index: int) -> Image.Image:
    return Image.open(raw / ADVENTURE_TILES / f"tile_{index:04d}.png").convert("RGBA")


def pocket_tile(raw: Path, tint: PocketTint) -> Image.Image:
    tile = recolour(adventure_tile(raw, 14), {"6d4b27": POCKET_RIM, "c58747": tint.bevel, "a3703a": POCKET_FILL})
    stitch = (*hex_rgb(tint.stitch), 255)
    low, high = POCKET_STITCH_INSET, tile.width - 1 - POCKET_STITCH_INSET
    for step in range(low, high + 1):
        if (step - low) % 3 == 2:
            continue
        for x, y in ((step, low), (step, high), (low, step), (high, step)):
            tile.putpixel((x, y), stitch)
    return tile


def ribbon_banner(raw: Path) -> Image.Image:
    parts = [recolour(adventure_tile(raw, index), RIBBON) for index in (56, 57, 58)]
    strip = Image.new("RGBA", (sum(part.width for part in parts), parts[0].height), pixelize.TRANSPARENT)
    left = 0
    for part in parts:
        strip.paste(part, (left, 0))
        left += part.width
    bbox = strip.getchannel("A").getbbox()
    if bbox is None:
        raise ValueError("ribbon tiles are empty")
    return strip.crop((0, bbox[1], strip.width, bbox[3]))


def fit_icon(raw: Path, name: str) -> Image.Image:
    source = Image.open(raw / RPG_ICONS / f"{name}.png").convert("RGBA")
    bbox = source.getchannel("A").getbbox()
    if bbox is None:
        raise ValueError(f"{name} is empty")
    art = source.crop(bbox)
    if art.width > ICON_PX or art.height > ICON_PX:
        left, top = max(0, (art.width - ICON_PX) // 2), max(0, (art.height - ICON_PX) // 2)
        art = art.crop((left, top, left + min(ICON_PX, art.width), top + min(ICON_PX, art.height)))
    canvas = Image.new("RGBA", (ICON_PX, ICON_PX), pixelize.TRANSPARENT)
    canvas.paste(art, ((ICON_PX - art.width) // 2, (ICON_PX - art.height) // 2), art)
    return quantize_to(canvas, pixelize.ENDESGA_32)


def rpg_tile(sheet: Image.Image, gid: int) -> Image.Image:
    index = gid - 1
    column, row = index % RPG_SHEET_COLUMNS, index // RPG_SHEET_COLUMNS
    left, top = column * RPG_TILE_PITCH, row * RPG_TILE_PITCH
    return sheet.crop((left, top, left + RPG_TILE_PX, top + RPG_TILE_PX))


def arena_layers() -> list[dict[tuple[int, int], int]]:
    columns, rows = ARENA_SIZE[0] // RPG_TILE_PX, -(-ARENA_SIZE[1] // RPG_TILE_PX)
    floor = {(x, y): FLOOR for x in range(columns) for y in range(rows)}
    for x in range(columns):
        floor[(x, 0)], floor[(x, 1)], floor[(x, 2)] = WALL_CAP, WALL_HIGH, WALL_LOW
    decor: dict[tuple[int, int], int] = {}
    for x in (2, 6, 13, 17):
        decor[(x, 1)], decor[(x, 2)] = WINDOW_TOP, WINDOW_BOTTOM
    for dy, (left, middle, right) in enumerate(RUG):
        for dx in range(RUG_WIDTH):
            gid = left if dx == 0 else right if dx == RUG_WIDTH - 1 else middle
            decor[(RUG_ORIGIN[0] + dx, RUG_ORIGIN[1] + dy)] = gid
    for x0 in (1, 16):
        for dx in range(3):
            decor[(x0 + dx, 7)] = CHAIRS_ROW[dx]
            decor[(x0 + dx, 8)] = TABLE_ROW[dx]
            decor[(x0 + dx, 9)] = CHAIRS_BELOW[dx]
    return [floor, decor]


def arena_background(raw: Path) -> Image.Image:
    sheet = Image.open(raw / RPG_SHEET).convert("RGBA")
    scene = Image.new("RGBA", ARENA_SIZE, pixelize.TRANSPARENT)
    for layer in arena_layers():
        for (x, y), gid in layer.items():
            tile = rpg_tile(sheet, gid)
            scene.paste(tile, (x * RPG_TILE_PX, y * RPG_TILE_PX), tile)
    return recolour(scene, ARENA_COLOURS)


def build(raw: Path, out: Path) -> list[Path]:
    assets: dict[str, Image.Image] = {
        "panel-parchment": recolour(adventure_tile(raw, 13), PARCHMENT),
        "panel-wood": recolour(adventure_tile(raw, 1), WOOD),
        "ribbon-banner": ribbon_banner(raw),
        "arena-bg": arena_background(raw),
    }
    assets.update({name: pocket_tile(raw, tint) for name, tint in POCKET_TINTS.items()})
    assets.update({name: fit_icon(raw, icon) for name, icon in EMBLEM_ICONS.items()})
    assets.update({f"status/{status}": fit_icon(raw, icon) for status, icon in STATUS_ICONS.items()})
    written = []
    for name, image in assets.items():
        path = out / f"{name}.png"
        path.parent.mkdir(parents=True, exist_ok=True)
        image.save(path, optimize=True)
        written.append(path)
    return written


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw", type=Path, default=RAW_DIR, help="directory holding the unzipped packs")
    parser.add_argument("--out", type=Path, default=OUT_DIR, help="output directory")
    args = parser.parse_args(argv)
    for path in build(args.raw, args.out):
        print(path.relative_to(REPO_ROOT) if path.is_relative_to(REPO_ROOT) else path)
    return 0


if __name__ == "__main__":
    sys.exit(main())

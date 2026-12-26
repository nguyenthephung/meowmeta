"""Build frontend/public/assets/ui/: draw the frames, tiles and ribbon pixel by pixel in Endesga 32, and fit the
7Soul1 CC0 icons listed in its LICENSES.md.

Unzip the 7Soul1 icon pack into raw-assets/ui-kit/oga496/ first.
"""

from __future__ import annotations

import argparse
import enum
import sys
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
from pathlib import Path

from PIL import Image

import pixelize

REPO_ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = REPO_ROOT / "raw-assets" / "ui-kit"
OUT_DIR = REPO_ROOT / "frontend" / "public" / "assets" / "ui"

RPG_ICONS = Path("oga496")
ICON_PX = 32

Rgb = tuple[int, int, int]
Hex = str
ColourAt = Callable[[int, int], Hex | None]

OUTLINE: Hex = "181425"
PLUM: Hex = "3e2731"
BARK: Hex = "733e39"
COPPER: Hex = "b86f50"
SAND: Hex = "e4a672"
TAN: Hex = "c28569"
PEACH: Hex = "e8b796"
PARCHMENT: Hex = "ead4aa"
CRIMSON: Hex = "a22633"
RED: Hex = "e43b44"
BLUSH: Hex = "f6757a"
EMBER: Hex = "feae34"
BUTTER: Hex = "fee761"
IRON_DARK: Hex = "262b44"
IRON: Hex = "3a4466"
IRON_LIGHT: Hex = "5a6988"
STEEL: Hex = "8b9bb4"
SILVER: Hex = "c0cbdc"

WAVE = (0, 0, 1, 1, 1, 1, 0, 0, 0, 0, -1, -1, -1, -1, 0, 0)
RIVET = (".EC.", "EHEC", "CECB", ".CB.")
RIVET_COLOURS: Mapping[str, Hex] = {"H": BUTTER, "E": EMBER, "C": COPPER, "B": PLUM}


@dataclass(frozen=True)
class PocketTint:
    bevel: Hex
    stitch: Hex


POCKET_TINTS: Mapping[str, PocketTint] = {
    "pocket-tile": PocketTint(bevel=COPPER, stitch=SAND),
    "pocket-tile-CHAOS": PocketTint(bevel=RED, stitch="f77622"),
    "pocket-tile-RICH": PocketTint(bevel=EMBER, stitch=BUTTER),
    "pocket-tile-EMO": PocketTint(bevel="b55088", stitch=BLUSH),
    "pocket-tile-TECH": PocketTint(bevel="0099db", stitch="2ce8f5"),
}
POCKET_PX = 64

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


class Edge(enum.Enum):
    TOP = "top"
    BOTTOM = "bottom"
    LEFT = "left"
    RIGHT = "right"

    @property
    def lit(self) -> bool:
        return self in (Edge.TOP, Edge.LEFT)


Rim = Callable[[Edge, int, int], Hex | None]


def hex_rgb(code: Hex) -> Rgb:
    return int(code[0:2], 16), int(code[2:4], 16), int(code[4:6], 16)


def noise(x: int, y: int, seed: int) -> int:
    value = (x * 374761393 + y * 668265263 + seed * 2246822519) & 0xFFFFFFFF
    value = ((value ^ (value >> 13)) * 1274126177) & 0xFFFFFFFF
    return (value ^ (value >> 16)) & 0xFF


def wave(along: int, period: int, phase: int) -> int:
    return WAVE[(along * len(WAVE) // period + phase) % len(WAVE)]


def paint(size: tuple[int, int], colour_at: ColourAt) -> Image.Image:
    image = Image.new("RGBA", size, pixelize.TRANSPARENT)
    for y in range(size[1]):
        for x in range(size[0]):
            colour = colour_at(x, y)
            if colour is not None:
                image.putpixel((x, y), (*hex_rgb(colour), 255))
    return image


def nearest_edge(x: int, y: int, width: int, height: int) -> tuple[Edge, int, int]:
    distances = {Edge.TOP: y, Edge.BOTTOM: height - 1 - y, Edge.LEFT: x, Edge.RIGHT: width - 1 - x}
    edge = min(distances, key=distances.__getitem__)
    along = x if edge in (Edge.TOP, Edge.BOTTOM) else y
    return edge, distances[edge], along


def rivets(size: int, offset: int) -> dict[tuple[int, int], Hex]:
    far = size - offset - len(RIVET)
    studs: dict[tuple[int, int], Hex] = {}
    for left, top in ((offset, offset), (far, offset), (offset, far), (far, far)):
        for dy, line in enumerate(RIVET):
            for dx, key in enumerate(line):
                if key != ".":
                    studs[(left + dx, top + dy)] = RIVET_COLOURS[key]
    return studs


def nine_slice(border: int, rim: Rim, middle: ColourAt, studs: Mapping[tuple[int, int], Hex]) -> Image.Image:
    size = 3 * border

    def colour_at(x: int, y: int) -> Hex | None:
        corner = min(x, size - 1 - x) + min(y, size - 1 - y)
        if corner < 2:
            return None
        if corner == 2:
            return OUTLINE
        if (x, y) in studs:
            return studs[(x, y)]
        edge, depth, along = nearest_edge(x, y, size, size)
        return (rim(edge, depth, along) if depth < border else None) or middle(x, y)

    return paint((size, size), colour_at)


def wood_grain(edge: Edge, row: int, along: int) -> Hex:
    seed = list(Edge).index(edge)
    s = along % 16
    for line, phase in ((1, 0), (4, 6), (6, 11)):
        if row == line + wave(s, 16, phase + seed) and noise(s, line, seed) > 40:
            return PLUM
    if row == 2 + wave(s, 16, 3 + seed) and noise(s, row, seed + 9) > 110:
        return COPPER
    if noise(s, row, seed + 17) < 14:
        return PLUM
    return BARK


def wood_rim(edge: Edge, depth: int, along: int) -> Hex | None:
    lit = edge.lit
    match depth:
        case 0 | 12:
            return OUTLINE
        case 1:
            return SAND if lit else PLUM
        case 2:
            return COPPER if lit else BARK
        case 11:
            return PLUM if lit else COPPER
        case 13:
            return OUTLINE if lit else PLUM
        case _ if 3 <= depth <= 10:
            return wood_grain(edge, depth - 3, along)
        case _:
            return None


def wood_middle(x: int, y: int) -> Hex:
    s, r = x % 16, y % 16
    if r == 7:
        return OUTLINE
    if r == 8:
        return BARK if noise(s, 0, 31) > 60 else PLUM
    for line, phase in ((3, 2), (12, 9)):
        if r == line + wave(s, 16, phase) and noise(s, line, 33) > 70:
            return OUTLINE
    return BARK if noise(s, r, 35) < 16 else PLUM


def parchment_rim(edge: Edge, depth: int, along: int) -> Hex | None:
    lit = edge.lit
    s = along % 16
    match depth:
        case 0 | 6:
            return OUTLINE
        case 1:
            return COPPER if lit else BARK
        case 3:
            return (SAND, SAND, PLUM, BARK)[s % 4]
        case 5:
            return PLUM if lit else COPPER
        case 7:
            return TAN if lit else SAND
        case 2 | 4:
            return PLUM if noise(s, depth, list(Edge).index(edge) + 40) < 36 else BARK
        case _:
            return None


def parchment_middle(x: int, y: int) -> Hex:
    s, r = x % 16, y % 16
    for line, phase in ((4, 1), (11, 8)):
        if r == line + wave(s, 16, phase) and noise(s, line, 51) > 90:
            return PEACH
    if noise(s, r, 53) < 6:
        return TAN
    if noise(s // 3, r, 55) < 34:
        return PEACH
    return PARCHMENT


def well_rim(edge: Edge, depth: int, along: int) -> Hex | None:
    lit = edge.lit
    match depth:
        case 0:
            return OUTLINE
        case 1:
            return COPPER if lit else (BUTTER if along % 4 == 1 else EMBER)
        case 2:
            return OUTLINE if lit else PLUM
        case _:
            return None


def well_middle(x: int, y: int) -> Hex:
    grain = noise(x % 8, y % 8, 61)
    if grain < 40:
        return OUTLINE
    if grain > 236:
        return BARK
    return PLUM


def frame_wood() -> Image.Image:
    return nine_slice(16, wood_rim, wood_middle, rivets(48, 5))


def frame_parchment() -> Image.Image:
    return nine_slice(16, parchment_rim, parchment_middle, rivets(48, 2))


def frame_well() -> Image.Image:
    return nine_slice(8, well_rim, well_middle, {})


RIBBON_SIZE = (160, 40)
RIBBON_TOP, RIBBON_BOTTOM = 5, 34
RIBBON_BAND_START = 12
TAIL_TOP, TAIL_BOTTOM, TAIL_RIGHT = 12, 39, 22
NOTCH_ROW, NOTCH_DEPTH = 26, 8


def ribbon_band(x: int, y: int) -> Hex:
    match y - RIBBON_TOP:
        case 0:
            return OUTLINE
        case 1:
            return BLUSH
        case 2:
            return BUTTER if x % 4 == 0 else EMBER
        case 3 | 26 | 28:
            return CRIMSON
        case 27:
            return EMBER if x % 4 == 2 else COPPER
        case 29:
            return OUTLINE
        case _:
            return CRIMSON if (x + 2 * y) % 16 == 0 else RED


def in_tail(mx: int, y: int) -> bool:
    if not (TAIL_TOP <= y <= TAIL_BOTTOM and 0 <= mx <= TAIL_RIGHT):
        return False
    if mx < NOTCH_DEPTH - abs(y - NOTCH_ROW):
        return False
    return mx - RIBBON_BAND_START <= (TAIL_BOTTOM - y) * 2


def in_band(mx: int, y: int) -> bool:
    return mx >= RIBBON_BAND_START and RIBBON_TOP <= y <= RIBBON_BOTTOM


def ribbon_pixel(x: int, y: int) -> Hex | None:
    mx = x if x < RIBBON_SIZE[0] // 2 else RIBBON_SIZE[0] - 1 - x
    if in_band(mx, y):
        return OUTLINE if mx == RIBBON_BAND_START else ribbon_band(x, y)
    if not in_tail(mx, y):
        return None
    neighbours = ((mx - 1, y), (mx + 1, y), (mx, y - 1), (mx, y + 1))
    if any(not in_tail(nx, ny) and not in_band(nx, ny) for nx, ny in neighbours):
        return OUTLINE
    if mx >= RIBBON_BAND_START - 2:
        return PLUM
    return PLUM if (x + 2 * y) % 16 == 0 else CRIMSON


def ribbon_banner() -> Image.Image:
    return paint(RIBBON_SIZE, ribbon_pixel)


def pocket_tile(tint: PocketTint) -> Image.Image:
    studs = rivets(POCKET_PX, 10)

    def colour_at(x: int, y: int) -> Hex:
        if (x, y) in studs:
            return studs[(x, y)]
        edge, depth, along = nearest_edge(x, y, POCKET_PX, POCKET_PX)
        lit = edge.lit
        match depth:
            case 0:
                return OUTLINE
            case 1:
                return PLUM
            case 2 | 3:
                return tint.bevel
            case 4:
                return COPPER if lit else PLUM
            case 5:
                return BARK
            case 6 | 7:
                return tint.stitch if (along - 6) % 6 < 4 else PLUM
            case 8:
                return PLUM if lit else BARK
            case _:
                grain = noise(x, y, 71)
                return PLUM if grain < 22 else COPPER if grain > 248 else BARK

    return paint((POCKET_PX, POCKET_PX), colour_at)


def page_bg_tile() -> Image.Image:
    def colour_at(x: int, y: int) -> Hex:
        plank, r = y // 16, y % 16
        joint = (plank * 23 + 7) % 64
        if r == 0:
            return OUTLINE
        if x == joint:
            return OUTLINE
        if r in (4, 11) and (x - joint) % 64 in (2, 62):
            return COPPER
        if r in (5, 12) and (x - joint) % 64 in (2, 62):
            return BARK
        for line, phase in ((3, plank), (8, plank + 5), (12, plank + 10)):
            if r == line + wave(x, 64, phase) and noise(x, line, 81 + plank) > 50:
                return OUTLINE
        if r == 6 + wave(x, 64, plank + 3) and noise(x, r, 85 + plank) > 170:
            return BARK
        return PLUM

    return paint((64, 64), colour_at)


def cell_locked() -> Image.Image:
    strap_shades = (OUTLINE, IRON_LIGHT, IRON, IRON, IRON, IRON, IRON_DARK, OUTLINE)

    def colour_at(x: int, y: int) -> Hex:
        rising, falling = (x + y + 4) % 64, (x - y + 4) % 64
        if 2 <= rising <= 5 and 2 <= falling <= 5:
            return SILVER if rising + falling <= 7 else STEEL
        if falling < 8:
            return strap_shades[falling]
        if rising < 8:
            return strap_shades[rising]
        s = x % 16
        if s == 0:
            return OUTLINE
        if s == 1:
            return BARK if noise(0, y, 91) > 90 else PLUM
        for line, phase in ((5, 0), (10, 7)):
            if s == line + wave(y, 64, phase + x // 16) and noise(x // 16, y, 93 + line) > 60:
                return OUTLINE
        return PLUM

    return paint((64, 64), colour_at)


DRAWN: Mapping[str, Callable[[], Image.Image]] = {
    "page-bg-tile": page_bg_tile,
    "frame-wood": frame_wood,
    "frame-parchment": frame_parchment,
    "frame-well": frame_well,
    "ribbon-banner": ribbon_banner,
    **{name: (lambda tint=tint: pocket_tile(tint)) for name, tint in POCKET_TINTS.items()},
    "cell-locked": cell_locked,
}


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


def draw_all() -> dict[str, Image.Image]:
    return {name: draw() for name, draw in DRAWN.items()}


def fit_icons(raw: Path) -> dict[str, Image.Image]:
    icons = {name: fit_icon(raw, icon) for name, icon in EMBLEM_ICONS.items()}
    icons.update({f"status/{status}": fit_icon(raw, icon) for status, icon in STATUS_ICONS.items()})
    return icons


def save(images: Mapping[str, Image.Image], out: Path) -> list[Path]:
    written = []
    for name, image in images.items():
        path = out / f"{name}.png"
        path.parent.mkdir(parents=True, exist_ok=True)
        image.save(path, optimize=True)
        written.append(path)
    return written


def build(raw: Path, out: Path) -> list[Path]:
    return save({**draw_all(), **fit_icons(raw)}, out)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw", type=Path, default=RAW_DIR, help="directory holding the unzipped icon pack")
    parser.add_argument("--out", type=Path, default=OUT_DIR, help="output directory")
    args = parser.parse_args(argv)
    for path in build(args.raw, args.out):
        print(path.relative_to(REPO_ROOT) if path.is_relative_to(REPO_ROOT) else path)
    return 0


if __name__ == "__main__":
    sys.exit(main())

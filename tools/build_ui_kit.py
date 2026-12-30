"""Build frontend/public/assets/ui/: draw the UI chrome, icons and battle FX pixel by pixel in Endesga 32,
and fit the 7Soul1 CC0 icons listed in its LICENSES.md.

Unzip the 7Soul1 icon pack into raw-assets/ui-kit/oga496/ first.
"""

from __future__ import annotations

import argparse
import enum
import math
import sys
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass, replace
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
WHITE: Hex = "ffffff"
RUST: Hex = "be4a2f"
ORANGE: Hex = "f77622"
GRAPE: Hex = "68386c"
MAGENTA: Hex = "b55088"
NAVY: Hex = "124e89"
AZURE: Hex = "0099db"
CYAN: Hex = "2ce8f5"
DEEP_TEAL: Hex = "193c3e"

WAVE = (0, 0, 1, 1, 1, 1, 0, 0, 0, 0, -1, -1, -1, -1, 0, 0)
RIVET = (".EC.", "EHEC", "CECB", ".CB.")
RIVET_COLOURS: Mapping[str, Hex] = {"H": BUTTER, "E": EMBER, "C": COPPER, "B": PLUM}


@dataclass(frozen=True)
class PocketTint:
    bevel: Hex
    stitch: Hex
    seam: Hex
    pad: Hex
    weave: Hex
    pad_shadow: Hex
    pad_light: Hex


POCKET_TINTS: Mapping[str, PocketTint] = {
    "pocket-tile": PocketTint(
        bevel=COPPER,
        stitch=SAND,
        seam=BARK,
        pad=TAN,
        weave=COPPER,
        pad_shadow=BARK,
        pad_light=PEACH,
    ),
    "pocket-tile-CHAOS": PocketTint(
        bevel=CRIMSON,
        stitch=ORANGE,
        seam=PLUM,
        pad=RUST,
        weave=BARK,
        pad_shadow=PLUM,
        pad_light=COPPER,
    ),
    "pocket-tile-RICH": PocketTint(
        bevel="3e8948",
        stitch=EMBER,
        seam=DEEP_TEAL,
        pad="265c42",
        weave=DEEP_TEAL,
        pad_shadow=DEEP_TEAL,
        pad_light="63c74d",
    ),
    "pocket-tile-EMO": PocketTint(
        bevel=MAGENTA,
        stitch=BLUSH,
        seam=PLUM,
        pad=GRAPE,
        weave=PLUM,
        pad_shadow=PLUM,
        pad_light=MAGENTA,
    ),
    "pocket-tile-TECH": PocketTint(
        bevel=NAVY,
        stitch=CYAN,
        seam=IRON_DARK,
        pad=IRON,
        weave=IRON_DARK,
        pad_shadow=IRON_DARK,
        pad_light=IRON_LIGHT,
    ),
}
DARK_POCKET_TINTS: Mapping[str, PocketTint] = {
    name.replace("pocket-tile", "pocket-tile-dark"): replace(
        tint, pad=PLUM, weave=BARK, pad_shadow=PLUM, pad_light=BARK
    )
    for name, tint in POCKET_TINTS.items()
}
POCKET_FACE: Hex = TAN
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


def place_studs(
    corners: Iterable[tuple[int, int]], colours: Mapping[str, Hex] = RIVET_COLOURS
) -> dict[tuple[int, int], Hex]:
    studs: dict[tuple[int, int], Hex] = {}
    for left, top in corners:
        for dy, line in enumerate(RIVET):
            for dx, key in enumerate(line):
                if key != ".":
                    studs[(left + dx, top + dy)] = colours[key]
    return studs


def rivets(size: int, offset: int, colours: Mapping[str, Hex] = RIVET_COLOURS) -> dict[tuple[int, int], Hex]:
    far = size - offset - len(RIVET)
    return place_studs(((offset, offset), (far, offset), (offset, far), (far, far)), colours)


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


def tooltip_rim(edge: Edge, depth: int, along: int) -> Hex | None:
    lit = edge.lit
    match depth:
        case 0:
            return OUTLINE
        case 1:
            return COPPER if lit else PLUM
        case 2 | 3:
            return BARK if noise(along % 16, depth, 65) > 140 else PLUM
        case 4:
            return PARCHMENT if (along % 4 != 0 or lit) else SAND
        case 5:
            return SAND if lit else COPPER
        case 6:
            return OUTLINE
        case _:
            return None


def tooltip_corners() -> dict[tuple[int, int], Hex]:
    studs: dict[tuple[int, int], Hex] = {}
    for cx in range(4, 13):
        for cy in range(4, 13):
            if cx + cy == 13:
                colour: Hex | None = PARCHMENT
            elif cx + cy == 14:
                colour = COPPER
            elif (cx, cy) in ((5, 5), (6, 5), (5, 6)):
                colour = SAND
            elif (cx, cy) == (6, 6):
                colour = COPPER
            elif cx + cy < 13 and (cx == 4 or cy == 4):
                colour = PLUM
            else:
                colour = None
            if colour is None:
                continue
            for x in (cx, 47 - cx):
                for y in (cy, 47 - cy):
                    studs[(x, y)] = colour
    return studs


def tooltip_middle(x: int, y: int) -> Hex:
    grain = noise(x % 16, y % 16, 67)
    if grain < 30:
        return OUTLINE
    if grain > 185:
        return BARK
    return PLUM


def frame_tooltip() -> Image.Image:
    return nine_slice(16, tooltip_rim, tooltip_middle, tooltip_corners())


def frame_wood() -> Image.Image:
    return nine_slice(16, wood_rim, wood_middle, rivets(48, 5))


def frame_parchment() -> Image.Image:
    return nine_slice(16, parchment_rim, parchment_middle, rivets(48, 2))


def frame_well() -> Image.Image:
    return nine_slice(8, well_rim, well_middle, {})


@dataclass(frozen=True)
class RibbonShape:
    size: tuple[int, int]
    top: int
    bottom: int
    band_start: int
    tail_top: int
    tail_bottom: int
    tail_right: int
    notch_row: int
    notch_depth: int


@dataclass(frozen=True)
class RibbonTint:
    highlight: Hex
    stitch_lit: Hex
    stitch: Hex
    body: Hex
    shade: Hex
    hem_lit: Hex
    hem: Hex
    tail: Hex
    tail_dark: Hex


NAME_RIBBON = RibbonShape((160, 40), 5, 34, 12, 12, 39, 22, 26, 8)
RED_RIBBON = RibbonTint(BLUSH, BUTTER, EMBER, RED, CRIMSON, EMBER, COPPER, CRIMSON, PLUM)


def ribbon_band(tint: RibbonTint, shape: RibbonShape, x: int, y: int) -> Hex:
    if y == shape.top or y == shape.bottom:
        return OUTLINE
    match y - shape.top, shape.bottom - y:
        case 1, _:
            return tint.highlight
        case 2, _:
            return tint.stitch_lit if x % 4 == 0 else tint.stitch
        case (3, _) | (_, 1) | (_, 3):
            return tint.shade
        case _, 2:
            return tint.hem_lit if x % 4 == 2 else tint.hem
        case _:
            return tint.shade if (x + 2 * y) % 16 == 0 else tint.body


def in_tail(shape: RibbonShape, mx: int, y: int) -> bool:
    if not (shape.tail_top <= y <= shape.tail_bottom and 0 <= mx <= shape.tail_right):
        return False
    if mx < shape.notch_depth - abs(y - shape.notch_row):
        return False
    return mx - shape.band_start <= (shape.tail_bottom - y) * 2


def in_band(shape: RibbonShape, mx: int, y: int) -> bool:
    return mx >= shape.band_start and shape.top <= y <= shape.bottom


def ribbon_pixel(shape: RibbonShape, tint: RibbonTint) -> ColourAt:
    def colour_at(x: int, y: int) -> Hex | None:
        mx = x if x < shape.size[0] // 2 else shape.size[0] - 1 - x
        if in_band(shape, mx, y):
            return OUTLINE if mx == shape.band_start else ribbon_band(tint, shape, x, y)
        if not in_tail(shape, mx, y):
            return None
        neighbours = ((mx - 1, y), (mx + 1, y), (mx, y - 1), (mx, y + 1))
        if any(not in_tail(shape, nx, ny) and not in_band(shape, nx, ny) for nx, ny in neighbours):
            return OUTLINE
        if mx >= shape.band_start - 2:
            return tint.tail_dark
        return tint.tail_dark if (x + 2 * y) % 16 == 0 else tint.tail

    return colour_at


def ribbon_banner() -> Image.Image:
    return paint(NAME_RIBBON.size, ribbon_pixel(NAME_RIBBON, RED_RIBBON))


class SameBag(enum.IntFlag):
    """Pocket-patch mask bits: a set bit means the neighbour cell on that side belongs to the same bag.

    mask = N·1 + E·2 + S·4 + W·8, and the tile of a mask sits at
    (x, y) = ((mask % 4) · 64, (mask // 4) · 64) in every `pocket-patch-*.png` atlas.
    """

    N = 1
    E = 2
    S = 4
    W = 8


POCKET_PATCH_COLUMNS = 4
POCKET_PATCH_MASKS = range(16)
POCKET_SEAM_PX = 7
POCKET_CORNER_RADIUS = 9
SAME_BAG_SIDE: Mapping[Edge, SameBag] = {
    Edge.TOP: SameBag.N,
    Edge.BOTTOM: SameBag.S,
    Edge.LEFT: SameBag.W,
    Edge.RIGHT: SameBag.E,
}
POCKET_PATCH_TINTS: Mapping[str, PocketTint] = {
    "pocket-patch-" + (name.removeprefix("pocket-tile").removeprefix("-").lower() or "all"): tint
    for name, tint in POCKET_TINTS.items()
}


def pocket_patch_origin(mask: int) -> tuple[int, int]:
    return (mask % POCKET_PATCH_COLUMNS) * POCKET_PX, (mask // POCKET_PATCH_COLUMNS) * POCKET_PX


def pocket_patch_tile(tint: PocketTint, same_bag: SameBag) -> Image.Image:
    last = POCKET_PX - 1
    radius2 = POCKET_CORNER_RADIUS * POCKET_CORNER_RADIUS
    stitched = tuple(edge for edge, side in SAME_BAG_SIDE.items() if side not in same_bag)
    left = POCKET_SEAM_PX if Edge.LEFT in stitched else -POCKET_PX
    top = POCKET_SEAM_PX if Edge.TOP in stitched else -POCKET_PX
    right = last - POCKET_SEAM_PX if Edge.RIGHT in stitched else 2 * POCKET_PX
    bottom = last - POCKET_SEAM_PX if Edge.BOTTOM in stitched else 2 * POCKET_PX

    def pad_dist2(x: int, y: int) -> int:
        dx = max(0, left + POCKET_CORNER_RADIUS - x, x - (right - POCKET_CORNER_RADIUS))
        dy = max(0, top + POCKET_CORNER_RADIUS - y, y - (bottom - POCKET_CORNER_RADIUS))
        return dx * dx + dy * dy

    def fabric(x: int, y: int) -> Hex:
        n = noise(x, y, 211)
        if ((x % 4 == 0 and y % 2 == 0) or (y % 4 == 0 and x % 2 == 0)) and n > 145:
            return tint.weave
        if n < 20:
            return tint.pad_light
        if n > 236:
            return tint.pad_shadow
        return tint.pad

    def stitch_span(edge: Edge) -> range:
        before, after = (Edge.LEFT, Edge.RIGHT) if edge in (Edge.TOP, Edge.BOTTOM) else (Edge.TOP, Edge.BOTTOM)
        return range(8 if before in stitched else 0, POCKET_PX - 8 if after in stitched else POCKET_PX)

    def colour_at(x: int, y: int) -> Hex:
        distances = {Edge.TOP: y, Edge.BOTTOM: last - y, Edge.LEFT: x, Edge.RIGHT: last - x}
        if any(distances[edge] == 0 for edge in distances if edge not in stitched):
            return fabric(x % last, y % last)
        if left <= x <= right and top <= y <= bottom and pad_dist2(x, y) <= radius2:
            if x <= left + 1 or y <= top + 1 or pad_dist2(x - 2, y - 2) > radius2:
                return tint.pad_shadow
            if x == right or y == bottom or pad_dist2(x + 1, y + 1) > radius2:
                return tint.pad_light if (x + y) % 3 != 0 else tint.pad
            return fabric(x, y)
        edge = min(stitched, key=distances.__getitem__)
        depth = distances[edge]
        along = x if edge in (Edge.TOP, Edge.BOTTOM) else y
        if depth == 2 and along in stitch_span(edge) and along % 8 < 4:
            return tint.stitch
        if depth in (0, 1):
            return tint.seam if (x + y) % 3 != 0 else tint.bevel
        if depth == 3:
            return tint.bevel if (x + y) % 2 == 0 else tint.seam
        return tint.seam if noise(x, y, 212) > 45 else tint.bevel

    return paint((POCKET_PX, POCKET_PX), colour_at)


def pocket_tile(tint: PocketTint) -> Image.Image:
    return pocket_patch_tile(tint, SameBag(0))


def pocket_patch_atlas(tint: PocketTint) -> Image.Image:
    side = POCKET_PATCH_COLUMNS * POCKET_PX
    atlas = Image.new("RGBA", (side, side), pixelize.TRANSPARENT)
    for mask in POCKET_PATCH_MASKS:
        atlas.paste(pocket_patch_tile(tint, SameBag(mask)), pocket_patch_origin(mask))
    return atlas


BAG_FLAP_SIZE = (128, 22)


def bag_flap_pixel(x: int, y: int) -> Hex | None:
    if not (2 <= x <= 125 and 2 <= y <= 19):
        return None
    arch = 0 if 12 <= x <= 115 else round((12 - min(x, 127 - x)) * 0.45)
    if y < 2 + arch or y > 19 - arch:
        return None
    for bx in (26, 94):
        if bx <= x <= bx + 7 and 3 <= y <= 18:
            if y in (12, 13, 14, 15) and bx + 1 <= x <= bx + 6:
                if bx + 2 <= x <= bx + 5 and y in (13, 14):
                    return BARK
                return BUTTER if y == 12 else EMBER
            if x in (bx, bx + 7):
                return PLUM
            return BARK if y % 4 == 0 else COPPER
    if y == 2 + arch:
        return PEACH
    if y == 3 + arch:
        return SAND
    if y == 19 - arch:
        return PLUM
    if y == 18 - arch:
        return BARK
    if y == 16 - arch and (x - 4) % 7 < 4:
        return PARCHMENT
    if x in (2, 3, 124, 125):
        return BARK
    n = noise(x, y, 221)
    if n < 30:
        return SAND
    if n > 215:
        return BARK
    return TAN if y < 11 else COPPER


def bag_flap() -> Image.Image:
    return outlined(BAG_FLAP_SIZE, bag_flap_pixel)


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
    def colour_at(x: int, y: int) -> Hex:
        plank, s = x // 16, x % 16
        joint = (plank * 37 + 11) % 64
        if s == 0 or y == joint:
            return OUTLINE
        if s in (3, 12) and (y - joint) % 64 in (2, 62):
            return OUTLINE
        for line, phase in ((5, plank), (10, plank + 7)):
            if s == line + wave(y, 64, phase) and noise(plank, y, 93 + line) > 60:
                return OUTLINE
        if noise(x, y, 97) < 6:
            return OUTLINE
        return PLUM

    return paint((64, 64), colour_at)


BRIGHTNESS_RAMPS: tuple[tuple[Hex, ...], ...] = (
    (IRON_DARK, IRON, IRON_LIGHT, STEEL, SILVER, WHITE),
    (NAVY, AZURE, CYAN, WHITE),
    (GRAPE, MAGENTA),
    (CRIMSON, RED, BLUSH, PEACH),
    (RUST, ORANGE, EMBER, BUTTER, WHITE),
    (PLUM, BARK, COPPER, SAND, PARCHMENT, WHITE),
)
ONE_STEP_BRIGHTER: Mapping[Hex, Hex] = {
    dark: light for ramp in BRIGHTNESS_RAMPS for dark, light in zip(ramp, ramp[1:])
}
BUTTON_PX = 48
IDLE_LIP_ROWS = 4
PRESS_DEPTH = 2
FaceTexture = Callable[["ButtonMaterial", int, int], Hex]


class ButtonState(enum.Enum):
    IDLE = "idle"
    HOVER = "hover"
    PRESSED = "pressed"


@dataclass(frozen=True)
class ButtonMaterial:
    lip: Hex
    shade: Hex
    base: Hex
    light: Hex
    shine: Hex
    dark_detail: Hex
    bright_detail: Hex
    rivet: Mapping[str, Hex]
    face: FaceTexture

    def brighter(self) -> ButtonMaterial:
        step = ONE_STEP_BRIGHTER.__getitem__
        return ButtonMaterial(
            lip=step(self.lip),
            shade=step(self.shade),
            base=step(self.base),
            light=step(self.light),
            shine=step(self.shine),
            dark_detail=step(self.dark_detail),
            bright_detail=step(self.bright_detail),
            rivet={key: step(colour) for key, colour in self.rivet.items()},
            face=self.face,
        )


def hammered_enamel(m: ButtonMaterial, x: int, fy: int) -> Hex:
    dent = (x % 8, fy % 8)
    if dent in ((2, 4), (6, 0)):
        return m.bright_detail
    if dent in ((3, 5), (7, 1)):
        return m.dark_detail
    return m.base


def polished_gold(m: ButtonMaterial, x: int, fy: int) -> Hex:
    streak = (x + fy) % 16
    if streak in (5, 6) or (x % 16, fy % 16) == (12, 10):
        return m.bright_detail
    if streak == 7 or (x % 16, fy % 16) in ((12, 11), (13, 10)):
        return m.dark_detail
    return m.base


def planked_wood(m: ButtonMaterial, x: int, fy: int) -> Hex:
    s, r = x % 16, fy % 16
    for line, phase in ((5, 2), (11, 9)):
        if r == line + wave(s, 16, phase) and noise(s, line, 101) > 60:
            return m.dark_detail
    if r == 8 + wave(s, 16, 5) and noise(s, r, 103) > 200:
        return m.bright_detail
    return m.dark_detail if noise(s, r, 105) < 10 else m.base


def cut_sapphire(m: ButtonMaterial, x: int, fy: int) -> Hex:
    if (x - fy) % 16 == 0:
        return m.dark_detail
    if (x + fy) % 16 == 8:
        return m.bright_detail
    return m.base


def worn_iron(m: ButtonMaterial, x: int, fy: int) -> Hex:
    if (x % 4, fy % 4) == (1, 1) and noise(x % 16, fy % 16, 107) > 80:
        return m.dark_detail
    return m.base


GOLD_RIVET: Mapping[str, Hex] = RIVET_COLOURS
RUBY_RIVET: Mapping[str, Hex] = {"H": BLUSH, "E": RED, "C": CRIMSON, "B": PLUM}
STEEL_RIVET: Mapping[str, Hex] = {"H": SILVER, "E": STEEL, "C": IRON_LIGHT, "B": IRON_DARK}
DULL_RIVET: Mapping[str, Hex] = {"H": STEEL, "E": IRON_LIGHT, "C": IRON, "B": IRON_DARK}
BUTTON_MATERIALS: Mapping[str, ButtonMaterial] = {
    "fight": ButtonMaterial(GRAPE, CRIMSON, RED, BLUSH, BLUSH, CRIMSON, BLUSH, GOLD_RIVET, hammered_enamel),
    "gold": ButtonMaterial(RUST, ORANGE, EMBER, BUTTER, BUTTER, ORANGE, BUTTER, RUBY_RIVET, polished_gold),
    "wood": ButtonMaterial(IRON_DARK, IRON_DARK, PLUM, BARK, COPPER, IRON_DARK, PLUM, GOLD_RIVET, planked_wood),
    "blue": ButtonMaterial(IRON_DARK, NAVY, AZURE, CYAN, SILVER, NAVY, CYAN, STEEL_RIVET, cut_sapphire),
}
DISABLED_MATERIAL = ButtonMaterial(IRON_DARK, IRON, IRON_LIGHT, STEEL, STEEL, IRON, STEEL, DULL_RIVET, worn_iron)


def paint_button(m: ButtonMaterial, pressed: bool) -> Image.Image:
    last = BUTTON_PX - 1
    top = PRESS_DEPTH if pressed else 0
    face_bottom = last - (IDLE_LIP_ROWS - top) - 1
    glow_rows = 1 if pressed else 2
    far = BUTTON_PX - 4 - len(RIVET)
    studs = place_studs(((4, top + 4), (far, top + 4), (4, face_bottom - 7), (far, face_bottom - 7)), m.rivet)

    def colour_at(x: int, y: int) -> Hex | None:
        if y < top:
            return None
        from_top, from_bottom, from_side = y - top, last - y, min(x, last - x)
        corner = from_side + min(from_top, from_bottom)
        if corner < 2:
            return None
        if corner == 2 or 0 in (from_top, from_bottom, from_side):
            return OUTLINE
        if (x, y) in studs:
            return studs[(x, y)]
        if y > face_bottom:
            return m.lip
        if y == face_bottom or x == last - 1:
            return m.shade
        if from_top <= glow_rows:
            return m.shine if from_top == 1 else m.light
        if x == 1:
            return m.light
        return m.face(m, x, from_top)

    return paint((BUTTON_PX, BUTTON_PX), colour_at)


def button(m: ButtonMaterial, state: ButtonState) -> Image.Image:
    match state:
        case ButtonState.IDLE:
            return paint_button(m, pressed=False)
        case ButtonState.HOVER:
            return paint_button(m.brighter(), pressed=False)
        case ButtonState.PRESSED:
            return paint_button(m, pressed=True)


@dataclass(frozen=True)
class RarityTint:
    light: Hex
    base: Hex
    shade: Hex


RARITY_TINTS: Mapping[str, RarityTint] = {
    "common": RarityTint(SILVER, STEEL, IRON_LIGHT),
    "rare": RarityTint(CYAN, AZURE, NAVY),
    "epic": RarityTint(BLUSH, MAGENTA, GRAPE),
    "legendary": RarityTint(EMBER, ORANGE, RUST),
    "godly": RarityTint(BLUSH, RED, CRIMSON),
    "unique": RarityTint(WHITE, CYAN, AZURE),
}


def pixel_art(size: int, art: tuple[str, ...], legend: Mapping[str, Hex], origin: tuple[int, int]) -> Image.Image:
    left, top = origin

    def colour_at(x: int, y: int) -> Hex | None:
        ax, ay = x - left, y - top
        if 0 <= ay < len(art) and 0 <= ax < len(art[ay]) and art[ay][ax] != ".":
            return legend[art[ay][ax]]
        return None

    return paint((size, size), colour_at)


def outlined_icon(size: int, art: tuple[str, ...], legend: Mapping[str, Hex]) -> Image.Image:
    left, top = (size - len(art[0])) // 2, (size - len(art)) // 2

    def fill(x: int, y: int) -> Hex | None:
        ax, ay = x - left, y - top
        if 0 <= ay < len(art) and 0 <= ax < len(art[ay]) and art[ay][ax] != ".":
            return legend[art[ay][ax]]
        return None

    def colour_at(x: int, y: int) -> Hex | None:
        colour = fill(x, y)
        if colour is not None:
            return colour
        if any(fill(nx, ny) for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))):
            return OUTLINE
        return None

    return paint((size, size), colour_at)


GOLD_COIN = (
    "....YYYY....",
    "..YYOOOOOE..",
    ".YOWOOOOOOE.",
    ".YOOCCCCOOE.",
    "YOOCYYOOCOOE",
    "YOOCYOOOCOOE",
    "YOOCOOOECOOE",
    "YOOCOOEECOOE",
    ".YOOCCCCOOE.",
    ".EOOOOOOOOE.",
    "..EEOOOOEE..",
    "....EEEE....",
)
HEART = (
    ".PPP....RRR.",
    "PWWPR..RRRRD",
    "PWPRRRRRRRRD",
    "PPRRRRRRRRRD",
    "PRRRRRRRRRRD",
    ".RRRRRRRRRD.",
    "..DRRRRRRD..",
    "...DRRRRD...",
    "....DRRD....",
    ".....DD.....",
)
TROPHY = (
    "..YYYYYYYE..",
    "OOYWOOOOOEEE",
    "O.YOOOOOOE.E",
    "O.YOOOOOOE.E",
    ".OYOOOOOOEE.",
    "...YOOOOE...",
    "....YOOE....",
    ".....OE.....",
    ".....OE.....",
    "....YOOE....",
    "..BBYYYYBB..",
    "..KBBBBBBK..",
)
HAMMER_AND_ANVIL = (
    *("." * (25 - k) + "TB" + "." * (3 + k) for k in range(9)),
    "....E......." + "SSSSSSSSSS" + "........",
    "............" + "SLLLLLLLLM" + ".....E..",
    "........O..." + "LLLLLLLLLM" + "........",
    ".......OYO.." + "LMMMMMMMMD" + "...O....",
    "........O..." + "MMMMMMMMMD" + "..OYO...",
    "............" + "DDDDDDDDDD" + "...O....",
    "." * 30,
    "....SSSSSSSSSSSSSSSSSSSSSS....",
    ".LLLLLLLLLLLLLLLLLLLLLLLLM....",
    "...MMMLLLLLLLLLLLLLLLLLLMD....",
    ".......MMMMMMMMMMMMMMMMMD.....",
    "..........DMMMMMMMMMMD........",
    "...........DMMMMMMMMD.........",
    "...........DMMMMMMMMD.........",
    ".........DMMMMMMMMMMMMD.......",
    ".......LMMMMMMMMMMMMMMMMD.....",
    "......LMMMMMMMMMMMMMMMMMMD....",
    "......DDDDDDDDDDDDDDDDDDDD....",
)
PROJECTILE = (
    "......EEOO..",
    "..RREEOOYYO.",
    "RREEOOYYWWYO",
    "RREEOOYYWWYO",
    "..RREEOOYYO.",
    "......EEOO..",
)
IMPACT_SPARK = (
    ".............R.............",
    ".............R.............",
    ".............R.............",
    ".............E.............",
    "............EEE............",
    "............EEE............",
    "......E.....EEE.....E......",
    ".......E....OOO....E.......",
    "........EE..OOO..EE........",
    "........EOOOOOOOOOE........",
    ".........OOYYYYYOO.........",
    ".........OYYYWYYYO.........",
    "....EEEOOOYYWWWYYOOOEEE....",
    "RRREEEEOOOYWWWWWYOOOEEEERRR",
    "....EEEOOOYYWWWYYOOOEEE....",
    ".........OYYYWYYYO.........",
    ".........OOYYYYYOO.........",
    "........EOOOOOOOOOE........",
    "........EE..OOO..EE........",
    ".......E....OOO....E.......",
    "......E.....EEE.....E......",
    "............EEE............",
    "............EEE............",
    ".............E.............",
    ".............R.............",
    ".............R.............",
    ".............R.............",
)
GOLD_LEGEND: Mapping[str, Hex] = {"Y": BUTTER, "O": EMBER, "E": ORANGE, "C": COPPER, "W": WHITE}
HEART_LEGEND: Mapping[str, Hex] = {"P": BLUSH, "R": RED, "D": CRIMSON, "W": WHITE}
TROPHY_LEGEND: Mapping[str, Hex] = {**GOLD_LEGEND, "B": COPPER, "K": BARK}
CRAFT_LEGEND: Mapping[str, Hex] = {
    "S": SILVER,
    "L": STEEL,
    "M": IRON_LIGHT,
    "D": IRON,
    "T": SAND,
    "B": BARK,
    "Y": BUTTER,
    "O": EMBER,
    "E": ORANGE,
}

FX_LEGEND: Mapping[str, Hex] = {"W": WHITE, "Y": BUTTER, "O": EMBER, "E": ORANGE, "R": RUST}
SPEAKER = (
    "....LD",
    "...LMD",
    "..LMMD",
    "LLLMMD",
    "LWMMMD",
    "LMMMMD",
    "LMMMMD",
    "LMMMMD",
    "DDDMMD",
    "..DMMD",
    "...DMD",
    "....DD",
)
SOUND_WAVES = (
    "......",
    "....W.",
    ".....W",
    ".W...W",
    "..W..W",
    "..W..W",
    "..W..W",
    "..W..W",
    ".W...W",
    ".....W",
    "....W.",
    "......",
)
MUTE_CROSS = (
    "......",
    "......",
    "......",
    "RC..RC",
    ".RCRC.",
    "..RC..",
    "..RC..",
    ".RCRC.",
    "RC..RC",
    "......",
    "......",
    "......",
)
SFX_LEGEND: Mapping[str, Hex] = {"L": SILVER, "M": STEEL, "D": IRON_LIGHT, "W": WHITE, "R": RED, "C": CRIMSON}
def speaker_with(right: tuple[str, ...]) -> tuple[str, ...]:
    return tuple(f"{body}.{mark}" for body, mark in zip(SPEAKER, right, strict=True))

CURSOR_PX = 32
ARROW = (
    "K...........",
    "KK..........",
    "KWK.........",
    "KWSK........",
    "KWPSK.......",
    "KWPPSK......",
    "KWPPPSK.....",
    "KWPPPPSK....",
    "KWPPPPPSK...",
    "KWPPPPPPSK..",
    "KWPPPPPPPSK.",
    "KWPPPSSKKKKK",
    "KWPSKPSK....",
    "KWSKKPSK....",
    "KWK..KPSK...",
    "KK...KPSK...",
    "K.....KPSK..",
    "......KPSK..",
    ".......KK...",
)
GRABBING_PAW = (
    ".......KK...KK.......",
    "......KWFK.KWFK......",
    "..KKKKWFFSKWFFSKKKK..",
    ".KWFFKFFFSKFFFSKFFSK.",
    "KWPBFKFPBSKFPBSKFPBSK",
    "KFBBFKFBBSKFBBSKFBBSK",
    "KFFFFKFFFSKFFFSKFFFSK",
    "KFFFFTFFFSTFFFSTFFFSK",
    "KWFFFFFFFFFFFFFFFFFSK",
    "KWFFFFFFPPBBBFFFFFFSK",
    "KWFFFFFPBBBBBBFFFFFSK",
    "KWFFFFPBBBBBBBBFFFFSK",
    "KFFFFFBBBBBBBBBFFFFSK",
    "KFFFFFBBBBBBBBBFFFSSK",
    "KFFFFFFBBBFBBBFFFFFSK",
    ".KFFFFFFFFFFFFFFFFSK.",
    "..KSSSSSSSSSSSSSSSK..",
    "...KKKKKKKKKKKKKKK...",
)
GRAB_ORIGIN = ((CURSOR_PX - len(GRABBING_PAW[0])) // 2, (CURSOR_PX - len(GRABBING_PAW)) // 2)
GRAB_PAD_CENTRE = (10, 11)
CURSOR_HOTSPOTS: Mapping[str, tuple[int, int]] = {
    "cursor-default": (0, 0),
    "cursor-grab": (GRAB_ORIGIN[0] + GRAB_PAD_CENTRE[0], GRAB_ORIGIN[1] + GRAB_PAD_CENTRE[1]),
}
ARROW_LEGEND: Mapping[str, Hex] = {"K": OUTLINE, "W": WHITE, "P": PARCHMENT, "S": SAND}
PAW_LEGEND: Mapping[str, Hex] = {
    "K": OUTLINE,
    "W": WHITE,
    "F": PARCHMENT,
    "S": SAND,
    "T": TAN,
    "B": BLUSH,
    "P": PEACH,
}

PINE: Hex = "265c42"
SLATE: Hex = "193c3e"
LEAF: Hex = "3e8948"
LIME: Hex = "63c74d"

ONE_STEP_DARKER: Mapping[Hex, Hex] = {
    PARCHMENT: PEACH,
    PEACH: SAND,
    SAND: TAN,
    TAN: COPPER,
    COPPER: BARK,
    BARK: PLUM,
    PLUM: OUTLINE,
    WHITE: SILVER,
    SILVER: STEEL,
    STEEL: IRON_LIGHT,
    IRON_LIGHT: IRON,
    IRON: IRON_DARK,
    BLUSH: RED,
    RED: CRIMSON,
    CRIMSON: PLUM,
}


def darker(colour: Hex) -> Hex:
    return ONE_STEP_DARKER[colour]


def outlined(size: tuple[int, int], fill: ColourAt) -> Image.Image:
    width, height = size

    def inside(x: int, y: int) -> bool:
        return 0 <= x < width and 0 <= y < height and fill(x, y) is not None

    def colour_at(x: int, y: int) -> Hex | None:
        colour = fill(x, y)
        if colour is not None:
            return colour
        if any(inside(nx, ny) for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))):
            return OUTLINE
        return None

    return paint(size, colour_at)


def in_half_px_ellipse(dx: int, dy: int, rx: int, ry: int) -> bool:
    return dx * dx * ry * ry + dy * dy * rx * rx <= rx * rx * ry * ry


def sedge_weave(x: int, y: int) -> Hex:
    across = (x // 4 + y // 4) % 2 == 0
    match y % 4 if across else x % 4:
        case 0:
            return BARK
        case 3:
            return OUTLINE
        case _:
            return PLUM


def mat_tile() -> Image.Image:
    return paint((32, 32), sedge_weave)


def mat_binding_rim(edge: Edge, depth: int, along: int) -> Hex | None:
    s, lit = along % 16, edge.lit
    match depth:
        case 0:
            return OUTLINE
        case 1:
            return BLUSH if lit else CRIMSON
        case 4:
            return PARCHMENT if s % 4 < 2 else RED
        case 2 | 3 | 5 | 6:
            return CRIMSON if noise(s, depth, list(Edge).index(edge) + 133) < 30 else RED
        case 7:
            return CRIMSON
        case 8:
            return PLUM
        case 9 if lit:
            return TAN
        case _:
            return None


def mat_frame() -> Image.Image:
    return nine_slice(16, mat_binding_rim, lambda x, y: sedge_weave((x + 2) % 16, (y + 2) % 16), {})


@dataclass(frozen=True)
class Stripe:
    width: int
    base: Hex
    shade: Hex


TARP_STRIPES = (
    Stripe(6, WHITE, SILVER),
    Stripe(10, AZURE, NAVY),
    Stripe(6, WHITE, SILVER),
    Stripe(10, RED, CRIMSON),
)
TARP_STRIPE_SHIFT = 3


def tarp_stripe(x: int) -> Stripe:
    band = (x + TARP_STRIPE_SHIFT) % sum(stripe.width for stripe in TARP_STRIPES)
    for stripe in TARP_STRIPES:
        if band < stripe.width:
            return stripe
        band -= stripe.width
    raise AssertionError("stripe widths cover the tile")


def tarp_cloth(x: int, y: int) -> Hex:
    stripe = tarp_stripe(x)
    for line, phase in ((10, 0), (24, 7)):
        if y == line + wave(x, 32, phase):
            return stripe.shade
        if y == line - 1 + wave(x, 32, phase) and noise(x, line, 137) > 120:
            return darker(stripe.shade) if stripe.base == WHITE else stripe.shade
    if (x + 2 * y) % 4 == 0 and noise(x % 32, y % 32, 139) < 90:
        return stripe.shade
    return stripe.base


def tarp_tile() -> Image.Image:
    return paint((32, 32), tarp_cloth)


TARP_GROMMET = (9, 15)


def tarp_hem_pixel(x: int, y: int) -> Hex | None:
    edge = 3 + wave(y, 32, 0)
    if x < edge:
        return None
    if x == edge:
        return OUTLINE
    gx, gy = TARP_GROMMET
    ring = (x - gx) ** 2 + (y - gy) ** 2
    if ring <= 1:
        return OUTLINE
    if ring <= 5:
        return SILVER if y < gy else STEEL
    if ring <= 6:
        return IRON_LIGHT
    fold = x - edge
    if fold <= 6:
        if fold in (2, 5) and y % 4 < 2:
            return STEEL
        return SILVER if fold == 6 else WHITE
    if fold == 7:
        return CRIMSON
    for crease, phase in ((15, 4), (20, 11)):
        if x == crease + wave(y, 32, phase):
            return CRIMSON
        if x == crease - 1 + wave(y, 32, phase):
            return BLUSH
    return RED


def tarp_hem() -> Image.Image:
    return paint((24, 32), tarp_hem_pixel)


BAMBOO_RAMP: Mapping[int, Hex] = {1: PARCHMENT, 2: SAND, 3: SAND, 4: TAN, 5: COPPER}


def bamboo(lit_to_shaded: int, along: int, seed: int) -> Hex:
    node = along % 16
    if node == 7:
        return BARK
    if node == 8 and lit_to_shaded == 2:
        return PARCHMENT
    colour = BAMBOO_RAMP[lit_to_shaded]
    if lit_to_shaded in (2, 3) and noise(node, lit_to_shaded, seed) < 40:
        return TAN
    return colour


CAGE_POLE_PX = 7


def bamboo_pole(across: int, along: int, seed: int) -> Hex:
    return OUTLINE if across in (0, CAGE_POLE_PX - 1) else bamboo(across, along, seed)


def bamboo_rim(edge: Edge, depth: int, along: int) -> Hex | None:
    if depth in (0, 6):
        return OUTLINE
    if 1 <= depth <= 5:
        return bamboo(depth if edge.lit else 6 - depth, along, list(Edge).index(edge) + 141)
    return None


def lashing(i: int, j: int) -> Hex:
    if i == 6 or j == 6:
        return OUTLINE
    return (BARK, PEACH, TAN)[(i + j) % 3]


def corner_lashings(width: int, height: int) -> dict[tuple[int, int], Hex]:
    return {
        (x, y): lashing(i, j)
        for i in range(1, 7)
        for j in range(1, 7)
        for x, y in ((i, j), (width - 1 - i, j), (i, height - 1 - j), (width - 1 - i, height - 1 - j))
    }


def cage_frame() -> Image.Image:
    return nine_slice(16, bamboo_rim, lambda x, y: None, corner_lashings(48, 48))


CAGE_BAR_LEFT = 5


def cage_bar_pixel(x: int, y: int) -> Hex | None:
    across = x - CAGE_BAR_LEFT
    return bamboo_pole(across, y + 12, 143) if 0 <= across < CAGE_POLE_PX else None


def cage_bars() -> Image.Image:
    return paint((16, 128), cage_bar_pixel)


CAGE_SIGN_BOARD = (2, 7, 125, 21)
CAGE_SIGN_STRINGS = (20, 107)
CAGE_SIGN_NAILS = ((7, 10), (119, 10), (7, 17), (119, 17))
NAIL = ((SILVER, STEEL), (STEEL, IRON))


def nail_at(x: int, y: int, nails: Iterable[tuple[int, int]]) -> Hex | None:
    for nx, ny in nails:
        if 0 <= x - nx < 2 and 0 <= y - ny < 2:
            return NAIL[y - ny][x - nx]
    return None


def plank_grain(x: int, row: int, seed: int) -> Hex:
    for line, phase in ((1, 0), (4, 6)):
        if row == line + wave(x, 32, phase + seed) and noise(x % 32, line, seed) > 50:
            return BARK
    if noise(x % 32, row, seed + 3) < 16:
        return SAND
    return COPPER


def cage_sign_pixel(x: int, y: int) -> Hex | None:
    left, top, right, bottom = CAGE_SIGN_BOARD
    if x in CAGE_SIGN_STRINGS and 1 <= y < top:
        return PEACH if y % 2 else TAN
    if not (left <= x <= right and top <= y <= bottom):
        return None
    if min(x - left, right - x) + min(y - top, bottom - y) < 1:
        return None
    nail = nail_at(x, y, CAGE_SIGN_NAILS)
    if nail is not None:
        return nail
    if y == top:
        return SAND
    if y == bottom:
        return BARK
    if y == 14:
        return PLUM
    return plank_grain(x, (y - top - 1) % 7, 145 + (y > 14))


def cage_sign() -> Image.Image:
    return outlined((128, 24), cage_sign_pixel)


def carton(x: int, y: int, period: int, seed: int) -> Hex:
    flute = x % period
    if flute % 6 == 0 and noise(flute, y, seed) > 70:
        return TAN
    speck = noise(flute, y, seed + 1)
    if speck < 10:
        return COPPER
    if speck > 236:
        return PEACH
    return SAND


@dataclass(frozen=True)
class TagShape:
    size: tuple[int, int]
    top: int
    bottom: int
    left_cut: int
    right_cut: int
    holes: tuple[tuple[int, int], ...]

    def inside(self, x: int, y: int) -> bool:
        width = self.size[0]
        if not (1 <= x <= width - 2 and self.top <= y <= self.bottom):
            return False
        corner = min(y - self.top, self.bottom - y)
        if x - 1 + corner < self.left_cut or width - 2 - x + corner < self.right_cut:
            return False
        return not any(0 <= x - hx < 2 and 0 <= y - hy < 2 for hx, hy in self.holes)


PRICE_TAG = TagShape((48, 20), 2, 17, left_cut=4, right_cut=1, holes=((5, 9),))
PRICE_TAG_24 = TagShape((48, 24), 2, 21, left_cut=4, right_cut=1, holes=((5, 11),))


def price_tag_pixel(shape: TagShape) -> ColourAt:
    def colour_at(x: int, y: int) -> Hex | None:
        if not shape.inside(x, y):
            return None
        if y == shape.top:
            return PEACH
        if y == shape.bottom:
            return TAN
        return carton(x, y, 24, 151)

    return colour_at


def price_tag(shape: TagShape) -> Image.Image:
    return outlined(shape.size, price_tag_pixel(shape))


ROLL_TAG = TagShape((64, 24), 2, 21, left_cut=2, right_cut=2, holes=())
ROLL_TAG_NAILS = ((4, 11), (58, 11))


def roll_tag_pixel(x: int, y: int) -> Hex | None:
    if not ROLL_TAG.inside(x, y):
        return None
    nail = nail_at(x, y, ROLL_TAG_NAILS)
    if nail is not None:
        return nail
    row = y - ROLL_TAG.top
    if row == 0:
        return PEACH
    if y == ROLL_TAG.bottom:
        return COPPER
    for line, phase in ((3, 0), (8, 5), (14, 10)):
        if row == line + wave(x, 40, phase) and noise(x % 40, line, 153) > 60:
            return TAN
    if (x % 40, row) in ((9, 11), (29, 5)):
        return COPPER
    return SAND


def roll_tag() -> Image.Image:
    return outlined(ROLL_TAG.size, roll_tag_pixel)


ROLL_FLAG_SIZE = (120, 56)


@dataclass(frozen=True)
class RollFlagLook:
    frame: Hex
    bevel: Hex
    body: Hex
    grain: Hex
    shadow: Hex
    sleeve_light: Hex
    sleeve_mid: Hex
    sleeve_dark: Hex


ROLL_FLAG_LOOKS: Mapping[str, RollFlagLook] = {
    "roll-flag": RollFlagLook(
        frame=BARK,
        bevel=PARCHMENT,
        body=PEACH,
        grain=SAND,
        shadow=TAN,
        sleeve_light=PARCHMENT,
        sleeve_mid=PEACH,
        sleeve_dark=COPPER,
    ),
    "roll-flag-hover": RollFlagLook(
        frame=COPPER,
        bevel=WHITE,
        body=PARCHMENT,
        grain=PEACH,
        shadow=SAND,
        sleeve_light=WHITE,
        sleeve_mid=PARCHMENT,
        sleeve_dark=SAND,
    ),
    "roll-flag-pressed": RollFlagLook(
        frame=PLUM,
        bevel=SAND,
        body=SAND,
        grain=TAN,
        shadow=COPPER,
        sleeve_light=SAND,
        sleeve_mid=TAN,
        sleeve_dark=BARK,
    ),
}


def roll_flag_pixel(x: int, y: int, look: RollFlagLook) -> Hex | None:
    if 99 <= x <= 117 and 2 <= y <= 53:
        if x == 99 or y in (2, 53):
            return look.frame
        if y == 3:
            return look.sleeve_light
        if y == 52:
            return look.sleeve_dark
        if x in (100, 116, 117):
            return look.sleeve_dark
        if 105 <= x <= 110:
            return look.sleeve_light if noise(x, y, 161) > 40 else look.sleeve_mid
        if 102 <= x <= 113:
            return look.sleeve_mid if noise(x, y, 162) > 55 else look.sleeve_light
        return look.sleeve_dark if noise(x, y, 163) > 70 else look.sleeve_mid
    if not (4 <= y <= 51 and x <= 98):
        return None
    notch = 2 + round((1 - abs(y - 27.5) / 23.5) * 13)
    if x < notch:
        return None
    if x == 98:
        return PLUM
    if y in (4, 51) or x in (notch, notch + 1):
        return look.frame
    if y in (5, 6) or (x in (notch + 2, notch + 3) and y < 28):
        return look.bevel
    if y in (49, 50) or x >= 95 or (x in (notch + 2, notch + 3) and y >= 28):
        return look.shadow
    if (y + wave(x, 40, 3)) % 9 == 0 and noise(x, y, 164) > 85:
        return look.grain
    if noise(x, y, 165) < 28:
        return look.bevel
    return look.body


def roll_flag(look: RollFlagLook) -> Image.Image:
    return outlined(ROLL_FLAG_SIZE, lambda x, y: roll_flag_pixel(x, y, look))


TITLE_BANNER_SIZE = (132, 192)


@dataclass(frozen=True)
class ClassBannerLook:
    dark: Hex
    mid: Hex
    light: Hex
    trim: Hex
    trim_hi: Hex


TITLE_BANNER_LOOKS: Mapping[str, ClassBannerLook] = {
    "CHAOS": ClassBannerLook(dark=PLUM, mid=CRIMSON, light=RED, trim=EMBER, trim_hi=BUTTER),
    "RICH": ClassBannerLook(dark=DEEP_TEAL, mid="265c42", light="3e8948", trim=EMBER, trim_hi=BUTTER),
    "EMO": ClassBannerLook(dark=PLUM, mid=GRAPE, light=MAGENTA, trim=SILVER, trim_hi=WHITE),
    "TECH": ClassBannerLook(dark=IRON_DARK, mid=NAVY, light=AZURE, trim=CYAN, trim_hi=WHITE),
}


def title_banner_pixel(x: int, y: int, look: ClassBannerLook) -> Hex | None:
    if y in (2, 3, 4) and x in (20, 21, 110, 111):
        return TAN if x % 2 == 0 else COPPER
    if 5 <= y <= 12 and 2 <= x <= 129:
        if x in (2, 3, 128, 129):
            return EMBER if y in (6, 7, 8) else COPPER
        if x in (4, 127):
            return BARK
        if y == 5:
            return SAND
        if y == 6:
            return COPPER
        if y in (11, 12):
            return PLUM
        return BARK if (x + y) % 5 == 0 else COPPER
    if not (13 <= y <= 189 and 10 <= x <= 121):
        return None
    cx = 65.5
    notch_y = 189 - round((1 - abs(x - cx) / 55.5) * 26)
    if y > notch_y:
        return None
    if y in (13, 14):
        return look.dark
    is_trim = (
        x in (14, 15, 116, 117)
        or y in (17, 18)
        or (notch_y - 5 <= y <= notch_y - 4 and 14 <= x <= 117)
    )
    if is_trim:
        if (x in (14, 15, 116, 117) and y in (17, 18)) or (abs(x - cx) < 2 and y == notch_y - 4):
            return look.trim_hi
        return look.trim if (x + y) % 4 != 0 else look.trim_hi
    if x in (10, 11, 120, 121) or y >= notch_y - 1:
        return look.dark
    dist = abs(x - cx)
    bayer = ((x & 1) * 2 + (y & 1)) * 25
    if dist >= 40 or (dist >= 34 and bayer >= 50):
        return look.dark
    if dist <= 16 or (dist <= 22 and bayer < 50):
        return look.light if (x + y) % 4 != 0 else look.mid
    if (x % 8 == 0 and y % 8 == 0) or (x % 8 == 4 and y % 8 == 4):
        return look.dark
    return look.mid


def title_banner(look: ClassBannerLook) -> Image.Image:
    return outlined(TITLE_BANNER_SIZE, lambda x, y: title_banner_pixel(x, y, look))


SIGN_ARROW_SIZE = (144, 44)


def sign_arrow_pixel(x: int, y: int, hover: bool) -> Hex | None:
    if not (2 <= y <= 41 and 2 <= x <= 141):
        return None
    if x > 112:
        half = round((141 - x) * 19.5 / 29.0)
        if abs(y - 21.5) > half:
            return None
    elif not (7 <= y <= 36):
        return None
    frame = COPPER if hover else BARK
    bevel = WHITE if hover else PARCHMENT
    body = PARCHMENT if hover else PEACH
    grain = PEACH if hover else SAND
    shadow = SAND if hover else TAN
    if x <= 112:
        if y in (7, 36) or x in (2, 3):
            return frame
        if y in (8, 9):
            return bevel
        if y in (34, 35):
            return shadow
    else:
        half = round((141 - x) * 19.5 / 29.0)
        dist = abs(y - 21.5)
        if dist >= half - 1.5:
            return frame
        if y < 21.5 and dist >= half - 3.5:
            return bevel
        if y >= 21.5 and dist >= half - 3.5:
            return shadow
    if x in (112, 113) and (y < 9 or y > 34):
        return frame
    if (y + wave(x, 32, 2)) % 7 == 0 and noise(x, y, 181) > 75:
        return grain
    return body


def sign_arrow(hover: bool) -> Image.Image:
    return outlined(SIGN_ARROW_SIZE, lambda x, y: sign_arrow_pixel(x, y, hover))


LOGO_CROWN_SIZE = (160, 44)


def logo_crown_pixel(x: int, y: int) -> Hex | None:
    cx = 79.5
    dx = abs(x - cx)
    in_ear = 14 <= dx <= 38 and 5 <= y <= 35 and (y >= 5 + abs(dx - 26) * 2.1)
    in_band = dx <= 46 and 26 <= y <= 39
    in_peak = dx <= 12 and 12 <= y <= 28 and (y >= 12 + dx * 1.3)
    in_wings = 44 <= dx <= 76 and 30 <= y <= 37 and (y >= 30 + (dx - 44) * 0.14) and (y <= 37 - (dx - 44) * 0.1)
    if not (in_ear or in_band or in_peak or in_wings):
        return None
    if in_ear and 19 <= dx <= 32 and 14 <= y <= 26 and (y >= 14 + abs(dx - 26) * 2.0):
        return BLUSH if y < 21 else CRIMSON
    if dx <= 5 and 28 <= y <= 36:
        if dx <= 2 and 30 <= y <= 33:
            return WHITE if y == 30 else CYAN
        return AZURE if y < 34 else NAVY
    if in_wings:
        if y <= 31:
            return BUTTER
        if y >= 36:
            return COPPER
        return EMBER if int(dx) % 6 > 1 else SAND
    if y in (26, 27, 38, 39) and in_band:
        return COPPER if y >= 38 else BUTTER
    if in_peak and y <= 16:
        return BUTTER
    return EMBER if (x + y) % 5 != 0 else BUTTER


def logo_crown() -> Image.Image:
    return outlined(LOGO_CROWN_SIZE, logo_crown_pixel)


TITLE_DRAWN: Mapping[str, Callable[[], Image.Image]] = {
    **{f"banner-{code}": (lambda look=look: title_banner(look)) for code, look in TITLE_BANNER_LOOKS.items()},
    "sign-arrow": lambda: sign_arrow(False),
    "sign-arrow-hover": lambda: sign_arrow(True),
    "logo-crown": logo_crown,
}


def torn_inside(x: int, y: int, box: tuple[int, int, int, int], seed: int) -> bool:
    left, top, right, bottom = box
    def bitten(u: int, v: int) -> int:
        return int(noise(u, v, seed) % 4 == 0)

    return left + bitten(0, y) <= x <= right - bitten(1, y) and top + bitten(x, 0) <= y <= bottom - bitten(x, 1)


def tape(x: int, y: int, box: tuple[int, int, int, int]) -> Hex | None:
    left, top, right, bottom = box
    if not (left <= x <= right and top <= y <= bottom):
        return None
    if x in (left, right) and y % 2 == 0:
        return None
    return WHITE if (x - left, y - top) == (2, 1) else PARCHMENT


SALE_BOARD = (2, 4, 45, 26)
SALE_TAPE = (19, 1, 28, 6)


def sale_sign_pixel(x: int, y: int) -> Hex | None:
    taped = tape(x, y, SALE_TAPE)
    if taped is not None:
        return taped
    if not torn_inside(x, y, SALE_BOARD, 155):
        return None
    if x + y >= 64:
        return TAN if x + y == 64 else PEACH
    wobble = wave(x + y, 32, 0) // 2
    if y in (8 + wobble, 22 + wobble) and 6 <= x <= 41 or x in (6 + wobble, 41 + wobble) and 8 <= y <= 22:
        return RED
    return carton(x, y, 48, 157)


def sale_sign() -> Image.Image:
    return outlined((48, 28), sale_sign_pixel)


SOLD_BOARD = (2, 4, 93, 37)


SOLD_TAPES = ((8, 1, 17, 7), (78, 1, 87, 7))


def sold_out_sign_pixel(x: int, y: int) -> Hex | None:
    for box in SOLD_TAPES:
        taped = tape(x, y, box)
        if taped is not None:
            return taped
    if not torn_inside(x, y, SOLD_BOARD, 159):
        return None
    if y == 20 + wave(x, 96, 3) // 2:
        return TAN
    if y == 21 + wave(x, 96, 3) // 2 and x % 3:
        return PEACH
    return carton(x, y, 96, 161)


def sold_out_sign() -> Image.Image:
    return outlined((96, 40), sold_out_sign_pixel)


RESERVE_BOW = (
    ".DRRR........RRRD.",
    "DRPPRR......RRPPRD",
    "DRP.DRR....RRD.PRD",
    "DR...DRR..RRD...RD",
    "DR....DRKKRD....RD",
    "DR.....KPPK.....RD",
    "DRR....KPRK....RRD",
    ".DRRR..KRDK..RRRD.",
    "..DDRRRKKKKRRRDD..",
    "......DRRRRD......",
    ".....DRRDDRRD.....",
    "....DRRD..DRRD....",
    "...DRRD....DRRD...",
    "...DRD......DRD...",
    "..DRRD......DRRD..",
    "..DDD........DDD..",
)
RESERVE_LEGEND: Mapping[str, Hex] = {"P": BLUSH, "R": RED, "D": CRIMSON, "K": GRAPE}


def reserve_string() -> Image.Image:
    return outlined_icon(24, RESERVE_BOW, RESERVE_LEGEND)


CLOTH_SIZE = (128, 24)
CLOTH_BODY = (2, 3, 125, 19)
CLOTH_FRINGE_ROWS = (20, 21)


def cloth_pixel(tint: RarityTint) -> ColourAt:
    left, top, right, bottom = CLOTH_BODY

    def colour_at(x: int, y: int) -> Hex | None:
        if not left <= x <= right:
            return None
        if y in CLOTH_FRINGE_ROWS:
            return tint.shade if x % 3 == 0 and left + 2 <= x <= right - 2 else None
        if not top <= y <= bottom or min(x - left, right - x) + min(y - top, bottom - y) < 1:
            return None
        if y == top:
            return tint.light
        if y == bottom:
            return tint.shade
        if y in (top + 2, bottom - 2) and x % 4 < 2:
            return tint.light
        for crease, phase in ((34, 0), (70, 5), (101, 10)):
            if x == crease + wave(y, 32, phase):
                return tint.shade
        if (x + y) % 4 == 0 and noise(x % 64, y, 163) < 60:
            return tint.shade
        return tint.base

    return colour_at


def cloth(tint: RarityTint) -> Image.Image:
    return outlined(CLOTH_SIZE, cloth_pixel(tint))


@dataclass(frozen=True)
class BasketLook:
    lash: Hex
    lash_shade: Hex
    floor: Hex
    floor_line: Hex
    glint: Hex | None
    lining: Hex | None


BASKET_LOOKS: Mapping[str, BasketLook] = {
    "sell-basket": BasketLook(BARK, PLUM, PLUM, OUTLINE, None, None),
    "sell-basket-active": BasketLook(BUTTER, EMBER, BARK, PLUM, BUTTER, EMBER),
}
BASKET_SIZE = (176, 96)
BASKET_CX2 = 175
BASKET_RIM_Y2, BASKET_RIM_RX2, BASKET_RIM_RY2 = 40, 166, 26
BASKET_MOUTH_Y2, BASKET_MOUTH_RX2, BASKET_MOUTH_RY2 = 38, 150, 16
BASKET_BODY_TOP, BASKET_BODY_BOTTOM, BASKET_FOOT_RY = 20, 92, 6
BASKET_COINS = ((70, 21), (96, 23), (118, 20))


def basket_half_width(y: int) -> int:
    return 83 - (y - BASKET_BODY_TOP) * 18 // (BASKET_BODY_BOTTOM - BASKET_BODY_TOP)


def basket_shape(x: int, y: int) -> str | None:
    dx2, dy2 = 2 * x - BASKET_CX2, 2 * y - BASKET_MOUTH_Y2
    if in_half_px_ellipse(dx2, dy2, BASKET_MOUTH_RX2, BASKET_MOUTH_RY2):
        return "mouth"
    if in_half_px_ellipse(dx2, 2 * y - BASKET_RIM_Y2, BASKET_RIM_RX2, BASKET_RIM_RY2):
        return "rim"
    if not BASKET_BODY_TOP <= y <= BASKET_BODY_BOTTOM:
        return None
    half = basket_half_width(y)
    if abs(dx2) > 2 * half:
        return None
    foot_top = BASKET_BODY_BOTTOM - BASKET_FOOT_RY
    if y > foot_top and not in_half_px_ellipse(dx2, 2 * (y - foot_top), 2 * half, 2 * BASKET_FOOT_RY):
        return None
    return "body"


def basket_weave(x: int, y: int, half: int) -> Hex:
    dx = abs(2 * x - BASKET_CX2) // 2
    row = (y - BASKET_BODY_TOP) // 5
    across = ((x + 4) // 8 + row) % 2 == 0
    if across:
        colour = (PEACH, SAND, SAND, TAN, COPPER)[(y - BASKET_BODY_TOP) % 5]
    else:
        colour = (BARK, SAND, TAN, TAN, SAND, TAN, COPPER, BARK)[(x + 4) % 8]
    if noise(x % 64, y, 165) < 18:
        colour = darker(colour)
    if 4 * dx > 3 * half:
        colour = darker(colour)
    if y >= BASKET_BODY_BOTTOM - 8:
        colour = darker(colour)
    return colour


def basket_pixel(look: BasketLook) -> ColourAt:
    def colour_at(x: int, y: int) -> Hex | None:
        part = basket_shape(x, y)
        if part is None:
            return None
        if look.lining is not None and part != "mouth":
            if any(basket_shape(nx, ny) is None for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))):
                return look.lining
        match part:
            case "mouth":
                if look.glint is not None and any(abs(x - cx) + abs(y - cy) <= 2 for cx, cy in BASKET_COINS):
                    return look.glint if (x + y) % 2 else EMBER
                if y < BASKET_MOUTH_Y2 // 2 - 4:
                    return OUTLINE if (x // 6 + y // 3) % 2 else look.floor
                return look.floor_line if (x + 2 * y) % 8 == 0 else look.floor
            case "rim":
                front = 2 * y > BASKET_RIM_Y2
                if front and (x - 4) % 14 < 3:
                    return look.lash if y % 2 else look.lash_shade
                if not front:
                    return SAND if y % 3 else TAN
                if in_half_px_ellipse(2 * x - BASKET_CX2, 2 * y - BASKET_MOUTH_Y2, BASKET_MOUTH_RX2 + 6, BASKET_MOUTH_RY2 + 6):
                    return PARCHMENT
                return TAN if noise(x % 64, y, 167) < 40 else SAND
            case _:
                return basket_weave(x, y, basket_half_width(y))

    return colour_at


def sell_basket(look: BasketLook) -> Image.Image:
    return outlined(BASKET_SIZE, basket_pixel(look))


CHALK_DUST = (STEEL, IRON_LIGHT)


def chalkboard_rim(edge: Edge, depth: int, along: int) -> Hex | None:
    lit = edge.lit
    match depth:
        case 0 | 6:
            return OUTLINE
        case 1:
            return SAND if lit else BARK
        case 5:
            return BARK if lit else COPPER
        case 2 | 3 | 4:
            return plank_grain(along % 16 * 2, depth - 2, 169 + list(Edge).index(edge))
        case 7 if lit:
            return OUTLINE
        case _:
            return None


def slate(x: int, y: int) -> Hex:
    s, r = (x + 1) % 16, (y + 1) % 16
    if r == 5 + wave(s, 16, 2) and noise(s, r, 171) > 150:
        return PINE
    speck = noise(s, r, 173)
    if speck > 250:
        return CHALK_DUST[0]
    if speck > 238:
        return CHALK_DUST[1]
    if noise(s // 2, r // 2, 175) < 30:
        return PINE
    return SLATE


def chalkboard() -> Image.Image:
    return nine_slice(16, chalkboard_rim, slate, {})


TIN_SIZE = (48, 64)
TIN_CX2, TIN_RX2 = 47, 32
TIN_TOP, TIN_BOTTOM, TIN_RY2 = 9, 56, 8
TIN_MOUTH_RX2, TIN_MOUTH_RY2 = 26, 5
TIN_RIBS = (14, 51)
TIN_LABEL = (19, 46)
TIN_DENTS = ((31, 23), (15, 49))
TIN_COINS = ((19, 10), (25, 11), (28, 9))
ALUMINIUM_BANDS = ((-24, IRON_LIGHT), (-16, SILVER), (-10, WHITE), (6, SILVER), (18, STEEL), (32, IRON_LIGHT))
LABEL_BANDS = ((-16, RED), (-10, BLUSH), (18, RED), (32, CRIMSON))


def banded(dx2: int, bands: tuple[tuple[int, Hex], ...]) -> Hex:
    return next(colour for limit, colour in bands if dx2 < limit)


def tin_shape(x: int, y: int) -> str | None:
    dx2 = 2 * x - TIN_CX2
    if in_half_px_ellipse(dx2, 2 * (y - TIN_TOP), TIN_MOUTH_RX2, TIN_MOUTH_RY2):
        return "mouth"
    if in_half_px_ellipse(dx2, 2 * (y - TIN_TOP), TIN_RX2, TIN_RY2):
        return "lip"
    if TIN_TOP <= y <= TIN_BOTTOM and abs(dx2) < TIN_RX2:
        return "body"
    if in_half_px_ellipse(dx2, 2 * (y - TIN_BOTTOM), TIN_RX2, TIN_RY2):
        return "base"
    return None


def tin_body(x: int, y: int) -> Hex:
    dx2 = 2 * x - TIN_CX2
    label_top, label_bottom = TIN_LABEL
    if label_top <= y <= label_bottom:
        if y in (label_top, label_bottom):
            return CRIMSON
        if 27 <= y <= 31:
            colour = banded(dx2, ((-16, SILVER), (18, WHITE), (32, SILVER)))
        elif 39 <= y <= 41:
            colour = NAVY if dx2 < 18 else IRON_DARK
        else:
            colour = banded(dx2, LABEL_BANDS)
    elif y in TIN_RIBS:
        colour = darker(banded(dx2, ALUMINIUM_BANDS))
    elif y - 1 in TIN_RIBS:
        colour = ONE_STEP_BRIGHTER.get(banded(dx2, ALUMINIUM_BANDS), WHITE)
    else:
        colour = banded(dx2, ALUMINIUM_BANDS)
        if y > TIN_BOTTOM - 6 and noise(x, y, 177) > 228:
            return RUST
    for cx, cy in TIN_DENTS:
        if (x - cx) ** 2 + (y - cy) ** 2 <= 4:
            return darker(colour) if y <= cy else ONE_STEP_BRIGHTER.get(colour, colour)
    return colour


def money_tin_pixel(x: int, y: int) -> Hex | None:
    match tin_shape(x, y):
        case "mouth":
            if any(abs(x - cx) <= 1 and y == cy for cx, cy in TIN_COINS):
                return BUTTER if (x, y) in TIN_COINS else EMBER
            return IRON_DARK if y > TIN_TOP else OUTLINE
        case "lip":
            return WHITE if y > TIN_TOP else STEEL
        case "body":
            return tin_body(x, y)
        case "base":
            return IRON if 2 * x - TIN_CX2 > 0 else IRON_LIGHT
        case _:
            return None


def money_tin() -> Image.Image:
    return outlined(TIN_SIZE, money_tin_pixel)


ROPE_RAMP = (PEACH, SAND, TAN, COPPER)


def rope_strand(x: int, y: int, left: int) -> Hex:
    across = x - left
    colour = ROPE_RAMP[((y + across) // 2) % 4]
    if across == 0:
        colour = ONE_STEP_BRIGHTER.get(colour, colour)
    if across == 3:
        colour = darker(colour)
    return colour


ROPE_LEFT = 6


def roll_rope_pixel(x: int, y: int) -> Hex | None:
    if x in (ROPE_LEFT - 1, ROPE_LEFT + 4):
        return OUTLINE
    if ROPE_LEFT <= x < ROPE_LEFT + 4:
        return rope_strand(x, y, ROPE_LEFT)
    return None


def roll_rope() -> Image.Image:
    return paint((16, 32), roll_rope_pixel)


TASSEL_CX2 = 31
TASSEL_ROPE_LEFT = ROPE_LEFT + 8


def tassel_pixel(x: int, y: int) -> Hex | None:
    dx2 = 2 * x - TASSEL_CX2
    if 1 <= y <= 5:
        return rope_strand(x, y, TASSEL_ROPE_LEFT) if TASSEL_ROPE_LEFT <= x < TASSEL_ROPE_LEFT + 4 else None
    if 6 <= y <= 9 or 16 <= y <= 17:
        if abs(dx2) <= 7 + (y >= 16) * 2:
            return (BUTTER, EMBER, EMBER, ORANGE)[(y - 6) % 4] if y <= 9 else (EMBER if y == 16 else ORANGE)
        return None
    if 10 <= y <= 15:
        if not in_half_px_ellipse(dx2, 2 * y - 25, 11, 7):
            return None
        if dx2 < -3 and y < 13:
            return BLUSH
        return CRIMSON if dx2 > 5 or y == 15 else RED
    if 18 <= y <= 38:
        half2 = 9 + (y - 18) // 3
        if abs(dx2) > half2 or y > 35 + noise(x, 0, 179) % 4:
            return None
        if dx2 < -half2 + 4:
            return BLUSH if x % 2 else RED
        return RED if x % 2 else CRIMSON
    return None


def roll_tassel() -> Image.Image:
    return outlined((32, 40), tassel_pixel)


LIGHTS_SIZE = (64, 24)
BULB_XS = (16, 48)
BULB_RX2, BULB_RY2 = 7, 8


def wire_row(x: int) -> int:
    return 2 + x * (LIGHTS_SIZE[0] - x) // 300


@dataclass(frozen=True)
class BulbLook:
    base: Hex
    light: Hex
    shade: Hex
    core: Hex


BULB_LOOKS: Mapping[str, BulbLook] = {
    "string-lights-off": BulbLook(IRON_LIGHT, STEEL, IRON, SILVER),
    "string-lights-on": BulbLook(BUTTER, WHITE, EMBER, WHITE),
}


def bulb_part(x: int, y: int) -> str | None:
    for bx in BULB_XS:
        socket_top = wire_row(bx) + 1
        if abs(x - bx) <= 1 and socket_top <= y < socket_top + 3:
            return "socket"
        if in_half_px_ellipse(2 * x - 2 * bx, 2 * y - 2 * (socket_top + 3) - BULB_RY2, BULB_RX2, BULB_RY2):
            return "glass"
    return None


def string_lights_pixel(look: BulbLook) -> ColourAt:
    def colour_at(x: int, y: int) -> Hex | None:
        part = bulb_part(x, y)
        if part == "socket":
            return IRON_LIGHT if x % 2 == 0 and y % 2 else IRON
        if part == "glass":
            bx = min(BULB_XS, key=lambda centre: abs(x - centre))
            centre_y = wire_row(bx) + 8
            if (x - bx, y - centre_y) in ((-1, -1), (-2, 0)):
                return look.core
            if x - bx < 0 and y <= centre_y:
                return look.light
            return look.shade if x - bx > 1 or y > centre_y + 2 else look.base
        if y == wire_row(x):
            return OUTLINE
        if any(bulb_part(nx, ny) for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))):
            return OUTLINE
        if y == wire_row(x) - 1 and x % 8 == 3:
            return IRON
        return None

    return colour_at


def string_lights(look: BulbLook) -> Image.Image:
    return paint(LIGHTS_SIZE, string_lights_pixel(look))


def bubble_rim(edge: Edge, depth: int, along: int) -> Hex | None:
    match depth:
        case 0:
            return OUTLINE
        case 1:
            return WHITE if edge.lit else SILVER
        case _:
            return None


def bubble() -> Image.Image:
    return nine_slice(8, bubble_rim, lambda x, y: WHITE, {})


def bubble_tail_span(y: int) -> tuple[int, int] | None:
    if not 0 <= y <= 9:
        return None
    return 3 + y // 8, 12 - (y * 8) // 9


def bubble_tail_pixel(x: int, y: int) -> Hex | None:
    span = bubble_tail_span(y)
    if span is not None and span[0] <= x <= span[1]:
        return SILVER if x == span[1] and y > 1 else WHITE
    neighbours = ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
    if any((s := bubble_tail_span(ny)) is not None and s[0] <= nx <= s[1] for nx, ny in neighbours):
        return OUTLINE
    return None


def bubble_tail() -> Image.Image:
    return paint((16, 12), bubble_tail_pixel)


CAGE_DOOR_SIZE = (48, 112)
CAGE_DOOR_BAR_LEFTS = (14, 27)
CAGE_DOOR_RAIL_TOP = 53
CAGE_DOOR_HINGE_TOPS = (17, 91)
CAGE_DOOR_LATCH_TOP = 54
CAGE_DOOR_CORNERS = corner_lashings(*CAGE_DOOR_SIZE)


def twine_wrap(depth: int, y: int, top: int) -> Hex | None:
    if not 1 <= depth <= 5 or not top - 1 <= y <= top + 4:
        return None
    if y in (top - 1, top + 4):
        return OUTLINE
    return (BARK, PEACH, TAN)[(depth + y) % 3]


def cage_door_stile_wrap(edge: Edge, depth: int, y: int) -> Hex | None:
    tops = CAGE_DOOR_HINGE_TOPS if edge is Edge.LEFT else (CAGE_DOOR_LATCH_TOP,) if edge is Edge.RIGHT else ()
    return next((colour for top in tops if (colour := twine_wrap(depth, y, top)) is not None), None)


def cage_door_pixel(x: int, y: int) -> Hex | None:
    width, height = CAGE_DOOR_SIZE
    corner = min(x, width - 1 - x) + min(y, height - 1 - y)
    if corner < 2:
        return None
    if corner == 2:
        return OUTLINE
    if (x, y) in CAGE_DOOR_CORNERS:
        return CAGE_DOOR_CORNERS[(x, y)]
    edge, depth, along = nearest_edge(x, y, width, height)
    if depth < CAGE_POLE_PX:
        return cage_door_stile_wrap(edge, depth, y) or bamboo_rim(edge, depth, along)
    rail_across = y - CAGE_DOOR_RAIL_TOP
    bar_left = next((left for left in CAGE_DOOR_BAR_LEFTS if 0 <= x - left < CAGE_POLE_PX), None)
    on_rail = 0 <= rail_across < CAGE_POLE_PX
    if on_rail and bar_left is not None:
        i, j = x - bar_left, rail_across
        return OUTLINE if CAGE_POLE_PX - 1 in (i, j) or 0 in (i, j) else lashing(i, j)
    if on_rail:
        return bamboo_pole(rail_across, x + 4, 147)
    if bar_left is not None:
        return bamboo_pole(x - bar_left, y + 12, 143)
    return None


def cage_door() -> Image.Image:
    return paint(CAGE_DOOR_SIZE, cage_door_pixel)


BOWL_SIZE = (32, 24)
BOWL_CX2 = 31
BOWL_RIM_CY2 = 23
BOWL_RIM_RX2, BOWL_RIM_RY2 = 27, 5
BOWL_MOUTH_RX2, BOWL_MOUTH_RY2 = 23, 3
BOWL_BODY_RY2 = 19
BOWL_FOOT_ROW, BOWL_FOOT_RX2 = 21, 9
BOWL_BAND_ROW = 15
BOWL_DOT_ROW = 17
CERAMIC_BANDS = ((-15, WHITE), (9, SILVER), (21, STEEL), (32, IRON_LIGHT))
DRIED_FISH = (
    "......BBB...........",
    "...PPPPPPPPPP....BBB",
    ".PSSSSSSSSSSSTT.BBB.",
    "PKSSSSTTTTTTTTTCBB..",
    ".SSTTTCTCTCTCCCCBB..",
    "..TTCCCCCCCCCC..BBB.",
    "......BB.........BBB",
)
FISH_TAIL = (
    "B...B",
    "BB.BB",
    ".BCB.",
    "..C..",
)
DRIED_FISH_LEGEND: Mapping[str, Hex] = {"P": PEACH, "S": SAND, "T": TAN, "C": COPPER, "B": BARK, "K": OUTLINE}
BOWL_FISH = ((FISH_TAIL, 5, 6), (DRIED_FISH, 10, 4))


def bowl_shape(x: int, y: int) -> str | None:
    dx2, dy2 = 2 * x - BOWL_CX2, 2 * y - BOWL_RIM_CY2
    if in_half_px_ellipse(dx2, dy2, BOWL_MOUTH_RX2, BOWL_MOUTH_RY2):
        return "mouth"
    if in_half_px_ellipse(dx2, dy2, BOWL_RIM_RX2, BOWL_RIM_RY2):
        return "back-lip" if dy2 < 0 else "front-lip"
    if dy2 > 0 and in_half_px_ellipse(dx2, dy2, BOWL_RIM_RX2, BOWL_BODY_RY2):
        return "body"
    if y == BOWL_FOOT_ROW and abs(dx2) <= BOWL_FOOT_RX2:
        return "foot"
    return None


def ceramic(x: int, y: int) -> Hex:
    dx2 = 2 * x - BOWL_CX2
    if y == BOWL_BAND_ROW:
        return AZURE if dx2 < 9 else NAVY
    if y == BOWL_DOT_ROW and x % 4 == 1:
        return RED if dx2 < 9 else CRIMSON
    return darker(banded(dx2, CERAMIC_BANDS)) if y == BOWL_FOOT_ROW - 1 else banded(dx2, CERAMIC_BANDS)


def dried_fish_at(x: int, y: int) -> Hex | None:
    for art, left, top in reversed(BOWL_FISH):
        ax, ay = x - left, y - top
        if 0 <= ay < len(art) and 0 <= ax < len(art[ay]) and art[ay][ax] != ".":
            return DRIED_FISH_LEGEND[art[ay][ax]]
    return None


def fish_bowl_pixel(x: int, y: int) -> Hex | None:
    part = bowl_shape(x, y)
    match part:
        case "front-lip":
            return WHITE
        case "body":
            return ceramic(x, y)
        case "foot":
            return IRON_LIGHT if 2 * x - BOWL_CX2 < 0 else IRON
    fish = dried_fish_at(x, y)
    if fish is not None:
        return fish
    match part:
        case "mouth":
            return BARK if noise(x, y, 181) < 90 else PLUM
        case "back-lip":
            return SILVER
        case _:
            return None


def fish_bowl() -> Image.Image:
    return outlined(BOWL_SIZE, fish_bowl_pixel)


CRATE_RARITIES = ("epic", "legendary", "godly")
CRATE_LID_SIZE = (128, 136)
CRATE_FACE = (1, 1, 126, 126)
CRATE_LIP_BOTTOM = 134
CRATE_PLANK_GAPS = (32, 64, 96)
CRATE_BATTENS = ((10, 21), (105, 116))
CRATE_BRACE_FROM, CRATE_BRACE_TO = (6, 104), (121, 22)
CRATE_BRACE_HALF = 6
CRATE_HINGES = ((14, 29), (98, 113))
CRATE_HINGE_KNUCKLE = (SILVER, STEEL, IRON_LIGHT, IRON)
CRATE_HINGE_BOTTOM = 27
CRATE_HASP = (56, 71, 117)
CRATE_NAILS = (
    *((x, y) for x in (4, 122) for y in (13, 18, 108, 113)),
    *((x, 110) for x in (15, 47, 79, 111)),
    (13, 96),
    (113, 29),
)


def brace_centre_row(x: int) -> int:
    (x0, y0), (x1, y1) = CRATE_BRACE_FROM, CRATE_BRACE_TO
    return y0 + (x - x0) * (y1 - y0) // (x1 - x0)


def crate_plank(x: int, y: int) -> Hex:
    if x in CRATE_PLANK_GAPS:
        return PLUM
    left = max((gap for gap in CRATE_PLANK_GAPS if gap < x), default=CRATE_FACE[0] - 1) + 1
    across = x - left
    if across == 0:
        return SAND
    if x + 1 in CRATE_PLANK_GAPS or x == CRATE_FACE[2]:
        return BARK
    return plank_grain(y, across % 8, 183 + left)


def crate_batten(tint: RarityTint, x: int, y: int, top: int, bottom: int) -> Hex:
    worn = noise(x % 64, y, 185) < 28
    if y == top:
        return PEACH if worn else tint.light
    if y == bottom:
        return BARK if worn else tint.shade
    if worn:
        return plank_grain(x, (y - top) % 7, 187)
    return tint.light if (x + y) % 11 == 0 and noise(x, y, 189) < 90 else tint.base


def crate_hinge(x: int, y: int) -> Hex | None:
    for left, right in CRATE_HINGES:
        if not left <= x <= right:
            continue
        if y - CRATE_FACE[1] < len(CRATE_HINGE_KNUCKLE):
            return CRATE_HINGE_KNUCKLE[y - CRATE_FACE[1]] if (x - left) % 5 else IRON_DARK
        taper = (y - CRATE_FACE[1]) // 4
        if y > CRATE_HINGE_BOTTOM or not left + taper // 2 <= x <= right - taper // 2:
            return None
        if (x - (left + right) // 2) ** 2 + (y - 12) ** 2 <= 2 or (x - (left + right) // 2) ** 2 + (y - 21) ** 2 <= 2:
            return SILVER
        return STEEL if x == left + taper // 2 else IRON if x == right - taper // 2 else IRON_LIGHT
    return None


def crate_hasp(x: int, y: int) -> Hex | None:
    left, right, top = CRATE_HASP
    if not left <= x <= right or not top <= y <= CRATE_LIP_BOTTOM:
        return None
    if y > CRATE_FACE[3] and left + 4 <= x <= right - 4 and y >= CRATE_FACE[3] + 3:
        return IRON_DARK if left + 6 <= x <= right - 6 and y <= CRATE_LIP_BOTTOM - 2 else IRON
    if y > CRATE_FACE[3] + 2:
        return None
    if y == top:
        return SILVER
    if (x, y) in ((left + 2, top + 3), (right - 2, top + 3)):
        return WHITE
    return IRON if y >= CRATE_FACE[3] else STEEL if x == left else IRON_LIGHT


def crate_lid_pixel(tint: RarityTint) -> ColourAt:
    left, top, right, face_bottom = CRATE_FACE

    def colour_at(x: int, y: int) -> Hex | None:
        if not left <= x <= right or not top <= y <= CRATE_LIP_BOTTOM:
            return None
        if min(x - left, right - x) + min(y - top, CRATE_LIP_BOTTOM - y) < 2:
            return None
        nail = nail_at(x, y, CRATE_NAILS)
        if nail is not None:
            return nail
        for part in (crate_hinge, crate_hasp):
            colour = part(x, y)
            if colour is not None:
                return colour
        if y > face_bottom:
            if y == face_bottom + 1 or x in CRATE_PLANK_GAPS:
                return PLUM
            return darker(plank_grain(x, (y - face_bottom) % 7, 191))
        for batten_top, batten_bottom in CRATE_BATTENS:
            if batten_top <= y <= batten_bottom:
                return crate_batten(tint, x, y, batten_top, batten_bottom)
            if y == batten_bottom + 1:
                return PLUM
        across = y - brace_centre_row(x)
        between = CRATE_BATTENS[0][1] < y < CRATE_BATTENS[1][0]
        if between and abs(across) <= CRATE_BRACE_HALF:
            if across == -CRATE_BRACE_HALF:
                return SAND
            if across == CRATE_BRACE_HALF:
                return BARK
            return plank_grain(x, across + CRATE_BRACE_HALF, 193)
        if between and across == CRATE_BRACE_HALF + 1:
            return PLUM
        return crate_plank(x, y)

    return colour_at


def crate_lid(tint: RarityTint) -> Image.Image:
    return outlined(CRATE_LID_SIZE, crate_lid_pixel(tint))


MARKET_DRAWN: Mapping[str, Callable[[], Image.Image]] = {
    "mat-tile": mat_tile,
    "mat-frame": mat_frame,
    "tarp-tile": tarp_tile,
    "tarp-hem": tarp_hem,
    "cage-frame": cage_frame,
    "cage-bars": cage_bars,
    "cage-sign": cage_sign,
    "price-tag": lambda: price_tag(PRICE_TAG),
    "price-tag-24": lambda: price_tag(PRICE_TAG_24),
    "sale-sign": sale_sign,
    "reserve-string": reserve_string,
    "sold-out-sign": sold_out_sign,
    **{f"cloth-{rarity}": (lambda tint=tint: cloth(tint)) for rarity, tint in RARITY_TINTS.items()},
    **{name: (lambda look=look: sell_basket(look)) for name, look in BASKET_LOOKS.items()},
    "chalkboard": chalkboard,
    "money-tin": money_tin,
    "roll-rope": roll_rope,
    "roll-tassel": roll_tassel,
    "roll-tag": roll_tag,
    **{name: (lambda look=look: roll_flag(look)) for name, look in ROLL_FLAG_LOOKS.items()},
    **{name: (lambda look=look: string_lights(look)) for name, look in BULB_LOOKS.items()},
    "bubble": bubble,
    "bubble-tail": bubble_tail,
    "cage-door": cage_door,
    "fish-bowl": fish_bowl,
    **{f"crate-lid-{rarity}": (lambda tint=RARITY_TINTS[rarity]: crate_lid(tint)) for rarity in CRATE_RARITIES},
}


SHARE_HUB = (9, 16)
SHARE_LEAVES = ((23, 7), (23, 25))
SHARE_NODE_RADIUS2 = 22
SHARE_LINK_HALF2 = 2


def share_link(x: int, y: int) -> Hex | None:
    hx, hy = SHARE_HUB
    for lx, ly in SHARE_LEAVES:
        sx, sy, px, py = lx - hx, ly - hy, x - hx, y - hy
        length2 = sx * sx + sy * sy
        cross = px * sy - py * sx
        if 0 <= px * sx + py * sy <= length2 and cross * cross <= SHARE_LINK_HALF2 * length2:
            return SILVER if cross * sy * sx <= 0 else STEEL
    return None


def share_node(x: int, y: int) -> Hex | None:
    for cx, cy in (SHARE_HUB, *SHARE_LEAVES):
        dx, dy = x - cx, y - cy
        if dx * dx + dy * dy > SHARE_NODE_RADIUS2:
            continue
        if (dx, dy) in ((-2, -2), (-1, -2), (-2, -1)):
            return WHITE
        if dx + dy <= -3:
            return CYAN
        return NAVY if dx + dy >= 3 else AZURE
    return None


def share_pixel(x: int, y: int) -> Hex | None:
    return share_node(x, y) or share_link(x, y)


def icon_share() -> Image.Image:
    return outlined((ICON_PX, ICON_PX), share_pixel)


SELECT_ARROW = (
    "...LYYYYE...",
    "...LYYYYE...",
    "...LYYYYE...",
    "...LYYYYE...",
    "...LYYYYE...",
    "LLLLYYYYEEEE",
    ".LYYYYYYYYE.",
    "..LYYYYYYE..",
    "...LYYYYE...",
    "....LYYE....",
    ".....LE.....",
)
SELECT_ARROW_LEGEND: Mapping[str, Hex] = {"L": BUTTER, "Y": EMBER, "E": ORANGE}
RARITY_SYMBOL_PX = 16
RARITY_SYMBOL_24_PX = 24
RARITY_SYMBOLS: Mapping[str, tuple[str, ...]] = {
    "common": (
        "...LLLL...",
        ".LLBBBBBS.",
        ".LBBBBBBS.",
        "LBBBBBBBBS",
        "LBBBBBBBBS",
        "LBBBBBBBBS",
        "LBBBBBBBBS",
        ".BBBBBBBS.",
        ".SBBBBBSS.",
        "...SSSS...",
    ),
    "rare": (
        "....LB....",
        "...LBBS...",
        "..LBBBBS..",
        ".LBBBBBBS.",
        "LBBBBBBBBS",
        "SBBBBBBBBS",
        ".SBBBBBBS.",
        "..SBBBBS..",
        "...SBBS...",
        "....SS....",
    ),
    "epic": (
        "....LB....",
        "....LB....",
        "...LBBS...",
        "...LBBS...",
        "..LBBBBS..",
        "..LBBBBS..",
        ".LBBBBBBS.",
        ".LBBBBBBS.",
        "LBBBBBBBBS",
        "SSSSSSSSSS",
    ),
    "legendary": (
        "L....L....L",
        "LB..LBB..BS",
        "LBB.LBB.BBS",
        "LBBBBBBBBBS",
        "LBBBBBBBBBS",
        "LBLBBLBBLBS",
        "LBBBBBBBBBS",
        "SSSSSSSSSSS",
    ),
    "godly": (
        ".....LBB",
        "....LBBS",
        "...LBBS.",
        "..LBBS..",
        ".LBBBBBS",
        "LSSSBBS.",
        "...LBS..",
        "..LBS...",
        ".LBS....",
        "LS......",
    ),
    "unique": (
        "LLLLLLLLLL",
        "B........S",
        "B.LLLLLL.S",
        "B.B....S.S",
        "B.B.LL.S.S",
        "B.B.B..S.S",
        "B.B.BSSS.S",
        "B.B......S",
        "B.BSSSSSSS",
        "B.........",
    ),
}


def twice_the_size(art: tuple[str, ...]) -> tuple[str, ...]:
    return tuple("".join(cell * 2 for cell in row) for row in art for _ in range(2))


def rarity_symbol(rarity: str, size: int, art: tuple[str, ...]) -> Image.Image:
    tint = RARITY_TINTS[rarity]
    return outlined_icon(size, art, {"L": tint.light, "B": tint.base, "S": tint.shade})


ROUND_ICON_PX = 48
HEART_LOBE_U, HEART_LOBE_V, HEART_LOBE_R = 19, 33, 21
HEART_TIP_V = 85
HEART_WIDEST_U = HEART_LOBE_U + HEART_LOBE_R
HEART_GLEAM = frozenset({(10, 10), (11, 10), (12, 10), (9, 11), (8, 12), (8, 13), (14, 9)})
CRACK_TOP_ROW = 11
CRACK_COLUMNS = (
    23, 24, 25, 26, 25, 24, 23, 22, 21, 22, 23, 24, 25, 26, 27, 26,
    25, 24, 23, 22, 23, 24, 25, 24, 23, 22, 23, 24, 24, 23, 23,
)
CRACK_BRANCHES = ((22, 22), (21, 23), (20, 23), (19, 24), (26, 28), (27, 28), (28, 29), (29, 30))
BROKEN_LEFT_SHIFT, BROKEN_RIGHT_SHIFT = (-2, 1), (2, 2)


@dataclass(frozen=True)
class HeartLook:
    gleam: Hex
    lit: Hex
    body: Hex
    dither: Hex
    shade: Hex
    deep: Hex


LIVE_HEART = HeartLook(WHITE, PEACH, BLUSH, RED, RED, CRIMSON)
DEAD_HEART = HeartLook(RED, RED, CRIMSON, PLUM, PLUM, PLUM)


def crack_path(rows: int) -> frozenset[tuple[int, int]]:
    return frozenset((column, CRACK_TOP_ROW + i) for i, column in enumerate(CRACK_COLUMNS[:rows]))


HEART_CRACKS: Mapping[str, frozenset[tuple[int, int]]] = {
    "heart-full": frozenset(),
    "heart-crack-1": crack_path(8),
    "heart-crack-2": crack_path(26)
    | frozenset((x + 1, y) for x, y in crack_path(5))
    | frozenset(CRACK_BRANCHES),
}


def in_heart(x: int, y: int) -> bool:
    u, v = abs(2 * x + 1 - ROUND_ICON_PX), 2 * y + 1
    if (u - HEART_LOBE_U) ** 2 + (v - HEART_LOBE_V) ** 2 <= HEART_LOBE_R**2:
        return True
    return HEART_LOBE_V <= v and u * (HEART_TIP_V - HEART_LOBE_V) <= HEART_WIDEST_U * (HEART_TIP_V - v)


def heart_shading(look: HeartLook, crack: frozenset[tuple[int, int]], x: int, y: int) -> Hex | None:
    if not in_heart(x, y):
        return None
    if (x, y) in crack:
        return OUTLINE
    if (x, y) in HEART_GLEAM:
        return look.gleam
    if not in_heart(x + 1, y + 1):
        return look.deep
    if not in_heart(x + 2, y + 2) or (x - 1, y) in crack:
        return look.shade
    if not in_heart(x - 1, y - 1):
        return look.lit
    if not in_heart(x + 4, y + 4) and (x + y) % 2 == 0:
        return look.dither
    return look.body


def heart(crack: frozenset[tuple[int, int]]) -> Image.Image:
    return outlined((ROUND_ICON_PX, ROUND_ICON_PX), lambda x, y: heart_shading(LIVE_HEART, crack, x, y))


def split_column(y: int) -> int | None:
    row = y - CRACK_TOP_ROW
    return CRACK_COLUMNS[row] if 0 <= row < len(CRACK_COLUMNS) else None


def in_left_half(x: int, y: int) -> bool:
    column = split_column(y)
    return x < column if column is not None else 2 * x + 1 < ROUND_ICON_PX


def in_right_half(x: int, y: int) -> bool:
    column = split_column(y)
    return x > column if column is not None else 2 * x + 1 > ROUND_ICON_PX


HEART_SPLIT = crack_path(len(CRACK_COLUMNS))


def broken_heart_pixel(x: int, y: int) -> Hex | None:
    for (dx, dy), half in ((BROKEN_LEFT_SHIFT, in_left_half), (BROKEN_RIGHT_SHIFT, in_right_half)):
        sx, sy = x - dx, y - dy
        if half(sx, sy):
            colour = heart_shading(DEAD_HEART, HEART_SPLIT, sx, sy)
            if colour is not None:
                return colour
    return None


def broken_heart() -> Image.Image:
    return outlined((ROUND_ICON_PX, ROUND_ICON_PX), broken_heart_pixel)


@dataclass(frozen=True)
class TrophyLook:
    glint: Hex
    light: Hex
    body: Hex
    shade: Hex
    edge: Hex
    wood_light: Hex
    wood: Hex
    wood_dark: Hex


GOLD_TROPHY = TrophyLook(WHITE, BUTTER, EMBER, ORANGE, RUST, SAND, COPPER, BARK)
EMPTY_TROPHY = TrophyLook(IRON_LIGHT, IRON, IRON_DARK, IRON_DARK, IRON_DARK, IRON, IRON_DARK, IRON_DARK)
TROPHY_LIP_ROWS = range(7, 10)
TROPHY_BOWL_ROWS = range(10, 28)
TROPHY_BOWL_ROUND_FROM, TROPHY_BOWL_HALF = 17, 14
TROPHY_PLATE_ROWS = range(36, 38)
TROPHY_PLINTH_ROWS = range(38, 43)
TROPHY_PLINTH_HALF, TROPHY_PLAQUE_HALF = 11, 5
TROPHY_HANDLE_CENTRE, TROPHY_HANDLE_ROW = 31, 15
TROPHY_HANDLE_INNER2, TROPHY_HANDLE_OUTER2 = 36, 144
TROPHY_GLINT = frozenset({*((x, y) for x in (13, 14) for y in range(12, 20)), (13, 21)})
TROPHY_STEM_HALVES: Mapping[int, int] = {28: 2, 29: 2, 30: 2, 31: 2, 32: 4, 33: 4, 34: 2, 35: 2}


def cup_half_width(y: int) -> int | None:
    if y in TROPHY_LIP_ROWS:
        return TROPHY_BOWL_HALF + 1
    if y in TROPHY_BOWL_ROWS:
        drop = max(0, y - TROPHY_BOWL_ROUND_FROM) * TROPHY_BOWL_HALF // (TROPHY_BOWL_ROWS.stop - TROPHY_BOWL_ROUND_FROM)
        return math.isqrt(TROPHY_BOWL_HALF**2 - drop**2)
    if y in TROPHY_PLATE_ROWS:
        return 8
    return TROPHY_STEM_HALVES.get(y)


def metal_tone(look: TrophyLook, u: int, half: int) -> Hex:
    t = u * 8 // (2 * half)
    if t < -6:
        return look.body
    if t < -3:
        return look.light
    if t < 3:
        return look.body
    return look.shade if t < 6 else look.edge


def trophy_pixel(look: TrophyLook) -> ColourAt:
    def colour_at(x: int, y: int) -> Hex | None:
        u = 2 * x + 1 - ROUND_ICON_PX
        d = abs(u)
        half = cup_half_width(y)
        if half is not None and d < 2 * half:
            if (x, y) in TROPHY_GLINT:
                return look.glint
            if y == TROPHY_LIP_ROWS.start or y == TROPHY_PLATE_ROWS.start:
                return look.light
            if y == TROPHY_LIP_ROWS.stop - 1 or y == TROPHY_PLATE_ROWS.stop - 1:
                return look.shade
            return metal_tone(look, u, half)
        if y in TROPHY_PLINTH_ROWS and d < 2 * TROPHY_PLINTH_HALF:
            if y == TROPHY_PLINTH_ROWS.start:
                return look.wood_light
            if y == TROPHY_PLINTH_ROWS.stop - 1:
                return look.wood_dark
            if d < 2 * TROPHY_PLAQUE_HALF:
                return look.shade if y == TROPHY_PLINTH_ROWS.stop - 2 else look.body
            return look.wood_dark if (x + 3 * y) % 11 == 0 or u * 8 >= 5 * 2 * TROPHY_PLINTH_HALF else look.wood
        ring2 = (d - TROPHY_HANDLE_CENTRE) ** 2 + (2 * (y - TROPHY_HANDLE_ROW)) ** 2
        if TROPHY_HANDLE_INNER2 < ring2 <= TROPHY_HANDLE_OUTER2:
            if y < TROPHY_HANDLE_ROW - 1:
                return look.light
            return look.body if y <= TROPHY_HANDLE_ROW + 1 else look.shade
        return None

    return colour_at


def trophy(look: TrophyLook) -> Image.Image:
    return outlined((ROUND_ICON_PX, ROUND_ICON_PX), trophy_pixel(look))


def round_banner(tint: RibbonTint) -> Image.Image:
    return paint(ROUND_BANNER.size, ribbon_pixel(ROUND_BANNER, tint))


ROUND_BANNER = RibbonShape((240, 64), 6, 51, 18, 16, 63, 42, 39, 12)
ROUND_BANNER_TINTS: Mapping[str, RibbonTint] = {
    "banner-win": RibbonTint(LIME, BUTTER, EMBER, LEAF, PINE, EMBER, COPPER, PINE, SLATE),
    "banner-lose": RED_RIBBON,
    "banner-draw": RibbonTint(STEEL, SILVER, STEEL, IRON_LIGHT, IRON, SILVER, STEEL, IRON, IRON_DARK),
}


ROUND_DRAWN: Mapping[str, Callable[[], Image.Image]] = {
    **{name: (lambda crack=crack: heart(crack)) for name, crack in HEART_CRACKS.items()},
    "heart-broken": broken_heart,
    "trophy-empty": lambda: trophy(EMPTY_TROPHY),
    "trophy-full": lambda: trophy(GOLD_TROPHY),
    **{name: (lambda tint=tint: round_banner(tint)) for name, tint in ROUND_BANNER_TINTS.items()},
}


DRAWN: Mapping[str, Callable[[], Image.Image]] = {
    "page-bg-tile": page_bg_tile,
    "frame-wood": frame_wood,
    "frame-parchment": frame_parchment,
    "frame-tooltip": frame_tooltip,
    "frame-well": frame_well,
    "ribbon-banner": ribbon_banner,
    **{name: (lambda tint=tint: pocket_tile(tint)) for name, tint in {**POCKET_TINTS, **DARK_POCKET_TINTS}.items()},
    **{name: (lambda tint=tint: pocket_patch_atlas(tint)) for name, tint in POCKET_PATCH_TINTS.items()},
    "bag-flap": bag_flap,
    "cell-locked": cell_locked,
    **{
        f"btn-{name}-{state.value}": (lambda m=m, state=state: button(m, state))
        for name, m in BUTTON_MATERIALS.items()
        for state in ButtonState
    },
    "btn-disabled": lambda: paint_button(DISABLED_MATERIAL, pressed=False),
    "icon-gold": lambda: outlined_icon(16, GOLD_COIN, GOLD_LEGEND),
    "icon-heart": lambda: outlined_icon(16, HEART, HEART_LEGEND),
    "icon-trophy": lambda: outlined_icon(16, TROPHY, TROPHY_LEGEND),
    "icon-craft": lambda: outlined_icon(32, HAMMER_AND_ANVIL, CRAFT_LEGEND),
    "icon-share": icon_share,
    "icon-sfx-on": lambda: outlined_icon(16, speaker_with(SOUND_WAVES), SFX_LEGEND),
    "icon-sfx-off": lambda: outlined_icon(16, speaker_with(MUTE_CROSS), SFX_LEGEND),
    **{
        f"rarity-{rarity}": (lambda rarity=rarity, art=art: rarity_symbol(rarity, RARITY_SYMBOL_PX, art))
        for rarity, art in RARITY_SYMBOLS.items()
    },
    **{
        f"rarity-{rarity}-24": (
            lambda rarity=rarity, art=art: rarity_symbol(rarity, RARITY_SYMBOL_24_PX, twice_the_size(art))
        )
        for rarity, art in RARITY_SYMBOLS.items()
    },
    "select-arrow": lambda: outlined_icon(16, SELECT_ARROW, SELECT_ARROW_LEGEND),
    "fx-projectile": lambda: outlined_icon(16, PROJECTILE, FX_LEGEND),
    "fx-impact": lambda: outlined_icon(32, IMPACT_SPARK, FX_LEGEND),
    "cursor-default": lambda: pixel_art(CURSOR_PX, ARROW, ARROW_LEGEND, (0, 0)),
    "cursor-grab": lambda: pixel_art(CURSOR_PX, GRABBING_PAW, PAW_LEGEND, GRAB_ORIGIN),
    **{f"market/{name}": draw for name, draw in MARKET_DRAWN.items()},
    **{f"round/{name}": draw for name, draw in ROUND_DRAWN.items()},
    **{f"title/{name}": draw for name, draw in TITLE_DRAWN.items()},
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

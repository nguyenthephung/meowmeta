"""Build frontend/public/assets/ui/: draw the UI chrome, icons and battle FX pixel by pixel in Endesga 32,
and fit the 7Soul1 CC0 icons listed in its LICENSES.md.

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
WHITE: Hex = "ffffff"
RUST: Hex = "be4a2f"
TERRACOTTA: Hex = "d77643"
ORANGE: Hex = "f77622"
GRAPE: Hex = "68386c"
MAGENTA: Hex = "b55088"
NAVY: Hex = "124e89"
AZURE: Hex = "0099db"
CYAN: Hex = "2ce8f5"

WAVE = (0, 0, 1, 1, 1, 1, 0, 0, 0, 0, -1, -1, -1, -1, 0, 0)
RIVET = (".EC.", "EHEC", "CECB", ".CB.")
RIVET_COLOURS: Mapping[str, Hex] = {"H": BUTTER, "E": EMBER, "C": COPPER, "B": PLUM}


@dataclass(frozen=True)
class PocketTint:
    bevel: Hex
    stitch: Hex


POCKET_TINTS: Mapping[str, PocketTint] = {
    "pocket-tile": PocketTint(bevel=COPPER, stitch=RUST),
    "pocket-tile-CHAOS": PocketTint(bevel=RED, stitch=CRIMSON),
    "pocket-tile-RICH": PocketTint(bevel=EMBER, stitch=TERRACOTTA),
    "pocket-tile-EMO": PocketTint(bevel=MAGENTA, stitch=GRAPE),
    "pocket-tile-TECH": PocketTint(bevel=AZURE, stitch=NAVY),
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
                return tint.stitch if (along - 6) % 6 < 4 else BARK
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
    "wood": ButtonMaterial(PLUM, BARK, COPPER, SAND, PARCHMENT, BARK, SAND, GOLD_RIVET, planked_wood),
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


def card_rim(tint: RarityTint) -> Rim:
    def rim(edge: Edge, depth: int, along: int) -> Hex | None:
        s = along % 16
        match depth:
            case 0 | 7:
                return OUTLINE
            case 1:
                return tint.light if edge.lit else tint.base
            case 3 if s % 8 == 0:
                return tint.light
            case 4 if s % 8 == 4:
                return tint.shade
            case 2 | 3 | 4 | 5:
                return tint.base
            case 6:
                return tint.shade
            case 8:
                return OUTLINE if edge.lit else IRON
            case _:
                return None

    return rim


def card_middle(x: int, y: int) -> Hex:
    speck = noise(x % 16, y % 16, 111)
    if speck < 18:
        return IRON
    if speck > 246:
        return OUTLINE
    return IRON_DARK


def card(tint: RarityTint) -> Image.Image:
    gem = {"H": WHITE, "E": tint.light, "C": tint.base, "B": tint.shade}
    return nine_slice(16, card_rim(tint), card_middle, rivets(48, 2, gem))


@dataclass(frozen=True)
class SellZoneLook:
    light: Hex
    base: Hex
    dark: Hex
    stitch: Hex
    floor: Hex
    hatch: Hex
    rivet: Mapping[str, Hex]


SELL_ZONE_LOOKS: Mapping[str, SellZoneLook] = {
    "sell-zone": SellZoneLook(STEEL, IRON_LIGHT, IRON, TAN, IRON_DARK, OUTLINE, STEEL_RIVET),
    "sell-zone-active": SellZoneLook(BUTTER, EMBER, RUST, BUTTER, PLUM, CRIMSON, GOLD_RIVET),
}


def sell_zone(look: SellZoneLook) -> Image.Image:
    def rim(edge: Edge, depth: int, along: int) -> Hex | None:
        s, lit = along % 16, edge.lit
        match depth:
            case 0 | 5:
                return OUTLINE
            case 1:
                return look.light if lit else look.dark
            case 2 | 3:
                return look.dark if noise(s, depth, list(Edge).index(edge) + 121) < 30 else look.base
            case 4:
                return look.dark if lit else look.light
            case 6 if s % 8 < 5:
                return look.stitch
            case _:
                return None

    def middle(x: int, y: int) -> Hex:
        return look.hatch if (x + y) % 8 == 0 else look.floor

    return nine_slice(16, rim, middle, rivets(48, 2, look.rivet))


BADGE_SIZE = (56, 16)
BADGE_TOP, BADGE_BOTTOM = 2, 13


def in_badge(x: int, y: int) -> bool:
    if not (BADGE_TOP <= y <= BADGE_BOTTOM and 0 <= x < BADGE_SIZE[0]):
        return False
    notch = max(0, 3 - abs(2 * y - BADGE_TOP - BADGE_BOTTOM) // 2)
    return min(x, BADGE_SIZE[0] - 1 - x) >= notch


def badge_pixel(x: int, y: int) -> Hex | None:
    if not in_badge(x, y):
        return None
    if not all(in_badge(nx, ny) for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))):
        return OUTLINE
    band_row, inset = y - BADGE_TOP, min(x, BADGE_SIZE[0] - 1 - x)
    if band_row == 1:
        return BLUSH
    if band_row == BADGE_BOTTOM - BADGE_TOP - 1:
        return CRIMSON
    if band_row in (2, 9) and inset >= 5 and x % 4 < 2:
        return EMBER
    if (x - 2 * y) % 24 in (0, 1):
        return BLUSH
    return RED


def badge_sale() -> Image.Image:
    return paint(BADGE_SIZE, badge_pixel)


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

DRAWN: Mapping[str, Callable[[], Image.Image]] = {
    "page-bg-tile": page_bg_tile,
    "frame-wood": frame_wood,
    "frame-parchment": frame_parchment,
    "frame-well": frame_well,
    "ribbon-banner": ribbon_banner,
    **{name: (lambda tint=tint: pocket_tile(tint)) for name, tint in POCKET_TINTS.items()},
    "cell-locked": cell_locked,
    **{
        f"btn-{name}-{state.value}": (lambda m=m, state=state: button(m, state))
        for name, m in BUTTON_MATERIALS.items()
        for state in ButtonState
    },
    "btn-disabled": lambda: paint_button(DISABLED_MATERIAL, pressed=False),
    **{f"card-{rarity}": (lambda tint=tint: card(tint)) for rarity, tint in RARITY_TINTS.items()},
    "badge-sale": badge_sale,
    **{name: (lambda look=look: sell_zone(look)) for name, look in SELL_ZONE_LOOKS.items()},
    "icon-gold": lambda: outlined_icon(16, GOLD_COIN, GOLD_LEGEND),
    "icon-heart": lambda: outlined_icon(16, HEART, HEART_LEGEND),
    "icon-trophy": lambda: outlined_icon(16, TROPHY, TROPHY_LEGEND),
    "icon-craft": lambda: outlined_icon(32, HAMMER_AND_ANVIL, CRAFT_LEGEND),
    "fx-projectile": lambda: outlined_icon(16, PROJECTILE, FX_LEGEND),
    "fx-impact": lambda: outlined_icon(32, IMPACT_SPARK, FX_LEGEND),
    "cursor-default": lambda: pixel_art(CURSOR_PX, ARROW, ARROW_LEGEND, (0, 0)),
    "cursor-grab": lambda: pixel_art(CURSOR_PX, GRABBING_PAW, PAW_LEGEND, GRAB_ORIGIN),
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

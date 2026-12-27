from __future__ import annotations

import enum
import re
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

import pytest
from PIL import Image

import build_ui_kit
import pixelize
import validate_catalog

UI_DIR = build_ui_kit.OUT_DIR
PALETTE = set(pixelize.ENDESGA_32)
Pixel = tuple[int, int, int, int]
Rgb = tuple[int, int, int]
OUTLINE: Rgb = (0x18, 0x14, 0x25)
STYLES_CSS = build_ui_kit.REPO_ROOT / "frontend" / "src" / "styles.css"


class Fill(enum.Enum):
    OPAQUE = "opaque"
    FRAMED = "transparent outside the border, opaque middle"
    TRANSPARENT = "transparent"


class Source(enum.Enum):
    USER = "vẽ riêng cho MeowMeta, thuộc quyền của user"
    CODE = "vẽ bằng `tools/build_ui_kit.py`, thuộc MeowMeta"


@dataclass(frozen=True)
class NineSlice:
    border: int


@dataclass(frozen=True)
class ThreeSlice:
    left: int
    middle: int
    right: int
    text_rows: range


@dataclass(frozen=True)
class Seamless:
    pass


Slicing = NineSlice | ThreeSlice | Seamless | None


@dataclass(frozen=True)
class Asset:
    path: str
    size: tuple[int, int]
    fill: Fill
    slicing: Slicing
    source: Source


CLASS_POCKETS = ("CHAOS", "RICH", "EMO", "TECH")

T1_MANIFEST: tuple[Asset, ...] = (
    Asset("shop-bg.png", (1280, 720), Fill.OPAQUE, None, Source.USER),
    Asset("arena-bg.png", (1280, 720), Fill.OPAQUE, None, Source.USER),
    Asset("page-bg-tile.png", (64, 64), Fill.OPAQUE, Seamless(), Source.CODE),
    Asset("frame-wood.png", (48, 48), Fill.FRAMED, NineSlice(16), Source.CODE),
    Asset("frame-parchment.png", (48, 48), Fill.FRAMED, NineSlice(16), Source.CODE),
    Asset("frame-well.png", (24, 24), Fill.FRAMED, NineSlice(8), Source.CODE),
    Asset("ribbon-banner.png", (160, 40), Fill.TRANSPARENT, ThreeSlice(48, 64, 48, range(10, 31)), Source.CODE),
    Asset("pocket-tile.png", (64, 64), Fill.OPAQUE, None, Source.CODE),
    *(Asset(f"pocket-tile-{code}.png", (64, 64), Fill.OPAQUE, None, Source.CODE) for code in CLASS_POCKETS),
    Asset("cell-locked.png", (64, 64), Fill.OPAQUE, Seamless(), Source.CODE),
)

BUTTON_SETS = ("fight", "gold", "wood", "blue")
BUTTON_STATES = ("idle", "hover", "pressed")
RARITIES = ("common", "rare", "epic", "legendary", "godly", "unique")
OUTLINED_ICONS = ("icon-gold.png", "icon-heart.png", "icon-trophy.png", "icon-craft.png")
FX_SPRITES = ("fx-projectile.png", "fx-impact.png")


def framed_48(path: str) -> Asset:
    return Asset(path, (48, 48), Fill.FRAMED, NineSlice(16), Source.CODE)


T2_MANIFEST: tuple[Asset, ...] = (
    *(framed_48(f"btn-{button}-{state}.png") for button in BUTTON_SETS for state in BUTTON_STATES),
    framed_48("btn-disabled.png"),
    *(framed_48(f"card-{rarity}.png") for rarity in RARITIES),
    Asset("badge-sale.png", (56, 16), Fill.TRANSPARENT, None, Source.CODE),
    framed_48("sell-zone.png"),
    framed_48("sell-zone-active.png"),
    Asset("icon-gold.png", (16, 16), Fill.TRANSPARENT, None, Source.CODE),
    Asset("icon-heart.png", (16, 16), Fill.TRANSPARENT, None, Source.CODE),
    Asset("icon-trophy.png", (16, 16), Fill.TRANSPARENT, None, Source.CODE),
    Asset("icon-craft.png", (32, 32), Fill.TRANSPARENT, None, Source.CODE),
)
T3B_MANIFEST: tuple[Asset, ...] = (
    Asset(FX_SPRITES[0], (16, 16), Fill.TRANSPARENT, None, Source.CODE),
    Asset(FX_SPRITES[1], (32, 32), Fill.TRANSPARENT, None, Source.CODE),
)
CURSORS = ("cursor-default.png", "cursor-grab.png")
POLISH_MANIFEST: tuple[Asset, ...] = tuple(
    Asset(path, (32, 32), Fill.TRANSPARENT, None, Source.CODE) for path in CURSORS
)
MANIFEST = (*T1_MANIFEST, *T2_MANIFEST, *T3B_MANIFEST, *POLISH_MANIFEST)
CODE_DRAWN = tuple(asset for asset in MANIFEST if asset.source is Source.CODE)

BRIGHTNESS_RAMPS: tuple[tuple[str, ...], ...] = (
    ("262b44", "3a4466", "5a6988", "8b9bb4", "c0cbdc", "ffffff"),
    ("193c3e", "124e89", "0099db", "2ce8f5", "ffffff"),
    ("265c42", "3e8948", "63c74d"),
    ("a22633", "e43b44", "f6757a", "e8b796", "ead4aa", "ffffff"),
    ("be4a2f", "f77622", "feae34", "fee761", "ffffff"),
    ("3e2731", "733e39", "b86f50", "e4a672", "ead4aa"),
    ("d77643", "e4a672"),
    ("c28569", "e8b796"),
    ("68386c", "b55088", "f6757a"),
)


def by_kind(*kinds: type) -> list[Asset]:
    return [asset for asset in MANIFEST if isinstance(asset.slicing, kinds)]


def named(path: str) -> Asset:
    return next(asset for asset in MANIFEST if asset.path == path)


def load(asset: Asset) -> Image.Image:
    path = UI_DIR / asset.path
    assert path.is_file(), f"missing {path}"
    with Image.open(path) as image:
        return image.convert("RGBA")


def alphas(image: Image.Image) -> set[int]:
    return set(image.getchannel("A").getdata())


def column(image: Image.Image, x: int, rows: range) -> list[Pixel]:
    return [image.getpixel((x, y)) for y in rows]


def row(image: Image.Image, y: int, columns: range) -> list[Pixel]:
    return [image.getpixel((x, y)) for x in columns]


def line_distance(a: list[Pixel], b: list[Pixel]) -> int:
    return sum(abs(p - q) for pa, pb in zip(a, b, strict=True) for p, q in zip(pa, pb, strict=True))


def wrap_is_no_seam(image: Image.Image) -> bool:
    width, height = image.size
    columns = [column(image, x, range(height)) for x in range(width)]
    rows = [row(image, y, range(width)) for y in range(height)]
    for lines in (columns, rows):
        interior = max(line_distance(lines[i], lines[i + 1]) for i in range(len(lines) - 1))
        if line_distance(lines[-1], lines[0]) > interior:
            return False
    return True


def status_types() -> list[str]:
    common = validate_catalog.load_json(validate_catalog.SCHEMA_DIR / "common.schema.json")
    return common["$defs"]["StatusType"]["enum"]


@pytest.mark.parametrize("path", sorted(UI_DIR.rglob("*.png")), ids=lambda path: path.name)
def test_every_ui_pixel_is_endesga_32(path: Path) -> None:
    with Image.open(path) as image:
        rgba = image.convert("RGBA")
    stray = {pixel[:3] for pixel in rgba.getdata() if pixel[3] > 0} - PALETTE
    assert not stray, f"{path.name}: colours outside Endesga 32: {sorted(stray)[:5]}"


@pytest.mark.parametrize("status", status_types())
def test_every_status_has_a_32px_icon(status: str) -> None:
    path = UI_DIR / "status" / f"{status}.png"
    assert path.is_file(), f"missing {path}"
    with Image.open(path) as image:
        assert image.size == (32, 32)


def test_build_maps_every_status() -> None:
    assert set(build_ui_kit.STATUS_ICONS) == set(status_types())


@pytest.mark.parametrize("asset", MANIFEST, ids=lambda asset: asset.path)
def test_asset_is_rgba_png_of_manifest_size(asset: Asset) -> None:
    path = UI_DIR / asset.path
    assert path.is_file(), f"missing {path}"
    with Image.open(path) as image:
        assert image.format == "PNG"
        assert image.size == asset.size


@pytest.mark.parametrize("asset", MANIFEST, ids=lambda asset: asset.path)
def test_asset_alpha_is_0_or_255(asset: Asset) -> None:
    assert alphas(load(asset)) <= {0, 255}


@pytest.mark.parametrize("asset", MANIFEST, ids=lambda asset: asset.path)
def test_asset_matches_its_fill(asset: Asset) -> None:
    image = load(asset)
    match asset.fill:
        case Fill.OPAQUE:
            assert alphas(image) == {255}
        case Fill.TRANSPARENT:
            assert 0 in alphas(image)
        case Fill.FRAMED:
            assert isinstance(asset.slicing, NineSlice)
            border = asset.slicing.border
            middle = image.crop((border, border, image.width - border, image.height - border))
            assert alphas(middle) == {255}
            assert 0 in alphas(image)


@pytest.mark.parametrize("asset", by_kind(NineSlice), ids=lambda asset: asset.path)
def test_nine_slice_edges_repeat_seamlessly(asset: Asset) -> None:
    image = load(asset)
    assert isinstance(asset.slicing, NineSlice)
    b = asset.slicing.border
    assert image.size == (3 * b, 3 * b)
    bands = [*range(0, b), *range(2 * b, 3 * b)]
    for y in bands:
        assert image.getpixel((b - 1, y)) == image.getpixel((2 * b - 1, y)), f"top/bottom edge seam at row {y}"
        assert image.getpixel((2 * b, y)) == image.getpixel((b, y)), f"top/bottom edge seam at row {y}"
    for x in bands:
        assert image.getpixel((x, b - 1)) == image.getpixel((x, 2 * b - 1)), f"left/right edge seam at column {x}"
        assert image.getpixel((x, 2 * b)) == image.getpixel((x, b)), f"left/right edge seam at column {x}"
    assert wrap_is_no_seam(image.crop((b, b, 2 * b, 2 * b))), "middle does not tile"


@pytest.mark.parametrize("asset", by_kind(ThreeSlice), ids=lambda asset: asset.path)
def test_three_slice_middle_repeats_seamlessly(asset: Asset) -> None:
    image = load(asset)
    assert isinstance(asset.slicing, ThreeSlice)
    left, middle, right = asset.slicing.left, asset.slicing.middle, asset.slicing.right
    assert image.width == left + middle + right
    end = left + middle
    rows = range(image.height)
    assert column(image, left - 1, rows) == column(image, end - 1, rows)
    assert column(image, end, rows) == column(image, left, rows)
    text_band = image.crop((left, asset.slicing.text_rows.start, end, asset.slicing.text_rows.stop))
    assert alphas(text_band) == {255}


@pytest.mark.parametrize("asset", by_kind(Seamless), ids=lambda asset: asset.path)
def test_seamless_tile_wraps_without_seam(asset: Asset) -> None:
    assert wrap_is_no_seam(load(asset))


def test_seam_check_rejects_a_gradient() -> None:
    gradient = Image.new("RGBA", (8, 8))
    for x in range(8):
        for y in range(8):
            gradient.putpixel((x, y), (x * 30, 0, 0, 255))
    assert not wrap_is_no_seam(gradient)


@pytest.mark.parametrize("code", CLASS_POCKETS)
def test_class_pocket_tint_survives_half_scale(code: str) -> None:
    image = load(named(f"pocket-tile-{code}.png"))
    tint = build_ui_kit.POCKET_TINTS[f"pocket-tile-{code}"]
    for phase in (0, 1):
        sampled = {image.getpixel((x, y))[:3] for x in range(phase, 64, 2) for y in range(phase, 64, 2)}
        assert build_ui_kit.hex_rgb(tint.bevel) in sampled
        assert build_ui_kit.hex_rgb(tint.stitch) in sampled


def test_pocket_tints_are_distinct() -> None:
    colours = [colour for tint in build_ui_kit.POCKET_TINTS.values() for colour in (tint.bevel, tint.stitch)]
    assert len(colours) == len(set(colours))


def test_build_draws_exactly_the_code_drawn_files() -> None:
    assert {f"{name}.png" for name in build_ui_kit.DRAWN} == {asset.path for asset in CODE_DRAWN}


@pytest.fixture(scope="module")
def rebuilt(tmp_path_factory: pytest.TempPathFactory) -> Path:
    out = tmp_path_factory.mktemp("ui")
    build_ui_kit.save(build_ui_kit.draw_all(), out)
    return out


@pytest.mark.parametrize("asset", CODE_DRAWN, ids=lambda asset: asset.path)
def test_rebuild_is_byte_identical(asset: Asset, rebuilt: Path) -> None:
    assert (rebuilt / asset.path).read_bytes() == (UI_DIR / asset.path).read_bytes()


def licence_lines() -> list[str]:
    return (UI_DIR / "LICENSES.md").read_text(encoding="utf-8").splitlines()


@pytest.mark.parametrize("path", sorted(UI_DIR.rglob("*.png")), ids=lambda path: path.name)
def test_every_ui_asset_is_licensed(path: Path) -> None:
    name = f"`{path.relative_to(UI_DIR).as_posix()}`"
    assert any(name in line for line in licence_lines()), f"{name} has no line in LICENSES.md"


@pytest.mark.parametrize("asset", MANIFEST, ids=lambda asset: asset.path)
def test_licence_line_names_its_source(asset: Asset) -> None:
    lines = [line for line in licence_lines() if f"`{asset.path}`" in line]
    assert any(asset.source.value in line for line in lines), f"{asset.path}: no line says {asset.source.value!r}"


def test_licences_no_longer_cite_kenney() -> None:
    assert not [line for line in licence_lines() if "Kenney" in line]


def rgb(code: str) -> Rgb:
    return int(code[0:2], 16), int(code[2:4], 16), int(code[4:6], 16)


def luminance(colour: Rgb) -> int:
    return 299 * colour[0] + 587 * colour[1] + 114 * colour[2]


def one_step_brighter() -> dict[Rgb, Rgb]:
    steps: dict[Rgb, Rgb] = {}
    for ramp in BRIGHTNESS_RAMPS:
        for dark, light in zip(ramp, ramp[1:]):
            assert steps.setdefault(rgb(dark), rgb(light)) == rgb(light), f"{dark} steps to two colours"
    return steps


def test_brightness_ramps_are_endesga_32_and_get_brighter() -> None:
    for ramp in BRIGHTNESS_RAMPS:
        colours = [rgb(code) for code in ramp]
        assert set(colours) <= PALETTE
        assert [luminance(c) for c in colours] == sorted({luminance(c) for c in colours})
    one_step_brighter()


@pytest.mark.parametrize("button", BUTTON_SETS)
def test_hover_is_one_palette_step_brighter_than_idle(button: str) -> None:
    idle = load(named(f"btn-{button}-idle.png"))
    hover = load(named(f"btn-{button}-hover.png"))
    steps = one_step_brighter()
    for y in range(idle.height):
        for x in range(idle.width):
            before, after = idle.getpixel((x, y)), hover.getpixel((x, y))
            assert before[3] == after[3], f"alpha differs at {(x, y)}"
            if before[3] == 0:
                continue
            expected = before[:3] if before[:3] == OUTLINE else steps.get(before[:3])
            assert after[:3] == expected, f"{(x, y)}: idle {before[:3]} -> hover {after[:3]}, want {expected}"


def opaque_rows(image: Image.Image, x: int) -> list[int]:
    return [y for y in range(image.height) if image.getpixel((x, y))[3] == 255]


def face_colour(image: Image.Image, border: int) -> Rgb:
    middle = image.crop((border, border, image.width - border, image.height - border))
    return Counter(pixel[:3] for pixel in middle.getdata()).most_common(1)[0][0]


def top_highlight_rows(image: Image.Image, x: int, face: Rgb) -> int:
    y = opaque_rows(image, x)[0] + 1
    count = 0
    while luminance(image.getpixel((x, y + count))[:3]) > luminance(face):
        count += 1
    return count


@pytest.mark.parametrize("button", BUTTON_SETS)
def test_pressed_face_sits_2px_lower_with_a_thinner_top_highlight(button: str) -> None:
    idle = load(named(f"btn-{button}-idle.png"))
    pressed = load(named(f"btn-{button}-pressed.png"))
    edge_columns = range(16, 32)
    for x in edge_columns:
        idle_rows, pressed_rows = opaque_rows(idle, x), opaque_rows(pressed, x)
        assert pressed_rows[0] == idle_rows[0] + 2, f"column {x}: face top not 2px lower"
        assert pressed_rows[-1] == idle_rows[-1], f"column {x}: button bottom moved"
    face = face_colour(idle, 16)
    assert face_colour(pressed, 16) == face
    idle_glow = Counter(top_highlight_rows(idle, x, face) for x in edge_columns).most_common(1)[0][0]
    pressed_glow = Counter(top_highlight_rows(pressed, x, face) for x in edge_columns).most_common(1)[0][0]
    assert 0 < pressed_glow < idle_glow


def rarity_tokens() -> dict[str, Rgb]:
    css = STYLES_CSS.read_text(encoding="utf-8")
    return {name: rgb(code) for name, code in re.findall(r"--color-rarity-(\w+):\s*#([0-9a-fA-F]{6});", css)}


@pytest.mark.parametrize("rarity", RARITIES)
def test_card_border_is_its_rarity_token(rarity: str) -> None:
    token = rarity_tokens()[rarity]
    assert token in PALETTE, f"--color-rarity-{rarity} is not Endesga 32"
    image = load(named(f"card-{rarity}.png"))
    size = image.width
    outer_ring = Counter(
        image.getpixel((x, y))[:3]
        for y in range(size)
        for x in range(size)
        if min(x, y, size - 1 - x, size - 1 - y) < 8 and image.getpixel((x, y))[3] == 255
    )
    assert outer_ring.most_common(1)[0][0] == token


@pytest.mark.parametrize("path", (*OUTLINED_ICONS, *FX_SPRITES, *CURSORS))
def test_icon_has_a_1px_dark_outline(path: str) -> None:
    image = load(named(path))
    width, height = image.size

    def opaque(x: int, y: int) -> bool:
        return 0 <= x < width and 0 <= y < height and image.getpixel((x, y))[3] == 255

    def touches(x: int, y: int, test: Callable[[int, int], bool]) -> bool:
        return any(test(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))

    filled = [(x, y) for y in range(height) for x in range(width) if opaque(x, y)]
    rim = {p for p in filled if touches(*p, lambda x, y: not opaque(x, y))}
    assert rim and all(image.getpixel(p)[:3] == OUTLINE for p in rim), "edge pixels are not the dark outline"
    inner_ring = [p for p in filled if p not in rim and touches(*p, lambda x, y: (x, y) in rim)]
    assert sum(image.getpixel(p)[:3] == OUTLINE for p in inner_ring) * 2 < len(inner_ring), "outline thicker than 1px"
    inside = {image.getpixel(p)[:3] for p in filled if p not in rim} - {OUTLINE}
    assert len(inside) >= 3, "icon is flat-filled"


TAVERN_DARK_BROWNS: frozenset[Rgb] = frozenset(rgb(code) for code in ("181425", "3e2731", "733e39"))
ONE_DARK_RAMP_STEP_LUMA = 32_000
STITCH_MAX_LUMA_DELTA = 64_000


def test_locked_cell_is_low_contrast_dark_wood() -> None:
    colours = {pixel[:3] for pixel in load(named("cell-locked.png")).getdata()}
    assert colours <= TAVERN_DARK_BROWNS, f"not tavern dark browns: {sorted(colours - TAVERN_DARK_BROWNS)}"
    assert len(colours) >= 2, "flat fill, no wood grain"
    lumas = [luminance(colour) for colour in colours]
    assert max(lumas) - min(lumas) <= ONE_DARK_RAMP_STEP_LUMA


def stitch_band(image: Image.Image) -> list[Pixel]:
    along, near, far = range(16, 48), (6, 7), (56, 57)
    bands = [row(image, y, along) for y in (*near, *far)] + [column(image, x, along) for x in (*near, *far)]
    return [pixel for band in bands for pixel in band]


@pytest.mark.parametrize("name", build_ui_kit.POCKET_TINTS)
def test_pocket_stitching_stays_close_to_the_leather(name: str) -> None:
    image = load(named(f"{name}.png"))
    leather = luminance(face_colour(image, 16))
    worst = max(abs(luminance(pixel[:3]) - leather) for pixel in stitch_band(image))
    assert worst <= STITCH_MAX_LUMA_DELTA, f"stitch band luma {worst} from leather {leather}"


def test_cursor_hotspots() -> None:
    assert build_ui_kit.CURSOR_HOTSPOTS == {"cursor-default": (0, 0), "cursor-grab": (15, 18)}


def test_default_cursor_hotspot_is_the_arrow_tip() -> None:
    image = load(named("cursor-default.png"))
    tip = min((y, x) for y in range(image.height) for x in range(image.width) if image.getpixel((x, y))[3] == 255)
    assert (tip[1], tip[0]) == build_ui_kit.CURSOR_HOTSPOTS["cursor-default"]


def test_grab_cursor_hotspot_is_inside_the_middle_of_the_paw() -> None:
    image = load(named("cursor-grab.png"))
    x, y = build_ui_kit.CURSOR_HOTSPOTS["cursor-grab"]
    assert image.getpixel((x, y))[3] == 255
    left, top, right, bottom = image.getchannel("A").getbbox()
    assert left + (right - left) // 3 <= x < right - (right - left) // 3
    assert top + (bottom - top) // 3 <= y < bottom - (bottom - top) // 3

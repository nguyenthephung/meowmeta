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
    HOLLOW = "opaque border, transparent middle"
    TRANSPARENT = "transparent"


class Source(enum.Enum):
    USER = "vẽ riêng cho MeowMeta, thuộc quyền của user"
    CODE = "vẽ bằng `tools/build_ui_kit.py`, thuộc MeowMeta"
    GEMINI = (
        "sinh bằng Google Gemini theo yêu cầu của user, chuẩn hóa bằng `tools/pixelize.py`, user duyệt"
    )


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


@dataclass(frozen=True)
class RepeatX:
    pass


@dataclass(frozen=True)
class RepeatY:
    pass


Slicing = NineSlice | ThreeSlice | Seamless | RepeatX | RepeatY | None


@dataclass(frozen=True)
class Asset:
    path: str
    size: tuple[int, int]
    fill: Fill
    slicing: Slicing
    source: Source


CLASS_POCKETS = ("CHAOS", "RICH", "EMO", "TECH")

T1_MANIFEST: tuple[Asset, ...] = (
    Asset("shop-bg.webp", (1280, 720), Fill.OPAQUE, None, Source.USER),
    Asset("arena-bg.webp", (1280, 720), Fill.OPAQUE, None, Source.USER),
    Asset("page-bg-tile.webp", (64, 64), Fill.OPAQUE, Seamless(), Source.CODE),
    Asset("frame-wood.webp", (48, 48), Fill.FRAMED, NineSlice(16), Source.CODE),
    Asset("frame-parchment.webp", (48, 48), Fill.FRAMED, NineSlice(16), Source.CODE),
    Asset("frame-tooltip.webp", (48, 48), Fill.FRAMED, NineSlice(16), Source.CODE),
    Asset("frame-well.webp", (24, 24), Fill.FRAMED, NineSlice(8), Source.CODE),
    Asset("ribbon-banner.webp", (160, 40), Fill.TRANSPARENT, ThreeSlice(48, 64, 48, range(10, 31)), Source.CODE),
    Asset("pocket-tile.webp", (64, 64), Fill.OPAQUE, None, Source.CODE),
    *(Asset(f"pocket-tile-{code}.webp", (64, 64), Fill.OPAQUE, None, Source.CODE) for code in CLASS_POCKETS),
    Asset("bag-flap.webp", (128, 22), Fill.TRANSPARENT, None, Source.CODE),
    Asset("cell-locked.webp", (64, 64), Fill.OPAQUE, Seamless(), Source.CODE),
)

BUTTON_SETS = ("fight", "gold", "wood", "blue")
BUTTON_STATES = ("idle", "hover", "pressed")
RARITIES = ("common", "rare", "epic", "legendary", "godly", "unique")
SFX_ICONS = ("icon-sfx-on.webp", "icon-sfx-off.webp")
HEART_FRAMES = ("heart-full", "heart-crack-1", "heart-crack-2", "heart-broken")
TROPHIES = ("trophy-empty", "trophy-full")
BANNERS = ("banner-win", "banner-lose", "banner-draw")
ROUND_OUTLINED = tuple(f"round/{name}.webp" for name in (*HEART_FRAMES, *TROPHIES))
OUTLINED_ICONS = ("icon-gold.webp", "icon-heart.webp", "icon-trophy.webp", "icon-craft.webp", "icon-share.webp", *SFX_ICONS)
FX_SPRITES = ("fx-projectile.webp", "fx-impact.webp")


def framed_48(path: str) -> Asset:
    return Asset(path, (48, 48), Fill.FRAMED, NineSlice(16), Source.CODE)


T2_MANIFEST: tuple[Asset, ...] = (
    *(framed_48(f"btn-{button}-{state}.webp") for button in BUTTON_SETS for state in BUTTON_STATES),
    framed_48("btn-disabled.webp"),
    Asset("icon-gold.webp", (16, 16), Fill.TRANSPARENT, None, Source.CODE),
    Asset("icon-heart.webp", (16, 16), Fill.TRANSPARENT, None, Source.CODE),
    Asset("icon-trophy.webp", (16, 16), Fill.TRANSPARENT, None, Source.CODE),
    Asset("icon-craft.webp", (32, 32), Fill.TRANSPARENT, None, Source.CODE),
)
T3B_MANIFEST: tuple[Asset, ...] = (
    Asset(FX_SPRITES[0], (16, 16), Fill.TRANSPARENT, None, Source.CODE),
    Asset(FX_SPRITES[1], (32, 32), Fill.TRANSPARENT, None, Source.CODE),
)
CURSORS = ("cursor-default.webp", "cursor-grab.webp")
POLISH_MANIFEST: tuple[Asset, ...] = tuple(
    Asset(path, (32, 32), Fill.TRANSPARENT, None, Source.CODE) for path in CURSORS
)
SHARE_MANIFEST: tuple[Asset, ...] = (Asset("icon-share.webp", (32, 32), Fill.TRANSPARENT, None, Source.CODE),)
SFX_MANIFEST: tuple[Asset, ...] = tuple(Asset(path, (16, 16), Fill.TRANSPARENT, None, Source.CODE) for path in SFX_ICONS)
RARITY_SYMBOL_MANIFEST: tuple[Asset, ...] = tuple(
    Asset(f"rarity-{rarity}.webp", (16, 16), Fill.TRANSPARENT, None, Source.CODE) for rarity in RARITIES
)


def market(name: str, size: tuple[int, int], fill: Fill = Fill.TRANSPARENT, slicing: Slicing = None) -> Asset:
    return Asset(f"market/{name}.webp", size, fill, slicing, Source.CODE)


MARKET_T4_MANIFEST: tuple[Asset, ...] = (
    market("mat-tile", (32, 32), Fill.OPAQUE, Seamless()),
    market("mat-frame", (48, 48), Fill.FRAMED, NineSlice(16)),
    market("tarp-tile", (32, 32), Fill.OPAQUE, Seamless()),
    market("tarp-hem", (24, 32), slicing=RepeatY()),
    market("cage-frame", (48, 48), Fill.HOLLOW, NineSlice(16)),
    market("cage-bars", (16, 128), slicing=RepeatX()),
    market("cage-sign", (128, 24)),
    market("price-tag", (48, 20), slicing=ThreeSlice(12, 24, 12, range(3, 17))),
    market("sale-sign", (48, 28)),
    market("reserve-string", (24, 24)),
    market("sold-out-sign", (96, 40)),
    *(market(f"cloth-{rarity}", (128, 24)) for rarity in RARITIES),
    market("sell-basket", (176, 96)),
    market("sell-basket-active", (176, 96)),
    market("chalkboard", (48, 48), Fill.FRAMED, NineSlice(16)),
    market("money-tin", (48, 64)),
    market("roll-rope", (16, 32), slicing=RepeatY()),
    market("roll-tassel", (32, 40)),
    market("roll-tag", (64, 24), slicing=ThreeSlice(12, 40, 12, range(4, 20))),
    market("roll-flag", (120, 56)),
    market("roll-flag-hover", (120, 56)),
    market("roll-flag-pressed", (120, 56)),
    market("string-lights-off", (64, 24), slicing=RepeatX()),
    market("string-lights-on", (64, 24), slicing=RepeatX()),
    market("bubble", (24, 24), Fill.FRAMED, NineSlice(8)),
    market("bubble-tail", (16, 12)),
)
MARKET_T4B_MANIFEST: tuple[Asset, ...] = (
    market("cage-door", (48, 112)),
    market("fish-bowl", (32, 24)),
)
CRATE_RARITIES = ("epic", "legendary", "godly")
MARKET_T5_MANIFEST: tuple[Asset, ...] = tuple(market(f"crate-lid-{rarity}", (128, 136)) for rarity in CRATE_RARITIES)
SHOPKEEPER_MOODS = ("happy", "wow", "sweep", "whisper", "sad", "angry", "sleepy", "shrug")
SHOPKEEPER_IDLE = "market/shopkeeper-idle.webp"
MARKET_GEMINI_MANIFEST: tuple[Asset, ...] = (
    Asset("market/market-bg-far.webp", (1312, 736), Fill.OPAQUE, None, Source.GEMINI),
    Asset("market/market-bg-mid.webp", (1312, 736), Fill.TRANSPARENT, None, Source.GEMINI),
    *(
        Asset(f"market/shopkeeper-{mood}.webp", (192, 192), Fill.TRANSPARENT, None, Source.GEMINI)
        for mood in ("idle", *SHOPKEEPER_MOODS)
    ),
)
ROUND_MANIFEST: tuple[Asset, ...] = (
    *(Asset(path, (48, 48), Fill.TRANSPARENT, None, Source.CODE) for path in ROUND_OUTLINED),
    *(
        Asset(f"round/{name}.webp", (240, 64), Fill.TRANSPARENT, ThreeSlice(64, 112, 64, range(10, 48)), Source.CODE)
        for name in BANNERS
    ),
)
MARKET_OUTLINED = (
    "market/cage-sign.webp",
    "market/sale-sign.webp",
    "market/reserve-string.webp",
    "market/sold-out-sign.webp",
    *(f"market/cloth-{rarity}.webp" for rarity in RARITIES),
    "market/sell-basket.webp",
    "market/sell-basket-active.webp",
    "market/money-tin.webp",
    "market/roll-tassel.webp",
    "market/roll-flag.webp",
    "market/roll-flag-hover.webp",
    "market/roll-flag-pressed.webp",
    "market/cage-door.webp",
    "market/fish-bowl.webp",
    *(f"market/crate-lid-{rarity}.webp" for rarity in CRATE_RARITIES),
)
TITLE_MANIFEST: tuple[Asset, ...] = (
    Asset("title-bg.webp", (1280, 720), Fill.OPAQUE, None, Source.GEMINI),
    *(Asset(f"title/banner-{code}.webp", (132, 192), Fill.TRANSPARENT, None, Source.CODE) for code in CLASS_POCKETS),
    Asset("title/sign-arrow.webp", (144, 44), Fill.TRANSPARENT, None, Source.CODE),
    Asset("title/sign-arrow-hover.webp", (144, 44), Fill.TRANSPARENT, None, Source.CODE),
    Asset("title/logo-crown.webp", (160, 44), Fill.TRANSPARENT, None, Source.CODE),
)
TITLE_OUTLINED = (
    *(f"title/banner-{code}.webp" for code in CLASS_POCKETS),
    "title/sign-arrow.webp",
    "title/sign-arrow-hover.webp",
    "title/logo-crown.webp",
    "bag-flap.webp",
)
DARK_POCKETS = ("pocket-tile-dark.webp", *(f"pocket-tile-dark-{code}.webp" for code in CLASS_POCKETS))
W3_MANIFEST: tuple[Asset, ...] = tuple(Asset(path, (64, 64), Fill.OPAQUE, None, Source.CODE) for path in DARK_POCKETS)
W4_MANIFEST: tuple[Asset, ...] = (
    *(Asset(f"rarity-{rarity}-24.webp", (24, 24), Fill.TRANSPARENT, None, Source.CODE) for rarity in RARITIES),
    market("price-tag-24", (48, 24), slicing=ThreeSlice(12, 24, 12, range(3, 21))),
)
SELECT_ARROW = "select-arrow.webp"
W5_MANIFEST: tuple[Asset, ...] = (Asset(SELECT_ARROW, (16, 16), Fill.TRANSPARENT, None, Source.CODE),)
POCKET_PATCHES = tuple(build_ui_kit.POCKET_PATCH_TINTS)
V9_MANIFEST: tuple[Asset, ...] = tuple(
    Asset(f"{name}.webp", (256, 256), Fill.OPAQUE, None, Source.CODE) for name in POCKET_PATCHES
)

MANIFEST = (
    *T1_MANIFEST,
    *T2_MANIFEST,
    *T3B_MANIFEST,
    *POLISH_MANIFEST,
    *SHARE_MANIFEST,
    *SFX_MANIFEST,
    *RARITY_SYMBOL_MANIFEST,
    *MARKET_T4_MANIFEST,
    *MARKET_T4B_MANIFEST,
    *MARKET_T5_MANIFEST,
    *MARKET_GEMINI_MANIFEST,
    *ROUND_MANIFEST,
    *TITLE_MANIFEST,
    *W3_MANIFEST,
    *W4_MANIFEST,
    *W5_MANIFEST,
    *V9_MANIFEST,
)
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


def by_path(assets: tuple[Asset, ...] | list[Asset]) -> list[object]:
    return [pytest.param(asset, id=asset.path) for asset in assets]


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


def wrap_is_no_seam(image: Image.Image, across_x: bool = True, across_y: bool = True) -> bool:
    width, height = image.size
    columns = [column(image, x, range(height)) for x in range(width)]
    rows = [row(image, y, range(width)) for y in range(height)]
    for lines in (columns,) * across_x + (rows,) * across_y:
        interior = max(line_distance(lines[i], lines[i + 1]) for i in range(len(lines) - 1))
        if line_distance(lines[-1], lines[0]) > interior:
            return False
    return True


def status_types() -> list[str]:
    common = validate_catalog.load_json(validate_catalog.SCHEMA_DIR / "common.schema.json")
    return common["$defs"]["StatusType"]["enum"]


@pytest.mark.parametrize("path", sorted(UI_DIR.rglob("*.webp")), ids=lambda path: path.name)
def test_every_ui_pixel_is_endesga_32(path: Path) -> None:
    with Image.open(path) as image:
        rgba = image.convert("RGBA")
    stray = {pixel[:3] for pixel in rgba.getdata() if pixel[3] > 0} - PALETTE
    assert not stray, f"{path.name}: colours outside Endesga 32: {sorted(stray)[:5]}"


@pytest.mark.parametrize("status", status_types())
def test_every_status_has_a_32px_icon(status: str) -> None:
    path = UI_DIR / "status" / f"{status}.webp"
    assert path.is_file(), f"missing {path}"
    with Image.open(path) as image:
        assert image.size == (32, 32)


def test_build_maps_every_status() -> None:
    assert set(build_ui_kit.STATUS_ICONS) == set(status_types())


@pytest.mark.parametrize("asset", by_path(MANIFEST))
def test_asset_is_rgba_webp_of_manifest_size(asset: Asset) -> None:
    path = UI_DIR / asset.path
    assert path.is_file(), f"missing {path}"
    with Image.open(path) as image:
        assert image.format == "WEBP"
        assert image.size == asset.size


@pytest.mark.parametrize("asset", by_path(MANIFEST))
def test_asset_alpha_is_0_or_255(asset: Asset) -> None:
    assert alphas(load(asset)) <= {0, 255}


@pytest.mark.parametrize("asset", by_path(MANIFEST))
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
        case Fill.HOLLOW:
            assert isinstance(asset.slicing, NineSlice)
            border = asset.slicing.border
            middle = image.crop((border, border, image.width - border, image.height - border))
            assert alphas(middle) == {0}
            assert 255 in alphas(image)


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


@pytest.mark.parametrize("asset", by_kind(RepeatX), ids=lambda asset: asset.path)
def test_horizontal_strip_wraps_left_to_right(asset: Asset) -> None:
    assert wrap_is_no_seam(load(asset), across_y=False)


@pytest.mark.parametrize("asset", by_kind(RepeatY), ids=lambda asset: asset.path)
def test_vertical_strip_wraps_top_to_bottom(asset: Asset) -> None:
    assert wrap_is_no_seam(load(asset), across_x=False)


def test_seam_check_rejects_a_gradient() -> None:
    gradient = Image.new("RGBA", (8, 8))
    for x in range(8):
        for y in range(8):
            gradient.putpixel((x, y), (x * 30, 0, 0, 255))
    assert not wrap_is_no_seam(gradient)


@pytest.mark.parametrize("code", CLASS_POCKETS)
def test_class_pocket_tint_survives_half_scale(code: str) -> None:
    image = load(named(f"pocket-tile-{code}.webp"))
    tint = build_ui_kit.POCKET_TINTS[f"pocket-tile-{code}"]
    for phase in (0, 1):
        sampled = {image.getpixel((x, y))[:3] for x in range(phase, 64, 2) for y in range(phase, 64, 2)}
        assert build_ui_kit.hex_rgb(tint.bevel) in sampled
        assert build_ui_kit.hex_rgb(tint.stitch) in sampled


def test_pocket_tints_are_distinct() -> None:
    colours = [colour for tint in build_ui_kit.POCKET_TINTS.values() for colour in (tint.bevel, tint.stitch)]
    assert len(colours) == len(set(colours))


def test_build_draws_exactly_the_code_drawn_files() -> None:
    assert {f"{name}.webp" for name in build_ui_kit.DRAWN} == {asset.path for asset in CODE_DRAWN}


@pytest.fixture(scope="module")
def rebuilt(tmp_path_factory: pytest.TempPathFactory) -> Path:
    out = tmp_path_factory.mktemp("ui")
    build_ui_kit.save(build_ui_kit.draw_all(), out)
    return out


@pytest.mark.parametrize("asset", CODE_DRAWN, ids=lambda asset: asset.path)
def test_rebuild_is_byte_identical(asset: Asset, rebuilt: Path) -> None:
    fresh_path = rebuilt / Path(asset.path).with_suffix(".png")
    with Image.open(fresh_path) as fresh, Image.open(UI_DIR / asset.path) as committed:
        assert fresh.format == "PNG"
        assert committed.format == "WEBP"
        assert fresh.size == committed.size
        assert fresh.convert("RGBA").tobytes() == committed.convert("RGBA").tobytes()


AUDIO_SOURCES_HEADING = "# Audio sources"


def licence_lines() -> list[str]:
    return (UI_DIR / "LICENSES.md").read_text(encoding="utf-8").splitlines()


@pytest.mark.parametrize("path", sorted(UI_DIR.rglob("*.webp")), ids=lambda path: path.name)
def test_every_ui_asset_is_licensed(path: Path) -> None:
    name = f"`{path.relative_to(UI_DIR).as_posix()}`"
    assert any(name in line for line in licence_lines()), f"{name} has no line in LICENSES.md"


@pytest.mark.parametrize("asset", by_path(MANIFEST))
def test_licence_line_names_its_source(asset: Asset) -> None:
    lines = [line for line in licence_lines() if f"`{asset.path}`" in line]
    assert any(asset.source.value in line for line in lines), f"{asset.path}: no line says {asset.source.value!r}"


def test_ui_kit_licences_no_longer_cite_kenney() -> None:
    ui_kit_lines = licence_lines()[: licence_lines().index(AUDIO_SOURCES_HEADING)]
    assert not [line for line in ui_kit_lines if "Kenney" in line]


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
    idle = load(named(f"btn-{button}-idle.webp"))
    hover = load(named(f"btn-{button}-hover.webp"))
    steps = one_step_brighter()
    for y in range(idle.height):
        for x in range(idle.width):
            before, after = idle.getpixel((x, y)), hover.getpixel((x, y))
            assert before[3] == after[3], f"alpha differs at {(x, y)}"
            if before[3] == 0:
                continue
            expected = before[:3] if before[:3] == OUTLINE else steps.get(before[:3])
            assert after[:3] == expected, f"{(x, y)}: idle {before[:3]} -> hover {after[:3]}, want {expected}"


BUTTON_LABEL: Rgb = rgb("ead4aa")
WCAG_AA_TEXT_CONTRAST = 4.5
NINE_SLICE_BORDER_PX = 16


def relative_luminance(colour: Rgb) -> float:
    def linear(channel: int) -> float:
        c = channel / 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    r, g, b = (linear(channel) for channel in colour)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast_ratio(a: Rgb, b: Rgb) -> float:
    light, dark = sorted((relative_luminance(a), relative_luminance(b)), reverse=True)
    return (light + 0.05) / (dark + 0.05)


@pytest.mark.parametrize("state", BUTTON_STATES)
def test_wood_button_label_meets_wcag_aa_on_the_nine_slice_middle(state: str) -> None:
    face = face_colour(load(named(f"btn-wood-{state}.webp")), NINE_SLICE_BORDER_PX)
    ratio = contrast_ratio(BUTTON_LABEL, face)
    assert ratio >= WCAG_AA_TEXT_CONTRAST, f"#ead4aa on {face} is {ratio:.2f}:1"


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
    idle = load(named(f"btn-{button}-idle.webp"))
    pressed = load(named(f"btn-{button}-pressed.webp"))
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
def test_market_cloth_is_its_rarity_token(rarity: str) -> None:
    token = rarity_tokens()[rarity]
    assert token in PALETTE, f"--color-rarity-{rarity} is not Endesga 32"
    image = load(named(f"market/cloth-{rarity}.webp"))
    cloth = Counter(pixel[:3] for pixel in image.getdata() if pixel[3] == 255)
    assert cloth.most_common(1)[0][0] == token


def test_market_cloths_differ_only_in_colour() -> None:
    masks = {rarity: load(named(f"market/cloth-{rarity}.webp")).getchannel("A").tobytes() for rarity in RARITIES}
    assert len(set(masks.values())) == 1


@pytest.mark.parametrize("pair", (("sell-basket", "sell-basket-active"), ("string-lights-off", "string-lights-on")))
def test_market_state_pairs_share_one_silhouette(pair: tuple[str, str]) -> None:
    idle, active = (load(named(f"market/{name}.webp")) for name in pair)
    assert idle.getchannel("A").tobytes() == active.getchannel("A").tobytes()
    assert idle.tobytes() != active.tobytes()


def test_string_lights_on_are_brighter_than_off() -> None:
    def total_luma(name: str) -> int:
        return sum(luminance(p[:3]) for p in load(named(f"market/{name}.webp")).getdata() if p[3] == 255)

    assert total_luma("string-lights-on") > total_luma("string-lights-off")


def crate_lid(rarity: str) -> Image.Image:
    return load(named(f"market/crate-lid-{rarity}.webp"))


@pytest.mark.parametrize("rarity", CRATE_RARITIES)
def test_crate_lid_is_marked_with_its_own_rarity_token_only(rarity: str) -> None:
    tokens = rarity_tokens()
    painted = colours(crate_lid(rarity))
    assert tokens[rarity] in painted
    assert not painted & {tokens[other] for other in CRATE_RARITIES if other != rarity}


def test_crate_lids_differ_only_in_colour() -> None:
    lids = [crate_lid(rarity) for rarity in CRATE_RARITIES]
    assert len({lid.getchannel("A").tobytes() for lid in lids}) == 1
    assert len({lid.tobytes() for lid in lids}) == len(lids)


MARKET_VIEW_ORIGIN = (16, 8)
MARKET_MID_CLEAR = ((0, 232, 1280, 440), (320, 440, 960, 720))


def opaque_points(image: Image.Image, box: tuple[int, int, int, int]) -> list[tuple[int, int]]:
    left, top, right, bottom = box
    return [(x, y) for y in range(top, bottom) for x in range(left, right) if image.getpixel((x, y))[3] != 0]


def test_market_mid_layer_leaves_the_play_area_clear() -> None:
    image = load(named("market/market-bg-mid.webp"))
    view_x, view_y = MARKET_VIEW_ORIGIN
    stray = [
        (x - view_x, y - view_y)
        for left, top, right, bottom in MARKET_MID_CLEAR
        for x, y in opaque_points(image, (view_x + left, view_y + top, view_x + right, view_y + bottom))
    ]
    xs, ys = [x for x, _ in stray], [y for _, y in stray]
    assert not stray, f"{len(stray)} opaque pixels, view bbox {(min(xs), min(ys), max(xs) + 1, max(ys) + 1)}"


GEMINI_WATERMARK_RGB = (0x8B, 0x9B, 0xB4)
GEMINI_WATERMARK_CORNER = (1152, 576, 1312, 736)


@pytest.mark.parametrize("asset", by_path([named("market/market-bg-far.webp"), named("market/market-bg-mid.webp")]))
def test_market_background_has_no_gemini_watermark(asset: Asset) -> None:
    corner = load(asset).crop(GEMINI_WATERMARK_CORNER)
    assert GEMINI_WATERMARK_RGB not in colours(corner)


def colours(image: Image.Image) -> set[Rgb]:
    return {pixel[:3] for pixel in image.getdata() if pixel[3] == 255}


def test_cage_door_is_drawn_from_the_cage_bamboo_and_lashing() -> None:
    cage = colours(load(named("market/cage-frame.webp"))) | colours(load(named("market/cage-bars.webp")))
    door = colours(load(named("market/cage-door.webp")))
    assert door <= cage, f"cage-door colours not in cage-frame/cage-bars: {sorted(door - cage)}"


SHOPKEEPER_CHAIR_LEG_ROW = 188
SHOPKEEPER_CHAIR_ROWS = range(184, SHOPKEEPER_CHAIR_LEG_ROW + 1)
SHOPKEEPER_MAX_CHAIR_SHIFT_PX = 2


def lowest_opaque_row(image: Image.Image) -> int:
    return max(y for y in range(image.height) for x in range(image.width) if image.getpixel((x, y))[3] == 255)


def chair_centre_x2(image: Image.Image) -> int:
    xs = [x for y in SHOPKEEPER_CHAIR_ROWS for x in range(image.width) if image.getpixel((x, y))[3] == 255]
    assert xs, "no chair legs in the bottom rows"
    return min(xs) + max(xs)


@pytest.mark.parametrize("asset", by_path([a for a in MANIFEST if a.path.startswith("market/shopkeeper-")]))
def test_shopkeeper_chair_legs_stand_on_row_188(asset: Asset) -> None:
    assert lowest_opaque_row(load(asset)) == SHOPKEEPER_CHAIR_LEG_ROW


def test_chair_checks_measure_the_stool_legs_not_the_body() -> None:
    def seated(leg_left: int) -> Image.Image:
        image = Image.new("RGBA", (192, 192), (0, 0, 0, 0))
        for y in range(60, 170):
            for x in range(8, 184):
                image.putpixel((x, y), (*OUTLINE, 255))
        for y in range(170, SHOPKEEPER_CHAIR_LEG_ROW + 1):
            for x in (leg_left, leg_left + 1, leg_left + 40, leg_left + 41):
                image.putpixel((x, y), (*OUTLINE, 255))
        return image

    assert lowest_opaque_row(seated(70)) == SHOPKEEPER_CHAIR_LEG_ROW
    assert chair_centre_x2(seated(73)) - chair_centre_x2(seated(70)) == 6


@pytest.mark.parametrize("asset", by_path([named(f"market/shopkeeper-{mood}.webp") for mood in SHOPKEEPER_MOODS]))
def test_shopkeeper_chair_stays_within_2px_of_idle(asset: Asset) -> None:
    shift_x2 = abs(chair_centre_x2(load(asset)) - chair_centre_x2(load(named(SHOPKEEPER_IDLE))))
    assert shift_x2 <= 2 * SHOPKEEPER_MAX_CHAIR_SHIFT_PX, f"chair centre moved {shift_x2 / 2}px from idle"


@pytest.mark.parametrize(
    "path",
    (*OUTLINED_ICONS, *FX_SPRITES, *CURSORS, *MARKET_OUTLINED, *ROUND_OUTLINED, *TITLE_OUTLINED, SELECT_ARROW),
)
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
    colours = {pixel[:3] for pixel in load(named("cell-locked.webp")).getdata()}
    assert colours <= TAVERN_DARK_BROWNS, f"not tavern dark browns: {sorted(colours - TAVERN_DARK_BROWNS)}"
    assert len(colours) >= 2, "flat fill, no wood grain"
    lumas = [luminance(colour) for colour in colours]
    assert max(lumas) - min(lumas) <= ONE_DARK_RAMP_STEP_LUMA


POCKET_PAD_BOX = (12, 12, 52, 52)


@pytest.mark.parametrize("name", build_ui_kit.POCKET_TINTS)
def test_pocket_pad_is_textured_leather_or_canvas_in_its_own_palette(name: str) -> None:
    tint = build_ui_kit.POCKET_TINTS[name]
    image = load(named(f"{name}.webp"))
    pad_colours = {pixel[:3] for pixel in image.crop(POCKET_PAD_BOX).getdata()}
    expected_pad = {
        build_ui_kit.hex_rgb(tint.pad),
        build_ui_kit.hex_rgb(tint.weave),
        build_ui_kit.hex_rgb(tint.pad_shadow),
        build_ui_kit.hex_rgb(tint.pad_light),
    }
    assert pad_colours <= expected_pad, f"{name}: unexpected pad colours {pad_colours - expected_pad}"
    assert len(pad_colours) >= 2, f"{name}: pocket pad is flat-filled"
    assert build_ui_kit.hex_rgb(tint.pad) in pad_colours


def test_class_pocket_pads_are_distinct() -> None:
    pads = [build_ui_kit.POCKET_TINTS[name].pad for name in build_ui_kit.POCKET_TINTS]
    assert len(set(pads)) == len(pads)


DARK_POCKET_FACE: frozenset[Rgb] = frozenset({rgb("733e39"), rgb("3e2731")})
POCKET_PAD_BOUNDS = (7, 7, 57, 57)
BATTLE_POCKET_MAX_RELATIVE_LUMINANCE = 0.08


def light_pocket_of(dark_path: str) -> Image.Image:
    return load(named(dark_path.replace("pocket-tile-dark", "pocket-tile")))


def changed_pixels(before: Image.Image, after: Image.Image) -> set[tuple[int, int]]:
    return {
        (x, y)
        for y in range(before.height)
        for x in range(before.width)
        if before.getpixel((x, y)) != after.getpixel((x, y))
    }


def dark_pocket_pad() -> set[tuple[int, int]]:
    return changed_pixels(load(named("pocket-tile.webp")), load(named("pocket-tile-dark.webp")))


def mean_colour(image: Image.Image) -> Rgb:
    pixels = [pixel[:3] for pixel in image.getdata()]
    red, green, blue = (round(sum(pixel[channel] for pixel in pixels) / len(pixels)) for channel in range(3))
    return red, green, blue


def test_gdd71_w3_dark_pocket_repaints_exactly_the_pad_of_the_shop_pocket() -> None:
    pad = dark_pocket_pad()
    columns, rows = {x for x, _ in pad}, {y for _, y in pad}
    assert (min(columns), min(rows), max(columns) + 1, max(rows) + 1) == POCKET_PAD_BOUNDS


@pytest.mark.parametrize("path", DARK_POCKETS)
def test_gdd71_w3_dark_pocket_face_uses_only_733e39_and_3e2731_in_one_weave(path: str) -> None:
    pad = dark_pocket_pad()
    dark, base_dark = load(named(path)), load(named("pocket-tile-dark.webp"))
    assert {dark.getpixel(p)[:3] for p in pad} == DARK_POCKET_FACE
    assert all(dark.getpixel(p) == base_dark.getpixel(p) for p in pad)


@pytest.mark.parametrize("path", DARK_POCKETS)
def test_gdd71_w3_dark_pocket_keeps_the_rim_and_class_stitching_of_the_shop_pocket(path: str) -> None:
    dark, light = load(named(path)), light_pocket_of(path)
    assert dark.size == light.size
    assert changed_pixels(light, dark) <= dark_pocket_pad()


@pytest.mark.parametrize("path", DARK_POCKETS)
def test_gdd71_w3_dark_pocket_mean_colour_has_relative_luminance_at_most_0_08(path: str) -> None:
    assert relative_luminance(mean_colour(load(named(path)))) <= BATTLE_POCKET_MAX_RELATIVE_LUMINANCE


def test_gdd71_w3_shop_pocket_is_brighter_than_the_battle_limit() -> None:
    assert relative_luminance(mean_colour(load(named("pocket-tile.webp")))) > BATTLE_POCKET_MAX_RELATIVE_LUMINANCE


def test_cursor_hotspots() -> None:
    assert build_ui_kit.CURSOR_HOTSPOTS == {"cursor-default": (0, 0), "cursor-grab": (15, 18)}


def test_default_cursor_hotspot_is_the_arrow_tip() -> None:
    image = load(named("cursor-default.webp"))
    tip = min((y, x) for y in range(image.height) for x in range(image.width) if image.getpixel((x, y))[3] == 255)
    assert (tip[1], tip[0]) == build_ui_kit.CURSOR_HOTSPOTS["cursor-default"]


def test_grab_cursor_hotspot_is_inside_the_middle_of_the_paw() -> None:
    image = load(named("cursor-grab.webp"))
    x, y = build_ui_kit.CURSOR_HOTSPOTS["cursor-grab"]
    assert image.getpixel((x, y))[3] == 255
    left, top, right, bottom = image.getchannel("A").getbbox()
    assert left + (right - left) // 3 <= x < right - (right - left) // 3
    assert top + (bottom - top) // 3 <= y < bottom - (bottom - top) // 3


def test_rarity_symbols_differ_in_shape_not_only_colour() -> None:
    masks = {
        rarity: tuple(pixel[3] > 0 for pixel in load(named(f"rarity-{rarity}.webp")).getdata()) for rarity in RARITIES
    }
    assert len(set(masks.values())) == len(RARITIES)


def test_gdd71_sfx_icons_share_one_speaker_and_only_off_carries_the_red_cross() -> None:
    sound_on, sound_off = (load(named(path)) for path in SFX_ICONS)
    speaker_columns = (0, 0, len(build_ui_kit.SPEAKER[0]) + 2, sound_on.height)
    assert sound_on.crop(speaker_columns).tobytes() == sound_off.crop(speaker_columns).tobytes()
    red = rgb(build_ui_kit.RED)

    def has_red(image: Image.Image) -> bool:
        return any(image.getpixel((x, y))[:3] == red for y in range(image.height) for x in range(image.width))

    assert has_red(sound_off) and not has_red(sound_on)


def round_image(name: str) -> Image.Image:
    return load(named(f"round/{name}.webp"))


def opaque_components(image: Image.Image) -> int:
    width, height = image.size
    unseen = {(x, y) for y in range(height) for x in range(width) if image.getpixel((x, y))[3] == 255}
    components = 0
    while unseen:
        components += 1
        stack = [unseen.pop()]
        while stack:
            x, y = stack.pop()
            for neighbour in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if neighbour in unseen:
                    unseen.remove(neighbour)
                    stack.append(neighbour)
    return components


def interior_outline_count(image: Image.Image) -> int:
    width, height = image.size
    def opaque(x: int, y: int) -> bool:
        return 0 <= x < width and 0 <= y < height and image.getpixel((x, y))[3] == 255
    return sum(
        image.getpixel((x, y))[:3] == OUTLINE and all(opaque(x + dx, y + dy) for dx in (-2, 0, 2) for dy in (-2, 0, 2))
        for y in range(height)
        for x in range(width)
    )


def most_common_colour(image: Image.Image) -> Rgb:
    counts = Counter(pixel[:3] for pixel in image.getdata() if pixel[3] == 255 and pixel[:3] != OUTLINE)
    return counts.most_common(1)[0][0]


def test_gdd71_heart_frames_are_four_distinct_images() -> None:
    frames = [round_image(name).tobytes() for name in HEART_FRAMES]
    assert len(set(frames)) == len(HEART_FRAMES)


def test_gdd71_heart_cracks_grow_frame_by_frame_on_one_silhouette() -> None:
    full, crack_1, crack_2 = (round_image(name) for name in HEART_FRAMES[:3])
    assert full.getchannel("A").tobytes() == crack_1.getchannel("A").tobytes() == crack_2.getchannel("A").tobytes()
    cracks = [interior_outline_count(image) for image in (full, crack_1, crack_2)]
    assert cracks[0] == 0 and cracks[0] < cracks[1] < cracks[2], f"crack pixels per frame: {cracks}"


def test_gdd71_broken_heart_is_two_separate_darker_halves() -> None:
    full, broken = round_image("heart-full"), round_image("heart-broken")
    assert opaque_components(full) == 1
    assert opaque_components(broken) == 2
    assert luminance(most_common_colour(broken)) < luminance(most_common_colour(full))


def test_gdd71_full_heart_is_pink() -> None:
    assert most_common_colour(round_image("heart-full")) == rgb("f6757a")


def test_gdd71_trophies_share_one_silhouette_gold_full_dark_empty() -> None:
    empty, full = (round_image(name) for name in TROPHIES)
    assert empty.getchannel("A").tobytes() == full.getchannel("A").tobytes()
    assert most_common_colour(full) == rgb("feae34")
    brightest_empty = max(luminance(p[:3]) for p in empty.getdata() if p[3] == 255)
    assert brightest_empty <= luminance(rgb("5a6988"))


def test_gdd71_banners_share_one_silhouette_and_lose_is_red() -> None:
    banners = {name: round_image(name) for name in BANNERS}
    assert len({image.getchannel("A").tobytes() for image in banners.values()}) == 1
    assert len({image.tobytes() for image in banners.values()}) == len(BANNERS)
    assert most_common_colour(banners["banner-lose"]) == rgb("e43b44")


def rarity_fill(path: str) -> Image.Image:
    image = load(named(path))
    for y in range(image.height):
        for x in range(image.width):
            if image.getpixel((x, y))[:3] == OUTLINE:
                image.putpixel((x, y), (0, 0, 0, 0))
    return image.crop(image.getchannel("A").getbbox())


def test_gdd71_w4_24px_rarity_symbols_differ_in_shape_not_only_colour() -> None:
    masks = {
        rarity: tuple(pixel[3] > 0 for pixel in load(named(f"rarity-{rarity}-24.webp")).getdata())
        for rarity in RARITIES
    }
    assert len(set(masks.values())) == len(RARITIES)


@pytest.mark.parametrize("rarity", RARITIES)
def test_gdd71_w4_24px_rarity_symbol_is_the_16px_shape_at_twice_the_size_inside_a_1px_outline(rarity: str) -> None:
    small, large = rarity_fill(f"rarity-{rarity}.webp"), rarity_fill(f"rarity-{rarity}-24.webp")
    doubled = small.resize((small.width * 2, small.height * 2), Image.Resampling.NEAREST)
    assert large.size == doubled.size
    assert large.tobytes() == doubled.tobytes()


def test_gdd71_w4_24px_price_tag_is_the_same_carton_tag_4_rows_taller() -> None:
    tag, tall = load(named("market/price-tag.webp")), load(named("market/price-tag-24.webp"))
    assert (tall.width, tall.height - tag.height) == (tag.width, 4)
    assert colours(tall) == colours(tag)
    assert opaque_rows(tall, tall.width // 2) == list(range(1, 23))


def test_gdd71_w4_24px_price_tag_keeps_its_string_hole_inside_the_12px_left_slice() -> None:
    tall = load(named("market/price-tag-24.webp"))
    hole = [(x, y) for y in range(4, 20) for x in range(5, 46) if tall.getpixel((x, y))[:3] == OUTLINE]
    assert hole == [(5, 11), (6, 11), (5, 12), (6, 12)]


def opaque_columns(image: Image.Image, y: int) -> list[int]:
    return [x for x in range(image.width) if image.getpixel((x, y))[3] == 255]


def test_gdd711_w5_select_arrow_points_down_at_the_middle_of_its_16px_box() -> None:
    arrow = load(named(SELECT_ARROW))
    _, top, _, bottom = arrow.getchannel("A").getbbox()
    widths = [len(opaque_columns(arrow, y)) for y in range(top, bottom)]
    widest = widths.index(max(widths))
    assert widths[widest:] == sorted(widths[widest:], reverse=True)
    assert widths[-1] < widths[0] < max(widths)
    for y in range(top, bottom):
        columns = opaque_columns(arrow, y)
        assert columns[0] + columns[-1] == arrow.width - 1, f"row {y} is off centre"


def test_gdd711_w5_select_arrow_is_mostly_the_feae34_of_the_selected_banner_border() -> None:
    opaque = (pixel[:3] for pixel in load(named(SELECT_ARROW)).getdata() if pixel[3] == 255)
    fill = Counter(colour for colour in opaque if colour != OUTLINE)
    assert fill.most_common(1)[0][0] == rgb("feae34")


SameBag = build_ui_kit.SameBag
POCKET_TILE_SPAN = range(build_ui_kit.POCKET_PX)
POCKET_LAST = build_ui_kit.POCKET_PX - 1


def pocket_patch_tiles(name: str) -> list[Image.Image]:
    atlas = load(named(f"{name}.webp"))
    origins = (build_ui_kit.pocket_patch_origin(mask) for mask in build_ui_kit.POCKET_PATCH_MASKS)
    return [atlas.crop((x, y, x + build_ui_kit.POCKET_PX, y + build_ui_kit.POCKET_PX)) for x, y in origins]


def masks_with(side: build_ui_kit.SameBag) -> list[int]:
    return [mask for mask in build_ui_kit.POCKET_PATCH_MASKS if side in SameBag(mask)]


def seam_band(tile: Image.Image, side: build_ui_kit.SameBag) -> set[Rgb]:
    depths = range(build_ui_kit.POCKET_SEAM_PX)
    between_corners = range(build_ui_kit.POCKET_SEAM_PX, build_ui_kit.POCKET_PX - build_ui_kit.POCKET_SEAM_PX)
    at: dict[build_ui_kit.SameBag, Callable[[int, int], tuple[int, int]]] = {
        SameBag.N: lambda depth, along: (along, depth),
        SameBag.S: lambda depth, along: (along, POCKET_LAST - depth),
        SameBag.W: lambda depth, along: (depth, along),
        SameBag.E: lambda depth, along: (POCKET_LAST - depth, along),
    }
    return {tile.getpixel(at[side](depth, along))[:3] for depth in depths for along in between_corners}


def test_v9_pocket_patch_names_cover_all_classes() -> None:
    assert set(POCKET_PATCHES) == {"pocket-patch-all", *(f"pocket-patch-{code.lower()}" for code in CLASS_POCKETS)}


@pytest.mark.parametrize("name", POCKET_PATCHES)
def test_v9_tile_with_east_neighbour_meets_every_tile_with_west_neighbour_on_one_pixel_column(name: str) -> None:
    tiles = pocket_patch_tiles(name)
    for left in masks_with(SameBag.E):
        for right in masks_with(SameBag.W):
            assert column(tiles[left], POCKET_LAST, POCKET_TILE_SPAN) == column(tiles[right], 0, POCKET_TILE_SPAN), (
                f"{name}: mask {left} | mask {right}"
            )


@pytest.mark.parametrize("name", POCKET_PATCHES)
def test_v9_tile_with_south_neighbour_meets_every_tile_with_north_neighbour_on_one_pixel_row(name: str) -> None:
    tiles = pocket_patch_tiles(name)
    for upper in masks_with(SameBag.S):
        for lower in masks_with(SameBag.N):
            assert row(tiles[upper], POCKET_LAST, POCKET_TILE_SPAN) == row(tiles[lower], 0, POCKET_TILE_SPAN), (
                f"{name}: mask {upper} over mask {lower}"
            )


@pytest.mark.parametrize("name", POCKET_PATCHES)
def test_v9_thread_runs_along_exactly_the_edges_without_a_same_bag_neighbour(name: str) -> None:
    thread = rgb(build_ui_kit.POCKET_PATCH_TINTS[name].stitch)
    for mask, tile in zip(build_ui_kit.POCKET_PATCH_MASKS, pocket_patch_tiles(name), strict=True):
        for side in SameBag:
            assert (thread in seam_band(tile, side)) == (side not in SameBag(mask)), f"{name}: mask {mask}, side {side.name}"


@pytest.mark.parametrize("name", POCKET_PATCHES)
def test_v9_tile_with_all_neighbours_is_only_the_weave_of_its_pocket_tile(name: str) -> None:
    tint = build_ui_kit.POCKET_PATCH_TINTS[name]
    woven = {rgb(code) for code in (tint.pad, tint.weave, tint.pad_shadow, tint.pad_light)}
    assert {pixel[:3] for pixel in pocket_patch_tiles(name)[15].getdata()} <= woven


@pytest.mark.parametrize(("patch", "pocket"), zip(build_ui_kit.POCKET_PATCH_TINTS, build_ui_kit.POCKET_TINTS, strict=True))
def test_v9_tile_without_neighbours_is_the_single_pocket_tile(patch: str, pocket: str) -> None:
    assert list(pocket_patch_tiles(patch)[0].getdata()) == list(load(named(f"{pocket}.webp")).getdata())

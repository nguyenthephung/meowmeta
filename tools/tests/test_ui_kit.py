from __future__ import annotations

import enum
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
CODE_DRAWN = tuple(asset for asset in T1_MANIFEST if asset.source is Source.CODE)


def by_kind(*kinds: type) -> list[Asset]:
    return [asset for asset in T1_MANIFEST if isinstance(asset.slicing, kinds)]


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


@pytest.mark.parametrize("asset", T1_MANIFEST, ids=lambda asset: asset.path)
def test_t1_asset_is_rgba_png_of_manifest_size(asset: Asset) -> None:
    path = UI_DIR / asset.path
    assert path.is_file(), f"missing {path}"
    with Image.open(path) as image:
        assert image.format == "PNG"
        assert image.size == asset.size


@pytest.mark.parametrize("asset", T1_MANIFEST, ids=lambda asset: asset.path)
def test_t1_asset_alpha_is_0_or_255(asset: Asset) -> None:
    assert alphas(load(asset)) <= {0, 255}


@pytest.mark.parametrize("asset", T1_MANIFEST, ids=lambda asset: asset.path)
def test_t1_asset_matches_its_fill(asset: Asset) -> None:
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
    image = load(next(asset for asset in T1_MANIFEST if asset.path == f"pocket-tile-{code}.png"))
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


@pytest.mark.parametrize("asset", T1_MANIFEST, ids=lambda asset: asset.path)
def test_t1_licence_line_names_its_source(asset: Asset) -> None:
    lines = [line for line in licence_lines() if f"`{asset.path}`" in line]
    assert any(asset.source.value in line for line in lines), f"{asset.path}: no line says {asset.source.value!r}"


def test_licences_no_longer_cite_kenney() -> None:
    assert not [line for line in licence_lines() if "Kenney" in line]

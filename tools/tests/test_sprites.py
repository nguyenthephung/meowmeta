from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
from PIL import Image

import pixelize
import validate_catalog

Json = dict[str, Any]
CLASS_ICON = pixelize.SpriteSize(2, 2)


def catalog(name: str) -> list[Json]:
    return validate_catalog.load_json(validate_catalog.CATALOG_DIR / f"{name}.json")


def footprint(cells: list[Json]) -> pixelize.SpriteSize:
    return pixelize.SpriteSize(max(cell["dx"] for cell in cells) + 1, max(cell["dy"] for cell in cells) + 1)


def check_sprite(sprite_dir: Path, code: str, expected: pixelize.SpriteSize) -> None:
    path = sprite_dir / f"{code}.webp"
    assert path.is_file(), f"{code}: missing sprite {path}"
    with Image.open(path) as image:
        actual = image.size
    width, height = expected.canvas
    assert actual == expected.canvas, f"{code}: expected {width}×{height}, got {actual[0]}×{actual[1]}"


CATALOG_SPRITES = [
    pytest.param(entry["code"], footprint(entry["cells"]), id=entry["code"])
    for name in ("items", "bags")
    for entry in catalog(name)
] + [pytest.param(entry["code"], CLASS_ICON, id=entry["code"]) for entry in catalog("classes")]


@pytest.mark.parametrize(("code", "expected"), CATALOG_SPRITES)
def test_catalog_entry_has_sprite_of_its_footprint(code: str, expected: pixelize.SpriteSize) -> None:
    check_sprite(pixelize.DEFAULT_OUT_DIR, code, expected)


def test_footprint_is_the_rotation_zero_bounding_box_of_a_polyomino() -> None:
    l_shape = [{"dx": 0, "dy": 0}, {"dx": 0, "dy": 1}, {"dx": 0, "dy": 2}, {"dx": 1, "dy": 2}]
    assert footprint(l_shape).canvas == (2 * pixelize.CELL_PX, 3 * pixelize.CELL_PX)


def test_check_sprite_rejects_a_missing_sprite(tmp_path: Path) -> None:
    with pytest.raises(AssertionError, match="POP_CAT: missing sprite"):
        check_sprite(tmp_path, "POP_CAT", pixelize.SpriteSize(1, 2))


def test_check_sprite_rejects_a_sprite_of_the_wrong_size(tmp_path: Path) -> None:
    Image.new("RGBA", (64, 64)).save(tmp_path / "POP_CAT.webp", "WEBP", lossless=True)
    with pytest.raises(AssertionError, match="POP_CAT: expected 64×128, got 64×64"):
        check_sprite(tmp_path, "POP_CAT", pixelize.SpriteSize(1, 2))


HERO_DIR = pixelize.DEFAULT_OUT_DIR / "heroes"
HERO_SIZE = (160, 240)
PALETTE = set(pixelize.ENDESGA_32)
CLASS_CODES = [entry["code"] for entry in catalog("classes")]


def load_hero(code: str) -> Image.Image:
    path = HERO_DIR / f"{code}.webp"
    assert path.is_file(), f"{code}: missing hero {path}"
    with Image.open(path) as image:
        return image.convert("RGBA")


def test_heroes_cover_exactly_the_four_classes() -> None:
    assert CLASS_CODES == ["CHAOS", "RICH", "EMO", "TECH"]


@pytest.mark.parametrize("code", CLASS_CODES)
def test_class_hero_is_160x240(code: str) -> None:
    actual = load_hero(code).size
    assert actual == HERO_SIZE, f"{code}: expected 160×240, got {actual[0]}×{actual[1]}"


@pytest.mark.parametrize("code", CLASS_CODES)
def test_class_hero_uses_only_endesga_32(code: str) -> None:
    stray = {pixel[:3] for pixel in load_hero(code).getdata() if pixel[3] > 0} - PALETTE
    assert not stray, f"{code}: colours outside Endesga 32: {sorted(stray)[:5]}"


@pytest.mark.parametrize("code", CLASS_CODES)
def test_class_hero_alpha_is_0_or_255(code: str) -> None:
    stray = set(load_hero(code).getchannel("A").getdata()) - {0, 255}
    assert not stray, f"{code}: semi-transparent alpha values {sorted(stray)[:5]}"

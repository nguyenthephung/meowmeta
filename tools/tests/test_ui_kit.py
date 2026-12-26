from __future__ import annotations

from pathlib import Path

import pytest
from PIL import Image

import build_ui_kit
import pixelize
import validate_catalog

UI_DIR = build_ui_kit.OUT_DIR
PALETTE = set(pixelize.ENDESGA_32)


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


def test_every_ui_asset_is_licensed() -> None:
    licences = (UI_DIR / "LICENSES.md").read_text(encoding="utf-8")
    for path in UI_DIR.glob("*.png"):
        stem = path.stem.split("-")[0] if path.stem.startswith("pocket-tile-") else path.stem
        assert stem in licences, f"{path.name} has no row in LICENSES.md"

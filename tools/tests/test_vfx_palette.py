from __future__ import annotations

import re
import pixelize
import validate_catalog

Rgb = tuple[int, int, int]
VFX_PALETTE = validate_catalog.REPO_ROOT / "frontend" / "src" / "app" / "arena" / "vfx" / "endesga32.ts"
PALETTE_MODULE = re.compile(r"export const ENDESGA_32 = \[\n((?:  '#[0-9a-f]{6}',\n)+)\] as const;\n")
HEX_ENTRY = re.compile(r"'#([0-9a-f]{6})'")


def palette_of(source: str) -> tuple[Rgb, ...]:
    module = PALETTE_MODULE.fullmatch(source)
    assert module, "endesga32.ts must hold only `export const ENDESGA_32 = [...] as const` with lowercase '#rrggbb' entries"
    return tuple((int(code[0:2], 16), int(code[2:4], 16), int(code[4:6], 16)) for code in HEX_ENTRY.findall(module.group(1)))


def test_gdd71_vfx_palette_is_pixelize_endesga_32_in_order() -> None:
    assert palette_of(VFX_PALETTE.read_text(encoding="utf-8")) == pixelize.ENDESGA_32


def test_gdd71_vfx_palette_with_one_colour_changed_no_longer_matches() -> None:
    source = VFX_PALETTE.read_text(encoding="utf-8")
    assert palette_of(source.replace("'#e43b44'", "'#e43b45'", 1)) != pixelize.ENDESGA_32

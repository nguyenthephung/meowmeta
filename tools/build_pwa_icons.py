"""Generate MeowMeta Endesga 32 pixel-art PWA icons (192x192, 512x512, 512x512 maskable)."""

from __future__ import annotations

from pathlib import Path

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = REPO_ROOT / "frontend" / "public" / "assets" / "icons"

PALETTE: dict[str, tuple[int, int, int, int]] = {
    ".": (0x1F, 0x17, 0x12, 255),
    "K": (0x18, 0x14, 0x25, 255),
    "B": (0x3E, 0x27, 0x31, 255),
    "W": (0x73, 0x3E, 0x39, 255),
    "G": (0xFE, 0xAE, 0x34, 255),
    "Y": (0xFE, 0xE7, 0x61, 255),
    "O": (0xF7, 0x76, 0x22, 255),
    "C": (0xEA, 0xD4, 0xAA, 255),
    "P": (0xE8, 0xB7, 0x96, 255),
    "R": (0xE4, 0x3B, 0x44, 255),
    "F": (0xF6, 0x75, 0x7A, 255),
    "H": (0xFF, 0xFF, 0xFF, 255),
    "U": (0x00, 0x99, 0xDB, 255),
}

CAT_ICON_16 = (
    "BBBBBBBBBBBBBBBB",
    "BWWWWWWWWWWWWWWB",
    "BW............WB",
    "BW.KK......KK.WB",
    "BW.KOK....KOK.WB",
    "BW.KOFKKKKFOK.WB",
    "BW.KOOYYYYOOK.WB",
    "BW.KOYCCCCYOK.WB",
    "BW.KCHKCCKCHK.WB",
    "BW.KCCKCCKCCK.WB",
    "BW.KCCCFKCCCK.WB",
    "BW.KPCCCCCCPK.WB",
    "BW..KGGGGGGK..WB",
    "BW...KKKKKK...WB",
    "BWWWWWWWWWWWWWWB",
    "BBBBBBBBBBBBBBBB",
)

BG_RGBA = (0x1F, 0x17, 0x12, 255)


def render_base_sprite() -> Image.Image:
    size = len(CAT_ICON_16)
    img = Image.new("RGBA", (size, size), BG_RGBA)
    pixels = img.load()
    if pixels is None:
        raise RuntimeError("Failed to allocate pixel buffer")
    for y, row in enumerate(CAT_ICON_16):
        if len(row) != size:
            raise ValueError(f"Row {y} length {len(row)} != {size}")
        for x, ch in enumerate(row):
            pixels[x, y] = PALETTE[ch]
    return img


def build_icons(out_dir: Path = OUT_DIR) -> list[Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    base = render_base_sprite()

    icon_192 = base.resize((192, 192), Image.Resampling.NEAREST)
    icon_512 = base.resize((512, 512), Image.Resampling.NEAREST)

    maskable = Image.new("RGBA", (512, 512), BG_RGBA)
    safe_inner = base.resize((384, 384), Image.Resampling.NEAREST)
    maskable.paste(safe_inner, (64, 64))

    outputs = [
        (out_dir / "icon-192.png", icon_192),
        (out_dir / "icon-512.png", icon_512),
        (out_dir / "icon-512-maskable.png", maskable),
    ]
    written: list[Path] = []
    for path, image in outputs:
        image.save(path, format="PNG", optimize=True)
        written.append(path)
    return written


def main() -> int:
    written = build_icons()
    for path in written:
        print(f"wrote {path.relative_to(REPO_ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

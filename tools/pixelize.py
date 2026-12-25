"""Turn a raw AI image into a MeowMeta grid sprite: background removal, premultiplied BOX scale to the
item's W×H cells (64 px per cell), Endesga 32 palette, 1 px black outline."""

from __future__ import annotations

import argparse
import re
import sys
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

from PIL import Image

CELL_PX = 64
OUTLINE_PX = 1
ALPHA_THRESHOLD = 128
OUTLINE_RGBA = (0, 0, 0, 255)
TRANSPARENT = (0, 0, 0, 0)
ITEM_CODE = re.compile(r"^[A-Z][A-Z0-9_]*$")
SIZE = re.compile(r"^([1-9])\s*[x×]\s*([1-9])$")
REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT_DIR = REPO_ROOT / "frontend" / "public" / "assets" / "sprites"

ENDESGA_32 = tuple(
    tuple(int(hex_code[i : i + 2], 16) for i in (0, 2, 4))
    for hex_code in (
        "be4a2f d77643 ead4aa e4a672 b86f50 733e39 3e2731 a22633 "
        "e43b44 f77622 feae34 fee761 63c74d 3e8948 265c42 193c3e "
        "124e89 0099db 2ce8f5 ffffff c0cbdc 8b9bb4 5a6988 3a4466 "
        "262b44 181425 ff0044 68386c b55088 f6757a e8b796 c28569"
    ).split()
)

BackgroundRemover = Callable[[Image.Image], Image.Image]


@dataclass(frozen=True)
class SpriteSize:
    columns: int
    rows: int

    @classmethod
    def parse(cls, text: str) -> "SpriteSize":
        match = SIZE.match(text.strip())
        if not match:
            raise ValueError(f"size must look like 1x2 (columns x rows, D3), got {text!r}")
        return cls(int(match.group(1)), int(match.group(2)))

    @property
    def canvas(self) -> tuple[int, int]:
        return self.columns * CELL_PX, self.rows * CELL_PX

    @property
    def art_box(self) -> tuple[int, int]:
        width, height = self.canvas
        return width - 2 * OUTLINE_PX, height - 2 * OUTLINE_PX


def rembg_remover(image: Image.Image) -> Image.Image:
    from rembg import remove

    return remove(image)


def nearest_palette_color(rgb: tuple[int, int, int]) -> tuple[int, int, int]:
    return min(ENDESGA_32, key=lambda color: sum((a - b) ** 2 for a, b in zip(color, rgb)))


def crop_to_content(image: Image.Image) -> Image.Image:
    mask = image.getchannel("A").point(lambda alpha: 255 if alpha >= ALPHA_THRESHOLD else 0)
    bbox = mask.getbbox()
    if bbox is None:
        raise ValueError("image has no opaque pixels after background removal")
    return image.crop(bbox)


def strip_transparent_rgb(image: Image.Image) -> Image.Image:
    out = Image.new("RGBA", image.size, TRANSPARENT)
    out.putdata(
        [
            (red, green, blue, 255) if alpha >= ALPHA_THRESHOLD else TRANSPARENT
            for red, green, blue, alpha in image.getdata()
        ]
    )
    return out


def fit_box(image: Image.Image, box: tuple[int, int]) -> Image.Image:
    scale_num, scale_den = min((box[0], image.width), (box[1], image.height), key=lambda r: r[0] / r[1])
    width = max(1, image.width * scale_num // scale_den)
    height = max(1, image.height * scale_num // scale_den)
    sanitized = strip_transparent_rgb(image)
    return sanitized.convert("RGBa").resize((width, height), Image.Resampling.BOX).convert("RGBA")


def quantize(image: Image.Image) -> Image.Image:
    cache: dict[tuple[int, int, int], tuple[int, int, int]] = {}
    out = Image.new("RGBA", image.size, TRANSPARENT)
    for y in range(image.height):
        for x in range(image.width):
            red, green, blue, alpha = image.getpixel((x, y))
            if alpha < ALPHA_THRESHOLD:
                continue
            rgb = (red, green, blue)
            if rgb not in cache:
                cache[rgb] = nearest_palette_color(rgb)
            out.putpixel((x, y), (*cache[rgb], 255))
    return out


def add_outline(image: Image.Image) -> Image.Image:
    out = image.copy()
    for y in range(image.height):
        for x in range(image.width):
            if image.getpixel((x, y))[3] != 0:
                continue
            neighbours = ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
            if any(
                0 <= nx < image.width and 0 <= ny < image.height and image.getpixel((nx, ny))[3] != 0
                for nx, ny in neighbours
            ):
                out.putpixel((x, y), OUTLINE_RGBA)
    return out


def pixelize(source: Image.Image, size: SpriteSize, remove_background: BackgroundRemover | None) -> Image.Image:
    image = source.convert("RGBA")
    if remove_background is not None:
        image = remove_background(image).convert("RGBA")
    art = quantize(fit_box(crop_to_content(image), size.art_box))
    canvas = Image.new("RGBA", size.canvas, TRANSPARENT)
    offset = ((size.canvas[0] - art.width) // 2, (size.canvas[1] - art.height) // 2)
    canvas.paste(art, offset)
    return add_outline(canvas)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path, help="raw image, usually under raw-assets/")
    parser.add_argument("--code", required=True, help="catalog ItemCode, used as the output file name")
    parser.add_argument("--size", required=True, help="item footprint as columns x rows, e.g. 1x2")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT_DIR, help="output directory")
    parser.add_argument("--no-rembg", action="store_true", help="input already has a transparent background")
    args = parser.parse_args(argv)

    if not ITEM_CODE.match(args.code):
        parser.error(f"--code must be an ItemCode (UPPER_SNAKE_CASE), got {args.code!r}")
    try:
        size = SpriteSize.parse(args.size)
    except ValueError as error:
        parser.error(str(error))

    with Image.open(args.input) as source:
        sprite = pixelize(source, size, None if args.no_rembg else rembg_remover)
    args.out.mkdir(parents=True, exist_ok=True)
    target = args.out / f"{args.code}.png"
    sprite.save(target)
    print(f"{target}: {sprite.width}x{sprite.height}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

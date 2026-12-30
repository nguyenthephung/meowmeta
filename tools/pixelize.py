"""Turn a raw AI image into a MeowMeta grid sprite: background removal, premultiplied BOX scale to the
item's W×H cells (64 px per cell), Endesga 32 palette, 1 px black outline.

With --frame and --name it runs the UI art mode instead (GDD 7.2): any W×H pixel frame, cover or contain fit,
optional --baseline and --source-box, opaque or transparent, optional 1 px outline, Endesga 32 only.

--magenta-key removes a plain magenta backdrop by colour instead of rembg."""

from __future__ import annotations

import argparse
import re
import sys
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageChops

CELL_PX = 64
OUTLINE_PX = 1
ALPHA_THRESHOLD = 128
OUTLINE_RGBA = (0, 0, 0, 255)
UI_OUTLINE_RGBA = (0x18, 0x14, 0x25, 255)
TRANSPARENT = (0, 0, 0, 0)
ITEM_CODE = re.compile(r"^[A-Z][A-Z0-9_]*$")
SIZE = re.compile(r"^([1-9])\s*[x×]\s*([1-9])$")
FRAME = re.compile(r"^([1-9][0-9]*)\s*[x×]\s*([1-9][0-9]*)$")
UI_NAME = re.compile(r"^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$")
BOX = re.compile(r"^([0-9]+),([0-9]+),([0-9]+),([0-9]+)$")
MAGENTA_KEY_MIN_EXCESS = 64
REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT_DIR = REPO_ROOT / "frontend" / "public" / "assets" / "sprites"
DEFAULT_UI_OUT_DIR = REPO_ROOT / "frontend" / "public" / "assets" / "ui" / "market"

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


@dataclass(frozen=True)
class UiFrame:
    width: int
    height: int

    @classmethod
    def parse(cls, text: str) -> "UiFrame":
        match = FRAME.match(text.strip())
        if not match:
            raise ValueError(f"frame must look like 1312x736 (width x height in pixels), got {text!r}")
        return cls(int(match.group(1)), int(match.group(2)))


@dataclass(frozen=True)
class SourceBox:
    left: int
    top: int
    right: int
    bottom: int

    @classmethod
    def parse(cls, text: str) -> "SourceBox":
        match = BOX.match(text.strip())
        if not match:
            raise ValueError(f"source box must look like left,top,right,bottom in input pixels, got {text!r}")
        left, top, right, bottom = (int(group) for group in match.groups())
        if right <= left or bottom <= top:
            raise ValueError(f"source box left,top,right,bottom must have right > left and bottom > top, got {text!r}")
        return cls(left, top, right, bottom)

    def crop(self, image: Image.Image) -> Image.Image:
        if self.right > image.width or self.bottom > image.height:
            raise ValueError(f"source box {self} reaches outside the {image.width}x{image.height} input")
        return image.crop((self.left, self.top, self.right, self.bottom))


@dataclass(frozen=True)
class Cover:
    source_box: SourceBox | None = None


@dataclass(frozen=True)
class Contain:
    baseline: int | None = None
    source_box: SourceBox | None = None


Fit = Cover | Contain


@dataclass(frozen=True)
class Opaque:
    pass


@dataclass(frozen=True)
class Cutout:
    remove_background: BackgroundRemover | None


Backdrop = Opaque | Cutout


@dataclass(frozen=True)
class UiArt:
    frame: UiFrame
    fit: Fit
    backdrop: Backdrop
    outline: bool

    def __post_init__(self) -> None:
        if isinstance(self.backdrop, Opaque):
            if isinstance(self.fit, Contain):
                raise ValueError("--opaque needs --fit cover: contain leaves transparent margins")
            if self.outline:
                raise ValueError("--outline needs a transparent image: an opaque one has no edge to outline")
        if isinstance(self.fit, Contain):
            baseline = self.fit.baseline
            if baseline is not None and not 0 <= baseline < self.frame.height:
                last_row = self.frame.height - 1
                raise ValueError(f"--baseline must be a row inside the frame (0..{last_row}), got {baseline}")
            width, height = self.contain_box
            if width < 1 or height < 1:
                frame = f"{self.frame.width}x{self.frame.height}"
                raise ValueError(f"frame {frame} is too small for this baseline and outline")

    @property
    def outline_px(self) -> int:
        return OUTLINE_PX if self.outline else 0

    @property
    def contain_box(self) -> tuple[int, int]:
        assert isinstance(self.fit, Contain)
        rows = self.frame.height if self.fit.baseline is None else self.fit.baseline + 1
        return self.frame.width - 2 * self.outline_px, rows - 2 * self.outline_px


def rembg_remover(image: Image.Image) -> Image.Image:
    from rembg import remove

    return remove(image)


def magenta_key(image: Image.Image) -> Image.Image:
    red, green, blue, alpha = image.convert("RGBA").split()
    magenta_excess = ImageChops.subtract(ImageChops.darker(red, blue), green)
    keep = magenta_excess.point(lambda excess: 0 if excess >= MAGENTA_KEY_MIN_EXCESS else 255)
    return Image.merge("RGBA", (red, green, blue, ImageChops.darker(alpha, keep)))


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


def premultiplied_box(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    return strip_transparent_rgb(image).convert("RGBa").resize(size, Image.Resampling.BOX).convert("RGBA")


def fit_box(image: Image.Image, box: tuple[int, int]) -> Image.Image:
    scale_num, scale_den = min((box[0], image.width), (box[1], image.height), key=lambda r: r[0] / r[1])
    width = max(1, image.width * scale_num // scale_den)
    height = max(1, image.height * scale_num // scale_den)
    return premultiplied_box(image, (width, height))


def quantize(image: Image.Image) -> Image.Image:
    cache: dict[tuple[int, int, int], tuple[int, int, int]] = {}

    def snap(red: int, green: int, blue: int, alpha: int) -> tuple[int, int, int, int]:
        if alpha < ALPHA_THRESHOLD:
            return TRANSPARENT
        rgb = (red, green, blue)
        if rgb not in cache:
            cache[rgb] = nearest_palette_color(rgb)
        return (*cache[rgb], 255)

    out = Image.new("RGBA", image.size, TRANSPARENT)
    out.putdata([snap(*pixel) for pixel in image.convert("RGBA").getdata()])
    return out


def add_outline(image: Image.Image, colour: tuple[int, int, int, int] = OUTLINE_RGBA) -> Image.Image:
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
                out.putpixel((x, y), colour)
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


def cover_size(source: tuple[int, int], frame: UiFrame) -> tuple[int, int]:
    width, height = source
    if frame.width * height >= frame.height * width:
        return frame.width, -(-height * frame.width // width)
    return -(-width * frame.height // height), frame.height


def crop_centre(image: Image.Image, frame: UiFrame) -> Image.Image:
    left, top = (image.width - frame.width) // 2, (image.height - frame.height) // 2
    return image.crop((left, top, left + frame.width, top + frame.height))


def cover_art(image: Image.Image, art: UiArt, source_box: SourceBox | None) -> Image.Image:
    if source_box is not None:
        image = source_box.crop(image)
    size = cover_size(image.size, art.frame)
    match art.backdrop:
        case Opaque():
            scaled = image.convert("RGB").resize(size, Image.Resampling.BOX).convert("RGBA")
        case Cutout():
            scaled = premultiplied_box(image, size)
    return quantize(crop_centre(scaled, art.frame))


def contain_art(image: Image.Image, art: UiArt, baseline: int | None, source_box: SourceBox | None) -> Image.Image:
    if source_box is None:
        piece = crop_to_content(quantize(fit_box(crop_to_content(image), art.contain_box)))
    else:
        piece = quantize(fit_box(source_box.crop(image), art.contain_box))
    canvas = Image.new("RGBA", (art.frame.width, art.frame.height), TRANSPARENT)
    left = (art.frame.width - piece.width) // 2
    if baseline is None:
        top = (art.frame.height - piece.height) // 2
    else:
        top = baseline - art.outline_px - piece.height + 1
    canvas.paste(piece, (left, top))
    return canvas


def pixelize_ui(source: Image.Image, art: UiArt) -> Image.Image:
    image = source.convert("RGBA")
    if isinstance(art.backdrop, Cutout) and art.backdrop.remove_background is not None:
        image = art.backdrop.remove_background(image).convert("RGBA")
    match art.fit:
        case Cover(source_box=source_box):
            out = cover_art(image, art, source_box)
        case Contain(baseline=baseline, source_box=source_box):
            out = contain_art(image, art, baseline, source_box)
    return add_outline(out, UI_OUTLINE_RGBA) if art.outline else out


def parse_ui_art(parser: argparse.ArgumentParser, args: argparse.Namespace) -> UiArt:
    if args.code is not None or args.size is not None:
        parser.error("--frame (UI art mode) replaces --code and --size")
    if args.name is None or args.fit is None:
        parser.error("UI art mode needs --frame, --name and --fit")
    if not UI_NAME.match(args.name):
        parser.error(f"--name must be lower-case words joined by '-', got {args.name!r}")
    if args.fit == "cover" and args.baseline is not None:
        parser.error("--baseline needs --fit contain")
    if args.opaque and args.magenta_key:
        parser.error("--magenta-key removes a background that --opaque keeps")
    backdrop: Backdrop = Opaque() if args.opaque else Cutout(background_remover(parser, args))
    try:
        source_box = None if args.source_box is None else SourceBox.parse(args.source_box)
        fit: Fit = Cover(source_box) if args.fit == "cover" else Contain(args.baseline, source_box)
        return UiArt(UiFrame.parse(args.frame), fit, backdrop, args.outline)
    except ValueError as error:
        parser.error(str(error))


def background_remover(parser: argparse.ArgumentParser, args: argparse.Namespace) -> BackgroundRemover | None:
    if args.magenta_key and args.no_rembg:
        parser.error("--magenta-key and --no-rembg are two different background choices")
    if args.magenta_key:
        return magenta_key
    return None if args.no_rembg else rembg_remover


def parse_sprite_size(parser: argparse.ArgumentParser, args: argparse.Namespace) -> SpriteSize:
    ui_only = (args.name, args.fit, args.baseline, args.source_box)
    if any(value is not None for value in ui_only) or args.opaque or args.outline:
        parser.error("--name, --fit, --baseline, --source-box, --opaque and --outline belong to UI art mode (--frame)")
    if args.code is None or args.size is None:
        parser.error("item sprite mode needs --code and --size")
    if not ITEM_CODE.match(args.code):
        parser.error(f"--code must be an ItemCode (UPPER_SNAKE_CASE), got {args.code!r}")
    try:
        return SpriteSize.parse(args.size)
    except ValueError as error:
        parser.error(str(error))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path, help="raw image, usually under raw-assets/")
    parser.add_argument("--code", help="catalog ItemCode, used as the output file name")
    parser.add_argument("--size", help="item footprint as columns x rows, e.g. 1x2")
    parser.add_argument("--frame", help="UI art mode: output frame as width x height pixels, e.g. 1312x736")
    parser.add_argument("--name", help="UI art mode: output file name without .png, e.g. market-bg-far")
    parser.add_argument("--fit", choices=("cover", "contain"), help="UI art mode: fill the frame or fit inside it")
    parser.add_argument("--baseline", type=int, help="UI art mode, contain: row of the lowest opaque pixel")
    parser.add_argument(
        "--source-box", help="UI art mode: fit this input rectangle left,top,right,bottom instead of the whole input"
    )
    parser.add_argument("--opaque", action="store_true", help="UI art mode, cover: keep the background, alpha 255")
    parser.add_argument("--outline", action="store_true", help="UI art mode: 1 px dark outline around the art")
    parser.add_argument("--out", type=Path, help="output directory")
    parser.add_argument("--no-rembg", action="store_true", help="input already has a transparent background")
    parser.add_argument("--magenta-key", action="store_true", help="remove a plain magenta background by colour")
    args = parser.parse_args(argv)

    if args.frame is not None:
        art = parse_ui_art(parser, args)
        with Image.open(args.input) as source:
            image = pixelize_ui(source, art)
        out_dir, name = args.out or DEFAULT_UI_OUT_DIR, args.name
    else:
        size = parse_sprite_size(parser, args)
        with Image.open(args.input) as source:
            image = pixelize(source, size, background_remover(parser, args))
        out_dir, name = args.out or DEFAULT_OUT_DIR, args.code
    out_dir.mkdir(parents=True, exist_ok=True)
    target = out_dir / f"{name}.png"
    image.save(target)
    print(f"{target}: {image.width}x{image.height}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

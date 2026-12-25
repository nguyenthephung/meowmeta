from pathlib import Path

import pytest
from PIL import Image, ImageDraw

import pixelize

WHITE = (255, 255, 255, 255)
PALETTE = set(pixelize.ENDESGA_32)


def white_to_transparent(image: Image.Image) -> Image.Image:
    out = image.copy()
    out.putdata([(0, 0, 0, 0) if pixel[:3] == (255, 255, 255) else pixel for pixel in image.getdata()])
    return out


def raw_art(width: int = 300, height: int = 500) -> Image.Image:
    image = Image.new("RGBA", (width, height), WHITE)
    draw = ImageDraw.Draw(image)
    draw.ellipse((40, 60, width - 40, height - 60), fill=(230, 120, 70, 255))
    draw.rectangle((width // 3, height // 3, width // 2, height // 2), fill=(20, 140, 220, 255))
    return image


def opaque(pixel: tuple[int, int, int, int]) -> bool:
    return pixel[3] != 0


@pytest.mark.parametrize(
    ("size", "expected"),
    [
        ("1x1", (64, 64)),
        ("1x2", (64, 128)),
        ("2x1", (128, 64)),
        ("2x2", (128, 128)),
        ("1x3", (64, 192)),
        ("4x3", (256, 192)),
    ],
)
def test_canvas_matches_grid_cells(size: str, expected: tuple[int, int]) -> None:
    sprite = pixelize.pixelize(raw_art(), pixelize.SpriteSize.parse(size), white_to_transparent)
    assert sprite.size == expected


def test_every_opaque_pixel_is_endesga_32_or_outline_black() -> None:
    sprite = pixelize.pixelize(raw_art(), pixelize.SpriteSize.parse("1x2"), white_to_transparent)
    colours = {pixel[:3] for pixel in sprite.getdata() if opaque(pixel)}
    assert colours <= PALETTE | {(0, 0, 0)}
    assert colours & PALETTE
    assert {pixel[3] for pixel in sprite.getdata()} <= {0, 255}


def test_outline_is_closed_and_inside_the_padding() -> None:
    sprite = pixelize.pixelize(raw_art(), pixelize.SpriteSize.parse("2x2"), white_to_transparent)
    width, height = sprite.size
    for y in range(height):
        for x in range(width):
            pixel = sprite.getpixel((x, y))
            if not opaque(pixel) or pixel[:3] == (0, 0, 0):
                continue
            assert 0 < x < width - 1 and 0 < y < height - 1, f"art pixel {(x, y)} touches the canvas edge"
            for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                assert opaque(sprite.getpixel((nx, ny))), f"art pixel {(x, y)} touches transparency at {(nx, ny)}"


def test_outline_pixels_only_border_the_art() -> None:
    sprite = pixelize.pixelize(raw_art(), pixelize.SpriteSize.parse("1x1"), white_to_transparent)
    width, height = sprite.size
    for y in range(height):
        for x in range(width):
            if sprite.getpixel((x, y)) != pixelize.OUTLINE_RGBA:
                continue
            neighbours = [(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)]
            assert any(
                0 <= nx < width and 0 <= ny < height and sprite.getpixel((nx, ny))[:3] in PALETTE
                and opaque(sprite.getpixel((nx, ny)))
                for nx, ny in neighbours
            )


def test_output_is_deterministic() -> None:
    size = pixelize.SpriteSize.parse("1x3")
    first = pixelize.pixelize(raw_art(), size, white_to_transparent)
    second = pixelize.pixelize(raw_art(), size, white_to_transparent)
    assert first.tobytes() == second.tobytes()


def test_blank_image_is_rejected() -> None:
    with pytest.raises(ValueError, match="no opaque pixels"):
        pixelize.pixelize(Image.new("RGBA", (10, 10), WHITE), pixelize.SpriteSize.parse("1x1"), white_to_transparent)


@pytest.mark.parametrize("text", ["0x1", "2", "1*2", "10x1"])
def test_bad_size_is_rejected(text: str) -> None:
    with pytest.raises(ValueError, match="columns x rows"):
        pixelize.SpriteSize.parse(text)


def test_box_resize_does_not_bleed_transparent_rgb() -> None:
    image = Image.new("RGBA", (256, 256), (255, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.rectangle((64, 64, 192, 192), fill=(255, 255, 255, 255))

    sprite = pixelize.pixelize(image, pixelize.SpriteSize.parse("1x1"), None)
    art_colours = {pixel[:3] for pixel in sprite.getdata() if opaque(pixel) and pixel != pixelize.OUTLINE_RGBA}
    assert art_colours == {(255, 255, 255)}


def test_cli_writes_sprite_without_rembg(tmp_path: Path) -> None:
    source = tmp_path / "raw.png"
    white_to_transparent(raw_art()).save(source)

    assert pixelize.main(["--input", str(source), "--code", "POP_CAT", "--size", "1x2", "--out", str(tmp_path), "--no-rembg"]) == 0

    with Image.open(tmp_path / "POP_CAT.png") as written:
        assert written.size == (64, 128)


def test_cli_rejects_non_item_code(tmp_path: Path) -> None:
    with pytest.raises(SystemExit):
        pixelize.main(["--input", "x.png", "--code", "pop-cat", "--size", "1x2", "--out", str(tmp_path), "--no-rembg"])

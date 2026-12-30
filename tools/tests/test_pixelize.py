import hashlib
import io
from collections.abc import Callable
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


ITEM_MODE_DIGESTS = {
    "1x1": "56aaf688a892888a7a87c69d540dde288a391120050ab7555d72d9d11dd4b965",
    "1x2": "e9fd3197a2a5f8d64801a0a2b13b83fd7547df2e12e313066067482841ea0c3a",
    "2x2": "4cdb6db80e770fff2a22ad94653dc284563a0d430988309ca7dcbe521774fcdc",
    "1x3": "ad9999b1362cb5aed609a6f6df85d59bb67823c89e83c527266e4f438f60e95a",
}


@pytest.mark.parametrize(("size", "digest"), ITEM_MODE_DIGESTS.items())
def test_item_sprite_mode_output_is_unchanged_by_the_ui_mode(size: str, digest: str) -> None:
    sprite = pixelize.pixelize(raw_art(), pixelize.SpriteSize.parse(size), white_to_transparent)
    assert hashlib.sha256(sprite.tobytes()).hexdigest() == digest


UI_OUTLINE = pixelize.UI_OUTLINE_RGBA


def ui_art(
    frame: str,
    fit: pixelize.Fit,
    backdrop: pixelize.Backdrop | None = None,
    outline: bool = False,
) -> pixelize.UiArt:
    return pixelize.UiArt(
        pixelize.UiFrame.parse(frame), fit, backdrop or pixelize.Cutout(white_to_transparent), outline
    )


def three_bands(width: int = 300, height: int = 100) -> Image.Image:
    image = Image.new("RGBA", (width, height))
    draw = ImageDraw.Draw(image)
    third = width // 3
    draw.rectangle((0, 0, third - 1, height - 1), fill=(228, 59, 68, 255))
    draw.rectangle((third, 0, 2 * third - 1, height - 1), fill=(99, 199, 77, 255))
    draw.rectangle((2 * third, 0, width - 1, height - 1), fill=(0, 153, 219, 255))
    return image


def opaque_bbox(image: Image.Image) -> tuple[int, int, int, int]:
    bbox = image.getchannel("A").getbbox()
    assert bbox is not None
    return bbox


def png_bytes(image: Image.Image) -> bytes:
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


@pytest.mark.parametrize(
    "art",
    [
        ui_art("1312x736", pixelize.Cover(), pixelize.Opaque()),
        ui_art("40x24", pixelize.Cover()),
        ui_art("24x40", pixelize.Contain()),
        ui_art("192x192", pixelize.Contain(baseline=188), outline=True),
        ui_art("17x5", pixelize.Contain(), outline=True),
    ],
    ids=lambda art: f"{art.frame.width}x{art.frame.height}-{type(art.fit).__name__}",
)
def test_ui_mode_fills_its_frame_with_endesga_32_and_hard_alpha(art: pixelize.UiArt) -> None:
    image = pixelize.pixelize_ui(raw_art(), art)
    assert image.mode == "RGBA"
    assert image.size == (art.frame.width, art.frame.height)
    assert {pixel[:3] for pixel in image.getdata() if opaque(pixel)} <= PALETTE
    assert {pixel[3] for pixel in image.getdata()} <= {0, 255}


def test_ui_cover_opaque_scales_to_fill_and_crops_both_sides_evenly() -> None:
    image = pixelize.pixelize_ui(three_bands(), ui_art("32x32", pixelize.Cover(), pixelize.Opaque()))
    assert set(image.getdata()) == {(99, 199, 77, 255)}


def test_ui_cover_opaque_ignores_source_alpha() -> None:
    source = three_bands()
    source.putalpha(0)
    image = pixelize.pixelize_ui(source, ui_art("30x10", pixelize.Cover(), pixelize.Opaque()))
    assert {pixel[3] for pixel in image.getdata()} == {255}


def test_ui_cover_cutout_keeps_the_layout_and_clears_the_background() -> None:
    source = Image.new("RGBA", (200, 100), WHITE)
    ImageDraw.Draw(source).rectangle((0, 0, 49, 99), fill=(228, 59, 68, 255))
    image = pixelize.pixelize_ui(source, ui_art("40x20", pixelize.Cover()))
    assert opaque_bbox(image) == (0, 0, 10, 20)


def test_ui_contain_keeps_aspect_and_centres_horizontally() -> None:
    image = pixelize.pixelize_ui(raw_art(300, 500), ui_art("120x100", pixelize.Contain()))
    left, top, right, bottom = opaque_bbox(image)
    assert 98 <= bottom - top <= 100
    assert abs(left - (120 - right)) <= 1
    assert abs((right - left) - 58) <= 2


def test_ui_contain_without_baseline_centres_vertically() -> None:
    image = pixelize.pixelize_ui(raw_art(500, 300), ui_art("100x120", pixelize.Contain()))
    _, top, _, bottom = opaque_bbox(image)
    assert abs(top - (120 - bottom)) <= 2


@pytest.mark.parametrize("outline", [False, True])
def test_ui_contain_baseline_puts_the_lowest_opaque_row_on_y(outline: bool) -> None:
    image = pixelize.pixelize_ui(raw_art(), ui_art("192x192", pixelize.Contain(baseline=188), outline=outline))
    _, top, _, bottom = opaque_bbox(image)
    assert bottom - 1 == 188
    assert top >= 0


def test_ui_outline_is_the_darkest_endesga_colour_around_the_art() -> None:
    image = pixelize.pixelize_ui(raw_art(), ui_art("64x64", pixelize.Contain(), outline=True))
    width, height = image.size
    for y in range(height):
        for x in range(width):
            if not opaque(image.getpixel((x, y))):
                continue
            neighbours = ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
            on_rim = any(
                not (0 <= nx < width and 0 <= ny < height) or not opaque(image.getpixel((nx, ny)))
                for nx, ny in neighbours
            )
            if on_rim:
                assert image.getpixel((x, y)) == UI_OUTLINE, f"rim pixel {(x, y)} is not the outline"
    assert UI_OUTLINE[:3] in PALETTE


def test_ui_without_outline_adds_no_outline_pixels() -> None:
    image = pixelize.pixelize_ui(raw_art(), ui_art("64x64", pixelize.Contain()))
    assert UI_OUTLINE not in set(image.getdata())


def test_ui_cutout_runs_the_background_remover() -> None:
    calls: list[tuple[int, int]] = []

    def remover(image: Image.Image) -> Image.Image:
        calls.append(image.size)
        return white_to_transparent(image)

    pixelize.pixelize_ui(raw_art(), ui_art("32x32", pixelize.Contain(), pixelize.Cutout(remover)))
    assert calls == [(300, 500)]


def test_ui_output_bytes_are_deterministic() -> None:
    art = ui_art("96x64", pixelize.Contain(baseline=60), outline=True)
    assert png_bytes(pixelize.pixelize_ui(raw_art(), art)) == png_bytes(pixelize.pixelize_ui(raw_art(), art))


@pytest.mark.parametrize(
    ("make", "message"),
    [
        (lambda: ui_art("32x32", pixelize.Contain(), pixelize.Opaque()), "--opaque needs --fit cover"),
        (
            lambda: ui_art("32x32", pixelize.Cover(), pixelize.Opaque(), outline=True),
            "--outline needs a transparent",
        ),
        (lambda: ui_art("32x32", pixelize.Contain(baseline=32)), "baseline"),
        (lambda: ui_art("32x32", pixelize.Contain(baseline=-1)), "baseline"),
        (lambda: ui_art("2x2", pixelize.Contain(), outline=True), "too small"),
    ],
)
def test_ui_art_rejects_contradictory_settings(make: Callable[[], pixelize.UiArt], message: str) -> None:
    with pytest.raises(ValueError, match=message):
        make()


@pytest.mark.parametrize("text", ["0x5", "5", "5*5", "-3x4", "x4"])
def test_bad_frame_is_rejected(text: str) -> None:
    with pytest.raises(ValueError, match="width x height"):
        pixelize.UiFrame.parse(text)


def test_ui_frame_accepts_any_pixel_size() -> None:
    assert pixelize.UiFrame.parse("1312×736") == pixelize.UiFrame(1312, 736)


def test_cli_ui_mode_writes_the_named_file_byte_identically(tmp_path: Path) -> None:
    source = tmp_path / "raw.png"
    raw_art().save(source)
    argv = ["--input", str(source), "--frame", "48x40", "--name", "market-bg-far", "--fit", "cover", "--opaque"]

    assert pixelize.main([*argv, "--out", str(tmp_path / "a")]) == 0
    assert pixelize.main([*argv, "--out", str(tmp_path / "b")]) == 0

    first = (tmp_path / "a" / "market-bg-far.png").read_bytes()
    assert first == (tmp_path / "b" / "market-bg-far.png").read_bytes()
    with Image.open(tmp_path / "a" / "market-bg-far.png") as written:
        assert written.size == (48, 40)
        assert {pixel[3] for pixel in written.convert("RGBA").getdata()} == {255}


def test_cli_ui_mode_contain_with_baseline_and_outline(tmp_path: Path) -> None:
    source = tmp_path / "raw.png"
    white_to_transparent(raw_art()).save(source)
    argv = ["--input", str(source), "--frame", "64x64", "--name", "shopkeeper-idle", "--fit", "contain"]

    assert pixelize.main([*argv, "--baseline", "60", "--outline", "--no-rembg", "--out", str(tmp_path)]) == 0

    with Image.open(tmp_path / "shopkeeper-idle.png") as written:
        image = written.convert("RGBA")
    assert opaque_bbox(image)[3] - 1 == 60
    assert UI_OUTLINE in set(image.getdata())


def test_ui_mode_defaults_to_the_market_folder() -> None:
    assert pixelize.DEFAULT_UI_OUT_DIR == pixelize.REPO_ROOT / "frontend" / "public" / "assets" / "ui" / "market"


@pytest.mark.parametrize(
    "extra",
    [
        ["--frame", "32x32", "--name", "Market-Bg", "--fit", "cover", "--opaque"],
        ["--frame", "32x32", "--name", "market-bg", "--fit", "cover", "--opaque", "--code", "POP_CAT"],
        ["--frame", "32x32", "--name", "market-bg", "--fit", "cover", "--opaque", "--size", "1x1"],
        ["--frame", "32x32", "--name", "market-bg"],
        ["--frame", "32x32", "--fit", "cover", "--opaque"],
        ["--frame", "32x32", "--name", "market-bg", "--fit", "cover", "--baseline", "10"],
        ["--frame", "32x32", "--name", "market-bg", "--fit", "contain", "--opaque"],
        ["--code", "POP_CAT", "--size", "1x2", "--fit", "cover"],
        ["--code", "POP_CAT", "--size", "1x2", "--outline"],
        ["--code", "POP_CAT"],
    ],
)
def test_cli_rejects_mixed_or_incomplete_modes(tmp_path: Path, extra: list[str]) -> None:
    with pytest.raises(SystemExit):
        pixelize.main(["--input", "x.png", "--out", str(tmp_path), *extra])


MAGENTA = (254, 1, 252, 255)


def test_magenta_key_clears_the_key_and_magenta_tinted_overlays_only() -> None:
    kept = [(104, 56, 108, 255), (181, 80, 136, 255), (200, 40, 40, 255), (255, 255, 255, 255), (20, 16, 37, 255)]
    keyed = [MAGENTA, (255, 0, 255, 255), (255, 180, 255, 255), (172, 25, 182, 255)]
    source = Image.new("RGBA", (len(kept) + len(keyed), 1))
    source.putdata([*kept, *keyed])

    out = list(pixelize.magenta_key(source).getdata())

    assert out[: len(kept)] == kept
    assert [pixel[3] for pixel in out[len(kept) :]] == [0] * len(keyed)


def seated_on_magenta(prop: bool) -> Image.Image:
    image = Image.new("RGBA", (400, 400), MAGENTA)
    draw = ImageDraw.Draw(image)
    draw.rectangle((150, 200, 250, 389), fill=(162, 38, 51, 255))
    if prop:
        draw.rectangle((0, 0, 80, 80), fill=(234, 212, 170, 255))
    return image


def test_ui_contain_source_box_keeps_the_seat_still_when_other_content_changes() -> None:
    box = pixelize.SourceBox.parse("0,0,400,390")
    art = ui_art("96x96", pixelize.Contain(baseline=92, source_box=box), pixelize.Cutout(pixelize.magenta_key))

    plain = pixelize.pixelize_ui(seated_on_magenta(prop=False), art)
    with_prop = pixelize.pixelize_ui(seated_on_magenta(prop=True), art)

    seat = (0, 40, 96, 96)
    assert plain.crop(seat).tobytes() == with_prop.crop(seat).tobytes()
    assert opaque_bbox(plain)[3] - 1 == 92


def test_ui_contain_source_box_must_lie_inside_the_image() -> None:
    art = ui_art("32x32", pixelize.Contain(source_box=pixelize.SourceBox.parse("0,0,500,500")))
    with pytest.raises(ValueError, match="outside the 300x500 input"):
        pixelize.pixelize_ui(raw_art(), art)


@pytest.mark.parametrize("text", ["0,0,10", "10,0,5,5", "0,5,5,5", "-1,0,5,5", "a,b,c,d"])
def test_bad_source_box_is_rejected(text: str) -> None:
    with pytest.raises(ValueError, match="left,top,right,bottom"):
        pixelize.SourceBox.parse(text)


def test_cli_magenta_key_writes_a_cutout(tmp_path: Path) -> None:
    source = tmp_path / "raw.png"
    seated_on_magenta(prop=True).save(source)
    argv = ["--input", str(source), "--frame", "96x96", "--name", "shopkeeper-idle", "--fit", "contain"]

    assert pixelize.main([*argv, "--source-box", "0,0,400,390", "--magenta-key", "--out", str(tmp_path)]) == 0

    with Image.open(tmp_path / "shopkeeper-idle.png") as written:
        image = written.convert("RGBA")
    assert image.getpixel((0, 95))[3] == 0
    assert {pixel[:3] for pixel in image.getdata() if opaque(pixel)} <= PALETTE


@pytest.mark.parametrize(
    "extra",
    [
        ["--fit", "contain", "--magenta-key", "--no-rembg"],
        ["--fit", "cover", "--magenta-key", "--opaque"],
        ["--fit", "contain", "--source-box", "0,0,10"],
    ],
)
def test_cli_rejects_contradictory_background_and_box_flags(tmp_path: Path, extra: list[str]) -> None:
    with pytest.raises(SystemExit):
        pixelize.main(["--input", "x.png", "--frame", "32x32", "--name", "market-bg", "--out", str(tmp_path), *extra])


def watermarked_scene() -> Image.Image:
    image = Image.new("RGBA", (400, 200), (62, 39, 49, 255))
    ImageDraw.Draw(image).rectangle((340, 150, 399, 199), fill=(139, 155, 180, 255))
    return image


def test_ui_cover_source_box_fills_the_frame_from_that_rectangle_only() -> None:
    box = pixelize.SourceBox.parse("0,0,320,160")
    art = ui_art("64x32", pixelize.Cover(source_box=box), pixelize.Opaque())

    out = pixelize.pixelize_ui(watermarked_scene(), art)

    assert out.size == (64, 32)
    assert {pixel[:3] for pixel in out.getdata()} == {(62, 39, 49)}


def test_cli_cover_accepts_a_source_box(tmp_path: Path) -> None:
    source = tmp_path / "raw.png"
    watermarked_scene().save(source)
    argv = ["--input", str(source), "--frame", "64x32", "--name", "market-bg-far", "--fit", "cover", "--opaque"]

    assert pixelize.main([*argv, "--source-box", "0,0,320,160", "--out", str(tmp_path)]) == 0

    with Image.open(tmp_path / "market-bg-far.png") as written:
        assert (139, 155, 180) not in {pixel[:3] for pixel in written.convert("RGBA").getdata()}

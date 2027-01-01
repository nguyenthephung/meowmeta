"""Unit tests for tools/frames_to_gif.py using synthetic PNG frames."""

from __future__ import annotations

from pathlib import Path

import pytest
from PIL import Image, ImageDraw

from frames_to_gif import frame_durations_ms, frames_to_gif, main


def _write_synthetic_frames(frames_dir: Path, count: int, size: tuple[int, int] = (320, 180)) -> None:
    frames_dir.mkdir(parents=True, exist_ok=True)
    w, h = size
    for i in range(count):
        img = Image.new("RGB", (w, h), (31, 23, 18))
        draw = ImageDraw.Draw(img)
        x = int((i / max(1, count - 1)) * (w - 40))
        draw.rectangle([x, h // 3, x + 36, h // 3 + 36], fill=(254, 174, 52))
        draw.ellipse([w - x - 36, h // 2, w - x, h // 2 + 28], fill=(44, 232, 245))
        img.save(frames_dir / f"frame_{i:04d}.png", format="PNG")


def test_frame_durations_ms_matches_15fps_total() -> None:
    durations = frame_durations_ms(120, 15)
    assert len(durations) == 120
    assert all(d % 10 == 0 and d > 0 for d in durations)
    assert sum(durations) == 8000


def test_frames_to_gif_builds_8s_15fps_gif(tmp_path: Path) -> None:
    frames_dir = tmp_path / "frames"
    output = tmp_path / "out" / "demo-preview.gif"
    _write_synthetic_frames(frames_dir, count=120, size=(320, 180))

    result = frames_to_gif(
        frames_dir,
        output,
        fps=15,
        width=800,
        height=450,
        encoder="pillow",
    )

    assert result == output
    assert output.is_file()
    assert output.stat().st_size < 5_000_000

    with Image.open(output) as im:
        assert im.format == "GIF"
        assert im.size == (800, 450)
        assert im.n_frames == 120
        total_ms = 0
        for idx in range(im.n_frames):
            im.seek(idx)
            total_ms += im.info.get("duration", 0)
        assert 7500 <= total_ms <= 8500


def test_frames_to_gif_raises_on_empty_or_missing_dir(tmp_path: Path) -> None:
    with pytest.raises(ValueError, match="does not exist"):
        frames_to_gif(tmp_path / "missing", tmp_path / "out.gif", encoder="pillow")

    empty = tmp_path / "empty"
    empty.mkdir()
    with pytest.raises(ValueError, match="no PNG frames"):
        frames_to_gif(empty, tmp_path / "out.gif", encoder="pillow")


def test_frames_to_gif_enforces_max_bytes_budget(tmp_path: Path) -> None:
    frames_dir = tmp_path / "frames"
    output = tmp_path / "tiny.gif"
    _write_synthetic_frames(frames_dir, count=6, size=(160, 90))

    with pytest.raises(RuntimeError, match="exceeds max_bytes"):
        frames_to_gif(
            frames_dir,
            output,
            fps=15,
            width=160,
            height=90,
            max_bytes=50,
            encoder="pillow",
        )


def test_cli_main_encodes_frames(tmp_path: Path) -> None:
    frames_dir = tmp_path / "frames"
    output = tmp_path / "cli.gif"
    _write_synthetic_frames(frames_dir, count=15, size=(160, 90))

    exit_code = main(
        [
            "--frames-dir",
            str(frames_dir),
            "--output",
            str(output),
            "--fps",
            "15",
            "--width",
            "320",
            "--height",
            "180",
            "--encoder",
            "pillow",
        ]
    )
    assert exit_code == 0
    assert output.is_file()
    with Image.open(output) as im:
        assert im.size == (320, 180)
        assert im.n_frames == 15

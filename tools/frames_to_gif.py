"""Convert captured PNG frames or a WebM clip into an optimized MeowMeta demo GIF."""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Sequence

from PIL import Image

DEFAULT_FPS = 15
DEFAULT_WIDTH = 800
DEFAULT_HEIGHT = 450
DEFAULT_MAX_BYTES = 5_000_000
DEFAULT_COLORS = 128

_RESAMPLE_FILTERS = {
    "lanczos": Image.Resampling.LANCZOS,
    "nearest": Image.Resampling.NEAREST,
}


def frame_durations_ms(frame_count: int, fps: int) -> list[int]:
    """Compute per-frame GIF delays in 10ms centisecond ticks matching fps closely."""
    if frame_count <= 0:
        raise ValueError("frame_count must be positive")
    if fps <= 0:
        raise ValueError("fps must be positive")

    durations: list[int] = []
    target_ms = 0.0
    actual_ms = 0
    step_ms = 1000.0 / fps
    for _ in range(frame_count):
        target_ms += step_ms
        tick_ms = max(10, round((target_ms - actual_ms) / 10.0) * 10)
        durations.append(tick_ms)
        actual_ms += tick_ms
    return durations


def _collect_frame_paths(frames_dir: Path) -> list[Path]:
    if not frames_dir.is_dir():
        raise ValueError(f"frames directory does not exist: {frames_dir}")
    paths = sorted(p for p in frames_dir.iterdir() if p.is_file() and p.suffix.lower() == ".png")
    if not paths:
        raise ValueError(f"no PNG frames found in {frames_dir}")
    return paths


def _encode_with_ffmpeg(
    frames_dir: Path,
    output_path: Path,
    *,
    fps: int,
    width: int,
    height: int,
    colors: int,
    resample: str,
) -> Path:
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg is None:
        raise RuntimeError("ffmpeg is not available in PATH")

    scale_flags = "neighbor" if resample == "nearest" else "lanczos"
    pattern = str(frames_dir / "frame_%04d.png")
    vf = (
        f"fps={fps},scale={width}:{height}:flags={scale_flags},"
        f"split[s0][s1];"
        f"[s0]palettegen=max_colors={colors}:stats_mode=diff[p];"
        f"[s1][p]paletteuse=dither=bayer:bayer_scale=3"
    )
    output_path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            ffmpeg,
            "-y",
            "-framerate",
            str(fps),
            "-i",
            pattern,
            "-vf",
            vf,
            "-loop",
            "0",
            str(output_path),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )
    return output_path


def video_to_gif(
    video_path: Path,
    output_path: Path,
    *,
    start_sec: float,
    duration_sec: float,
    fps: int = DEFAULT_FPS,
    width: int = DEFAULT_WIDTH,
    height: int = DEFAULT_HEIGHT,
    colors: int = DEFAULT_COLORS,
    max_bytes: int = DEFAULT_MAX_BYTES,
    resample: str = "lanczos",
) -> Path:
    """Cut a highlight clip from a WebM video into an optimized GIF using ffmpeg."""
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg is None:
        raise RuntimeError(
            "ffmpeg is not installed; use --frames-dir (Pillow fallback) to build the GIF"
        )
    if not video_path.is_file():
        raise ValueError(f"video file does not exist: {video_path}")

    scale_flags = "neighbor" if resample == "nearest" else "lanczos"
    output_path.parent.mkdir(parents=True, exist_ok=True)

    attempts = [
        (width, height, colors),
        (width, height, min(colors, 96)),
        (min(width, 640), min(height, 360), min(colors, 96)),
        (min(width, 640), min(height, 360), min(colors, 64)),
    ]
    for w, h, max_colors in attempts:
        vf = (
            f"fps={fps},scale={w}:{h}:flags={scale_flags},"
            f"split[s0][s1];"
            f"[s0]palettegen=max_colors={max_colors}:stats_mode=diff[p];"
            f"[s1][p]paletteuse=dither=bayer:bayer_scale=3"
        )
        subprocess.run(
            [
                ffmpeg,
                "-y",
                "-ss",
                f"{start_sec:.3f}",
                "-t",
                f"{duration_sec:.3f}",
                "-i",
                str(video_path),
                "-vf",
                vf,
                "-loop",
                "0",
                str(output_path),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
        )
        if output_path.stat().st_size <= max_bytes:
            return output_path

    actual = output_path.stat().st_size
    raise RuntimeError(f"GIF exceeds max_bytes ({actual} > {max_bytes})")


def _encode_with_pillow(
    frame_paths: Sequence[Path],
    output_path: Path,
    *,
    fps: int,
    width: int,
    height: int,
    colors: int,
    resample: str,
) -> Path:
    resampler = _RESAMPLE_FILTERS[resample]
    quantized_frames: list[Image.Image] = []
    for path in frame_paths:
        with Image.open(path) as img:
            rgb = img.convert("RGB")
            if rgb.size != (width, height):
                rgb = rgb.resize((width, height), resampler)
            quantized = rgb.quantize(
                colors=colors,
                method=Image.Quantize.FASTOCTREE,
                dither=Image.Dither.FLOYDSTEINBERG,
            )
            quantized_frames.append(quantized)

    durations = frame_durations_ms(len(quantized_frames), fps)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    quantized_frames[0].save(
        output_path,
        format="GIF",
        save_all=True,
        append_images=quantized_frames[1:],
        duration=durations,
        loop=0,
        optimize=True,
        disposal=2,
    )
    return output_path


def frames_to_gif(
    frames_dir: Path,
    output_path: Path,
    *,
    fps: int = DEFAULT_FPS,
    width: int = DEFAULT_WIDTH,
    height: int = DEFAULT_HEIGHT,
    colors: int = DEFAULT_COLORS,
    max_bytes: int = DEFAULT_MAX_BYTES,
    resample: str = "lanczos",
    encoder: str = "auto",
) -> Path:
    """Encode sorted PNG frames in frames_dir into an optimized GIF under max_bytes."""
    if resample not in _RESAMPLE_FILTERS:
        raise ValueError(f"unsupported resample filter: {resample}")
    if encoder not in ("auto", "ffmpeg", "pillow"):
        raise ValueError(f"unsupported encoder: {encoder}")

    frame_paths = _collect_frame_paths(frames_dir)
    use_ffmpeg = encoder == "ffmpeg" or (
        encoder == "auto"
        and shutil.which("ffmpeg") is not None
        and all(p.name == f"frame_{i:04d}.png" for i, p in enumerate(frame_paths))
    )

    attempts = [
        (width, height, colors),
        (width, height, min(colors, 96)),
        (min(width, 640), min(height, 360), min(colors, 96)),
        (min(width, 640), min(height, 360), min(colors, 64)),
        (min(width, 480), min(height, 270), min(colors, 48)),
    ]

    seen: set[tuple[int, int, int]] = set()
    for w, h, max_colors in attempts:
        key = (w, h, max_colors)
        if key in seen:
            continue
        seen.add(key)
        if use_ffmpeg:
            _encode_with_ffmpeg(
                frames_dir,
                output_path,
                fps=fps,
                width=w,
                height=h,
                colors=max_colors,
                resample=resample,
            )
        else:
            _encode_with_pillow(
                frame_paths,
                output_path,
                fps=fps,
                width=w,
                height=h,
                colors=max_colors,
                resample=resample,
            )
        if output_path.stat().st_size <= max_bytes:
            return output_path

    actual = output_path.stat().st_size
    raise RuntimeError(f"GIF exceeds max_bytes ({actual} > {max_bytes})")


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Convert captured PNG frames or a WebM clip to an optimized GIF."
    )
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--frames-dir", type=Path, help="Directory of sorted PNG frames")
    source.add_argument("--video", type=Path, help="Source WebM video (requires ffmpeg)")
    parser.add_argument("--output", type=Path, required=True, help="Output GIF path")
    parser.add_argument("--start", type=float, default=0.0, help="Start time in seconds (--video)")
    parser.add_argument("--duration", type=float, default=8.0, help="Clip duration in seconds (--video)")
    parser.add_argument("--fps", type=int, default=DEFAULT_FPS, help="Target frames per second")
    parser.add_argument("--width", type=int, default=DEFAULT_WIDTH, help="Target GIF width")
    parser.add_argument("--height", type=int, default=DEFAULT_HEIGHT, help="Target GIF height")
    parser.add_argument("--colors", type=int, default=DEFAULT_COLORS, help="Initial palette size")
    parser.add_argument("--max-bytes", type=int, default=DEFAULT_MAX_BYTES, help="Maximum GIF size in bytes")
    parser.add_argument(
        "--resample",
        choices=tuple(_RESAMPLE_FILTERS.keys()),
        default="lanczos",
        help="Resize filter",
    )
    parser.add_argument(
        "--encoder",
        choices=("auto", "ffmpeg", "pillow"),
        default="auto",
        help="GIF encoder backend",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    args = _build_parser().parse_args(argv)
    if args.frames_dir is not None:
        out = frames_to_gif(
            args.frames_dir,
            args.output,
            fps=args.fps,
            width=args.width,
            height=args.height,
            colors=args.colors,
            max_bytes=args.max_bytes,
            resample=args.resample,
            encoder=args.encoder,
        )
    else:
        out = video_to_gif(
            args.video,
            args.output,
            start_sec=args.start,
            duration_sec=args.duration,
            fps=args.fps,
            width=args.width,
            height=args.height,
            colors=args.colors,
            max_bytes=args.max_bytes,
            resample=args.resample,
        )
    size_mb = out.stat().st_size / 1_000_000
    print(f"wrote {out} ({size_mb:.2f} MB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))

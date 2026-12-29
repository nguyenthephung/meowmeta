"""Turn a CC0 .wav recording into a mono Ogg Vorbis file no longer than the QV5 cap of GDD 7.1.1 "Định dạng và cỡ".

Run it only on sources whose pack page states CC0; the output is a modified copy of the recording.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

from audio_report import LIMITS, Kind

SOURCE_SUFFIX = ".wav"
TARGET_SUFFIX = ".ogg"
MAX_DURATION_MS = LIMITS[Kind.SHORT].max_duration_ms
CUT_FADE_MS = 20


def downmixed(samples: np.ndarray) -> np.ndarray:
    return samples.mean(axis=1)


def trimmed(mono: np.ndarray, sample_rate_hz: int) -> np.ndarray:
    max_frames = sample_rate_hz * MAX_DURATION_MS // 1_000
    if len(mono) <= max_frames:
        return mono
    fade_frames = sample_rate_hz * CUT_FADE_MS // 1_000
    cut = mono[:max_frames].copy()
    cut[-fade_frames:] *= np.linspace(1.0, 0.0, fade_frames)
    return cut


def normalize(source: Path, target: Path) -> Path:
    """Write `source` (.wav) to `target` (.ogg Vorbis) as mono, cut to 1500 ms with a 20 ms fade at the cut."""
    if source.suffix != SOURCE_SUFFIX:
        raise ValueError(f"source must be a {SOURCE_SUFFIX} file: {source}")
    if target.suffix != TARGET_SUFFIX:
        raise ValueError(f"target must be a {TARGET_SUFFIX} file: {target}")
    samples, sample_rate_hz = sf.read(source, dtype="float64", always_2d=True)
    target.parent.mkdir(parents=True, exist_ok=True)
    sf.write(target, trimmed(downmixed(samples), sample_rate_hz), sample_rate_hz, format="OGG", subtype="VORBIS")
    return target


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="CC0 .wav recording")
    parser.add_argument("target", type=Path, help=".ogg file to write")
    args = parser.parse_args(argv)
    normalize(args.source, args.target)
    return 0


if __name__ == "__main__":
    sys.exit(main())

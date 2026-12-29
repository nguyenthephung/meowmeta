from __future__ import annotations

import math
from pathlib import Path

import numpy as np
import pytest
import soundfile as sf

import audio_report
from audio_report import Kind, Measurement

SAMPLE_RATE_HZ = 48_000


def write_wav(path: Path, samples: np.ndarray) -> Path:
    sf.write(path, samples, SAMPLE_RATE_HZ, subtype="FLOAT")
    return path


def sine(frequency_hz: int, amplitude: float, seconds: float = 1.0) -> np.ndarray:
    time = np.arange(int(SAMPLE_RATE_HZ * seconds)) / SAMPLE_RATE_HZ
    return amplitude * np.sin(2 * math.pi * frequency_hz * time)


def measurement(suffix: str, size_bytes: int = 1_000, duration_ms: int = 100, peak_dbfs: float = -6.0, centroid_hz: float = 500.0) -> Measurement:
    return Measurement(Path(f"cue{suffix}"), size_bytes, duration_ms, 1, SAMPLE_RATE_HZ, peak_dbfs, -20.0, centroid_hz)


def test_v2_report_measures_duration_channels_peak_rms_and_centroid_of_a_half_scale_sine(tmp_path: Path) -> None:
    measured = audio_report.measure(write_wav(tmp_path / "sine.wav", sine(1_000, 0.5)))
    assert (measured.duration_ms, measured.channels, measured.sample_rate_hz) == (1_000, 1, SAMPLE_RATE_HZ)
    assert measured.peak_dbfs == pytest.approx(-6.02, abs=0.01)
    assert measured.rms_dbfs == pytest.approx(-9.03, abs=0.01)
    assert measured.spectral_centroid_hz == pytest.approx(1_000, abs=5)


def test_v2_report_takes_the_peak_over_both_channels_of_a_stereo_file(tmp_path: Path) -> None:
    stereo = np.column_stack([sine(440, 0.1), sine(440, 0.8)])
    measured = audio_report.measure(write_wav(tmp_path / "stereo.wav", stereo))
    assert measured.channels == 2
    assert measured.peak_dbfs == pytest.approx(audio_report.dbfs(0.8), abs=0.01)


def test_v2_report_gives_silence_minus_infinity_and_centroid_zero(tmp_path: Path) -> None:
    measured = audio_report.measure(write_wav(tmp_path / "silence.wav", np.zeros(SAMPLE_RATE_HZ // 10)))
    assert (measured.peak_dbfs, measured.rms_dbfs, measured.spectral_centroid_hz) == (-math.inf, -math.inf, 0.0)


@pytest.mark.parametrize(
    ("kind", "candidate", "expected"),
    [
        (Kind.SHORT, measurement(".ogg", size_bytes=64_000, duration_ms=1_500), []),
        (Kind.SHORT, measurement(".ogg", size_bytes=64_001), ["64001 bytes exceeds 64000"]),
        (Kind.SHORT, measurement(".ogg", duration_ms=1_501), ["1501 ms exceeds 1500"]),
        (Kind.SHORT, measurement(".mp3"), [".mp3 is not allowed for SHORT; expected one of ('.ogg',)"]),
        (Kind.SHORT, measurement(".wav"), [".wav is not allowed for SHORT; expected one of ('.ogg',)"]),
        (Kind.STINGER, measurement(".ogg", size_bytes=200_000, duration_ms=4_000), []),
        (Kind.STINGER, measurement(".ogg", size_bytes=200_001), ["200001 bytes exceeds 200000"]),
        (Kind.LOOP, measurement(".mp3", size_bytes=1_500_000, duration_ms=90_000), []),
        (Kind.LOOP, measurement(".mp3", size_bytes=1_500_001), ["1500001 bytes exceeds 1500000"]),
        (Kind.LOOP, measurement(".wav"), [".wav is not allowed for LOOP; expected one of ('.ogg', '.mp3')"]),
    ],
)
def test_qv5_format_size_and_duration_limits_per_kind(kind: Kind, candidate: Measurement, expected: list[str]) -> None:
    assert audio_report.limit_findings(candidate, kind) == expected


@pytest.mark.parametrize(
    ("kind", "candidate", "gain_permille", "expected"),
    [
        (Kind.SHORT, measurement(".ogg", peak_dbfs=-1.0, centroid_hz=3_000.0), 1_000, []),
        (Kind.SHORT, measurement(".ogg", peak_dbfs=-0.9), 1_000, ["peak -0.90 dBFS at gainPermille 1000 exceeds -1.0"]),
        (Kind.SHORT, measurement(".ogg", peak_dbfs=1.8), 700, []),
        (Kind.SHORT, measurement(".ogg", centroid_hz=3_001.0), 1_000, ["spectral centroid 3001 Hz exceeds 3000"]),
        (Kind.LOOP, measurement(".mp3", centroid_hz=6_000.0), 1_000, []),
        (Kind.STINGER, measurement(".ogg", peak_dbfs=0.0), 0, []),
    ],
)
def test_v2_played_peak_and_centroid_thresholds(kind: Kind, candidate: Measurement, gain_permille: int, expected: list[str]) -> None:
    assert audio_report.threshold_findings(candidate, kind, gain_permille) == expected


@pytest.mark.parametrize(
    ("cue", "kind"),
    [
        ({"channel": "music", "loopStartMs": 0, "loopEndMs": 1_000}, Kind.LOOP),
        ({"channel": "music"}, Kind.STINGER),
        ({"channel": "sfx"}, Kind.SHORT),
        ({"channel": "voice"}, Kind.SHORT),
    ],
)
def test_v2_manifest_cue_maps_to_its_limit_kind(cue: dict, kind: Kind) -> None:
    assert audio_report.kind_of(cue) is kind

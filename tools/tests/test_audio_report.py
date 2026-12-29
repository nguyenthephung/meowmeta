from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
import pytest
import soundfile as sf

import audio_report
from audio_report import Kind, Measurement

SAMPLE_RATE_HZ = 48_000
MANIFEST_OF_SYNTH_PLACEHOLDERS = Path(__file__).parent / "fixtures" / "audio-manifest" / "valid" / "every-cue-a-synth-placeholder.json"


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
        (Kind.LOOP, measurement(".mp3", size_bytes=4_000_000, duration_ms=96_000), []),
        (Kind.LOOP, measurement(".mp3", size_bytes=4_000_001), ["4000001 bytes exceeds 4000000"]),
        (Kind.LOOP, measurement(".wav"), [".wav is not allowed for LOOP; expected one of ('.ogg', '.mp3')"]),
    ],
)
def test_qv5_format_size_and_duration_limits_per_kind(kind: Kind, candidate: Measurement, expected: list[str]) -> None:
    assert audio_report.limit_findings(candidate, kind) == expected


@pytest.mark.parametrize(
    ("candidate", "gain_permille", "expected"),
    [
        (measurement(".ogg", peak_dbfs=-1.0), 1_000, []),
        (measurement(".ogg", peak_dbfs=-0.9), 1_000, ["peak -0.90 dBFS at gainPermille 1000 exceeds -1.0"]),
        (measurement(".ogg", peak_dbfs=1.8), 700, []),
        (measurement(".ogg", peak_dbfs=-6.0, centroid_hz=9_000.0), 1_000, []),
        (measurement(".ogg", peak_dbfs=0.0), 0, []),
    ],
)
def test_v2_played_peak_above_minus_1_dbfs_is_the_only_loudness_finding(candidate: Measurement, gain_permille: int, expected: list[str]) -> None:
    assert audio_report.played_peak_findings(candidate, gain_permille) == expected


@pytest.mark.parametrize(
    ("kind", "centroid_hz", "expected"),
    [
        (Kind.SHORT, 3_000.0, False),
        (Kind.SHORT, 3_001.0, True),
        (Kind.LOOP, 6_000.0, False),
        (Kind.STINGER, 6_000.0, False),
    ],
)
def test_v2_only_an_sfx_or_voice_file_above_3000_hz_centroid_goes_on_the_listen_again_list(kind: Kind, centroid_hz: float, expected: bool) -> None:
    assert audio_report.needs_listening(measurement(".ogg", centroid_hz=centroid_hz), kind) is expected


def write_manifest_with_coin_cue(audio_dir: Path, coin_cue: dict) -> None:
    manifest = json.loads(MANIFEST_OF_SYNTH_PLACEHOLDERS.read_text(encoding="utf-8"))
    manifest["cues"]["sfx.coin"] = coin_cue
    (audio_dir / audio_report.MANIFEST_NAME).write_text(json.dumps(manifest), encoding="utf-8")


def write_manifest_with_one_bright_sfx(audio_dir: Path, amplitude: float) -> None:
    (audio_dir / "sfx").mkdir()
    sf.write(audio_dir / "sfx" / "coin.ogg", sine(6_000, amplitude, seconds=0.2), SAMPLE_RATE_HZ, format="OGG", subtype="VORBIS")
    write_manifest_with_coin_cue(
        audio_dir,
        {"source": "FILE", "channel": "sfx", "path": "sfx/coin.ogg", "gainPermille": 1000, "license": "CC0", "sourceUrl": "https://example.org"},
    )


def test_v2_manifest_report_lists_a_bright_sfx_under_user_nghe_lai_without_a_finding(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    write_manifest_with_one_bright_sfx(tmp_path, amplitude=0.5)

    findings = audio_report.report_manifest(tmp_path)

    listen_again = capsys.readouterr().out.split("user nghe lại")[1].splitlines()
    assert findings == []
    assert listen_again[0].startswith(": 1 file")
    assert listen_again[1].split("\t")[:2] == ["  sfx.coin", "coin.ogg"]


def test_v2_manifest_report_still_fails_a_file_played_above_minus_1_dbfs(tmp_path: Path) -> None:
    write_manifest_with_one_bright_sfx(tmp_path, amplitude=0.99)

    findings = audio_report.report_manifest(tmp_path)

    assert len(findings) == 1
    assert findings[0].startswith("sfx.coin: peak ")


def test_v2_manifest_report_turns_a_file_cue_without_path_and_gain_into_findings(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    write_manifest_with_coin_cue(tmp_path, {"source": "FILE", "channel": "sfx", "license": "CC0", "sourceUrl": "https://example.org"})
    findings = audio_report.report_manifest(tmp_path)
    assert findings == [
        "audio-manifest.json $.cues['sfx.coin']: 'path' is a required property",
        "audio-manifest.json $.cues['sfx.coin']: 'gainPermille' is a required property",
    ]
    assert capsys.readouterr().out == ""


def test_v2_manifest_report_turns_text_that_is_not_json_into_a_finding(tmp_path: Path) -> None:
    (tmp_path / audio_report.MANIFEST_NAME).write_text('{ "version": 1, "cues": { }', encoding="utf-8")
    findings = audio_report.report_manifest(tmp_path)
    assert len(findings) == 1
    assert findings[0].startswith("audio-manifest.json: not JSON: ")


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

from __future__ import annotations

import math
from pathlib import Path

import numpy as np
import pytest
import soundfile as sf

import audio_report
import normalize_audio
from audio_report import Kind

SAMPLE_RATE_HZ = 44_100


def sine(amplitude: float, seconds: float, frequency_hz: int = 440) -> np.ndarray:
    time = np.arange(int(SAMPLE_RATE_HZ * seconds)) / SAMPLE_RATE_HZ
    return amplitude * np.sin(2 * math.pi * frequency_hz * time)


def write_wav(path: Path, samples: np.ndarray) -> Path:
    sf.write(path, samples, SAMPLE_RATE_HZ, subtype="PCM_16")
    return path


def test_qv5_normalize_writes_a_mono_ogg_vorbis_file_at_the_source_sample_rate(tmp_path: Path) -> None:
    source = write_wav(tmp_path / "meow.wav", np.column_stack([sine(0.5, 1.0), sine(0.5, 1.0)]))

    target = normalize_audio.normalize(source, tmp_path / "meow.ogg")

    info = sf.info(target)
    assert (info.format, info.subtype, info.channels, info.samplerate) == ("OGG", "VORBIS", 1, SAMPLE_RATE_HZ)


def test_qv5_normalize_trims_a_2420_ms_recording_to_the_1500_ms_cap_and_keeps_it_within_64_kb(tmp_path: Path) -> None:
    source = write_wav(tmp_path / "long.wav", np.column_stack([sine(0.5, 2.42), sine(0.5, 2.42)]))

    measured = audio_report.measure(normalize_audio.normalize(source, tmp_path / "long.ogg"))

    assert measured.duration_ms == 1_500
    assert audio_report.limit_findings(measured, Kind.SHORT) == []


def test_qv5_normalize_keeps_the_length_of_a_recording_already_under_the_cap(tmp_path: Path) -> None:
    source = write_wav(tmp_path / "short.wav", sine(0.5, 1.127))

    assert audio_report.measure(normalize_audio.normalize(source, tmp_path / "short.ogg")).duration_ms == 1_127


def test_qv5_normalize_fades_the_cut_of_a_trimmed_recording_to_silence(tmp_path: Path) -> None:
    source = write_wav(tmp_path / "long.wav", sine(0.5, 2.0))

    samples, _ = sf.read(normalize_audio.normalize(source, tmp_path / "long.ogg"), dtype="float64")

    last_millisecond = samples[-SAMPLE_RATE_HZ // 1_000 :]
    before_the_fade = samples[-SAMPLE_RATE_HZ // 10 : -SAMPLE_RATE_HZ // 20]
    assert np.abs(last_millisecond).max() < 0.05
    assert np.abs(before_the_fade).max() == pytest.approx(0.5, abs=0.05)


def test_qv5_normalize_downmixes_by_averaging_the_channels(tmp_path: Path) -> None:
    source = write_wav(tmp_path / "left-only.wav", np.column_stack([sine(0.8, 0.5), np.zeros(SAMPLE_RATE_HZ // 2)]))

    measured = audio_report.measure(normalize_audio.normalize(source, tmp_path / "left-only.ogg"))

    assert measured.peak_dbfs == pytest.approx(audio_report.dbfs(0.4), abs=0.5)


@pytest.mark.parametrize(
    ("source_name", "target_name", "message"),
    [
        ("theme.mp3", "theme.ogg", "source must be a .wav file"),
        ("hit.flac", "hit.ogg", "source must be a .wav file"),
        ("meow.wav", "meow.mp3", "target must be a .ogg file"),
    ],
)
def test_qv5_normalize_only_turns_wav_into_ogg(tmp_path: Path, source_name: str, target_name: str, message: str) -> None:
    with pytest.raises(ValueError, match=message):
        normalize_audio.normalize(tmp_path / source_name, tmp_path / target_name)


def test_qv5_normalize_cli_writes_the_target_and_exits_0(tmp_path: Path) -> None:
    source = write_wav(tmp_path / "meow.wav", sine(0.5, 0.3))
    target = tmp_path / "out" / "meow.ogg"

    assert normalize_audio.main([str(source), str(target)]) == 0
    assert sf.info(target).channels == 1

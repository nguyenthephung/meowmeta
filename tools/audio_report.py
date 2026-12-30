"""Measure audio files and check them against GDD 7.1.1 "Âm thanh" (QV5 limits, V2 played peak) and list bright sfx / voice files for the user to hear again."""

from __future__ import annotations

import argparse
import json
import math
import sys
from dataclasses import dataclass
from enum import Enum
from pathlib import Path

import numpy as np
import soundfile as sf
from jsonschema import Draft202012Validator, ValidationError

REPO_ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = REPO_ROOT / "frontend" / "public" / "assets" / "audio"
MANIFEST_NAME = "audio-manifest.json"
SCHEMA_PATH = AUDIO_DIR / "audio-manifest.schema.json"
MAX_PLAYED_PEAK_DBFS = -1.0
MAX_TOTAL_BYTES = 10_000_000
FULL_GAIN_PERMILLE = 1000


class Kind(Enum):
    LOOP = "LOOP"
    STINGER = "STINGER"
    SHORT = "SHORT"


@dataclass(frozen=True)
class Limits:
    suffixes: tuple[str, ...]
    max_bytes: int
    max_duration_ms: int | None = None
    listen_again_above_hz: int | None = None


LIMITS = {
    Kind.LOOP: Limits(suffixes=(".ogg", ".mp3"), max_bytes=4_000_000),
    Kind.STINGER: Limits(suffixes=(".ogg", ".mp3"), max_bytes=200_000),
    Kind.SHORT: Limits(suffixes=(".ogg",), max_bytes=64_000, max_duration_ms=1_500, listen_again_above_hz=3_000),
}


@dataclass(frozen=True)
class Measurement:
    path: Path
    size_bytes: int
    duration_ms: int
    channels: int
    sample_rate_hz: int
    peak_dbfs: float
    rms_dbfs: float
    spectral_centroid_hz: float

    def played_peak_dbfs(self, gain_permille: int) -> float:
        return self.peak_dbfs + dbfs(gain_permille / FULL_GAIN_PERMILLE)


@dataclass(frozen=True)
class FileCue:
    cue_id: str
    path: Path
    kind: Kind
    gain_permille: int


def dbfs(amplitude: float) -> float:
    return 20 * math.log10(amplitude) if amplitude > 0 else -math.inf


def spectral_centroid_hz(mono: np.ndarray, sample_rate_hz: int) -> float:
    magnitudes = np.abs(np.fft.rfft(mono))
    total = float(magnitudes.sum())
    if total == 0:
        return 0.0
    frequencies = np.fft.rfftfreq(len(mono), d=1 / sample_rate_hz)
    return float((frequencies * magnitudes).sum() / total)


def measure(path: Path) -> Measurement:
    samples, sample_rate_hz = sf.read(path, dtype="float64", always_2d=True)
    frames, channels = samples.shape
    return Measurement(
        path=path,
        size_bytes=path.stat().st_size,
        duration_ms=round(frames * 1000 / sample_rate_hz),
        channels=channels,
        sample_rate_hz=sample_rate_hz,
        peak_dbfs=dbfs(float(np.abs(samples).max(initial=0.0))),
        rms_dbfs=dbfs(float(np.sqrt(np.mean(np.square(samples)))) if frames else 0.0),
        spectral_centroid_hz=spectral_centroid_hz(samples.mean(axis=1), sample_rate_hz),
    )


def limit_findings(measurement: Measurement, kind: Kind) -> list[str]:
    limits = LIMITS[kind]
    findings = []
    if measurement.path.suffix not in limits.suffixes:
        findings.append(f"{measurement.path.suffix} is not allowed for {kind.value}; expected one of {limits.suffixes}")
    if measurement.size_bytes > limits.max_bytes:
        findings.append(f"{measurement.size_bytes} bytes exceeds {limits.max_bytes}")
    if limits.max_duration_ms is not None and measurement.duration_ms > limits.max_duration_ms:
        findings.append(f"{measurement.duration_ms} ms exceeds {limits.max_duration_ms}")
    return findings


def played_peak_findings(measurement: Measurement, gain_permille: int) -> list[str]:
    played_peak = measurement.played_peak_dbfs(gain_permille)
    if played_peak > MAX_PLAYED_PEAK_DBFS:
        return [f"peak {played_peak:.2f} dBFS at gainPermille {gain_permille} exceeds {MAX_PLAYED_PEAK_DBFS}"]
    return []


def needs_listening(measurement: Measurement, kind: Kind) -> bool:
    listen_again_above_hz = LIMITS[kind].listen_again_above_hz
    return listen_again_above_hz is not None and measurement.spectral_centroid_hz > listen_again_above_hz


def kind_of(file_cue: dict) -> Kind:
    if file_cue["channel"] != "music":
        return Kind.SHORT
    return Kind.LOOP if "loopStartMs" in file_cue else Kind.STINGER


class InvalidManifest(Exception):
    def __init__(self, findings: list[str]) -> None:
        super().__init__("\n".join(findings))
        self.findings = findings


def schema_errors(manifest: object) -> list[ValidationError]:
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    return sorted(Draft202012Validator(schema).iter_errors(manifest), key=lambda error: [str(step) for step in error.absolute_path])


def valid_manifest(audio_dir: Path) -> dict:
    try:
        manifest = json.loads((audio_dir / MANIFEST_NAME).read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        raise InvalidManifest([f"{MANIFEST_NAME}: not JSON: {error}"]) from error
    errors = schema_errors(manifest)
    if errors:
        raise InvalidManifest([f"{MANIFEST_NAME} {error.json_path}: {error.message}" for error in errors])
    return manifest


def file_cues(audio_dir: Path) -> list[FileCue]:
    return [
        FileCue(cue_id, audio_dir / cue["path"], kind_of(cue), cue["gainPermille"])
        for cue_id, cue in valid_manifest(audio_dir)["cues"].items()
        if cue["source"] == "FILE"
    ]


def unreferenced_files(audio_dir: Path) -> list[Path]:
    referenced = {cue.path for cue in file_cues(audio_dir)}
    return sorted(
        path
        for path in audio_dir.rglob("*")
        if path.is_file() and path.name not in (MANIFEST_NAME, SCHEMA_PATH.name) and path not in referenced
    )


def total_bytes(audio_dir: Path) -> int:
    return sum(path.stat().st_size for path in audio_dir.rglob("*") if path.is_file())


HEADER = "\t".join(
    [
        "cue",
        "kind",
        "file",
        "bytes",
        "durationMs",
        "channels",
        "sampleRateHz",
        "peakDbfs",
        "rmsDbfs",
        "centroidHz",
        "gainPermille",
        "playedPeakDbfs",
    ]
)


def row(cue: FileCue, measurement: Measurement) -> str:
    return "\t".join(
        [
            cue.cue_id,
            cue.kind.value,
            cue.path.name,
            str(measurement.size_bytes),
            str(measurement.duration_ms),
            str(measurement.channels),
            str(measurement.sample_rate_hz),
            f"{measurement.peak_dbfs:.2f}",
            f"{measurement.rms_dbfs:.2f}",
            f"{measurement.spectral_centroid_hz:.0f}",
            str(cue.gain_permille),
            f"{measurement.played_peak_dbfs(cue.gain_permille):.2f}",
        ]
    )


def report_candidates(paths: list[Path], kind: Kind) -> list[str]:
    findings = []
    for path in paths:
        measurement = measure(path)
        print(row(FileCue("-", path, kind, FULL_GAIN_PERMILLE), measurement))
        findings += [f"{path}: {finding}" for finding in limit_findings(measurement, kind)]
    return findings


def report_manifest(audio_dir: Path) -> list[str]:
    try:
        cues = file_cues(audio_dir)
    except InvalidManifest as invalid:
        return invalid.findings
    findings = []
    listen_again = []
    for cue in cues:
        measurement = measure(cue.path)
        print(row(cue, measurement))
        cue_findings = limit_findings(measurement, cue.kind) + played_peak_findings(measurement, cue.gain_permille)
        findings += [f"{cue.cue_id}: {finding}" for finding in cue_findings]
        if needs_listening(measurement, cue.kind):
            listen_again.append(f"  {cue.cue_id}\t{cue.path.name}\t{measurement.spectral_centroid_hz:.0f} Hz")
    findings += [f"{path}: not referenced by {MANIFEST_NAME}" for path in unreferenced_files(audio_dir)]
    total = total_bytes(audio_dir)
    print(f"total\t{total} bytes")
    if total > MAX_TOTAL_BYTES:
        findings.append(f"{audio_dir}: {total} bytes exceeds {MAX_TOTAL_BYTES}")
    print(f"user nghe lại: {len(listen_again)} file sfx / voice có spectral centroid > {LIMITS[Kind.SHORT].listen_again_above_hz} Hz")
    for line in listen_again:
        print(line)
    return findings


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("files", nargs="*", type=Path, help="candidate files; default is every FILE cue of the manifest")
    parser.add_argument("--kind", choices=[kind.value for kind in Kind], help="QV5 limits applied to the candidate files")
    args = parser.parse_args(argv)
    if bool(args.files) != bool(args.kind):
        parser.error("pass candidate files together with --kind, or neither to report on the manifest")
    print(HEADER)
    findings = report_candidates(args.files, Kind(args.kind)) if args.files else report_manifest(AUDIO_DIR)
    for finding in findings:
        print(finding, file=sys.stderr)
    return 1 if findings else 0


if __name__ == "__main__":
    sys.exit(main())

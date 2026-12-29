from __future__ import annotations

import json
from collections import defaultdict
from functools import cache
from pathlib import Path

import pytest

import audio_report
import validate_catalog

AUDIO_DIR = audio_report.AUDIO_DIR
SCHEMA = json.loads(audio_report.SCHEMA_PATH.read_text(encoding="utf-8"))
MANIFEST = audio_report.valid_manifest(AUDIO_DIR)
CUES: dict[str, dict] = MANIFEST["cues"]
FILE_CUE_IDS = sorted(cue_id for cue_id, cue in CUES.items() if cue["source"] == "FILE")
LICENCE_LINES = (AUDIO_DIR.parent / "ui" / "LICENSES.md").read_text(encoding="utf-8").splitlines()
LICENCE_LABEL = {"CC0": "CC0 1.0", "CC-BY-4.0": "CC BY 4.0"}

CATALOG_SCHEMA_DIR = validate_catalog.SCHEMA_DIR
MATERIALS = validate_catalog.load_json(CATALOG_SCHEMA_DIR / "common.schema.json")["$defs"]["Material"]["enum"]
FX_VOICE_WAVES = validate_catalog.load_json(CATALOG_SCHEMA_DIR / "item.schema.json")["$defs"]["FxVoice"]["properties"]["wave"]["enum"]
FOLEY_GROUPS = ("HANDLE", "IMPACT")

FIXTURE_DIR = Path(__file__).parent / "fixtures" / "audio-manifest"
VALID_FIXTURES = sorted((FIXTURE_DIR / "valid").glob("*.json"))
INVALID_FIXTURES = sorted((FIXTURE_DIR / "invalid").glob("*.json"))
SCHEMA_ERRORS_OF_INVALID_FIXTURE: dict[str, set[tuple[str, str]]] = {
    "cc-by-music-without-attribution": {("$.cues['music.win']", "required")},
    "cc-by-outside-music-channel": {("$.cues['sfx.coin'].license", "const")},
    "cue-on-another-channel": {("$.cues['sfx.coin'].channel", "const")},
    "file-cue-carrying-reason": {("$.cues['sfx.coin']", "additionalProperties")},
    "file-cue-carrying-synth": {("$.cues['sfx.coin']", "additionalProperties")},
    "file-cue-with-empty-source-url": {("$.cues['sfx.coin'].sourceUrl", "pattern")},
    "file-cue-with-http-source-url": {("$.cues['sfx.coin'].sourceUrl", "pattern")},
    "file-cue-without-source-url": {("$.cues['sfx.coin']", "required")},
    "file-loop-without-loop-points": {("$.cues['music.shop']", "required")},
    "file-path-not-lowercase-kebab": {("$.cues['sfx.coin'].path", "pattern")},
    "file-path-outside-its-channel-directory": {("$.cues['sfx.coin'].path", "pattern")},
    "foley-group-with-one-variant": {("$.cues", "required")},
    "fourth-foley-variant": {("$.cues", "additionalProperties")},
    "gain-permille-above-1000": {("$.cues['sfx.coin'].gainPermille", "maximum")},
    "gain-permille-below-0": {("$.cues['sfx.coin'].gainPermille", "minimum")},
    "loop-points-on-a-stinger": {("$.cues['music.win']", "not")},
    "missing-required-cue-id": {("$.cues", "required")},
    "mp3-path-outside-music-channel": {("$.cues['sfx.coin'].path", "pattern")},
    "sfx-cue-with-wav-path": {("$.cues['sfx.coin'].path", "pattern")},
    "synth-note-between-rest-and-40-hz": {("$.cues['voice.cageMeow'].synth.notesHz[0]", "anyOf")},
    "synth-placeholder-carrying-path": {("$.cues['voice.cageMeow']", "additionalProperties")},
    "synth-placeholder-with-empty-reason": {("$.cues['voice.cageMeow'].reason", "minLength")},
    "synth-placeholder-without-reason": {("$.cues['voice.cageMeow']", "required")},
    "synth-step-below-40-ms": {("$.cues['voice.cageMeow'].synth.stepMs", "minimum")},
    "synth-without-notes": {("$.cues['voice.cageMeow'].synth.notesHz", "minItems")},
    "unknown-cue-id": {("$.cues", "additionalProperties")},
    "unknown-key-in-cue": {("$.cues['sfx.coin']", "additionalProperties")},
    "unknown-source": {("$.cues['sfx.coin'].source", "enum")},
    "unknown-top-level-key": {("$", "additionalProperties")},
    "version-other-than-1": {("$.version", "const")},
}


def fixture_name(path: Path) -> str:
    return path.stem


def schema_errors(path: Path) -> set[tuple[str, str]]:
    manifest = json.loads(path.read_text(encoding="utf-8"))
    return {(error.json_path, error.validator) for error in audio_report.schema_errors(manifest)}


@cache
def measured(cue_id: str) -> audio_report.Measurement:
    return audio_report.measure(AUDIO_DIR / CUES[cue_id]["path"])


@pytest.mark.parametrize("path", VALID_FIXTURES, ids=fixture_name)
def test_v2_schema_accepts_every_valid_fixture(path: Path) -> None:
    assert schema_errors(path) == set()


def test_v2_every_invalid_fixture_names_the_schema_rule_it_breaks() -> None:
    assert {path.stem for path in INVALID_FIXTURES} == set(SCHEMA_ERRORS_OF_INVALID_FIXTURE)


@pytest.mark.parametrize("path", INVALID_FIXTURES, ids=fixture_name)
def test_v2_schema_rejects_every_invalid_fixture_for_the_one_rule_in_its_name(path: Path) -> None:
    assert schema_errors(path) == SCHEMA_ERRORS_OF_INVALID_FIXTURE[path.stem]


def test_v2_manifest_points_the_editor_at_the_schema_file_next_to_it() -> None:
    assert AUDIO_DIR / MANIFEST["$schema"] == audio_report.SCHEMA_PATH


def test_qv6_schema_requires_two_and_allows_three_foley_variants_per_catalog_material_and_group() -> None:
    def foley(cue_ids: list[str]) -> set[str]:
        return {cue_id for cue_id in cue_ids if cue_id.startswith("foley.")}

    def variants(indexes: tuple[int, ...]) -> set[str]:
        return {f"foley.{material}.{group}.{index}" for material in MATERIALS for group in FOLEY_GROUPS for index in indexes}

    cues = SCHEMA["properties"]["cues"]
    assert foley(cues["required"]) == variants((0, 1))
    assert foley(cues["properties"]) == variants((0, 1, 2))


def test_v2_schema_synth_waves_are_the_catalog_fx_voice_waves() -> None:
    assert SCHEMA["$defs"]["Synth"]["properties"]["wave"]["enum"] == FX_VOICE_WAVES


@pytest.mark.parametrize("cue_id", sorted(cue_id for cue_id in FILE_CUE_IDS if "loopStartMs" in CUES[cue_id]))
def test_v2_loop_points_are_ordered_and_lie_inside_the_file(cue_id: str) -> None:
    cue = CUES[cue_id]
    assert cue["loopStartMs"] < cue["loopEndMs"] <= measured(cue_id).duration_ms


@pytest.mark.parametrize("cue_id", FILE_CUE_IDS)
def test_qv5_file_cue_exists_and_meets_size_and_duration_limits(cue_id: str) -> None:
    cue = CUES[cue_id]
    assert (AUDIO_DIR / cue["path"]).is_file()
    assert audio_report.limit_findings(measured(cue_id), audio_report.kind_of(cue)) == []


@pytest.mark.parametrize("cue_id", FILE_CUE_IDS)
def test_qv4_file_cue_has_one_licence_row_with_its_source_url_and_licence(cue_id: str) -> None:
    cue = CUES[cue_id]
    rows = [line for line in LICENCE_LINES if f"`audio/{cue['path']}`" in line]
    assert len(rows) == 1
    assert cue["sourceUrl"] in rows[0]
    assert LICENCE_LABEL[cue["license"]] in rows[0]


def test_qv5_audio_directory_holds_only_manifest_files_and_stays_within_10_mb() -> None:
    assert audio_report.unreferenced_files(AUDIO_DIR) == []
    assert audio_report.total_bytes(AUDIO_DIR) <= audio_report.MAX_TOTAL_BYTES


def test_v2_audio_report_has_no_finding_on_the_committed_files_and_prints_the_listen_again_list(capsys: pytest.CaptureFixture[str]) -> None:
    findings = audio_report.report_manifest(AUDIO_DIR)
    listen_again = capsys.readouterr().out.split("user nghe lại")[1]
    with capsys.disabled():
        print(f"\nuser nghe lại{listen_again}", end="")
    assert findings == []


def test_v2_prints_the_synth_placeholder_cues_by_reason(capsys: pytest.CaptureFixture[str]) -> None:
    by_reason: dict[str, list[str]] = defaultdict(list)
    for cue_id, cue in CUES.items():
        if cue["source"] == "SYNTH_PLACEHOLDER":
            by_reason[cue["reason"]].append(cue_id)
    with capsys.disabled():
        print(f"\nSYNTH_PLACEHOLDER cues: {sum(map(len, by_reason.values()))} of {len(CUES)}")
        for reason, cue_ids in by_reason.items():
            print(f"  {reason}: {', '.join(cue_ids)}")
    assert len(FILE_CUE_IDS) + sum(map(len, by_reason.values())) == len(CUES)

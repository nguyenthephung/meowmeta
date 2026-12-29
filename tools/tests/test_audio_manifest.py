from __future__ import annotations

import json
import re
from collections import defaultdict
from functools import cache

import pytest
from jsonschema import Draft202012Validator

import audio_report
import validate_catalog

AUDIO_DIR = audio_report.AUDIO_DIR
CUES: dict[str, dict] = json.loads((AUDIO_DIR / audio_report.MANIFEST_NAME).read_text(encoding="utf-8"))["cues"]
LICENCE_LINES = (AUDIO_DIR.parent / "ui" / "LICENSES.md").read_text(encoding="utf-8").splitlines()
LICENCE_LABEL = {"CC0": "CC0 1.0", "CC-BY-4.0": "CC BY 4.0"}
MATERIALS = validate_catalog.load_json(validate_catalog.SCHEMA_DIR / "common.schema.json")["$defs"]["Material"]["enum"]
FOLEY_GROUPS = ("HANDLE", "IMPACT")
FOLEY_CUE_ID = re.compile(r"foley\.([A-Z]+)\.([A-Z]+)\.(0|[1-9]\d*)")
LOOP_CUE_IDS = ("music.menu", "music.shop", "music.battle")
FIXED_CUE_IDS = (*LOOP_CUE_IDS, "music.win", "music.lose", "sfx.coin", "sfx.misplace", "voice.cageMeow")
FILE_CUE_IDS = sorted(cue_id for cue_id, cue in CUES.items() if cue.get("source") == "FILE")

CHANNEL = {"enum": ["music", "sfx", "voice"]}
GAIN_PERMILLE = {"type": "integer", "minimum": 0, "maximum": 1000}
FILE_CUE = {
    "type": "object",
    "required": ["source", "channel", "path", "gainPermille", "license", "sourceUrl"],
    "additionalProperties": False,
    "properties": {
        "source": {"const": "FILE"},
        "channel": CHANNEL,
        "path": {"type": "string", "pattern": r"^(music|sfx|voice)/[a-z0-9/-]+\.(ogg|mp3)$"},
        "gainPermille": GAIN_PERMILLE,
        "license": {"enum": ["CC0", "CC-BY-4.0"]},
        "sourceUrl": {"type": "string", "pattern": "^https://"},
        "attribution": {"type": "string", "minLength": 1},
        "loopStartMs": {"type": "integer", "minimum": 0},
        "loopEndMs": {"type": "integer", "minimum": 1},
    },
    "dependentRequired": {"loopStartMs": ["loopEndMs"], "loopEndMs": ["loopStartMs"]},
    "if": {"properties": {"license": {"const": "CC-BY-4.0"}}},
    "then": {"required": ["attribution"], "properties": {"channel": {"const": "music"}}},
}
SYNTH_PLACEHOLDER_CUE = {
    "type": "object",
    "required": ["source", "channel", "gainPermille", "synth", "reason"],
    "additionalProperties": False,
    "properties": {
        "source": {"const": "SYNTH_PLACEHOLDER"},
        "channel": CHANNEL,
        "gainPermille": GAIN_PERMILLE,
        "synth": {
            "type": "object",
            "required": ["wave", "stepMs", "notesHz"],
            "additionalProperties": False,
            "properties": {
                "wave": {"enum": ["SINE", "SQUARE", "SAWTOOTH", "TRIANGLE", "NOISE"]},
                "stepMs": {"type": "integer", "minimum": 40, "maximum": 2000},
                "notesHz": {
                    "type": "array",
                    "minItems": 1,
                    "maxItems": 32,
                    "items": {"type": "integer", "anyOf": [{"const": 0}, {"minimum": 40, "maximum": 2000}]},
                },
            },
        },
        "reason": {"type": "string", "minLength": 1},
    },
}
MANIFEST_SHAPE = {
    "type": "object",
    "required": ["version", "cues"],
    "additionalProperties": False,
    "properties": {
        "version": {"const": 1},
        "cues": {"type": "object", "additionalProperties": {"oneOf": [FILE_CUE, SYNTH_PLACEHOLDER_CUE]}},
    },
}


@cache
def measured(cue_id: str) -> audio_report.Measurement:
    return audio_report.measure(AUDIO_DIR / CUES[cue_id]["path"])


def shape_errors(manifest: dict) -> list[str]:
    errors = sorted(Draft202012Validator(MANIFEST_SHAPE).iter_errors(manifest), key=lambda error: list(error.absolute_path))
    return [error.json_path for error in errors]


def test_v2_manifest_matches_the_gdd_711_shape() -> None:
    assert shape_errors({"version": 1, "cues": CUES}) == []


@pytest.mark.parametrize(
    "broken_cue",
    [
        {"source": "FILE", "channel": "sfx", "path": "sfx/coin.ogg", "gainPermille": 1000, "license": "CC0"},
        {"source": "FILE", "channel": "sfx", "path": "sfx/coin.wav", "gainPermille": 1000, "license": "CC0", "sourceUrl": "https://example.org"},
        {"source": "FILE", "channel": "sfx", "path": "sfx/coin.ogg", "gainPermille": 1001, "license": "CC0", "sourceUrl": "https://example.org"},
        {"source": "FILE", "channel": "sfx", "path": "sfx/coin.ogg", "gainPermille": 1000, "license": "CC-BY-4.0", "sourceUrl": "https://example.org", "attribution": "A"},
        {"source": "FILE", "channel": "music", "path": "music/shop.mp3", "gainPermille": 800, "license": "CC-BY-4.0", "sourceUrl": "https://example.org"},
        {"source": "FILE", "channel": "music", "path": "music/shop.mp3", "gainPermille": 800, "license": "CC0", "sourceUrl": "https://example.org", "loopStartMs": 0},
        {"source": "SYNTH_PLACEHOLDER", "channel": "voice", "gainPermille": 700, "synth": {"wave": "SINE", "stepMs": 80, "notesHz": [620, 780]}},
        {"source": "SYNTH_PLACEHOLDER", "channel": "voice", "gainPermille": 700, "synth": {"wave": "SINE", "stepMs": 39, "notesHz": [620]}, "reason": "r"},
        {"source": "SYNTH_PLACEHOLDER", "channel": "voice", "gainPermille": 700, "synth": {"wave": "SINE", "stepMs": 80, "notesHz": [39]}, "reason": "r"},
        {"source": "SYNTH_PLACEHOLDER", "channel": "voice", "gainPermille": 700, "synth": {"wave": "SINE", "stepMs": 80, "notesHz": []}, "reason": "r"},
        {"source": "SYNTH_PLACEHOLDER", "channel": "voice", "gainPermille": 700, "synth": {"wave": "SINE", "stepMs": 80, "notesHz": [0]}, "reason": "r", "path": "voice/meow.ogg"},
    ],
)
def test_v2_shape_rejects_a_cue_outside_gdd_711(broken_cue: dict) -> None:
    assert shape_errors({"version": 1, "cues": {"sfx.coin": broken_cue}}) == ["$.cues['sfx.coin']"]


def test_v2_manifest_has_exactly_the_fixed_cue_ids_and_two_or_three_foley_variants_per_group() -> None:
    foley_ids = {cue_id for cue_id in CUES if cue_id.startswith("foley.")}
    variants: dict[tuple[str, str], list[int]] = defaultdict(list)
    for material, group, index in (FOLEY_CUE_ID.fullmatch(cue_id).groups() for cue_id in sorted(foley_ids)):
        variants[(material, group)].append(int(index))
    assert set(CUES) - foley_ids == set(FIXED_CUE_IDS)
    assert set(variants) == {(material, group) for material in MATERIALS for group in FOLEY_GROUPS}
    assert {key: indexes for key, indexes in variants.items() if indexes not in ([0, 1], [0, 1, 2])} == {}


def test_v2_every_cue_plays_on_the_channel_of_gdd_711() -> None:
    expected = {cue_id: "sfx" if cue_id.startswith("foley.") else cue_id.split(".")[0] for cue_id in CUES}
    assert {cue_id: cue["channel"] for cue_id, cue in CUES.items()} == expected


def test_v2_only_loops_from_a_file_declare_loop_points_and_they_lie_inside_the_file() -> None:
    with_loop_points = {cue_id for cue_id, cue in CUES.items() if "loopStartMs" in cue}
    assert with_loop_points == set(LOOP_CUE_IDS) & set(FILE_CUE_IDS)
    for cue_id in with_loop_points:
        cue = CUES[cue_id]
        assert cue["loopStartMs"] < cue["loopEndMs"] <= measured(cue_id).duration_ms, cue_id


@pytest.mark.parametrize("cue_id", FILE_CUE_IDS)
def test_qv5_file_cue_exists_under_its_channel_and_meets_format_size_and_duration_limits(cue_id: str) -> None:
    cue = CUES[cue_id]
    assert cue["path"].startswith(f"{cue['channel']}/")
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

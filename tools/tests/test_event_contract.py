import json
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator, FormatChecker

REPO_ROOT = Path(__file__).resolve().parents[2]
EVENTS_DIR = REPO_ROOT / "docs" / "events"
SCHEMA_PATH = EVENTS_DIR / "battle-recorded.v1.schema.json"
VALID_FIXTURES_DIR = EVENTS_DIR / "fixtures" / "valid"
INVALID_FIXTURES_DIR = EVENTS_DIR / "fixtures" / "invalid"
CATALOG_DIR = REPO_ROOT / "catalog"


def _load_json(path: Path) -> object:
    return json.loads(path.read_text(encoding="utf-8"))


def _validator() -> Draft202012Validator:
    schema = _load_json(SCHEMA_PATH)
    return Draft202012Validator(schema, format_checker=FormatChecker())


def test_event_schema_conforms_to_draft_2020_12() -> None:
    schema = _load_json(SCHEMA_PATH)
    Draft202012Validator.check_schema(schema)


@pytest.mark.parametrize(
    "fixture_path",
    sorted(VALID_FIXTURES_DIR.glob("*.json")),
    ids=lambda path: path.stem,
)
def test_valid_event_fixtures_pass(fixture_path: Path) -> None:
    payload = _load_json(fixture_path)
    errors = list(_validator().iter_errors(payload))
    assert errors == [], [error.message for error in errors]
    assert payload["craftedItemCodes"] == sorted(payload["craftedItemCodes"])


def test_valid_fixture_directory_is_non_empty() -> None:
    assert len(list(VALID_FIXTURES_DIR.glob("*.json"))) >= 4


@pytest.mark.parametrize(
    "fixture_path",
    sorted(INVALID_FIXTURES_DIR.glob("*.json")),
    ids=lambda path: path.stem,
)
def test_invalid_event_fixtures_fail(fixture_path: Path) -> None:
    payload = _load_json(fixture_path)
    errors = list(_validator().iter_errors(payload))
    assert errors, f"expected schema violation for {fixture_path.name}"


def test_invalid_fixture_directory_covers_contract_cases() -> None:
    assert len(list(INVALID_FIXTURES_DIR.glob("*.json"))) >= 14


def test_schema_enums_stay_in_sync_with_catalog() -> None:
    schema = _load_json(SCHEMA_PATH)
    defs = schema["$defs"]

    classes = _load_json(CATALOG_DIR / "classes.json")
    subclasses = _load_json(CATALOG_DIR / "subclasses.json")
    recipes = _load_json(CATALOG_DIR / "recipes.json")

    expected_classes = [entry["code"] for entry in classes]
    expected_subclasses = ["NONE", *[entry["code"] for entry in subclasses]]
    expected_crafted = sorted({entry["result"] for entry in recipes})

    assert defs["ClassCode"]["enum"] == expected_classes
    assert defs["SubclassCodeOrNone"]["enum"] == expected_subclasses
    assert defs["CraftedItemCode"]["enum"] == expected_crafted

    by_class: dict[str, list[str]] = {code: ["NONE"] for code in expected_classes}
    for entry in subclasses:
        by_class[entry["classCode"]].append(entry["code"])

    schema_class_subclasses = {
        rule["if"]["properties"]["classCode"]["const"]: rule["then"]["properties"]["subclassCode"]["enum"]
        for rule in schema["allOf"]
    }
    assert schema_class_subclasses == by_class

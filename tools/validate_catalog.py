"""Validate catalog JSON files against catalog/schema/*.schema.json."""

from __future__ import annotations

import argparse
import json
import sys
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

from jsonschema import Draft202012Validator
from jsonschema.exceptions import ValidationError, best_match
from referencing import Registry, Resource
from referencing.exceptions import Unresolvable
from referencing.jsonschema import DRAFT202012

REPO_ROOT = Path(__file__).resolve().parent.parent
SCHEMA_DIR = REPO_ROOT / "catalog" / "schema"
CATALOG_DIR = REPO_ROOT / "catalog"
DISCRIMINATOR = "type"

SCHEMA_FOR_FILE = {
    "items.json": "item.schema.json",
    "bags.json": "bag.schema.json",
    "recipes.json": "recipes.schema.json",
    "classes.json": "class.schema.json",
    "rules.json": "rules.schema.json",
    "subclasses.json": "subclass.schema.json",
    "bots.json": "bot.schema.json",
}


@dataclass(frozen=True)
class Finding:
    file: Path
    location: str
    message: str

    def __str__(self) -> str:
        return f"{self.file}: {self.location}: {self.message}"


def load_json(path: Path):
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def build_registry(schema_dir: Path) -> Registry:
    def retrieve(uri: str) -> Resource:
        return Resource.from_contents(load_json(schema_dir / uri), default_specification=DRAFT202012)

    return Registry(retrieve=retrieve)


def schema_findings(schema_dir: Path) -> list[Finding]:
    findings = []
    for schema_path in sorted(schema_dir.glob("*.schema.json")):
        for error in Draft202012Validator(Draft202012Validator.META_SCHEMA).iter_errors(load_json(schema_path)):
            findings.append(Finding(schema_path, error.json_path, error.message))
    return findings


def _fails_discriminator(branch_errors: list[ValidationError]) -> bool:
    return any(list(error.relative_path) == [DISCRIMINATOR] for error in branch_errors)


def most_precise(error: ValidationError) -> ValidationError:
    if error.validator != "oneOf" or not error.context:
        return error
    branches: dict[int, list[ValidationError]] = defaultdict(list)
    for sub_error in error.context:
        branches[sub_error.relative_schema_path[0]].append(sub_error)
    matched = [errors for errors in branches.values() if not _fails_discriminator(errors)]
    if len(matched) != 1:
        return best_match([error])
    return most_precise(best_match(matched[0]))


def _refs(node, path: str = "$"):
    if isinstance(node, dict):
        for key, value in node.items():
            if key == "$ref" and isinstance(value, str):
                yield path, value
            else:
                yield from _refs(value, f"{path}.{key}")
    elif isinstance(node, list):
        for index, value in enumerate(node):
            yield from _refs(value, f"{path}[{index}]")


def ref_findings(schema_dir: Path, registry: Registry) -> list[Finding]:
    findings = []
    for schema_path in sorted(schema_dir.glob("*.schema.json")):
        resolver = registry.resolver(base_uri=schema_path.name)
        for location, ref in _refs(load_json(schema_path)):
            try:
                resolver.lookup(ref)
            except (Unresolvable, FileNotFoundError):
                findings.append(Finding(schema_path, location, f"unresolvable $ref {ref!r}"))
    return findings


def data_findings(data_path: Path, schema_dir: Path, registry: Registry) -> list[Finding]:
    schema = load_json(schema_dir / SCHEMA_FOR_FILE[data_path.name])
    validator = Draft202012Validator(schema, registry=registry)
    errors = sorted(validator.iter_errors(load_json(data_path)), key=lambda e: list(e.absolute_path))
    return [Finding(data_path, precise.json_path, precise.message) for precise in map(most_precise, errors)]


FX_PARTS_BESIDE_STYLE = ("color", "size", "voice")
def fx_findings(data_path: Path, items: list[dict]) -> list[Finding]:
    findings = [
        Finding(data_path, f"$[{index}]", "'fx' is required on every item (GDD Phụ lục D)")
        for index, item in enumerate(items)
        if "fx" not in item
    ]
    with_fx = [(index, item["fx"]) for index, item in enumerate(items) if "fx" in item]
    for later, (index, fx) in enumerate(with_fx):
        for earlier_index, earlier in with_fx[:later]:
            if fx["style"] != earlier["style"]:
                continue
            differing = sum(fx[part] != earlier[part] for part in FX_PARTS_BESIDE_STYLE)
            if differing == 0:
                message = f"same style, color, size and voice as $[{earlier_index}].fx"
            elif differing == 1:
                message = f"same style as $[{earlier_index}].fx and differs in only 1 of color, size, voice"
            else:
                continue
            findings.append(Finding(data_path, f"$[{index}].fx", message))
    return findings


MATERIAL_REQUIRED_BY_TAG = ("CAT", "FOOD")


def material_findings(data_path: Path, items: list[dict]) -> list[Finding]:
    return [
        Finding(
            data_path,
            f"$[{index}].material",
            f"{item['material']!r} on an item tagged {tag}; expected {tag!r} (GDD 7.1.1 Foley)",
        )
        for index, item in enumerate(items)
        for tag in MATERIAL_REQUIRED_BY_TAG
        if tag in item["tags"] and item["material"] != tag
    ]


def catalog_files(directory: Path) -> list[Path]:
    return sorted(directory / name for name in SCHEMA_FOR_FILE if (directory / name).is_file())


def validate(directories: list[Path], schema_dir: Path = SCHEMA_DIR) -> tuple[list[Path], list[Finding]]:
    registry = build_registry(schema_dir)
    findings = schema_findings(schema_dir) + ref_findings(schema_dir, registry)
    checked: list[Path] = []
    if findings:
        return checked, findings
    for directory in directories:
        for data_path in catalog_files(directory):
            checked.append(data_path)
            file_findings = data_findings(data_path, schema_dir, registry)
            if data_path.name == "items.json" and not file_findings:
                items = load_json(data_path)
                file_findings = fx_findings(data_path, items) + material_findings(data_path, items)
            findings += file_findings
    return checked, findings


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directories", nargs="*", type=Path, default=[CATALOG_DIR])
    args = parser.parse_args(argv)
    checked, findings = validate(args.directories)
    for finding in findings:
        print(finding, file=sys.stderr)
    if findings:
        return 1
    print(f"catalog: schemas valid, {len(checked)} data file(s) valid")
    return 0


if __name__ == "__main__":
    sys.exit(main())

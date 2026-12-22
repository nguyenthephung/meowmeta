"""Fail when Kiro and Antigravity agent configuration drift apart."""

from __future__ import annotations

import argparse
import sys
from dataclasses import dataclass
from pathlib import Path

import yaml

AGENTS_MD_MAX_LINES = 80
KIRO_AGENT_KEYS = ("name", "description", "tools", "includeMcpJson", "resources")
STEERING_RESOURCE = "file://.kiro/steering/**/*.md"
KIRO_INCLUSIONS = {"always", "fileMatch", "manual", "auto"}
ANTIGRAVITY_TRIGGERS = {"always_on", "glob"}


@dataclass(frozen=True)
class Document:
    path: Path
    frontmatter: dict
    body: str


class MalformedDocument(ValueError):
    pass


def parse_document(path: Path) -> Document:
    text = path.read_text(encoding="utf-8")
    if not text.startswith("---\n"):
        raise MalformedDocument(f"{path}: missing YAML frontmatter")
    closing = text.find("\n---\n", 4)
    if closing == -1:
        raise MalformedDocument(f"{path}: unterminated YAML frontmatter")
    frontmatter = yaml.safe_load(text[4:closing]) or {}
    if not isinstance(frontmatter, dict):
        raise MalformedDocument(f"{path}: frontmatter must be a mapping")
    return Document(path, frontmatter, text[closing + 5 :].strip())


def check_pair_sets(kiro_dir: Path, mirror_dir: Path) -> list[str]:
    kiro_names = {p.name for p in kiro_dir.glob("*.md")}
    mirror_names = {p.name for p in mirror_dir.glob("*.md")}
    errors = [f"{mirror_dir / n}: missing mirror of {kiro_dir / n}" for n in sorted(kiro_names - mirror_names)]
    errors += [f"{mirror_dir / n}: no source in {kiro_dir}" for n in sorted(mirror_names - kiro_names)]
    return errors


def check_bodies(kiro: Document, mirror: Document) -> list[str]:
    if kiro.body != mirror.body:
        return [f"{mirror.path}: body differs from {kiro.path}"]
    return []


def check_steering(kiro: Document, mirror: Document) -> list[str]:
    errors: list[str] = []
    inclusion = kiro.frontmatter.get("inclusion")
    if inclusion not in KIRO_INCLUSIONS:
        errors.append(f"{kiro.path}: inclusion must be one of {sorted(KIRO_INCLUSIONS)}, got {inclusion!r}")
    trigger = mirror.frontmatter.get("trigger")
    if trigger not in ANTIGRAVITY_TRIGGERS:
        errors.append(f"{mirror.path}: trigger must be one of {sorted(ANTIGRAVITY_TRIGGERS)}, got {trigger!r}")
        return errors
    if inclusion == "always" and trigger != "always_on":
        errors.append(f"{mirror.path}: Kiro inclusion 'always' must mirror as trigger 'always_on'")
    if inclusion == "fileMatch":
        if trigger != "glob":
            errors.append(f"{mirror.path}: Kiro inclusion 'fileMatch' must mirror as trigger 'glob'")
        elif mirror.frontmatter.get("globs") != kiro.frontmatter.get("fileMatchPattern"):
            errors.append(f"{mirror.path}: globs must equal fileMatchPattern of {kiro.path}")
    if trigger == "glob" and not mirror.frontmatter.get("globs"):
        errors.append(f"{mirror.path}: trigger 'glob' requires 'globs'")
    return errors


def check_agent(kiro: Document, mirror: Document) -> list[str]:
    errors = [f"{kiro.path}: missing '{key}'" for key in KIRO_AGENT_KEYS if key not in kiro.frontmatter]
    if kiro.frontmatter.get("includeMcpJson") is not True:
        errors.append(f"{kiro.path}: includeMcpJson must be true")
    if STEERING_RESOURCE not in (kiro.frontmatter.get("resources") or []):
        errors.append(f"{kiro.path}: resources must include {STEERING_RESOURCE}")
    if kiro.frontmatter.get("name") != kiro.path.stem:
        errors.append(f"{kiro.path}: name must equal file stem '{kiro.path.stem}'")
    for key in ("name", "description"):
        if mirror.frontmatter.get(key) != kiro.frontmatter.get(key):
            errors.append(f"{mirror.path}: '{key}' must equal {kiro.path}")
    return errors


def check_agents_md(path: Path) -> list[str]:
    line_count = len(path.read_text(encoding="utf-8").splitlines())
    if line_count >= AGENTS_MD_MAX_LINES:
        return [f"{path}: {line_count} lines, must be under {AGENTS_MD_MAX_LINES}"]
    return []


def check_directory_pair(kiro_dir: Path, mirror_dir: Path, check_pair) -> list[str]:
    errors = check_pair_sets(kiro_dir, mirror_dir)
    for kiro_path in sorted(kiro_dir.glob("*.md")):
        mirror_path = mirror_dir / kiro_path.name
        if not mirror_path.exists():
            continue
        try:
            kiro, mirror = parse_document(kiro_path), parse_document(mirror_path)
        except MalformedDocument as error:
            errors.append(str(error))
            continue
        errors += check_bodies(kiro, mirror) + check_pair(kiro, mirror)
    return errors


def run(root: Path) -> list[str]:
    return (
        check_agents_md(root / "AGENTS.md")
        + check_directory_pair(root / ".kiro/steering", root / ".agents/rules", check_steering)
        + check_directory_pair(root / ".kiro/agents", root / ".agents/agents", check_agent)
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parent.parent)
    args = parser.parse_args(argv)
    errors = run(args.root)
    for error in errors:
        print(error, file=sys.stderr)
    if errors:
        return 1
    print("agent mirror: .kiro and .agents are in sync")
    return 0


if __name__ == "__main__":
    sys.exit(main())

from __future__ import annotations

import json
import re
import subprocess
import sys
import unicodedata
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
PYTHON = sys.executable
MAX_REASON_CHARS = 4000
BACKEND_JAVA = re.compile(r"^backend/(?P<module>[a-z0-9-]+)/src/.+\.java$")
FRONTEND_LINTED = re.compile(r"^frontend/(src/.+\.(ts|html)|eslint-rules/.+\.js)$")
AGENT_LAYER = re.compile(r"^(AGENTS\.md|\.kiro/(steering|agents)/.+\.md|\.agents/(rules|agents)/.+\.md)$")


@dataclass(frozen=True)
class Check:
    label: str
    command: tuple[str, ...]
    cwd: Path


@dataclass(frozen=True)
class Outcome:
    returncode: int
    output: str


Runner = Callable[[Check], Outcome]


def nfc_path(path: Path) -> Path:
    return Path(unicodedata.normalize("NFC", str(path)))


def relative_to_repo(raw_path: str) -> str | None:
    path = Path(raw_path)
    absolute = path if path.is_absolute() else REPO_ROOT / path
    try:
        return nfc_path(absolute.resolve()).relative_to(nfc_path(REPO_ROOT)).as_posix()
    except ValueError:
        return None


def route(relative: str) -> Check | None:
    if FRONTEND_LINTED.match(relative):
        return Check("ESLint", ("node_modules/.bin/eslint", relative.removeprefix("frontend/")), REPO_ROOT / "frontend")
    if match := BACKEND_JAVA.match(relative):
        module = match.group("module")
        return Check(f"javac :{module}", ("./gradlew", "-q", "--console=plain", f":{module}:compileTestJava"), REPO_ROOT / "backend")
    if relative.startswith("catalog/schema/"):
        return Check("catalog schema", (PYTHON, "tools/validate_catalog.py", "catalog/schema/fixtures/valid"), REPO_ROOT)
    if relative.startswith("catalog/") and relative.endswith(".json"):
        return Check("catalog data", (PYTHON, "tools/validate_catalog.py"), REPO_ROOT)
    if relative == "docs/API_CONTRACT.yaml":
        return Check("OpenAPI lint", ("npx", "-y", "@redocly/cli@2.98.0", "lint", "meowmeta"), REPO_ROOT)
    if AGENT_LAYER.match(relative):
        return Check("agent mirror", (PYTHON, "tools/check_agent_mirror.py"), REPO_ROOT)
    if relative.endswith(".py"):
        return Check("py_compile", (PYTHON, "-m", "py_compile", relative), REPO_ROOT)
    return None


def run_subprocess(check: Check) -> Outcome:
    completed = subprocess.run(check.command, cwd=check.cwd, capture_output=True, text=True, check=False)
    return Outcome(completed.returncode, (completed.stdout + completed.stderr).strip())


def decide(event: dict, runner: Runner = run_subprocess) -> dict | None:
    raw_path = (event.get("tool_input") or {}).get("path")
    if not isinstance(raw_path, str):
        return None
    relative = relative_to_repo(raw_path)
    if relative is None:
        return None
    check = route(relative)
    if check is None:
        return None
    outcome = runner(check)
    if outcome.returncode == 0:
        return None
    return {
        "decision": "block",
        "reason": f"{check.label} failed for {relative}. Fix it before continuing:\n{outcome.output[-MAX_REASON_CHARS:]}",
        "systemMessage": f"{check.label} failed for {relative}",
    }


def main() -> int:
    decision = decide(json.loads(sys.stdin.read() or "{}"))
    if decision is not None:
        print(json.dumps(decision))
    return 0


if __name__ == "__main__":
    sys.exit(main())

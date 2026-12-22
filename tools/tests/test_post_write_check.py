import json
import subprocess
import sys
import unicodedata
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "hooks"))

import post_write_check as hook

ROOT = hook.REPO_ROOT


@pytest.mark.parametrize(
    ("path", "label"),
    [
        ("frontend/src/app/arena/hud.ts", "ESLint"),
        ("frontend/src/app/app.html", "ESLint"),
        ("frontend/eslint-rules/rules/no-arena-timers.js", "ESLint"),
        ("backend/battle-engine/src/main/java/dev/meowmeta/engine/EngineLimits.java", "javac :battle-engine"),
        ("backend/game-server/src/test/java/dev/meowmeta/server/X.java", "javac :game-server"),
        ("catalog/schema/item.schema.json", "catalog schema"),
        ("catalog/items.json", "catalog data"),
        ("docs/API_CONTRACT.yaml", "OpenAPI lint"),
        (".kiro/steering/catalog.md", "agent mirror"),
        (".agents/agents/ui-dev.md", "agent mirror"),
        ("AGENTS.md", "agent mirror"),
        ("tools/pixelize.py", "py_compile"),
    ],
)
def test_routes_each_area_to_its_gate(path: str, label: str) -> None:
    check = hook.route(path)
    assert check is not None and check.label == label


@pytest.mark.parametrize("path", ["docs/GDD.md", "frontend/package.json", "frontend/node_modules/x/index.ts", "README.md"])
def test_unrouted_files_are_skipped(path: str) -> None:
    assert hook.route(path) is None


def test_paths_outside_the_repo_are_skipped() -> None:
    assert hook.decide({"tool_input": {"path": "/etc/hosts"}}, runner=pytest.fail) is None


@pytest.mark.parametrize("form", ["NFC", "NFD"])
def test_absolute_paths_match_in_either_unicode_form(form: str) -> None:
    raw = unicodedata.normalize(form, str(ROOT / "tools/pixelize.py"))
    assert hook.relative_to_repo(raw) == "tools/pixelize.py"


def test_missing_path_is_skipped() -> None:
    assert hook.decide({"tool_input": {}}, runner=pytest.fail) is None


def test_passing_gate_prints_nothing() -> None:
    event = {"tool_input": {"path": str(ROOT / "tools/pixelize.py")}}
    assert hook.decide(event, runner=lambda check: hook.Outcome(0, "")) is None


def test_failing_gate_blocks_with_reason() -> None:
    event = {"tool_input": {"path": "frontend/src/app/arena/hud.ts"}}
    decision = hook.decide(event, runner=lambda check: hook.Outcome(1, "meow/no-arena-timers: setTimeout() is banned"))
    assert decision == {
        "decision": "block",
        "reason": "ESLint failed for frontend/src/app/arena/hud.ts. Fix it before continuing:\nmeow/no-arena-timers: setTimeout() is banned",
        "systemMessage": "ESLint failed for frontend/src/app/arena/hud.ts",
    }


def test_long_output_is_truncated_from_the_front() -> None:
    event = {"tool_input": {"path": "tools/pixelize.py"}}
    decision = hook.decide(event, runner=lambda check: hook.Outcome(1, "x" * 10_000 + "TAIL"))
    assert decision["reason"].endswith("TAIL")
    assert len(decision["reason"]) < hook.MAX_REASON_CHARS + 200


def test_stdin_end_to_end_blocks_on_python_syntax_error() -> None:
    broken = ROOT / ".verify" / "hook-broken.py"
    broken.parent.mkdir(exist_ok=True)
    broken.write_text("def broken(:\n", encoding="utf-8")
    try:
        completed = subprocess.run(
            [sys.executable, str(ROOT / "tools/hooks/post_write_check.py")],
            input=json.dumps({"tool_input": {"path": str(broken)}}),
            capture_output=True,
            text=True,
            check=False,
        )
    finally:
        broken.unlink()
    assert completed.returncode == 0
    assert json.loads(completed.stdout)["decision"] == "block"
    assert "SyntaxError" in json.loads(completed.stdout)["reason"]

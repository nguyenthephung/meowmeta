import shutil
from pathlib import Path

import pytest

import check_agent_mirror

REPO_ROOT = Path(__file__).resolve().parents[2]

STEERING_KIRO = '---\ninclusion: fileMatch\nfileMatchPattern: "catalog/**"\n---\n\n# Rule\n- body\n'
STEERING_MIRROR = '---\ntrigger: glob\nglobs: "catalog/**"\n---\n\n# Rule\n- body\n'
AGENT_KIRO = (
    "---\nname: demo\ndescription: Demo agent.\ntools: [\"read\"]\nincludeMcpJson: true\n"
    "resources:\n  - \"file://.kiro/steering/**/*.md\"\n---\n\n# Demo\nPrompt.\n"
)
AGENT_MIRROR = "---\nname: demo\ndescription: Demo agent.\n---\n\n# Demo\nPrompt.\n"


def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


@pytest.fixture
def workspace(tmp_path: Path) -> Path:
    write(tmp_path / "AGENTS.md", "# Agents\n")
    write(tmp_path / ".kiro/steering/catalog.md", STEERING_KIRO)
    write(tmp_path / ".agents/rules/catalog.md", STEERING_MIRROR)
    write(tmp_path / ".kiro/agents/demo.md", AGENT_KIRO)
    write(tmp_path / ".agents/agents/demo.md", AGENT_MIRROR)
    return tmp_path


def test_synced_workspace_passes(workspace: Path) -> None:
    assert check_agent_mirror.run(workspace) == []


def test_repository_is_in_sync() -> None:
    assert check_agent_mirror.run(REPO_ROOT) == []


def test_body_drift_is_reported(workspace: Path) -> None:
    write(workspace / ".agents/agents/demo.md", AGENT_MIRROR.replace("Prompt.", "Other prompt."))
    assert check_agent_mirror.run(workspace) == [
        f"{workspace / '.agents/agents/demo.md'}: body differs from {workspace / '.kiro/agents/demo.md'}"
    ]


def test_missing_mirror_is_reported(workspace: Path) -> None:
    (workspace / ".agents/rules/catalog.md").unlink()
    errors = check_agent_mirror.run(workspace)
    assert errors == [f"{workspace / '.agents/rules/catalog.md'}: missing mirror of {workspace / '.kiro/steering/catalog.md'}"]


def test_agent_without_required_keys_is_reported(workspace: Path) -> None:
    write(workspace / ".kiro/agents/demo.md", "---\nname: demo\ndescription: Demo agent.\n---\n\n# Demo\nPrompt.\n")
    errors = check_agent_mirror.run(workspace)
    assert f"{workspace / '.kiro/agents/demo.md'}: missing 'tools'" in errors
    assert f"{workspace / '.kiro/agents/demo.md'}: includeMcpJson must be true" in errors


def test_glob_mismatch_is_reported(workspace: Path) -> None:
    write(workspace / ".agents/rules/catalog.md", STEERING_MIRROR.replace("catalog/**", "docs/**"))
    errors = check_agent_mirror.run(workspace)
    assert errors == [f"{workspace / '.agents/rules/catalog.md'}: globs must equal fileMatchPattern of {workspace / '.kiro/steering/catalog.md'}"]


def test_wrong_trigger_is_reported(workspace: Path) -> None:
    write(workspace / ".agents/rules/catalog.md", STEERING_MIRROR.replace("trigger: glob", "trigger: model_decision"))
    errors = check_agent_mirror.run(workspace)
    assert any("trigger must be one of" in error for error in errors)


def test_missing_frontmatter_is_reported(workspace: Path) -> None:
    write(workspace / ".agents/agents/demo.md", "# Demo\nPrompt.\n")
    assert check_agent_mirror.run(workspace) == [f"{workspace / '.agents/agents/demo.md'}: missing YAML frontmatter"]


def test_agents_md_line_limit(workspace: Path) -> None:
    write(workspace / "AGENTS.md", "line\n" * 80)
    assert check_agent_mirror.run(workspace) == [f"{workspace / 'AGENTS.md'}: 80 lines, must be under 80"]

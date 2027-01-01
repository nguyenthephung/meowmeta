import json
import os
import re
import subprocess
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
CADDYFILE = REPO_ROOT / "ops" / "caddy" / "Caddyfile"
COMPOSE_FILES = [
    "docker-compose.yml",
    "compose.deploy.yml",
    "compose.prod.yml",
]


def _merged_prod_compose() -> dict:
    env = {
        **os.environ,
        "MEOWMETA_DOMAIN": "example.io.vn",
        "MEOWMETA_ACME_EMAIL": "ops@example.io.vn",
    }
    cmd = ["docker", "compose"]
    for file in COMPOSE_FILES:
        cmd.extend(["-f", file])
    cmd.extend(["config", "--format", "json"])
    result = subprocess.run(
        cmd,
        cwd=REPO_ROOT,
        env=env,
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(result.stdout)


def test_only_proxy_publishes_http_and_https_ports() -> None:
    config = _merged_prod_compose()
    services = config["services"]

    published_by_service = {
        name: svc.get("ports") or []
        for name, svc in services.items()
        if svc.get("ports")
    }
    assert set(published_by_service.keys()) == {"proxy"}

    target_ports = {int(port["target"]) for port in published_by_service["proxy"]}
    assert target_ports == {80, 443}


def test_proxy_service_uses_caddy_and_mounts_caddyfile() -> None:
    config = _merged_prod_compose()
    proxy = config["services"]["proxy"]

    assert proxy["image"] == "caddy:2-alpine"

    volumes = proxy.get("volumes") or []
    caddyfile_mounts = [
        v for v in volumes if v.get("target") == "/etc/caddy/Caddyfile"
    ]
    assert len(caddyfile_mounts) == 1
    assert caddyfile_mounts[0].get("read_only") is True

    named_targets = {v.get("target") for v in volumes}
    assert "/data" in named_targets
    assert "/config" in named_targets


def test_grafana_anonymous_readonly_viewer_env() -> None:
    config = _merged_prod_compose()
    env = config["services"]["grafana"]["environment"]

    assert str(env.get("GF_AUTH_ANONYMOUS_ENABLED")).lower() == "true"
    assert env.get("GF_AUTH_ANONYMOUS_ORG_ROLE") == "Viewer"
    assert str(env.get("GF_USERS_ALLOW_SIGN_UP")).lower() == "false"
    assert str(env.get("GF_USERS_ALLOW_ORG_CREATE")).lower() == "false"
    assert env.get("GF_SERVER_ROOT_URL") == "https://meowmeta-grafana.example.io.vn"


def test_web_and_game_server_receive_subdomain_urls() -> None:
    config = _merged_prod_compose()
    web_env = config["services"]["web"]["environment"]
    server_env = config["services"]["game-server"]["environment"]

    assert web_env.get("MEOWMETA_GRAFANA_URL") == "https://meowmeta-grafana.example.io.vn"
    assert (
        server_env.get("MEOWMETA_CORS_ORIGIN")
        == "https://meowmeta-play.example.io.vn,https://meowmeta.example.io.vn"
    )


def test_caddyfile_routes_three_subdomains() -> None:
    assert CADDYFILE.is_file(), f"Missing {CADDYFILE}"
    text = CADDYFILE.read_text(encoding="utf-8")

    assert "MEOWMETA_ACME_EMAIL" in text
    assert "auto_https" in text
    assert re.search(
        r"\{\$MEOWMETA_SCHEME:https\}://\{\$MEOWMETA_PLAY_HOST:meowmeta-play\.thephung\.io\.vn\}[^{]*\{[^}]*reverse_proxy\s+web:8080",
        text,
        re.DOTALL,
    )
    assert re.search(
        r"\{\$MEOWMETA_SCHEME:https\}://\{\$MEOWMETA_API_HOST:meowmeta-api\.thephung\.io\.vn\}[^{]*\{[^}]*reverse_proxy\s+game-server:8080",
        text,
        re.DOTALL,
    )
    assert "X-Forwarded-For" in text
    assert "X-Forwarded-Proto" in text
    assert re.search(
        r"\{\$MEOWMETA_SCHEME:https\}://\{\$MEOWMETA_GRAFANA_HOST:meowmeta-grafana\.thephung\.io\.vn\}[^{]*\{[^}]*reverse_proxy\s+grafana:3000",
        text,
        re.DOTALL,
    )


def test_web_dockerfile_and_nginx_preserve_pwa_hashes_with_runtime_config() -> None:
    dockerfile = (REPO_ROOT / "frontend" / "Dockerfile").read_text(encoding="utf-8")
    nginx_conf = (REPO_ROOT / "frontend" / "nginx.conf").read_text(encoding="utf-8")
    ngsw_config = json.loads((REPO_ROOT / "frontend" / "ngsw-config.json").read_text(encoding="utf-8"))

    assert "ngsw-config.json" in dockerfile
    assert "sub_filter" not in nginx_conf
    assert re.search(
        r"location\s*=\s*/runtime-config\.json\s*\{[^}]*MEOWMETA_GRAFANA_URL[^}]*\}",
        nginx_conf,
        re.DOTALL,
    )

    cached_files = [
        pattern
        for group in ngsw_config.get("assetGroups", [])
        for pattern in group.get("resources", {}).get("files", [])
    ]
    assert "/runtime-config.json" not in cached_files


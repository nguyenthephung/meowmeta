import json
import re
from pathlib import Path

import yaml

REPO_ROOT = Path(__file__).resolve().parents[2]
COMPOSE_PATH = REPO_ROOT / "docker-compose.yml"
PROMETHEUS_CONFIG_PATH = REPO_ROOT / "ops" / "prometheus" / "prometheus.yml"
GRAFANA_DATASOURCE_PATH = REPO_ROOT / "ops" / "grafana" / "provisioning" / "datasources" / "prometheus.yml"
GRAFANA_DASHBOARD_PROVIDER_PATH = REPO_ROOT / "ops" / "grafana" / "provisioning" / "dashboards" / "meowmeta.yml"
DASHBOARD_PATH = REPO_ROOT / "ops" / "grafana" / "dashboards" / "meta-winrate.json"

ALLOWED_METRIC_LABELS: dict[str, set[str]] = {
    "meowmeta_battles_total": {"class_code", "subclass_code", "outcome", "opponent_kind"},
    "meowmeta_crafted_item_battles_total": {"item_code", "outcome", "opponent_kind"},
    "meowmeta_analytics_rejected_total": set(),
}
ALLOWED_METRICS = set(ALLOWED_METRIC_LABELS.keys())
ALLOWED_LABELS = set().union(*ALLOWED_METRIC_LABELS.values())
FORBIDDEN_LABELS = {"runId", "run_id", "battleId", "battle_id", "playerId", "player_id"}

PROMQL_FUNCTIONS_AND_KEYWORDS = {
    "sum",
    "by",
    "without",
    "or",
    "and",
    "unless",
    "vector",
    "count",
    "avg",
    "min",
    "max",
    "rate",
    "increase",
    "clamp_min",
    "clamp_max",
    "ignoring",
    "group_left",
    "group_right",
    "on",
    "bool",
}

METRIC_WITH_SELECTOR_RE = re.compile(r"(?<![$a-zA-Z0-9_:])([a-zA-Z_:][a-zA-Z0-9_:]*)\s*\{([^}]*)\}")
GROUPING_CLAUSE_RE = re.compile(r"\b(?:by|without)\s*\(([^)]*)\)")
LABEL_MATCHER_RE = re.compile(r"([a-zA-Z_][a-zA-Z0-9_]*)\s*(?:=~|!=|!~|=)\s*\"([^\"]*)\"")
BARE_METRIC_RE = re.compile(r"\b(meowmeta_[a-zA-Z0-9_]+)\b")
ANY_SNAKE_METRIC_RE = re.compile(r"(?<![$a-zA-Z0-9_:])([a-zA-Z_:][a-zA-Z0-9_:]*)\s*(?=\{|\))")


def _load_yaml(path: Path) -> dict:
    assert path.is_file(), f"missing file: {path.relative_to(REPO_ROOT)}"
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    assert isinstance(data, dict), f"expected YAML mapping in {path.relative_to(REPO_ROOT)}"
    return data


def _load_dashboard() -> dict:
    assert DASHBOARD_PATH.is_file(), f"missing dashboard: {DASHBOARD_PATH.relative_to(REPO_ROOT)}"
    data = json.loads(DASHBOARD_PATH.read_text(encoding="utf-8"))
    assert isinstance(data, dict)
    return data


def _all_panels(dashboard: dict) -> list[dict]:
    panels: list[dict] = []
    for panel in dashboard.get("panels", []):
        panels.append(panel)
        panels.extend(panel.get("panels", []))
    return panels


def _panel_by_title(dashboard: dict, title: str) -> dict:
    matches = [panel for panel in _all_panels(dashboard) if panel.get("title") == title]
    assert len(matches) == 1, f"expected exactly one panel titled {title!r}, found {len(matches)}"
    return matches[0]


def _extract_metrics_and_labels(expr: str) -> tuple[set[str], set[str], list[tuple[str, str]]]:
    metrics: set[str] = set(BARE_METRIC_RE.findall(expr))
    labels: set[str] = set()
    metric_label_pairs: list[tuple[str, str]] = []

    for metric_name, selector_body in METRIC_WITH_SELECTOR_RE.findall(expr):
        metrics.add(metric_name)
        for label_name, _ in LABEL_MATCHER_RE.findall(selector_body):
            labels.add(label_name)
            metric_label_pairs.append((metric_name, label_name))

    for group_body in GROUPING_CLAUSE_RE.findall(expr):
        for raw_label in group_body.split(","):
            label = raw_label.strip()
            if label:
                labels.add(label)

    for candidate in ANY_SNAKE_METRIC_RE.findall(expr):
        if candidate in PROMQL_FUNCTIONS_AND_KEYWORDS or candidate in ALLOWED_LABELS:
            continue
        if candidate.isdigit():
            continue
        if re.search(rf"\b(?:by|without)\s*\([^)]*\b{re.escape(candidate)}\b", expr):
            continue
        metrics.add(candidate)

    return metrics, labels, metric_label_pairs


def test_prometheus_config_scrapes_meta_analytics() -> None:
    config = _load_yaml(PROMETHEUS_CONFIG_PATH)
    scrape_configs = config.get("scrape_configs", [])
    jobs = {job["job_name"]: job for job in scrape_configs if isinstance(job, dict) and "job_name" in job}
    assert "meta-analytics" in jobs
    job = jobs["meta-analytics"]
    assert job.get("metrics_path") == "/actuator/prometheus"
    targets = [
        target
        for static_cfg in job.get("static_configs", [])
        for target in static_cfg.get("targets", [])
    ]
    assert targets == ["meta-analytics:8081"]


def test_grafana_provisioning_points_to_prometheus_and_dashboards() -> None:
    ds_cfg = _load_yaml(GRAFANA_DATASOURCE_PATH)
    datasources = ds_cfg.get("datasources", [])
    assert len(datasources) == 1
    prom_ds = datasources[0]
    assert prom_ds["type"] == "prometheus"
    assert prom_ds["url"] == "http://prometheus:9090"
    assert prom_ds.get("isDefault") is True
    assert prom_ds.get("uid")

    dash_cfg = _load_yaml(GRAFANA_DASHBOARD_PROVIDER_PATH)
    providers = dash_cfg.get("providers", [])
    assert len(providers) == 1
    provider = providers[0]
    assert provider["type"] == "file"
    provider_path = provider["options"]["path"]
    assert provider_path

    compose = _load_yaml(COMPOSE_PATH)
    grafana_volumes = compose["services"]["grafana"].get("volumes", [])
    assert any(
        vol.startswith(f"./ops/grafana/dashboards:{provider_path}")
        for vol in grafana_volumes
    ), f"grafana volume mount for ./ops/grafana/dashboards must target {provider_path}"


def test_compose_provisions_prometheus_and_grafana_services() -> None:
    compose = _load_yaml(COMPOSE_PATH)
    services = compose.get("services", {})
    assert "prometheus" in services
    assert "grafana" in services

    prometheus = services["prometheus"]
    assert not prometheus["image"].endswith(":latest")
    assert ":" in prometheus["image"]
    assert "${MEOWMETA_PROMETHEUS_PORT:-9090}:9090" in prometheus.get("ports", [])
    assert "healthcheck" in prometheus
    extra_hosts = prometheus.get("extra_hosts", [])
    assert "host.docker.internal:host-gateway" in extra_hosts
    assert "meta-analytics:host-gateway" in extra_hosts
    assert any(
        vol.startswith("./ops/prometheus/prometheus.yml:/etc/prometheus/prometheus.yml")
        for vol in prometheus.get("volumes", [])
    )

    grafana = services["grafana"]
    assert not grafana["image"].endswith(":latest")
    assert ":" in grafana["image"]
    assert "${MEOWMETA_GRAFANA_PORT:-3000}:3000" in grafana.get("ports", [])
    assert "healthcheck" in grafana
    assert grafana.get("depends_on", {}).get("prometheus", {}).get("condition") == "service_healthy"
    assert any(
        vol.startswith("./ops/grafana/provisioning/datasources:/etc/grafana/provisioning/datasources")
        for vol in grafana.get("volumes", [])
    )
    assert any(
        vol.startswith("./ops/grafana/provisioning/dashboards:/etc/grafana/provisioning/dashboards")
        for vol in grafana.get("volumes", [])
    )


def test_dashboard_variables_match_gdd_contract() -> None:
    dashboard = _load_dashboard()
    assert dashboard.get("title") == "Meta Winrate"

    variables = {
        var["name"]: var
        for var in dashboard.get("templating", {}).get("list", [])
    }
    assert "opponent_kind" in variables
    assert "min_samples" in variables

    opponent = variables["opponent_kind"]
    assert opponent["type"] == "custom"
    assert opponent["current"]["value"] == "GHOST|BOT"
    opponent_values = {opt["value"] for opt in opponent.get("options", [])}
    assert {"GHOST|BOT", "GHOST", "BOT"}.issubset(opponent_values)

    min_samples = variables["min_samples"]
    assert min_samples["type"] == "custom"
    assert str(min_samples["current"]["value"]) == "3"
    sample_values = {str(opt["value"]) for opt in min_samples.get("options", [])}
    assert {"1", "3", "5", "10", "20"}.issubset(sample_values)


def test_dashboard_has_all_required_panels_and_queries() -> None:
    dashboard = _load_dashboard()
    ds_uid = _load_yaml(GRAFANA_DATASOURCE_PATH)["datasources"][0]["uid"]

    total_battles = _panel_by_title(dashboard, "Total Battles")
    assert total_battles["datasource"]["uid"] == ds_uid
    assert any(
        "meowmeta_battles_total" in t["expr"] and "$opponent_kind" in t["expr"]
        for t in total_battles.get("targets", [])
    )

    rejected = _panel_by_title(dashboard, "Rejected Events (DLT)")
    assert rejected["datasource"]["uid"] == ds_uid
    assert any(
        "meowmeta_analytics_rejected_total" in t["expr"]
        for t in rejected.get("targets", [])
    )

    expected_winrate_panels = [
        ("Class Winrate", "meowmeta_battles_total", "class_code"),
        ("Subclass Winrate", "meowmeta_battles_total", "subclass_code"),
        ("Crafted Item Winrate", "meowmeta_crafted_item_battles_total", "item_code"),
    ]
    for title, metric, group_label in expected_winrate_panels:
        panel = _panel_by_title(dashboard, title)
        assert panel["type"] == "table"
        assert panel["datasource"]["uid"] == ds_uid
        exprs = [target["expr"] for target in panel.get("targets", [])]
        assert len(exprs) >= 2, f"{title} must query both battle count and winrate"
        assert any(
            metric in expr and f"by ({group_label})" in expr and "$min_samples" in expr and "outcome=\"WIN\"" not in expr
            for expr in exprs
        ), f"{title} missing battle count query grouped by {group_label}"
        assert any(
            metric in expr
            and f"by ({group_label})" in expr
            and 'outcome="WIN"' in expr
            and "$min_samples" in expr
            and "$opponent_kind" in expr
            and "/" in expr
            for expr in exprs
        ), f"{title} missing winrate ratio query grouped by {group_label}"


def test_every_promql_expr_uses_only_closed_gdd_metrics_and_labels() -> None:
    dashboard = _load_dashboard()
    observed_metrics: set[str] = set()
    observed_labels: set[str] = set()
    expr_count = 0

    for panel in _all_panels(dashboard):
        for target in panel.get("targets", []):
            expr = target.get("expr", "").strip()
            assert expr, f"empty expr in panel {panel.get('title')!r}"
            expr_count += 1

            for forbidden in FORBIDDEN_LABELS:
                assert forbidden not in expr, f"unbounded label {forbidden!r} found in {expr!r}"

            metrics, labels, metric_label_pairs = _extract_metrics_and_labels(expr)
            assert metrics, f"no metric detected in expr {expr!r}"
            unknown_metrics = metrics - ALLOWED_METRICS
            assert not unknown_metrics, f"unknown metric(s) {unknown_metrics} in {expr!r}"

            unknown_labels = labels - ALLOWED_LABELS
            assert not unknown_labels, f"unknown label(s) {unknown_labels} in {expr!r}"

            for metric_name, label_name in metric_label_pairs:
                allowed_for_metric = ALLOWED_METRIC_LABELS[metric_name]
                assert label_name in allowed_for_metric, (
                    f"label {label_name!r} is not declared on {metric_name!r} in {expr!r}"
                )

            observed_metrics.update(metrics)
            observed_labels.update(labels)

    assert expr_count >= 8
    assert observed_metrics == ALLOWED_METRICS
    assert observed_labels == ALLOWED_LABELS


def test_promql_extractor_catches_unknown_metrics_and_labels() -> None:
    metrics, labels, pairs = _extract_metrics_and_labels(
        'sum by (runId) (http_requests_total{battleId="abc"})'
    )
    assert "http_requests_total" in metrics
    assert {"runId", "battleId"}.issubset(labels)
    assert ("http_requests_total", "battleId") in pairs


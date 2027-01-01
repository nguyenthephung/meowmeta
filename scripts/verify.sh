#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

FULL=0
for arg in "$@"; do
  case "$arg" in
    --full) FULL=1 ;;
    -h|--help)
      echo "Usage: scripts/verify.sh [--full]"
      echo "  --full  also render every Mermaid block in docs/ with mermaid-cli"
      exit 0
      ;;
    *) echo "Unknown argument: $arg" >&2; exit 2 ;;
  esac
done

step() { printf '\n==> %s\n' "$1"; }
fail() { printf 'verify: %s\n' "$1" >&2; exit 1; }

major_of() { sed -E 's/^[^0-9]*([0-9]+).*/\1/' <<<"$1"; }

resolve_java_home() {
  if [[ -n "${JAVA_HOME:-}" && -x "$JAVA_HOME/bin/java" ]]; then
    local current
    current="$("$JAVA_HOME/bin/java" -XshowSettings:properties -version 2>&1 | awk -F'= ' '/java.specification.version/{print $2}')"
    [[ "$current" == "21" ]] && return 0
  fi
  if [[ -x /usr/libexec/java_home ]] && /usr/libexec/java_home -v 21 >/dev/null 2>&1; then
    JAVA_HOME="$(/usr/libexec/java_home -v 21)"
    export JAVA_HOME
    return 0
  fi
  if command -v java >/dev/null 2>&1; then
    local spec
    spec="$(java -XshowSettings:properties -version 2>&1 | awk -F'= ' '/java.specification.version/{print $2}')"
    if [[ "$spec" == "21" ]]; then
      JAVA_HOME="$(java -XshowSettings:properties -version 2>&1 | awk -F'= ' '/java.home/{print $2}')"
      export JAVA_HOME
      return 0
    fi
  fi
  return 1
}

resolve_python() {
  local candidate
  for candidate in "$REPO_ROOT/tools/.venv/bin/python" python3.13 python3.12 python3; do
    if command -v "$candidate" >/dev/null 2>&1; then
      if "$candidate" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 12) else 1)' 2>/dev/null; then
        PYTHON="$(command -v "$candidate")"
        export PYTHON
        return 0
      fi
    fi
  done
  return 1
}

preflight() {
  step "Preflight: toolchain"
  resolve_java_home || fail "Java 21 not found. Install a JDK 21 and/or set JAVA_HOME to it."
  echo "java    $("$JAVA_HOME/bin/java" -version 2>&1 | head -1) ($JAVA_HOME)"

  command -v node >/dev/null 2>&1 || fail "Node.js not found. Install Node >= 22."
  local node_major
  node_major="$(major_of "$(node -v)")"
  (( node_major >= 22 )) || fail "Node $(node -v) is too old. Install Node >= 22."
  echo "node    $(node -v), npm $(npm -v)"

  resolve_python || fail "Python >= 3.12 not found. Install it (e.g. brew install python@3.12), then: python3.12 -m venv tools/.venv && tools/.venv/bin/pip install -r tools/requirements.txt"
  echo "python  $("$PYTHON" --version) ($PYTHON)"

  command -v docker >/dev/null 2>&1 || fail "Docker CLI not found. Install Docker Desktop."
  docker info >/dev/null 2>&1 || fail "Docker daemon is not running. Start Docker Desktop and retry."
  echo "docker  $(docker version --format '{{.Server.Version}}')"
}

check_python_deps() {
  "$PYTHON" -c 'import pytest, jsonschema, referencing, yaml, PIL' 2>/dev/null \
    || fail "Python tooling missing. Run: python3.12 -m venv tools/.venv && tools/.venv/bin/pip install -r tools/requirements.txt"
}

verify_tools() {
  step "Agent mirror (.kiro <-> .agents, AGENTS.md < 80 lines)"
  "$PYTHON" tools/check_agent_mirror.py

  step "Catalog JSON Schema + data"
  "$PYTHON" tools/validate_catalog.py

  step "Python tool tests"
  (cd tools && "$PYTHON" -m pytest)
}

REDOCLY_CLI="@redocly/cli@2.98.0"
MERMAID_CLI="@mermaid-js/mermaid-cli@12.2.0"
MERMAID_DOCS=(docs/STATECHART.md docs/FEATURE_MAP.md docs/GDD.md)

verify_contract() {
  step "OpenAPI contract lint (docs/API_CONTRACT.yaml)"
  npx -y "$REDOCLY_CLI" lint meowmeta
}

mermaid_docs_changed() {
  [[ -n "$(git status --porcelain -- docs/STATECHART.md docs/FEATURE_MAP.md)" ]]
}

verify_mermaid() {
  if (( FULL == 0 )) && ! mermaid_docs_changed; then
    step "Mermaid render: skipped (no --full and STATECHART/FEATURE_MAP unchanged)"
    return 0
  fi
  step "Mermaid render (mermaid-cli)"
  local out_dir=".verify/mermaid" doc blocks
  rm -rf "$out_dir" && mkdir -p "$out_dir"
  for doc in "${MERMAID_DOCS[@]}"; do
    blocks="$(grep -c '^```mermaid' "$doc" || true)"
    if (( blocks == 0 )); then
      echo "$doc: no mermaid blocks"
      continue
    fi
    npx -y -p "$MERMAID_CLI" mmdc -q -i "$doc" -o "$out_dir/$(basename "$doc" .md).md"
    echo "$doc: $blocks block(s) rendered"
  done
}

verify_backend() {
  step "Backend: battle-engine (ArchUnit + source scan), game-server and meta-analytics (Testcontainers)"
  (cd backend && ./gradlew --console=plain -q :battle-engine:test :game-server:test :meta-analytics:test)
  echo "backend tests passed"
}

GENERATED_API_DIR="frontend/src/app/api/generated"
install_frontend() {
  step "Frontend: install"
  (
    cd frontend
    if [[ ! -d node_modules || package-lock.json -nt node_modules/.package-lock.json ]]; then
      npm ci --no-audit --no-fund
    fi
  )
}
verify_generated_api() {
  step "Frontend: API types in $GENERATED_API_DIR match gen:api from docs/API_CONTRACT.yaml"
  local regenerate="run: (cd frontend && npm run gen:api), then commit $GENERATED_API_DIR"
  git diff --quiet -- "$GENERATED_API_DIR" \
    || fail "$GENERATED_API_DIR differs from the committed output (hand-edited?); $regenerate"
  (cd frontend && npm run --silent gen:api)
  git diff --exit-code -- "$GENERATED_API_DIR" \
    || fail "$GENERATED_API_DIR is stale against docs/API_CONTRACT.yaml; $regenerate"
  [[ -z "$(git ls-files --others --exclude-standard -- "$GENERATED_API_DIR")" ]] \
    || fail "$GENERATED_API_DIR has uncommitted generated files; $regenerate"
  echo "generated API types are up to date"
}
verify_frontend() {
  step "Frontend: prettier, lint, lint-rule tests, unit tests, build"
  (
    cd frontend
    npx prettier --check src eslint-rules eslint.config.js
    npm run lint
    npm run test:lint-rules
    npm test -- --watch=false
    npm run build
  )
}

verify_compose() {
  step "Docker Compose config"
  docker compose config -q
  echo "docker-compose.yml valid"
  docker compose -f docker-compose.yml -f compose.deploy.yml config -q
  echo "compose.deploy.yml overlay valid"
  docker compose -f docker-compose.yml -f compose.deploy.yml -f compose.prod.yml config -q
  echo "compose.prod.yml overlay valid"
}

preflight
check_python_deps
verify_tools
verify_contract
install_frontend
verify_generated_api
verify_mermaid
verify_compose
verify_backend
verify_frontend

step "All checks passed"

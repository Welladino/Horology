#!/usr/bin/env bash
# A real `./horology setup` from this checkout, on a throwaway project: install, record a run, set up again,
# stop, start, and find the run. A disposable Postgres stands in for Neon. Run by GitHub Actions on
# Intel/AMD and Arm Linux, and by hand:
#   bash scripts/ci/check_install.sh            services only
#   bash scripts/ci/check_install.sh --agents   also installs the skills in Claude Code, with temporary
#                                               settings (needs `claude` and python3)
# It deletes only the containers it made.
set -euo pipefail
cd "$(dirname "$0")/../.."
work="$(mktemp -d)"
db="horology-check-db-$$"
export HOROLOGY_PROJECT="horology-check-$$" HOROLOGY_ENV_FILE="$work/env" HOROLOGY_NO_APP_CODEX=1
export DOCKER_CONFIG="${DOCKER_CONFIG:-$HOME/.docker}"
compose() { docker compose -p "$HOROLOGY_PROJECT" --env-file "$HOROLOGY_ENV_FILE" -f scripts/ops/local/compose.yaml "$@"; }
smoke() { compose exec -T document-graph python - "$1" < scripts/ci/install_smoke.py; }
cleanup() {
  code=$?
  compose down -v >/dev/null 2>&1 || true
  docker rm -fv "$db" >/dev/null 2>&1 || true
  rm -rf "$work"
  [[ $code -ne 0 ]] || echo "Install check passed on $(uname -s) $(uname -m)."
  exit "$code"
}
trap cleanup EXIT
if [[ "${1:-}" == --agents ]]; then
  mkdir "$work/home" "$work/claude"
  export HOME="$work/home" CLAUDE_CONFIG_DIR="$work/claude"
else  # no agents on PATH, so nothing is installed into the real ones
  mkdir "$work/bin"
  for name in node docker git docker-credential-desktop docker-credential-osxkeychain; do
    if path="$(command -v "$name")"; then ln -s "$path" "$work/bin/$name"; fi
  done
  export PATH="$work/bin:/usr/bin:/bin"
fi

echo "== Without a connection string, setup asks for one"
code=0; ./horology setup || code=$?; [[ $code -eq 2 ]]
code=0; ./horology database < /dev/null || code=$?; [[ $code -eq 2 ]]

echo "== Install"
# Containers reach this Postgres through the computer. Docker Desktop has a name for that. On Linux it runs on the
# host's own network, because Docker keeps containers on different networks apart.
image=pgvector/pgvector:0.8.0-pg16
login=(-e POSTGRES_USER=owner -e POSTGRES_PASSWORD=check-only -e POSTGRES_DB=horology)
if [[ "$(uname -s)" == Darwin ]]; then
  host=host.docker.internal
  docker run -d --name "$db" "${login[@]}" -p 127.0.0.1:18866:18866 "$image" -c port=18866 >/dev/null
else
  host="$(docker network inspect bridge -f '{{(index .IPAM.Config 0).Gateway}}')"
  docker run -d --name "$db" "${login[@]}" --network host "$image" -c port=18866 -c "listen_addresses=127.0.0.1,$host" >/dev/null
fi
for _ in $(seq 45); do docker exec "$db" pg_isready -q -h 127.0.0.1 -p 18866 -U owner -d horology && break; sleep 1; done
set_line() { sed "s|^$1=.*|$1=$2|" "$work/env" > "$work/env.tmp" && cat "$work/env.tmp" > "$work/env" && rm "$work/env.tmp"; }
set_line NEON_DATABASE_URL "postgresql://owner:check-only@$host:18866/horology"
set_line HOROLOGY_GRAPH_PORT 18865
./horology setup
smoke claim
echo "== The sign-in check behind ./horology database tells a right password from a wrong one"
owner_check() { compose run --rm -T --no-deps migrate python migrate.py --check; }
owner_check
set_line NEON_DATABASE_URL "postgresql://owner:wrong@$host:18866/horology"
if owner_check > "$work/out" 2>&1; then exit 1; fi; grep -q "Could not sign in" "$work/out"
set_line NEON_DATABASE_URL "postgresql://owner:check-only@$host:18866/horology"
echo "== Install again changes nothing"
before="$(cksum < "$work/env")"; ./horology setup; [[ "$(cksum < "$work/env")" == "$before" ]]
echo "== Stop and start"
./horology stop; ./horology setup; smoke find
echo "== A wrong graph password is explained, not reset"
set_line GRAPH_DB_PASSWORD wrong-password
code=0; ./horology setup > "$work/out" 2>&1 || code=$?
[[ $code -eq 1 ]]; grep -q "another password" "$work/out"

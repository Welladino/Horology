#!/usr/bin/env bash
# A real `./horology setup` from this checkout, on a throwaway project: install, record a run, stop,
# start, back up, reinstall, restore. Run by GitHub Actions on Intel/AMD and Arm Linux, and by hand:
#   bash scripts/ci/check_install.sh            services only
#   bash scripts/ci/check_install.sh --agents   also connects Claude Code and installs the skills, with
#                                               temporary settings (needs `claude` and python3)
# It deletes only the Docker project it made.
set -euo pipefail
cd "$(dirname "$0")/../.."
project="horology-check-$$"
work="$(mktemp -d)"
skip=connect,skills,script
if [[ "${1:-}" == --agents ]]; then
  skip=script
  export DOCKER_CONFIG="${DOCKER_CONFIG:-$HOME/.docker}" HOROLOGY_NO_APP_CODEX=1
  mkdir "$work/home" "$work/claude" "$work/codex"
  export HOME="$work/home" CLAUDE_CONFIG_DIR="$work/claude" CODEX_HOME="$work/codex"
fi
env="$work/env"
# A tag nobody publishes, so this checkout is built and tested, never a downloaded image.
(umask 077; echo "HOROLOGY_IMAGE_TAG=check-local" > "$env")
horology() { local command="$1"; shift; ./horology "$command" --project "$project" --env-file "$env" --state-file "$work/state.json" "$@"; }
compose() { docker compose -p "$project" --env-file "$env" -f ops/local/compose.yaml --profile gateway "$@"; }
setup() { horology setup --yes --graph-port 18865 --gateway-port 18867 --skip "$skip"; }
smoke() { compose exec -T document-graph python - "$1" < scripts/ci/install_smoke.py; }
backup=""
cleanup() {
  code=$?
  [[ $code -eq 0 ]] || compose logs --no-color --tail 40 migrate document-graph || true
  compose down -v >/dev/null 2>&1 || true
  [[ -z "$backup" ]] || rm -f "$backup"
  rm -rf "$work"
  [[ $code -ne 0 ]] || echo "Install check passed on $(uname -s) $(uname -m)."
  exit "$code"
}
trap cleanup EXIT

echo "== Install"; setup
smoke claim
echo "== Install again changes nothing"; before="$(cksum < "$env")"; setup; [[ "$(cksum < "$env")" == "$before" ]]
echo "== Stop and start"; horology stop; setup; smoke find
echo "== Back up"; saved="$(horology backup)"; echo "$saved"
backup="$(grep -oE '/[^ ]+\.sql' <<< "$saved")"; [[ -s "$backup" ]]
echo "== Restore on a fresh install with new passwords"
compose down -v
(umask 077; echo "HOROLOGY_IMAGE_TAG=check-local" > "$env"); rm -f "$work/state.json"
setup
compose stop document-graph gateway
compose exec -T postgres psql -q -U horology_owner -d horology -v ON_ERROR_STOP=1 --single-transaction < "$backup" > /dev/null
horology setup --yes --only services
smoke find

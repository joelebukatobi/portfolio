#!/usr/bin/env bash
# Runs the post-deploy checks FROM THE SERVER, in the app folder, over SSH.
#
# Why: the host puts a browser-verification page ("One moment, please...") in
# front of some requests from GitHub's datacenter addresses. Those get a 200 HTML
# page instead of the app, so a check run from the GitHub runner can fail while the
# app is perfectly healthy. The server asking for its own public URL does not
# come from a GitHub address.
#
# Usage (from the app folder): verify-from-server.sh BASE_URL EXPECTED_SHA [EXPECTED_ENV] [BOOT_TIMEOUT]
set -eo pipefail

BASE_URL="${1:?BASE_URL required (e.g. https://example.com)}"
EXPECTED_SHA="${2:?EXPECTED_SHA required (the deployed git SHA)}"
EXPECTED_ENV="${3:-}"
BOOT_TIMEOUT="${4:-180}"
BASE_URL="${BASE_URL%/}"

# The health script parses JSON with node, so use the app's own Node. cPanel keeps
# it at ~/nodevenv/<application root>/<version>/, named after the app folder.
APP_NAME="$(basename "$PWD")"
# "|| true": with pipefail a failed ls would otherwise exit here without the message below.
NODEVENV_ACTIVATE="$(ls "$HOME"/nodevenv/"$APP_NAME"/*/bin/activate 2>/dev/null | head -1 || true)"
if [ -z "$NODEVENV_ACTIVATE" ]; then
  echo "::error::No cPanel Node environment found for '$APP_NAME', so there is no node to parse the health JSON with"
  exit 1
fi
# The activate script is not written for `set -u`.
# shellcheck disable=SC1090
source "$NODEVENV_ACTIVATE"
set -u

echo "Checking ${BASE_URL} from the server ($(hostname)) with node $(node --version)"

EXPECTED_ASSET_VERSION="$EXPECTED_SHA" EXPECTED_ENV="$EXPECTED_ENV" \
  bash scripts/verify-remote-health.sh "${BASE_URL}/health" 20 15 10 "$BOOT_TIMEOUT"
bash scripts/verify-remote-artifacts.sh "$BASE_URL" "$EXPECTED_SHA" 0
bash scripts/verify-remote-smoke.sh "$BASE_URL" "$EXPECTED_SHA"

#!/bin/sh
# Runs the browser test against a throwaway copy of the whole app: its own
# containers, ports and empty database, removed afterwards. Your data is not touched.
set -eu
cd "$(dirname "$0")/.."

export APP_PORT=8090 DB_PUBLISHED_PORT=5434
compose="docker compose -p issue-tracker-e2e"
trap '$compose down --volumes' EXIT

$compose up --build --detach --wait || {
  $compose logs
  exit 1
}
cd web && npx playwright test || {
  $compose logs app
  exit 1
}

#!/usr/bin/env bash
set -euo pipefail

main() {
  local target="${1:-${SSH_ORIGINAL_COMMAND:-}}"

  cd "$(dirname "$(readlink -f "$0")")/.."
  git fetch --quiet --tags origin main
  if [ -z "$target" ]; then
    # The newest release, or main if there is none yet.
    target="$(git describe --tags --abbrev=0 --match 'v*' origin/main 2>/dev/null || echo origin/main)"
    target="$(git rev-parse "$target^{commit}")"
  fi
  if ! [[ "$target" =~ ^[0-9a-f]{40}$ ]]; then
    echo "Expected a full commit id, got: $target" >&2
    exit 1
  fi

  git checkout --quiet --detach "$target"
  echo "Deploying $(git log --oneline -1)"

  cd deploy
  docker compose -f compose.prod.yaml up -d --build --remove-orphans

  # The API needs about a minute to start on the server.
  local deadline=$((SECONDS + 300))
  while [ "$SECONDS" -lt "$deadline" ]; do
    if docker compose -f compose.prod.yaml exec -T web wget -T 5 -qO- http://macromate-api:8080/api/health >/dev/null 2>&1; then
      docker image prune -f >/dev/null
      docker builder prune -f --filter until=168h >/dev/null
      echo "Deployed $(git rev-parse --short HEAD)"
      exit 0
    fi
    sleep 2
  done

  echo "The API did not answer /api/health after the deploy" >&2
  docker compose -f compose.prod.yaml logs api --tail 50 >&2
  exit 1
}

main "$@"

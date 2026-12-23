#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

docker compose up -d --wait

cleanup() {
  trap '' INT TERM
  kill 0 2>/dev/null || true
  wait 2>/dev/null || true
  docker compose stop
}
trap cleanup EXIT

export JAVA_HOME="$(/usr/libexec/java_home -v 25)"
mvn -q -f api/pom.xml spring-boot:run -Dspring-boot.run.profiles=dev &
pnpm --dir web dev

#!/usr/bin/env bash
# Rebuild and restart the whole stack, then wait until the app answers. Data is kept.
set -euo pipefail
cd "$(dirname "$0")"

engine=docker
command -v docker >/dev/null || engine=podman
# Podman reuses the old container after a rebuild without --force-recreate; harmless with Docker.
"$engine" compose up -d --build --force-recreate

port=${APP_PORT:-$(sed -n 's/^APP_PORT=\([0-9]*\).*/\1/p' .env 2>/dev/null || true)}
url=http://localhost:${port:-3000}
for _ in {1..60}; do
  if curl -fs "$url/api/health" >/dev/null 2>&1; then echo "tag-links is up: $url"; exit 0; fi
  sleep 1
done
echo "tag-links did not answer on $url within 60s. Check: $engine compose logs" >&2
exit 1

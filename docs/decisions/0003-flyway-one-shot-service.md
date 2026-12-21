# 0003. Flyway runs as a one-shot compose service

- Status: accepted
- Date: 2026-12-21

## Context
We want versioned SQL migrations without adding a Node migration library.

## Decision
Use the official `flyway/flyway` image as a compose service that runs `migrate` and exits.
The backend depends on it with `condition: service_completed_successfully`.
Migrations are plain SQL in `db/migrations/`.

## Consequences
- Migrations are just SQL files, and the app doesn't need to know about them.
- Applied migrations must never be edited, because Flyway checksums them. Always add `V<n+1>__...sql`.
- Needs a compose that supports `service_completed_successfully` (Docker Compose v2; recent podman-compose).

# 0005. No authentication; ports bound to localhost

- Status: superseded by 0019 (ports are still bound to localhost)
- Date: 2026-12-21

## Context
This is a personal tool on one laptop, and the links point at internal company systems.

## Decision
There is no login. Compose binds the app (3000) and Postgres (5432) to `127.0.0.1` only.

## Consequences
- Zero auth code.
- Before hosting it anywhere shared, put it behind a reverse proxy with SSO (e.g. oauth2-proxy)
  rather than adding auth to the app. Record that as a new decision.

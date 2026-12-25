---
name: restart
description: Rebuild and restart the tag-links app with restart.sh. Use when the user asks to restart, rebuild or redeploy the app, or wants code or migration changes live on localhost.
---

Run `./restart.sh` from the repo root (allow up to 5 minutes; the first build pulls images).
It picks Docker or Podman, rebuilds, runs pending migrations and waits for `/api/health`. Data is kept.

- Success: it prints the URL. Tell the user to reload any open tab.
- Failure: read the logs of the `flyway` and `backend` services (`docker compose logs <service>`, or
  `podman compose logs <service>`) and report the cause.
- Never run `compose down -v` or remove the `pgdata` volume to fix a failure: that deletes the user's links.

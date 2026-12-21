# 0004. Express 5 + pg, no ORM

- Status: accepted
- Date: 2026-12-21

## Context
The API is about eight endpoints over one table.

## Decision
Express 5 (async errors handled natively) with raw parameterised SQL via `pg`. Validation is
hand-written in `validate.js`, with no schema library.

## Consequences
- Two runtime dependencies in total.
- SQL lives in `server.js` next to the route that uses it.
- If the number of tables grows, consider a thin query module before reaching for an ORM.

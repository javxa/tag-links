# 0006. Accept http:// as well as https:// links

- Status: accepted
- Date: 2026-12-21

## Context
Internal tools (Grafana, ArgoCD and so on) are sometimes served over plain http. The claude.ai
version only made https links clickable.

## Decision
Accept and link both `http://` and `https://`, and reject every other scheme (e.g. `javascript:`) in
`validate.js` and in a DB CHECK constraint. Inputs without a scheme get `https://` added.

## Consequences
- Internal http dashboards work.
- Scheme checks happen in two places (app and DB). Keep them in sync.

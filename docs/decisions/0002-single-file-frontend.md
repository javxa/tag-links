# 0002. Single-file vanilla frontend, no build step

- Status: Superseded by 0016
- Date: 2026-12-21

## Context
The UI started as a claude.ai artifact: one HTML file with inline CSS and JS. The goal is minimal code
and minimal tooling.

## Decision
Keep `backend/public/index.html` as the whole UI. It has no framework, bundler or npm packages.
Express serves it as a static file. The mind map uses positioned buttons, an SVG for the lines and CSS
transitions for the zoom.

## Consequences
- Nothing to build or upgrade, and it's easy to read in one go.
- If the file grows past roughly 800 lines or needs real state management, reconsider (e.g. Preact without a build).

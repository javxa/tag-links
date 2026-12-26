# 0016. Svelte and TypeScript, built with Vite

- Status: accepted
- Date: 2026-12-26

## Context
The single `index.html` (0002) had become unreadable: one function did layout, HTML, styling and animation,
HTML was built from strings, and every change had to call the right render functions by hand. It was still
under the 800 lines set in 0002, but only because the lines were packed. The owner also wants TypeScript.

## Decision
- The UI moves to `frontend/`: Svelte 5 components, built by Vite. Svelte needs the least code of the
  frameworks considered (Angular, React, Preact) and keeps HTML, CSS and logic close to what we had.
- What the map shows and where is pure TypeScript in `map.ts`, tested with Node's own test runner.
- The backend stays Express + SQL (0004), now in TypeScript. Node runs it directly by stripping the types,
  so it has no build step. That rules out syntax that needs compiling, such as `enum`.
- One `Dockerfile` in the root builds both. Type errors and failing tests stop the build.
- TypeScript stays on 6 until `svelte-check` supports 7 without extra setup.

## Consequences
- More files and lines, a build step, and dev dependencies to keep updated. The only runtime
  dependencies are still `express` and `pg`.
- Local development needs Node 22.18 or later. `./restart.sh` still only needs Docker or Podman.
- Map bubbles glide to their new place while filtering, and stay put when the data reloads, instead of
  flying out from the centre each time.

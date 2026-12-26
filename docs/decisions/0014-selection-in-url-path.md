# 0014. Selected tags live in the URL path

- Status: accepted
- Date: 2026-12-25

## Context
Reloading the page lost the current tag selection. The order of the tags matters, as going back
removes the last one, so the owner wants them in the path rather than the query string.

## Decision
- The path is the selection in order, one URL-encoded tag name per segment: `/TSS/clinical-module`.
  It is read once on page load and rewritten whenever the selection changes. Tags that don't exist, or
  whose parent isn't selected before them (0013), are dropped from both once the links have loaded.
- Case is ignored, as everywhere else (0007): `/tss` selects `TSS` and the path is corrected to `/TSS`.
- `history.replaceState`, not `pushState`: going back is done in the map, and the browser's Back
  button leaves the app as before.
- The server returns `index.html` for any GET that prefers HTML, before the API routes. A tag may be
  called `api`, so `/api/...` can be a selection too. `fetch` and `curl` don't ask for HTML and
  still reach the API.

## Consequences
- A selection can be bookmarked. Renaming a tag breaks bookmarks that contain it.
- Opening an API URL such as `/api/links` in a browser tab shows the UI, not JSON. Use `curl`.
- If the browser's Back button should step through selections, switch to `pushState` and add a
  `popstate` listener.

# 0009. Import and export as JSON, including tags and icon URLs

- Status: accepted
- Date: 2026-12-22

## Context
Import/export used one `Title | URL | tag, tag` line per link. It had no place for tag icons (0008),
lost the case of renamed tags, and broke on titles containing `|`.

## Decision
- One JSON object replaces the line format:
  `{ "tags": [{ "name", "icon" }], "links": [{ "title", "url", "tags": ["name"] }] }`.
- Export is built in `index.html` from data it already has, so there is no export endpoint.
- `POST /api/links/import` takes that object instead of an array of links. `tags` is optional; tags
  only named by a link are created as before. Everything runs in one transaction.
- Tags are matched on `key`. An existing tag keeps its name, and its icon unless the file has one,
  so an import never clears an icon.

## Consequences
- An export restores into an empty database with tag names (case included) and icons intact.
- The old line format and the bare-array request body are no longer accepted.
- Import still only adds links; importing into a database that already has them creates duplicates.
- Ids and timestamps are not exported; use `pg_dump` for an exact backup.

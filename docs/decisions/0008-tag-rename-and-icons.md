# 0008. Tag rename and icon URL, edited in a Tags tab

- Status: accepted (icons can also be uploaded images since 0018)
- Date: 2026-12-21

## Context
The owner wants a list of all tags where names can be edited, and an optional icon per tag that
replaces the tag's circle in the map (image only, no name or count).

## Decision
- Migration V3 adds `tags.icon_url text` (nullable, `^https?://`, ≤ 2048 chars), the "column on
  `tags`" foreseen in 0007. We store a URL, not the image: no uploads, no file storage.
- `PUT /api/tags/:key` with `{ name, icon }` sets both in one `UPDATE`. Names keep their case
  (`normTagName`: trimmed, whitespace → `-`, no commas); the key follows via the generated column.
  Icons go through the same `normUrl` as links. An empty icon clears it.
- `GET /api/tags` now also returns `icon`; the UI uses it (without `?tags`) for both the tag list
  and the icon lookup when drawing bubbles. No separate "all tags" endpoint.
- UI: a Links / Tags tab switch in the right column of `index.html`. Each tag row is a small form
  (preview circle, name, icon URL, Save). The header filter narrows this list too.

## Consequences
- Renaming onto a name another tag already has (case-insensitively) returns 409; merging is still
  an open question.
- Icons are loaded straight from their URL by the browser, so a broken or slow host just shows an
  empty circle; the name stays in the bubble's tooltip and aria-label.
- The centre circle still shows text, even when the selected tag has an icon, so the path and link
  count stay visible.
- Tags without links don't appear in `GET /api/tags`, so they can't be edited in the UI (they're
  invisible everywhere else too).

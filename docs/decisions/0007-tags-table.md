# 0007. Tags in their own table, keyed by lower-cased name

- Status: accepted (tag names are unique per user since 0019)
- Date: 2026-12-21
- Supersedes: 0001

## Context
The owner wants to rename tags. With tags as `text[]` on `links` (0001) a tag has no identity of
its own: renaming rewrites every link that carries it, and there's nowhere to keep a display name
that differs from what's matched on.

## Decision
`tags(id bigint PK, name text, key text UNIQUE GENERATED AS lower(name))` plus a
`link_tags(link_id, tag_id)` join table (migration V2). Links reference tags by surrogate `id`, so
the key is not the primary key: renaming is `UPDATE tags SET name = … WHERE key = …`, and the key
follows. Lookups and filters (`?tags=`) match on `key`; the API returns `name`.

To keep code small the moving parts live in SQL:
- view `links_v`: links with `tags` as an array of names (same API shape as before, so the UI is unchanged);
- function `set_link_tags(link_id, names[])`: creates missing tags (existing ones keep their name) and replaces the link's tags.

## Consequences
- The API and UI didn't change. Tags in a link's array now come back sorted by key, not in insertion order.
- Renaming to a name whose key already exists fails on the unique constraint; that's a merge, which needs its own SQL.
- Tags that lose their last link stay in `tags` (they don't show up in `/api/tags`). Clean up with
  `DELETE FROM tags t WHERE NOT EXISTS (SELECT 1 FROM link_tags WHERE tag_id = t.id)` if it ever matters.
- Per-tag metadata (colour, description) now has an obvious home: a column on `tags`.
- Writes take a transaction (`tx()` in `db.js`) instead of a single INSERT.

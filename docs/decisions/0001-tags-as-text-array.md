# 0001. Tags as a Postgres text[] column, not a join table

- Status: superseded by 0007
- Date: 2026-12-21

## Context
The core query is "links that have ALL selected tags" plus "which other tags co-occur with them".
A normalised `tags` + `link_tags` schema needs joins, upsert logic and cleanup of orphan tags.

## Decision
Store tags as `text[]` on `links` with a GIN index. Filter with `tags @> $1` and count
co-occurring tags with `unnest(tags)`.

## Consequences
- Minimal code: no join table, no orphan cleanup, and one INSERT per link.
- Renaming a tag means `UPDATE links SET tags = array_replace(tags, old, new)`.
- There's no place for per-tag metadata (colour, description). If that's ever needed, add a
  `tag_meta(tag text primary key, …)` table and keep the array.

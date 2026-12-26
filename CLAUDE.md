# tag-links — project briefing

Read this first in every new session. Then read `docs/decisions/` before changing anything structural.

## What this is
A personal, tag-based link manager. The UI is a zoomable mind map: the centre circle is the
current tag selection, and the ring shows tags that co-occur with it. Click to narrow, click the centre or press Esc to go back.
Single user, runs locally via docker compose.

## Guiding principle: as little code as possible
The owner wants to write and maintain as little code as possible.
- Prefer configuration, SQL and platform features over new code.
- No new dependencies, frameworks, build steps or ORMs unless a decision record justifies it.
- Keep the frontend a single `backend/public/index.html` (vanilla JS/CSS).
- Before adding a feature, consider whether a small change to existing code does it.

## Layout
- `docker-compose.yml`: postgres → flyway (one-shot migrate) → backend
- `restart.sh`: rebuild + restart with Docker or Podman, waits for health; the `restart` skill in `.claude/skills/` runs it
- `db/migrations/`: Flyway SQL, `V<n>__<description>.sql`. Never edit an applied migration; add a new one.
- `backend/src/server.js`: Express 5 REST API + static files
- `backend/src/db.js`: pg pool and `tx()` transaction helper
- `backend/src/validate.js`: all input normalisation (tags lower-cased, spaces→`-`; http/https URLs only)
- `backend/public/index.html`: the whole UI
- `docs/decisions/`: decision records (ADRs)

## Run
`./restart.sh` (or the `restart` skill) → http://localhost:3000. More in README.md.
Prefer Docker; use Podman where Docker isn't installed (the owner's work Mac has Podman, their Windows PC at home has Docker).
`restart.sh` picks the right one; for other commands check `command -v docker` and otherwise use `podman compose`.

## Data model
- `links(id uuid, title, url, created_at, updated_at)`
- `tags(id bigint, name, key, icon_url, parent_id)`: `key` is generated as `lower(name)` and unique; links point at `id`, so renaming = `UPDATE tags SET name`. `icon_url` (nullable, http/https) replaces the tag's circle in the map with that image. `parent_id` (nullable) puts a tag under another: the UI hides it until the parent is selected.
- `link_tags(link_id, tag_id)` join table. View `link_tags_all` adds the ancestors of each link's tags; use it for filtering and counting.
- View `links_v` = links + `tags` (array of names) + `all_tags` (with ancestors); function `set_link_tags(link_id, names[])` writes a link's tags.
"Has all of these tags" = `HAS_ALL` in `server.js` (match on `key`, `HAVING count(*) = cardinality($1)`).

## Working agreements for Claude
- Every structural or non-obvious choice gets a new file in `docs/decisions/` (copy `0000-template.md`, next number).
  If a decision replaces an older one, mark the old one "Superseded by NNNN". Don't delete it.
- Keep this file current: update Layout, Data model or Open questions when they change.
- Schema changes are a new Flyway migration plus a note in the relevant decision record.
- Test API changes against a real Postgres before handing over.

## Decision index
- 0001 Tags as a Postgres text[] column, not a join table (superseded by 0007)
- 0002 Single-file vanilla frontend, no build step
- 0003 Flyway runs as a one-shot compose service
- 0004 Express 5 + pg, no ORM
- 0005 No authentication; ports bound to localhost
- 0006 Accept http:// as well as https:// links
- 0007 Tags in their own table, keyed by lower-cased name
- 0008 Tag rename and icon URL, edited in a Tags tab
- 0009 Import and export as JSON, including tags and icon URLs
- 0010 Map fills the first screen, lists below, no header
- 0011 Selected tags float as small circles inside the centre
- 0012 A tag with one link left opens that link
- 0013 Parent tags hide their children, and links inherit them
- 0014 Selected tags live in the URL path
- 0015 Show links instead of tags once filtering stops paying off

## Open questions / ideas
- Tag merging (repoint `link_tags`, delete the old tag); renaming onto an existing name returns 409 today
- Optional: run the UI on top of linkding's API instead of our own backend

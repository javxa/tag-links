# tag-links — project briefing

Read this first in every new session. Then read `docs/decisions/` before changing anything structural.

## What this is
A personal, tag-based link manager. The UI is a zoomable mind map: the centre circle is the
current tag selection, and the ring shows tags that co-occur with it. Click to narrow, click the centre or press Esc to go back.
Users sign in with Google and see only their own links. Runs locally via docker compose.

## Guiding principle: as little code as possible
The owner wants to write and maintain as little code as possible.
- Prefer configuration, SQL and platform features over new code.
- No new dependencies, frameworks, build steps or ORMs unless a decision record justifies it.
- Write readable code: descriptive names, small functions and components, formatted with Prettier.
- Before adding a feature, consider whether a small change to existing code does it.

## Layout
- `docker-compose.yml`: postgres → flyway (one-shot migrate) → backend → oauth2-proxy (Google sign-in, the only published app port). Settings in `.env`, see `.env.example`
- `restart.sh`: rebuild + restart with Docker or Podman, waits for health; the `restart` skill in `.claude/skills/` runs it
- `db/migrations/`: Flyway SQL, `V<n>__<description>.sql`. Never edit an applied migration; add a new one.
- `Dockerfile`: checks and builds the frontend, checks the backend, puts both in one image
- `backend/src/server.ts`: Express 5 REST API + static files. Node runs the TypeScript directly (no build)
- `backend/src/db.ts`: pg pool and `tx()` transaction helper
- `backend/src/validate.ts`: all input normalisation (tags lower-cased, spaces→`-`; http/https URLs only, tag icons may also be `data:` images)
- `frontend/src/`: the UI, Svelte 5 + TypeScript, built by Vite
  - `map.ts`: which bubbles the map shows and where (pure functions, tests in `map.test.ts`)
  - `state.svelte.ts`: shared state, loading, and `change()` for every write; `api.ts`: the REST calls
  - `icon.ts`: turns a pasted or uploaded image into a small `data:` URL
  - `TagMap.svelte`: map, breadcrumb, filter box and keyboard; `LinkList`, `LinkForm`, `ImportExport`, `TagList`, `TagRow`: the lists
- `docs/decisions/`: decision records (ADRs)

## Run
`./restart.sh` (or the `restart` skill) → http://localhost:3000. More in README.md.
Prefer Docker; use Podman where Docker isn't installed (the owner's work Mac has Podman, their Windows PC at home has Docker).
`restart.sh` picks the right one; for other commands check `command -v docker` and otherwise use `podman compose`.

## Check
Per folder, with Node 22.18+: `npm run check` (types) in both, `npm test` and `npm run format` in `frontend/`.
The image build runs the checks and tests too. Without a recent Node, run them in a `node:22-alpine` container.

## Data model
- `links(id uuid, owner, title, url, created_at, updated_at)`
- `owner` on links and tags is the user's email in lower case. Every query must filter on it (`res.locals.owner` in `server.ts`).
- `tags(id bigint, owner, name, key, icon_url, parent_id)`: `key` is generated as `lower(name)` and unique per owner; links point at `id`, so renaming = `UPDATE tags SET name`. `icon_url` (nullable, http/https or an uploaded image as a `data:` URL) replaces the tag's circle in the map with that image. `parent_id` (nullable) puts a tag under another: the UI hides it until the parent is selected.
- `link_tags(link_id, tag_id)` join table. View `link_tags_all` adds the ancestors of each link's tags; use it for filtering and counting.
- View `links_v` = links + `tags` (array of names) + `all_tags` (with ancestors); function `set_link_tags(link_id, names[])` writes a link's tags.
"Has all of these tags" = `HAS_ALL` in `server.ts` (match on `key`, `HAVING count(*) = cardinality($1)`).

## Working agreements for Claude
- Every structural or non-obvious choice gets a new file in `docs/decisions/` (copy `0000-template.md`, next number).
  If a decision replaces an older one, mark the old one "Superseded by NNNN". Don't delete it.
- Keep this file current: update Layout, Data model or Open questions when they change.
- Schema changes are a new Flyway migration plus a note in the relevant decision record.
- Test API changes against a real Postgres before handing over.

## Decision index
- 0001 Tags as a Postgres text[] column, not a join table (superseded by 0007)
- 0002 Single-file vanilla frontend, no build step (superseded by 0016)
- 0003 Flyway runs as a one-shot compose service
- 0004 Express 5 + pg, no ORM
- 0005 No authentication; ports bound to localhost (superseded by 0019)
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
- 0016 Svelte and TypeScript, built with Vite
- 0017 The link list shows tags with their parents
- 0018 Uploaded tag icons are stored as data: URLs
- 0019 Google sign-in with oauth2-proxy, links and tags per user

## Open questions / ideas
- Tag merging (repoint `link_tags`, delete the old tag); renaming onto an existing name returns 409 today
- Optional: run the UI on top of linkding's API instead of our own backend

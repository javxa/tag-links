# tag-links

A tag-based link manager shown as a zoomable mind map. The centre circle is your current
tag selection and the ring around it lists every tag that co-occurs with it. Click a tag to
narrow down, then click the centre (or press Esc) to go back. The selection is kept in the URL path
(`/TSS/clinical-module`), so it survives a reload and can be bookmarked.

## Stack

| Part      | What                                                              |
|-----------|-------------------------------------------------------------------|
| Frontend  | Svelte 5 + TypeScript, built by Vite and served by the backend    |
| Backend   | Node 22 + TypeScript + Express 5 + `pg`                           |
| Database  | Postgres 17: `links`, `tags`, `link_tags`                         |
| Sign-in   | oauth2-proxy with Google, in front of the backend                 |
| Migrations| Flyway 11, runs once on `up` and exits before the backend starts  |

```
.
├── docker-compose.yml
├── restart.sh              # rebuild + restart, Docker or Podman
├── .env.example
├── Dockerfile              # checks and builds frontend + backend into one image
├── db/migrations/          # Flyway SQL migrations (V1__..., V2__..., ...)
├── frontend/src/
│   ├── map.ts              # which bubbles the map shows and where (tests in map.test.ts)
│   ├── state.svelte.ts     # shared state
│   ├── api.ts              # REST calls
│   └── *.svelte            # App, TagMap, LinkList, LinkForm, TagList, TagRow, ImportExport
└── backend/src/
    ├── server.ts           # REST API + static files
    ├── db.ts               # pg pool
    └── validate.ts         # input normalisation
```

## Run it

```sh
cp .env.example .env        # then fill it in, see Sign-in below
./restart.sh
open http://localhost:3000
```

Start-up order: `db` (waits until healthy), then `flyway migrate` (exits 0), then `backend`
and `oauth2-proxy`.
Docker is the preferred runtime. Where Docker isn't installed, use Podman: swap `docker compose`
for `podman compose` in every command here. `./restart.sh` picks the right one, rebuilds, restarts
and waits until the app answers; run it after any change (in Git Bash on Windows). Your data is kept.

Postgres is published on `127.0.0.1:5432` for psql or a GUI client
(`psql postgres://taglinks:taglinks@localhost:5432/taglinks`). Both ports bind to
localhost only.

### Development

Needs Node 22.18 or later. With the app running (`./restart.sh`), this serves the UI on
http://localhost:5173 with live reload, against the running backend. Sign in on http://localhost:3000 first; the
cookie works for both:

```sh
cd frontend && npm install && npm run dev
```

To run the backend outside Docker as well, on port 3001:

```sh
cd backend && npm install
PORT=3001 DATABASE_URL=postgres://taglinks:taglinks@localhost:5432/taglinks npm run dev
```

and start the UI with `API_URL=http://localhost:3001 API_USER=you@gmail.com npm run dev`. There is no login
then: `API_USER` is whose links you see.

`npm run check` checks the types in either folder. `frontend/` also has `npm test` and `npm run format`.

## Database migrations

Add a new file to `db/migrations/` following Flyway naming, e.g.
`V2__add_description.sql`, then:

```sh
docker compose run --rm flyway migrate   # apply
docker compose run --rm flyway info      # show status
```

Never edit a migration that has already been applied. Flyway checksums them and
will refuse to run.

## API

| Method | Path                     | Notes                                                   |
|--------|--------------------------|---------------------------------------------------------|
| GET    | `/api/health`            | DB connectivity check                                   |
| GET    | `/api/me`                | The signed-in user: `{ "email" }`                        |
| GET    | `/api/links`             | All links. `?tags=a,b` returns links having ALL tags     |
| GET    | `/api/links/:id`         |                                                         |
| POST   | `/api/links`             | `{ "title", "url", "tags": ["a","b"] }` (or `"a, b"`)  |
| PUT    | `/api/links/:id`         | Full replace, same body as POST                         |
| DELETE | `/api/links/:id`         |                                                         |
| POST   | `/api/links/import`      | `{ "links": [...], "tags": [{ "name", "icon", "parent" }] }` in one transaction; `tags` is optional |
| GET    | `/api/tags`              | Tag counts, icons and parents. `?tags=a,b` gives tags co-occurring with a+b |
| PUT    | `/api/tags/:key`         | `{ "name", "icon", "parent" }`: rename a tag, set its icon and parent tag (empty or left out clears them). 409 if the name is taken, 400 if the parent makes a loop |

Tags are lower-cased, trimmed, and spaces become `-`. Each tag is a row in `tags`, matched on
its lower-cased `key`, so it can be renamed (case included) in one place: the Tags tab in the UI,
`PUT /api/tags/go`, or `UPDATE tags SET name = 'Golang' WHERE key = 'go' AND owner = 'you@gmail.com';`. A tag with an icon
is drawn as that image in the map, without its name or count. The icon is an image URL, or an image
pasted or uploaded in the Tags tab (stored as a `data:` URL, at most 500 000 characters). Link URLs without a scheme get
`https://`, and only `http(s)` URLs are accepted.

A tag can have a parent, e.g. `nam-be` under `TSS`. It is then hidden in the map until the parent is
selected, and its links count as tagged with the parent too (`allTags` in the API; `tags` has only
the link's own).

Everything except `/api/health` needs a login and only touches the user's own links and tags. To call the API
from a terminal, go around the login from inside the container and say who you are:

```sh
docker compose exec backend wget -qO- --header 'x-forwarded-email: you@gmail.com' \
  --header 'content-type: application/json' \
  --post-data '{"title":"Payments repo","url":"https://github.com/acme/payments","tags":["payments","github"]}' \
  localhost:3000/api/links
```

## Backup / restore

```sh
docker compose exec db pg_dump -U taglinks taglinks > backup.sql
docker compose exec -T db psql -U taglinks taglinks < backup.sql
```

The UI also has **Import and export**, which uses JSON (copy it out, paste it in):

```json
{
  "tags": [{ "name": "github", "icon": "https://github.com/favicon.ico" }, { "name": "payments", "icon": null, "parent": "acme" }],
  "links": [{ "title": "Payments repo", "url": "https://github.com/acme/payments", "tags": ["github", "payments"] }]
}
```

Import only adds: links already in the database are added again, so restore into an empty one.
Tags that already exist keep their name, and get the file's icon and parent if it has them.

## Sign-in

[oauth2-proxy](https://oauth2-proxy.github.io/oauth2-proxy/) in front of the app handles the Google login and
tells the backend who the user is. Any Google account can sign in, and each sees only its own links and tags.
You stay signed in for 30 days.

Set it up once:

1. In the [Google Cloud console](https://console.cloud.google.com/auth/clients), create a project and an OAuth
   client of type "Web application". Add `http://localhost:3000/oauth2/callback` as authorized redirect URI
   (with your own `APP_PORT` if you changed it).
2. Copy the client ID and secret to `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env`.
3. Set `COOKIE_SECRET` in `.env` to the output of `openssl rand -hex 16`.
4. Set `OWNER_EMAIL` in `.env` to your Google address. Links from before there was a login become yours.

It is meant to run on your own machine: ports are bound to 127.0.0.1 and the login cookie is allowed over http.
See `docs/decisions/0019` for what to change before hosting it elsewhere.

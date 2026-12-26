# tag-links

A tag-based link manager shown as a zoomable mind map. The centre circle is your current
tag selection and the ring around it lists every tag that co-occurs with it. Click a tag to
narrow down, then click the centre (or press Esc) to go back. The selection is kept in the URL path
(`/TSS/clinical-module`), so it survives a reload and can be bookmarked.

## Stack

| Part      | What                                                              |
|-----------|-------------------------------------------------------------------|
| Frontend  | Single `index.html` (vanilla JS/CSS), served by the backend       |
| Backend   | Node 22 + Express 5 + `pg`                                        |
| Database  | Postgres 17: `links`, `tags`, `link_tags`                         |
| Migrations| Flyway 11, runs once on `up` and exits before the backend starts  |

```
.
├── docker-compose.yml
├── restart.sh              # rebuild + restart, Docker or Podman
├── .env.example
├── db/migrations/          # Flyway SQL migrations (V1__..., V2__..., ...)
└── backend/
    ├── Dockerfile
    ├── package.json
    ├── public/index.html   # the mind-map UI
    └── src/
        ├── server.js       # REST API + static files
        ├── db.js           # pg pool
        └── validate.js     # input normalisation
```

## Run it

```sh
cp .env.example .env        # optional: change password/ports
./restart.sh
open http://localhost:3000
```

Start-up order: `db` (waits until healthy), then `flyway migrate` (exits 0), then `backend`.
Docker is the preferred runtime. Where Docker isn't installed, use Podman: swap `docker compose`
for `podman compose` in every command here. `./restart.sh` picks the right one, rebuilds, restarts
and waits until the app answers; run it after any change (in Git Bash on Windows). Your data is kept.

Postgres is published on `127.0.0.1:5432` for psql or a GUI client
(`psql postgres://taglinks:taglinks@localhost:5432/taglinks`). Both ports bind to
localhost only.

### Run the backend outside Docker (for development)

```sh
docker compose up -d db flyway
cd backend && npm install
DATABASE_URL=postgres://taglinks:taglinks@localhost:5432/taglinks npm run dev
```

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
| GET    | `/api/links`             | All links. `?tags=a,b` returns links having ALL tags     |
| GET    | `/api/links/:id`         |                                                         |
| POST   | `/api/links`             | `{ "title", "url", "tags": ["a","b"] }` (or `"a, b"`)  |
| PUT    | `/api/links/:id`         | Full replace, same body as POST                         |
| DELETE | `/api/links/:id`         |                                                         |
| POST   | `/api/links/import`      | `{ "links": [...], "tags": [{ "name", "icon", "parent" }] }` in one transaction; `tags` is optional |
| GET    | `/api/tags`              | Tag counts, icon URLs and parents. `?tags=a,b` gives tags co-occurring with a+b |
| PUT    | `/api/tags/:key`         | `{ "name", "icon", "parent" }`: rename a tag, set its icon URL and parent tag (empty or left out clears them). 409 if the name is taken, 400 if the parent makes a loop |

Tags are lower-cased, trimmed, and spaces become `-`. Each tag is a row in `tags`, matched on
its lower-cased `key`, so it can be renamed (case included) in one place: the Tags tab in the UI,
`PUT /api/tags/go`, or `UPDATE tags SET name = 'Golang' WHERE key = 'go';`. A tag with an icon URL
is drawn as that image in the map, without its name or count. URLs without a scheme get
`https://`, and only `http(s)` URLs are accepted.

A tag can have a parent, e.g. `nam-be` under `TSS`. It is then hidden in the map until the parent is
selected, and its links count as tagged with the parent too (`allTags` in the API; `tags` has only
the link's own).

```sh
curl -X POST localhost:3000/api/links -H 'content-type: application/json' \
  -d '{"title":"Payments repo","url":"https://github.com/acme/payments","tags":["payments","github"]}'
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

## No authentication

The app has no login. It is meant to run on your own machine (ports are bound to
127.0.0.1). Put it behind a reverse proxy with auth before exposing it anywhere else.

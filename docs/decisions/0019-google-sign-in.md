# 0019. Google sign-in with oauth2-proxy, links and tags per user

- Status: accepted
- Date: 2026-12-29

## Context
Links should be stored per user, with a Google login and no new login when the page is reloaded.
Storing them in Google Drive without a backend was considered, but Google gives browser-only apps about
an hour of access at a time. Keycloak would work, but needs its own database and realm setup and, with
Google as the only login, adds nothing.

## Decision
- oauth2-proxy runs in front of the app, as 0005 suggested. It shows the login page, handles the Google
  login and keeps the user signed in with a cookie for 30 days. It is configuration only.
- It passes the user's email in `X-Forwarded-Email` and drops that header from incoming requests. The
  backend trusts it, so the backend's port is no longer published.
- Migration V6 adds `owner` (the email in lower case) to `links` and `tags`. Tags are per user too:
  otherwise a rename or new icon would show up for everyone. Tag names are unique per owner.
- Every query in `server.ts` filters on the owner. No users table and no row-level security: there is
  nothing else to store about a user, and there are only a handful of queries.
- Rows from before the login go to `OWNER_EMAIL`, passed to V6 as a Flyway placeholder.
- Any Google account may sign in; each sees only its own links.

## Consequences
- Running the app now needs a Google OAuth client and four settings in `.env`; compose names the missing one.
- `curl` against port 3000 gets a 401. README shows how to call the API inside the container.
- A user whose Google address changes loses sight of their links until `owner` is updated in both tables.
- Before hosting it elsewhere: use https, `COOKIE_SECURE=true`, a new redirect URL, and probably a limit
  on who may sign in (`EMAIL_DOMAINS`).
- For another login provider, or Keycloak, change the `OAUTH2_PROXY_*` settings; the app stays the same.

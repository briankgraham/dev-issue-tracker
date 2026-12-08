# DevTrack

A small full-stack issue tracker: React and TypeScript, a Rails 8 JSON API, and PostgreSQL.

**Current state:** projects and issues can be listed, created and viewed, issues can be edited, listed by status, 25 a page, and searched across projects, people can comment on them, and roles limit who may do what, changed by admins on a Users page. The UI is dark mode only, built with Mantine, works by keyboard and at phone width, and an issue's status can be changed without opening the edit form. It runs in Docker as one image.

There is no login. A "Viewing as" dropdown sends an `X-User-Id` header, which the API trusts only when `MOCK_AUTH=true`. It is for local use only.

## Settings

Everything the app reads from the environment. Development needs only `MOCK_AUTH`.

| Variable | Default | What it does |
|---|---|---|
| `MOCK_AUTH` | off | `true` lets the client say who it is. Local use only |
| `DATABASE_URL` | none | the database, in production |
| `SECRET_KEY_BASE` | none | Rails refuses to start in production without it |
| `APP_HOSTS` | any | host names the production app answers to, comma separated |
| `FORCE_SSL` | on | `false` turns off the HTTPS redirect in production |
| `DB_HOST`, `DB_PORT` | `localhost`, `5433` | the database, in development and test |
| `DB_STATEMENT_TIMEOUT`, `DB_LOCK_TIMEOUT` | `5s`, `3s` | longest query and lock wait; `0` for none |
| `DB_METADATA_TABLE` | `true` | `false` only in Compose (see `config/database.yml`) |
| `RAILS_MAX_THREADS` | `3` | request threads, and database connections, per process |
| `WEB_CONCURRENCY` | unset (one process); `2` in Compose | Puma processes |
| `PORT` | `3000` | where Puma listens (the image sets it from `TARGET_PORT`) |
| `HTTP_PORT`, `TARGET_PORT` | `3000`, `3001` in the image | where Thruster listens, and Puma behind it |
| `RAILS_LOG_LEVEL` | `info` | production log level |
| `APP_PORT`, `DB_PUBLISHED_PORT` | `8080`, `5433` | ports Compose publishes on this machine |

## Architecture

```
Browser (React) -> Vite dev server -- /api/* --> Rails -> PostgreSQL
```

In development Vite serves the React app and proxies `/api` to Rails. In the Docker image there is no Vite: Rails serves the built files itself, so there is one origin either way. In front of Rails, [Thruster](https://github.com/basecamp/thruster) gzips responses.

Every API error is JSON with one shape:

```json
{ "error": { "code": "not_found", "message": "Resource not found", "details": {}, "request_id": "..." } }
```

Every log line of a request starts with that `request_id`.

## API

| Method and path | Purpose |
|---|---|
| `GET /api/issues?q=` | Search titles and issue keys in every project; needs a word of 3 or more characters; optional `page` |
| `GET /api/users` | Users, their permissions and the roles each may be given |
| `PATCH /api/users/:id` | Change `role` (admins only) |
| `GET /api/projects`, `GET /api/projects/:key` | Read projects |
| `POST /api/projects` | Create from `key`, `name` (up to 100 characters) |
| `GET /api/projects/:key/issues` | List, newest first; optional `status` (`archived` is admins only) and `page`. Adds `page`, `per_page` (25), `total`, and `counts` per status for the whole project |
| `GET /api/projects/:key/issues/:number` | Read one issue |
| `POST /api/projects/:key/issues` | Create from `title` (up to 200 characters), `description` (up to 20,000), `priority` |
| `PATCH /api/projects/:key/issues/:number` | Change `title`, `description`, `priority`, `status`, `assignee_id`; needs `lock_version` |
| `DELETE /api/projects/:key/issues/:number` | Archive an issue (admins only); 204 |
| `POST /api/projects/:key/issues/:number/unarchive` | Bring it back (admins only) |
| `GET /api/projects/:key/issues/:number/history` | Who changed what and when (admins only) |
| `GET /api/projects/:key/issues/:number/comments` | Comments, oldest first |
| `POST /api/projects/:key/issues/:number/comments` | Comment with `body` (up to 10,000 characters) |
| `DELETE /api/projects/:key/issues/:number/comments/:id` | Delete a comment (admins only); 204 |

Everything except reading users needs `X-User-Id`.

Health checks sit outside the API and need no user: `GET /up` (Rails' built-in) says the process is alive and touches nothing else; `GET /ready` runs `SELECT 1` and answers 503 if the database cannot be reached. Point restarts at `/up` and traffic routing at `/ready`.

Full reference with request and response shapes: `http://localhost:3000/api-docs` while the development API is running (not in production). Press **Authorize** and enter a user id; "Try it out" changes your development database. The source is `api/openapi/openapi.yaml`, written by hand; tests fail if a route is missing from it or a response does not match.

## Roles and permissions

| May | viewer | member | admin |
|---|---|---|---|
| read everything, comment | yes | yes | yes |
| create and edit issues | no | yes | yes |
| create projects, change roles, delete comments, archive and restore issues, see history | no | no | yes |

The API enforces this and answers 403; in the UI, buttons you cannot use are greyed out and say why when pressed. Roles are global, so one person has the same role in every project. Admins change them at `/admin/users`. There is always at least one admin: role changes run one at a time and re-check who is asking, so two admins demoting each other at once cannot both succeed. A test calls every write route as a viewer, so a new endpoint without a check fails.

## Issue numbers

Each project numbers its issues from 1 (`WEB-1`, `WEB-2`). The project row holds a counter, and creating an issue increments it in the same transaction as the insert:

- Concurrent creates in one project wait on that row's lock, so they never get the same number. Other projects are not blocked.
- A failed create rolls the counter back, so it leaves no gap.
- A unique index on `(project_id, number)` is the backstop.

The cost is that creates within one project run one at a time. That is fine at this size. A Postgres sequence per project would not block, but leaves gaps and needs a new sequence for every project. `MAX(number) + 1` gives two requests the same number.

## Concurrent edits

Every issue has a `lock_version`. An edit sends back the version it started from, and the write only happens if that is still current (`UPDATE ... WHERE id = ? AND lock_version = ?`). Otherwise the API answers 409 and nothing changes. The page keeps what you typed, shows the issue as it is now, and lets you save over it or discard yours. Only the fields you changed are sent.

- Nothing stays locked while someone is typing, so there is no abandoned lock to clean up.
- The version covers the whole issue, so two people changing different fields still conflict.
- If a save succeeds but the response is lost, retrying it reports a conflict.

Checking each field's old value would remove the false conflicts, at the cost of hand-written locking code. An edit lease would warn people earlier, but needs expiry and a way to break it.

## Comments

The author is the current user; the request cannot choose one. Comments cannot be edited. An admin can delete one, after confirming; it is removed for good, and the log records who did it. Posting one does not change the issue, so it never causes an edit conflict. The thread is not live: other people's comments appear when you return to the tab or post your own.

## Lists and indexes

The API filters and pages; the tab and page are in the URL. The status filter uses an index on `(project_id, status, number)`. On 20,000 issues in a project, counting the in-progress ones went from 5.7 ms to 0.1 ms, and their last page from 8 ms to 1 ms.

Offset pagination keeps page numbers, but page 800 takes about 24 ms against 0.03 ms for page 1. Keyset pagination would fix that and lose jumping to a page. Comments are not paginated.

## Search

Titles are searched with a Postgres trigram index (`pg_trgm`), so part of a word is enough: every word typed must appear, in any order, `WEB-` lists everything in that project, and `WEB-1` the issues numbered 1, 10 to 19, 100 to 199 and so on, the exact one first. Deleted issues are left out. Suggestions wait for a 200 ms pause and cancel overtaken requests. On 100,000 issues a rare word takes under 1 ms and a word matching 20,000 about 28 ms. There is no relevance ranking or typo tolerance; Elasticsearch would add both, and a second copy of the data to keep in step.

## Run it

With Docker only:

```sh
docker compose up --build      # open http://localhost:8080
```

The first start creates and seeds the database. This is a local setup: there is no login and no HTTPS, so it listens on this machine only.

## Develop

Needs Docker, [mise](https://mise.jdx.dev) (Ruby) and [nvm](https://github.com/nvm-sh/nvm) (Node).

```sh
docker compose up -d --wait db         # only Postgres, on localhost:5433

mise trust && (cd api && mise install)  # first time only (see note below)
cd api && mise exec -- bin/setup --skip-server
mise exec -- bin/rails db:seed         # sample users, projects, issues
MOCK_AUTH=true mise exec -- bin/rails server   # API on :3000

# in a second terminal, from the repo root
nvm install && cd web && npm install
npm run dev                            # open http://localhost:5173
```

To keep the built app on :8080 current as well, run `docker compose watch`: it rebuilds the image and restarts when the source changes. It is not hot reload; use :5173 while editing.

On macOS with older Command Line Tools (clang 14), the prebuilt Ruby fails to build native gems. Compile it instead: `MISE_RUBY_COMPILE=1 mise install` in `api/`.

## How this was built

The `BUILD` project in the app is the project's own history: real problems and requests, their status, and the author's comments. It comes from `api/db/build_log.yml`, loaded by `db:seed`, or on its own with:

```sh
cd api && mise exec -- bin/rails runner db/build_log.rb
```

## Demo: trace an error

With `docker compose up` running:

```sh
docker compose stop db                     # then reload the page: it shows a request ID
docker compose logs app | grep <that ID>   # the request and its backtrace
docker compose start db
```

## Demo: concurrent creates

With the API running:

```sh
cd api && mise exec -- ruby script/concurrent_creates.rb WEB 20
```

It creates 20 issues at once and prints their numbers. This adds real rows to the development database.

## Demo: every query against the indexes

```sh
cd api && MOCK_AUTH=true mise exec -- bin/rails runner --skip-executor script/index_review.rb
```

It sends a request to every endpoint against large temporary copies of the tables, explains each query Rails ran and counts which indexes were used, then drops the copies.

## Demo: query plans on 100k issues

```sh
cd api && mise exec -- bin/rails runner script/query_plans.rb
```

It copies the `issues` table into a temporary schema in the development database, fills it with 100k rows, prints plans without and with the status index and the cost by page depth, then drops the schema. The app's data is not touched.

## Demo: search

From any page, type part of a title in the top bar, then use the arrows and Enter. For the query plans on 100k issues, in a temporary schema as above:

```sh
cd api && mise exec -- bin/rails runner script/search_plans.rb
```

## Demo: conflicting edits

Open the same issue in two tabs and click **Edit** in both. Change the status in one and save, then change the title in the other and save. The second tab shows the conflict.

## Demo: a discussion

Open the same issue in two tabs and pick a different user in each. Post in one, switch to the other, and reply.

## Demo: permissions

Pick **Vic Viewer** in the dropdown: the Edit and Create buttons are greyed out, and pressing one says why. Then try anyway (`4` is Vic's id on a freshly seeded database; check `/api/users`):

```sh
curl -i -X PATCH -H 'X-User-Id: 4' -H 'Content-Type: application/json' \
  -d '{"status":"done","lock_version":0}' localhost:3000/api/projects/WEB/issues/1   # 403
```

## Demo: change a role

As **Ada Admin**, open **Users** and make Vic a member. Switch to Vic: the Edit buttons work. Switch back to restore the role.

## Load

On the Docker image with 100k issues (one process, 3 threads), the issue list served 340 to 500 requests a second and 500 concurrent requests caused no errors. Compose now runs two processes, which roughly doubled list throughput in a later, smaller test. The assumed peak is 10 a second. Database statements are cancelled after 5s and lock waits after 3s (reads are retried once). Details in `WALKTHROUGH.md`.

## Test it

```sh
cd api && mise exec -- bin/rails test
cd web && npm test && npm run lint && npm run build

# browser tests, on a throwaway copy of the app (ports 8090 and 5434)
cd web && npx playwright install chromium   # first time only
cd web && npm run e2e
```

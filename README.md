# Issue Tracker

A small full-stack issue tracker: React and TypeScript, a Rails 8 JSON API, and PostgreSQL.

**Current state:** projects and issues can be listed, created and viewed, issues can be edited and listed by status, 25 a page, people can comment on them, and roles limit who may do what, changed by admins on a Users page. The UI is dark mode only, plain CSS, works by keyboard and at phone width, and an issue's status can be changed without opening the edit form. It runs in Docker as one image.

There is no login. A "Viewing as" dropdown sends an `X-User-Id` header, which the API trusts only when `MOCK_AUTH=true`. It is for local use only.

## Architecture

```
Browser (React) -> Vite dev server -- /api/* --> Rails -> PostgreSQL
```

In development Vite serves the React app and proxies `/api` to Rails. In the Docker image there is no Vite: Rails serves the built files itself, so there is one origin either way.

Every API error is JSON with one shape:

```json
{ "error": { "code": "not_found", "message": "Resource not found", "details": {}, "request_id": "..." } }
```

Every log line of a request starts with that `request_id`.

## API

| Method and path | Purpose |
|---|---|
| `GET /api/users` | Users, their permissions and the roles each may be given |
| `PATCH /api/users/:id` | Change `role` (admins only) |
| `GET /api/projects`, `GET /api/projects/:key` | Read projects |
| `POST /api/projects` | Create from `key`, `name` (up to 100 characters) |
| `GET /api/projects/:key/issues` | List, newest first; optional `status` and `page`. Adds `page`, `per_page` (25), `total` |
| `GET /api/projects/:key/issues/:number` | Read one issue |
| `POST /api/projects/:key/issues` | Create from `title` (up to 200 characters), `description` (up to 20,000), `priority` |
| `PATCH /api/projects/:key/issues/:number` | Change `title`, `description`, `priority`, `status`, `assignee_id`; needs `lock_version` |
| `GET /api/projects/:key/issues/:number/comments` | Comments, oldest first |
| `POST /api/projects/:key/issues/:number/comments` | Comment with `body` (up to 10,000 characters) |

Everything except reading users needs `X-User-Id`.

The health check is not part of the API. It has its own port (3001, `HEALTH_PORT`) and threads, so it answers at once even when every request thread is busy: `curl localhost:3001` while developing. It runs `SELECT 1`: 200, or 503 if the database cannot be reached. It listens on 127.0.0.1 unless `HEALTH_HOST` says otherwise.

## Roles and permissions

| May | viewer | member | admin |
|---|---|---|---|
| read everything, comment | yes | yes | yes |
| create and edit issues | no | yes | yes |
| create projects, change roles | no | no | yes |

The API enforces this and answers 403; in the UI, buttons you cannot use are greyed out and say why when pressed. Roles are global, so one person has the same role in every project. Admins change them at `/admin/users`. There is always at least one admin: a role change locks the admin rows first, so two admins demoting each other at once cannot both succeed. A test calls every write route as a viewer, so a new endpoint without a check fails.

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

The author is the current user; the request cannot choose one. Comments cannot be edited or deleted. Posting one does not change the issue, so it never causes an edit conflict. The thread is not live: other people's comments appear when you return to the tab or post your own.

## Lists and indexes

The API filters and pages; the tab and page are in the URL. The status filter uses an index on `(project_id, status, number)`. On 20,000 issues in a project, counting the in-progress ones went from 5.7 ms to 0.1 ms, and their last page from 8 ms to 1 ms.

Offset pagination keeps page numbers, but page 800 takes about 24 ms against 0.03 ms for page 1. Keyset pagination would fix that and lose jumping to a page. Comments are not paginated.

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

mise trust && mise install             # first time only (see note below)
cd api && mise exec -- bin/setup --skip-server
mise exec -- bin/rails db:seed         # sample users, projects, issues
MOCK_AUTH=true mise exec -- bin/rails server   # API on :3000

# in a second terminal, from the repo root
nvm install && cd web && npm install
npm run dev                            # open http://localhost:5173
```

On macOS with older Command Line Tools (clang 14), the prebuilt Ruby fails to build native gems. Compile it instead: `MISE_RUBY_COMPILE=1 mise install`.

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

## Demo: query plans on 100k issues

```sh
cd api && mise exec -- bin/rails runner script/query_plans.rb
```

It copies the `issues` table into a temporary schema in the development database, fills it with 100k rows, prints plans without and with the status index and the cost by page depth, then drops the schema. The app's data is not touched.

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

On the Docker image with 100k issues (one process, 3 threads), the issue list serves 340 to 500 requests a second and 500 concurrent requests cause no errors. The assumed peak is 10 a second. Database statements are cancelled after 5s and lock waits after 3s (reads are retried once). Details in `WALKTHROUGH.md`.

## Test it

```sh
cd api && mise exec -- bin/rails test
cd web && npm test && npm run lint && npm run build

# one browser test, on a throwaway copy of the app (ports 8090 and 5434)
cd web && npx playwright install chromium   # first time only
cd web && npm run e2e
```

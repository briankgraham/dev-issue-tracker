# Issue Tracker

A small full-stack issue tracker: React and TypeScript, a Rails 8 JSON API, and PostgreSQL.

**Current state:** projects and issues can be listed, created and viewed. Editing, comments and permissions are not built yet.

There is no login. A "Viewing as" dropdown sends an `X-User-Id` header, which the API trusts only when `MOCK_AUTH=true`. It is for local use only.

## Architecture

```
Browser (React) -> Vite dev server -- /api/* --> Rails -> PostgreSQL
```

In development Vite serves the React app and proxies `/api` to Rails. The plan for production is for Rails to serve the built files itself (not done yet).

Every API error is JSON with one shape:

```json
{ "error": { "code": "not_found", "message": "Resource not found", "details": {} } }
```

## API

| Method and path | Purpose |
|---|---|
| `GET /api/health` | Can the app reach the database? |
| `GET /api/users` | Users for the dropdown |
| `GET /api/projects`, `GET /api/projects/:key` | Read projects |
| `POST /api/projects` | Create from `key`, `name` |
| `GET /api/projects/:key/issues`, `.../issues/:number` | Read issues |
| `POST /api/projects/:key/issues` | Create from `title`, `description`, `priority` |

Everything except health and users needs `X-User-Id`.

## Issue numbers

Each project numbers its issues from 1 (`WEB-1`, `WEB-2`). The project row holds a counter, and creating an issue increments it in the same transaction as the insert:

- Concurrent creates in one project wait on that row's lock, so they never get the same number. Other projects are not blocked.
- A failed create rolls the counter back, so it leaves no gap.
- A unique index on `(project_id, number)` is the backstop.

The cost is that creates within one project run one at a time. That is fine at this size. A Postgres sequence per project would not block, but leaves gaps and needs a new sequence for every project. `MAX(number) + 1` gives two requests the same number.

## Run it

Needs Docker, [mise](https://mise.jdx.dev) (Ruby) and [nvm](https://github.com/nvm-sh/nvm) (Node).

```sh
docker compose up -d --wait            # Postgres on localhost:5433

mise trust && mise install             # first time only
cd api && mise exec -- bin/setup --skip-server
mise exec -- bin/rails db:seed         # sample users, projects, issues
MOCK_AUTH=true mise exec -- bin/rails server   # API on :3000

# in a second terminal, from the repo root
nvm install && cd web && npm install
npm run dev                            # open http://localhost:5173
```

## Demo: concurrent creates

With the API running:

```sh
cd api && mise exec -- ruby script/concurrent_creates.rb WEB 20
```

It creates 20 issues at once and prints their numbers. This adds real rows to the development database.

## Test it

```sh
cd api && mise exec -- bin/rails test
cd web && npm test && npm run lint && npm run build
```

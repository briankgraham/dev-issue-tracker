# Issue Tracker

A small full-stack issue tracker: React and TypeScript, a Rails 8 JSON API, and PostgreSQL.

**Current state:** project skeleton only. The page shows whether the API can reach the database.

## Architecture

```
Browser (React) -> Vite dev server -- /api/* --> Rails -> PostgreSQL
```

In development Vite serves the React app and proxies `/api` to Rails. The plan for production is for Rails to serve the built files itself (not done yet).

Every API error is JSON with one shape:

```json
{ "error": { "code": "not_found", "message": "Resource not found", "details": {} } }
```

## Run it

Needs Docker, [mise](https://mise.jdx.dev) (Ruby) and [nvm](https://github.com/nvm-sh/nvm) (Node).

```sh
docker compose up -d --wait            # Postgres on localhost:5433

mise trust && mise install             # first time only
cd api && mise exec -- bin/setup --skip-server
mise exec -- bin/rails server          # API on :3000

# in a second terminal, from the repo root
nvm install && cd web && npm install
npm run dev                            # open http://localhost:5173
```

## Test it

```sh
cd api && mise exec -- bin/rails test
cd web && npm test && npm run lint && npm run build
```

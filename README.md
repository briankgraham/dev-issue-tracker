# DevTrack

A small full-stack issue tracker: projects, issues, comments, search, and viewer, member and admin roles.

There is no login. A "Viewing as" dropdown picks the user, which the API trusts only when `MOCK_AUTH=true`. It is for local use only.

## Tools

| Part | Uses |
|---|---|
| UI | React, TypeScript, Vite, Mantine, TanStack Query, React Router |
| API | Ruby on Rails 8 (JSON only), Puma, Thruster |
| Database | PostgreSQL |
| Tests and checks | Minitest, Vitest, Testing Library, Playwright, RuboCop, Brakeman, bundler-audit, oxlint |
| Running and CI | Docker Compose, GitHub Actions |

## Run it

With Docker only:

```sh
docker compose up --build      # open http://localhost:8080
```

The first start creates and seeds the database. It listens on this machine only.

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

## Settings

Set through the environment. Development needs only `MOCK_AUTH`; the values for the Docker app are in `compose.yaml`.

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

## API

With the development API running, every endpoint is documented and can be tried at `http://localhost:3000/api-docs` (Swagger). Press **Authorize** and enter a user id.

## Demo scripts

Run from `api/`, with the database up:

| Command | Shows |
|---|---|
| `mise exec -- ruby script/concurrent_creates.rb WEB 20` | issues created at once get unique numbers (needs the API running; adds real rows) |
| `mise exec -- bin/rails runner script/query_plans.rb` | issue list query plans on 100k issues |
| `mise exec -- bin/rails runner script/search_plans.rb` | search query plans on 100k issues |
| `MOCK_AUTH=true mise exec -- bin/rails runner --skip-executor script/index_review.rb` | which indexes each query uses |

The `BUILD` project in the app is the history of how this was built.

## Test

```sh
cd api && mise exec -- bin/rails test
cd web && npm test && npm run lint && npm run build

# browser tests, on a throwaway copy of the app (ports 8090 and 5434)
cd web && npx playwright install chromium   # first time only
cd web && npm run e2e
```

The API and UI tests also measure coverage, with HTML reports in `api/coverage/` and `web/coverage/`. CI fails below 95% of lines or 90% of branches for the API, and 90% of lines or 85% of branches for the UI.

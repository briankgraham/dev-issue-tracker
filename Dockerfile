# One image: the Rails API, serving the built web app. Built from the repo root
# because it needs both web/ and api/.

# The build fails if Node here differs from .nvmrc, or Ruby from api/.ruby-version.
FROM node:26.14.0-slim AS web
WORKDIR /web
# The version above must be the one in .nvmrc.
COPY .nvmrc /tmp/.nvmrc
RUN test "$(node --version)" = "v$(cat /tmp/.nvmrc)" || { echo "Node $(node --version) here, $(cat /tmp/.nvmrc) in .nvmrc"; exit 1; }
# The lockfile first, so packages are reinstalled only when it changes.
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM ruby:4.0.10-slim AS base
WORKDIR /app
ENV RAILS_ENV=production \
    BUNDLE_DEPLOYMENT=1 \
    BUNDLE_PATH=/usr/local/bundle \
    BUNDLE_WITHOUT=development:test \
    HTTP_PORT=3000 \
    TARGET_PORT=3001 \
    LOG_REQUESTS=false

FROM base AS gems
# Compiler and headers for gems with C code (pg, puma). Not in the final image.
RUN apt-get update -qq && apt-get install --no-install-recommends -y build-essential libpq-dev libyaml-dev
COPY api/Gemfile api/Gemfile.lock api/.ruby-version ./
RUN bundle install && rm -rf "$BUNDLE_PATH"/cache

FROM base
RUN apt-get update -qq && apt-get install --no-install-recommends -y libpq5 && rm -rf /var/lib/apt/lists/*
COPY --from=gems /usr/local/bundle /usr/local/bundle
COPY api/ ./
COPY --from=web /web/dist/ public/
# index.html is served by SpaController, which stops browsers caching it.
RUN mkdir spa && mv public/index.html spa/
# Not root, and able to write only where Rails needs to.
RUN useradd --system --uid 1000 --create-home rails && mkdir -p tmp log && chown -R rails tmp log
USER rails
EXPOSE 3000
ENTRYPOINT ["bin/docker-entrypoint"]
# Thruster listens on HTTP_PORT, gzips what it sends, and passes requests to Puma
# on TARGET_PORT, which only it can reach. Its request log is off: Rails has one.
CMD ["bin/thrust", "bin/rails", "server", "-b", "127.0.0.1"]

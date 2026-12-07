require "active_support/core_ext/integer/time"

Rails.application.configure do
  health_checks = %r{\A/(up|ready)\z}

  # Settings specified here will take precedence over those in config/application.rb.

  # Code is not reloaded between requests.
  config.enable_reloading = false

  # Eager load code on boot for better performance and memory savings (ignored by Rake tasks).
  config.eager_load = true

  # Full error reports are disabled.
  config.consider_all_requests_local = false

  # Cache assets for far-future expiry since they are all digest stamped.
  config.public_file_server.headers = { "cache-control" => "public, max-age=#{1.year.to_i}" }

  # Enable serving of images, stylesheets, and JavaScripts from an asset server.
  # config.asset_host = "http://assets.example.com"

  # HTTPS is on unless turned off, which only the local compose setup does.
  # assume_ssl: a reverse proxy terminates TLS. force_ssl: redirect and HSTS.
  https = ENV["FORCE_SSL"] != "false"
  config.assume_ssl = https
  config.force_ssl = https

  # Skip http-to-https redirect for the default health check endpoint.
  # config.ssl_options = { redirect: { exclude: ->(request) { request.path == "/up" } } }

  # Log to STDOUT; whatever runs the process collects it.
  config.logger   = ActiveSupport::TaggedLogging.logger(STDOUT)

  # Change to "debug" to log everything (including potentially personally-identifiable information!).
  config.log_level = ENV.fetch("RAILS_LOG_LEVEL", "info")

  # Prevent health checks from clogging up the logs.
  # Failures are errors, so they are still logged.
  config.silence_healthcheck_path = health_checks

  # Don't log any deprecations.
  config.active_support.report_deprecations = false

  # Replace the default in-process memory cache store with a durable alternative.
  # config.cache_store = :mem_cache_store

  # Enable locale fallbacks for I18n (makes lookups for any locale fall back to
  # the I18n.default_locale when a translation cannot be found).
  config.i18n.fallbacks = true

  # Do not dump schema after migrations.
  config.active_record.dump_schema_after_migration = false

  # Only use :id for inspections in production.
  config.active_record.attributes_for_inspect = [ :id ]

  # The host names the app answers to, comma separated. Checking them stops DNS
  # rebinding: another site pointing its own name at this server. Unset, any name
  # is accepted. Health checks are left out, as checkers often use an IP address.
  config.hosts.concat(ENV.fetch("APP_HOSTS", "").split(","))
  config.host_authorization = {
    exclude: ->(request) { health_checks.match?(request.path) },
    # No request ID: this runs before one is assigned.
    response_app: ->(_env) {
      body = JsonErrors.payload("host_not_allowed", "This host name is not allowed", request_id: nil)
      [ 403, { "content-type" => "application/json; charset=utf-8" }, [ body.to_json ] ]
    }
  }
end

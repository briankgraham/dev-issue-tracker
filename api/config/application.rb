require_relative "boot"
require_relative "../lib/json_errors"

require "rails"
# Pick the frameworks you want:
require "active_model/railtie"
# require "active_job/railtie"
require "active_record/railtie"
# require "active_storage/engine"
require "action_controller/railtie"
# require "action_mailer/railtie"
# require "action_mailbox/engine"
# require "action_text/engine"
require "action_view/railtie"
# require "action_cable/engine"
require "rails/test_unit/railtie"

# Require the gems listed in Gemfile, including any gems
# you've limited to :test, :development, or :production.
Bundler.require(*Rails.groups)

module IssueTracker
  class Application < Rails::Application
    # Initialize configuration defaults for originally generated Rails version.
    config.load_defaults 8.1

    # Please, add to the `ignore` list any other `lib` subdirectories that do
    # not contain `.rb` files, or that should not be reloaded or eager loaded.
    # Common ones are `templates`, `generators`, or `middleware`, for example.
    config.autoload_lib(ignore: %w[assets tasks json_errors.rb])

    # Configuration for the application, engines, and railties goes here.
    #
    # These settings can be overridden in specific environments using the files
    # in config/environments, which are processed later.
    #
    # config.time_zone = "Central Time (US & Canada)"
    # config.eager_load_paths << Rails.root.join("extras")

    # Only loads a smaller set of middleware suitable for API only apps.
    # Middleware like session, flash, cookies can be added back manually.
    # Skip views, helpers and assets when generating a new resource.
    config.api_only = true

    # Left out by api_only. Sends the policy that SpaController declares for the page.
    config.middleware.use ActionDispatch::ContentSecurityPolicy::Middleware

    # Every error response is JSON with one shape. Rails routes unhandled
    # exceptions (unknown route, bad request body, crash) through exceptions_app.
    config.exceptions_app = ->(env) { JsonErrors.call(env) }

    # Every log line of a request starts with its ID, in all environments.
    config.log_tags = [ :request_id ]

    # The built web app's page. Only the Docker image has one; in development
    # Vite serves the app.
    config.x.spa_index = root.join("spa/index.html")
  end
end

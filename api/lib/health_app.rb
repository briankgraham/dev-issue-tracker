require "securerandom"
require_relative "json_errors"

# Can the app reach the database? A bare Rack app, served only on its own port
# (config/puma.rb), so it never waits in line behind other requests.
module HealthApp
  def self.call(env)
    # Borrowed and given back here: the health port's threads are not Rails requests.
    ActiveRecord::Base.connection_pool.with_connection { it.select_value("SELECT 1") }
    respond(200, { status: "ok" })
  rescue ActiveRecord::ActiveRecordError => e
    request_id = env["action_dispatch.request_id"] || SecureRandom.uuid
    Rails.logger.error("[#{request_id}] Health check failed: #{e.class}: #{e.message}")
    respond(503, JsonErrors.payload("database_unavailable", "Database unavailable", request_id: request_id))
  end

  def self.respond(status, body)
    [ status, { "content-type" => "application/json; charset=utf-8", "cache-control" => "no-store" }, [ JSON.generate(body) ] ]
  end
  private_class_method :respond
end

# Not an ApplicationController: a checker is not a user.
class ReadinessController < ActionController::API
  # Runs a real query, so "ready" means the app can reach the database.
  def show
    ActiveRecord::Base.connection.select_value("SELECT 1")
    render json: { status: "ready" }
  rescue ActiveRecord::ActiveRecordError => e
    logger.error("Readiness check failed: #{e.class}: #{e.message}")
    render json: JsonErrors.payload("database_unavailable", "Database unavailable", request_id: request.request_id),
           status: :service_unavailable
  end
end

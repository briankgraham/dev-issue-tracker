module Api
  class HealthController < ApplicationController
    skip_before_action :require_current_user

    # Runs a real query, so "ok" means the app can reach the database.
    def show
      ActiveRecord::Base.connection.select_value("SELECT 1")
      render json: { status: "ok" }
    rescue ActiveRecord::ActiveRecordError => e
      logger.error("Health check failed: #{e.class}: #{e.message}")
      render_error(:service_unavailable, "database_unavailable", "Database unavailable")
    end
  end
end

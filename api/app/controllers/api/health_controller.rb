module Api
  class HealthController < ApplicationController
    # Runs a real query, so "ok" means the app can reach the database.
    def show
      ActiveRecord::Base.connection.select_value("SELECT 1")
      render json: { status: "ok" }
    rescue ActiveRecord::ActiveRecordError => e
      logger.error("Health check failed: #{e.class}: #{e.message}")
      render json: { error: { code: "database_unavailable", message: "Database unavailable", details: {} } },
             status: :service_unavailable
    end
  end
end

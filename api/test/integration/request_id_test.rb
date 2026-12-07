require "test_helper"

class RequestIdTest < ActionDispatch::IntegrationTest
  test "errors from a controller carry the request ID, matching the header" do
    get "/api/projects"

    assert_response :unauthorized
    assert_equal response.headers["X-Request-Id"], response.parsed_body.dig("error", "request_id")
    assert_not_nil response.headers["X-Request-Id"]
  end

  test "errors from outside a controller carry it too, and it tags the log lines" do
    log = StringIO.new
    logger = ActiveSupport::TaggedLogging.new(ActiveSupport::Logger.new(log))
    Rails.logger.broadcast_to(logger)

    get "/api/nope", headers: { "X-Request-Id" => "trace-me-123" }

    assert_equal "trace-me-123", response.parsed_body.dig("error", "request_id")
    assert_match(/\[trace-me-123\] Started GET "\/api\/nope"/, log.string)
  ensure
    Rails.logger.stop_broadcasting_to(logger)
  end

  test "logs show the project key but still hide other keys" do
    filter = ActiveSupport::ParameterFilter.new(Rails.application.config.filter_parameters)

    assert_equal({ "project_key" => "WEB", "api_key" => "[FILTERED]", "API_KEY" => "[FILTERED]" },
      filter.filter("project_key" => "WEB", "api_key" => "abc", "API_KEY" => "abc"))
  end
end

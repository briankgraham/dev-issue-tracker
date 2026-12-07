require "test_helper"

class JsonResponsesTest < ActionDispatch::IntegrationTest
  test "health check reports ok when the database answers" do
    get "/api/health"

    assert_response :ok
    assert_equal({ "status" => "ok" }, response.parsed_body)
  end

  test "health check is a 503 when the database does not answer" do
    connection = ActiveRecord::Base.lease_connection
    connection.define_singleton_method(:select_value) { |*| raise ActiveRecord::ConnectionNotEstablished }

    get "/api/health"

    assert_json_error 503, "database_unavailable"
  ensure
    connection.singleton_class.remove_method(:select_value)
  end

  test "unknown route returns a JSON 404, even if the client asks for HTML" do
    get "/api/nope", headers: { "Accept" => "text/html" }

    assert_json_error 404, "not_found"
  end

  # The app has no POST or failing endpoint yet, so these two draw temporary ones.
  class CrashController < ActionController::API
    def create
      params[:anything]
      raise "secret detail"
    end
  end

  test "malformed JSON body returns a JSON 400" do
    with_crash_route do
      post "/api/crash", params: "{", headers: { "Content-Type" => "application/json" }

      assert_json_error 400, "bad_request"
    end
  end

  test "unexpected crash returns a JSON 500 without leaking the exception" do
    env_config = Rails.application.env_config
    original = env_config["action_dispatch.show_exceptions"]
    # Tests normally re-raise unexpected errors; behave like production here.
    env_config["action_dispatch.show_exceptions"] = :all

    with_crash_route do
      post "/api/crash"

      assert_json_error 500, "internal_error"
      assert_not_includes response.body, "secret detail"
    end
  ensure
    env_config["action_dispatch.show_exceptions"] = original
  end

  private
    def with_crash_route
      with_routing do |routes|
        routes.draw { post "/api/crash", to: "json_responses_test/crash#create" }
        yield
      end
    end

    def assert_json_error(status, code)
      assert_response status
      assert_equal "application/json", response.media_type
      assert_equal code, response.parsed_body.dig("error", "code")
    end
end

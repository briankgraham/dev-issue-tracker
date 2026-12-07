require "test_helper"

class HealthChecksTest < ActionDispatch::IntegrationTest
  test "both answer without a user" do
    get "/up"
    assert_response :ok

    get "/ready"
    assert_response :ok
    assert_equal({ "status" => "ready" }, response.parsed_body)
  end

  test "without the database the app is still up, but not ready" do
    connection = ActiveRecord::Base.lease_connection
    connection.define_singleton_method(:select_value) { |*| raise ActiveRecord::ConnectionNotEstablished }

    get "/up"
    assert_response :ok

    get "/ready"
    assert_response :service_unavailable
    assert_equal "database_unavailable", response.parsed_body.dig("error", "code")
  ensure
    connection.singleton_class.remove_method(:select_value)
  end
end

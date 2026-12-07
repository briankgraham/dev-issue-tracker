require "test_helper"

class HealthAppTest < ActiveSupport::TestCase
  test "reports ok when the database answers" do
    status, _, body = HealthApp.call({})

    assert_equal 200, status
    assert_equal({ "status" => "ok" }, JSON.parse(body.join))
  end

  test "is a 503 when the database does not answer" do
    connection = ActiveRecord::Base.lease_connection
    connection.define_singleton_method(:select_value) { |*| raise ActiveRecord::ConnectionNotEstablished }

    status, _, body = HealthApp.call({})

    assert_equal 503, status
    assert_equal "database_unavailable", JSON.parse(body.join).dig("error", "code")
  ensure
    connection.singleton_class.remove_method(:select_value)
  end
end

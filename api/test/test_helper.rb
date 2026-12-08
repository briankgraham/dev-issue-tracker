# First, for tests run without bin/rails.
require_relative "simplecov_setup"
ENV["RAILS_ENV"] ||= "test"
ENV["MOCK_AUTH"] = "true"
require_relative "../config/environment"
require "rails/test_help"

# Every request an integration test makes is checked against openapi.yaml, and a
# response that does not match fails the test.
OpenapiFirst::Test.setup do |config|
  config.register(Rails.root.join("openapi/openapi.yaml").to_s)
  config.observe(Rails.application)
  # Some tests ask for routes that must not exist. test/openapi_test.rb checks
  # that every real route is documented.
  config.ignore_unknown_requests = true
  # An undocumented 401 or 404 fails too. By default they are let through.
  config.ignored_unknown_status = []
  # An undocumented query parameter fails, except the malformed ones tests send
  # on purpose (?status[]=open): the API takes no lists.
  config.ignore_request_error do |request|
    request.unknown_query_parameters&.keys&.any? { it.include?("[") }
  end
  # Its coverage report does not add up across the parallel test processes.
  config.report_coverage = false
end

module ActiveSupport
  class TestCase
    # Run tests in parallel with specified workers
    parallelize(workers: :number_of_processors)

    def create_user(role: "member", email: "#{role}@example.com")
      User.create!(name: role.capitalize, email: email, role: role)
    end

    def create_project(key: "WEB")
      Project.create!(key: key, name: "Website")
    end
  end
end

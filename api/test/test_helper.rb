ENV["RAILS_ENV"] ||= "test"
ENV["MOCK_AUTH"] = "true"
require_relative "../config/environment"
require "rails/test_help"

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

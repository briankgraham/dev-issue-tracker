require "test_helper"

class InputLimitsTest < ActionDispatch::IntegrationTest
  setup do
    @headers = { "X-User-Id" => create_user(role: "admin").id.to_s }
    @project = create_project
  end

  test "a NUL byte in a new project key is a 422" do
    post "/api/projects", params: { key: "AB\u0000", name: "x" }, headers: @headers, as: :json

    assert_response :unprocessable_content
    assert response.parsed_body.dig("error", "details", "key")
  end

  test "a malformed project key in the URL is a 404" do
    @project.issues.create!(title: "Bug")

    %w[%00 WEB%00 web].each do |key|
      [ "", "/issues", "/issues/1", "/issues/1/comments" ].each do |rest|
        get "/api/projects/#{key}#{rest}", headers: @headers
        assert_response :not_found, "#{key}#{rest}"
      end
    end
  end

  test "issue descriptions are limited" do
    post "/api/projects/WEB/issues", params: { title: "Bug", description: "a" * 20_001 }, headers: @headers, as: :json
    assert_response :unprocessable_content
    assert response.parsed_body.dig("error", "details", "description")

    post "/api/projects/WEB/issues", params: { title: "Bug", description: "a" * 20_000 }, headers: @headers, as: :json
    assert_response :created
  end

  test "project names are limited" do
    post "/api/projects", params: { key: "LONG", name: "a" * 101 }, headers: @headers, as: :json
    assert_response :unprocessable_content
    assert response.parsed_body.dig("error", "details", "name")

    post "/api/projects", params: { key: "LONG", name: "a" * 100 }, headers: @headers, as: :json
    assert_response :created
  end

  test "the database also limits both" do
    issue = @project.issues.create!(title: "Bug")

    error = assert_raises(ActiveRecord::StatementInvalid) do
      Issue.transaction(requires_new: true) { issue.update_columns(description: "a" * 20_001) }
    end
    assert_match "issues_description_length", error.message

    error = assert_raises(ActiveRecord::StatementInvalid) { @project.update_columns(name: "a" * 101) }
    assert_match "projects_name_length", error.message
  end

  # The race: another request takes the key after validation and before the insert.
  test "losing a race for a project key is a 422, not a 500" do
    competitor = ->(project) { Project.insert!({ key: project.key, name: "Winner" }) }
    Project.set_callback(:create, :before, competitor)

    post "/api/projects", params: { key: "NEW", name: "Loser" }, headers: @headers, as: :json

    assert_response :unprocessable_content
    assert_equal [ "has already been taken" ], response.parsed_body.dig("error", "details", "key")
  ensure
    Project.skip_callback(:create, :before, competitor)
  end
end

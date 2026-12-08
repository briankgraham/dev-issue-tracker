require "test_helper"

class ProjectsAndIssuesTest < ActionDispatch::IntegrationTest
  setup do
    @headers = { "X-User-Id" => create_user(role: "admin").id.to_s }
  end

  test "creates a project and lists it" do
    post "/api/projects", params: { key: "WEB", name: "Website" }, headers: @headers, as: :json
    assert_response :created

    get "/api/projects", headers: @headers
    assert_equal [ "WEB" ], response.parsed_body["projects"].pluck("key")
  end

  test "rejects a bad or duplicate project key with per-field details" do
    create_project

    [ "web", "W", "1AB", "TOOLONGKEY1", "WEB" ].each do |key|
      post "/api/projects", params: { key: key, name: "x" }, headers: @headers, as: :json

      assert_response :unprocessable_content, key
      assert_equal "validation_failed", response.parsed_body.dig("error", "code")
      assert response.parsed_body.dig("error", "details", "key"), key
    end
  end

  test "numbers issues per project, newest first" do
    create_project(key: "WEB")
    create_project(key: "API")

    %w[WEB WEB API].each do |key|
      post "/api/projects/#{key}/issues", params: { title: "Bug" }, headers: @headers, as: :json
      assert_response :created
    end

    get "/api/projects/WEB/issues", headers: @headers
    assert_equal [ 2, 1 ], response.parsed_body["issues"].pluck("number")

    get "/api/projects/API/issues/1", headers: @headers
    assert_response :ok
    assert_equal %w[open medium], response.parsed_body["issue"].values_at("status", "priority")
  end

  test "ignores fields the client may not set on create" do
    create_project

    post "/api/projects/WEB/issues",
         params: { title: "Bug", number: 99, status: "done", description: nil },
         headers: @headers, as: :json

    assert_response :created
    assert_equal [ 1, "open", "" ], response.parsed_body["issue"].values_at("number", "status", "description")
  end

  test "an invalid issue returns 422 and does not use up a number" do
    project = create_project

    [ { title: " " }, { title: "a" * 201 }, { title: "Bug", priority: "urgent" } ].each do |params|
      post "/api/projects/WEB/issues", params: params, headers: @headers, as: :json
      assert_response :unprocessable_content
    end

    assert_equal 1, project.reload.next_issue_number
  end

  test "unknown project, issue or malformed number is a JSON 404" do
    create_project.issues.create!(title: "Bug")

    [ "/api/projects/NOPE", "/api/projects/WEB/issues/2", "/api/projects/WEB/issues/1abc" ].each do |path|
      get path, headers: @headers

      assert_response :not_found, path
      assert_equal "not_found", response.parsed_body.dig("error", "code")
    end
  end

  test "requires a known user" do
    [ {}, { "X-User-Id" => "0" }, { "X-User-Id" => "#{@headers["X-User-Id"]}abc" } ].each do |headers|
      get "/api/projects", headers: headers

      assert_response :unauthorized
      assert_equal "unauthorized", response.parsed_body.dig("error", "code")
    end
  end

  test "mock identity is refused unless MOCK_AUTH is true" do
    ENV["MOCK_AUTH"] = "false"

    [ "/api/projects", "/api/users" ].each do |path|
      get path, headers: @headers
      assert_response :unauthorized, path
    end
  ensure
    ENV["MOCK_AUTH"] = "true"
  end

  test "lists users for the dropdown without a user header" do
    get "/api/users"

    assert_response :ok
    assert_equal [ "admin" ], response.parsed_body["users"].pluck("role")
  end

  test "the project list counts each project's issues by status, leaving out archived ones" do
    web = Project.create!(key: "WEB", name: "Website")
    Project.create!(key: "API", name: "Public API")
    web.issues.create!(title: "a")
    web.issues.create!(title: "b")
    web.issues.create!(title: "c", status: "done")
    web.issues.create!(title: "gone", deleted_at: Time.current)

    get "/api/projects", headers: @headers

    counts = response.parsed_body["projects"].to_h { [ it["key"], it["counts"] ] }
    assert_equal({ "open" => 2, "in_progress" => 0, "done" => 1, "canceled" => 0 }, counts["WEB"])
    assert_equal({ "open" => 0, "in_progress" => 0, "done" => 0, "canceled" => 0 }, counts["API"])
  end
end

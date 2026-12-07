require "test_helper"

class IssueUpdatesTest < ActionDispatch::IntegrationTest
  setup do
    @user = create_user
    @headers = { "X-User-Id" => @user.id.to_s }
    @issue = create_project.issues.create!(title: "Bug", description: "Steps")
  end

  test "changes only the fields sent and returns the new version" do
    update(lock_version: 0, status: "in_progress", assignee_id: @user.id)

    assert_response :ok
    assert_equal [ "Bug", "Steps", "in_progress", 1 ],
                 response.parsed_body["issue"].values_at("title", "description", "status", "lock_version")
    assert_equal @user.id, response.parsed_body.dig("issue", "assignee", "id")

    update(lock_version: 1, assignee_id: nil)
    assert_response :ok
    assert_nil response.parsed_body.dig("issue", "assignee")
  end

  test "a stale version is a 409 and changes nothing, even for another field" do
    update(lock_version: 0, title: "First save")
    update(lock_version: 0, status: "done")

    assert_response :conflict
    assert_equal "conflict", response.parsed_body.dig("error", "code")
    assert_equal [ "First save", "open", 1 ], @issue.reload.values_at(:title, :status, :lock_version)
  end

  test "a version is required" do
    [ {}, { lock_version: nil }, { lock_version: "abc" }, { lock_version: 10**20 } ].each do |version|
      update(title: "Overwrite", **version)

      assert_response :unprocessable_content, version.inspect
      assert response.parsed_body.dig("error", "details", "lock_version")
    end
    assert_equal "Bug", @issue.reload.title
  end

  test "rejects an assignee who is not a user, without unassigning" do
    @issue.update!(assignee: @user)

    [ 0, "abc", "#{@user.id}abc", false, 10**20 ].each do |assignee_id|
      update(lock_version: 1, assignee_id: assignee_id)

      assert_response :unprocessable_content, assignee_id.inspect
      assert response.parsed_body.dig("error", "details", "assignee"), assignee_id.inspect
    end
    assert_equal @user, @issue.reload.assignee
  end

  test "rejects invalid values and ignores fields that may not change" do
    [ { title: " " }, { status: "closed" }, { status: nil }, { priority: "urgent" } ].each do |changes|
      update(lock_version: 0, **changes)
      assert_response :unprocessable_content, changes.inspect
    end

    update(lock_version: 0, number: 99, project_id: 0, title: "Renamed")
    assert_response :ok
    assert_equal [ 1, "Renamed" ], @issue.reload.values_at(:number, :title)
  end

  test "updating an unknown issue is a 404" do
    patch "/api/projects/WEB/issues/2", params: { lock_version: 0 }, headers: @headers, as: :json

    assert_response :not_found
  end

  private
    def update(params)
      patch "/api/projects/WEB/issues/1", params: params, headers: @headers, as: :json
    end
end

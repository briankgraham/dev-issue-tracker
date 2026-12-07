require "test_helper"

class IssueHistoryTest < ActionDispatch::IntegrationTest
  setup do
    @ada = create_user(role: "admin")
    @mia = create_user(role: "member")
    create_project
    @path = "/api/projects/WEB/issues/1"
    post "/api/projects/WEB/issues", params: { title: "Bug" }, headers: as(@mia), as: :json
  end

  test "records who created and changed what, oldest first" do
    change({ status: "in_progress", priority: "high", assignee_id: @mia.id, description: "Secret steps" }, by: @ada)

    events = history
    assert_equal %w[created updated], events.pluck("action")
    assert_equal [ "Member", "Admin" ], events.map { it.dig("user", "name") }
    assert_equal(
      {
        "status" => { "from" => "open", "to" => "in_progress" },
        "priority" => { "from" => "medium", "to" => "high" },
        "assignee" => { "from" => nil, "to" => "Member" },
        "description" => {}
      },
      events.last["details"]
    )
    assert_no_match "Secret steps", response.body
    assert events.all? { it["created_at"] }
  end

  test "a save that changes nothing, is invalid or conflicts records nothing" do
    change({ status: "open" }, by: @mia)
    assert_response :ok
    change({ title: "" }, by: @mia)
    assert_response :unprocessable_content
    change({ title: "Stale", lock_version: 9 }, by: @mia)
    assert_response :conflict

    assert_equal %w[created], history.pluck("action")
  end

  test "if the history line cannot be written, the change is not made either" do
    issue = Issue.sole
    issue.status = "done"

    assert_raises(ActiveRecord::InvalidForeignKey) { issue.save_with_history!(by: User.new(id: 0)) }
    assert_equal "open", issue.reload.status
  end

  test "a deleted comment is noted without its text" do
    comment = Issue.sole.comments.create!(user: @mia, body: "My password is hunter2")

    delete "#{@path}/comments/#{comment.id}", headers: as(@ada)
    assert_response :no_content

    event = history.last
    assert_equal [ "comment_deleted", { "author" => "Member" } ], event.values_at("action", "details")
    assert_no_match "hunter2", response.body
  end

  test "only admins may read it, whether or not the issue exists" do
    [ @mia, create_user(role: "viewer") ].each do |user|
      [ "#{@path}/history", "/api/projects/WEB/issues/99/history" ].each do |path|
        get path, headers: as(user)
        assert_response :forbidden
      end
    end
  end

  private
    def as(user)
      { "X-User-Id" => user.id.to_s }
    end

    def change(changes, by:)
      patch @path, params: { lock_version: Issue.sole.lock_version }.merge(changes), headers: as(by), as: :json
    end

    def history
      get "#{@path}/history", headers: as(@ada)
      assert_response :ok
      response.parsed_body["events"]
    end
end

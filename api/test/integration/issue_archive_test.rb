require "test_helper"

class IssueArchiveTest < ActionDispatch::IntegrationTest
  setup do
    @ada = create_user(role: "admin")
    @mia = create_user(role: "member")
    @project = create_project
    @issue = @project.issues.create!(title: "Bug", status: "done")
    @comment = @issue.comments.create!(user: @mia, body: "Seen it")
    @path = "/api/projects/WEB/issues/1"
  end

  test "delete hides the issue, unarchive brings it back, and history records both" do
    delete @path, headers: as(@ada)
    assert_response :no_content

    assert_equal [], list(as: @ada)["issues"]
    assert_equal 0, list(as: @ada)["counts"]["done"]
    assert_equal [ 1 ], list("?status=archived", as: @ada)["issues"].pluck("number")
    assert_equal 1, list("?status=archived", as: @ada)["total"]

    post "#{@path}/unarchive", headers: as(@ada)
    assert_response :ok
    assert_equal [ "done", nil ], response.parsed_body["issue"].values_at("status", "deleted_at")
    assert_equal [ 1 ], list(as: @mia)["issues"].pluck("number")
    assert_equal %w[deleted unarchived], @issue.events.order(:id).pluck(:action)
  end

  test "a repeated delete or unarchive records nothing more" do
    2.times { delete @path, headers: as(@ada) }
    assert_response :no_content
    2.times { post "#{@path}/unarchive", headers: as(@ada) }
    assert_response :ok

    assert_equal %w[deleted unarchived], @issue.events.order(:id).pluck(:action)
  end

  test "a deleted issue does not exist for non-admins" do
    @issue.archive!(by: @ada)

    get @path, headers: as(@mia)
    assert_response :not_found
    get "#{@path}/comments", headers: as(@mia)
    assert_response :not_found
    post "#{@path}/comments", params: { body: "hi" }, headers: as(@mia), as: :json
    assert_response :not_found
    patch @path, params: { title: "New", lock_version: 1 }, headers: as(@mia), as: :json
    assert_response :not_found
  end

  test "an admin can read a deleted issue but not change it" do
    @issue.archive!(by: @ada)

    get @path, headers: as(@ada)
    assert_response :ok
    get "#{@path}/comments", headers: as(@ada)
    assert_response :ok

    patch @path, params: { title: "New", lock_version: @issue.lock_version }, headers: as(@ada), as: :json
    assert_refused_as_archived
    post "#{@path}/comments", params: { body: "hi" }, headers: as(@ada), as: :json
    assert_refused_as_archived
    delete "#{@path}/comments/#{@comment.id}", headers: as(@ada)
    assert_refused_as_archived
    assert_equal [ "Bug", 1 ], [ @issue.reload.title, @issue.comments.count ]
  end

  test "an edit opened before a delete and unarchive conflicts" do
    version = @issue.lock_version
    @issue.archive!(by: @ada)
    @issue.unarchive!(by: @ada)

    patch @path, params: { title: "Old draft", lock_version: version }, headers: as(@mia), as: :json

    assert_response :conflict
  end

  test "only admins may delete, unarchive or list deleted issues" do
    delete @path, headers: as(@mia)
    assert_response :forbidden
    post "#{@path}/unarchive", headers: as(@mia)
    assert_response :forbidden
    get "/api/projects/WEB/issues?status=archived", headers: as(@mia)
    assert_response :forbidden
    assert_nil @issue.reload.deleted_at
  end

  test "a deleted issue's number is not reused" do
    @issue.archive!(by: @ada)

    assert_equal 2, @project.issues.create!(title: "Next").number
  end

  private
    def as(user)
      { "X-User-Id" => user.id.to_s }
    end

    def list(query = "", as:)
      get "/api/projects/WEB/issues#{query}", headers: as(as)
      assert_response :ok
      response.parsed_body
    end

    def assert_refused_as_archived
      assert_response :conflict
      assert_equal "archived", response.parsed_body.dig("error", "code")
    end
end

require "test_helper"

class CommentsTest < ActionDispatch::IntegrationTest
  setup do
    @mia = create_user(role: "member")
    @vic = create_user(role: "viewer")
    @issue = create_project.issues.create!(title: "Bug")
    @path = "/api/projects/WEB/issues/1/comments"
  end

  test "two users hold a discussion, listed oldest first" do
    comment("It fails on Safari", as: @mia)
    assert_response :created
    assert_equal({ "id" => @mia.id, "name" => "Member" }, response.parsed_body.dig("comment", "user"))
    comment("Which version?", as: @vic)
    assert_response :created, "viewers may comment"

    get @path, headers: headers_for(@mia)

    assert_response :ok
    comments = response.parsed_body["comments"]
    assert_equal [ "It fails on Safari", "Which version?" ], comments.pluck("body")
    assert_equal %w[body created_at id user], comments.first.keys.sort
  end

  test "order follows the creation time, then the id" do
    later = @issue.comments.create!(user: @mia, body: "later", created_at: 1.minute.ago)
    first = @issue.comments.create!(user: @mia, body: "first", created_at: 1.hour.ago)
    tied = @issue.comments.create!(user: @mia, body: "tied", created_at: later.created_at)

    get @path, headers: headers_for(@mia)

    assert_equal [ first.id, later.id, tied.id ], response.parsed_body["comments"].pluck("id")
  end

  test "only this issue's comments are listed" do
    other = @issue.project.issues.create!(title: "Other")
    other.comments.create!(user: @mia, body: "elsewhere")

    get @path, headers: headers_for(@mia)

    assert_equal [], response.parsed_body["comments"]
  end

  test "the author cannot be chosen by the request body" do
    post @path, params: { body: "hi", user_id: @vic.id, issue_id: 0 }, headers: headers_for(@mia), as: :json

    assert_response :created
    assert_equal [ @mia, @issue ], Comment.sole.then { [ it.user, it.issue ] }
  end

  test "a missing, blank or oversized body is a 422" do
    [ nil, "", " \n ", "\u0000", "a" * 10_001, { "nested" => "x" } ].each do |body|
      comment(body, as: @mia)

      assert_response :unprocessable_content, body.inspect.first(40)
      assert response.parsed_body.dig("error", "details", "body"), body.inspect.first(40)
    end
    assert_equal 0, Comment.count
  end

  test "NUL bytes and surrounding space are removed" do
    comment("  a\u0000b\n  indented  ", as: @mia)

    assert_response :created
    assert_equal "ab\n  indented", Comment.sole.body
  end

  test "the longest allowed body is accepted" do
    comment("é" * 10_000, as: @mia)

    assert_response :created
  end

  test "the database also limits the length" do
    row = { issue_id: @issue.id, user_id: @mia.id, body: "a" * 10_001 }

    error = assert_raises(ActiveRecord::StatementInvalid) { Comment.insert!(row) }
    assert_match "comments_body_length", error.message
  end

  test "commenting leaves the issue untouched, so open edits still save" do
    before = @issue.reload.values_at(:lock_version, :updated_at)

    comment("hi", as: @mia)

    assert_equal before, @issue.reload.values_at(:lock_version, :updated_at)
  end

  test "signing in is required" do
    get @path
    assert_response :unauthorized

    post @path, params: { body: "hi" }, as: :json
    assert_response :unauthorized
  end

  test "an unknown project or issue is a 404" do
    %w[NOPE/issues/1 WEB/issues/2 WEB/issues/1abc].each do |issue|
      get "/api/projects/#{issue}/comments", headers: headers_for(@mia)
      assert_response :not_found, issue

      post "/api/projects/#{issue}/comments", params: { body: "hi" }, headers: headers_for(@mia), as: :json
      assert_response :not_found, issue
    end
  end

  test "an admin can delete anyone's comment, and the issue is untouched" do
    target = @issue.comments.create!(user: @mia, body: "remove me")
    kept = @issue.comments.create!(user: @vic, body: "keep me")
    before = @issue.reload.values_at(:lock_version, :updated_at)

    delete "#{@path}/#{target.id}", headers: headers_for(create_user(role: "admin"))

    assert_response :no_content
    assert_equal [ kept ], Comment.all.to_a
    assert_equal before, @issue.reload.values_at(:lock_version, :updated_at)
  end

  test "members and viewers cannot delete, even their own comment" do
    [ @mia, @vic ].each do |user|
      own = @issue.comments.create!(user: user, body: "mine")

      delete "#{@path}/#{own.id}", headers: headers_for(user)

      assert_response :forbidden, user.role
      assert Comment.exists?(own.id), user.role
    end
  end

  test "deleting needs sign in" do
    comment = @issue.comments.create!(user: @mia, body: "hi")

    delete "#{@path}/#{comment.id}"

    assert_response :unauthorized
    assert Comment.exists?(comment.id)
  end

  test "a comment that is gone, or on another issue, is a 404" do
    admin = create_user(role: "admin")
    elsewhere = @issue.project.issues.create!(title: "Other").comments.create!(user: @mia, body: "elsewhere")
    gone = @issue.comments.create!(user: @mia, body: "gone").tap(&:destroy!)

    [ elsewhere.id, gone.id, "#{elsewhere.id}abc", "9" * 30 ].each do |id|
      delete "#{@path}/#{id}", headers: headers_for(admin)

      assert_response :not_found, id.to_s
    end
    assert Comment.exists?(elsewhere.id)
  end

  private
    def headers_for(user) = { "X-User-Id" => user.id.to_s }

    def comment(body, as:)
      post @path, params: { body: body }, headers: headers_for(as), as: :json
    end
end

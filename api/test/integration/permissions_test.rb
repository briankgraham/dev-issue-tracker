require "test_helper"

class PermissionsTest < ActionDispatch::IntegrationTest
  setup do
    @viewer, @member, @admin = User::ROLES.map { create_user(role: it) }
    @issue = create_project.issues.create!(title: "Bug")
  end

  test "each role may do exactly what the table says" do
    expected = {
      @viewer => %i[comment],
      @member => %i[comment write_issues],
      @admin => %i[comment delete_comments write_issues manage_projects manage_users view_history delete_issues]
    }

    expected.each do |user, permissions|
      assert_equal permissions, User::PERMISSIONS.keys.select { user.can?(it) }, user.role
    end
    assert_raises(KeyError) { @admin.can?(:write_issue) }
  end

  test "a viewer cannot create or edit issues, and nothing changes" do
    assert_no_changes -> { [ Issue.count, @issue.reload.attributes, @issue.project.reload.next_issue_number ] } do
      post "/api/projects/WEB/issues", params: { title: "New" }, headers: as(@viewer), as: :json
      assert_forbidden

      patch "/api/projects/WEB/issues/1", params: { status: "done", lock_version: 0 }, headers: as(@viewer), as: :json
      assert_forbidden
    end
  end

  test "only an admin creates projects" do
    [ @viewer, @member ].each do |user|
      assert_no_difference -> { Project.count } do
        post "/api/projects", params: { key: "NEW", name: "New" }, headers: as(user), as: :json
        assert_forbidden
      end
    end

    post "/api/projects", params: { key: "NEW", name: "New" }, headers: as(@admin), as: :json
    assert_response :created
  end

  test "members and admins write issues" do
    [ @member, @admin ].each_with_index do |user, version|
      post "/api/projects/WEB/issues", params: { title: "New" }, headers: as(user), as: :json
      assert_response :created, user.role

      patch "/api/projects/WEB/issues/1", params: { title: user.role, lock_version: version }, headers: as(user), as: :json
      assert_response :ok, user.role
    end
  end

  test "a viewer can read" do
    %w[projects projects/WEB projects/WEB/issues projects/WEB/issues/1 projects/WEB/issues/1/comments].each do |path|
      get "/api/#{path}", headers: as(@viewer)
      assert_response :ok, path
    end
  end

  test "401 comes before 403, and 403 before 404 and 422" do
    patch "/api/projects/WEB/issues/1", params: { lock_version: 0 }, as: :json
    assert_response :unauthorized

    patch "/api/projects/NOPE/issues/9", params: { lock_version: 0 }, headers: as(@viewer), as: :json
    assert_forbidden

    patch "/api/projects/WEB/issues/1", params: { title: "" }, headers: as(@viewer), as: :json
    assert_forbidden
  end

  test "the role is read on every request" do
    @member.update!(role: "viewer")

    post "/api/projects/WEB/issues", params: { title: "New" }, headers: as(@member), as: :json

    assert_forbidden
  end

  # Catches a new endpoint that forgets its check.
  test "every write route refuses a viewer, except commenting" do
    writes = Rails.application.routes.routes.filter_map do |route|
      path = route.path.spec.to_s.delete_suffix("(.:format)")
      next if !path.start_with?("/api/") || route.verb == "GET"

      [ route.verb, path.gsub(/:\w*key/, "WEB").gsub(/:\w*number|:id\b/, "1") ]
    end
    allowed = [ [ "POST", "/api/projects/WEB/issues/1/comments" ] ]
    assert_operator writes.size, :>, allowed.size

    (writes - allowed).each do |verb, path|
      process verb.downcase.to_sym, path, headers: as(@viewer), as: :json
      assert_response :forbidden, "#{verb} #{path}"
    end
  end

  test "the user list says what each user may do" do
    get "/api/users"

    assert_equal [ %w[comment], %w[comment write_issues], %w[comment delete_comments write_issues manage_projects manage_users view_history delete_issues] ],
                 response.parsed_body["users"].pluck("permissions")
  end

  private
    def as(user) = { "X-User-Id" => user.id.to_s }

    def assert_forbidden
      assert_response :forbidden
      assert_equal "forbidden", response.parsed_body.dig("error", "code")
    end
end

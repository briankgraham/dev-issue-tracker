require "test_helper"

class UserRolesTest < ActionDispatch::IntegrationTest
  setup do
    @viewer, @member, @admin = User::ROLES.map { create_user(role: it) }
  end

  test "an admin makes a viewer a member, who can then create issues" do
    create_project

    change @viewer, "member", by: @admin
    assert_response :ok
    assert_equal "member", response.parsed_body.dig("user", "role")

    post "/api/projects/WEB/issues", params: { title: "New" }, headers: as(@viewer), as: :json
    assert_response :created
  end

  test "members and viewers get 403, and nothing changes" do
    [ @viewer, @member ].each do |user|
      change user, "admin", by: user
      assert_response :forbidden
    end
    assert_equal %w[viewer member admin], User.order(:id).pluck(:role)
  end

  test "changing a role needs a signed in user" do
    patch "/api/users/#{@viewer.id}", params: { role: "admin" }, as: :json

    assert_response :unauthorized
  end

  test "an unknown, missing or wrongly typed role is refused" do
    [ { role: "owner" }, {}, { role: [ "admin" ] } ].each do |params|
      patch "/api/users/#{@viewer.id}", params: params, headers: as(@admin), as: :json

      assert_response :unprocessable_content, params.inspect
      assert response.parsed_body.dig("error", "details", "role"), params.inspect
    end
    assert_equal "viewer", @viewer.reload.role
  end

  test "an unknown user is 404" do
    patch "/api/users/0", params: { role: "member" }, headers: as(@admin), as: :json

    assert_response :not_found
  end

  test "the only admin cannot be demoted" do
    change @admin, "member", by: @admin

    assert_response :unprocessable_content
    assert_equal [ "can't change: this is the only admin" ], response.parsed_body.dig("error", "details", "role")
    assert_equal "admin", @admin.reload.role
  end

  test "an admin can step down once there is another" do
    change @member, "admin", by: @admin
    change @admin, "member", by: @admin

    assert_response :ok
    assert_equal "member", @admin.reload.role
  end

  test "only the role can be changed" do
    patch "/api/users/#{@viewer.id}", params: { role: "member", name: "Other", email: "x@example.com" },
                                      headers: as(@admin), as: :json

    assert_equal [ "Viewer", "viewer@example.com", "member" ], @viewer.reload.values_at(:name, :email, :role)
  end

  test "the user list says which roles each user may be given" do
    assignable = -> {
      get "/api/users"
      response.parsed_body["users"].pluck("assignable_roles")
    }
    assert_equal [ User::ROLES, User::ROLES, %w[admin] ], assignable.call

    @member.update!(role: "admin")
    assert_equal [ User::ROLES ] * 3, assignable.call
  end

  private
    def as(user) = { "X-User-Id" => user.id.to_s }

    def change(user, role, by:)
      patch "/api/users/#{user.id}", params: { role: role }, headers: as(by), as: :json
    end
end

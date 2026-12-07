require "test_helper"

class AdminRolesTest < ActionDispatch::IntegrationTest
  # Needs a second connection that sees real commits, as in IssueNumberingTest.
  self.use_transactional_tests = false

  setup do
    @ada = create_user(role: "admin", email: "ada@example.com")
    @bo = create_user(role: "admin", email: "bo@example.com")
  end

  teardown do
    Comment.delete_all
    IssueEvent.delete_all
    Issue.delete_all
    Project.delete_all
    User.delete_all
  end

  test "two admins demoted at once leave one admin" do
    other = nil

    User.transaction do
      @ada.change_role!("member", by: @ada)
      # Starts while the first change is not yet committed.
      other = in_thread { User.find(@bo.id).change_role!("member", by: @bo) }
      assert_nil other.join(0.5), "the second change should wait for the first"
    end

    assert_raises(ActiveRecord::RecordInvalid) { other.value }
    assert_equal [ @bo.id ], User.where(role: "admin").ids
  ensure
    other&.join rescue nil
  end

  test "an admin demoted while their request waits gets 403" do
    demoted = Queue.new
    other = in_thread do
      User.transaction do
        User.find(@bo.id).change_role!("member", by: @ada)
        demoted << true
        sleep 0.5 # the request below passes its first check, then waits
      end
    end
    assert demoted.pop(timeout: 10), "the first change never happened"

    patch "/api/users/#{@bo.id}", params: { role: "admin" }, headers: { "X-User-Id" => @bo.id.to_s }, as: :json

    assert_response :forbidden
    assert_equal "member", @bo.reload.role
  ensure
    other&.join
  end

  test "a promotion committed while a demotion waits is counted" do
    @bo.update!(role: "member")
    other = nil

    User.transaction do
      @bo.change_role!("admin", by: @ada)
      other = in_thread { User.find(@ada.id).change_role!("member", by: @ada) }
      assert_nil other.join(0.5), "the second change should wait for the first"
    end

    other.value
    assert_equal [ @bo.id ], User.where(role: "admin").ids
  ensure
    other&.join rescue nil
  end

  test "a role change does not make an admin's comment wait" do
    issue = create_project.issues.create!(title: "Bug")
    other = nil

    User.transaction do
      @ada.change_role!("member", by: @ada)
      other = in_thread { issue.comments.create!(user_id: @bo.id, body: "Not blocked") }
      assert other.join(2), "the comment waited for the role change"
    end
  ensure
    other&.join rescue nil
  end

  private
    def in_thread(&block)
      Thread.new do
        Thread.current.report_on_exception = false
        ActiveRecord::Base.connection_pool.with_connection(&block)
      end
    end
end

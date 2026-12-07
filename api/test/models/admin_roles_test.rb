require "test_helper"

class AdminRolesTest < ActiveSupport::TestCase
  # Needs a second connection that sees real commits, as in IssueNumberingTest.
  self.use_transactional_tests = false

  setup do
    @ada = create_user(role: "admin", email: "ada@example.com")
    @bo = create_user(role: "admin", email: "bo@example.com")
  end

  teardown do
    Comment.delete_all
    Issue.delete_all
    Project.delete_all
    User.delete_all
  end

  test "two admins demoted at once leave one admin" do
    other = nil

    User.transaction do
      @ada.change_role!("member")
      # Starts while the first change is not yet committed.
      other = in_thread { User.find(@bo.id).change_role!("member") }
      assert_nil other.join(0.5), "the second change should wait for the first"
    end

    assert_raises(ActiveRecord::RecordInvalid) { other.value }
    assert_equal [ @bo.id ], User.where(role: "admin").ids
  ensure
    other&.join rescue nil
  end

  test "a role change does not make an admin's comment wait" do
    issue = create_project.issues.create!(title: "Bug")
    other = nil

    User.transaction do
      @ada.change_role!("member")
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

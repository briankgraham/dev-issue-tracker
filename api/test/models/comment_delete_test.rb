require "test_helper"

class CommentDeleteTest < ActionDispatch::IntegrationTest
  # Needs a second connection that sees real commits, as in IssueNumberingTest.
  self.use_transactional_tests = false

  teardown do
    IssueEvent.delete_all
    Comment.delete_all
    Issue.delete_all
    Project.delete_all
    User.delete_all
  end

  test "a comment deleted while a delete request waits is recorded once" do
    ada = create_user(role: "admin")
    comment = create_project.issues.create!(title: "Bug").comments.create!(user: ada, body: "Oops")
    locked = Queue.new
    other = Thread.new do
      ActiveRecord::Base.connection_pool.with_connection do
        Comment.transaction do
          Comment.lock.find(comment.id).destroy!
          locked << true
          sleep 0.5 # the request below arrives and waits for the row
        end
      end
    end
    assert locked.pop(timeout: 10), "the first delete never happened"

    delete "/api/projects/WEB/issues/1/comments/#{comment.id}", headers: { "X-User-Id" => ada.id.to_s }

    assert_response :not_found
    assert_equal 0, IssueEvent.count
  ensure
    other&.join
  end
end

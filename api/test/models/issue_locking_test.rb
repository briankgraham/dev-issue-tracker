require "test_helper"

class IssueLockingTest < ActiveSupport::TestCase
  # Real commits on separate connections, as in IssueNumberingTest.
  self.use_transactional_tests = false

  teardown do
    Issue.delete_all
    Project.delete_all
  end

  test "of many simultaneous saves from one version, exactly one wins" do
    issue = create_project.issues.create!(title: "Bug")
    loaded = Queue.new
    start = Queue.new

    threads = 5.times.map do |i|
      Thread.new do
        ActiveRecord::Base.connection_pool.with_connection do
          copy = Issue.find(issue.id)
          loaded << true
          start.pop
          copy.update!(title: "Writer #{i}")
          :saved
        rescue ActiveRecord::StaleObjectError
          :stale
        end
      end
    end
    # Everyone reads version 0 before anyone writes.
    5.times { loaded.pop }
    5.times { start << true }

    assert_equal({ saved: 1, stale: 4 }, threads.map(&:value).tally)
    assert_equal 1, issue.reload.lock_version
  ensure
    threads&.each { |thread| thread.join rescue nil }
  end
end

require "test_helper"

class DatabaseTimeoutsTest < ActiveSupport::TestCase
  # Needs a second connection that holds a lock for real.
  self.use_transactional_tests = false

  teardown { Project.delete_all }

  test "connections have a statement and a lock timeout" do
    settings = %w[statement_timeout lock_timeout].map { ActiveRecord::Base.connection.select_value("SHOW #{it}") }

    assert_equal %w[5s 3s], settings
  end

  test "waiting for a lock is given up, so it cannot hold a thread for ever" do
    project = create_project
    holding = Queue.new
    release = Queue.new
    holder = Thread.new do
      Project.transaction do
        Project.lock.find(project.id)
        holding << true
        release.pop
      end
    end
    assert holding.pop(timeout: 10), "the other connection never took the lock"

    Project.transaction do
      # Shorter than the real setting, to keep the test quick.
      Project.connection.execute("SET LOCAL lock_timeout = '100ms'")
      assert_raises(ActiveRecord::LockWaitTimeout) { Project.lock.find(project.id) }
    end
  ensure
    release << true
    holder&.join
  end
end

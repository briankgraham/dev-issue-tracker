require "test_helper"

class IssueNumberingTest < ActiveSupport::TestCase
  # Threads need their own connections and real commits to contend with each
  # other, so this cannot run inside the usual per-test transaction.
  self.use_transactional_tests = false

  teardown do
    IssueEvent.delete_all
    Issue.delete_all
    Project.delete_all
  end

  test "concurrent creates in one project get unique, gapless numbers" do
    project = create_project
    start = Queue.new

    threads = 20.times.map do
      Thread.new do
        start.pop
        ActiveRecord::Base.connection_pool.with_connection do
          Issue.create!(project_id: project.id, title: "Bug").number
        end
      end
    end
    20.times { start << true }

    assert_equal (1..20).to_a, threads.map(&:value).sort
  ensure
    # If one thread fails, let the rest finish before teardown deletes rows.
    threads&.each { |thread| thread.join rescue nil }
  end

  test "a rolled back create gives its number back" do
    project = create_project

    Issue.transaction do
      project.issues.create!(title: "Never committed")
      raise ActiveRecord::Rollback
    end

    assert_equal 1, project.issues.create!(title: "Bug").number
  end

  test "the unique index rejects a repeated number even if the counter is wrong" do
    project = create_project
    project.issues.create!(title: "First")
    Project.where(id: project.id).update_all(next_issue_number: 1)

    assert_raises(ActiveRecord::RecordNotUnique) { project.issues.create!(title: "Second") }
  end
end

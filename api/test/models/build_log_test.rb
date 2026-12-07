require "test_helper"

# The build log is shown in interviews, so a bad entry should fail here first.
class BuildLogTest < ActiveSupport::TestCase
  test "loads every entry, and loading again changes nothing" do
    entries = YAML.load_file(Rails.root.join("db/build_log.yml"))
    assert_equal entries.size, entries.pluck("title").uniq.size, "titles identify entries"

    load Rails.root.join("db/build_log.rb")
    issues = Project.find_by!(key: "BUILD").issues.order(:number)
    snapshot = -> { [ issues.reload.pluck(:title, :status, :lock_version), Comment.count, User.count ] }
    first = snapshot.call

    load Rails.root.join("db/build_log.rb")

    assert_equal first, snapshot.call
    assert_equal entries.pluck("title", "status"), issues.pluck(:title, :status)
    assert_equal entries.sum { it.fetch("comments", []).size }, Comment.count
  end

  test "a changed status in the file reaches the existing issue" do
    load Rails.root.join("db/build_log.rb")
    issue = Project.find_by!(key: "BUILD").issues.find_by!(status: "done")
    issue.update!(status: "open")

    load Rails.root.join("db/build_log.rb")

    assert_equal "done", issue.reload.status
  end
end

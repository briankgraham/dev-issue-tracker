require "test_helper"

class DemoHistoryTest < ActiveSupport::TestCase
  test "loads one issue with every kind of event, once" do
    create_project
    %w[ada mia max vic].each { create_user(email: "#{it}@example.com") }

    2.times { load Rails.root.join("db/demo_history.rb") }

    assert_equal 2, Issue.count
    assert_equal 1, Issue.archived.count
    first = Issue.kept.sole
    events = first.events.order(:created_at, :id)
    assert_equal %w[created updated updated comment_deleted updated deleted unarchived updated], events.pluck(:action)
    assert events.pluck(:created_at).all?(&:past?)
  end
end

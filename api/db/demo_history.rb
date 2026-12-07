# Made-up history for demos, on two sample issues in WEB. Safe to run again.
# The changes go through the app's own methods, then their times are moved back.
return if Rails.env.production? && ENV["MOCK_AUTH"] != "true"

web = Project.find_by(key: "WEB")
ada, mia, max, vic = %w[ada mia max vic].map { User.find_by(email: "#{it}@example.com") }
return unless web && ada && mia && max && vic

# Runs one step, then dates whatever it recorded.
at = lambda do |issue, time, &step|
  last = issue.events.maximum(:id).to_i
  step.call
  IssueEvent.where(issue: issue).where("id > ?", last).update_all(created_at: time)
end

sample = lambda do |title, created_at, by|
  next if web.issues.exists?(title: title)

  web.issues.new(title: title, description: "Sample issue with made-up history, for demos.", created_at: created_at)
     .save_with_history!(by: by)
end

change = lambda do |issue, by, changes|
  issue.assign_attributes(changes)
  issue.save_with_history!(by: by)
end

Issue.transaction do
  start = 3.days.ago

  if (issue = sample.("Demo: checkout total ignores the discount code", start, mia))
    at.(issue, start + 2.hours) { change.(issue, mia, priority: "high", assignee: max) }
    at.(issue, start + 5.hours) { change.(issue, max, status: "in_progress") }
    comment = issue.comments.create!(user: vic, body: "Posted on the wrong issue.", created_at: start + 1.day)
    at.(issue, start + 25.hours) do
      comment.destroy!
      issue.events.create!(user: ada, action: "comment_deleted", details: { author: vic.name })
    end
    at.(issue, start + 2.days) { change.(issue, max, status: "done") }
    at.(issue, start + 50.hours) { issue.archive!(by: ada) }
    at.(issue, start + 51.hours) { issue.unarchive!(by: ada) }
    at.(issue, start + 52.hours) { change.(issue, mia, status: "open") }
  end

  if (duplicate = sample.("Demo: discount code reported twice", start + 3.hours, vic))
    at.(duplicate, start + 4.hours) { change.(duplicate, mia, status: "canceled") }
    at.(duplicate, start + 6.hours) { duplicate.archive!(by: ada) }
    duplicate.update_columns(deleted_at: start + 6.hours)
  end
end

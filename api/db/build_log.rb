# Syncs db/build_log.yml into the BUILD project. Safe to run again.
brian, claude = [ [ "Brian", "brian@example.com", "admin" ], [ "Claude", "claude@example.com", "member" ] ].map do |name, email, role|
  User.find_or_create_by!(email: email) { |user| user.assign_attributes(name: name, role: role) }
end

Project.transaction do
  project = Project.find_or_create_by!(key: "BUILD") { |p| p.name = "Building this app" }

  YAML.load_file(Rails.root.join("db/build_log.yml")).each do |entry|
    issue = project.issues.find_or_initialize_by(title: entry.fetch("title"))
    issue.created_at ||= entry.fetch("found")
    issue.assign_attributes(
      description: entry.fetch("description"),
      status: entry.fetch("status"),
      priority: entry.fetch("priority"),
      # Claude is on whatever has been worked on; open ones wait unassigned.
      assignee: (claude unless entry.fetch("status") == "open")
    )
    # A script made the change, so history names nobody.
    issue.save_with_history!(by: nil)

    entry.fetch("comments", []).each do |comment|
      issue.comments.find_or_create_by!(user: brian, body: comment.fetch("body")) do |record|
        record.created_at = comment.fetch("at")
      end
    end
  end
end

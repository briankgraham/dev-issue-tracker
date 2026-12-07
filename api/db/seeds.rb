# Sample data for local use. Safe to run more than once.
# The image seeds a new database, so a real deployment must not get these users.
return if Rails.env.production? && ENV["MOCK_AUTH"] != "true"

users = [
  [ "Ada Admin", "ada@example.com", "admin" ],
  [ "Mia Member", "mia@example.com", "member" ],
  [ "Max Member", "max@example.com", "member" ],
  [ "Vic Viewer", "vic@example.com", "viewer" ]
].map do |name, email, role|
  User.find_or_create_by!(email: email) { |user| user.assign_attributes(name: name, role: role) }
end

mia, max = users.values_at(1, 2)

{
  "WEB" => [ "Website", [
    [ "Login button does nothing on Safari", "high", mia ],
    [ "Add a dark mode", "low", nil ],
    [ "Footer links are out of date", "medium", max ]
  ] ],
  "API" => [ "Public API", [
    [ "Document the error format", "medium", nil ],
    [ "Health check times out under load", "high", max ]
  ] ]
}.each do |key, (name, issues)|
  project = Project.find_or_create_by!(key: key) { |p| p.name = name }
  next if project.issues.exists?

  issues.each do |title, priority, assignee|
    project.issues.new(title: title, priority: priority, assignee: assignee).save_with_history!(by: nil)
  end
end

# Made-up issue history for demos, in WEB.
load Rails.root.join("db/demo_history.rb")

# The real history of building this app, in the BUILD project.
load Rails.root.join("db/build_log.rb")

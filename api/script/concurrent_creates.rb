# Demo: create many issues at once through the running API and check the numbers.
#   mise exec -- ruby script/concurrent_creates.rb [PROJECT_KEY] [COUNT]
require "json"
require "net/http"

base = ENV.fetch("API_URL", "http://localhost:3000")
key = ARGV.fetch(0, "WEB")
count = Integer(ARGV.fetch(1, "20"))

users = Net::HTTP.get_response(URI("#{base}/api/users"))
abort "GET /api/users returned #{users.code}. Is the API running with MOCK_AUTH=true?" unless users.code == "200"
user = JSON.parse(users.body).fetch("users").find { it["permissions"].include?("write_issues") }
abort "No user who can create issues. Run bin/rails db:seed." unless user

headers = { "Content-Type" => "application/json", "X-User-Id" => user["id"].to_s }
numbers = count.times.map do |i|
  Thread.new do
    response = Net::HTTP.post(URI("#{base}/api/projects/#{key}/issues"), { title: "Concurrent #{i + 1}" }.to_json, headers)
    abort "Create failed: #{response.code} #{response.body}" unless response.code == "201"

    JSON.parse(response.body).dig("issue", "number")
  end
end.map(&:value).sort

puts "Created #{numbers.size} issues in #{key}: #{numbers.join(", ")}"
puts "Unique numbers: #{numbers.uniq.size == numbers.size}"

# Demo: query plans for the issue list on 100k issues, without and with the status index.
#   mise exec -- bin/rails runner script/query_plans.rb
# Runs against the app's own database inside a transaction that is rolled back, so no row
# is kept. It locks the issues table while it runs, so the app waits for a few seconds.
abort "Development only: this locks the issues table." unless Rails.env.development?

INDEX = "index_issues_on_project_id_and_status_and_number"
db = ActiveRecord::Base.connection
before = [ Project.count, Issue.count ]

ActiveRecord::Base.transaction do
  # 5 projects of 20,000 issues. Most are done, as in a tracker that has been used a while.
  db.execute("SELECT setseed(0.42)")
  db.execute(<<~SQL)
    INSERT INTO projects (key, name, next_issue_number, created_at, updated_at)
    SELECT 'PERF' || p, 'Load test ' || p, 20001, now(), now() FROM generate_series(1, 5) p;

    INSERT INTO issues (project_id, number, title, description, status, created_at, updated_at)
    SELECT p.id, n, 'Issue ' || n, repeat('x', 500),
           CASE WHEN r < 0.80 THEN 'done' WHEN r < 0.87 THEN 'canceled' WHEN r < 0.97 THEN 'open' ELSE 'in_progress' END,
           now(), now()
    FROM projects p, LATERAL (SELECT n, random() AS r FROM generate_series(1, 20000) n) rows
    WHERE p.key LIKE 'PERF_';
  SQL

  all = Project.find_by!(key: "PERF1").issues
  in_progress = all.where(status: "in_progress")
  page = ->(scope, number) { scope.order(number: :desc).limit(25).offset((number - 1) * 25).to_sql }
  count = ->(scope) { scope.select("COUNT(*)").to_sql }
  queries = {
    "All, page 1" => page.(all, 1),
    "All, last page (800)" => page.(all, 800),
    "All, same rows by keyset" => all.where(number: ...26).order(number: :desc).limit(25).to_sql,
    "All, count" => count.(all),
    "In progress, page 1" => page.(in_progress, 1),
    "In progress, last page" => page.(in_progress, (in_progress.count / 25.0).ceil),
    "In progress, count" => count.(in_progress)
  }

  explain = ->(sql) { db.select_values("EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) #{sql}") }
  measure = lambda do |label|
    db.execute("ANALYZE issues")
    puts "\n== #{label} =="
    queries.each do |name, sql|
      explain.(sql) # warms the cache, so the second run is the one shown
      puts "\n-- #{name}", explain.(sql)
    end
  end

  db.remove_index(:issues, name: INDEX)
  measure.("Without #{INDEX}")
  db.add_index(:issues, %i[project_id status number])
  measure.("With #{INDEX}")

  raise ActiveRecord::Rollback
end

# Clears the dead rows the rollback leaves behind and resets the planner's row counts.
db.execute("VACUUM ANALYZE issues")
db.execute("VACUUM ANALYZE projects")
puts "\nProjects and issues before: #{before.join(", ")}; after: #{Project.count}, #{Issue.count}"

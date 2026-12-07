# Demo: query plans for the issue list on 100k issues.
#   mise exec -- bin/rails runner script/query_plans.rb
# Same database as the app, but a copy of the issues table in a schema of its own, dropped
# at the end. The app's tables are never written to or locked. Being a real, committed
# table, it can be vacuumed, so the plans match what real data would get.
abort "Development only." unless Rails.env.development?

SCHEMA = "query_plans_scratch"
STATUS_INDEX = "index_issues_on_project_id_and_status_and_number"
db = ActiveRecord::Base.connection
db.execute("SET statement_timeout = 0") # building 100k rows takes a while
drop = -> { db.execute("DROP SCHEMA IF EXISTS #{SCHEMA} CASCADE") }

begin
  drop.() # left over if an earlier run was killed
  db.execute("CREATE SCHEMA #{SCHEMA}")
  db.execute("CREATE TABLE #{SCHEMA}.issues (LIKE public.issues INCLUDING DEFAULTS INCLUDING CONSTRAINTS)")
  db.schema_search_path = SCHEMA # from here on, "issues" means the copy

  # 5 projects of 20,000 issues, their rows interleaved as they would be in real use.
  # Most are done, as in a tracker that has been used a while. Ids are given, so the
  # app's id sequence does not move.
  db.execute("SELECT setseed(0.42)")
  db.execute(<<~SQL)
    INSERT INTO issues (id, project_id, number, title, description, status, created_at, updated_at)
    SELECT (n - 1) * 5 + p, p, n, 'Issue ' || n, repeat('x', 500),
           CASE WHEN r < 0.80 THEN 'done' WHEN r < 0.87 THEN 'canceled' WHEN r < 0.97 THEN 'open' ELSE 'in_progress' END,
           now(), now()
    FROM (SELECT n, p, random() AS r FROM generate_series(1, 20000) n, generate_series(1, 5) p ORDER BY n, p) rows
  SQL
  db.add_index(:issues, :id, unique: true)
  db.add_index(:issues, %i[project_id number], unique: true)

  all = Issue.where(project_id: 1)
  in_progress = all.where(status: "in_progress")
  page = ->(scope, number) { scope.order(number: :desc).limit(25).offset((number - 1) * 25).to_sql }
  keyset = ->(number) { all.where(number: ..(20_000 - (number - 1) * 25)).order(number: :desc).limit(25).to_sql }
  # Finds the 25 numbers by offset in the index alone, then fetches only those rows.
  late_join = lambda do |number|
    numbers = all.select(:number).order(number: :desc).limit(25).offset((number - 1) * 25)
    all.where(number: numbers).order(number: :desc).to_sql
  end
  count = ->(scope) { scope.select("COUNT(*)").to_sql }
  queries = {
    "All, page 1" => page.(all, 1),
    "All, last page (800)" => page.(all, 800),
    "All, count" => count.(all),
    "In progress, page 1" => page.(in_progress, 1),
    "In progress, last page" => page.(in_progress, (in_progress.count / 25.0).ceil),
    "In progress, count" => count.(in_progress)
  }

  explain = ->(sql) { db.select_values("EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) #{sql}") }
  # Median of five runs after one to warm the cache, and the 8 kB table and index pages touched.
  cost = lambda do |sql|
    explain.(sql)
    plans = Array.new(5) { explain.(sql) }
    ms = plans.map { it.grep(/Execution Time/).first[/[\d.]+/].to_f }.sort[2]
    pages = plans.last.grep(/Buffers/).first[/shared[^,]*/].scan(/\d+/).sum(&:to_i) # not temp files
    format("%8.3f ms %6d pages", ms, pages)
  end
  measure = lambda do |label|
    db.execute("VACUUM ANALYZE issues")
    puts "\n== #{label} =="
    queries.each do |name, sql|
      explain.(sql)
      puts "\n-- #{name}", explain.(sql)
    end
  end

  measure.("Without #{STATUS_INDEX}")
  puts "\n== Summary without the status index =="
  queries.each { |name, sql| puts format("%-24s %s", name, cost.(sql)) }

  db.add_index(:issues, %i[project_id status number])
  measure.("With #{STATUS_INDEX}")
  puts "\n== Summary with the status index =="
  queries.each { |name, sql| puts format("%-24s %s", name, cost.(sql)) }

  puts "\n== Cost by page depth (All tab) =="
  [ 1, 10, 40, 100, 200, 400, 800 ].each do |number|
    puts "page #{number}"
    { "offset" => page.(all, number), "late join" => late_join.(number), "keyset" => keyset.(number) }.each do |name, sql|
      scans = explain.(sql).grep(/Scan/).map { it[/(?:Parallel )?(?:Seq|Index Only|Index|Bitmap Heap) Scan/] }.compact.uniq
      puts format("  %-10s %s  %s", name, cost.(sql), scans.join(", "))
    end
  end
ensure
  db.schema_search_path = "public"
  drop.()
end

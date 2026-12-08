# Demo: query plans for search on 100k issues, with and without the trigram index.
#   mise exec -- bin/rails runner script/search_plans.rb
# As in query_plans.rb: a copy of the issues table in a schema of its own, dropped at
# the end. The app's tables are never written to or locked.
abort "Development only." unless Rails.env.development?

SCHEMA = "search_plans_scratch"
db = ActiveRecord::Base.connection
db.execute("SET statement_timeout = 0") # building 100k rows takes a while
drop = -> { db.execute("DROP SCHEMA IF EXISTS #{SCHEMA} CASCADE") }

begin
  drop.() # left over if an earlier run was killed
  db.execute("CREATE SCHEMA #{SCHEMA}")
  db.execute("CREATE TABLE #{SCHEMA}.issues (LIKE public.issues INCLUDING DEFAULTS INCLUDING CONSTRAINTS)")
  # "issues" now means the copy; public stays on the path for pg_trgm.
  db.schema_search_path = "#{SCHEMA},public"

  # Titles of six made-up words. One in 5 also says "login", five say "zebrafish".
  db.execute("SELECT setseed(0.42)")
  db.execute(<<~SQL)
    CREATE TABLE #{SCHEMA}.words AS
    SELECT array_agg(translate(substr(md5(i::text), 1, 4 + i % 6), '0123456789', 'ghijklmnop') ORDER BY i) AS a
    FROM generate_series(0, 1999) i
  SQL
  db.execute(<<~SQL)
    INSERT INTO issues (id, project_id, number, title, description, created_at, updated_at)
    SELECT n, 1 + n % 5, n,
           concat_ws(' ', a[1 + floor(random() * 2000)::int], a[1 + floor(random() * 2000)::int], a[1 + floor(random() * 2000)::int],
                          a[1 + floor(random() * 2000)::int], a[1 + floor(random() * 2000)::int], a[1 + floor(random() * 2000)::int],
                     CASE WHEN n % 5 = 0 THEN 'login' END, CASE WHEN n % 20000 = 0 THEN 'zebrafish' END),
           repeat('x', 500), now(), now() - random() * interval '365 days'
    FROM #{SCHEMA}.words, generate_series(1, 100000) n
  SQL
  db.add_index(:issues, :id, unique: true)
  db.add_index(:issues, %i[project_id number], unique: true)

  # "WEB-" matches a fifth of the rows by project, not by title.
  key = Project.order(:id).pick(:key)
  queries = { "common word" => "login", "rare word" => "zebrafish", "two letters" => "lo", "one letter" => "q", "no match" => "qqqzzz", "project key" => "#{key}-", "key and digit" => "#{key}-1" }.flat_map do |name, text|
    matches = Issue.kept.matching(text)
    [
      [ "#{name}, page 1", matches.best_first(text).select(:id, :project_id, :number, :title, :status, :priority).limit(25).to_sql ],
      [ "#{name}, count", matches.except(:select).select("COUNT(*)").to_sql ]
    ]
  end

  explain = ->(sql) { db.select_values("EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) #{sql}") }
  # Median of five runs after one to warm the cache.
  cost = lambda do |sql|
    explain.(sql)
    Array.new(5) { explain.(sql).grep(/Execution Time/).first[/[\d.]+/].to_f }.sort[2]
  end
  measure = lambda do |label|
    db.execute("VACUUM ANALYZE issues")
    puts "\n== #{label} =="
    queries.each { |name, sql| puts "\n-- #{name}", explain.(sql) }
    puts "\n== Summary, #{label.downcase} =="
    queries.each { |name, sql| puts format("%-22s %8.2f ms", name, cost.(sql)) }
  end

  measure.("Without the trigram index")
  db.add_index(:issues, :title, using: :gin, opclass: :gin_trgm_ops, where: "deleted_at IS NULL", name: "search_scratch_title")
  measure.("With the trigram index")
ensure
  db.schema_search_path = "public"
  drop.()
end

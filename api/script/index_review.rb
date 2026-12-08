# Demo: every query the app runs, explained on large data, and which indexes they use.
#   MOCK_AUTH=true mise exec -- bin/rails runner --skip-executor script/index_review.rb
# PLANS=1 prints each full plan. WITHOUT=name,name drops those indexes from the copy first.
# Sends a request to every endpoint and explains the SQL that Rails actually ran, so no
# query is listed by hand. As in query_plans.rb: copies of the tables in a schema of
# their own, dropped at the end. The app's tables are never written to or locked.
abort "Development only." unless Rails.env.development?
abort "Set MOCK_AUTH=true." unless ENV["MOCK_AUTH"] == "true"

SCHEMA = "index_review_scratch"
TABLES = %w[users projects issues comments issue_events].freeze

config = ActiveRecord::Base.connection_db_config.configuration_hash
connect = lambda do |path|
  ActiveRecord::Base.establish_connection(
    config.merge(schema_search_path: path, variables: { statement_timeout: 0 })
  )
  ActiveRecord::Base.lease_connection
end
db = connect.("public")
drop = -> { db.execute("DROP SCHEMA IF EXISTS #{SCHEMA} CASCADE") }

begin
  drop.() # left over if an earlier run was killed
  db.execute("CREATE SCHEMA #{SCHEMA}")
  indexes = db.select_rows("SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename IN (#{TABLES.map { db.quote(it) }.join(',')}) ORDER BY tablename, indexname")
  TABLES.each do |table|
    db.execute("CREATE TABLE #{SCHEMA}.#{table} (LIKE public.#{table} INCLUDING DEFAULTS INCLUDING CONSTRAINTS)")
    # A sequence of its own, so the app's ids do not move.
    db.execute("CREATE SEQUENCE #{SCHEMA}.#{table}_id_seq START 10000000")
    db.execute("ALTER TABLE #{SCHEMA}.#{table} ALTER id SET DEFAULT nextval('#{SCHEMA}.#{table}_id_seq')")
  end

  # 500 users, 5 projects of 20,000 issues, 1M comments (one issue with 1,000), 400k events.
  db = connect.("#{SCHEMA},public")
  db.execute("SELECT setseed(0.42)")
  db.execute(<<~SQL)
    INSERT INTO users (id, name, email, role, created_at, updated_at)
    SELECT n, 'User ' || n, 'user' || n || '@example.com', CASE WHEN n <= 3 THEN 'admin' ELSE 'member' END, now(), now()
    FROM generate_series(1, 500) n
  SQL
  db.execute(<<~SQL)
    INSERT INTO projects (id, key, name, next_issue_number, created_at, updated_at)
    SELECT p, 'PRJ' || p, 'Project ' || p, 20001, now(), now() FROM generate_series(1, 5) p
  SQL
  db.execute(<<~SQL)
    INSERT INTO issues (id, project_id, number, title, description, status, assignee_id, deleted_at, created_at, updated_at)
    SELECT (n - 1) * 5 + p, p, n,
           concat_ws(' ', substr(md5((n % 2000)::text), 1, 6), substr(md5((p * n % 1999)::text), 1, 7),
                     CASE WHEN n % 5 = 0 THEN 'login' END),
           repeat('x', 500),
           CASE WHEN r < 0.80 THEN 'done' WHEN r < 0.87 THEN 'canceled' WHEN r < 0.97 THEN 'open' ELSE 'in_progress' END,
           1 + floor(random() * 500)::int,
           CASE WHEN random() < 0.02 THEN now() END,
           now(), now() - random() * interval '365 days'
    FROM (SELECT n, p, random() AS r FROM generate_series(1, 20000) n, generate_series(1, 5) p ORDER BY n, p) rows
  SQL
  db.execute(<<~SQL)
    INSERT INTO comments (id, issue_id, user_id, body, created_at, updated_at)
    SELECT n, CASE WHEN n % 1000 = 0 THEN 1 ELSE 1 + floor(random() * 100000)::int END,
           1 + floor(random() * 500)::int, repeat('y', 200), now() - (1000000 - n) * interval '30 seconds', now()
    FROM generate_series(1, 1000000) n
  SQL
  db.execute(<<~SQL)
    INSERT INTO issue_events (id, issue_id, user_id, action, created_at)
    SELECT n, 1 + floor(random() * 100000)::int, 1 + floor(random() * 500)::int, 'updated',
           now() - (400000 - n) * interval '1 minute'
    FROM generate_series(1, 400000) n
  SQL
  indexes.each { |_, definition| db.execute(definition.sub(/ ON public\./, " ON #{SCHEMA}.")) }
  without = ENV.fetch("WITHOUT", "").split(",") # to see what a query does without an index
  # Rails reads the primary key from the constraint, not from the index.
  TABLES.each { db.execute("ALTER TABLE #{it} ADD PRIMARY KEY USING INDEX #{it}_pkey") }
  without.each { db.execute("DROP INDEX #{SCHEMA}.#{db.quote_column_name(it)}") }
  indexes.reject! { |name, _| without.include?(name) }
  TABLES.each { db.execute("VACUUM ANALYZE #{it}") }

  session = ActionDispatch::Integration::Session.new(Rails.application)
  session.host! "localhost"
  as_admin = { "X-User-Id" => "1" }
  seen = {} # SQL with placeholders => [ endpoint, SQL with values ]
  endpoint = nil
  ActiveSupport::Notifications.subscribe("sql.active_record") do |*, payload|
    sql = payload[:sql]
    next unless endpoint && !payload[:cached] && sql.match?(/\A\s*(SELECT|INSERT|UPDATE|DELETE)/i)
    next if payload[:name] == "SCHEMA" || sql.include?("pg_advisory")

    values = payload[:type_casted_binds]
    values = values.call if values.respond_to?(:call)
    filled = sql.gsub(/\$(\d+)/) { db.quote(values[$1.to_i - 1]) }
    seen[sql] ||= [ endpoint, filled ]
  end

  # An issue that is not archived, in the first project.
  number = db.select_value("SELECT number FROM issues WHERE project_id = 1 AND deleted_at IS NULL AND number > 100 ORDER BY number LIMIT 1")
  issue = "/api/projects/PRJ1/issues/#{number}"
  call = lambda do |verb, path, params = nil|
    endpoint = "#{verb.upcase} #{path}"
    session.public_send(verb, path, params: params, headers: as_admin, **(params && verb != :get ? { as: :json } : {}))
    endpoint = nil
    abort "#{verb.upcase} #{path} answered #{session.response.status}: #{session.response.body[0, 300]}" if session.response.status >= 300
    session.response.body.present? ? session.response.parsed_body : nil
  end

  call.(:get, "/ready")
  call.(:get, "/api/users")
  call.(:get, "/api/projects")
  call.(:get, "/api/projects/PRJ1")
  call.(:post, "/api/projects", { key: "NEW", name: "New" })
  call.(:get, "/api/projects/PRJ1/issues")
  call.(:get, "/api/projects/PRJ1/issues?status=in_progress")
  call.(:get, "/api/projects/PRJ1/issues?status=archived")
  call.(:get, "/api/projects/PRJ1/issues?page=700")
  call.(:get, issue)
  call.(:get, "#{issue}/comments")
  call.(:get, "/api/projects/PRJ1/issues/1/comments") # the long thread
  call.(:get, "#{issue}/history")
  call.(:post, "/api/projects/PRJ1/issues", { title: "A new issue" })
  version = call.(:get, issue).dig("issue", "lock_version")
  call.(:patch, issue, { status: "done", assignee_id: 2, lock_version: version })
  comment = call.(:post, "#{issue}/comments", { body: "Hello" }).dig("comment", "id")
  call.(:delete, "#{issue}/comments/#{comment}")
  call.(:delete, issue)
  call.(:post, "#{issue}/unarchive")
  call.(:patch, "/api/users/2", { role: "admin" })
  call.(:patch, "/api/users/2", { role: "member" })
  [ "login", "qqqzzz", "PRJ1-", "PRJ1-12" ].each { call.(:get, "/api/issues?q=#{it}") }

  used = Hash.new(0)
  rows = seen.map do |_, (from, sql)|
    plan = nil
    # EXPLAIN ANALYZE runs the statement, so writes are rolled back.
    ActiveRecord::Base.transaction do
      db.execute("DELETE FROM projects WHERE key = 'NEW'") if sql.start_with?('INSERT INTO "projects"')
      db.execute("DELETE FROM issues WHERE number > 20000") if sql.start_with?('INSERT INTO "issues"')
      db.execute("DELETE FROM comments WHERE id >= 10000000") if sql.start_with?('INSERT INTO "comments"')
      db.execute("DELETE FROM issue_events WHERE id >= 10000000") if sql.start_with?('INSERT INTO "issue_events"')
      2.times { plan = db.select_values("EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) #{sql}") unless sql.start_with?("INSERT") }
      plan ||= db.select_values("EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) #{sql}")
      raise ActiveRecord::Rollback
    end
    scans = plan.filter_map do |line|
      if (match = line.match(/(Seq Scan) on (\w+)/))
        "Seq Scan #{match[2]}"
      elsif (match = line.match(/(Index Only Scan|Index Scan)(?: Backward)? using (\w+)/))
        used[match[2]] += 1
        "#{match[1]} #{match[2]}"
      elsif (match = line.match(/Bitmap Index Scan on (\w+)/))
        used[match[1]] += 1
        "Bitmap #{match[1]}"
      end
    end
    scans << "external sort" if plan.any? { it.include?("external merge") }
    [ from, sql, scans.uniq.join(", "), plan.grep(/Execution Time/).first[/[\d.]+/].to_f, plan ]
  end

  puts "== Every query, with the first endpoint that ran it =="
  rows.each do |from, sql, scans, ms, _|
    puts "\n#{from}\n  #{sql.squish.truncate(230)}\n  #{format('%.2f ms', ms)}  #{scans}"
  end
  puts "\n== Indexes: queries above that used each one =="
  indexes.each { |name, _| puts format("%-52s %2d  %s", name, used[name], db.select_value("SELECT pg_size_pretty(pg_relation_size(#{db.quote("#{SCHEMA}.#{name}")}))")) }
  if ENV["PLANS"]
    puts "\n== Plans =="
    rows.each { |from, sql, _, _, plan| puts "\n-- #{from}: #{sql.squish.truncate(120)}", plan }
  end
ensure
  db = connect.("public")
  drop.()
end

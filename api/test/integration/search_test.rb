require "test_helper"

class SearchTest < ActionDispatch::IntegrationTest
  setup do
    @user = create_user(role: "admin")
    @headers = { "X-User-Id" => @user.id.to_s }
    @web = create_project
    @api = create_project(key: "API")
  end

  test "finds part of a word, in any case, across projects, newest update first" do
    older = @web.issues.create!(title: "Login fails", updated_at: 2.days.ago)
    @api.issues.create!(title: "Add LOGIN endpoint")
    @web.issues.create!(title: "Slow page")

    assert_equal %w[API-1 WEB-1], names("logi")
    assert_equal %w[API-1 WEB-1], names("ogin"), "the middle of a word"

    older.update!(priority: "high")
    assert_equal %w[WEB-1 API-1], names("login")
  end

  test "wants every word, in any order" do
    @web.issues.create!(title: "Login fails on Safari")
    @web.issues.create!(title: "Login is slow")

    assert_equal %w[WEB-1], names("safari login")
  end

  test "accepts words of any length" do
    @web.issues.create!(title: "Fix UI build - again")
    @web.issues.create!(title: "Slow page")

    assert_equal %w[WEB-1], names("ui")
    assert_equal %w[WEB-1], names("b ui ld -")
    assert_equal %w[WEB-2], names("w")
  end

  test "an issue's name finds it, listed before titles that mention it" do
    @web.issues.create!(title: "Crash")
    @api.issues.create!(title: "Same as web-1")

    assert_equal %w[WEB-1 API-1], names("web-1")
    assert_equal [], names("WEB-999")
    assert_equal [], names("NOPE-1")
  end

  test "a key and a dash lists that project's issues, before titles that mention it" do
    @web.issues.create!(title: "Crash", updated_at: 2.days.ago)
    @web.issues.create!(title: "Slow page", updated_at: 1.day.ago)
    @api.issues.create!(title: "Move the web- prefix")

    assert_equal %w[WEB-2 WEB-1 API-1], names("web-")
    assert_equal [], names("NOPE-")
  end

  test "a key and part of a number finds every number starting with it, the exact one first" do
    [ 1, 2, 10, 19, 21, 100 ].each_with_index do |number, age|
      Issue.insert!({ project_id: @web.id, number: number, title: "Crash", updated_at: age.days.ago })
    end
    @api.issues.create!(title: "Other project")

    assert_equal %w[WEB-1 WEB-10 WEB-19 WEB-100], names("web-1")
    assert_equal %w[WEB-2 WEB-21], names("WEB-2")
    assert_equal %w[WEB-19], names("web-19")
    assert_equal [], names("web-0")
  end

  test "treats LIKE wildcards as ordinary characters" do
    @web.issues.create!(title: "100% CPU")
    @web.issues.create!(title: "1000 CPUs")
    @web.issues.create!(title: "snake_case name")

    assert_equal %w[WEB-1], names("100%")
    assert_equal %w[WEB-3], names("ke_ca")
    assert_equal [], names("%%%")
  end

  test "leaves out deleted issues, even for an admin" do
    issue = @web.issues.create!(title: "Login fails")
    issue.archive!(by: @user)

    assert_equal [], names("login")
    assert_equal [], names("WEB-1")

    issue.unarchive!(by: @user)
    assert_equal %w[WEB-1], names("login")
  end

  test "returns 25 a page with the total, and only what a result shows" do
    26.times { @web.issues.create!(title: "Bug", description: "long text") }

    search(q: "bug", page: 2)
    body = response.parsed_body
    assert_equal [ 1, 2, 25, 26 ], [ body["issues"].size, body["page"], body["per_page"], body["total"] ]
    assert_equal %w[id number priority project status title], body["issues"].first.keys.sort
  end

  test "refuses a blank search or a bad page" do
    [ {}, { q: "" }, { q: "   " }, { q: "\0\0\0" } ].each do |params|
      search(**params)
      assert_response :unprocessable_content, params.inspect
      assert response.parsed_body.dig("error", "details", "search"), params.inspect
    end

    search(q: "bug", page: "0")
    assert_response :unprocessable_content
  end

  test "a search over 100 characters finds nothing, without an error" do
    @web.issues.create!(title: "x" * 150)

    assert_equal %w[WEB-1], names("x" * 100)
    assert_equal [], names("x" * 101)
    assert_equal 0, response.parsed_body["total"]
  end

  test "needs a user" do
    get "/api/issues", params: { q: "bug" }
    assert_response :unauthorized
  end

  # Results stay right without the index, only slow, so nothing else would notice
  # if the query changed to one the index cannot serve.
  test "the query can use the trigram index" do
    # On a nearly empty table any index looks as good, so give the planner something
    # to choose by. All of it is rolled back after the test.
    Issue.insert_all!((1..2000).map { { project_id: @web.id, number: it, title: "Issue #{it}" } })
    # New entries wait in the index's pending list, which makes it look expensive.
    Issue.connection.execute("SELECT gin_clean_pending_list('index_issues_title_search')")
    Issue.connection.execute("ANALYZE issues")
    Issue.connection.execute("SET LOCAL enable_seqscan = off")
    plan = Issue.connection.select_values("EXPLAIN #{Issue.kept.matching('login').to_sql}")

    assert_match "index_issues_title_search", plan.join("\n")
  end

  private
    def search(**params)
      get "/api/issues", params: params, headers: @headers
    end

    def names(text)
      search(q: text)
      assert_response :success
      response.parsed_body["issues"].map { "#{it.dig('project', 'key')}-#{it['number']}" }
    end
end

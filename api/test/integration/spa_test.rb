require "test_helper"

class SpaTest < ActionDispatch::IntegrationTest
  BROWSER = { "Accept" => "text/html,application/xhtml+xml,*/*;q=0.8" }

  setup do
    @original = Rails.configuration.x.spa_index
    @page = Tempfile.new([ "index", ".html" ])
    @page.write("<div id=\"root\"></div>")
    @page.close
    Rails.configuration.x.spa_index = @page.path
  end

  teardown do
    Rails.configuration.x.spa_index = @original
    @page.unlink
  end

  test "a page of the web app can be opened directly, and is not cached" do
    [ "/", "/projects/WEB", "/projects/WEB/issues/1" ].each do |path|
      get path, headers: BROWSER

      assert_response :ok, path
      assert_equal "text/html", response.media_type
      assert_includes response.body, "root"
      assert_equal "no-cache", response.headers["Cache-Control"]
    end
  end

  test "the page allows only the app's own scripts" do
    get "/", headers: BROWSER

    policy = response.headers["Content-Security-Policy"]
    assert_includes policy, "default-src 'self'"
    assert_includes policy, "script-src 'self';"
    assert_includes policy, "object-src 'none'"
  end

  test "unknown API routes, missing files and non-browsers still get a 404" do
    [ [ "/api", BROWSER ], [ "/api/nope", BROWSER ], [ "/assets/old-abc123.js", BROWSER ],
      [ "/projects/WEB", { "Accept" => "application/json" } ] ].each do |path, headers|
      get path, headers: headers

      assert_response :not_found, path
      assert_equal "not_found", response.parsed_body.dig("error", "code"), path
    end
  end

  test "without a built app there is no page" do
    Rails.configuration.x.spa_index = "/nonexistent/index.html"

    get "/", headers: BROWSER

    assert_response :not_found
  end
end

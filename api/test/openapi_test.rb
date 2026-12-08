require "test_helper"

# openapi.yaml is written by hand. These keep it matching the routes; what the
# responses contain is checked by every integration test (see test_helper.rb).
class OpenapiTest < ActionDispatch::IntegrationTest
  SPEC = YAML.safe_load_file(Rails.root.join("openapi/openapi.yaml"))

  test "every route is documented, and nothing else is" do
    documented = SPEC["paths"].flat_map do |path, item|
      item.keys.excluding("parameters").map { "#{it.upcase} #{path}" }
    end

    assert_equal routes.sort, documented.sort
  end

  test "the docs page and the spec are served" do
    get "/api-docs/index.html"
    assert_response :success
    assert_includes response.body, "/api-docs/spec/openapi.yaml"

    get "/api-docs/spec/openapi.yaml"
    assert_response :success
    assert_equal SPEC, YAML.safe_load(response.body)
  end

  private
    # "GET /api/projects/{key}", from the app's own routes. Skips the mounted docs
    # and the web app's catch-all page. Rails also routes PUT to every update;
    # PATCH is the one documented.
    def routes
      Rails.application.routes.routes.filter_map do |route|
        path = route.path.spec.to_s.delete_suffix("(.:format)")
        next if route.verb.blank? || route.verb == "PUT" || route.defaults[:controller] == "spa"

        "#{route.verb} #{path.gsub(/:(\w+)/, '{\1}')}"
      end
    end
end

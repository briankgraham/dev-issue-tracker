require "test_helper"

class IssueListTest < ActionDispatch::IntegrationTest
  setup do
    @headers = { "X-User-Id" => create_user.id.to_s }
    @project = create_project
  end

  test "returns 25 issues a page, newest first, with the total" do
    27.times { @project.issues.create!(title: "Bug") }

    assert_equal [ (3..27).to_a.reverse, 1, 25, 27 ], list
    assert_equal [ [ 2, 1 ], 2, 25, 27 ], list(page: 2)
    # Past the end is an empty page, not an error.
    assert_equal [ [], 3, 25, 27 ], list(page: 3)
  end

  test "filters by status before paging, within the project" do
    26.times { @project.issues.create!(title: "Bug", status: "done") }
    @project.issues.create!(title: "Bug")
    create_project(key: "API").issues.create!(title: "Elsewhere", status: "done")

    assert_equal [ [ 1 ], 2, 25, 26 ], list(status: "done", page: 2)
    assert_equal [ [ 27 ], 1, 25, 1 ], list(status: "open")
    assert_equal [ [], 1, 25, 0 ], list(status: "canceled")
  end

  test "counts every status in the project, whatever the filter or page" do
    2.times { @project.issues.create!(title: "Bug") }
    @project.issues.create!(title: "Bug", status: "done")
    create_project(key: "API").issues.create!(title: "Elsewhere")

    list(status: "done", page: 2)

    assert_equal({ "open" => 2, "in_progress" => 0, "done" => 1, "canceled" => 0 }, response.parsed_body["counts"])
  end

  test "refuses an unknown status or a malformed page" do
    [ "status=closed", "status=", "status[]=open", "page=0", "page=-1", "page=2abc", "page=", "page[]=1", "page=#{10**30}" ].each do |query|
      get "/api/projects/WEB/issues?#{query}", headers: @headers

      assert_response :unprocessable_content, query
      assert_equal [ query[/\A[a-z]+/] ], response.parsed_body.dig("error", "details").keys, query
    end
  end

  private
    def list(**params)
      get "/api/projects/WEB/issues", params: params, headers: @headers
      assert_response :ok

      body = response.parsed_body
      [ body["issues"].pluck("number"), *body.values_at("page", "per_page", "total") ]
    end
end

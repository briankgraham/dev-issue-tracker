# Test coverage. Only code loaded after this is measured, and config/application.rb
# loads lib/json_errors.rb, so bin/rails requires this file before it.
# Not named coverage.rb: that would hide Ruby's own "coverage" library.
require "fileutils"
require "simplecov"

# SimpleCov merges recent runs. Without this, running one file after the whole suite
# would still report the suite's coverage.
FileUtils.rm_f(File.expand_path("../coverage/.resultset.json", __dir__))

SimpleCov.start "rails" do
  enable_coverage :branch
  # Only in CI, which runs every test. A single file run locally would always be
  # under the minimum.
  if ENV["CI"]
    coverage :line, minimum: 95
    coverage :branch, minimum: 90
  end
end

# Serves the built web app's page. Its scripts and styles are ordinary files in
# public/. Not an ApplicationController: the page loads before anyone is chosen.
class SpaController < ActionController::API
  def show
    page = Rails.configuration.x.spa_index
    raise ActionController::RoutingError, "No built web app" unless File.file?(page)

    # The page names the current script files, so the browser must ask each time.
    # It is not in public/, where everything is cached for a year.
    response.headers["Cache-Control"] = "no-cache"
    render body: File.read(page), content_type: "text/html"
  end
end

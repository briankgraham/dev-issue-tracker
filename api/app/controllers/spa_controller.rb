# Serves the built web app's page. Its scripts and styles are ordinary files in
# public/. Not an ApplicationController: the page loads before anyone is chosen.
class SpaController < ActionController::API
  include ActionController::ContentSecurityPolicy

  # What the page may load and run: only this app's own files, so injected markup
  # cannot run a script or send data elsewhere. Declared here and not for every
  # response, because Swagger UI in development needs inline scripts.
  content_security_policy do |policy|
    policy.default_src :self
    policy.script_src :self
    # Mantine writes its theme into <style> tags while running.
    policy.style_src :self, :unsafe_inline
    policy.object_src :none
    policy.base_uri :self
    policy.form_action :self
    policy.frame_ancestors :self
  end

  def show
    page = Rails.configuration.x.spa_index
    raise ActionController::RoutingError, "No built web app" unless File.file?(page)

    # The page names the current script files, so the browser must ask each time.
    # It is not in public/, where everything is cached for a year.
    response.headers["Cache-Control"] = "no-cache"
    render body: File.read(page), content_type: "text/html"
  end
end

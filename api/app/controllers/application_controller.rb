class ApplicationController < ActionController::API
  before_action :require_current_user

  rescue_from ActiveRecord::RecordInvalid do |error|
    render_validation_error(error.record.errors.to_hash)
  end

  rescue_from ActiveRecord::StaleObjectError do
    render_error(:conflict, "conflict", "Someone else changed this since you opened it")
  end

  rescue_from Issue::Archived do
    render_error(:conflict, "archived", "This issue is archived. Unarchive it before changing it.")
  end

  # A permission lost while the request waited. require_permission catches the rest.
  rescue_from User::NotAllowed do
    render_forbidden
  end

  # Declare above any record lookup, so a refused request loads nothing.
  def self.require_permission(permission, **options)
    before_action(-> { render_forbidden unless current_user.can?(permission) }, **options)
  end
  private_class_method :require_permission

  private
    def find_issue(project, number)
      project.issues.visible_to(current_user).find_by!(number: number)
    end

    # Mock identity: the client says who it is. Only for local use, so it works
    # only when MOCK_AUTH=true. Real auth would replace this one method.
    def current_user
      return @current_user if defined?(@current_user)

      id = request.headers["X-User-Id"].to_s
      @current_user = (User.find_by(id: id) if mock_auth? && id.match?(/\A\d+\z/))
    end

    def mock_auth?
      ENV["MOCK_AUTH"] == "true"
    end

    def require_current_user
      render_unauthorized unless current_user
    end

    def render_unauthorized
      render_error(:unauthorized, "unauthorized", "Sign in required")
    end

    def render_forbidden
      render_error(:forbidden, "forbidden", "You don't have permission to do that")
    end

    def render_validation_error(details)
      render_error(:unprocessable_content, "validation_failed", "Validation failed", details)
    end

    def render_error(status, code, message, details = {})
      render json: JsonErrors.payload(code, message, details, request_id: request.request_id), status: status
    end
end

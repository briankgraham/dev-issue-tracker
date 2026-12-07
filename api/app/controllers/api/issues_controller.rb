module Api
  class IssuesController < ApplicationController
    PER_PAGE = 25
    # Six digits at most: a huge offset overflows in the database and would be a 500.
    PAGE_FORMAT = /\A[1-9]\d{0,5}\z/

    require_permission :write_issues, only: %i[create update]
    require_permission :delete_issues, only: %i[destroy unarchive]
    # Not with `only:`, which Rails ignores when combined with `if:`.
    require_permission :delete_issues, if: -> { action_name == "index" && params[:status] == "archived" }
    before_action :set_project

    def index
      status = params[:status]
      page = params.fetch(:page, "1").to_s

      # Refused, not ignored: a typo would otherwise look like a filtered list.
      errors = {}
      errors[:status] = [ "is not a known status" ] unless [ nil, "archived", *Issue::STATUSES ].include?(status)
      errors[:page] = [ "must be a whole number from 1" ] unless page.match?(PAGE_FORMAT)
      return render_validation_error(errors) if errors.any?

      # One grouped query gives the summary cards and this list's total.
      counts = Issue::STATUSES.index_with(0).merge(@project.issues.kept.group(:status).count)
      # "archived" is a view, not a status: deleted issues keep the status they had.
      if status == "archived"
        issues = @project.issues.archived
        total = issues.count
      else
        issues = @project.issues.kept
        issues = issues.where(status: status) if status
        total = status ? counts[status] : counts.values.sum
      end
      page = page.to_i

      render json: {
        issues: issues.includes(:assignee).order(number: :desc).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
        page: page,
        per_page: PER_PAGE,
        total: total,
        counts: counts
      }
    end

    def show
      render json: { issue: find_issue(@project, params[:number]) }
    end

    def create
      issue = @project.issues.new(params.permit(:title, :description, :priority))
      issue.save_with_history!(by: current_user)
      render json: { issue: issue }, status: :created
    end

    def update
      issue = find_issue(@project, params[:number])
      issue.refuse_if_archived!
      changes = params.permit(:title, :description, :priority, :status, :assignee_id, :lock_version)

      # Without the client's version, Rails would use the one just loaded and
      # the last write would silently win.
      unless changes[:lock_version].to_s.match?(/\A\d{1,9}\z/)
        return render_validation_error(lock_version: [ "must be the version you are editing" ])
      end

      # Assigning the client's lock_version puts it in the UPDATE's WHERE clause.
      issue.assign_attributes(changes)
      issue.save_with_history!(by: current_user)
      render json: { issue: issue }
    end

    # A soft delete: the issue is hidden, not removed.
    def destroy
      find_issue(@project, params[:number]).archive!(by: current_user)
      head :no_content
    end

    def unarchive
      issue = find_issue(@project, params[:number])
      issue.unarchive!(by: current_user)
      render json: { issue: issue }
    end

    private
      def set_project
        @project = Project.find_by!(key: params[:project_key])
      end
  end
end

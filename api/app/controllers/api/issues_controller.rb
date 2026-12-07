module Api
  class IssuesController < ApplicationController
    require_permission :write_issues, only: %i[create update]
    before_action :set_project

    def index
      render json: { issues: @project.issues.includes(:assignee).order(number: :desc) }
    end

    def show
      render json: { issue: @project.issues.find_by!(number: params[:number]) }
    end

    def create
      issue = @project.issues.create!(params.permit(:title, :description, :priority))
      render json: { issue: issue }, status: :created
    end

    def update
      issue = @project.issues.find_by!(number: params[:number])
      changes = params.permit(:title, :description, :priority, :status, :assignee_id, :lock_version)

      # Without the client's version, Rails would use the one just loaded and
      # the last write would silently win.
      unless changes[:lock_version].to_s.match?(/\A\d{1,9}\z/)
        return render_validation_error(lock_version: [ "must be the version you are editing" ])
      end

      # Assigning the client's lock_version puts it in the UPDATE's WHERE clause.
      issue.update!(changes)
      render json: { issue: issue }
    end

    private
      def set_project
        @project = Project.find_by!(key: params[:project_key])
      end
  end
end

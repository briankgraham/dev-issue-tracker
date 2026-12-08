module Api
  class ProjectsController < ApplicationController
    require_permission :manage_projects, only: :create

    def index
      # One grouped query for all projects, not one per project.
      counts = Issue.kept.group(:project_id, :status).count
      projects = Project.order(:key).map do |project|
        by_status = Issue::STATUSES.index_with { counts.fetch([ project.id, it ], 0) }
        project.as_json.merge(counts: by_status)
      end

      render json: { projects: projects }
    end

    def show
      render json: { project: Project.find_by!(key: params[:key]) }
    end

    def create
      project = Project.create!(params.permit(:key, :name))
      render json: { project: project }, status: :created
    rescue ActiveRecord::RecordNotUnique
      # Two requests passed the uniqueness validation at once; the index decided.
      render_validation_error(key: [ "has already been taken" ])
    end
  end
end

module Api
  class ProjectsController < ApplicationController
    require_permission :manage_projects, only: :create

    def index
      render json: { projects: Project.order(:key) }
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

module Api
  class IssuesController < ApplicationController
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

    private
      def set_project
        @project = Project.find_by!(key: params[:project_key])
      end
  end
end

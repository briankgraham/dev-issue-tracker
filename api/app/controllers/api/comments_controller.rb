module Api
  class CommentsController < ApplicationController
    require_permission :comment, only: :create
    before_action :set_issue

    def index
      # id breaks ties, so the order is the same on every request.
      render json: { comments: @issue.comments.includes(:user).order(:created_at, :id) }
    end

    def create
      # The author is whoever is signed in, never something the body says.
      comment = @issue.comments.create!(params.permit(:body).merge(user: current_user))
      render json: { comment: comment }, status: :created
    end

    private
      def set_issue
        project = Project.find_by!(key: params[:project_key])
        @issue = project.issues.find_by!(number: params[:issue_number])
      end
  end
end

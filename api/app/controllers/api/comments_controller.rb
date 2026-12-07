module Api
  class CommentsController < ApplicationController
    require_permission :comment, only: :create
    require_permission :delete_comments, only: :destroy
    before_action :set_issue

    def index
      # id breaks ties, so the order is the same on every request.
      render json: { comments: @issue.comments.includes(:user).order(:created_at, :id) }
    end

    def create
      # The author is whoever is signed in, never something the body says.
      @issue.refuse_if_archived!
      comment = @issue.comments.create!(params.permit(:body).merge(user: current_user))
      render json: { comment: comment }, status: :created
    end

    # The row is removed for good. History keeps who did it, not what it said.
    def destroy
      @issue.refuse_if_archived!
      comment = Comment.transaction do
        # Through the issue, so an id from another issue is a 404. Locked, so of two
        # deletes at once the second finds nothing and records nothing.
        found = @issue.comments.lock.find(params[:id])
        found.destroy!
        @issue.events.create!(user: current_user, action: "comment_deleted", details: { author: found.user.name })
        found
      end
      logger.info("User #{current_user.id} deleted comment #{comment.id} by user #{comment.user_id}")
      head :no_content
    end

    private
      def set_issue
        project = Project.find_by!(key: params[:project_key])
        @issue = find_issue(project, params[:issue_number])
      end
  end
end

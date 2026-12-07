module Api
  class HistoryController < ApplicationController
    require_permission :view_history

    def index
      issue = Project.find_by!(key: params[:project_key]).issues.find_by!(number: params[:issue_number])
      render json: { events: issue.events.includes(:user).order(:created_at, :id) }
    end
  end
end

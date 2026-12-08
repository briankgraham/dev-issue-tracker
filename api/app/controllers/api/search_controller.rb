module Api
  # Issues from every project. Everyone may read everything; if projects ever
  # become private, this is a place that must filter by them.
  class SearchController < ApplicationController
    def index
      text = params[:q].to_s.delete("\0").strip
      page = params.fetch(:page, "1").to_s

      errors = {}
      errors[:search] = [ "can't be blank" ] if text.blank?
      errors[:page] = [ "must be a whole number from 1" ] unless page.match?(IssuesController::PAGE_FORMAT)
      return render_validation_error(errors) if errors.any?

      page = page.to_i
      per_page = IssuesController::PER_PAGE
      # Too long matches nothing rather than being an error, and is never queried:
      # each word is another condition.
      matches = text.length > Issue::MAX_SEARCH_LENGTH ? Issue.none : Issue.kept.matching(text)

      render json: {
        # Only what a result shows: a description can be 20,000 characters.
        issues: matches.best_first(text)
                       .select(:id, :project_id, :number, :title, :status, :priority)
                       .includes(:project)
                       .limit(per_page).offset((page - 1) * per_page)
                       .map(&:as_search_result),
        page: page,
        per_page: per_page,
        total: matches.count
      }
    end
  end
end

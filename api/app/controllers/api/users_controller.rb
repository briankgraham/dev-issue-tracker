module Api
  class UsersController < ApplicationController
    # The "Viewing as" dropdown needs this list before anyone is chosen.
    skip_before_action :require_current_user

    def index
      return render_unauthorized unless mock_auth?

      render json: { users: User.order(:id) }
    end
  end
end

module Api
  class UsersController < ApplicationController
    # The "Viewing as" dropdown needs this list before anyone is chosen.
    skip_before_action :require_current_user, only: :index
    require_permission :manage_users, only: :update

    def index
      return render_unauthorized unless mock_auth?

      users = User.order(:id).to_a
      admins = users.count { it.role == "admin" }
      render json: { users: users.map { it.as_json.merge(assignable_roles: it.assignable_roles(admins)) } }
    end

    # Only the role can be changed.
    def update
      user = User.find(params[:id])
      previous = user.change_role!(params.permit(:role)[:role], by: current_user)
      logger.info("User #{current_user.id} changed the role of user #{user.id} from #{previous} to #{user.role}")
      render json: { user: user }
    end
  end
end

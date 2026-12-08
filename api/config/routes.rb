Rails.application.routes.draw do
  # Health checks. /up: is the process alive? It must not depend on anything else,
  # or a database outage would get healthy app servers restarted.
  # /ready: can it serve requests? That needs the database.
  get "up", to: "rails/health#show", as: :rails_health_check
  get "ready", to: "readiness#show"

  # API docs, not in production. The spec first: it sits under the page's path.
  if Rails.env.local?
    mount Rswag::Api::Engine => "/api-docs/spec"
    mount Rswag::Ui::Engine => "/api-docs"
  end

  namespace :api do
    resources :users, only: %i[index update], constraints: { id: /\d+/ }
    # Search across projects. One issue is still addressed under its project.
    get "issues", to: "search#index"

    # Only well-formed keys reach a lookup: a NUL byte in one would be a 500.
    resources :projects, only: %i[index show create], param: :key, constraints: { key: Project::KEY_FORMAT_IN_URL } do
      # Digits only, so "12abc" is a 404 instead of being read as issue 12.
      resources :issues, only: %i[index show create update destroy], param: :number, constraints: { number: /\d+/ } do
        post :unarchive, on: :member
        resources :comments, only: %i[index create destroy], constraints: { id: /\d+/ }
        resources :history, only: :index, controller: "history"
      end
    end
  end

  # Opening or reloading a page of the web app, such as /projects/WEB. Only a
  # browser asking for a page: unknown API routes and missing files stay 404.
  get "(*path)", to: "spa#show", constraints: ->(request) {
    !request.path.match?(%r{\A/api(/|\z)}) && !request.path.include?(".") && request.format.html?
  }
end

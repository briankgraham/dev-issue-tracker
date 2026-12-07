Rails.application.routes.draw do
  namespace :api do
    get "health", to: "health#show"
    resources :users, only: :index

    # Only well-formed keys reach a lookup: a NUL byte in one would be a 500.
    resources :projects, only: %i[index show create], param: :key, constraints: { key: Project::KEY_FORMAT_IN_URL } do
      # Digits only, so "12abc" is a 404 instead of being read as issue 12.
      resources :issues, only: %i[index show create update], param: :number, constraints: { number: /\d+/ } do
        resources :comments, only: %i[index create]
      end
    end
  end
end

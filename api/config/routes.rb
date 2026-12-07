Rails.application.routes.draw do
  namespace :api do
    get "health", to: "health#show"
    resources :users, only: :index

    resources :projects, only: %i[index show create], param: :key do
      # Digits only, so "12abc" is a 404 instead of being read as issue 12.
      resources :issues, only: %i[index show create update], param: :number, constraints: { number: /\d+/ } do
        resources :comments, only: %i[index create]
      end
    end
  end
end

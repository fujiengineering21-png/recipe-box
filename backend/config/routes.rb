Rails.application.routes.draw do
  # Define your application routes per the DSL in https://guides.rubyonrails.org/routing.html

  # Reveal health status on /up that returns 200 if the app boots with no exceptions, otherwise 500.
  # Can be used by load balancers and uptime monitors to verify that the app is live.
  get "up" => "rails/health#show", as: :rails_health_check

  # API の住所は /api/v1/ で始める（docs/API設計.md 1.1）
  namespace :api do
    namespace :v1 do
      # レシピの一覧・詳細・登録・編集・削除（docs/API設計.md 3章〜7章）
      resources :recipes, only: [ :index, :show, :create, :update, :destroy ]
    end
  end

  # Defines the root path route ("/")
  # root "posts#index"
end

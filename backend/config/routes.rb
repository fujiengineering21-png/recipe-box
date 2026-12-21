Rails.application.routes.draw do
  # Define your application routes per the DSL in https://guides.rubyonrails.org/routing.html

  # Reveal health status on /up that returns 200 if the app boots with no exceptions, otherwise 500.
  # Can be used by load balancers and uptime monitors to verify that the app is live.
  get "up" => "rails/health#show", as: :rails_health_check

  # API の住所は /api/v1/ で始める（docs/API設計.md 1.1）
  namespace :api do
    namespace :v1 do
      # レシピの一覧・詳細・登録・編集・削除（docs/API設計.md 3章〜7章）
      resources :recipes, only: [ :index, :show, :create, :update, :destroy ] do
        # ★の付け外し（docs/API設計.md 10章）。PATCH だけを受け付ける
        patch :favorite, on: :member, to: "favorites#update"
        # 「作った」と、その取り消し（docs/API設計.md 11章）。どちらも POST だけを受け付ける
        post :cook, on: :member, to: "cooks#create"
        post "cook/undo", on: :member, to: "cooks#undo", as: :undo_cook
        # メモと感想だけの保存（docs/API設計.md 13章。#52）。詳細の画面の入力欄から呼ぶ
        patch :notes, on: :member, to: "notes#update"
      end
      # カテゴリーとラベルの一覧・作る・変える・消す（docs/API設計.md 8章・9章）
      # 1つずつを返す API（show）は使う画面がないので作らない
      resources :categories, :labels, only: [ :index, :create, :update, :destroy ]
      # 今つないでいる DB の種類（docs/API設計.md 12章。F-61）。GET だけを受け付ける
      resource :status, only: [ :show ]
    end
  end

  # ここより上のどれにも当たらない住所は、4つの箱の形で 404 を返す（docs/API設計.md 1.3）
  # いちばん下に置く。上に置くと、ほかの住所まで「ない」になってしまうため
  match "/", to: "errors#route_not_found", via: :all
  match "*path", to: "errors#route_not_found", via: :all
end

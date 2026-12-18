module Api
  module V1
    # レシピの API（docs/API設計.md 3章・4章）
    class RecipesController < ApplicationController
      # 番号として受け付ける形。1以上の数字だけ
      # "12abc" を 12 と読んで、別のレシピを返さないようにする
      ID_FORMAT = /\A[1-9]\d*\z/

      # GET /api/v1/recipes
      # レシピの一覧を、更新が新しい順に返す（R-30）
      def index
        # カテゴリーとラベルを先にまとめて読む。レシピごとに読みに行かない（N+1 を防ぐ）
        # edited_at が同じときも順が変わらないように、番号でも並べる
        recipes = Recipe.includes(:category, :labels).order(edited_at: :desc, id: :desc).to_a

        render json: {
          success: true,
          data: recipes.map { |recipe| RecipeSerializer.summary(recipe) },
          error: nil,
          meta: { total: recipes.size }
        }
      end

      # GET /api/v1/recipes/:id
      # レシピを1件、材料と手順も付けて返す（F-02）
      def show
        # 形が違う番号は、探さずに「見つからない」にする（ApplicationController が 404 を返す）
        raise ActiveRecord::RecordNotFound unless ID_FORMAT.match?(params[:id].to_s)

        # 材料と手順も先にまとめて読む
        recipe = Recipe.includes(:category, :labels, :ingredients, :steps).find(params[:id])

        render json: { success: true, data: RecipeSerializer.detail(recipe), error: nil, meta: nil }
      end
    end
  end
end

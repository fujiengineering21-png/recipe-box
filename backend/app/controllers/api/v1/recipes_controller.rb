module Api
  module V1
    # レシピの API（docs/API設計.md 3章）
    class RecipesController < ApplicationController
      # GET /api/v1/recipes
      # レシピの一覧を、更新が新しい順に返す（R-30）
      def index
        # カテゴリーとラベルを先にまとめて読む。レシピごとに読みに行かない（N+1 を防ぐ）
        # edited_at が同じときも順が変わらないように、番号でも並べる
        recipes = Recipe.includes(:category, :labels).order(edited_at: :desc, id: :desc).to_a

        render json: {
          success: true,
          data: recipes.map { |recipe| recipe_summary(recipe) },
          error: nil,
          meta: { total: recipes.size }
        }
      end

      private

      # 一覧のカードに出すものだけを返す（画面設計.md 3.2）
      def recipe_summary(recipe)
        {
          id: recipe.id,
          name: recipe.name,
          favorite: recipe.favorite,
          # ないときは null。画面で「未分類」と出す
          category: recipe.category && { id: recipe.category.id, name: recipe.category.name },
          labels: recipe.labels.sort_by(&:id).map { |label| { id: label.id, name: label.name, color: label.color } },
          # ないときは null。日付は 2026-12-15 の形
          last_cooked_on: recipe.last_cooked_on&.iso8601
        }
      end
    end
  end
end

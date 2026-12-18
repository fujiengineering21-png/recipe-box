module Api
  module V1
    # レシピの API（docs/API設計.md 3章・4章・5章）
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

      # POST /api/v1/recipes
      # レシピを、材料と手順と一緒に登録する（F-03）
      def create
        attributes = recipe_params
        recipe = Recipe.new(attributes.except(:ingredients, :steps))
        recipe.build_rows(ingredients: attributes.fetch(:ingredients, []), steps: attributes.fetch(:steps, []))

        # レシピ・材料・手順を、1つのまとまり（トランザクション）で保存する
        # どれか1つでも止まったら、全部を保存しない
        # 止まったら RecordInvalid になり、ApplicationController が 422 を返す
        recipe.save!

        created = Recipe.includes(:category, :labels, :ingredients, :steps).find(recipe.id)
        render status: :created, location: api_v1_recipe_url(created),
               json: { success: true, data: RecipeSerializer.detail(created), error: nil, meta: nil }
      end

      private

      # 受け取ってよい項目だけを通す（strong parameters）
      # ★・作った記録・日時・番号・並び順などは、送られても捨てる
      # 文字の項目に並びや入れ子が来たときも捨てる（空として扱われ、料理名なら保存で止まる）
      # recipe の箱そのものがないときは ParameterMissing になり、400 を返す
      def recipe_params
        params.expect(recipe: [ :name, :servings, :url, :memo,
                                { ingredients: [ [ :name, :amount ] ], steps: [ [ :body ] ] } ])
      end
    end
  end
end

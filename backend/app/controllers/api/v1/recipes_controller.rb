module Api
  module V1
    # レシピの API（docs/API設計.md 3章〜7章）
    class RecipesController < ApplicationController
      # 登録と編集の両方で受け取る項目
      # category_id は null で「未分類」（R-10）
      FIELDS = [ :name, :servings, :url, :memo, :impression, :category_id ].freeze
      # 材料と手順の行。行の番号（id）は受け取らない
      # ほかのレシピの行の番号を送られても、さわれないようにするため
      # ラベルは、番号の並び（label_ids）で受け取る（F-11）
      ROWS = { ingredients: [ [ :name, :amount ] ], steps: [ [ :body ] ], label_ids: [] }.freeze
      # 番号の上限。DB の番号（bigint）に入る大きさまで
      MAX_ID = (2**63) - 1
      # 編集のときだけ受け取る項目。作った記録を手で直す（R-33）
      EDIT_ONLY_FIELDS = [ :last_cooked_on, :cooked_count ].freeze
      # 行の項目の名前。形を確かめるときに使う（ensure_body_shapes!）
      ROW_FIELDS = { ingredients: %w[name amount], steps: %w[body] }.freeze

      # 書き込みの前に、材料と手順の行の形を確かめる
      before_action :ensure_body_shapes!, only: [ :create, :update ]

      # GET /api/v1/recipes
      # レシピの一覧を、更新が新しい順に返す（R-30）
      # 検索と絞り込みの条件（q・category・label_ids・fav）で絞る（docs/API設計.md 3.2）
      def index
        search = recipe_search
        # カテゴリーとラベルを先にまとめて読む。レシピごとに読みに行かない（N+1 を防ぐ）
        # edited_at が同じときも順が変わらないように、番号でも並べる
        recipes = search.apply(Recipe.includes(:category, :labels)).order(edited_at: :desc, id: :desc).to_a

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
        # 材料と手順も先にまとめて読む
        recipe = Recipe.includes(:category, :labels, :ingredients, :steps).find(checked_id)

        render json: { success: true, data: RecipeSerializer.detail(recipe), error: nil, meta: nil }
      end

      # POST /api/v1/recipes
      # レシピを、材料と手順と一緒に登録する（F-03）
      def create
        attributes = recipe_params
        recipe = Recipe.new(attributes.except(:ingredients, :steps, :label_ids))
        recipe.build_rows(ingredients: attributes.fetch(:ingredients, []), steps: attributes.fetch(:steps, []))
        recipe.choose_labels(attributes[:label_ids]) if attributes.key?(:label_ids)

        # レシピ・材料・手順・ラベルとの結び付きを、1つのまとまり（トランザクション）で保存する
        # どれか1つでも止まったら、全部を保存しない
        # 止まったら RecordInvalid になり、ApplicationController が 422 を返す
        recipe.save!

        created = Recipe.includes(:category, :labels, :ingredients, :steps).find(recipe.id)
        render status: :created, location: api_v1_recipe_url(created),
               json: { success: true, data: RecipeSerializer.detail(created), error: nil, meta: nil }
      end

      # PATCH /api/v1/recipes/:id
      # レシピを、材料と手順と一緒に直す（F-04）
      def update
        recipe = Recipe.find(checked_id)
        attributes = recipe_params(EDIT_ONLY_FIELDS)

        # 材料・手順・ラベルは、送られたもので全部置き換える。送られていなければ今のまま
        # 止まったら RecordInvalid になり、ApplicationController が 422 を返す
        # そのときは、元の材料と手順も消えずに残る（Recipe#update_with_rows! を見る）
        recipe.update_with_rows!(attributes.except(:ingredients, :steps, :label_ids),
                                 ingredients: attributes[:ingredients], steps: attributes[:steps],
                                 label_ids: attributes[:label_ids])

        updated = Recipe.includes(:category, :labels, :ingredients, :steps).find(recipe.id)
        render json: { success: true, data: RecipeSerializer.detail(updated), error: nil, meta: nil }
      end

      # DELETE /api/v1/recipes/:id
      # レシピを消す（F-05）。行そのものを消す（物理削除。DB設計.md 1章）
      # 材料・手順・ラベルとの結び付きは、DB の外部キー（ON DELETE CASCADE）が一緒に消す（R-14）
      # カテゴリーとラベルそのものは消えない
      # ない番号・消し済みの番号は RecordNotFound になり、ApplicationController が 404 を返す
      def destroy
        recipe = Recipe.find(checked_id)
        recipe.destroy!

        render json: { success: true, data: { id: recipe.id }, error: nil, meta: nil }
      end

      private

      # 住所の条件を読む。形が違えば 400（ApplicationController の render_bad_request）
      # params ではなく query_parameters を使う。住所の条件だけを、送られたままの形で見るため
      def recipe_search
        RecipeSearch.new(request.query_parameters)
      rescue ArgumentError
        raise ActionController::BadRequest
      end

      # 材料と手順は、行（{ "name": … }）の並びで送る決まり（API設計.md 5.2・6.3）
      # 違う形なら、受け取る前に 400 で断る（ApplicationController の render_bad_request）
      # - 並びでない（文字・null・{"0": {…}} の形）：そのままだと 500 になるため
      # - 行が行の形でない（"x"）、項目が文字や数でない（{"a": 1}）：
      #   strong parameters がそっと捨てて空の行になり、編集では材料が全部消えてしまうため
      # 送らなかったときは確かめない（編集では、その行は今のまま）
      # params ではなく、送られたままの JSON を見る
      # Rails は params を作るときに、並びの中の null を取り除く（[null] が [] になる）
      # そのままだと [null] を「空の並び」と取り違えて、材料が全部消えてしまうため
      def ensure_body_shapes!
        body = raw_json
        # 本文が {…} の形でない（[]・null・数・文字）なら 400
        # 確かめないと、下の body["recipe"] が Ruby のエラーになり、500 を返してしまうため
        raise ActionController::BadRequest unless body.is_a?(Hash)

        recipe = body["recipe"]
        return unless recipe.is_a?(Hash)

        ROW_FIELDS.each do |key, fields|
          next unless recipe.key?(key.to_s)

          rows = recipe[key.to_s]
          raise ActionController::BadRequest unless rows.is_a?(Array) && rows.all? { |row| row_shape?(row, fields) }
        end
        ensure_choice_shapes!(recipe)
      end

      # カテゴリーは番号か null、ラベルは番号の並び（API設計.md 5.2）
      # "3" のような文字や、[3, "x"] は 400 で断る
      # strong parameters は、並びの中の数でないものをそっと捨てる
      # そのままだと、選んだつもりのラベルが黙って外れてしまうため
      def ensure_choice_shapes!(recipe)
        if recipe.key?("category_id")
          value = recipe["category_id"]
          raise ActionController::BadRequest unless value.nil? || id_value?(value)
        end
        return unless recipe.key?("label_ids")

        ids = recipe["label_ids"]
        raise ActionController::BadRequest unless ids.is_a?(Array) && ids.all? { |id| id_value?(id) }
      end

      # 1以上で、DB の番号に入る大きさの整数
      def id_value?(value)
        value.is_a?(Integer) && value.between?(1, MAX_ID)
      end

      # 行は { "name": … } の形で、項目は文字・数・null のどれか
      def row_shape?(row, fields)
        row.is_a?(Hash) && fields.all? { |field| [ NilClass, String, Integer, Float ].any? { |type| row[field].is_a?(type) } }
      end

      # 受け取ってよい項目だけを通す（strong parameters）
      # ★・日時・番号・並び順などは、送られても捨てる。作った記録は、編集のときだけ通す
      # 文字の項目に並びや入れ子が来たときも捨てる（空として扱われ、料理名なら保存で止まる）
      # recipe の箱そのものがないときは ParameterMissing になり、400 を返す
      def recipe_params(extra_fields = [])
        params.expect(recipe: [ *FIELDS, *extra_fields, ROWS ])
      end
    end
  end
end

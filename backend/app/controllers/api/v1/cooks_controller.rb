module Api
  module V1
    # 「作った」と、その取り消し（docs/API設計.md 11章。F-30・F-31・R-31・R-32）
    # どちらも、最後に作った日（last_cooked_on）と作った回数（cooked_count）の2つの列だけを変える
    # - 並び順の日時（edited_at）は変えない（R-30）。updated_at は変える（DB設計.md 6章）
    # - ほかの項目の確かめ（料理名など）はしない
    #   決まりができる前に保存した古いレシピでも、「作った」を押せるようにするため（★と同じ）
    class CooksController < ApplicationController
      # POST /api/v1/recipes/:id/cook
      # 本文は {}（空の箱）。今日の日付は、Rails が日本時間で決める（ブラウザの時計は信じない）
      # 返事には、押したあとの値と、押す前の値（previous）を入れる。取り消しで使うため
      def create
        require_object_body

        cooked = Recipe.transaction do
          # 行に鍵をかけて読む（SELECT … FOR UPDATE）
          # すばやく2回押されても、2つ目は1つ目が終わるまで待つ。数え漏れと、押す前の値の食い違いを防ぐ
          # ない番号なら RecordNotFound。ApplicationController が 404 を返す
          recipe = Recipe.lock.select(:id, :last_cooked_on, :cooked_count).find(checked_id)
          next nil if recipe.cooked_count >= Recipe::MAX_COOKED_COUNT

          record_cooked(recipe)
        end
        return render_cook_limit if cooked.nil?

        render json: { success: true, data: cooked, error: nil, meta: nil }
      end

      # POST /api/v1/recipes/:id/cook/undo
      # 本文は { "cooked_on": 押したときの日付, "previous": { "last_cooked_on": …, "cooked_count": … } }
      # （「作った」の返事の last_cooked_on と previous を、そのまま送る）
      # 今も「押したあと」のままのときだけ、押す前の値に戻す
      # 間にほかの画面で変わっていたら、戻さずに 409 を返す。ほかの画面の直しを消さないため
      # 5秒の決まり（R-32）は画面で守る。Rails では時間を見ない
      def undo
        cooked_on, previous = undo_values

        changed = Recipe.where(id: checked_id, cooked_count: previous[:cooked_count] + 1, last_cooked_on: cooked_on)
                        .update_all(cooked_count: previous[:cooked_count], last_cooked_on: previous[:last_cooked_on],
                                    updated_at: Time.current)
        return render json: { success: true, data: { id: params[:id].to_i, **previous }, error: nil, meta: nil } if changed == 1

        # 書いた行が0のとき：レシピがない（404）か、記録がもう変わっている（409）
        raise ActiveRecord::RecordNotFound unless Recipe.exists?(id: params[:id])

        render_error(status: :conflict, code: "conflict", messages: [ I18n.t("api.errors.cook_conflict") ])
      end

      private

      # 回数を1つ増やし、最後に作った日を今日にする。鍵をかけたまま書く
      def record_cooked(recipe)
        today = Date.current
        count = recipe.cooked_count + 1
        Recipe.where(id: recipe.id).update_all(cooked_count: count, last_cooked_on: today, updated_at: Time.current)
        {
          id: recipe.id, last_cooked_on: today, cooked_count: count,
          previous: { last_cooked_on: recipe.last_cooked_on, cooked_count: recipe.cooked_count }
        }
      end

      # 999回のときは、記録しない（R-33 の上限。DB の CHECK と同じ）
      def render_cook_limit
        render_error(status: :unprocessable_content, code: "validation_failed",
                     messages: [ I18n.t("api.errors.cook_limit") ])
      end

      # 本文は JSON の箱（{}）であること。並び・文字・壊れた JSON は 400
      def require_object_body
        raise ActionController::BadRequest unless raw_json.is_a?(Hash)
      end

      # 取り消しの本文を確かめる。形が違えば 400
      # params を使わないのは、"2" を 2 と読み替えてしまうため（★と同じ）
      def undo_values
        body = raw_json
        raise ActionController::BadRequest unless body.is_a?(Hash) && body["previous"].is_a?(Hash)

        cooked_on = date_value(body["cooked_on"])
        count = body["previous"]["cooked_count"]
        last_cooked_on = body["previous"]["last_cooked_on"]
        # 押す前の回数は 0〜998（押したあとが 999 を超えないため）
        raise ActionController::BadRequest unless count.is_a?(Integer) && count.between?(0, Recipe::MAX_COOKED_COUNT - 1)

        last_cooked_on = date_value(last_cooked_on) unless last_cooked_on.nil?
        # 回数が0なら、最後に作った日は空（R-33）。押す前の日は、押した日より前か同じ日
        raise ActionController::BadRequest if count.zero? && !last_cooked_on.nil?
        raise ActionController::BadRequest if last_cooked_on && last_cooked_on > cooked_on

        [ cooked_on, { last_cooked_on: last_cooked_on, cooked_count: count } ]
      end

      # 2026-12-19 の形の、正しい日付。今日より先は受け付けない
      def date_value(value)
        raise ActionController::BadRequest unless value.is_a?(String) && Recipe::DATE_FORMAT.match?(value)

        date = Date.iso8601(value)
        raise ActionController::BadRequest if date > Date.current

        date
      rescue Date::Error
        raise ActionController::BadRequest
      end
    end
  end
end

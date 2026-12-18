module Api
  module V1
    # ★（お気に入り）の付け外し（docs/API設計.md 10章。F-12）
    class FavoritesController < ApplicationController
      # PATCH /api/v1/recipes/:id/favorite
      # 本文は { "favorite": true } か { "favorite": false }
      # 「切り替えて」ではなく、付けたあとの状態を送る。2つの画面で押しても食い違わないため
      def update
        favorite = favorite_value

        # ★の列だけを、1回の書き込みで変える
        # - 並び順の日時（edited_at）は変えない（R-30）。updated_at は変える（DB設計.md 6章）
        # - ほかの項目の確かめ（料理名など）はしない
        #   決まりができる前に保存した古いレシピでも、★を押せるようにするため
        # 書いた行が0なら、ない番号か、もう消されたレシピ。ApplicationController が 404 を返す
        changed = Recipe.where(id: checked_id).update_all(favorite: favorite, updated_at: Time.current)
        raise ActiveRecord::RecordNotFound if changed.zero?

        render json: { success: true, data: { id: params[:id].to_i, favorite: favorite }, error: nil, meta: nil }
      end

      private

      # 送られたままの JSON から、true か false だけを受け取る
      # "true"・1・null・箱がない、などは 400（ApplicationController の render_bad_request）
      # params を使わないのは、"true" や 1 を true と読み替えてしまうため
      def favorite_value
        body = raw_json
        value = body["favorite"] if body.is_a?(Hash)
        raise ActionController::BadRequest unless [ true, false ].include?(value)

        value
      end
    end
  end
end

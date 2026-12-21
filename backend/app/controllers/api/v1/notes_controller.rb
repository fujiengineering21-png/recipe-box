module Api
  module V1
    # メモと感想だけを保存する（docs/API設計.md 13章。#52）
    # 詳細の画面（S-02）の入力欄から呼ぶ。編集の画面の保存（F-04）とは別の入口
    class NotesController < ApplicationController
      # 受け取る項目。どちらか1つだけでも、両方でもよい
      FIELDS = %w[memo impression].freeze

      # PATCH /api/v1/recipes/:id/notes
      # 本文は { "memo": "…" } や { "impression": "…" }。null か空の文字で「空にする」
      def update
        changes = note_changes

        recipe = Recipe.transaction do
          # 押さえてから読む。ほかの保存や削除と、同時に書かないため
          # ない番号・消し済みの番号は RecordNotFound になり、ApplicationController が 404 を返す
          found = Recipe.lock.find(checked_id)
          found.assign_attributes(changes)
          ensure_notes_valid!(found)
          # 中身が今と同じなら、書かずに今の値を返す
          # 書くと並び順の日時が今になり、一覧の先頭に動いてしまうため（時間切れのあとの押し直しなど）
          next found unless found.changed?

          # 書くのは、送られた項目と日時だけ
          # - 並び順の日時（edited_at）を今にする。メモや感想を直すのも「内容を変えた」ため（R-30）
          # - ほかの項目の確かめはしない
          #   決まりができる前に保存した古いレシピでも、メモと感想は書けるようにするため
          now = Time.current
          found.update_columns(found.changes.transform_values(&:last).merge(edited_at: now, updated_at: now))
          found
        end

        render json: {
          success: true,
          data: { id: recipe.id, memo: recipe.memo, impression: recipe.impression,
                  edited_at: recipe.edited_at.in_time_zone.iso8601(3) },
          error: nil, meta: nil
        }
      end

      private

      # 送られたままの JSON から、決めた項目だけを受け取る
      # 次のときは 400（ApplicationController の render_bad_request）
      # - 本文が {…} の形でない・項目が1つもない・決めた項目のほかがある
      # - 値が文字でも null でもない（数・true・並びなど）
      def note_changes
        body = raw_json
        raise ActionController::BadRequest unless body.is_a?(Hash) && body.any?
        raise ActionController::BadRequest unless (body.keys - FIELDS).empty?
        raise ActionController::BadRequest unless body.values.all? { |value| value.nil? || value.is_a?(String) }

        body
      end

      # 送られた項目のエラーだけを見る。ほかの項目のエラーは気にしない（上の「古いレシピ」のため）
      # エラーがあれば RecordInvalid にし、ApplicationController が 422 を返す
      def ensure_notes_valid!(recipe)
        recipe.validate
        (recipe.errors.attribute_names.map(&:to_s) - FIELDS).each { |name| recipe.errors.delete(name.to_sym) }
        raise ActiveRecord::RecordInvalid, recipe if recipe.errors.any?
      end
    end
  end
end

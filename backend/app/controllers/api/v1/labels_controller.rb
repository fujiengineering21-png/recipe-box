module Api
  module V1
    # ラベルの API（docs/API設計.md 9章）
    # 一覧・作る・名前と色を変える・消す。動きは OrganizeActions にまとめてある
    class LabelsController < ApplicationController
      include OrganizeActions

      private

      def organize_model = Label
      def count_table = :recipe_labels

      # 受け取るのは名前と色（6色のどれか。R-12）
      def organize_params
        params.expect(label: [ :name, :color ])
      end

      def organize_hash(label)
        { id: label.id, name: label.name, color: label.color, recipes_count: label.recipes_count }
      end

      def not_found_message
        I18n.t("api.errors.label_not_found")
      end
    end
  end
end

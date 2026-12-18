module Api
  module V1
    # カテゴリーの API（docs/API設計.md 8章）
    # 一覧・作る・名前を変える・消す。動きは OrganizeActions にまとめてある
    class CategoriesController < ApplicationController
      include OrganizeActions

      private

      def organize_model = Category
      def count_table = :recipes

      # 受け取るのは名前だけ
      def organize_params
        params.expect(category: [ :name ])
      end

      def organize_hash(category)
        { id: category.id, name: category.name, recipes_count: category.recipes_count }
      end

      def not_found_message
        I18n.t("api.errors.category_not_found")
      end
    end
  end
end

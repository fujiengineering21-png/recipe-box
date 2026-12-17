# レシピの表（docs/DB設計.md 3.1）
class CreateRecipes < ActiveRecord::Migration[8.1]
  def change
    create_table :recipes do |t|
      # 料理名。1〜50字（R-04）
      t.string :name, limit: 50, null: false
      # 何人分。空か、1〜20（tinyint）
      t.integer :servings, limit: 1
      # 空なら「未分類」（R-10）。カテゴリーを消したら空になる（R-11）
      t.references :category, foreign_key: { on_delete: :nullify }
      # ★。最初は「いいえ」
      t.boolean :favorite, null: false, default: false
      t.string :url, limit: 2000
      t.string :memo, limit: 2000
      # 最後に作った日。空なら「まだ作っていない」（R-41）
      t.date :last_cooked_on
      # 作った回数。0〜999、最初は0（R-33）（smallint）
      t.integer :cooked_count, limit: 2, null: false, default: 0
      # 内容を最後に変えた日時。一覧の並び順に使う（R-30）
      t.datetime :edited_at, null: false
      t.timestamps

      t.check_constraint "servings IS NULL OR servings BETWEEN 1 AND 20",
                         name: "recipes_servings_check"
      t.check_constraint "cooked_count BETWEEN 0 AND 999",
                         name: "recipes_cooked_count_check"
    end
  end
end

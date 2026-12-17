# 材料の表（docs/DB設計.md 3.2）。1行に材料1つ
class CreateIngredients < ActiveRecord::Migration[8.1]
  def change
    create_table :ingredients do |t|
      # レシピを消したら、材料も消える（R-14）
      t.references :recipe, null: false, foreign_key: { on_delete: :cascade }
      # 並び順。0 から始まり、小さいほど上（smallint）
      t.integer :position, limit: 2, null: false
      # 材料の名前。1〜30字
      t.string :name, limit: 30, null: false
      # 分量。空でもよい
      t.string :amount, limit: 20
      t.timestamps
    end
  end
end

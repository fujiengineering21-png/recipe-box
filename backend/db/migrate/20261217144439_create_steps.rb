# 作り方の手順の表（docs/DB設計.md 3.3）。1行に手順1つ
class CreateSteps < ActiveRecord::Migration[8.1]
  def change
    create_table :steps do |t|
      # レシピを消したら、手順も消える（R-14）
      t.references :recipe, null: false, foreign_key: { on_delete: :cascade }
      # 並び順。0 から始まる。画面では +1 して「手順1」と出す（smallint）
      t.integer :position, limit: 2, null: false
      # 手順の文。1〜500字
      t.string :body, limit: 500, null: false
      t.timestamps
    end
  end
end

# レシピとラベルの結び付きの表（docs/DB設計.md 3.6）
# 1行で「このレシピに、このラベルが付いている」を表す
class CreateRecipeLabels < ActiveRecord::Migration[8.1]
  def change
    create_table :recipe_labels do |t|
      # レシピを消したら、結び付きも消える（R-14）
      # 索引は下の (recipe_id, label_id) の組で兼ねるので、ここでは作らない
      t.references :recipe, null: false, index: false, foreign_key: { on_delete: :cascade }
      # ラベルを消したら、結び付きだけが消える（R-12）
      t.references :label, null: false, foreign_key: { on_delete: :cascade }
      t.timestamps

      # 同じレシピに、同じラベルは2回付けられない（DB設計.md 4.2）
      # 表の中に書く。外に書くと、戻すとき（rollback）に
      # 外部キーが使っている索引を先に消そうとして、MySQL に断られる
      t.index [ :recipe_id, :label_id ], unique: true
    end
  end
end

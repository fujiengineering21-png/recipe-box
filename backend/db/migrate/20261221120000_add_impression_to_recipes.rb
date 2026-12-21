# レシピに「感想」の列を足す（docs/DB設計.md 3.1。#52）
# 長さはメモと同じ 2000字まで。空のときは NULL
# 足すだけの migrate にする（公開デモで前の版に戻しても、前の版が動くように。技術スタック.md 6.2）
class AddImpressionToRecipes < ActiveRecord::Migration[8.1]
  def change
    add_column :recipes, :impression, :string, limit: 2000, after: :memo
  end
end

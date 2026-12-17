# ラベルの表（docs/DB設計.md 3.5）
class CreateLabels < ActiveRecord::Migration[8.1]
  def change
    create_table :labels do |t|
      # 1〜20字。色が違っても、同じ名前は2つ作れない（R-13）
      t.string :name, limit: 20, null: false
      # 6色のどれか（DB設計.md 4.4）
      t.string :color, limit: 10, null: false
      t.timestamps

      t.check_constraint "color IN ('green', 'yellow', 'orange', 'red', 'purple', 'blue')",
                         name: "labels_color_check"
      t.index :name, unique: true
    end
  end
end

# カテゴリーの表（docs/DB設計.md 3.4）
class CreateCategories < ActiveRecord::Migration[8.1]
  def change
    create_table :categories do |t|
      # 1〜20字。同じ名前は2つ作れない（R-13）
      t.string :name, limit: 20, null: false
      t.timestamps

      t.index :name, unique: true
    end
  end
end

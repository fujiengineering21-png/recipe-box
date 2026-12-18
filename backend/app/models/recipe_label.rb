# レシピとラベルの結び付き（docs/DB設計.md 3.6）
# 1行で「このレシピに、このラベルが付いている」を表す
class RecipeLabel < ApplicationRecord
  belongs_to :recipe
  belongs_to :label

  # 同じレシピに、同じラベルは2回付けられない（DB設計.md 4.2）
  validates :label_id, uniqueness: { scope: :recipe_id }
end

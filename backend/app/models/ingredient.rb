# 材料（docs/DB設計.md 3.2）。1行に材料1つ
class Ingredient < ApplicationRecord
  belongs_to :recipe

  strips_blank :name, :amount

  # 並び順。0 から始まり、小さいほど上
  validates :position, numericality: { only_integer: true, greater_than_or_equal_to: 0 }
  validates :name, presence: true, length: { maximum: 30 }
  validates :amount, length: { maximum: 20 }
  validate :within_recipe_limit, on: :create

  private

  # 材料だけを足すときも、1つのレシピに50行まで（R-04）
  def within_recipe_limit
    return if recipe.nil? || recipe.ingredients.count < Recipe::MAX_INGREDIENTS

    errors.add(:base, :ingredient_limit, count: Recipe::MAX_INGREDIENTS)
  end
end

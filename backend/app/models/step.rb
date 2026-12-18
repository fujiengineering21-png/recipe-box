# 作り方の手順（docs/DB設計.md 3.3）。1行に手順1つ
class Step < ApplicationRecord
  belongs_to :recipe

  strips_blank :body

  # 並び順。0 から始まる。画面では +1 して「手順1」と出す
  validates :position, numericality: { only_integer: true, greater_than_or_equal_to: 0 }
  validates :body, presence: true, length: { maximum: 500 }
  validate :within_recipe_limit, on: :create

  private

  # 手順だけを足すときも、1つのレシピに30個まで（R-04）
  def within_recipe_limit
    return if recipe.nil? || recipe.steps.count < Recipe::MAX_STEPS

    errors.add(:base, :step_limit, count: Recipe::MAX_STEPS)
  end
end

# ラベル（docs/DB設計.md 3.5）
class Label < ApplicationRecord
  MAX_COUNT = 30
  COLORS = %w[green yellow orange red purple blue].freeze

  # ラベルを消すと、結び付きだけが消える（R-12）
  # この動きは DB の外部キー（ON DELETE CASCADE）が持つ
  has_many :recipe_labels
  has_many :recipes, through: :recipe_labels

  strips_blank :name

  # 色が違っても、同じ名前は作れない（R-13）
  validates :name, presence: true, length: { maximum: 20 }, uniqueness: true
  validates :color, inclusion: { in: COLORS }
  # 絵文字と特別な漢字は使えない（R-09）。どちらも DB が別の字と区別できず、R-13 が誤るため
  rejects_emoji :name, special_kanji: true
  limits_total_count MAX_COUNT, :label_limit
end

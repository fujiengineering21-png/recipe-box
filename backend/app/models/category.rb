# カテゴリー（docs/DB設計.md 3.4）
class Category < ApplicationRecord
  MAX_COUNT = 30

  # カテゴリーを消すと、レシピは「未分類」になる（R-11）
  # この動きは DB の外部キー（ON DELETE SET NULL）が持つ
  has_many :recipes

  strips_blank :name

  # 大文字と小文字の違いだけでも、同じ名前とみなす（DB の照合順序に従う）
  validates :name, presence: true, length: { maximum: 20 }, uniqueness: true
  # 絵文字と特別な漢字は使えない（R-09）。どちらも DB が別の字と区別できず、R-13 が誤るため
  rejects_emoji :name, special_kanji: true
  limits_total_count MAX_COUNT, :category_limit
end

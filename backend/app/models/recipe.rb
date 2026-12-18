# レシピ（docs/DB設計.md 3.1）
class Recipe < ApplicationRecord
  MAX_COUNT = 500
  MAX_INGREDIENTS = 50
  MAX_STEPS = 30
  # http:// か https:// で始まるものだけ（R-05）
  URL_FORMAT = %r{\Ahttps?://\S+\z}i

  # 空なら「未分類」（R-10）
  belongs_to :category, optional: true

  # レシピを消すと、材料・手順・結び付きも消える（R-14）
  # この動きは DB の外部キー（ON DELETE CASCADE）が持つ
  # autosave：材料・手順のエラーを、レシピのエラーとして項目ごとに受け取る
  # index_errors：エラーに「何行目か」を付ける（例：ingredients[1].name）
  # 画面で、誤りのある行のすぐ下に理由を出すため（画面設計.md 3.4）
  has_many :ingredients, -> { order(:position) }, inverse_of: :recipe, autosave: true, index_errors: true
  has_many :steps, -> { order(:position) }, inverse_of: :recipe, autosave: true, index_errors: true
  has_many :recipe_labels
  has_many :labels, through: :recipe_labels

  strips_blank :name, :url, :memo

  before_validation :clear_last_cooked_on_if_never_cooked
  before_validation :set_edited_at, on: :create

  validates :name, presence: true, length: { maximum: 50 }
  # 範囲は「以上」「以下」に分けて書く。in: 1..20 だと、エラーの文に「1..20」と出て読みにくい
  validates :servings, numericality: { only_integer: true, greater_than_or_equal_to: 1, less_than_or_equal_to: 20 },
                       allow_nil: true
  validates :favorite, inclusion: { in: [ true, false ] }
  validates :url, length: { maximum: 2000 }, format: { with: URL_FORMAT, message: :invalid_url },
                  allow_nil: true
  validates :memo, length: { maximum: 2000 }
  validates :cooked_count, numericality: { only_integer: true, greater_than_or_equal_to: 0, less_than_or_equal_to: 999 }
  validate :last_cooked_on_not_in_future
  validate :within_child_limits
  limits_total_count MAX_COUNT, :recipe_limit

  # 送られた材料と手順の行から、保存する行を作る（F-06・F-07・R-03）
  # - 並び順（position）は、送られた順に 0, 1, 2… と付ける。外から来た番号は使わない
  # - 名前も分量も空の材料の行と、空の手順の行は捨てる
  # - 分量だけの材料の行は残す。名前が空なので、保存のときに止まる
  # - 作るのは「上限 + 1」行まで。上限を超えたことは、保存のときの確かめ（R-04）で止まる
  #   100万行のような大量の行が送られても、全部を作らないため
  def build_rows(ingredients:, steps:)
    ingredients.reject { |row| blank_text?(row[:name]) && blank_text?(row[:amount]) }
               .first(MAX_INGREDIENTS + 1)
               .each_with_index do |row, index|
                 self.ingredients.build(position: index, name: row[:name], amount: row[:amount])
               end
    steps.reject { |row| blank_text?(row[:body]) }
         .first(MAX_STEPS + 1)
         .each_with_index { |row, index| self.steps.build(position: index, body: row[:body]) }
    self
  end

  private

  # 空・空白だけ（全角も）なら true（R-02）
  def blank_text?(value)
    STRIP_BLANK.call(value.to_s).nil?
  end

  # 回数が0なら、最後に作った日も空にする（R-33）
  def clear_last_cooked_on_if_never_cooked
    self.last_cooked_on = nil if cooked_count == 0
  end

  # 登録のときに、並び順に使う日時を入れる（R-30）
  # 編集画面で「保存」したときに変えるのは、イシュー #12 で入れる
  def set_edited_at
    self.edited_at ||= Time.current
  end

  # 最後に作った日は、今日（日本時間）より先にしない（R-33・R-41）
  def last_cooked_on_not_in_future
    return if last_cooked_on.nil? || last_cooked_on <= Date.current

    errors.add(:last_cooked_on, :in_future)
  end

  # 材料は50行まで、手順は30個まで（R-04）
  def within_child_limits
    if ingredients.reject(&:marked_for_destruction?).size > MAX_INGREDIENTS
      errors.add(:base, :ingredient_limit, count: MAX_INGREDIENTS)
    end
    if steps.reject(&:marked_for_destruction?).size > MAX_STEPS
      errors.add(:base, :step_limit, count: MAX_STEPS)
    end
  end
end

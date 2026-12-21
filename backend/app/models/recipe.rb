# レシピ（docs/DB設計.md 3.1）
class Recipe < ApplicationRecord
  MAX_COUNT = 500
  MAX_INGREDIENTS = 50
  MAX_STEPS = 30
  # http:// か https:// で始まるものだけ（R-05）
  URL_FORMAT = %r{\Ahttps?://\S+\z}i
  # 作った回数の上限（R-33・DB の CHECK と同じ）。「作った」でも、これより増やさない
  MAX_COOKED_COUNT = 999
  # 最後に作った日の形（R-33）
  DATE_FORMAT = /\A\d{4}-\d{2}-\d{2}\z/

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

  strips_blank :name, :url, :memo, :impression

  before_validation :clear_last_cooked_on_if_never_cooked
  before_validation :set_edited_at, on: :create

  validates :name, presence: true, length: { maximum: 50 }
  # 料理名に絵文字は使えない（R-09）。特別な漢字（𩸽 など）は、料理名では使えるようにする
  rejects_emoji :name
  # 範囲は「以上」「以下」に分けて書く。in: 1..20 だと、エラーの文に「1..20」と出て読みにくい
  validates :servings, numericality: { only_integer: true, greater_than_or_equal_to: 1, less_than_or_equal_to: 20 },
                       allow_nil: true
  validates :favorite, inclusion: { in: [ true, false ] }
  validates :url, length: { maximum: 2000 }, format: { with: URL_FORMAT, message: :invalid_url },
                  allow_nil: true
  validates :memo, length: { maximum: 2000 }
  # 感想（#52）。メモと同じ長さまで
  validates :impression, length: { maximum: 2000 }
  validates :cooked_count, numericality: { only_integer: true, greater_than_or_equal_to: 0, less_than_or_equal_to: MAX_COOKED_COUNT }
  validate :last_cooked_on_is_date
  validate :last_cooked_on_not_in_future
  validate :within_child_limits
  validate :chosen_category_exists
  validate :chosen_labels_exist
  limits_total_count MAX_COUNT, :recipe_limit

  # 送られた材料と手順の行から、保存する行を作る（F-06・F-07・R-03）
  # - 並び順（position）は、送られた順に 0, 1, 2… と付ける。外から来た番号は使わない
  # - 名前も分量も空の材料の行と、空の手順の行は捨てる
  # - 分量だけの材料の行は残す。名前が空なので、保存のときに止まる
  # - 作るのは「上限 + 1」行まで。上限を超えたことは、保存のときの確かめ（R-04）で止まる
  #   100万行のような大量の行が送られても、全部を作らないため
  def build_rows(ingredients:, steps:)
    build_ingredient_rows(ingredients)
    build_step_rows(steps)
    self
  end

  # 編集画面の「保存」（F-04）
  # 項目を直し、材料と手順は、送られた行で全部置き換える
  # - ingredients・steps が nil（送られていない）なら、その行は今のまま
  # - 置き換えは「今の行を消してから、送られた行を作る」
  #   全部を1つのまとまり（トランザクション）で行う。保存が止まったら、消した行も元に戻る
  # - 先に消すのは、次の2つのため
  #   - 行のエラーの番号（ingredients[1]）を、送られた行の順に合わせる
  #   - 材料50行のレシピを置き換えるときに、古い行と合わせて「50行まで」で止まらない
  # - 並び順の日時（edited_at）を今にする（R-30）。★や「作った」では、これを呼ばない
  def update_with_rows!(attributes, ingredients: nil, steps: nil, label_ids: nil)
    transaction do
      # まず、このレシピの行を押さえる（ほかの保存や削除を、終わるまで待たせる）
      # 押さえる前に消されていたら RecordNotFound になり、404 を返す
      # lock! は DB から読み直すので、項目を入れるより前に呼ぶ
      lock!
      assign_attributes(attributes)
      self.edited_at = Time.current
      unless ingredients.nil?
        Ingredient.where(recipe_id: id).delete_all
        self.ingredients.reset
        build_ingredient_rows(ingredients)
      end
      unless steps.nil?
        Step.where(recipe_id: id).delete_all
        self.steps.reset
        build_step_rows(steps)
      end
      # ラベルも、送られていなければ今のまま（送られた [] は「全部外す」）
      choose_labels(label_ids) unless label_ids.nil?
      save!
    end
  end

  # 選んだラベルを付ける（F-11）。番号の並びで受け取る
  # - 同じ番号が2回あれば、1つにまとめる
  # - 選べるのは30個まで（ラベルは30個までしか作れないため）
  # - ない番号があれば、付けずに覚えておき、保存の確かめで止める（chosen_labels_exist）
  #   黙って外すと、選んだつもりのラベルが消えてしまうため
  # 保存済みのレシピでは、ここで結び付きが書き変わる。呼ぶ側の transaction の中で使うこと
  # （update_with_rows! の中。保存が止まれば、結び付きも元に戻る）
  def choose_labels(ids)
    ids = ids.uniq
    @label_choice_error = nil
    if ids.size > Label::MAX_COUNT
      @label_choice_error = :label_choice_limit
      return self
    end

    found = Label.where(id: ids).to_a
    if found.size == ids.size
      self.labels = found
    else
      @label_choice_error = :labels_gone
    end
    self
  end

  private

  # 選んだカテゴリーが、もうない（ほかの画面で消された）なら止める
  # 確かめないと、DB の外部キーが断って 500 になるため
  def chosen_category_exists
    return unless will_save_change_to_category_id? && category_id.present? && category.nil?

    errors.add(:category_id, :category_gone)
  end

  def chosen_labels_exist
    return if @label_choice_error.nil?

    errors.add(:label_ids, @label_choice_error, count: Label::MAX_COUNT)
  end

  def build_ingredient_rows(rows)
    rows.reject { |row| blank_text?(row[:name]) && blank_text?(row[:amount]) }
        .first(MAX_INGREDIENTS + 1)
        .each_with_index do |row, index|
          ingredients.build(position: index, name: row[:name], amount: row[:amount])
        end
  end

  def build_step_rows(rows)
    rows.reject { |row| blank_text?(row[:body]) }
        .first(MAX_STEPS + 1)
        .each_with_index { |row, index| steps.build(position: index, body: row[:body]) }
  end

  # 空・空白だけ（全角も）なら true（R-02）
  def blank_text?(value)
    STRIP_BLANK.call(value.to_s).nil?
  end

  # 回数が0なら、最後に作った日も空にする（R-33）
  # 確かめより前に動くので、回数0と一緒に送られた日付は、形が違っていても捨てて空にする
  # 「回数0なら日付は空」が決まりなので、日付の誤りで止めるより、空にするほうを選んだ
  def clear_last_cooked_on_if_never_cooked
    self.last_cooked_on = nil if cooked_count == 0
  end

  # 登録のときに、並び順に使う日時を入れる（R-30）
  # 編集画面で「保存」したときは、update_with_rows! が変える
  def set_edited_at
    self.edited_at ||= Time.current
  end

  # 最後に作った日は、2026-12-18 の形の、本当にある日付だけ（R-33）
  # Rails は日付にできない文字（"abc"・"2026-02-30"）を、黙って「空」にする
  # そのままだと、誤った入力で、最後に作った日が消えてしまうため止める
  def last_cooked_on_is_date
    raw = last_cooked_on_before_type_cast
    return if raw.nil? || raw.is_a?(Date) || raw == ""
    return if raw.is_a?(String) && DATE_FORMAT.match?(raw) && !last_cooked_on.nil?

    errors.add(:last_cooked_on, :invalid_date)
  end

  # 最後に作った日は、今日（日本時間）より先にしない（R-33・R-41）
  # 日付でないもの（数の 20261201 など）は比べない。last_cooked_on_is_date が止める
  def last_cooked_on_not_in_future
    return if !last_cooked_on.is_a?(Date) || last_cooked_on <= Date.current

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

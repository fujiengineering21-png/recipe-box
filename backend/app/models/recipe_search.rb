# 一覧の検索と絞り込みの条件（docs/API設計.md 3.2。F-20〜F-23・R-20・R-21）
# 住所の条件（クエリ文字列）を確かめて、レシピの絞り方にする
# 形が違う条件は ArgumentError。コントローラーが 400 にする
class RecipeSearch
  # 料理名と同じ長さまで（R-01）
  MAX_QUERY_LENGTH = 50
  # 番号の形と上限（ApplicationController と同じ）
  ID_FORMAT = /\A[1-9]\d*\z/
  MAX_ID = (2**63) - 1
  # 前後の空白。全角の空白（U+3000）も含む
  EDGE_SPACES = /\A[[:space:]]+|[[:space:]]+\z/
  UNCATEGORIZED = "none"

  attr_reader :query, :category, :label_ids, :favorite_only

  # params：送られたままのクエリ文字列（request.query_parameters）
  def initialize(params)
    @query = read_query(params["q"])
    @category = read_category(params["category"])
    @label_ids = read_label_ids(params["label_ids"])
    @favorite_only = read_favorite(params["fav"])
  end

  # 絞り込んだレシピ。全部の条件に当てはまるものだけ（R-21）
  def apply(scope)
    scope = by_name(scope)
    scope = by_category(scope)
    scope = by_labels(scope)
    favorite_only ? scope.where(favorite: true) : scope
  end

  private

  # 料理名の一部（部分一致。R-20）
  # 比べ方は DB の照合順序（utf8mb4_general_ci）に任せる
  # - 英字の大文字と小文字は同じ
  # - ひらがなとカタカナは別
  # % と _ は、LIKE の特別な字にならないよう、ふつうの字として探す
  def by_name(scope)
    return scope if query.nil?

    scope.where("recipes.name LIKE ?", "%#{Recipe.sanitize_sql_like(query)}%")
  end

  # カテゴリーは1つ。"none" は未分類（R-10）
  def by_category(scope)
    return scope if category.nil?

    scope.where(category_id: category == UNCATEGORIZED ? nil : category)
  end

  # 選んだラベルが全部付いているレシピだけ（F-22）
  # 結び付きの表で、選んだラベルの数だけ行があるレシピを探す
  def by_labels(scope)
    return scope if label_ids.empty?

    matched = RecipeLabel.where(label_id: label_ids)
                         .group(:recipe_id)
                         .having("COUNT(DISTINCT recipe_labels.label_id) = ?", label_ids.size)
                         .select(:recipe_id)
    scope.where(id: matched)
  end

  # 空なら条件なし。前後の空白を取り除き、50文字まで
  def read_query(value)
    return nil if value.nil?
    raise ArgumentError unless value.is_a?(String)

    text = value.gsub(EDGE_SPACES, "")
    raise ArgumentError if text.length > MAX_QUERY_LENGTH

    text.empty? ? nil : text
  end

  def read_category(value)
    return nil if value.nil? || value == ""
    raise ArgumentError unless value.is_a?(String)
    return UNCATEGORIZED if value == UNCATEGORIZED

    read_id(value)
  end

  # "1,4" の形。同じ番号は1つにまとめる。ラベルの上限（30個）より多いと止める
  def read_label_ids(value)
    return [] if value.nil? || value == ""
    raise ArgumentError unless value.is_a?(String)

    ids = value.split(",", -1).map { |part| read_id(part) }.uniq
    raise ArgumentError if ids.size > Label::MAX_COUNT

    ids
  end

  # "1" だけを ★だけ とする
  def read_favorite(value)
    return false if value.nil? || value == ""
    raise ArgumentError unless value == "1"

    true
  end

  def read_id(value)
    raise ArgumentError unless value.is_a?(String) && ID_FORMAT.match?(value)

    id = value.to_i
    raise ArgumentError if id > MAX_ID

    id
  end
end

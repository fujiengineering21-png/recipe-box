# レシピを、API で返す形（ハッシュ）に組み立てる（docs/API設計.md 3章・4章）
# 一覧と詳細で同じ項目を同じ形で返すために、組み立てをここにまとめる
module RecipeSerializer
  module_function

  # 一覧のカードに出すものだけを返す（画面設計.md 3.2）
  # カテゴリーとラベルは、呼ぶ側が includes で先に読んでおくこと（N+1 を防ぐ）
  def summary(recipe)
    {
      id: recipe.id,
      name: recipe.name,
      favorite: recipe.favorite,
      # ないときは null。画面で「未分類」と出す
      category: recipe.category && { id: recipe.category.id, name: recipe.category.name },
      labels: labels(recipe),
      # ないときは null。日付は 2026-12-15 の形
      last_cooked_on: recipe.last_cooked_on&.iso8601
    }
  end

  # 詳細の画面に出すものを全部返す（画面設計.md 3.3）
  # 材料と手順も、呼ぶ側が includes で先に読んでおくこと
  def detail(recipe)
    summary(recipe).merge(
      servings: recipe.servings,
      url: recipe.url,
      memo: recipe.memo,
      impression: recipe.impression,
      cooked_count: recipe.cooked_count,
      # 日本時間で返す（R-41）
      edited_at: recipe.edited_at.in_time_zone.iso8601(3),
      # 並び順はモデルの has_many の order(:position) のとおり
      ingredients: recipe.ingredients.map { |ingredient| ingredient_hash(ingredient) },
      steps: recipe.steps.map { |step| { id: step.id, position: step.position, body: step.body } }
    )
  end

  # ラベルは番号の小さい順。includes で読んだものを Ruby の側で並べる（表をもう一度読まない）
  def labels(recipe)
    recipe.labels.sort_by(&:id).map { |label| { id: label.id, name: label.name, color: label.color } }
  end

  def ingredient_hash(ingredient)
    { id: ingredient.id, position: ingredient.position, name: ingredient.name, amount: ingredient.amount }
  end
end

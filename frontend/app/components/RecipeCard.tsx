import Link from "next/link";
import { formatDate } from "@/lib/format";
import type { RecipeSummary } from "@/lib/recipes";

interface RecipeCardProps {
  recipe: RecipeSummary;
}

// レシピ1件のカード（画面設計.md 3.2「カードに出すもの」）
// カードのどこを押しても、詳細（S-02）へ移る
export function RecipeCard({ recipe }: RecipeCardProps) {
  return (
    <article className="card">
      <Link className="card__link" href={`/recipes/${recipe.id}`}>
        <h2 className="card__title">{recipe.name}</h2>
        {/* カテゴリーがないときは「未分類」（R-10） */}
        <p className="card__category">{recipe.category?.name ?? "未分類"}</p>
        {recipe.labels.length > 0 && (
          <ul className="chip-list" aria-label="ラベル">
            {recipe.labels.map((label) => (
              <li key={label.id} className={`chip chip--${label.color}`}>
                {label.name}
              </li>
            ))}
          </ul>
        )}
        <p className="card__cooked">
          {recipe.lastCookedOn ? `最後に作った日：${formatDate(recipe.lastCookedOn)}` : "まだ作っていません"}
        </p>
      </Link>
      {/* ★は見せるだけ。押して付け外しするのは、あとのイシューで作る */}
      <span className="star" role="img" aria-label={recipe.favorite ? "お気に入り" : "お気に入りではない"}>
        {recipe.favorite ? "★" : "☆"}
      </span>
    </article>
  );
}

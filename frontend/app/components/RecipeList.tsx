import { connection } from "next/server";
import { fetchRecipes, type RecipeList as RecipeListData } from "@/lib/recipes";
import { RecipeCard } from "./RecipeCard";

// レシピの一覧（S-01 の件数とカードの部分）
// サーバーの側で API を呼んで、できあがった画面をブラウザに送る
export async function RecipeList() {
  // 「この部分は、開くたびに作り直す」と Next.js に伝える
  // これがないと、組み立て（build）のときの一覧が固まって、DB の変化が画面に出ない
  await connection();

  let list: RecipeListData;
  try {
    list = await fetchRecipes();
  } catch (error: unknown) {
    // 理由はサーバーの記録に残し、画面には日本語で知らせる（R-08）
    console.error("レシピの一覧を読み込めませんでした", error);
    return (
      <div className="empty" role="alert">
        <p>レシピを読み込めませんでした</p>
        <p className="muted">しばらくしてから、もう一度開いてください</p>
      </div>
    );
  }

  if (list.total === 0) {
    return (
      <div className="empty">
        <p>まだレシピがありません</p>
      </div>
    );
  }

  return (
    <>
      <p className="result-count">{list.total}件</p>
      <div className="card-grid">
        {list.recipes.map((recipe) => (
          <RecipeCard key={recipe.id} recipe={recipe} />
        ))}
      </div>
    </>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { getRecipeForPage } from "@/lib/recipeDetailCache";
import { RecipeDetail } from "../../components/RecipeDetail";

const SITE_TITLE = "Recipe Box（レシピボックス）";

// タブの題名に、料理名を入れる（画面設計.md 3.3。#29）
// 例：「肉じゃが｜Recipe Box（レシピボックス）」
// 読み込めない・時間切れ・ないときは、ふつうの題名のまま（知らせは画面の中身が出す）
export async function generateMetadata({ params }: PageProps<"/recipes/[id]">): Promise<Metadata> {
  const { id } = await params;
  try {
    const recipe = await getRecipeForPage(id);
    if (recipe !== null) return { title: `${recipe.name}｜${SITE_TITLE}` };
  } catch {
    // 理由は、同じ読み込みを使う RecipeDetail がサーバーの記録に残す
  }
  return { title: SITE_TITLE };
}

// S-02 レシピ詳細（住所：/recipes/12 など）
// 住所の番号（params）は、Suspense の中の RecipeDetail で読む
// 外で読むと、番号が届くまで画面全体が止まってしまうため
export default function RecipePage({ params }: PageProps<"/recipes/[id]">) {
  return (
    <main className="page">
      {/* 毎回 API から取るので、届くまでは「読み込み中…」を出す */}
      <Suspense fallback={<p className="result-count">読み込み中…</p>}>
        <RecipeDetail params={params} />
      </Suspense>
    </main>
  );
}

import { Suspense } from "react";
import { RecipeDetail } from "../../components/RecipeDetail";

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

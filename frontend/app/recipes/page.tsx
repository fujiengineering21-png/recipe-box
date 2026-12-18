import { Suspense } from "react";
import { RecipeList } from "../components/RecipeList";

// S-01 レシピ一覧（住所：/recipes。画面設計.md 1.1）
// 今は一覧を出すだけ。検索・絞り込み・登録は、あとのイシューで作る
export default function RecipesPage() {
  return (
    <main className="page">
      <div className="page-head">
        <h1 className="page-title">レシピ</h1>
      </div>
      {/* 一覧は毎回 API から取るので、届くまでは「読み込み中…」を出す */}
      <Suspense fallback={<p className="result-count">読み込み中…</p>}>
        <RecipeList />
      </Suspense>
    </main>
  );
}

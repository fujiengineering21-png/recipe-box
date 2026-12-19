import Link from "next/link";
import { Suspense } from "react";
import { RecipeList } from "../components/RecipeList";

// S-01 レシピ一覧（住所：/recipes。画面設計.md 1.1）
// 検索・絞り込みの条件は住所に入れる（例：/recipes?q=カレー&label=1&fav=1。Q36）
export default function RecipesPage({ searchParams }: PageProps<"/recipes">) {
  return (
    <main className="page">
      <div className="page-head">
        <h1 className="page-title">レシピ</h1>
        {/* 入力の画面（S-03）へ（F-03） */}
        <Link className="button button--primary" href="/recipes/new">
          ＋レシピを登録
        </Link>
      </div>
      {/* 一覧は毎回 API から取るので、届くまでは「読み込み中…」を出す */}
      <Suspense fallback={<p className="result-count">読み込み中…</p>}>
        <RecipeList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

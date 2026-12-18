import type { Metadata } from "next";
import { Suspense } from "react";
import { RecipeNew } from "../../components/RecipeNew";

export const metadata: Metadata = {
  title: "レシピを登録｜Recipe Box（レシピボックス）",
};

// S-03 レシピ入力（登録）（住所：/recipes/new）
// /recipes/[id] より、決まった名前の new が先に選ばれる
export default function NewRecipePage() {
  return (
    <main className="page">
      {/* 選べるカテゴリーとラベルを毎回 API から取るので、届くまでは「読み込み中…」を出す */}
      <Suspense fallback={<p className="result-count">読み込み中…</p>}>
        <RecipeNew />
      </Suspense>
    </main>
  );
}

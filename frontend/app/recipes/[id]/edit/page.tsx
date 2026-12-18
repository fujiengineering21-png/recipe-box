import type { Metadata } from "next";
import { Suspense } from "react";
import { RecipeEdit } from "../../../components/RecipeEdit";

export const metadata: Metadata = {
  title: "レシピを編集｜Recipe Box（レシピボックス）",
};

// S-03 レシピ入力（編集）（住所：/recipes/12/edit など。画面設計.md 3.4）
// 住所の番号（params）は、Suspense の中の RecipeEdit で読む
// 外で読むと、番号が届くまで画面全体が止まってしまうため
export default function EditRecipePage({ params }: PageProps<"/recipes/[id]/edit">) {
  return (
    <main className="page">
      {/* 毎回 API から取るので、届くまでは「読み込み中…」を出す */}
      <Suspense fallback={<p className="result-count">読み込み中…</p>}>
        <RecipeEdit params={params} />
      </Suspense>
    </main>
  );
}

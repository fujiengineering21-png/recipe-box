import type { Metadata } from "next";
import { Suspense } from "react";
import { OrganizeLists } from "../components/OrganizeLists";

export const metadata: Metadata = {
  title: "整理｜Recipe Box（レシピボックス）",
};

// S-05 整理（住所：/organize。画面設計.md 3.6）
// カテゴリーとラベルを、作る・名前を変える・消す
export default function OrganizePage() {
  return (
    <main className="page">
      <h1 className="page-title">整理</h1>
      {/* 毎回 API から取るので、届くまでは「読み込み中…」を出す */}
      <Suspense fallback={<p className="result-count">読み込み中…</p>}>
        <OrganizeLists />
      </Suspense>
    </main>
  );
}

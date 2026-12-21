"use client";

import { useListPath } from "@/lib/listMemory";
import { GuardedLink } from "./LeaveGuard";

interface ListBackLinkProps {
  recipeId: string; // 開いている詳細のレシピの番号（住所の番号のまま）
}

// 詳細（S-02）の「← 一覧に戻る」（画面設計.md 3.3）
// 一覧でこのレシピのカードを押して来たときは、そのときの条件の一覧へ。ほかは条件なしの一覧へ
// メモや感想を直している途中なら、移る前に確認を出す（GuardedLink。R-06）
export function ListBackLink({ recipeId }: ListBackLinkProps) {
  return (
    <GuardedLink className="back-link" href={useListPath(recipeId)}>
      ← 一覧に戻る
    </GuardedLink>
  );
}

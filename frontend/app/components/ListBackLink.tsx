"use client";

import Link from "next/link";
import { useListPath } from "@/lib/listMemory";

// 詳細（S-02）の「← 一覧に戻る」（画面設計.md 3.3）
// 一覧から来たときは、そのときの条件の一覧へ。住所を直接開いたときは、条件なしの一覧へ
export function ListBackLink() {
  return (
    <Link className="back-link" href={useListPath()}>
      ← 一覧に戻る
    </Link>
  );
}

"use client";

import { useSyncExternalStore } from "react";

// 詳細の「← 一覧に戻る」の戻り先を、そのタブの中で覚えておく（#36 の Q3）
// 一覧でカードを押して詳細へ来たときだけ、そのときの条件の一覧へ戻す（画面設計.md 3.3）
// - 一覧 →（カード）→ 詳細：その条件の一覧へ
//   - そのあと編集して保存し、同じレシピの詳細に戻ったときも同じ
// - ほかの道で来た詳細（登録の直後など）：条件なしの一覧へ
//   - 例：「カレー」で探したあとにサラダを登録し、カレーの一覧に戻ると、サラダが見えないため
// - 住所を直接開いた・新しいタブ・再読み込み：ページが読み込み直され、何も覚えていない
//
// sessionStorage ではなく、ページの中の変数に覚える
// （sessionStorage だと、同じタブで住所を直接打ったときにも、前の条件が残ってしまう）

const LIST_PATH = "/recipes";

let currentListPath = LIST_PATH; // いま開いている（最後に開いた）一覧の住所
let returnPath = LIST_PATH; // カードを押したときの一覧の住所
let returnRecipeId: string | null = null; // そのとき押したカードのレシピの番号
const listeners = new Set<() => void>();

// 一覧を開くたびに呼ぶ。住所は filtersToPath で作ったもの（/recipes で始まる）
export function rememberListPath(path: string): void {
  if (path.startsWith(LIST_PATH)) currentListPath = path;
}

// 一覧でカードを押したときに呼ぶ。そのレシピの詳細から、今の一覧へ戻れるようにする
export function rememberOpenedRecipe(recipeId: string): void {
  returnPath = currentListPath;
  returnRecipeId = recipeId;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// そのレシピの詳細から戻る一覧の住所。サーバーで作るときと、読み込んだ直後は、条件なしの一覧
export function useListPath(recipeId: string): string {
  return useSyncExternalStore(
    subscribe,
    () => (returnRecipeId === recipeId ? returnPath : LIST_PATH),
    () => LIST_PATH,
  );
}

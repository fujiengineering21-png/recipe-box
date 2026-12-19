"use client";

import { useSyncExternalStore } from "react";

// 最後に見ていた一覧の住所（条件つき）を、そのタブの中で覚えておく（#36 の Q3）
// 詳細の「← 一覧に戻る」は、ここに覚えた一覧へ戻る（画面設計.md 3.3）
//
// sessionStorage ではなく、ページの中の変数に覚える
// - 一覧から詳細へ移ったとき：覚えている → その条件の一覧へ戻る
// - 住所を直接開いた・新しいタブ・再読み込み：ページが読み込み直され、覚えていない → 条件なしの一覧へ
//   （sessionStorage だと、同じタブで住所を直接打ったときにも、前の条件が残ってしまう）

const LIST_PATH = "/recipes";

let lastListPath = LIST_PATH;
const listeners = new Set<() => void>();

// 一覧を開くたびに呼ぶ。住所は filtersToPath で作ったもの（/recipes で始まる）
export function rememberListPath(path: string): void {
  if (!path.startsWith(LIST_PATH) || path === lastListPath) return;
  lastListPath = path;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// 覚えている一覧の住所。サーバーで作るときと、読み込んだ直後は、条件なしの一覧
export function useListPath(): string {
  return useSyncExternalStore(
    subscribe,
    () => lastListPath,
    () => LIST_PATH,
  );
}

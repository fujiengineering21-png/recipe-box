"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

interface ReloadButtonProps {
  small?: boolean; // 一覧の絞り込みの中など、狭い所に置くとき
}

// 読み込みに失敗したときの「もう一度読み込む」（画面設計.md 3.1）
// サーバーで画面を作り直す（router.refresh）。打った文字など、ブラウザの中の入力は消えない
// 読み込みには10秒の時間切れがある（API設計.md 1.5）ので、「読み込み中…」のまま止まらない
// 読めたらふつうの画面に変わり、また失敗したら同じ知らせとこのボタンに戻る
export function ReloadButton({ small = false }: ReloadButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function reload() {
    // 読み込んでいる間は、もう一度押しても受け付けない
    if (isPending) return;
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      className={`button button--primary${small ? " button--small" : ""}`}
      // フォーカスを保つため disabled にせず、見た目だけ押せない形にする（「作った」と同じ）
      aria-disabled={isPending}
      onClick={reload}
    >
      {isPending ? "読み込み中…" : "もう一度読み込む"}
    </button>
  );
}

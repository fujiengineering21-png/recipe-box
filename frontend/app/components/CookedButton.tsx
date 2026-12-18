"use client";

import { useRef, useTransition } from "react";
import type { CookUndo } from "@/lib/cook";
import { cook, undoCook } from "../recipes/cookActions";
import { useToast } from "./Toast";

// Server Action まで届かなかったとき（Next.js のサーバーが止まっているなど）の文
const SEND_ERROR_MESSAGE = "記録できませんでした。もう一度押してください";
const UNDO_SEND_ERROR_MESSAGE = "取り消せませんでした。編集の画面で直してください";

interface CookedButtonProps {
  id: number;
}

// 詳細の画面の「作った」ボタン（F-30・F-31。画面設計.md 3.3・3.10）
// - 押すと、最後に作った日が今日になり、回数が1つ増える（今日は Rails が日本時間で決める）
//   返事が来たら画面を作り直すので、日付と回数がすぐ変わる
// - 知らせの帯（S-09）に「記録しました」と「取り消す」を5秒出す
// - 「取り消す」を押すと、押す前の日付と回数に戻る
// 先回りして画面の数を変えないのは、「今日」をブラウザの時計で決めないため
export function CookedButton({ id }: CookedButtonProps) {
  const showToast = useToast();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [isPending, startTransition] = useTransition();
  // 送っている間は true。描き直しを待たずにすぐ変わるので、すばやい連打も止められる
  // （ボタンを disabled にしないのは、押した直後にキーボードのフォーカスが外れてしまうため）
  const sendingRef = useRef(false);

  function handleCook() {
    if (sendingRef.current) return;
    sendingRef.current = true;
    startTransition(async () => {
      try {
        const result = await cook(String(id));
        if (result.ok) {
          showToast("記録しました", { label: "取り消す", onAction: () => handleUndo(result.undo) });
        } else {
          showToast(result.message);
        }
      } catch (error: unknown) {
        console.error("「作った」を記録できませんでした", error);
        showToast(SEND_ERROR_MESSAGE);
      } finally {
        sendingRef.current = false;
      }
    });
  }

  function handleUndo(undo: CookUndo) {
    // 「取り消す」を押すと帯が消えるので、フォーカスを「作った」に戻す
    buttonRef.current?.focus();
    // 取り消している間も、「作った」は受け付けない（どちらの結果か、分からなくなるため）
    sendingRef.current = true;
    startTransition(async () => {
      try {
        const result = await undoCook(String(id), undo);
        showToast(result.message);
      } catch (error: unknown) {
        console.error("「作った」を取り消せませんでした", error);
        showToast(UNDO_SEND_ERROR_MESSAGE);
      } finally {
        sendingRef.current = false;
      }
    });
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      className="button button--primary"
      aria-disabled={isPending}
      onClick={handleCook}
    >
      {isPending ? "送っています…" : "作った"}
    </button>
  );
}

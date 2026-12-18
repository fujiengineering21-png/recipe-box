"use client";

import { useRef, useState, useTransition } from "react";
import type { CookUndo } from "@/lib/cook";
import { cook, undoCook } from "../recipes/cookActions";
import { useToast, useToastControls } from "./Toast";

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
// - 同じ間だけ、「作った」の右にも「取り消す」を出す（帯と同じ働き）
//   帯はページのいちばん最後にあるので、キーボードでは遠い。右のボタンなら Tab 1回で届く
//   右のボタンにフォーカスかマウスがある間も、帯の5秒を数えない
// - 「取り消す」を押すと、押す前の日付と回数に戻る
// 先回りして画面の数を変えないのは、「今日」をブラウザの時計で決めないため
export function CookedButton({ id }: CookedButtonProps) {
  const showToast = useToast();
  const { close: closeToast, hold } = useToastControls();
  const buttonRef = useRef<HTMLButtonElement>(null);
  // 今取り消せる分。帯が出ている間だけ持つ（帯が閉じたら null にする）
  const [undo, setUndo] = useState<CookUndo | null>(null);
  const [isPending, startTransition] = useTransition();
  // 「作った」か「取り消す」を送っている間は true。どちらかが終わるまで、もう片方も受け付けない
  // 描き直しを待たずにすぐ変わるので、すばやい連打も止められる
  // （ボタンを disabled にしないのは、押した直後にキーボードのフォーカスが外れてしまうため）
  const sendingRef = useRef(false);

  function handleCook() {
    if (sendingRef.current) return;
    sendingRef.current = true;
    // 前に押した分の「取り消す」を、先に消す
    // 残すと、2回目を送っている間に1回目を取り消せてしまい、どちらの結果か分からなくなるため
    closeToast();
    startTransition(async () => {
      try {
        const result = await cook(String(id));
        if (result.ok) {
          showToast("記録しました", {
            label: "取り消す",
            onAction: () => handleUndo(result.undo),
            onClose: () => setUndo(null),
          });
          setUndo(result.undo);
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

  function handleUndo(target: CookUndo) {
    // 「作った」を送っている間は、取り消さない（上で帯を消すので、ふつうは起きない）
    if (sendingRef.current) return;
    sendingRef.current = true;
    // 帯と右の「取り消す」を消す（右のボタンから押したときも、帯を閉じる）
    closeToast();
    // 押したボタンが消えるので、フォーカスを「作った」に戻す
    buttonRef.current?.focus();
    startTransition(async () => {
      try {
        const result = await undoCook(String(id), target);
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
    <>
      <button
        ref={buttonRef}
        type="button"
        className="button button--primary"
        aria-disabled={isPending}
        onClick={handleCook}
      >
        {isPending ? "送っています…" : "作った"}
      </button>
      {undo && (
        <button
          type="button"
          className="button"
          aria-label="「作った」を取り消す"
          onClick={() => handleUndo(undo)}
          onFocus={() => hold(true)}
          onBlur={() => hold(false)}
          onMouseEnter={() => hold(true)}
          onMouseLeave={() => hold(false)}
        >
          取り消す
        </button>
      )}
    </>
  );
}

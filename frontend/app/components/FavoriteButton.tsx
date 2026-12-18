"use client";

import { useOptimistic, useRef, useTransition } from "react";
import { setFavorite } from "../recipes/favoriteActions";
import { useToast } from "./Toast";

// Server Action まで届かなかったとき（Next.js のサーバーが止まっているなど）の文
const SEND_ERROR_MESSAGE = "★を保存できませんでした。もう一度押してください";

interface FavoriteButtonProps {
  id: number;
  name: string; // 料理名。読み上げで、どのレシピの★かを伝える
  favorite: boolean; // サーバーが保存している今の値
  large?: boolean; // 詳細の画面では、見出しの横に大きく出す
}

// ★（お気に入り）の付け外しのボタン（F-12。画面設計.md 3.2・3.3）
// 一覧のカードと、詳細の画面で使う。押すとすぐ保存する（「保存」ボタンはいらない）
// - 押した瞬間に★を変える。保存できたら、画面を作り直した値がそのまま残る
// - 失敗したら、★は押す前の状態に戻り、知らせの帯（S-09）に理由を出す
// - 読み上げには、名前「（料理名）をお気に入り」と、付いているか（aria-pressed）を伝える
//   料理名を入れないと、一覧では同じ名前のボタンが並び、どのレシピの★か分からないため
export function FavoriteButton({ id, name, favorite, large = false }: FavoriteButtonProps) {
  const showToast = useToast();
  // 画面に出す値。送っている間だけ、押したあとの値になる。終わるとサーバーの値に戻る
  const [shown, setShown] = useOptimistic(favorite);
  const [, startTransition] = useTransition();
  // 送っている間は true。描き直しを待たずにすぐ変わるので、すばやい連打も止められる
  const sendingRef = useRef(false);

  function toggle() {
    if (sendingRef.current) return;
    sendingRef.current = true;
    const next = !shown;
    startTransition(async () => {
      setShown(next);
      try {
        const result = await setFavorite(String(id), next);
        if (!result.ok) showToast(result.message);
      } catch (error: unknown) {
        console.error("★を保存できませんでした", error);
        showToast(SEND_ERROR_MESSAGE);
      } finally {
        sendingRef.current = false;
      }
    });
  }

  return (
    <button
      type="button"
      className={large ? "star star--large" : "star"}
      aria-label={`${name}をお気に入り`}
      aria-pressed={shown}
      title={shown ? "★を外す" : "★を付ける"}
      onClick={toggle}
    >
      <span aria-hidden="true">{shown ? "★" : "☆"}</span>
    </button>
  );
}

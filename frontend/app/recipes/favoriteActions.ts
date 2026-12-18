"use server";

import { refresh } from "next/cache";
import { saveFavorite } from "@/lib/favorite";
import { isRecipeId } from "@/lib/recipes";

// ★の付け外し（Server Action。Next.js のサーバーの側で動く。F-12）
// 一覧のカード（S-01）と詳細（S-02）から呼ぶ
// 画面から呼ばれるが、だれでも直接呼べる入口でもある。届いたものは信用しない（2段目の関所）

export type FavoriteResult = { ok: true; favorite: boolean } | { ok: false; message: string };

const INVALID_MESSAGE = "送られたデータの形が正しくありません";
const GONE_MESSAGE = "このレシピは、もう削除されています";
const FAILED_MESSAGE = "★を保存できませんでした。もう一度押してください";

// ★を付ける（true）か外す（false）
// Rails まで届いたら、今の画面を作り直す（refresh）。★が、保存した値と同じになるようにするため
// もうなかったときも作り直す。一覧からはカードが消え、詳細は「見つかりません」になる
export async function setFavorite(id: unknown, favorite: unknown): Promise<FavoriteResult> {
  if (!isRecipeId(id) || typeof favorite !== "boolean") return { ok: false, message: INVALID_MESSAGE };

  try {
    const outcome = await saveFavorite(id, favorite);
    refresh();
    if (outcome.kind === "gone") return { ok: false, message: GONE_MESSAGE };
    return { ok: true, favorite: outcome.favorite };
  } catch (error: unknown) {
    // 理由はサーバーの記録に残し、画面には日本語で知らせる（R-08）
    // 届いたかどうか分からないので作り直さない。★は押す前の状態に戻る
    console.error(`レシピ（${id}）の★を保存できませんでした`, error);
    return { ok: false, message: FAILED_MESSAGE };
  }
}

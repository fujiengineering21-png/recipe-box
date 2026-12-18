"use server";

import { deleteRecipe, isRecipeId } from "@/lib/recipes";

// 消した結果。画面は ok なら一覧へ移る。gone（もうない）のときも一覧へ移る
export type RemoveRecipeResult = { ok: true } | { ok: false; gone: boolean; message: string };

// 消したかどうか分からないときの文。2回目を押しても害はないが、先に一覧で確かめてもらう
const DELETE_FAILED_MESSAGE = "うまく送れませんでした。削除されていることもあるので、一覧で確かめてください";

// レシピを消す（Server Action。Next.js のサーバーの側で動く。F-05）
// 画面から呼ばれるが、だれでも直接呼べる入口でもある。届いたものは信用しない
export async function removeRecipe(id: unknown): Promise<RemoveRecipeResult> {
  // 番号の形を確かめる（2段目の関所）
  if (!isRecipeId(id)) {
    return { ok: false, gone: false, message: "送られたデータの形が正しくありません" };
  }

  try {
    const outcome = await deleteRecipe(id);
    if (outcome === "gone") {
      return { ok: false, gone: true, message: "このレシピは、もう削除されています" };
    }
    return { ok: true };
  } catch (error: unknown) {
    // 理由はサーバーの記録に残し、画面には日本語で知らせる
    console.error(`レシピ（${id}）を削除できませんでした`, error);
    return { ok: false, gone: false, message: DELETE_FAILED_MESSAGE };
  }
}

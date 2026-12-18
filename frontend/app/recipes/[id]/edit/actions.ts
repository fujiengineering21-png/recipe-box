"use server";

import { parseRecipeEditInput, SEND_FAILED_MESSAGE } from "@/lib/recipeInput";
import { isRecipeId, updateRecipe, type SaveRecipeResult } from "@/lib/recipes";

const INVALID_MESSAGE = "送られたデータの形が正しくありません";

// レシピを直す（Server Action。Next.js のサーバーの側で動く）
// 画面から呼ばれるが、だれでも直接呼べる入口でもある。届いたものは信用しない
// 保存できたら、レシピの番号を返す。画面がそのレシピの詳細に戻る（R-07）
// 止められたら、その理由を返す。画面は入力を残したまま、理由を出す（R-08）
export async function saveRecipeEdit(id: unknown, input: unknown): Promise<SaveRecipeResult> {
  // 2段目の関所：番号と、決めた形と上限に合うかを確かめ、決めた項目だけを取り出す
  const recipe = parseRecipeEditInput(input);
  if (!isRecipeId(id) || recipe === null) {
    return { ok: false, messages: [INVALID_MESSAGE], details: {} };
  }

  try {
    return await updateRecipe(id, recipe);
  } catch (error: unknown) {
    // 理由はサーバーの記録に残し、画面には日本語で知らせる
    // 時間切れなどでは、保存が済んでいることもある
    console.error(`レシピ（${id}）を直せませんでした`, error);
    return { ok: false, messages: [SEND_FAILED_MESSAGE], details: {} };
  }
}

"use server";

import { parseRecipeInput, SEND_FAILED_MESSAGE } from "@/lib/recipeInput";
import { createRecipe, type CreateRecipeResult } from "@/lib/recipes";

// レシピを登録する（Server Action。Next.js のサーバーの側で動く）
// 画面から呼ばれるが、だれでも直接呼べる入口でもある。届いたものは信用しない
// 保存できたら、新しいレシピの番号を返す。画面が入力を消してから、詳細に移る（R-07）
// 止められたら、その理由を返す。画面は入力を残したまま、理由を出す（R-08）
export async function saveNewRecipe(input: unknown): Promise<CreateRecipeResult> {
  // 2段目の関所：決めた形と上限に合うかを確かめ、決めた項目だけを取り出す
  const recipe = parseRecipeInput(input);
  if (recipe === null) {
    return { ok: false, messages: ["送られたデータの形が正しくありません"], details: {} };
  }

  try {
    return await createRecipe(recipe);
  } catch (error: unknown) {
    // 理由はサーバーの記録に残し、画面には日本語で知らせる
    // 時間切れなどでは、保存が済んでいることもある。2つ作らないよう、先に一覧で確かめてもらう
    console.error("レシピを登録できませんでした", error);
    return { ok: false, messages: [SEND_FAILED_MESSAGE], details: {} };
  }
}

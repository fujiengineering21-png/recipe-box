"use server";

import { refresh } from "next/cache";
import { isNoteField, saveNote } from "@/lib/notes";
import { charLength, RECIPE_LIMITS } from "@/lib/recipeInput";
import { isRecipeId } from "@/lib/recipes";

// メモと感想の保存（Server Action。Next.js のサーバーの側で動く。#52）
// 詳細の画面（S-02）の入力欄から呼ぶ
// 画面から呼ばれるが、だれでも直接呼べる入口でもある。届いたものは信用しない（2段目の関所）

export type NoteResult = { ok: true } | { ok: false; message: string };

const INVALID_MESSAGE = "送られたデータの形が正しくありません";
const GONE_MESSAGE = "このレシピは、もう削除されています";
const FAILED_MESSAGE = "保存できませんでした。もう一度押してください";
const UNKNOWN_MESSAGE = "時間がかかったため、保存できたか分かりません。画面を読み込み直して確かめてください";

// メモ（memo）か感想（impression）を、1つ保存する。空の文字は「空にする」
// Rails まで届いたら、今の画面を作り直す（refresh）
// - もうなかったときも作り直す。詳細は「見つかりません」（S-10）になる
// - 時間切れのときも作り直す。保存されたかもしれないので、本当の値を見せるため
export async function saveRecipeNote(id: unknown, field: unknown, value: unknown): Promise<NoteResult> {
  if (!isRecipeId(id) || !isNoteField(field) || typeof value !== "string") {
    return { ok: false, message: INVALID_MESSAGE };
  }
  // 上限はメモも感想も同じ2000字（R-04）。絵文字も1字と数える
  if (charLength(value) > RECIPE_LIMITS[field]) return { ok: false, message: INVALID_MESSAGE };

  try {
    const outcome = await saveNote(id, field, value);
    if (outcome.kind === "invalid") return { ok: false, message: outcome.messages.join("。") };
    refresh();
    if (outcome.kind === "gone") return { ok: false, message: GONE_MESSAGE };
    if (outcome.kind === "unknown") return { ok: false, message: UNKNOWN_MESSAGE };
    return { ok: true };
  } catch (error: unknown) {
    // 理由はサーバーの記録に残し、画面には日本語で知らせる（R-08）
    // つながらない・思ってもいない返事のときは、保存されていない。入力は画面に残る
    console.error(`レシピ（${id}）の${field}を保存できませんでした`, error);
    return { ok: false, message: FAILED_MESSAGE };
  }
}

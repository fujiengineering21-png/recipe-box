"use server";

import { refresh } from "next/cache";
import { isCookUndo, recordCooked, undoCooked, type CookUndo } from "@/lib/cook";
import { isRecipeId } from "@/lib/recipes";

// 「作った」と、その取り消し（Server Action。Next.js のサーバーの側で動く。F-30・F-31）
// 詳細の画面（S-02）から呼ぶ
// 画面から呼ばれるが、だれでも直接呼べる入口でもある。届いたものは信用しない（2段目の関所）

export type CookResult = { ok: true; undo: CookUndo } | { ok: false; message: string };
export type UndoResult = { ok: boolean; message: string };

const INVALID_MESSAGE = "送られたデータの形が正しくありません";
const GONE_MESSAGE = "このレシピは、もう削除されています";
const LIMIT_MESSAGE = "作った回数は999回までです";
const COOK_FAILED_MESSAGE = "記録できませんでした。もう一度押してください";
// 時間切れ・途中で切れたときの文。どちらも、Rails が記録を終えているかもしれない
const COOK_UNKNOWN_MESSAGE = "うまく届かず、記録できたか分かりません。画面の作った回数を確かめてください";
const UNDONE_MESSAGE = "取り消しました";
const CONFLICT_MESSAGE = "ほかの画面で記録が変わったため、取り消せませんでした。編集の画面で直してください";
const UNDO_FAILED_MESSAGE = "取り消せませんでした。編集の画面で直してください";
const UNDO_UNKNOWN_MESSAGE = "うまく届かず、取り消せたか分かりません。画面の作った回数を確かめてください";

// 「作った」を記録する
// Rails まで届いたら、今の画面を作り直す（refresh）。日付と回数が、記録した値になる
// - もうなかったときも作り直す。詳細は「見つかりません」（S-10）になる
// - 時間切れ・途中で切れたときも作り直す。記録されたかもしれないので、本当の回数を見せるため
export async function cook(id: unknown): Promise<CookResult> {
  if (!isRecipeId(id)) return { ok: false, message: INVALID_MESSAGE };

  try {
    const outcome = await recordCooked(id);
    refresh();
    if (outcome.kind === "saved") return { ok: true, undo: outcome.undo };
    if (outcome.kind === "limit") return { ok: false, message: LIMIT_MESSAGE };
    if (outcome.kind === "gone") return { ok: false, message: GONE_MESSAGE };
    return { ok: false, message: COOK_UNKNOWN_MESSAGE };
  } catch (error: unknown) {
    // 理由はサーバーの記録に残し、画面には日本語で知らせる（R-08）
    // ここに来るのは、記録されていないと言い切れるときだけ（lib/cook.ts）
    // - Rails に届く前に断られた（Rails が止まっているなど）
    // - Rails が失敗を返した（書き込みは取り消されている）
    // 届いたか分からないとき（途中で切れたなど）は、unknown として上で扱う
    // 作り直さない（Rails が止まっていると、詳細の読み込みも失敗するため。★と同じ）
    console.error(`レシピ（${id}）の「作った」を記録できませんでした`, error);
    return { ok: false, message: COOK_FAILED_MESSAGE };
  }
}

// 「作った」を取り消す。結果は、どれも知らせの帯（S-09）に出す文で返す
// 取り消せなかったときは、編集の画面で直してもらう（5秒を過ぎたときと同じ。F-31）
export async function undoCook(id: unknown, undo: unknown): Promise<UndoResult> {
  if (!isRecipeId(id) || !isCookUndo(undo)) return { ok: false, message: INVALID_MESSAGE };

  try {
    const outcome = await undoCooked(id, undo);
    refresh();
    if (outcome.kind === "undone") return { ok: true, message: UNDONE_MESSAGE };
    if (outcome.kind === "conflict") return { ok: false, message: CONFLICT_MESSAGE };
    if (outcome.kind === "gone") return { ok: false, message: GONE_MESSAGE };
    return { ok: false, message: UNDO_UNKNOWN_MESSAGE };
  } catch (error: unknown) {
    console.error(`レシピ（${id}）の「作った」を取り消せませんでした`, error);
    return { ok: false, message: UNDO_FAILED_MESSAGE };
  }
}

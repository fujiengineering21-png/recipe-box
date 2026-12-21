import { apiBaseUrl, isRecipeId, readValidationErrors, SAVE_TIMEOUT_MS } from "./recipes";

// メモと感想だけを保存する（docs/API設計.md 13章。#52）
// 詳細の画面（S-02）の入力欄から使う。編集の画面（S-03）の保存とは別の入口

// 詳細の画面で書ける項目
export const NOTE_FIELDS = ["memo", "impression"] as const;
export type NoteField = (typeof NOTE_FIELDS)[number];

export function isNoteField(value: unknown): value is NoteField {
  return typeof value === "string" && (NOTE_FIELDS as readonly string[]).includes(value);
}

// 保存したあとのメモと感想。null は「書いていない」
export interface SavedNotes {
  memo: string | null;
  impression: string | null;
}

// 送った結果
// - saved：保存できた。値は Rails が保存したもの（前後の空白を取ったあと）
// - invalid：決まりに合わず、止められた（2000字を超えたなど）。messages は Rails の文
// - gone：レシピがもうない（ほかの画面で消された）
// - unknown：時間切れ。返事を待つのをやめただけで、Rails は保存を終えているかもしれない
export type NotesOutcome =
  | { kind: "saved"; notes: SavedNotes }
  | { kind: "invalid"; messages: string[] }
  | { kind: "gone" }
  | { kind: "unknown" };

// fetch を時間切れ（AbortSignal.timeout）で止めたときのエラーか
function isTimeout(error: unknown): boolean {
  return error instanceof Error && error.name === "TimeoutError";
}

function isTextOrNull(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

// 返ってきた JSON の形を確かめる（届いたものは信用しない）
function readSavedNotes(value: unknown): SavedNotes | null {
  if (typeof value !== "object" || value === null) return null;
  const json = value as { success?: unknown; data?: unknown };
  if (json.success !== true || typeof json.data !== "object" || json.data === null) return null;
  const { memo, impression } = json.data as { memo?: unknown; impression?: unknown };
  if (!isTextOrNull(memo) || !isTextOrNull(impression)) return null;
  return { memo, impression };
}

// メモか感想を保存する。空の文字は「空にする」
// 時間切れは unknown を返す。つながらない・思ってもいない返事は、エラーにする（保存されていない）
export async function saveNote(id: string, field: NoteField, value: string): Promise<NotesOutcome> {
  if (!isRecipeId(id)) throw new Error("レシピの番号の形が正しくありません");

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl()}/api/v1/recipes/${id}/notes`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ [field]: value }),
      cache: "no-store",
      signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
    });
  } catch (error: unknown) {
    if (isTimeout(error)) return { kind: "unknown" };
    throw error;
  }
  if (response.status === 404) return { kind: "gone" };

  const json: unknown = await response.json().catch(() => null);
  if (response.status === 422) {
    const errors = readValidationErrors(json);
    if (errors === null) throw new Error("メモと感想の失敗の形が、API設計.md と違います");
    return { kind: "invalid", messages: errors.messages };
  }
  if (response.status !== 200) throw new Error(`メモと感想を保存できませんでした（HTTP ${response.status}）`);

  const notes = readSavedNotes(json);
  if (notes === null) throw new Error("メモと感想の返事の形が正しくありません");
  return { kind: "saved", notes };
}

import { apiBaseUrl, isRecipeId, SAVE_TIMEOUT_MS } from "./recipes";

// 「作った」と、その取り消し（docs/API設計.md 11章。F-30・F-31）

// 作った記録。最後に作った日（2026-12-19 の形。null は「まだ作っていない」）と回数
export interface CookedRecord {
  lastCookedOn: string | null;
  cookedCount: number;
}

// 取り消しに要るもの。「作った」の返事から作り、そのまま取り消しで送り返す
export interface CookUndo {
  cookedOn: string; // 押したときの日付（Rails が決めた今日）
  previous: CookedRecord; // 押す前の記録
}

// 「作った」の結果
// - saved：記録できた
// - limit：999回なので、記録しなかった
// - gone：レシピがもうない（ほかの画面で消された）
// - unknown：時間切れ。返事を待つのをやめただけで、Rails は記録を終えているかもしれない
export type CookOutcome =
  | { kind: "saved"; undo: CookUndo }
  | { kind: "limit" }
  | { kind: "gone" }
  | { kind: "unknown" };

// 取り消しの結果。conflict は、ほかの画面で記録が変わっていたので、戻さなかった
export type UndoOutcome = { kind: "undone" } | { kind: "conflict" } | { kind: "gone" } | { kind: "unknown" };

const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;
const MAX_COOKED_COUNT = 999;

// fetch を時間切れ（AbortSignal.timeout）で止めたときのエラーか
function isTimeout(error: unknown): boolean {
  return error instanceof Error && error.name === "TimeoutError";
}

function isDateText(value: unknown): value is string {
  return typeof value === "string" && DATE_FORMAT.test(value);
}

// 押す前の記録として正しい形か。回数は 0〜998（押したあとが 999 を超えないため）
// 回数が0なら、最後に作った日は空（R-33）
export function isPreviousRecord(value: unknown): value is CookedRecord {
  if (typeof value !== "object" || value === null) return false;
  const record = value as { lastCookedOn?: unknown; cookedCount?: unknown };
  const count = record.cookedCount;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 0 || count >= MAX_COOKED_COUNT) return false;
  if (record.lastCookedOn === null) return true;
  return count > 0 && isDateText(record.lastCookedOn);
}

// 取り消しに要るものとして正しい形か（画面から届いたものは信用しない）
export function isCookUndo(value: unknown): value is CookUndo {
  if (typeof value !== "object" || value === null) return false;
  const undo = value as { cookedOn?: unknown; previous?: unknown };
  return isDateText(undo.cookedOn) && isPreviousRecord(undo.previous);
}

interface CookJson {
  data: {
    last_cooked_on: string;
    previous: { last_cooked_on: string | null; cooked_count: number };
  };
}

// 「作った」の返事の形を確かめる
function readCookUndo(value: unknown): CookUndo | null {
  if (typeof value !== "object" || value === null) return null;
  const json = value as { success?: unknown; data?: unknown };
  if (json.success !== true || typeof json.data !== "object" || json.data === null) return null;
  const data = json.data as Partial<CookJson["data"]>;
  if (typeof data.previous !== "object" || data.previous === null) return null;
  const undo = {
    cookedOn: data.last_cooked_on,
    previous: { lastCookedOn: data.previous.last_cooked_on, cookedCount: data.previous.cooked_count },
  };
  return isCookUndo(undo) ? undo : null;
}

// JSON を POST する。時間切れは null を返す。つながらないときは、エラーをそのまま投げる
async function postJson(path: string, body: unknown): Promise<Response | null> {
  try {
    return await fetch(`${apiBaseUrl()}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
    });
  } catch (error: unknown) {
    if (isTimeout(error)) return null;
    throw error;
  }
}

// 「作った」を記録する。今日の日付は Rails が日本時間で決める
// つながらない・思ってもいない返事は、エラーにする（記録されていない）
export async function recordCooked(id: string): Promise<CookOutcome> {
  if (!isRecipeId(id)) throw new Error("レシピの番号の形が正しくありません");

  const response = await postJson(`/api/v1/recipes/${id}/cook`, {});
  if (response === null) return { kind: "unknown" };
  if (response.status === 404) return { kind: "gone" };
  if (response.status === 422) return { kind: "limit" };
  if (response.status !== 200) throw new Error(`「作った」を記録できませんでした（HTTP ${response.status}）`);

  const undo = readCookUndo(await response.json().catch(() => null));
  if (undo === null) throw new Error("「作った」の返事の形が正しくありません");
  return { kind: "saved", undo };
}

// 「作った」を取り消す。押したあとのままのときだけ、押す前の記録に戻る
export async function undoCooked(id: string, undo: CookUndo): Promise<UndoOutcome> {
  if (!isRecipeId(id)) throw new Error("レシピの番号の形が正しくありません");

  const response = await postJson(`/api/v1/recipes/${id}/cook/undo`, {
    cooked_on: undo.cookedOn,
    previous: { last_cooked_on: undo.previous.lastCookedOn, cooked_count: undo.previous.cookedCount },
  });
  if (response === null) return { kind: "unknown" };
  if (response.status === 404) return { kind: "gone" };
  if (response.status === 409) return { kind: "conflict" };
  if (response.status !== 200) throw new Error(`「作った」を取り消せませんでした（HTTP ${response.status}）`);
  return { kind: "undone" };
}

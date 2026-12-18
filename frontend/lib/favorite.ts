import { apiBaseUrl, isRecipeId, SAVE_TIMEOUT_MS } from "./recipes";

// ★（お気に入り）の付け外し（docs/API設計.md 10章。F-12）

// 送った結果
// - saved：保存できた。favorite は Rails が保存した値
// - gone：レシピがもうない（ほかの画面で消された）
// - unknown：時間切れ。返事を待つのをやめただけで、Rails は保存を終えているかもしれない
export type FavoriteOutcome = { kind: "saved"; favorite: boolean } | { kind: "gone" } | { kind: "unknown" };

// fetch を時間切れ（AbortSignal.timeout）で止めたときのエラーか
function isTimeout(error: unknown): boolean {
  return error instanceof Error && error.name === "TimeoutError";
}

interface FavoriteJson {
  success: true;
  data: { id: number; favorite: boolean };
}

// 返ってきた JSON の形を確かめる（届いたものは信用しない）
function isFavoriteJson(value: unknown): value is FavoriteJson {
  if (typeof value !== "object" || value === null) return false;
  const json = value as { success?: unknown; data?: unknown };
  if (json.success !== true || typeof json.data !== "object" || json.data === null) return false;
  return typeof (json.data as { favorite?: unknown }).favorite === "boolean";
}

// ★を付ける（true）か外す（false）。「切り替えて」ではなく、付けたあとの状態を送る
// 時間切れは unknown を返す。つながらない・思ってもいない返事は、エラーにする（保存されていない）
export async function saveFavorite(id: string, favorite: boolean): Promise<FavoriteOutcome> {
  if (!isRecipeId(id)) throw new Error("レシピの番号の形が正しくありません");

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl()}/api/v1/recipes/${id}/favorite`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ favorite }),
      cache: "no-store",
      signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
    });
  } catch (error: unknown) {
    if (isTimeout(error)) return { kind: "unknown" };
    throw error;
  }
  if (response.status === 404) return { kind: "gone" };
  if (response.status !== 200) throw new Error(`★を保存できませんでした（HTTP ${response.status}）`);

  const json: unknown = await response.json().catch(() => null);
  if (!isFavoriteJson(json)) throw new Error("★の返事の形が正しくありません");
  return { kind: "saved", favorite: json.data.favorite };
}

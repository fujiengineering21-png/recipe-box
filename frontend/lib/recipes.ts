// 裏側（Rails）のレシピの API を呼ぶ（docs/API設計.md 3章〜7章）
// Next.js のサーバーの側で呼ぶ。ブラウザから直接 Rails を呼ばないので、CORS の設定はいらない

import type { RecipeEditInput, RecipeInput } from "./recipeInput";
import { filtersToApiQuery, NO_FILTERS, type RecipeFilters } from "./recipeFilters";

// ラベルの6色（DB設計.md 3.5）
export type LabelColor = "green" | "yellow" | "orange" | "red" | "purple" | "blue";

export interface Category {
  id: number;
  name: string;
}

export interface Label {
  id: number;
  name: string;
  color: LabelColor;
}

// 一覧のカードに出すもの（API設計.md 3.3）
export interface RecipeSummary {
  id: number;
  name: string;
  favorite: boolean;
  category: Category | null; // null は「未分類」
  labels: Label[];
  lastCookedOn: string | null; // 2026-12-15 の形。null は「まだ作っていない」
}

export interface RecipeList {
  recipes: RecipeSummary[];
  total: number;
}

export interface Ingredient {
  id: number;
  position: number;
  name: string;
  amount: string | null; // 分量。null は「書いていない」
}

export interface Step {
  id: number;
  position: number;
  body: string;
}

// 詳細の画面に出すもの（API設計.md 4.3）。一覧の項目に足す
export interface RecipeDetail extends RecipeSummary {
  servings: number | null;
  url: string | null;
  memo: string | null;
  impression: string | null; // 感想（#52）。null は「書いていない」
  cookedCount: number;
  editedAt: string;
  ingredients: Ingredient[]; // position の小さい順
  steps: Step[]; // position の小さい順
}

// API が返す形（API設計.md 1.2）。名前は Rails のまま（snake_case）
interface RecipeSummaryJson {
  id: number;
  name: string;
  favorite: boolean;
  category: Category | null;
  labels: Label[];
  last_cooked_on: string | null;
}

interface RecipeDetailJson extends RecipeSummaryJson {
  servings: number | null;
  url: string | null;
  memo: string | null;
  impression: string | null;
  cooked_count: number;
  edited_at: string;
  ingredients: Ingredient[];
  steps: Step[];
}

interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: unknown;
  meta: { total: number } | null;
}

// 番号として受け付ける形。1以上の数字だけ（API設計.md 4.2 と同じ）
const RECIPE_ID_FORMAT = /^[1-9]\d*$/;

export function isRecipeId(value: unknown): value is string {
  return typeof value === "string" && RECIPE_ID_FORMAT.test(value);
}

export function apiBaseUrl(): string {
  const url = process.env.API_BASE_URL;
  if (!url) {
    throw new Error("API_BASE_URL が設定されていません（frontend/.env.example を見てください）");
  }
  return url;
}

// 届いた JSON が、決めた形になっているかを確かめる。外から来たものはそのまま信じない
function isRecipeListJson(value: unknown): value is ApiResponse<RecipeSummaryJson[]> {
  if (typeof value !== "object" || value === null) return false;
  const body = value as Partial<ApiResponse<RecipeSummaryJson[]>>;
  return body.success === true && Array.isArray(body.data) && typeof body.meta?.total === "number";
}

function isRecipeDetailJson(value: unknown): value is ApiResponse<RecipeDetailJson> {
  if (typeof value !== "object" || value === null) return false;
  const body = value as Partial<ApiResponse<Partial<RecipeDetailJson>>>;
  const data = body.data;
  return (
    body.success === true &&
    typeof data === "object" &&
    data !== null &&
    typeof data.id === "number" &&
    typeof data.name === "string" &&
    Array.isArray(data.labels) &&
    Array.isArray(data.ingredients) &&
    Array.isArray(data.steps)
  );
}

function toRecipeSummary(json: RecipeSummaryJson): RecipeSummary {
  return {
    id: json.id,
    name: json.name,
    favorite: json.favorite,
    category: json.category,
    labels: json.labels,
    lastCookedOn: json.last_cooked_on,
  };
}

function toRecipeDetail(json: RecipeDetailJson): RecipeDetail {
  return {
    ...toRecipeSummary(json),
    servings: json.servings,
    url: json.url,
    memo: json.memo,
    // 感想の列を足す前の Rails から届いたときも、空として扱う
    impression: json.impression ?? null,
    cookedCount: json.cooked_count,
    editedAt: json.edited_at,
    ingredients: json.ingredients,
    steps: json.steps,
  };
}

// レシピの一覧を取る。毎回、最新を取りに行く（キャッシュしない）
// 条件（検索・絞り込み）は Rails が DB で絞る（API設計.md 3.2。#36 の Q1）
// つながらない・時間切れ・形が違うなど、失敗はエラーにする
export async function fetchRecipes(filters: RecipeFilters = NO_FILTERS): Promise<RecipeList> {
  const response = await fetch(`${apiBaseUrl()}/api/v1/recipes${filtersToApiQuery(filters)}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(LOAD_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`レシピの一覧を取れませんでした（HTTP ${response.status}）`);
  }

  const body: unknown = await response.json();
  if (!isRecipeListJson(body) || body.data === null || body.meta === null) {
    throw new Error("レシピの一覧の形が、API設計.md と違います");
  }

  return { recipes: body.data.map(toRecipeSummary), total: body.meta.total };
}

// レシピを1件取る。ないときは null（画面は S-10 を出す）
// つながらない・時間切れ・形が違うなど、ほかの失敗はエラーにする
export async function fetchRecipe(id: string): Promise<RecipeDetail | null> {
  // 形の違う番号は、API を呼ばずに「ない」にする（住所に変な文字を混ぜて送らないため）
  if (!RECIPE_ID_FORMAT.test(id)) return null;

  const response = await fetch(`${apiBaseUrl()}/api/v1/recipes/${id}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(LOAD_TIMEOUT_MS),
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`レシピを取れませんでした（HTTP ${response.status}）`);
  }

  const body: unknown = await response.json();
  if (!isRecipeDetailJson(body) || body.data === null) {
    throw new Error("レシピの詳細の形が、API設計.md と違います");
  }

  return toRecipeDetail(body.data);
}

// http:// か https:// で始まる住所だけを、リンクにしてよい（R-05）
// javascript: などで始まる住所を、押せるリンクにしないため
export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

// 登録・編集が止められたときの理由（API設計.md 1.3）。カテゴリーとラベルの API でも使う
// details のキーは項目の名前。材料と手順は、送った並びの何番目か（例：ingredients[1].name）
export interface RecipeErrors {
  messages: string[];
  details: Record<string, string[]>;
}

// 保存の結果。できたらレシピの番号、止められたらその理由
export type SaveRecipeResult = { ok: true; id: number } | ({ ok: false } & RecipeErrors);

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

// 422 のときの error を読む。形が違えば null
export function readValidationErrors(value: unknown): RecipeErrors | null {
  if (typeof value !== "object" || value === null) return null;
  const error = (value as { error?: unknown }).error;
  if (typeof error !== "object" || error === null) return null;
  const { messages, details } = error as { messages?: unknown; details?: unknown };
  if (!isStringList(messages)) return null;
  if (typeof details !== "object" || details === null) return null;

  const detailEntries = Object.entries(details);
  if (!detailEntries.every(([, list]) => isStringList(list))) return null;
  return { messages, details: Object.fromEntries(detailEntries) as Record<string, string[]> };
}

// 編集の保存で、レシピが見つからなかったときの文
const RECIPE_GONE_MESSAGE = "このレシピは見つかりません。削除された可能性があります";

// 保存の返事を待つ長さの上限（ミリ秒）。返事がないまま「保存中…」で止まらないようにする
export const SAVE_TIMEOUT_MS = 10_000;

// 読み込みの返事を待つ長さの上限（ミリ秒）。返事がないまま「読み込み中…」で止まらないようにする
// 保存と同じ10秒（API設計.md 1.5）
// 読み込みは何も変えないので、時間切れも「読み込めませんでした」と同じに扱う
export const LOAD_TIMEOUT_MS = 10_000;

// 保存できたときの返事から、レシピの番号を取り出す。取れなければ null
// 保存はもう済んでいるので、番号のほかの形が違っていても成功として扱う
// （失敗と出すと、もう一度押されて同じレシピが2つできてしまうため）
function readSavedId(value: unknown): number | null {
  if (typeof value !== "object" || value === null) return null;
  const data = (value as { data?: unknown }).data;
  if (typeof data !== "object" || data === null) return null;
  const id = (data as { id?: unknown }).id;
  return typeof id === "number" && Number.isInteger(id) && id > 0 ? id : null;
}

interface SaveRequest {
  method: "POST" | "PATCH";
  path: string;
  recipe: Record<string, unknown>;
  successStatus: 200 | 201;
  label: string; // エラーの文に入れる「登録」「編集」
}

// レシピを Rails に送る。止められたら（422）、その理由を返す
// ないレシピ（404）は、その知らせを返す
// つながらない・時間切れなど、ほかの失敗はエラーにする
async function saveRecipe(request: SaveRequest): Promise<SaveRecipeResult> {
  const response = await fetch(`${apiBaseUrl()}${request.path}`, {
    method: request.method,
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ recipe: request.recipe }),
    cache: "no-store",
    signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
  });

  const body: unknown = await response.json().catch(() => null);

  if (response.status === 422) {
    const errors = readValidationErrors(body);
    if (errors === null) throw new Error(`${request.label}の失敗の形が、API設計.md と違います`);
    return { ok: false, ...errors };
  }
  // 直している間に、レシピが消された。保存はされていないので、そう伝える
  if (response.status === 404) {
    return { ok: false, messages: [RECIPE_GONE_MESSAGE], details: {} };
  }
  if (response.status !== request.successStatus) {
    throw new Error(`レシピを${request.label}できませんでした（HTTP ${response.status}）`);
  }
  const id = readSavedId(body);
  if (id === null) throw new Error(`${request.label}したレシピの番号が、返事に入っていません`);
  return { ok: true, id };
}

// Rails の名前（snake_case）にして送る
function toRecipeJson(input: RecipeInput): Record<string, unknown> {
  const { categoryId, labelIds, ...rest } = input;
  return { ...rest, category_id: categoryId, label_ids: labelIds };
}

// レシピを登録する（API設計.md 5章）
export async function createRecipe(input: RecipeInput): Promise<SaveRecipeResult> {
  return saveRecipe({
    method: "POST",
    path: "/api/v1/recipes",
    recipe: toRecipeJson(input),
    successStatus: 201,
    label: "登録",
  });
}

// レシピを直す（API設計.md 6章）。材料と手順は、送った行で全部置き換わる
// 番号の形が違うときは、Rails に送らずにエラーにする（住所に変な文字を混ぜて送らないため）
export async function updateRecipe(id: string, input: RecipeEditInput): Promise<SaveRecipeResult> {
  if (!RECIPE_ID_FORMAT.test(id)) throw new Error("レシピの番号の形が正しくありません");

  const { lastCookedOn, cookedCount, ...rest } = input;
  return saveRecipe({
    method: "PATCH",
    path: `/api/v1/recipes/${id}`,
    recipe: { ...toRecipeJson(rest), last_cooked_on: lastCookedOn, cooked_count: cookedCount },
    successStatus: 200,
    label: "編集",
  });
}

// 消した結果。deleted：消せた／gone：もうなかった（消し済み・ない番号）
export type DeleteRecipeOutcome = "deleted" | "gone";

// レシピを消す（API設計.md 7章）。材料・手順・ラベルとの結び付きも、DB が一緒に消す
// つながらない・時間切れなど、ほかの失敗はエラーにする
export async function deleteRecipe(id: string): Promise<DeleteRecipeOutcome> {
  if (!RECIPE_ID_FORMAT.test(id)) throw new Error("レシピの番号の形が正しくありません");

  const response = await fetch(`${apiBaseUrl()}/api/v1/recipes/${id}`, {
    method: "DELETE",
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
  });
  if (response.status === 404) return "gone";
  if (response.status !== 200) throw new Error(`レシピを削除できませんでした（HTTP ${response.status}）`);
  return "deleted";
}

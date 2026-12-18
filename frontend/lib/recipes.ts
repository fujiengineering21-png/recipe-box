// 裏側（Rails）のレシピの API を呼ぶ（docs/API設計.md 3章・4章）
// Next.js のサーバーの側で呼ぶ。ブラウザから直接 Rails を呼ばないので、CORS の設定はいらない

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

function apiBaseUrl(): string {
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
    cookedCount: json.cooked_count,
    editedAt: json.edited_at,
    ingredients: json.ingredients,
    steps: json.steps,
  };
}

// レシピの一覧を取る。毎回、最新を取りに行く（キャッシュしない）
export async function fetchRecipes(): Promise<RecipeList> {
  const response = await fetch(`${apiBaseUrl()}/api/v1/recipes`, { cache: "no-store" });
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
// つながらない・形が違うなど、ほかの失敗はエラーにする
export async function fetchRecipe(id: string): Promise<RecipeDetail | null> {
  // 形の違う番号は、API を呼ばずに「ない」にする（住所に変な文字を混ぜて送らないため）
  if (!RECIPE_ID_FORMAT.test(id)) return null;

  const response = await fetch(`${apiBaseUrl()}/api/v1/recipes/${id}`, { cache: "no-store" });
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

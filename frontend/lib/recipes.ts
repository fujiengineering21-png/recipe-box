// 裏側（Rails）の「レシピの一覧」API を呼ぶ（docs/API設計.md 3章）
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

// API が返す形（API設計.md 1.2）。名前は Rails のまま（snake_case）
interface RecipeSummaryJson {
  id: number;
  name: string;
  favorite: boolean;
  category: Category | null;
  labels: Label[];
  last_cooked_on: string | null;
}

interface RecipeListJson {
  success: boolean;
  data: RecipeSummaryJson[] | null;
  error: unknown;
  meta: { total: number } | null;
}

function apiBaseUrl(): string {
  const url = process.env.API_BASE_URL;
  if (!url) {
    throw new Error("API_BASE_URL が設定されていません（frontend/.env.example を見てください）");
  }
  return url;
}

// 届いた JSON が、決めた形になっているかを確かめる。外から来たものはそのまま信じない
function isRecipeListJson(value: unknown): value is RecipeListJson {
  if (typeof value !== "object" || value === null) return false;
  const body = value as Partial<RecipeListJson>;
  return body.success === true && Array.isArray(body.data) && typeof body.meta?.total === "number";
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

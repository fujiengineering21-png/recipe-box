// 一覧（S-01）の検索と絞り込みの条件（画面設計.md 3.2・API設計.md 3章）
// 住所（/recipes?q=カレー&category=3&label=1&label=4&fav=1）と、API に渡す形の行き来をする
// サーバーとブラウザの両方で使う

import type { Category, Label } from "./recipes";

// 料理名の検索で受け付ける長さ（R-20。Rails の RecipeSearch::MAX_QUERY_LENGTH と同じ）
export const SEARCH_MAX_LENGTH = 50;

// ラベルを選べる数の上限（カテゴリー・ラベルは30個まで。DB設計.md 3.5）
const LABEL_FILTER_MAX = 30;

// 番号として受け付ける形。1以上の数字だけ（API設計.md 4.2 と同じ）
const ID_FORMAT = /^[1-9]\d*$/;

// カードが消えたときに、入力の位置（フォーカス）を移す先の目印。一覧の件数に付ける
// サーバーの部品（RecipeList）とブラウザの部品（RecipeSearch）の両方で使うので、ここに置く
export const FOCUS_AFTER_REMOVE = "data-focus-after-remove";

// 未分類を選ぶときの値
export const UNCATEGORIZED = "none";

// all：すべて／none：未分類／数：そのカテゴリーの番号
export type CategoryFilter = "all" | typeof UNCATEGORIZED | number;

export interface RecipeFilters {
  q: string; // 前後の空白を取ったもの。空なら検索しない
  category: CategoryFilter;
  labels: number[]; // 全部付いているレシピだけ（R-21）。選んだ順
  fav: boolean; // ★だけ
}

export const NO_FILTERS: RecipeFilters = Object.freeze({ q: "", category: "all", labels: [], fav: false });

// Next.js の searchParams の形。同じ名前が何度もあると配列になる
export type SearchParamsRecord = Record<string, string | string[] | undefined>;

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function allValues(value: string | string[] | undefined): string[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

// 検索の文字を整える。前後の空白（全角も）を取り、50文字までにする
// 文字の数は、絵文字なども1文字と数える（Rails と同じ数え方）
export function normalizeQuery(text: string): string {
  return Array.from(text.trim()).slice(0, SEARCH_MAX_LENGTH).join("").trim();
}

function readId(value: string): number | null {
  if (!ID_FORMAT.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

function readCategory(value: string | undefined): CategoryFilter {
  if (value === UNCATEGORIZED) return UNCATEGORIZED;
  if (value === undefined) return "all";
  return readId(value) ?? "all";
}

function readLabels(values: string[]): number[] {
  const ids = values.map(readId).filter((id): id is number => id !== null);
  return [...new Set(ids)].slice(0, LABEL_FILTER_MAX);
}

// 住所の条件を読む。使えない条件（形の違う番号・fav=2 など）は、黙って外す（#36 の Q2）
// 使えない条件で0件になると、画面に外すボタンがなく、分かりにくいため
export function parseFilters(params: SearchParamsRecord): RecipeFilters {
  return {
    q: normalizeQuery(firstValue(params.q) ?? ""),
    category: readCategory(firstValue(params.category)),
    labels: readLabels(allValues(params.label)),
    fav: firstValue(params.fav) === "1",
  };
}

// もうないカテゴリー・ラベルの番号を外す（ブックマークのあとで消したときなど。#36 の Q2）
export function keepExisting(filters: RecipeFilters, categories: Category[], labels: Label[]): RecipeFilters {
  const categoryIds = new Set(categories.map((category) => category.id));
  const labelIds = new Set(labels.map((label) => label.id));
  const category =
    typeof filters.category === "number" && !categoryIds.has(filters.category) ? "all" : filters.category;
  return { ...filters, category, labels: filters.labels.filter((id) => labelIds.has(id)) };
}

// 一覧の住所（/recipes?...）を作る。条件がなければ /recipes
export function filtersToPath(filters: RecipeFilters): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.category !== "all") params.set("category", String(filters.category));
  filters.labels.forEach((id) => params.append("label", String(id)));
  if (filters.fav) params.set("fav", "1");
  const query = params.toString();
  return query ? `/recipes?${query}` : "/recipes";
}

// 一覧の API（GET /api/v1/recipes）に渡す条件。ラベルは "1,4" の形にまとめる
export function filtersToApiQuery(filters: RecipeFilters): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.category !== "all") params.set("category", String(filters.category));
  if (filters.labels.length > 0) params.set("label_ids", filters.labels.join(","));
  if (filters.fav) params.set("fav", "1");
  const query = params.toString();
  return query ? `?${query}` : "";
}

// 検索欄のほかに選んでいる条件の数（スマホの「絞り込み (2)」）
export function countFilters(filters: RecipeFilters): number {
  return (filters.category !== "all" ? 1 : 0) + filters.labels.length + (filters.fav ? 1 : 0);
}

// 何か条件があるか。0件のとき「まだレシピがありません」と「条件に合うレシピがありません」を分ける
export function hasFilters(filters: RecipeFilters): boolean {
  return filters.q !== "" || countFilters(filters) > 0;
}

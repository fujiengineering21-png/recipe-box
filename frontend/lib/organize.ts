// 裏側（Rails）のカテゴリーとラベルの API を呼ぶ（docs/API設計.md 8章・9章）
// Next.js のサーバーの側で呼ぶ。レシピの API（recipes.ts）と同じ考えで作る

import {
  apiBaseUrl,
  readValidationErrors,
  LOAD_TIMEOUT_MS,
  SAVE_TIMEOUT_MS,
  type Category,
  type Label,
  type LabelColor,
  type RecipeErrors,
} from "./recipes";

// ラベルの6色。画面に並べる順（DB設計.md 3.5）
export const LABEL_COLORS: readonly LabelColor[] = Object.freeze(["green", "yellow", "orange", "red", "purple", "blue"]);

// 色の名前。画面の読み上げと、色を選ぶ欄の名前に使う
export const LABEL_COLOR_NAMES: Readonly<Record<LabelColor, string>> = Object.freeze({
  green: "緑",
  yellow: "黄",
  orange: "オレンジ",
  red: "赤",
  purple: "紫",
  blue: "青",
});

// 名前の長さの上限（R-04）
export const ORGANIZE_NAME_MAX = 20;

export function isLabelColor(value: unknown): value is LabelColor {
  return typeof value === "string" && (LABEL_COLORS as readonly string[]).includes(value);
}

// 整理の画面（S-05）に出すもの。使っているレシピの件数を足す
export interface CategoryItem extends Category {
  recipesCount: number;
}

export interface LabelItem extends Label {
  recipesCount: number;
}

// 入力の画面（S-03）で選べるもの。上限は「＋新しく作る」を押せなくするのに使う
export interface RecipeChoices {
  categories: Category[];
  labels: Label[];
  categoryLimit: number;
  labelLimit: number;
}

// 一覧。limit は作れる数の上限（30）
export interface OrganizeList<T> {
  items: T[];
  limit: number;
}

// 作る・変えるの結果。止められたら理由。gone：もう消されていた
export type OrganizeSaveResult<T> = { ok: true; item: T } | ({ ok: false; gone: boolean } & RecipeErrors);

// 消した結果。deleted：消せた／gone：もうなかった
export type OrganizeDeleteOutcome = "deleted" | "gone";

type Kind = "categories" | "labels";

const KIND_NAMES: Record<Kind, string> = { categories: "カテゴリー", labels: "ラベル" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

// 届いた JSON の1行を読む。形が違えば null（外から来たものはそのまま信じない）
function parseCategory(value: unknown): CategoryItem | null {
  if (!isRecord(value)) return null;
  const { id, name, recipes_count: recipesCount } = value;
  if (typeof id !== "number" || typeof name !== "string" || !isCount(recipesCount)) return null;
  return { id, name, recipesCount };
}

function parseLabel(value: unknown): LabelItem | null {
  if (!isRecord(value)) return null;
  const category = parseCategory(value);
  if (category === null || !isLabelColor(value.color)) return null;
  return { ...category, color: value.color };
}

// 一覧を取る。つながらない・時間切れ・形が違うなど、失敗はエラーにする
async function fetchList<T>(kind: Kind, parse: (value: unknown) => T | null): Promise<OrganizeList<T>> {
  const response = await fetch(`${apiBaseUrl()}/api/v1/${kind}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(LOAD_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`${KIND_NAMES[kind]}の一覧を取れませんでした（HTTP ${response.status}）`);
  }

  const body: unknown = await response.json();
  const data = isRecord(body) && Array.isArray(body.data) ? body.data : null;
  const limit = isRecord(body) && isRecord(body.meta) ? body.meta.limit : null;
  const items = data?.map(parse) ?? null;
  if (items === null || !items.every((item): item is T => item !== null) || !isCount(limit)) {
    throw new Error(`${KIND_NAMES[kind]}の一覧の形が、API設計.md と違います`);
  }
  return { items, limit };
}

// カテゴリーの一覧（API設計.md 8.1）。作った順
export function fetchCategories(): Promise<OrganizeList<CategoryItem>> {
  return fetchList("categories", parseCategory);
}

// ラベルの一覧（API設計.md 9.1）。作った順
export function fetchLabels(): Promise<OrganizeList<LabelItem>> {
  return fetchList("labels", parseLabel);
}

// 入力の画面で選べるカテゴリーとラベル。2つを同時に取りに行く
export async function fetchRecipeChoices(): Promise<RecipeChoices> {
  const [categories, labels] = await Promise.all([fetchCategories(), fetchLabels()]);
  return {
    categories: categories.items.map(({ id, name }) => ({ id, name })),
    labels: labels.items.map(({ id, name, color }) => ({ id, name, color })),
    categoryLimit: categories.limit,
    labelLimit: labels.limit,
  };
}

// 選べるものが変わったかを見分ける文字。入力の画面の key に入れる
// 変わったら、入力の画面を新しい一覧で作り直す（整理の画面で名前を変えたときなど）
export function choicesKey(choices: RecipeChoices): string {
  const categories = choices.categories.map((category) => `${category.id}:${category.name}`);
  const labels = choices.labels.map((label) => `${label.id}:${label.name}:${label.color}`);
  return JSON.stringify([categories, labels]);
}

interface SaveRequest<T> {
  kind: Kind;
  id: number | null; // null なら作る。番号があれば、その名前などを変える
  body: Record<string, unknown>;
  parse: (value: unknown) => T | null;
}

// 作る（POST）か変える（PATCH）。止められたら（422）、その理由を返す
// つながらない・時間切れなど、ほかの失敗はエラーにする
async function saveItem<T>({ kind, id, body, parse }: SaveRequest<T>): Promise<OrganizeSaveResult<T>> {
  const path = id === null ? `/api/v1/${kind}` : `/api/v1/${kind}/${id}`;
  const response = await fetch(`${apiBaseUrl()}${path}`, {
    method: id === null ? "POST" : "PATCH",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
  });
  const json: unknown = await response.json().catch(() => null);

  if (response.status === 422) {
    const errors = readValidationErrors(json);
    if (errors === null) throw new Error(`${KIND_NAMES[kind]}の失敗の形が、API設計.md と違います`);
    return { ok: false, gone: false, ...errors };
  }
  // 変えている間に、ほかの画面で消された
  if (response.status === 404) {
    return { ok: false, gone: true, messages: [`この${KIND_NAMES[kind]}は、もう削除されています`], details: {} };
  }
  if (response.status !== (id === null ? 201 : 200)) {
    throw new Error(`${KIND_NAMES[kind]}を保存できませんでした（HTTP ${response.status}）`);
  }

  const item = isRecord(json) ? parse(json.data) : null;
  if (item === null) throw new Error(`保存した${KIND_NAMES[kind]}が、返事に入っていません`);
  return { ok: true, item };
}

// カテゴリーを作る・名前を変える（API設計.md 8.2・8.3）
export function saveCategory(id: number | null, name: string): Promise<OrganizeSaveResult<CategoryItem>> {
  return saveItem({ kind: "categories", id, body: { category: { name } }, parse: parseCategory });
}

// ラベルを作る・名前と色を変える（API設計.md 9.2・9.3）
export function saveLabel(id: number | null, name: string, color: LabelColor): Promise<OrganizeSaveResult<LabelItem>> {
  return saveItem({ kind: "labels", id, body: { label: { name, color } }, parse: parseLabel });
}

// 消す（API設計.md 8.4・9.4）。レシピは消えない
// カテゴリー：レシピは「未分類」になる。ラベル：結び付きだけが消える
async function deleteItem(kind: Kind, id: number): Promise<OrganizeDeleteOutcome> {
  const response = await fetch(`${apiBaseUrl()}/api/v1/${kind}/${id}`, {
    method: "DELETE",
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
  });
  if (response.status === 404) return "gone";
  if (response.status !== 200) {
    throw new Error(`${KIND_NAMES[kind]}を削除できませんでした（HTTP ${response.status}）`);
  }
  return "deleted";
}

export function deleteCategory(id: number): Promise<OrganizeDeleteOutcome> {
  return deleteItem("categories", id);
}

export function deleteLabel(id: number): Promise<OrganizeDeleteOutcome> {
  return deleteItem("labels", id);
}

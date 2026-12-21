// レシピの登録と編集で送るものの形と上限（docs/API設計.md 5章・6章・機能一覧.md R-04・R-33）
// 画面（1段目）と Next.js のサーバー（2段目）の両方で使う
// 本当の守りは Rails（3段目）と DB（4段目）。ここは早めに止めるための関所

export const RECIPE_LIMITS = Object.freeze({
  name: 50,
  servingsMin: 1,
  servingsMax: 20,
  ingredientRows: 50,
  ingredientName: 30,
  ingredientAmount: 20,
  stepRows: 30,
  step: 500,
  url: 2000,
  memo: 2000,
  impression: 2000, // 感想（#52）。メモと同じ長さまで
  cookedCountMax: 999,
  // 選べるラベルの数（ラベルは30個までしか作れない。R-04）
  labelChoices: 30,
});

// 保存が済んだか分からないときの文。画面と Server Action の両方で使う
export const SEND_FAILED_MESSAGE =
  "うまく送れませんでした。保存されていることもあるので、一覧で確かめてから、もう一度保存してください";

export interface IngredientInput {
  name: string;
  amount: string;
}

export interface StepInput {
  body: string;
}

// Rails に送る形。空の行は、送る前に捨ててある
export interface RecipeInput {
  name: string;
  servings: number | null;
  url: string;
  memo: string;
  impression: string;
  categoryId: number | null; // null は「未分類」（R-10）
  labelIds: number[];
  ingredients: IngredientInput[];
  steps: StepInput[];
}

// 編集のときに送る形。作った記録を足す（R-33）
export interface RecipeEditInput extends RecipeInput {
  lastCookedOn: string | null; // 2026-12-18 の形。null は「まだ作っていない」
  cookedCount: number; // 0〜999
}

// 日付の形（2026-12-18）。本当にある日か、今日より先でないかは Rails が確かめる
export const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

// 文字の数。絵文字も1字と数える（Rails と同じ数え方）
// JavaScript の length は、絵文字を2と数えることがあるため
export function charLength(value: string): number {
  return [...value].length;
}

function isTextWithin(value: unknown, max: number): value is string {
  return typeof value === "string" && charLength(value) <= max;
}

function isServings(value: unknown): value is number | null {
  return (
    value === null ||
    (typeof value === "number" &&
      Number.isInteger(value) &&
      value >= RECIPE_LIMITS.servingsMin &&
      value <= RECIPE_LIMITS.servingsMax)
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseIngredient(value: unknown): IngredientInput | null {
  if (!isRecord(value)) return null;
  const { name, amount } = value;
  if (!isTextWithin(name, RECIPE_LIMITS.ingredientName)) return null;
  if (!isTextWithin(amount, RECIPE_LIMITS.ingredientAmount)) return null;
  return { name, amount };
}

function parseStep(value: unknown): StepInput | null {
  if (!isRecord(value)) return null;
  const { body } = value;
  if (!isTextWithin(body, RECIPE_LIMITS.step)) return null;
  return { body };
}

// 1以上の整数の番号
export function isItemId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function parseLabelIds(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length > RECIPE_LIMITS.labelChoices) return null;
  return value.every(isItemId) ? [...value] : null;
}

function parseRows<T>(value: unknown, max: number, parseRow: (row: unknown) => T | null): T[] | null {
  if (!Array.isArray(value) || value.length > max) return null;
  const rows = value.map(parseRow);
  return rows.every((row): row is T => row !== null) ? rows : null;
}

// 届いたものが、決めた形と上限に合っているかを確かめる（2段目の関所）
// 合っていれば、決めた項目だけを取り出した新しいものを返す。余計な項目は捨てる
// 合わなければ null。画面を通していれば起きないので、細かい理由は返さない
export function parseRecipeInput(value: unknown): RecipeInput | null {
  if (!isRecord(value)) return null;
  const { name, servings, url, memo, impression, categoryId } = value;
  if (!isTextWithin(name, RECIPE_LIMITS.name)) return null;
  if (categoryId !== null && !isItemId(categoryId)) return null;
  const labelIds = parseLabelIds(value.labelIds);
  if (labelIds === null) return null;
  if (!isServings(servings)) return null;
  if (!isTextWithin(url, RECIPE_LIMITS.url)) return null;
  if (!isTextWithin(memo, RECIPE_LIMITS.memo)) return null;
  if (!isTextWithin(impression, RECIPE_LIMITS.impression)) return null;

  const ingredients = parseRows(value.ingredients, RECIPE_LIMITS.ingredientRows, parseIngredient);
  const steps = parseRows(value.steps, RECIPE_LIMITS.stepRows, parseStep);
  if (ingredients === null || steps === null) return null;

  return { name, servings, url, memo, impression, categoryId, labelIds, ingredients, steps };
}

function isCookedCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= RECIPE_LIMITS.cookedCountMax;
}

function isDateOrNull(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && DATE_FORMAT.test(value));
}

// 編集で届いたものを確かめる（2段目の関所）。登録の項目に、作った記録の2つを足して見る
export function parseRecipeEditInput(value: unknown): RecipeEditInput | null {
  const recipe = parseRecipeInput(value);
  if (recipe === null || !isRecord(value)) return null;
  const { lastCookedOn, cookedCount } = value;
  if (!isDateOrNull(lastCookedOn) || !isCookedCount(cookedCount)) return null;
  return { ...recipe, lastCookedOn, cookedCount };
}

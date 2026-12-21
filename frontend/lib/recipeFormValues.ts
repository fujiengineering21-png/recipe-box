import type { IngredientRow, StepRow } from "@/app/components/RecipeRowsEditor";
import type { RecipeFormErrors } from "./recipeFormErrors";
import { findNameCharError } from "./nameRules";
import { DATE_FORMAT, RECIPE_LIMITS, type RecipeInput } from "./recipeInput";
import type { RecipeDetail } from "./recipes";

// 入力の画面（S-03）の値。画面の欄のとおり、全部文字で持つ
// 登録と編集で同じ形。作った記録の2つは、編集のときだけ使う（R-33）
export interface FormValues {
  name: string;
  servings: string;
  categoryId: string; // 選んだカテゴリーの番号。"" は「選ばない」（未分類。R-10）
  labelIds: number[]; // 選んだラベルの番号。押した順
  url: string;
  memo: string;
  impression: string; // 感想（#52）
  ingredients: IngredientRow[];
  steps: StepRow[];
  lastCookedOn: string; // 2026-12-18 の形。空は「まだ作っていない」
  cookedCount: string;
}

// 空白（全角も）だけなら「空」（R-02）
// Rails の [[:space:]] と同じ範囲（Unicode の White_Space）で見る
// trim とは少し範囲が違い、そのままだと「送る行」と「Rails が捨てる行」がずれるため
const EDGE_SPACES = /^\p{White_Space}+|\p{White_Space}+$/gu;

function clean(value: string): string {
  return value.replace(EDGE_SPACES, "");
}

// 前後の空白を取った文字。詳細の画面のメモと感想（RecipeNotes）でも、同じ範囲で比べるために使う
export function stripEdgeSpaces(value: string): string {
  return clean(value);
}

export function hasText(value: string): boolean {
  return clean(value) !== "";
}

// 登録の最初の値。材料と手順は、空の行が1つずつ（画面設計.md 3.4）
export function emptyValues(): FormValues {
  return {
    name: "",
    servings: "",
    categoryId: "",
    labelIds: [],
    url: "",
    memo: "",
    impression: "",
    ingredients: [{ key: 0, name: "", amount: "" }],
    steps: [{ key: 1, body: "" }],
    lastCookedOn: "",
    cookedCount: "0",
  };
}

// 編集の最初の値。今の内容を入れる（F-04）
// 材料・手順が1つもないときは、登録と同じく空の行を1つ置く
// 行の key は画面の中だけの目印。材料と手順で重ならないように、続けて付ける
export function valuesFromRecipe(recipe: RecipeDetail): FormValues {
  const ingredients: IngredientRow[] = recipe.ingredients.map((row, index) => ({
    key: index,
    name: row.name,
    amount: row.amount ?? "",
  }));
  const ingredientRows = ingredients.length > 0 ? ingredients : [{ key: 0, name: "", amount: "" }];
  const stepStart = ingredientRows.length;
  const steps: StepRow[] = recipe.steps.map((row, index) => ({ key: stepStart + index, body: row.body }));

  return {
    name: recipe.name,
    servings: recipe.servings === null ? "" : String(recipe.servings),
    categoryId: recipe.category === null ? "" : String(recipe.category.id),
    labelIds: recipe.labels.map((label) => label.id),
    url: recipe.url ?? "",
    memo: recipe.memo ?? "",
    impression: recipe.impression ?? "",
    ingredients: ingredientRows,
    steps: steps.length > 0 ? steps : [{ key: stepStart, body: "" }],
    lastCookedOn: recipe.lastCookedOn ?? "",
    cookedCount: String(recipe.cookedCount),
  };
}

// まだ使っていない、次の行の key
export function nextFreeKey(values: FormValues): number {
  const keys = [...values.ingredients, ...values.steps].map((row) => row.key);
  return Math.max(-1, ...keys) + 1;
}

// 空の行は送らない（R-03）。Rails でも捨てるが、送る行の番号と画面の行を合わせるため
export function sentRows(values: FormValues): { ingredients: IngredientRow[]; steps: StepRow[] } {
  return {
    ingredients: values.ingredients.filter((row) => hasText(row.name) || hasText(row.amount)),
    steps: values.steps.filter((row) => hasText(row.body)),
  };
}

// 保存すると変わる中身だけを、比べられる文字にする
// 前後の空白と空の行は、保存で消えるので入れない。行の並び順は入れる
// 最初の値と同じなら「何も直していない」とみなし、離れるときの確認を出さない（R-06）
export function snapshot(values: FormValues): string {
  const rows = sentRows(values);
  return JSON.stringify([
    clean(values.name),
    clean(values.servings),
    values.categoryId,
    // ラベルは押した順を問わない。同じものを選んでいれば「同じ」
    [...values.labelIds].sort((a, b) => a - b),
    clean(values.url),
    clean(values.memo),
    clean(values.impression),
    rows.ingredients.map((row) => [clean(row.name), clean(row.amount)]),
    rows.steps.map((row) => clean(row.body)),
    values.lastCookedOn,
    clean(values.cookedCount),
  ]);
}

// 0 以上の整数の文字なら、その数。違えば null
function wholeNumber(value: string): number | null {
  const text = value.trim();
  return /^\d+$/.test(text) ? Number(text) : null;
}

function within(value: number | null, min: number, max: number): boolean {
  return value !== null && value >= min && value <= max;
}

const SERVINGS_MESSAGE = "何人分は1〜20の数で入れてください";
const COOKED_COUNT_MESSAGE = "作った回数は0〜999の数で入れてください";
const DATE_MESSAGE = "最後に作った日の形が正しくありません";
const FUTURE_MESSAGE = "最後に作った日は今日より先の日付にできません";

// 送る前に、画面でわかる誤りを見る（1段目の関所）。なければ null
// 作った記録は、編集のときだけ見る（today は日本時間の今日。2026-12-18 の形）
export function findInputErrors(values: FormValues, today: string | null): RecipeFormErrors | null {
  const fields: RecipeFormErrors["fields"] = {};

  // 料理名に絵文字は使えない（R-09）。特別な漢字（𩸽 など）は使える
  const nameProblem = findNameCharError("料理名", values.name, false);
  if (nameProblem !== null) fields.name = [nameProblem];
  if (hasText(values.servings) && !within(wholeNumber(values.servings), RECIPE_LIMITS.servingsMin, RECIPE_LIMITS.servingsMax)) {
    fields.servings = [SERVINGS_MESSAGE];
  }
  if (today !== null) {
    if (!within(wholeNumber(values.cookedCount), 0, RECIPE_LIMITS.cookedCountMax)) {
      fields.cooked_count = [COOKED_COUNT_MESSAGE];
    }
    if (values.lastCookedOn !== "" && !DATE_FORMAT.test(values.lastCookedOn)) {
      fields.last_cooked_on = [DATE_MESSAGE];
    } else if (values.lastCookedOn > today) {
      // 同じ形（2026-12-18）どうしなので、文字のまま比べられる
      fields.last_cooked_on = [FUTURE_MESSAGE];
    }
  }

  const summary = Object.values(fields).flat();
  return summary.length > 0 ? { summary, fields, rows: {} } : null;
}

// Rails に送る形にする。findInputErrors で誤りがないことを確かめてから呼ぶ
export function toRecipeInput(values: FormValues): RecipeInput {
  const rows = sentRows(values);
  return {
    name: values.name,
    servings: hasText(values.servings) ? Number(values.servings.trim()) : null,
    categoryId: values.categoryId === "" ? null : Number(values.categoryId),
    labelIds: values.labelIds,
    url: values.url,
    memo: values.memo,
    impression: values.impression,
    ingredients: rows.ingredients.map((row) => ({ name: row.name, amount: row.amount })),
    steps: rows.steps.map((row) => ({ body: row.body })),
  };
}

// 作った記録を送る形にする。回数が0なら、最後に作った日も空にする（R-33）
export function toCookedInput(values: FormValues): { lastCookedOn: string | null; cookedCount: number } {
  const cookedCount = Number(values.cookedCount.trim());
  const lastCookedOn = cookedCount === 0 || values.lastCookedOn === "" ? null : values.lastCookedOn;
  return { lastCookedOn, cookedCount };
}

import type { RecipeErrors } from "./recipes";

// 入力の画面に出す理由。どの欄・どの行の下に出すかで分ける（画面設計.md 3.4）
export interface RecipeFormErrors {
  summary: string[]; // 画面の上にまとめて出す
  fields: Partial<Record<FieldName, string[]>>;
  rows: Record<number, string[]>; // 行の key ごと
}

export const NO_ERRORS: RecipeFormErrors = Object.freeze({ summary: [], fields: {}, rows: {} });

// 欄の下に理由を出す項目。作った記録の2つは、編集のときだけ（R-33）
const FIELD_NAMES = ["name", "servings", "category_id", "label_ids", "url", "memo", "impression", "last_cooked_on", "cooked_count"] as const;
export type FieldName = (typeof FIELD_NAMES)[number];
const ROW_KEY = /^(ingredients|steps)\[(\d+)\]\./;

function isFieldName(key: string): key is FieldName {
  return (FIELD_NAMES as readonly string[]).includes(key);
}

interface SentRows {
  ingredientKeys: number[]; // 送った材料の行の key。i 番目に送ったのは ingredientKeys[i]
  stepKeys: number[];
}

// Rails から返った理由を、画面の欄と行に振り分ける
// Rails が返す行の番号は「送った並びの何番目か」。空の行は送っていないので、
// 送った行の key に読み替えて、画面のその行の下に出す
export function toFormErrors(errors: RecipeErrors, sent: SentRows): RecipeFormErrors {
  const fields: RecipeFormErrors["fields"] = {};
  const rows: RecipeFormErrors["rows"] = {};

  for (const [key, messages] of Object.entries(errors.details)) {
    if (isFieldName(key)) {
      fields[key] = [...(fields[key] ?? []), ...messages];
      continue;
    }
    const match = ROW_KEY.exec(key);
    if (!match) continue; // 行や欄に結び付かない理由（上限など）は、上のまとめにだけ出す
    const keys = match[1] === "ingredients" ? sent.ingredientKeys : sent.stepKeys;
    const rowKey = keys[Number(match[2])];
    if (rowKey !== undefined) rows[rowKey] = [...(rows[rowKey] ?? []), ...messages];
  }

  return { summary: errors.messages, fields, rows };
}

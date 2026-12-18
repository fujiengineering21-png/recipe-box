"use server";

import { refresh } from "next/cache";
import { findNameCharError } from "@/lib/nameRules";
import {
  deleteCategory,
  deleteLabel,
  isLabelColor,
  ORGANIZE_NAME_MAX,
  saveCategory,
  saveLabel,
  type CategoryItem,
  type LabelItem,
  type OrganizeDeleteOutcome,
  type OrganizeSaveResult,
} from "@/lib/organize";
import { charLength, isItemId } from "@/lib/recipeInput";

// カテゴリーとラベルを作る・変える・消す（Server Action。Next.js のサーバーの側で動く）
// 画面から呼ばれるが、だれでも直接呼べる入口でもある。届いたものは信用しない（2段目の関所）
// 整理の画面（S-05）から呼ぶものは、終わったら画面を作り直す（refresh）。件数や並びを新しくするため
// 入力の画面の「＋新しく作る」（S-08）から呼ぶものは、作り直さない
// 作り直すと、入力の途中の画面が新しく作られて、入れた内容が消えてしまうため

const INVALID_MESSAGE = "送られたデータの形が正しくありません";
const SEND_FAILED_MESSAGE = "うまく送れませんでした。しばらくしてから、もう一度お試しください";
const DELETE_FAILED_MESSAGE = "うまく送れませんでした。削除されていることもあるので、画面を開き直して確かめてください";

export type RemoveItemResult = { ok: true } | { ok: false; gone: boolean; message: string };

function failure(message: string): { ok: false; gone: false; messages: string[]; details: Record<string, string[]> } {
  return { ok: false, gone: false, messages: [message], details: {} };
}

// 名前の形を確かめる。違えば理由の文、合っていれば null
// 空や同じ名前は Rails が確かめる（ここで止めなくても、日本語の理由が返る）
function checkName(name: unknown, label: string): string | null {
  if (typeof name !== "string" || charLength(name) > ORGANIZE_NAME_MAX) return INVALID_MESSAGE;
  return findNameCharError(label, name, true);
}

// 番号は、作るときは null、変えるときは1以上の整数
function isTargetId(id: unknown): id is number | null {
  return id === null || isItemId(id);
}

// 結果と、Rails まで届いたか（sent）。届いたときだけ、整理の画面を作り直す
interface Checked<T> {
  result: T;
  sent: boolean;
}

async function saveCategoryChecked(id: unknown, name: unknown): Promise<Checked<OrganizeSaveResult<CategoryItem>>> {
  const problem = checkName(name, "カテゴリー名");
  if (problem !== null || !isTargetId(id) || typeof name !== "string") {
    return { result: failure(problem ?? INVALID_MESSAGE), sent: false };
  }
  try {
    return { result: await saveCategory(id, name), sent: true };
  } catch (error: unknown) {
    console.error("カテゴリーを保存できませんでした", error);
    return { result: failure(SEND_FAILED_MESSAGE), sent: false };
  }
}

async function saveLabelChecked(id: unknown, name: unknown, color: unknown): Promise<Checked<OrganizeSaveResult<LabelItem>>> {
  const problem = checkName(name, "ラベル名");
  if (problem !== null || !isTargetId(id) || typeof name !== "string" || !isLabelColor(color)) {
    return { result: failure(problem ?? INVALID_MESSAGE), sent: false };
  }
  try {
    return { result: await saveLabel(id, name, color), sent: true };
  } catch (error: unknown) {
    console.error("ラベルを保存できませんでした", error);
    return { result: failure(SEND_FAILED_MESSAGE), sent: false };
  }
}

async function removeChecked(
  id: unknown,
  remove: (id: number) => Promise<OrganizeDeleteOutcome>,
): Promise<Checked<RemoveItemResult>> {
  if (!isItemId(id)) return { result: { ok: false, gone: false, message: INVALID_MESSAGE }, sent: false };
  try {
    const outcome = await remove(id);
    if (outcome === "gone") return { result: { ok: false, gone: true, message: "もう削除されています" }, sent: true };
    return { result: { ok: true }, sent: true };
  } catch (error: unknown) {
    console.error("削除できませんでした", error);
    return { result: { ok: false, gone: false, message: DELETE_FAILED_MESSAGE }, sent: false };
  }
}

// Rails まで届いたら、整理の画面を作り直す
// 止められた・もうなかったときも作り直す。ほかの画面で変わった内容を出すため
function refreshIfSent<T>({ result, sent }: Checked<T>): T {
  if (sent) refresh();
  return result;
}

// ---- 整理の画面（S-05）から ----

export async function addCategory(name: unknown): Promise<OrganizeSaveResult<CategoryItem>> {
  return refreshIfSent(await saveCategoryChecked(null, name));
}

export async function renameCategory(id: unknown, name: unknown): Promise<OrganizeSaveResult<CategoryItem>> {
  if (id === null) return failure(INVALID_MESSAGE);
  return refreshIfSent(await saveCategoryChecked(id, name));
}

export async function removeCategory(id: unknown): Promise<RemoveItemResult> {
  return refreshIfSent(await removeChecked(id, deleteCategory));
}

export async function addLabel(name: unknown, color: unknown): Promise<OrganizeSaveResult<LabelItem>> {
  return refreshIfSent(await saveLabelChecked(null, name, color));
}

export async function editLabel(id: unknown, name: unknown, color: unknown): Promise<OrganizeSaveResult<LabelItem>> {
  if (id === null) return failure(INVALID_MESSAGE);
  return refreshIfSent(await saveLabelChecked(id, name, color));
}

export async function removeLabel(id: unknown): Promise<RemoveItemResult> {
  return refreshIfSent(await removeChecked(id, deleteLabel));
}

// ---- 入力の画面の「＋新しく作る」（S-08）から。画面は作り直さない ----

export async function createCategoryInline(name: unknown): Promise<OrganizeSaveResult<CategoryItem>> {
  return (await saveCategoryChecked(null, name)).result;
}

export async function createLabelInline(name: unknown, color: unknown): Promise<OrganizeSaveResult<LabelItem>> {
  return (await saveLabelChecked(null, name, color)).result;
}

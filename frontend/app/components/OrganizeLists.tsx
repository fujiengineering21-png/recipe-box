import { connection } from "next/server";
import { fetchCategories, fetchLabels, type CategoryItem, type LabelItem, type OrganizeList } from "@/lib/organize";
import { OrganizeSection } from "./OrganizeSection";

// S-05 整理の中身。カテゴリーとラベルの一覧を API から読んで、2つの欄に渡す
// 作る・変える・消すと、Server Action が画面を作り直し、ここがもう一度動く（件数も新しくなる）
export async function OrganizeLists() {
  // 開くたびに作り直す（いちばん新しい一覧と件数を出すため）
  await connection();

  let categories: OrganizeList<CategoryItem>;
  let labels: OrganizeList<LabelItem>;
  try {
    // 2つを同時に取りに行く（順に待つより早い）
    [categories, labels] = await Promise.all([fetchCategories(), fetchLabels()]);
  } catch (error: unknown) {
    // 理由はサーバーの記録に残し、画面には日本語で知らせる（R-08）
    console.error("カテゴリーとラベルを読み込めませんでした", error);
    return (
      <div className="empty" role="alert">
        <p>カテゴリーとラベルを読み込めませんでした</p>
        <p className="muted">しばらくしてから、もう一度開いてください</p>
      </div>
    );
  }

  return (
    <div className="organize-grid">
      <OrganizeSection kind="category" list={categories} />
      <OrganizeSection kind="label" list={labels} />
    </div>
  );
}

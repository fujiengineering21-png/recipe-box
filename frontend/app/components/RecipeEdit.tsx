import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { choicesKey, fetchRecipeChoices, type RecipeChoices } from "@/lib/organize";
import { fetchRecipe, type RecipeDetail } from "@/lib/recipes";
import { RecipeForm } from "./RecipeForm";

interface RecipeEditProps {
  params: Promise<{ id: string }>;
}

// 日本時間の今日を 2026-12-18 の形で返す（R-41）
// sv-SE（スウェーデン）の書き方が、ちょうど 年-月-日 の形になる
function todayInTokyo(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date());
}

// S-03 レシピ入力（編集）の中身。今の内容を API から読んで、入力の画面に渡す（F-04）
export async function RecipeEdit({ params }: RecipeEditProps) {
  // 開くたびに作り直す（いちばん新しい内容で直し始めるため）
  await connection();
  const { id } = await params;

  let recipe: RecipeDetail | null;
  let choices: RecipeChoices;
  try {
    // レシピと、選べるカテゴリー・ラベルを同時に取りに行く
    [recipe, choices] = await Promise.all([fetchRecipe(id), fetchRecipeChoices()]);
  } catch (error: unknown) {
    // 理由はサーバーの記録に残し、画面には日本語で知らせる（R-08）
    console.error(`レシピ（${id}）を読み込めませんでした`, error);
    return (
      <>
        <Link className="back-link" href="/recipes">
          ← 一覧に戻る
        </Link>
        <div className="empty" role="alert">
          <p>レシピを読み込めませんでした</p>
          <p className="muted">しばらくしてから、もう一度開いてください</p>
        </div>
      </>
    );
  }

  // ないときは S-10「ページが見つかりません」（app/not-found.tsx）を出す
  if (recipe === null) notFound();

  // key に、内容が変わると変わるものを入れる
  // 変わったら、入力の画面を作り直し、新しい内容で開く
  // （Next.js は離れた画面を隠して残すので、そのままだと前の入力が出てしまう）
  // - edited_at：編集画面で保存したとき
  // - 作った記録と★：「作った」や★では edited_at が変わらない（R-30）ので、別に入れる
  //   入れないと、古い回数のまま開き、保存で回数を元に戻してしまう
  // - 選べるカテゴリーとラベル：整理の画面で作る・名前を変える・消すと変わる
  const formKey = [
    recipe.id,
    recipe.editedAt,
    recipe.cookedCount,
    recipe.lastCookedOn,
    recipe.favorite,
    choicesKey(choices),
  ].join("|");
  return <RecipeForm key={formKey} mode="edit" recipe={recipe} today={todayInTokyo()} choices={choices} />;
}

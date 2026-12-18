import Link from "next/link";
import { connection } from "next/server";
import { choicesKey, fetchRecipeChoices, type RecipeChoices } from "@/lib/organize";
import { RecipeForm } from "./RecipeForm";

// S-03 レシピ入力（登録）の中身。選べるカテゴリーとラベルを API から読んで、入力の画面に渡す
export async function RecipeNew() {
  // 開くたびに作り直す（いちばん新しいカテゴリーとラベルを出すため）
  await connection();

  let choices: RecipeChoices;
  try {
    choices = await fetchRecipeChoices();
  } catch (error: unknown) {
    // 理由はサーバーの記録に残し、画面には日本語で知らせる（R-08）
    console.error("カテゴリーとラベルを読み込めませんでした", error);
    return (
      <>
        <Link className="back-link" href="/recipes">
          ← 一覧に戻る
        </Link>
        <div className="empty" role="alert">
          <p>入力の画面を読み込めませんでした</p>
          <p className="muted">しばらくしてから、もう一度開いてください</p>
        </div>
      </>
    );
  }

  // 選べるものが変わったら、入力の画面を作り直す（整理の画面で名前を変えたときなど）
  // Next.js は離れた画面を隠して残すので、そのままだと古い一覧が出てしまう
  return <RecipeForm key={choicesKey(choices)} mode="create" choices={choices} />;
}

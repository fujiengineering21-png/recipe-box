import { connection } from "next/server";
import { fetchRecipeChoices } from "@/lib/organize";
import {
  filtersToPath,
  FOCUS_AFTER_REMOVE,
  hasFilters,
  keepExisting,
  parseFilters,
  type SearchParamsRecord,
} from "@/lib/recipeFilters";
import { fetchRecipes, type RecipeList as RecipeListData } from "@/lib/recipes";
import { RecipeCard } from "./RecipeCard";
import { ClearFiltersButton, RecipeSearch } from "./RecipeSearch";

interface RecipeListProps {
  searchParams: Promise<SearchParamsRecord>;
}

// S-01 の検索・絞り込みと、件数とカードの部分（画面設計.md 3.2）
// サーバーの側で API を呼んで、できあがった画面をブラウザに送る
export async function RecipeList({ searchParams }: RecipeListProps) {
  // 「この部分は、開くたびに作り直す」と Next.js に伝える
  // これがないと、組み立て（build）のときの一覧が固まって、DB の変化が画面に出ない
  await connection();

  // 住所の条件を読む。形の違う条件は外す（#36 の Q2）
  const asked = parseFilters(await searchParams);

  // 選べるカテゴリー・ラベルと、一覧を同時に取りに行く
  // 片方が読めなくても、もう片方と検索欄は出す（打った文字や選んだ条件を消さないため）
  const [choicesResult, listResult] = await Promise.allSettled([fetchRecipeChoices(), fetchRecipes(asked)]);
  const choices = settledValue(choicesResult, "カテゴリーとラベルを読み込めませんでした");
  let list = settledValue(listResult, "レシピの一覧を読み込めませんでした");

  // もうないカテゴリー・ラベルの番号も外す（ブックマークのあとで消したときなど）
  // 外した条件があったときだけ、その条件で取り直す（ふだんは1回で済む）
  // カテゴリーとラベルを読めなかったときは、住所の条件をそのまま使う
  const filters = choices === null ? asked : keepExisting(asked, choices.categories, choices.labels);
  if (filtersToPath(filters) !== filtersToPath(asked)) {
    const [retried] = await Promise.allSettled([fetchRecipes(filters)]);
    list = settledValue(retried, "レシピの一覧を読み込めませんでした");
  }

  return (
    <RecipeSearch
      filters={filters}
      categories={choices?.categories ?? []}
      labels={choices?.labels ?? []}
      choicesFailed={choices === null}
    >
      {list === null ? <LoadError /> : <Results list={list} filtered={hasFilters(filters)} />}
    </RecipeSearch>
  );
}

// 取りに行った結果。失敗なら、理由をサーバーの記録に残して null（画面には日本語で知らせる。R-08）
function settledValue<T>(result: PromiseSettledResult<T>, message: string): T | null {
  if (result.status === "fulfilled") return result.value;
  console.error(message, result.reason);
  return null;
}

function LoadError() {
  return (
    <div className="empty" role="alert">
      <p>レシピを読み込めませんでした</p>
      <p className="muted">しばらくしてから、もう一度開いてください</p>
    </div>
  );
}

interface ResultsProps {
  list: RecipeListData;
  filtered: boolean; // 何か条件があるか
}

// 件数とカード。0件のときは、条件があるかで出す文を分ける
function Results({ list, filtered }: ResultsProps) {
  if (list.total === 0 && filtered) {
    // R-22。条件をつけたまま、レシピが1件もないときも、こちらを出す（外せば「まだレシピがありません」）
    return (
      <div className="empty">
        <p>条件に合うレシピがありません</p>
        <ClearFiltersButton />
      </div>
    );
  }

  if (list.total === 0) {
    return (
      <div className="empty">
        <p>まだレシピがありません</p>
      </div>
    );
  }

  return (
    <>
      {/* カードが消えたとき、入力の位置をここに移す（RecipeSearch）。そのため tabIndex={-1} */}
      <p className="result-count" tabIndex={-1} {...{ [FOCUS_AFTER_REMOVE]: "" }}>
        {list.total}件
      </p>
      <div className="card-grid">
        {list.recipes.map((recipe) => (
          <RecipeCard key={recipe.id} recipe={recipe} />
        ))}
      </div>
    </>
  );
}

import { connection } from "next/server";
import { fetchRecipeChoices, type RecipeChoices } from "@/lib/organize";
import { filtersToPath, hasFilters, keepExisting, parseFilters, type SearchParamsRecord } from "@/lib/recipeFilters";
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

  let choices: RecipeChoices;
  let list: RecipeListData;
  try {
    // 選べるカテゴリー・ラベルと、一覧を同時に取りに行く
    [choices, list] = await Promise.all([fetchRecipeChoices(), fetchRecipes(asked)]);
  } catch (error: unknown) {
    // 理由はサーバーの記録に残し、画面には日本語で知らせる（R-08）
    console.error("レシピの一覧を読み込めませんでした", error);
    return <LoadError />;
  }

  // もうないカテゴリー・ラベルの番号も外す（ブックマークのあとで消したときなど）
  // 外した条件があったときだけ、その条件で取り直す（ふだんは1回で済む）
  const filters = keepExisting(asked, choices.categories, choices.labels);
  if (filtersToPath(filters) !== filtersToPath(asked)) {
    try {
      list = await fetchRecipes(filters);
    } catch (error: unknown) {
      console.error("レシピの一覧を読み込めませんでした", error);
      return <LoadError />;
    }
  }

  return (
    <RecipeSearch filters={filters} categories={choices.categories} labels={choices.labels}>
      <Results list={list} filtered={hasFilters(filters)} />
    </RecipeSearch>
  );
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
      <p className="result-count">{list.total}件</p>
      <div className="card-grid">
        {list.recipes.map((recipe) => (
          <RecipeCard key={recipe.id} recipe={recipe} />
        ))}
      </div>
    </>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { formatDate } from "@/lib/format";
import { fetchRecipe, isHttpUrl, type RecipeDetail as RecipeDetailData } from "@/lib/recipes";
import { DeleteRecipeButton } from "./DeleteRecipeButton";

interface RecipeDetailProps {
  params: Promise<{ id: string }>;
}

// S-02 レシピ詳細の中身（画面設計.md 3.3）
// サーバーの側で API を呼んで、できあがった画面をブラウザに送る
// 「作った」のボタンと、★の付け外しは、あとのイシューで作る
export async function RecipeDetail({ params }: RecipeDetailProps) {
  // 開くたびに作り直す（DB の変化をすぐ画面に出すため）
  await connection();
  const { id } = await params;

  let recipe: RecipeDetailData | null;
  try {
    recipe = await fetchRecipe(id);
  } catch (error: unknown) {
    // 理由はサーバーの記録に残し、画面には日本語で知らせる（R-08）
    console.error(`レシピ（${id}）を読み込めませんでした`, error);
    return (
      <>
        <BackLink />
        <div className="empty" role="alert">
          <p>レシピを読み込めませんでした</p>
          <p className="muted">しばらくしてから、もう一度開いてください</p>
        </div>
      </>
    );
  }

  // ないときは S-10「ページが見つかりません」（app/not-found.tsx）を出す
  if (recipe === null) notFound();

  return (
    <>
      <BackLink />
      <article className="detail">
        <header className="detail__head">
          <h1 className="page-title">{recipe.name}</h1>
          {/* ★は見せるだけ。押して付け外しするのは、あとのイシューで作る */}
          <span
            className="star star--large"
            role="img"
            aria-label={recipe.favorite ? "お気に入り" : "お気に入りではない"}
          >
            {recipe.favorite ? "★" : "☆"}
          </span>
        </header>

        <div className="detail__tags">
          {/* カテゴリーがないときは「未分類」（R-10） */}
          <span className="detail__category">{recipe.category?.name ?? "未分類"}</span>
          {recipe.labels.length > 0 && (
            <ul className="chip-list" aria-label="ラベル">
              {recipe.labels.map((label) => (
                <li key={label.id} className={`chip chip--${label.color}`}>
                  {label.name}
                </li>
              ))}
            </ul>
          )}
        </div>

        <Facts recipe={recipe} />
        {/* 入力の画面（S-03・編集）へ（F-04）と、削除の確認（S-04・F-05） */}
        <div className="detail__actions">
          <Link className="button" href={`/recipes/${recipe.id}/edit`}>
            編集
          </Link>
          <DeleteRecipeButton id={recipe.id} name={recipe.name} />
        </div>
        <SourceUrl url={recipe.url} />

        <div className="detail__body">
          <section className="detail__section">
            <h2 className="section-title">材料</h2>
            <IngredientList recipe={recipe} />
          </section>
          <section className="detail__section">
            <h2 className="section-title">作り方</h2>
            <StepList recipe={recipe} />
          </section>
        </div>

        {recipe.memo && (
          <section className="detail__section">
            <h2 className="section-title">メモ</h2>
            {/* 改行は CSS（white-space: pre-wrap）でそのまま出す */}
            <p className="memo">{recipe.memo}</p>
          </section>
        )}
      </article>
    </>
  );
}

// 条件（検索・絞り込み）はまだないので、いつも条件なしの一覧へ戻る
function BackLink() {
  return (
    <Link className="back-link" href="/recipes">
      ← 一覧に戻る
    </Link>
  );
}

interface RecipeProps {
  recipe: RecipeDetailData;
}

// 何人分・最後に作った日・作った回数
function Facts({ recipe }: RecipeProps) {
  return (
    <dl className="facts">
      <div className="fact">
        <dt>何人分</dt>
        <dd>{recipe.servings ? `${recipe.servings}人分` : "—"}</dd>
      </div>
      <div className="fact">
        <dt>最後に作った日</dt>
        <dd>{recipe.lastCookedOn ? formatDate(recipe.lastCookedOn) : "まだ作っていません"}</dd>
      </div>
      <div className="fact">
        <dt>作った回数</dt>
        <dd>{recipe.cookedCount}回</dd>
      </div>
    </dl>
  );
}

// 元のレシピの URL。押すと新しいタブで開く
// http・https 以外の住所は、念のためリンクにしない（R-05）
function SourceUrl({ url }: { url: string | null }) {
  if (!url || !isHttpUrl(url)) return null;
  return (
    <p className="detail__url">
      <span className="detail__url-name">元のレシピ：</span>
      <a href={url} target="_blank" rel="noopener noreferrer">
        {url}
      </a>
    </p>
  );
}

// 材料。行を押すと ✓ が付く（F-81）。✓ は保存しない
function IngredientList({ recipe }: RecipeProps) {
  if (recipe.ingredients.length === 0) return <p className="muted">材料はまだ入っていません</p>;
  return (
    <ul className="check-list">
      {recipe.ingredients.map((ingredient) => (
        <li key={ingredient.id}>
          <label className="check-row">
            <input type="checkbox" />
            <span className="check-row__text">{ingredient.name}</span>
            {ingredient.amount && <span className="check-row__amount">{ingredient.amount}</span>}
          </label>
        </li>
      ))}
    </ul>
  );
}

// 作り方の手順。行を押すと ✓ が付いて薄くなる（F-82）。✓ は保存しない
function StepList({ recipe }: RecipeProps) {
  if (recipe.steps.length === 0) return <p className="muted">手順はまだ入っていません</p>;
  return (
    <ol className="check-list">
      {recipe.steps.map((step, index) => (
        <li key={step.id}>
          <label className="check-row check-row--step">
            <input type="checkbox" />
            {/* 上から 1・2・3 と数える。position の数が飛んでいても、番号は続けて出す */}
            <span className="check-row__num">{index + 1}</span>
            <span className="check-row__text">{step.body}</span>
          </label>
        </li>
      ))}
    </ol>
  );
}

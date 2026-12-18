"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type FormEvent, type MouseEvent } from "react";
import { saveNewRecipe } from "../recipes/new/actions";
import { NO_ERRORS, toFormErrors, type RecipeFormErrors } from "@/lib/recipeFormErrors";
import { RECIPE_LIMITS, SEND_FAILED_MESSAGE, type RecipeInput } from "@/lib/recipeInput";
import { LeaveConfirmDialog } from "./LeaveConfirmDialog";
import { IngredientRowsEditor, StepRowsEditor, type IngredientRow, type StepRow } from "./RecipeRowsEditor";

const LIST_PATH = "/recipes";

// 最初は、空の行が1つずつ（画面設計.md 3.4）
const FIRST_INGREDIENT_KEY = 0;
const FIRST_STEP_KEY = 1;
const emptyIngredients = (): IngredientRow[] => [{ key: FIRST_INGREDIENT_KEY, name: "", amount: "" }];
const emptySteps = (): StepRow[] => [{ key: FIRST_STEP_KEY, body: "" }];

// 空白（全角も）だけなら「空」（R-02）
// Rails の [[:space:]] と同じ範囲（Unicode の White_Space）で見る
// trim とは少し範囲が違い、そのままだと「送る行」と「Rails が捨てる行」がずれるため
const EDGE_SPACES = /^\p{White_Space}+|\p{White_Space}+$/gu;
function hasText(value: string): boolean {
  return value.replace(EDGE_SPACES, "") !== "";
}

// 何人分は、空か 1〜20 の整数（R-04）
function isValidServings(value: string): boolean {
  if (!hasText(value)) return true;
  if (!/^\d+$/.test(value.trim())) return false;
  const number = Number(value.trim());
  return number >= RECIPE_LIMITS.servingsMin && number <= RECIPE_LIMITS.servingsMax;
}

function FieldError({ id, messages }: { id: string; messages: string[] | undefined }) {
  if (!messages || messages.length === 0) return null;
  return (
    <p className="field-error" id={id}>
      {messages.join("／")}
    </p>
  );
}

// S-03 レシピ入力（登録）（画面設計.md 3.4）
// ブラウザの中で動く部品。入力の中身は、保存を押すまでこの画面の中だけにある
// カテゴリーとラベルは、作る画面ができてから入れる
export function RecipeForm() {
  const router = useRouter();
  const idPrefix = useId();
  // 行の目印（key）の次の番号。最初の空の行に 0 と 1 を使う
  const nextKey = useRef(2);
  const summaryRef = useRef<HTMLDivElement>(null);
  // 送っている間は true。画面の描き直しを待たずにすぐ変わるので、すばやい連打も止められる
  // （「保存中…」で押せなくなるのは描き直しのあと。その一瞬の間の2回目を、ここで止める）
  const submittingRef = useRef(false);

  const [name, setName] = useState("");
  const [servings, setServings] = useState("");
  const [url, setUrl] = useState("");
  const [memo, setMemo] = useState("");
  const [ingredients, setIngredients] = useState<IngredientRow[]>(emptyIngredients);
  const [steps, setSteps] = useState<StepRow[]>(emptySteps);
  const [focusKey, setFocusKey] = useState<number | null>(null);
  const [errors, setErrors] = useState<RecipeFormErrors>(NO_ERRORS);
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isDirty =
    [name, servings, url, memo].some(hasText) ||
    ingredients.some((row) => hasText(row.name) || hasText(row.amount)) ||
    steps.some((row) => hasText(row.body));
  // 料理名が空の間と、保存中は押せない（R-01・2回押しを防ぐ）
  const canSave = hasText(name) && !isPending;

  // タブを閉じる・再読み込みのときは、ブラウザの確認を出す（R-06）
  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  // 保存が止められたら、画面の上の理由のまとめに入力の位置を移す
  useEffect(() => {
    if (errors.summary.length > 0) summaryRef.current?.focus();
  }, [errors]);

  // 入力を最初の状態に戻す。「消して移る」と、保存できたときに使う
  // Next.js は離れた画面を隠して残すので、戻さないと次に開いたときに前の入力が出てしまう
  // （ロゴや「戻る」で離れたときは戻さない。確かめずに入力を消さないため）
  function resetForm() {
    setName("");
    setServings("");
    setUrl("");
    setMemo("");
    setIngredients(emptyIngredients());
    setSteps(emptySteps());
    setFocusKey(null);
    setErrors(NO_ERRORS);
  }

  function newKey(): number {
    const key = nextKey.current;
    nextKey.current += 1;
    return key;
  }

  function addIngredient() {
    const key = newKey();
    setIngredients([...ingredients, { key, name: "", amount: "" }]);
    setFocusKey(key);
  }

  function addStep() {
    const key = newKey();
    setSteps([...steps, { key, body: "" }]);
    setFocusKey(key);
  }

  // 何か入力したあとに、画面の中のリンクで離れるときは、確認の小窓を出す（S-07）
  function confirmLeave(event: MouseEvent<HTMLAnchorElement>) {
    if (!isDirty) return;
    event.preventDefault();
    setLeaveTo(LIST_PATH);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || submittingRef.current) return;

    if (!isValidServings(servings)) {
      setErrors({
        summary: ["何人分は1〜20の数で入れてください"],
        fields: { servings: ["何人分は1〜20の数で入れてください"] },
        rows: {},
      });
      return;
    }

    // 空の行は送らない（R-03）。Rails でも捨てるが、送る行の番号と画面の行を合わせるため
    const sentIngredients = ingredients.filter((row) => hasText(row.name) || hasText(row.amount));
    const sentSteps = steps.filter((row) => hasText(row.body));
    const input: RecipeInput = {
      name,
      servings: hasText(servings) ? Number(servings.trim()) : null,
      url,
      memo,
      ingredients: sentIngredients.map((row) => ({ name: row.name, amount: row.amount })),
      steps: sentSteps.map((row) => ({ body: row.body })),
    };

    submittingRef.current = true;
    startTransition(async () => {
      try {
        const result = await saveNewRecipe(input);
        if (result.ok) {
          // 保存できたら、入力を消してから、新しいレシピの詳細に移る（R-07）
          resetForm();
          router.push(`/recipes/${result.id}`);
          return;
        }
        setErrors(
          toFormErrors(result, {
            ingredientKeys: sentIngredients.map((row) => row.key),
            stepKeys: sentSteps.map((row) => row.key),
          }),
        );
      } catch (error: unknown) {
        // Next.js のサーバーにつながらないときなど。入力は残したまま、理由を出す（R-08）
        console.error("保存を送れませんでした", error);
        setErrors({ ...NO_ERRORS, summary: [SEND_FAILED_MESSAGE] });
      } finally {
        submittingRef.current = false;
      }
    });
  }

  const ids = {
    name: `${idPrefix}-name`,
    servings: `${idPrefix}-servings`,
    url: `${idPrefix}-url`,
    memo: `${idPrefix}-memo`,
  };

  return (
    <>
      <Link className="back-link" href={LIST_PATH} onClick={confirmLeave}>
        ← 一覧に戻る
      </Link>
      <h1 className="page-title">レシピを登録</h1>

      {/* noValidate：ブラウザの英語まじりの確認ではなく、こちらの日本語の理由を出す */}
      <form className="form" noValidate onSubmit={handleSubmit} aria-busy={isPending}>
        {errors.summary.length > 0 && (
          <div ref={summaryRef} className="form-errors" role="alert" tabIndex={-1}>
            <p className="form-errors__title">保存できませんでした</p>
            <ul>
              {errors.summary.map((message, index) => (
                <li key={index}>{message}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="field">
          <label htmlFor={ids.name}>
            料理名 <span className="required">必須</span>
          </label>
          <input
            type="text"
            id={ids.name}
            value={name}
            maxLength={RECIPE_LIMITS.name}
            autoComplete="off"
            required
            aria-invalid={Boolean(errors.fields.name)}
            aria-describedby={errors.fields.name ? `${ids.name}-error` : undefined}
            onChange={(event) => setName(event.target.value)}
          />
          <FieldError id={`${ids.name}-error`} messages={errors.fields.name} />
        </div>

        <div className="field field--short">
          <label htmlFor={ids.servings}>何人分</label>
          <input
            type="number"
            id={ids.servings}
            value={servings}
            min={RECIPE_LIMITS.servingsMin}
            max={RECIPE_LIMITS.servingsMax}
            step={1}
            inputMode="numeric"
            aria-invalid={Boolean(errors.fields.servings)}
            aria-describedby={errors.fields.servings ? `${ids.servings}-error` : undefined}
            onChange={(event) => setServings(event.target.value)}
          />
          <FieldError id={`${ids.servings}-error`} messages={errors.fields.servings} />
        </div>

        <IngredientRowsEditor
          idPrefix={idPrefix}
          rows={ingredients}
          rowErrors={errors.rows}
          focusKey={focusKey}
          onChange={setIngredients}
          onAdd={addIngredient}
        />

        <StepRowsEditor
          idPrefix={idPrefix}
          rows={steps}
          rowErrors={errors.rows}
          focusKey={focusKey}
          onChange={setSteps}
          onAdd={addStep}
        />

        <div className="field">
          <label htmlFor={ids.url}>URL（元のレシピ・動画）</label>
          <input
            type="url"
            id={ids.url}
            value={url}
            maxLength={RECIPE_LIMITS.url}
            placeholder="https://"
            inputMode="url"
            autoComplete="off"
            aria-invalid={Boolean(errors.fields.url)}
            aria-describedby={errors.fields.url ? `${ids.url}-error` : undefined}
            onChange={(event) => setUrl(event.target.value)}
          />
          <FieldError id={`${ids.url}-error`} messages={errors.fields.url} />
        </div>

        <div className="field">
          <label htmlFor={ids.memo}>メモ</label>
          <textarea
            id={ids.memo}
            value={memo}
            rows={3}
            maxLength={RECIPE_LIMITS.memo}
            aria-invalid={Boolean(errors.fields.memo)}
            aria-describedby={errors.fields.memo ? `${ids.memo}-error` : undefined}
            onChange={(event) => setMemo(event.target.value)}
          />
          <FieldError id={`${ids.memo}-error`} messages={errors.fields.memo} />
        </div>

        {!hasText(name) && <p className="muted form-hint">料理名を入れると、保存できます</p>}
        <div className="form-actions">
          <button type="submit" className="button button--primary" disabled={!canSave}>
            {isPending ? "保存中…" : "保存"}
          </button>
          <Link className="button" href={LIST_PATH} onClick={confirmLeave}>
            キャンセル
          </Link>
        </div>
      </form>

      <LeaveConfirmDialog
        open={leaveTo !== null}
        onStay={() => setLeaveTo(null)}
        onLeave={() => {
          const to = leaveTo;
          setLeaveTo(null);
          resetForm();
          if (to) router.push(to);
        }}
      />
    </>
  );
}

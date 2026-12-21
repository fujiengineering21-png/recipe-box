"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type MouseEvent,
} from "react";
import { saveNewRecipe } from "../recipes/new/actions";
import { saveRecipeEdit } from "../recipes/[id]/edit/actions";
import { NO_ERRORS, toFormErrors, type RecipeFormErrors } from "@/lib/recipeFormErrors";
import {
  emptyValues,
  findInputErrors,
  hasText,
  nextFreeKey,
  sentRows,
  snapshot,
  toCookedInput,
  toRecipeInput,
  valuesFromRecipe,
  type FormValues,
} from "@/lib/recipeFormValues";
import type { RecipeChoices } from "@/lib/organize";
import { RECIPE_LIMITS, SEND_FAILED_MESSAGE } from "@/lib/recipeInput";
import type { Category, Label, RecipeDetail, SaveRecipeResult } from "@/lib/recipes";
import { CategoryField, LabelField } from "./ChoiceFields";
import { CookedFields } from "./CookedFields";
import { FieldError } from "./FieldError";
import { LeaveConfirmDialog } from "./LeaveConfirmDialog";
import { useLeaveGuard } from "./LeaveGuard";
import { IngredientRowsEditor, StepRowsEditor } from "./RecipeRowsEditor";

const LIST_PATH = "/recipes";

// 登録か編集か。編集のときは、今のレシピと、日本時間の今日（2026-12-18 の形）を受け取る
// どちらも、選べるカテゴリーとラベル（choices）を受け取る
export type RecipeFormProps = { choices: RecipeChoices } & (
  | { mode: "create" }
  | { mode: "edit"; recipe: RecipeDetail; today: string }
);

// 登録と編集で違うところ（画面設計.md 3.4）
function formSetup(props: RecipeFormProps) {
  if (props.mode === "create") {
    return { title: "レシピを登録", backPath: LIST_PATH, backText: "← 一覧に戻る", today: null };
  }
  return {
    title: "レシピを編集",
    backPath: `/recipes/${props.recipe.id}`,
    backText: "← レシピに戻る",
    today: props.today,
  };
}

// S-03 レシピ入力（登録と編集で同じ画面。画面設計.md 3.4）
// ブラウザの中で動く部品。入力の中身は、保存を押すまでこの画面の中だけにある
export function RecipeForm(props: RecipeFormProps) {
  const router = useRouter();
  const setLeaveGuard = useLeaveGuard();
  const idPrefix = useId();
  const setup = formSetup(props);
  // 比べるもとの値。編集では、開いたときの内容。保存できたら、保存した内容にする
  // （詳細から開き直したときは、ページの側で key が変わり、この部品が作り直される）
  // （ブラウザの「戻る」では、隠れて残っていたこの部品がそのまま出る。そのときに
  //   保存した内容を「直した」と取り違えて、確認を出さないようにするため）
  const [initial, setInitial] = useState<FormValues>(() =>
    props.mode === "edit" ? valuesFromRecipe(props.recipe) : emptyValues(),
  );
  // 行の目印（key）の次の番号
  const nextKey = useRef(nextFreeKey(initial));
  const summaryRef = useRef<HTMLDivElement>(null);
  // 送っている間は true。画面の描き直しを待たずにすぐ変わるので、すばやい連打も止められる
  // （「保存中…」で押せなくなるのは描き直しのあと。その一瞬の間の2回目を、ここで止める）
  const submittingRef = useRef(false);

  const [values, setValues] = useState<FormValues>(initial);
  const [focusKey, setFocusKey] = useState<number | null>(null);
  const [errors, setErrors] = useState<RecipeFormErrors>(NO_ERRORS);
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  // 選べるカテゴリーとラベル。「＋新しく作る」（S-08）で作ったものを、この画面の中で足す
  // （ページを作り直すと入力が消えるので、作ったものはここで持つ）
  const [categories, setCategories] = useState<Category[]>(props.choices.categories);
  const [labels, setLabels] = useState<Label[]>(props.choices.labels);
  const [isPending, startTransition] = useTransition();

  // 最初の値から何か変えたか。登録では「何か入れたか」と同じになる
  const isDirty = snapshot(values) !== snapshot(initial);
  // 料理名が空の間と、保存中は押せない（R-01・2回押しを防ぐ）
  const canSave = hasText(values.name) && !isPending;

  // タブを閉じる・再読み込みのときは、ブラウザの確認を出す（R-06）
  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  // 何か直している間は、上のロゴで離れるときも確認の小窓を出す（R-06・S-07）
  useEffect(() => {
    if (!isDirty) return;
    return setLeaveGuard((href) => {
      setLeaveTo(href);
      return true;
    });
  }, [isDirty, setLeaveGuard]);

  // 画面が隠れたら、入力を最初の状態に戻す（R-06）
  // Next.js は離れた画面を消さずに隠して残す（Activity）。隠れるときに、この片づけが動く
  // 戻さないと、ブラウザの「戻る」で離れたあと、次に開いたときに古い入力が出てしまう
  // （ブラウザの「戻る」は、Next.js では止められないので、確認は出さない。機能一覧.md R-06）
  // useEffectEvent：いちばん新しい「最初の状態」（保存のあとは、保存した内容）に戻すため
  const resetWhenHidden = useEffectEvent(() => resetForm());
  useEffect(() => () => resetWhenHidden(), []);

  // 保存が止められたら、画面の上の理由のまとめに入力の位置を移す
  useEffect(() => {
    if (errors.summary.length > 0) summaryRef.current?.focus();
  }, [errors]);

  function update(changes: Partial<FormValues>) {
    setValues((current) => ({ ...current, ...changes }));
  }

  // 入力を最初の状態に戻す。「消して移る」・登録で保存できたとき・画面が隠れたときに使う
  // Next.js は離れた画面を隠して残すので、戻さないと次に開いたときに前の入力が出てしまう
  function resetForm() {
    setValues(initial);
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
    update({ ingredients: [...values.ingredients, { key, name: "", amount: "" }] });
    setFocusKey(key);
  }

  function addStep() {
    const key = newKey();
    update({ steps: [...values.steps, { key, body: "" }] });
    setFocusKey(key);
  }

  // 何か直したあとに、画面の中のリンクで離れるときは、確認の小窓を出す（S-07）
  function confirmLeave(event: MouseEvent<HTMLAnchorElement>) {
    if (!isDirty) return;
    event.preventDefault();
    setLeaveTo(setup.backPath);
  }

  // 登録か編集かで、呼ぶ Server Action を変える
  function send(): Promise<SaveRecipeResult> {
    const input = toRecipeInput(values);
    if (props.mode === "create") return saveNewRecipe(input);
    return saveRecipeEdit(String(props.recipe.id), { ...input, ...toCookedInput(values) });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || submittingRef.current) return;

    const inputErrors = findInputErrors(values, setup.today);
    if (inputErrors !== null) {
      setErrors(inputErrors);
      return;
    }

    // Rails が返す行の番号を、画面の行に読み替えるために、送る行を覚えておく
    const sent = sentRows(values);
    submittingRef.current = true;
    startTransition(async () => {
      try {
        const result = await send();
        if (result.ok) {
          // 保存できたら、そのレシピの詳細に移る（R-07）
          // 登録は、入力を消してから移る。編集は、保存した内容を比べるもとにする
          if (props.mode === "create") resetForm();
          else setInitial(values);
          router.push(`/recipes/${result.id}`);
          return;
        }
        setErrors(
          toFormErrors(result, {
            ingredientKeys: sent.ingredients.map((row) => row.key),
            stepKeys: sent.steps.map((row) => row.key),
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
    impression: `${idPrefix}-impression`,
  };

  return (
    <>
      <Link className="back-link" href={setup.backPath} onClick={confirmLeave}>
        {setup.backText}
      </Link>
      <h1 className="page-title">{setup.title}</h1>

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
            value={values.name}
            maxLength={RECIPE_LIMITS.name}
            autoComplete="off"
            required
            aria-invalid={Boolean(errors.fields.name)}
            aria-describedby={errors.fields.name ? `${ids.name}-error` : undefined}
            onChange={(event) => update({ name: event.target.value })}
          />
          <FieldError id={`${ids.name}-error`} messages={errors.fields.name} />
        </div>

        <div className="field field--short">
          <label htmlFor={ids.servings}>何人分</label>
          <input
            type="number"
            id={ids.servings}
            value={values.servings}
            min={RECIPE_LIMITS.servingsMin}
            max={RECIPE_LIMITS.servingsMax}
            step={1}
            inputMode="numeric"
            aria-invalid={Boolean(errors.fields.servings)}
            aria-describedby={errors.fields.servings ? `${ids.servings}-error` : undefined}
            onChange={(event) => update({ servings: event.target.value })}
          />
          <FieldError id={`${ids.servings}-error`} messages={errors.fields.servings} />
        </div>

        <CategoryField
          idPrefix={idPrefix}
          categories={categories}
          limit={props.choices.categoryLimit}
          value={values.categoryId}
          errors={errors.fields.category_id}
          onChange={(categoryId) => update({ categoryId })}
          onCreated={(category) => {
            // 作ったら、選んだ状態にする（S-08）
            setCategories((current) => [...current, category]);
            update({ categoryId: String(category.id) });
          }}
        />

        <LabelField
          idPrefix={idPrefix}
          labels={labels}
          limit={props.choices.labelLimit}
          value={values.labelIds}
          errors={errors.fields.label_ids}
          onChange={(labelIds) => update({ labelIds })}
          onCreated={(label) => {
            setLabels((current) => [...current, label]);
            setValues((current) => ({ ...current, labelIds: [...current.labelIds, label.id] }));
          }}
        />

        <IngredientRowsEditor
          idPrefix={idPrefix}
          rows={values.ingredients}
          rowErrors={errors.rows}
          focusKey={focusKey}
          onChange={(rows) => update({ ingredients: rows })}
          onAdd={addIngredient}
        />

        <StepRowsEditor
          idPrefix={idPrefix}
          rows={values.steps}
          rowErrors={errors.rows}
          focusKey={focusKey}
          onChange={(rows) => update({ steps: rows })}
          onAdd={addStep}
        />

        <div className="field">
          <label htmlFor={ids.url}>URL（元のレシピ・動画）</label>
          <input
            type="url"
            id={ids.url}
            value={values.url}
            maxLength={RECIPE_LIMITS.url}
            placeholder="https://"
            inputMode="url"
            autoComplete="off"
            aria-invalid={Boolean(errors.fields.url)}
            aria-describedby={errors.fields.url ? `${ids.url}-error` : undefined}
            onChange={(event) => update({ url: event.target.value })}
          />
          <FieldError id={`${ids.url}-error`} messages={errors.fields.url} />
        </div>

        <div className="field">
          <label htmlFor={ids.memo}>メモ</label>
          <textarea
            id={ids.memo}
            value={values.memo}
            rows={3}
            maxLength={RECIPE_LIMITS.memo}
            aria-invalid={Boolean(errors.fields.memo)}
            aria-describedby={errors.fields.memo ? `${ids.memo}-error` : undefined}
            onChange={(event) => update({ memo: event.target.value })}
          />
          <FieldError id={`${ids.memo}-error`} messages={errors.fields.memo} />
        </div>

        {/* 感想（#52）。メモの下に置く。詳細の画面（S-02）からも書ける */}
        <div className="field">
          <label htmlFor={ids.impression}>感想</label>
          <textarea
            id={ids.impression}
            value={values.impression}
            rows={3}
            maxLength={RECIPE_LIMITS.impression}
            aria-invalid={Boolean(errors.fields.impression)}
            aria-describedby={errors.fields.impression ? `${ids.impression}-error` : undefined}
            onChange={(event) => update({ impression: event.target.value })}
          />
          <FieldError id={`${ids.impression}-error`} messages={errors.fields.impression} />
        </div>

        {/* 作った記録は、編集のときだけ（R-33） */}
        {setup.today !== null && (
          <CookedFields
            idPrefix={idPrefix}
            today={setup.today}
            lastCookedOn={values.lastCookedOn}
            cookedCount={values.cookedCount}
            errors={errors.fields}
            onChange={update}
          />
        )}

        {!hasText(values.name) && <p className="muted form-hint">料理名を入れると、保存できます</p>}
        <div className="form-actions">
          <button type="submit" className="button button--primary" disabled={!canSave}>
            {isPending ? "保存中…" : "保存"}
          </button>
          <Link className="button" href={setup.backPath} onClick={confirmLeave}>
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

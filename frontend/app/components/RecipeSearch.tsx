"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  use,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import { rememberListPath } from "@/lib/listMemory";
import { LABEL_COLOR_NAMES } from "@/lib/organize";
import {
  countFilters,
  filtersToPath,
  NO_FILTERS,
  normalizeQuery,
  SEARCH_MAX_LENGTH,
  UNCATEGORIZED,
  type CategoryFilter,
  type RecipeFilters,
} from "@/lib/recipeFilters";
import type { Category, Label } from "@/lib/recipes";

// 入力が止まってから、絞るまでの待ち時間（R-20。試作品と同じ 0.3秒）
const SEARCH_WAIT_MS = 300;

const FILTERS_ID = "recipe-filters";

// 「条件をすべて外す」（一覧の中にある）から呼ぶ
const ClearFiltersContext = createContext<(() => void) | null>(null);

interface RecipeSearchProps {
  filters: RecipeFilters; // 住所から読んだ条件（使えないものは外してある）
  categories: Category[];
  labels: Label[];
  children: ReactNode; // 件数とカード（サーバーで作ったもの）
}

// S-01 の検索欄と絞り込み（画面設計.md 3.2）
// 条件を変えたら住所を書き換え、サーバーで一覧を作り直してもらう
// - 住所は置き換える（router.replace）。「戻る」の履歴には積まない（#36 の Q4）
// - 作り直している間は「探しています…」と出し、前の一覧を薄くする
export function RecipeSearch({ filters, categories, labels, children }: RecipeSearchProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const propsPath = filtersToPath(filters);

  // 画面に出している条件。押したらすぐ変える（住所が変わるのを待たない）
  // 続けて押したとき、前に押した分が消えないようにするため
  const [shown, setShown] = useState(filters);
  const [text, setText] = useState(filters.q); // 検索欄の中の文字（まだ送っていないものも入る）
  const [composing, setComposing] = useState(false); // 日本語の変換中
  const [open, setOpen] = useState(false); // スマホで、絞り込みを開いているか
  const [seenPath, setSeenPath] = useState(propsPath);
  const [sentPath, setSentPath] = useState(propsPath);
  const searchRef = useRef<HTMLInputElement>(null);

  // 住所が、この部品の外で変わったとき（「戻る」・上の帯の「レシピ」など）は、画面の条件をそろえる
  // 自分で送った住所が返ってきたときは、何もしない（打っている途中の文字を消さないため）
  if (propsPath !== seenPath) {
    setSeenPath(propsPath);
    if (propsPath !== sentPath) {
      setSentPath(propsPath);
      setShown(filters);
      setText(filters.q);
    }
  }

  // 詳細の「← 一覧に戻る」のために、今の一覧の住所を覚える（#36 の Q3）
  useEffect(() => {
    rememberListPath(propsPath);
  }, [propsPath]);

  function go(next: RecipeFilters) {
    const path = filtersToPath(next);
    setShown(next);
    setSentPath(path);
    startTransition(() => router.replace(path, { scroll: false }));
  }

  // 検索欄のほかの条件を変えたとき。打ったばかりの文字も一緒に送る（変換中の文字は送らない）
  function change(patch: Partial<RecipeFilters>) {
    const q = composing ? shown.q : normalizeQuery(text);
    go({ ...shown, q, ...patch });
  }

  const sendQuery = useEffectEvent((q: string) => go({ ...shown, q }));

  // 入力が止まってから 0.3秒待って絞る。1文字ごとには問い合わせない（R-20）
  // 日本語の変換中は待つ。確定してから絞る
  useEffect(() => {
    if (composing) return;
    const q = normalizeQuery(text);
    if (q === shown.q) return;
    const timer = setTimeout(() => sendQuery(q), SEARCH_WAIT_MS);
    return () => clearTimeout(timer);
  }, [text, composing, shown.q]);

  // Enter では、待たずにすぐ絞る
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (composing) return;
    const q = normalizeQuery(text);
    if (q !== shown.q) go({ ...shown, q });
  }

  // 「条件をすべて外す」：条件なしの一覧にして、入力の位置（フォーカス）を検索欄に移す
  // 押したボタンは一覧と一緒に消えるので、行き先をなくさないため
  function clearAll() {
    setText("");
    go(NO_FILTERS);
    searchRef.current?.focus();
  }

  const count = countFilters(shown);

  return (
    <ClearFiltersContext value={clearAll}>
      <form className="search" role="search" onSubmit={submit}>
        <input
          ref={searchRef}
          type="search"
          className="search__input"
          placeholder="料理名で検索"
          aria-label="料理名で検索"
          maxLength={SEARCH_MAX_LENGTH}
          autoComplete="off"
          enterKeyHint="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={(event) => {
            setComposing(false);
            setText(event.currentTarget.value);
          }}
        />
        {/* スマホだけで出す（パソコンでは、絞り込みをいつも広げておく） */}
        <button
          type="button"
          className="button filters-toggle"
          aria-expanded={open}
          aria-controls={FILTERS_ID}
          onClick={() => setOpen(!open)}
        >
          {count > 0 ? `絞り込み (${count})` : "絞り込み"}
        </button>
      </form>

      <div id={FILTERS_ID} className={open ? "filters is-open" : "filters"}>
        <div className="filters__row">
          <label className="filters__field">
            <span className="filters__name">カテゴリー</span>
            <select
              value={String(shown.category)}
              onChange={(event) => change({ category: readCategoryValue(event.target.value) })}
            >
              <option value="all">すべて</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
              <option value={UNCATEGORIZED}>未分類</option>
            </select>
          </label>
          <button
            type="button"
            className="toggle-button"
            aria-pressed={shown.fav}
            onClick={() => change({ fav: !shown.fav })}
          >
            <span aria-hidden="true">{shown.fav ? "★" : "☆"} </span>★だけ
          </button>
        </div>
        {labels.length > 0 && (
          <LabelFilter
            labels={labels}
            value={shown.labels}
            onChange={(ids) => change({ labels: ids })}
          />
        )}
      </div>

      {/* 読み上げにも、探している間だと伝える */}
      <p className="search-status" role="status">
        {isPending ? "探しています…" : ""}
      </p>
      <div className={isPending ? "search-results is-pending" : "search-results"} aria-busy={isPending}>
        {children}
      </div>
    </ClearFiltersContext>
  );
}

// 選ぶ欄の値を、条件の形にする。値はこの部品が作ったものだけ
function readCategoryValue(value: string): CategoryFilter {
  if (value === "all" || value === UNCATEGORIZED) return value;
  return Number(value);
}

interface LabelFilterProps {
  labels: Label[];
  value: number[];
  onChange: (ids: number[]) => void;
}

// ラベル：色付きのボタンを並べる。押すと選ばれ、選んだものが全部付いたレシピだけになる（F-22）
// 押されているかは aria-pressed で伝える
function LabelFilter({ labels, value, onChange }: LabelFilterProps) {
  function toggle(id: number) {
    onChange(value.includes(id) ? value.filter((chosen) => chosen !== id) : [...value, id]);
  }

  return (
    <div className="filters__row">
      <span className="filters__name" id="label-filter-name">
        ラベル（全部付いているもの）
      </span>
      <div className="chip-list" role="group" aria-labelledby="label-filter-name">
        {labels.map((label) => {
          const on = value.includes(label.id);
          return (
            <button
              key={label.id}
              type="button"
              className={`chip chip--${label.color} chip--toggle`}
              aria-pressed={on}
              aria-label={`${label.name}（${LABEL_COLOR_NAMES[label.color]}）`}
              onClick={() => toggle(label.id)}
            >
              {on && <span aria-hidden="true">✓ </span>}
              {label.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// 条件に合うレシピがないとき（R-22）の「条件をすべて外す」
export function ClearFiltersButton() {
  const clearAll = use(ClearFiltersContext);
  if (clearAll === null) return null;
  return (
    <button type="button" className="button" onClick={clearAll}>
      条件をすべて外す
    </button>
  );
}

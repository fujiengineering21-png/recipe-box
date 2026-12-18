"use client";

import { useRef, useState, useTransition, type KeyboardEvent } from "react";
import { createCategoryInline, createLabelInline } from "../organize/actions";
import { findNameCharError } from "@/lib/nameRules";
import { LABEL_COLOR_NAMES, ORGANIZE_NAME_MAX } from "@/lib/organize";
import { hasText } from "@/lib/recipeFormValues";
import type { Category, Label, LabelColor } from "@/lib/recipes";
import { ColorPicker } from "./ColorPicker";
import { FieldError } from "./FieldError";

// 入力の画面（S-03）の「カテゴリー」と「ラベル」の欄（画面設計.md 3.4）
// どちらも「＋新しく作る」で、その場で作って選べる（S-08。画面設計.md 3.9）

// 選ぶ欄の「＋新しく作る」の値。番号と重ならない文字にする
const NEW_CHOICE = "new";
const SEND_ERROR_MESSAGE = "うまく送れませんでした。しばらくしてから、もう一度お試しください";

// 日本語の変換を決める Enter・Esc か。そのときは、作る・閉じるをしない
function isComposing(event: KeyboardEvent<HTMLElement>): boolean {
  return event.nativeEvent.isComposing || event.keyCode === 229;
}

interface QuickCreateProps {
  idPrefix: string;
  kind: "category" | "label";
  onCreated: (item: Category | Label) => void;
  onClose: () => void;
}

// S-08 その場で作る欄。名前（ラベルは色も）を入れて「作る」と、すぐ保存して選んだ状態にする
// 入力の画面の <form> の中にあるので、ここでは <form> を使わない（入れ子にできないため）
// そのかわり、Enter キーで「作る」、Esc キーで「やめる」にする
function QuickCreate({ idPrefix, kind, onCreated, onClose }: QuickCreateProps) {
  const nameLabel = kind === "category" ? "カテゴリー名" : "ラベル名";
  const [name, setName] = useState("");
  const [color, setColor] = useState<LabelColor>("green");
  const [errors, setErrors] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const inputId = `${idPrefix}-${kind}-new`;

  function create() {
    if (!hasText(name) || isPending) return;
    const problem = findNameCharError(nameLabel, name, true);
    if (problem !== null) {
      setErrors([problem]);
      return;
    }
    startTransition(async () => {
      try {
        const result = kind === "category" ? await createCategoryInline(name) : await createLabelInline(name, color);
        if (result.ok) {
          onCreated(result.item);
          return;
        }
        setErrors(result.messages);
      } catch (error: unknown) {
        console.error(`${nameLabel}を作れませんでした`, error);
        setErrors([SEND_ERROR_MESSAGE]);
      }
    });
  }

  // 名前の欄と色のボタンのキーを、この欄のまとまりで受け取る
  // 色のボタン（ラジオ）で Enter を押しても、ブラウザは外側の <form> を送る（入力の画面の「保存」になる）ため
  // 「作る」「やめる」のボタンの Enter は、ブラウザが押したことにするので、ここでは止めない
  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (isComposing(event)) return;
    if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
      // 入力の画面の「保存」にならないように止める
      event.preventDefault();
      create();
    } else if (event.key === "Escape" && !isPending) {
      event.preventDefault();
      onClose();
    }
  }

  return (
    <div className="quick-create" role="group" aria-labelledby={`${inputId}-label`} onKeyDown={handleKey}>
      <label id={`${inputId}-label`} className="field__label" htmlFor={inputId}>
        新しい{nameLabel}
      </label>
      <input
        type="text"
        id={inputId}
        value={name}
        maxLength={ORGANIZE_NAME_MAX}
        autoComplete="off"
        autoFocus
        aria-invalid={errors.length > 0}
        aria-describedby={errors.length > 0 ? `${inputId}-error` : undefined}
        onChange={(event) => {
          setName(event.target.value);
          setErrors([]);
        }}
      />
      {kind === "label" && (
        <ColorPicker name={`${inputId}-color`} value={color} disabled={isPending} onChange={setColor} />
      )}
      <div className="quick-create__buttons">
        <button
          type="button"
          className="button button--primary button--small"
          onClick={create}
          disabled={isPending || !hasText(name)}
        >
          {isPending ? "作成中…" : "作る"}
        </button>
        <button type="button" className="button button--small" onClick={onClose} disabled={isPending}>
          やめる
        </button>
      </div>
      <FieldError id={`${inputId}-error`} messages={errors.length > 0 ? errors : undefined} />
    </div>
  );
}

interface CategoryFieldProps {
  idPrefix: string;
  categories: Category[];
  limit: number;
  value: string; // 選んだカテゴリーの番号。"" は「選ばない」（未分類。R-10）
  errors: string[] | undefined;
  onChange: (value: string) => void;
  onCreated: (category: Category) => void;
}

// カテゴリー：選ぶ欄。「選ばない」も選べる。欄の中に「＋新しく作る」
export function CategoryField({ idPrefix, categories, limit, value, errors, onChange, onCreated }: CategoryFieldProps) {
  const [creating, setCreating] = useState(false);
  // 作り終わった・やめたあとは、選ぶ欄に入力の位置（フォーカス）を戻す
  const selectRef = useRef<HTMLSelectElement>(null);
  const selectId = `${idPrefix}-category`;
  const canCreate = categories.length < limit;

  return (
    <div className="field">
      <label htmlFor={selectId}>カテゴリー</label>
      <select
        ref={selectRef}
        id={selectId}
        className="select"
        value={value}
        aria-invalid={Boolean(errors)}
        aria-describedby={errors ? `${selectId}-error` : undefined}
        onChange={(event) => {
          // 「＋新しく作る」は選んだことにせず、その場で作る欄を開く
          if (event.target.value === NEW_CHOICE) setCreating(true);
          else onChange(event.target.value);
        }}
      >
        <option value="">選ばない（未分類）</option>
        {categories.map((category) => (
          <option key={category.id} value={String(category.id)}>
            {category.name}
          </option>
        ))}
        <option value={NEW_CHOICE} disabled={!canCreate}>
          {canCreate ? "＋新しく作る" : `＋新しく作る（${limit}個までです）`}
        </option>
      </select>
      <FieldError id={`${selectId}-error`} messages={errors} />
      {creating && (
        <QuickCreate
          idPrefix={idPrefix}
          kind="category"
          onClose={() => {
            setCreating(false);
            selectRef.current?.focus();
          }}
          onCreated={(item) => {
            setCreating(false);
            onCreated({ id: item.id, name: item.name });
            selectRef.current?.focus();
          }}
        />
      )}
    </div>
  );
}

interface LabelFieldProps {
  idPrefix: string;
  labels: Label[];
  limit: number;
  value: number[]; // 選んだラベルの番号
  errors: string[] | undefined;
  onChange: (value: number[]) => void;
  onCreated: (label: Label) => void;
}

// ラベル：色付きのボタンを並べ、押して選ぶ（いくつでも）。最後に「＋新しく作る」
// 押されているかは aria-pressed で伝える（読み上げで「オン」「オフ」と分かる）
export function LabelField({ idPrefix, labels, limit, value, errors, onChange, onCreated }: LabelFieldProps) {
  const [creating, setCreating] = useState(false);
  // 作り終わった・やめたあとは、「＋新しく作る」に入力の位置（フォーカス）を戻す
  // （作る欄を閉じると、このボタンがもう一度出る。出たあとで移すので、描き直しのあとに行う）
  const returnFocusRef = useRef(false);
  const groupId = `${idPrefix}-labels`;
  const canCreate = labels.length < limit;

  function toggle(id: number) {
    onChange(value.includes(id) ? value.filter((chosen) => chosen !== id) : [...value, id]);
  }

  return (
    <div className="field">
      <span id={groupId} className="field__label">
        ラベル
      </span>
      <div
        className="label-choices"
        role="group"
        aria-labelledby={groupId}
        aria-describedby={errors ? `${groupId}-error` : undefined}
      >
        {labels.length === 0 && <span className="muted">まだラベルはありません</span>}
        {labels.map((label) => (
          <button
            key={label.id}
            type="button"
            className={`chip chip--${label.color} label-choice`}
            aria-pressed={value.includes(label.id)}
            aria-label={`${label.name}（${LABEL_COLOR_NAMES[label.color]}）`}
            onClick={() => toggle(label.id)}
          >
            <span className="label-choice__mark" aria-hidden="true">
              {value.includes(label.id) ? "✓" : "＋"}
            </span>
            {label.name}
          </button>
        ))}
        {!creating && (
          <button
            ref={(button) => {
              if (button && returnFocusRef.current) {
                returnFocusRef.current = false;
                button.focus();
              }
            }}
            type="button"
            className="button button--small"
            onClick={() => setCreating(true)}
            disabled={!canCreate}
          >
            ＋新しく作る
          </button>
        )}
      </div>
      {!canCreate && <p className="muted form-hint">ラベルは{limit}個までです</p>}
      <FieldError id={`${groupId}-error`} messages={errors} />
      {creating && (
        <QuickCreate
          idPrefix={idPrefix}
          kind="label"
          onClose={() => {
            returnFocusRef.current = true;
            setCreating(false);
          }}
          onCreated={(item) => {
            returnFocusRef.current = true;
            setCreating(false);
            if ("color" in item) onCreated({ id: item.id, name: item.name, color: item.color });
          }}
        />
      )}
    </div>
  );
}

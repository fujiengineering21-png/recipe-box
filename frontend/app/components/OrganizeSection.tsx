"use client";

import { useEffect, useId, useRef, useState, useTransition, type FormEvent, type KeyboardEvent } from "react";
import {
  addCategory,
  addLabel,
  editLabel,
  removeCategory,
  removeLabel,
  renameCategory,
  type RemoveItemResult,
} from "../organize/actions";
import { findNameCharError } from "@/lib/nameRules";
import {
  LABEL_COLOR_NAMES,
  ORGANIZE_NAME_MAX,
  type CategoryItem,
  type LabelItem,
  type OrganizeList,
  type OrganizeSaveResult,
} from "@/lib/organize";
import { hasText } from "@/lib/recipeFormValues";
import type { LabelColor } from "@/lib/recipes";
import { ColorPicker } from "./ColorPicker";
import { OrganizeDeleteDialog } from "./OrganizeDeleteDialog";
import { useToast } from "./Toast";

// 整理の画面（S-05）の片方。カテゴリーとラベルで同じ部品を使う（画面設計.md 3.6）
// 一覧は、ページ（サーバー）から受け取る。作る・変える・消すと、Server Action が画面を作り直す
export type OrganizeSectionProps =
  | { kind: "category"; list: OrganizeList<CategoryItem> }
  | { kind: "label"; list: OrganizeList<LabelItem> };

// カテゴリーには色がない。ここでは、ラベルと同じ形にそろえて扱う
interface Item {
  id: number;
  name: string;
  color: LabelColor | null;
  recipesCount: number;
}

type SaveResult = OrganizeSaveResult<CategoryItem | LabelItem>;

// カテゴリーとラベルで違うところ
interface SectionSetup {
  title: string;
  nameLabel: string;
  editText: string;
  emptyText: string;
  limitText: (limit: number) => string;
  deleteNote: (count: number) => string;
  save: (id: number | null, name: string, color: LabelColor) => Promise<SaveResult>;
  remove: (id: number) => Promise<RemoveItemResult>;
}

const SETUPS: Record<OrganizeSectionProps["kind"], SectionSetup> = {
  category: {
    title: "カテゴリー",
    nameLabel: "カテゴリー名",
    editText: "名前を変える",
    emptyText: "まだカテゴリーはありません",
    limitText: (limit) => `カテゴリーは${limit}個までです`,
    deleteNote: (count) => `${count}件のレシピが未分類になります`,
    save: (id, name) => (id === null ? addCategory(name) : renameCategory(id, name)),
    remove: removeCategory,
  },
  label: {
    title: "ラベル",
    nameLabel: "ラベル名",
    editText: "編集",
    emptyText: "まだラベルはありません",
    limitText: (limit) => `ラベルは${limit}個までです`,
    deleteNote: (count) => `${count}件のレシピから外れます`,
    save: (id, name, color) => (id === null ? addLabel(name, color) : editLabel(id, name, color)),
    remove: removeLabel,
  },
};

const FIRST_COLOR: LabelColor = "green";
const SEND_ERROR_MESSAGE = "うまく送れませんでした。しばらくしてから、もう一度お試しください";

interface Draft {
  name: string;
  color: LabelColor;
}

function toItems(props: OrganizeSectionProps): Item[] {
  if (props.kind === "label") return props.list.items;
  return props.list.items.map((item) => ({ ...item, color: null }));
}

export function OrganizeSection(props: OrganizeSectionProps) {
  const setup = SETUPS[props.kind];
  const items = toItems(props);
  const { limit } = props.list;
  const isLabel = props.kind === "label";
  const atLimit = items.length >= limit;

  const idPrefix = useId();
  const showToast = useToast();
  const [isPending, startTransition] = useTransition();
  // 送っている間は true。描き直しを待たずにすぐ変わるので、すばやい連打も止められる
  const sendingRef = useRef(false);

  const [draft, setDraft] = useState<Draft>({ name: "", color: FIRST_COLOR });
  const [addErrors, setAddErrors] = useState<string[]>([]);
  // 名前を変えている行。null なら、どの行も変えていない
  const [editing, setEditing] = useState<({ id: number } & Draft) | null>(null);
  const [editErrors, setEditErrors] = useState<string[]>([]);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // 変え終わった・消し終わったあとに、入力の位置（フォーカス）を移す先
  // 移さないと、入力の位置が画面のどこにもなくなり、キーボードで続けて操作しにくいため
  // - 番号：その行の「名前を変える」（「編集」）ボタン
  // - "heading"：この欄の見出し（消した行はもうないため）
  // - "add"：新しく作る欄の名前の欄。続けて作れるようにする
  //   「追加」ボタンは、名前が空になると押せなくなり、フォーカスを持てないため
  const focusAfterRef = useRef<number | "heading" | "add" | null>(null);
  const editButtonsRef = useRef(new Map<number, HTMLButtonElement>());
  const headingRef = useRef<HTMLHeadingElement>(null);
  const addInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const target = focusAfterRef.current;
    // 送っている間はボタンが押せない（フォーカスも移せない）ので、送り終わるまで待つ
    if (target === null || editing !== null || deleting !== null || isPending) return;
    focusAfterRef.current = null;
    const addInput = addInputRef.current;
    if (target === "add" && addInput !== null && !addInput.disabled) addInput.focus();
    // 上限に届いて名前の欄が使えないときも、見出しへ
    else if (target === "heading" || target === "add") headingRef.current?.focus();
    else editButtonsRef.current.get(target)?.focus();
  });

  // 送る前に、画面でわかる誤りを見る（1段目の関所）
  function findErrors(name: string): string[] {
    const problem = findNameCharError(setup.nameLabel, name, true);
    return problem === null ? [] : [problem];
  }

  // 送って、結果を受け取る。止められたら理由を返す。できたら []
  function send(id: number | null, value: Draft, onDone: (messages: string[]) => void) {
    if (sendingRef.current) return;
    sendingRef.current = true;
    startTransition(async () => {
      try {
        const result = await setup.save(id, value.name, value.color);
        if (!result.ok && result.gone) showToast(result.messages[0] ?? "もう削除されています");
        onDone(result.ok || result.gone ? [] : result.messages);
      } catch (error: unknown) {
        // Next.js のサーバーにつながらないときなど。入力は残したまま、理由を出す（R-08）
        console.error(`${setup.title}を保存できませんでした`, error);
        onDone([SEND_ERROR_MESSAGE]);
      } finally {
        sendingRef.current = false;
      }
    });
  }

  function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hasText(draft.name) || atLimit) return;
    const errors = findErrors(draft.name);
    if (errors.length > 0) {
      setAddErrors(errors);
      return;
    }
    send(null, draft, (messages) => {
      setAddErrors(messages);
      if (messages.length === 0) {
        setDraft({ name: "", color: draft.color });
        focusAfterRef.current = "add";
      }
    });
  }

  function startEdit(item: Item) {
    setEditing({ id: item.id, name: item.name, color: item.color ?? FIRST_COLOR });
    setEditErrors([]);
  }

  function cancelEdit() {
    if (editing !== null) focusAfterRef.current = editing.id;
    setEditing(null);
    setEditErrors([]);
  }

  function handleEditSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editing === null || !hasText(editing.name)) return;
    const errors = findErrors(editing.name);
    if (errors.length > 0) {
      setEditErrors(errors);
      return;
    }
    const { id } = editing;
    send(id, editing, (messages) => {
      setEditErrors(messages);
      if (messages.length === 0) {
        focusAfterRef.current = id;
        setEditing(null);
      }
    });
  }

  // Esc キーで、名前を変えるのをやめる（画面設計.md 3.6）
  function handleEditKey(event: KeyboardEvent<HTMLFormElement>) {
    // 日本語の変換を取り消す Esc では、やめない
    if (event.key !== "Escape" || event.nativeEvent.isComposing || isPending) return;
    event.preventDefault();
    cancelEdit();
  }

  function closeDelete() {
    if (sendingRef.current) return;
    setDeleting(null);
    setDeleteError(null);
  }

  function handleDelete() {
    if (deleting === null || sendingRef.current) return;
    const target = deleting;
    sendingRef.current = true;
    setDeleteError(null);
    startTransition(async () => {
      try {
        const result = await setup.remove(target.id);
        if (result.ok || result.gone) {
          focusAfterRef.current = "heading";
          setDeleting(null);
          if (editing?.id === target.id) setEditing(null);
          showToast(result.ok ? "削除しました" : result.message);
          return;
        }
        setDeleteError(result.message);
      } catch (error: unknown) {
        console.error(`${setup.title}を削除できませんでした`, error);
        setDeleteError(SEND_ERROR_MESSAGE);
      } finally {
        sendingRef.current = false;
      }
    });
  }

  const headingId = `${idPrefix}-heading`;
  const addNameId = `${idPrefix}-add-name`;

  return (
    <section className="organize" aria-labelledby={headingId}>
      <h2 id={headingId} ref={headingRef} className="section-title" tabIndex={-1}>
        {setup.title}
        <span className="organize__count">
          {items.length} / {limit}
        </span>
      </h2>

      {items.length === 0 ? (
        <p className="muted">{setup.emptyText}</p>
      ) : (
        <ul className="organize__list">
          {items.map((item) =>
            editing?.id === item.id ? (
              <li key={item.id} className="organize__row organize__row--editing">
                <form className="organize__edit" onSubmit={handleEditSave} onKeyDown={handleEditKey}>
                  <label className="visually-hidden" htmlFor={`${idPrefix}-edit-${item.id}`}>
                    {setup.nameLabel}
                  </label>
                  <input
                    type="text"
                    id={`${idPrefix}-edit-${item.id}`}
                    value={editing.name}
                    maxLength={ORGANIZE_NAME_MAX}
                    autoComplete="off"
                    autoFocus
                    aria-invalid={editErrors.length > 0}
                    aria-describedby={editErrors.length > 0 ? `${idPrefix}-edit-error` : undefined}
                    onChange={(event) => {
                      setEditing({ ...editing, name: event.target.value });
                      setEditErrors([]);
                    }}
                  />
                  {isLabel && (
                    <ColorPicker
                      name={`${idPrefix}-edit-color`}
                      value={editing.color}
                      disabled={isPending}
                      onChange={(color) => setEditing({ ...editing, color })}
                    />
                  )}
                  <div className="organize__buttons">
                    <button
                      type="submit"
                      className="button button--primary button--small"
                      disabled={isPending || !hasText(editing.name)}
                    >
                      {isPending ? "保存中…" : "保存"}
                    </button>
                    <button type="button" className="button button--small" onClick={cancelEdit} disabled={isPending}>
                      やめる
                    </button>
                  </div>
                  {editErrors.length > 0 && (
                    <p id={`${idPrefix}-edit-error`} className="field-error" role="alert">
                      {editErrors.join("／")}
                    </p>
                  )}
                </form>
              </li>
            ) : (
              <li key={item.id} className="organize__row">
                {item.color === null ? (
                  <span className="organize__name">{item.name}</span>
                ) : (
                  <span className={`chip chip--${item.color} organize__name`}>
                    <span className="visually-hidden">{LABEL_COLOR_NAMES[item.color]}の</span>
                    {item.name}
                  </span>
                )}
                <span className="organize__recipes muted">{item.recipesCount}件</span>
                <div className="organize__buttons">
                  <button
                    ref={(button) => {
                      if (button) editButtonsRef.current.set(item.id, button);
                      else editButtonsRef.current.delete(item.id);
                    }}
                    type="button"
                    className="button button--small"
                    onClick={() => startEdit(item)}
                    disabled={isPending}
                    aria-label={`「${item.name}」の${setup.editText}`}
                  >
                    {setup.editText}
                  </button>
                  <button
                    type="button"
                    className="button button--danger button--small"
                    onClick={() => setDeleting(item)}
                    disabled={isPending}
                    aria-label={`「${item.name}」の削除`}
                  >
                    削除
                  </button>
                </div>
              </li>
            ),
          )}
        </ul>
      )}

      {/* 新しく作る欄（画面設計.md 3.6）。上限に届いたら、追加を押せなくして理由を出す（R-04） */}
      <form className="organize__add" onSubmit={handleAdd}>
        <label className="field__label" htmlFor={addNameId}>
          新しい{setup.nameLabel}
        </label>
        <input
          type="text"
          id={addNameId}
          ref={addInputRef}
          value={draft.name}
          maxLength={ORGANIZE_NAME_MAX}
          autoComplete="off"
          disabled={atLimit}
          aria-invalid={addErrors.length > 0}
          aria-describedby={atLimit || addErrors.length > 0 ? `${idPrefix}-add-error` : undefined}
          onChange={(event) => {
            setDraft({ ...draft, name: event.target.value });
            setAddErrors([]);
          }}
        />
        {isLabel && (
          <ColorPicker
            name={`${idPrefix}-add-color`}
            value={draft.color}
            disabled={atLimit || isPending}
            onChange={(color) => setDraft({ ...draft, color })}
          />
        )}
        <div className="organize__buttons">
          <button
            type="submit"
            className="button button--primary"
            disabled={atLimit || isPending || !hasText(draft.name)}
          >
            {isPending && editing === null && deleting === null ? "追加中…" : "追加"}
          </button>
        </div>
        {(atLimit || addErrors.length > 0) && (
          <p id={`${idPrefix}-add-error`} className="field-error" role={atLimit ? undefined : "alert"}>
            {atLimit ? setup.limitText(limit) : addErrors.join("／")}
          </p>
        )}
      </form>

      <OrganizeDeleteDialog
        target={deleting && { name: deleting.name, note: setup.deleteNote(deleting.recipesCount) }}
        pending={isPending}
        error={deleteError}
        onConfirm={handleDelete}
        onCancel={closeDelete}
      />
    </section>
  );
}

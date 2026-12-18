"use client";

import { RECIPE_LIMITS } from "@/lib/recipeInput";

// 入力の画面の、材料と手順の行（F-06・F-07）
// 行の中身は、親（RecipeForm）が持つ。ここは見せることと、変えたいことを親に伝えることだけ

export interface IngredientRow {
  key: number; // 画面の中だけで使う目印。DB の番号ではない
  name: string;
  amount: string;
}

export interface StepRow {
  key: number;
  body: string;
}

// 新しい並びで、index 番目と、その上か下を入れ替える
export function moveRow<T>(rows: readonly T[], index: number, delta: -1 | 1): T[] {
  const to = index + delta;
  if (to < 0 || to >= rows.length) return [...rows];
  const next = [...rows];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

interface RowButtonsProps {
  label: string; // 例：「材料2」
  index: number;
  total: number;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
}

function RowButtons({ label, index, total, onMove, onRemove }: RowButtonsProps) {
  return (
    <div className="row-buttons">
      <button type="button" className="icon-button" aria-label={`${label}を上へ`} disabled={index === 0} onClick={() => onMove(-1)}>
        ↑
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label={`${label}を下へ`}
        disabled={index === total - 1}
        onClick={() => onMove(1)}
      >
        ↓
      </button>
      <button type="button" className="icon-button" aria-label={`${label}を消す`} onClick={onRemove}>
        ×
      </button>
    </div>
  );
}

function RowErrors({ id, messages }: { id: string; messages: string[] | undefined }) {
  if (!messages || messages.length === 0) return null;
  return (
    <p className="field-error edit-row__error" id={id}>
      {messages.join("／")}
    </p>
  );
}

interface RowsEditorProps<T> {
  idPrefix: string;
  rows: T[];
  rowErrors: Record<number, string[]>;
  focusKey: number | null; // 「＋追加」で足した行。その行の最初の欄に入力の位置を移す
  onChange: (rows: T[]) => void;
  onAdd: () => void;
}

export function IngredientRowsEditor({ idPrefix, rows, rowErrors, focusKey, onChange, onAdd }: RowsEditorProps<IngredientRow>) {
  const atLimit = rows.length >= RECIPE_LIMITS.ingredientRows;
  const update = (key: number, field: "name" | "amount", value: string) =>
    onChange(rows.map((row) => (row.key === key ? { ...row, [field]: value } : row)));

  return (
    <div className="field">
      <span className="field__label">材料</span>
      <div className="edit-rows">
        {rows.map((row, index) => {
          const label = `材料${index + 1}`;
          const errorId = `${idPrefix}-ingredient-${row.key}-error`;
          const hasError = Boolean(rowErrors[row.key]);
          return (
            <div key={row.key} className="edit-row-wrap">
              <div className="edit-row">
                <input
                  type="text"
                  className="edit-row__name"
                  value={row.name}
                  placeholder="名前（例：玉ねぎ）"
                  aria-label={`${label}の名前`}
                  maxLength={RECIPE_LIMITS.ingredientName}
                  aria-invalid={hasError}
                  aria-describedby={hasError ? errorId : undefined}
                  autoFocus={row.key === focusKey}
                  onChange={(event) => update(row.key, "name", event.target.value)}
                />
                <input
                  type="text"
                  className="edit-row__amount"
                  value={row.amount}
                  placeholder="分量（例：1/2個）"
                  aria-label={`${label}の分量`}
                  maxLength={RECIPE_LIMITS.ingredientAmount}
                  onChange={(event) => update(row.key, "amount", event.target.value)}
                />
                <RowButtons
                  label={label}
                  index={index}
                  total={rows.length}
                  onMove={(delta) => onChange(moveRow(rows, index, delta))}
                  onRemove={() => onChange(rows.filter((other) => other.key !== row.key))}
                />
              </div>
              <RowErrors id={errorId} messages={rowErrors[row.key]} />
            </div>
          );
        })}
      </div>
      <AddButton label="＋材料を追加" atLimit={atLimit} limitText={`材料は${RECIPE_LIMITS.ingredientRows}行までです`} onAdd={onAdd} />
    </div>
  );
}

export function StepRowsEditor({ idPrefix, rows, rowErrors, focusKey, onChange, onAdd }: RowsEditorProps<StepRow>) {
  const atLimit = rows.length >= RECIPE_LIMITS.stepRows;
  const update = (key: number, body: string) => onChange(rows.map((row) => (row.key === key ? { ...row, body } : row)));

  return (
    <div className="field">
      <span className="field__label">作り方の手順</span>
      <div className="edit-rows">
        {rows.map((row, index) => {
          const label = `手順${index + 1}`;
          const errorId = `${idPrefix}-step-${row.key}-error`;
          const hasError = Boolean(rowErrors[row.key]);
          return (
            <div key={row.key} className="edit-row-wrap">
              <div className="edit-row edit-row--step">
                {/* 番号は自動で付く。入れ替えると付け直す（F-07） */}
                <span className="edit-row__num" aria-hidden="true">
                  {index + 1}
                </span>
                <textarea
                  className="edit-row__step"
                  rows={2}
                  value={row.body}
                  placeholder={label}
                  aria-label={label}
                  maxLength={RECIPE_LIMITS.step}
                  aria-invalid={hasError}
                  aria-describedby={hasError ? errorId : undefined}
                  autoFocus={row.key === focusKey}
                  onChange={(event) => update(row.key, event.target.value)}
                />
                <RowButtons
                  label={label}
                  index={index}
                  total={rows.length}
                  onMove={(delta) => onChange(moveRow(rows, index, delta))}
                  onRemove={() => onChange(rows.filter((other) => other.key !== row.key))}
                />
              </div>
              <RowErrors id={errorId} messages={rowErrors[row.key]} />
            </div>
          );
        })}
      </div>
      <AddButton label="＋手順を追加" atLimit={atLimit} limitText={`手順は${RECIPE_LIMITS.stepRows}個までです`} onAdd={onAdd} />
    </div>
  );
}

interface AddButtonProps {
  label: string;
  atLimit: boolean;
  limitText: string;
  onAdd: () => void;
}

// 上限まで来たら押せなくして、理由を出す（R-04）
function AddButton({ label, atLimit, limitText, onAdd }: AddButtonProps) {
  return (
    <div className="field__inline">
      <button type="button" className="button button--small" disabled={atLimit} onClick={onAdd}>
        {label}
      </button>
      {atLimit && <span className="muted">{limitText}</span>}
    </div>
  );
}

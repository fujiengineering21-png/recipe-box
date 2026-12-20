"use client";

import { useEffect, useId, useRef } from "react";
import { DialogCloseButton } from "./DialogCloseButton";

export interface DeleteTarget {
  name: string;
  note: string; // 「3件のレシピが未分類になります」など
}

interface OrganizeDeleteDialogProps {
  target: DeleteTarget | null; // null なら閉じている
  pending: boolean;
  error: string | null;
  onConfirm: () => void; // 「削除する」
  onCancel: () => void; // 「やめる」・×・Esc キー
}

// S-06 カテゴリー・ラベル削除の確認（画面設計.md 3.7）
// ブラウザに元からある <dialog> を使う。開いている間、うしろの画面は押せない
export function OrganizeDeleteDialog({ target, pending, error, onConfirm, onCancel }: OrganizeDeleteDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const open = target !== null;
  // カテゴリーとラベルで1つずつ置くので、名前が重ならないようにする
  const idPrefix = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // 押し間違えて消さないよう、最初は「やめる」を選んだ状態にする
      cancelRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={`${idPrefix}-title`}
      aria-describedby={`${idPrefix}-note`}
      // Esc キー・× で閉じたときも、「やめる」と同じにする
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <DialogCloseButton onClick={onCancel} disabled={pending} />
      <p id={`${idPrefix}-title`} className="dialog__title">
        「{target?.name}」を削除しますか？
      </p>
      <p id={`${idPrefix}-note`} className="dialog__note">
        {target?.note}
      </p>
      {error && (
        <p className="field-error dialog__error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog__actions">
        <button ref={cancelRef} type="button" className="button" onClick={onCancel} disabled={pending}>
          やめる
        </button>
        <button type="button" className="button button--primary" onClick={onConfirm} disabled={pending}>
          {pending ? "削除中…" : "削除する"}
        </button>
      </div>
    </dialog>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { DialogCloseButton } from "./DialogCloseButton";

interface LeaveConfirmDialogProps {
  open: boolean;
  onLeave: () => void; // 「消して移る」
  onStay: () => void; // 「入力に戻る」・×・Esc キー
}

// S-07 入力が消える確認（画面設計.md 3.8・R-06）
// ブラウザに元からある <dialog> を使う。開いている間、うしろの画面は押せない
export function LeaveConfirmDialog({ open, onLeave, onStay }: LeaveConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const stayRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // 間違えて消さないよう、最初は「入力に戻る」を選んだ状態にする
      stayRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby="leave-confirm-title"
      // Esc キー・× で閉じたときも、「入力に戻る」と同じにする
      onCancel={(event) => {
        event.preventDefault();
        onStay();
      }}
    >
      <DialogCloseButton onClick={onStay} />
      <p id="leave-confirm-title" className="dialog__title">
        入力が消えます。よろしいですか？
      </p>
      <div className="dialog__actions">
        <button ref={stayRef} type="button" className="button" onClick={onStay}>
          入力に戻る
        </button>
        <button type="button" className="button button--primary" onClick={onLeave}>
          消して移る
        </button>
      </div>
    </dialog>
  );
}

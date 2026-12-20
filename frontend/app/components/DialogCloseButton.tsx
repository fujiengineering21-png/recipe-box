"use client";

interface DialogCloseButtonProps {
  onClick: () => void; // 「やめる」「入力に戻る」と同じ動き
  disabled?: boolean; // 削除している間など、「やめる」が押せないときは、これも押せない
}

// 小窓の右上の ×（画面設計.md 3.1「小窓の共通ルール」）
// × と Esc キーは、「やめる」と同じ動きにする
export function DialogCloseButton({ onClick, disabled = false }: DialogCloseButtonProps) {
  return (
    <button type="button" className="icon-button dialog__close" aria-label="閉じる" onClick={onClick} disabled={disabled}>
      ×
    </button>
  );
}

// 欄のすぐ下に出す、赤い文字の理由（画面設計.md 3.4・R-08）
// id は、欄の aria-describedby から指す
export function FieldError({ id, messages }: { id: string; messages: string[] | undefined }) {
  if (!messages || messages.length === 0) return null;
  return (
    <p className="field-error" id={id}>
      {messages.join("／")}
    </p>
  );
}

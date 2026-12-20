import { ReloadButton } from "./ReloadButton";

interface LoadErrorProps {
  message: string; // 「レシピを読み込めませんでした」など
}

// 読み込みに失敗したときの知らせ（画面設計.md 3.1「読み込みと失敗の共通ルール」）
// つながらない・時間切れ（10秒）・形が違うときに出す。どれも同じ文にする（API設計.md 1.5）
export function LoadError({ message }: LoadErrorProps) {
  return (
    <div className="empty" role="alert">
      <p>{message}</p>
      <p className="muted">しばらくしてから、もう一度読み込んでください</p>
      <ReloadButton />
    </div>
  );
}

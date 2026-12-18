import Link from "next/link";

// S-10 見つからない（画面設計.md 3.11）
// 住所が間違っているときと、ないレシピの番号を開いたときに出る
export default function NotFound() {
  return (
    <main className="page">
      <div className="empty">
        <h1 className="page-title">ページが見つかりません</h1>
        <p className="muted">住所が間違っているか、レシピが削除された可能性があります</p>
        <Link className="button button--primary" href="/recipes">
          レシピ一覧へ
        </Link>
      </div>
    </main>
  );
}

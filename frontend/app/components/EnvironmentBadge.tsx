import { connection } from "next/server";
import { fetchServerEnvironment } from "@/lib/status";

// 上の帯の「開発用」の印（画面設計.md 3.1。機能一覧.md F-61）
// 開発用の DB につないでいるときだけ出す。自分用（本物のレシピ）では出さない
// 「印がない＝本物」と見分けられるようにして、開発用と取り違えないようにする
export async function EnvironmentBadge() {
  // 開くたびに聞き直す（起動のしかたを変えたら、すぐに変わるように）
  await connection();
  const environment = await fetchServerEnvironment();
  if (environment !== "development") return null;

  return (
    <span className="env-badge">
      開発用
      <span className="visually-hidden">（見本のデータです。本物のレシピではありません）</span>
    </span>
  );
}

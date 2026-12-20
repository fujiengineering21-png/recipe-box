import { connection } from "next/server";
import { getServerEnvironment } from "@/lib/status";

// 上の帯の、DB の種類の印（画面設計.md 3.1。機能一覧.md F-61）
// - 開発用の DB：「開発用」
// - 自分用（本物のレシピ）と公開デモ：印は出さない（公開デモは、帯の下に案内を出す。DemoNotice）
// - どの DB か確かめられないとき：「DB を確認できません」
// 「印がない＝確かに自分用（本物）」と見分けられるようにして、開発用と取り違えないようにする
export async function EnvironmentBadge() {
  // 開くたびに聞き直す（起動のしかたを変えたら、すぐに変わるように）
  await connection();
  const environment = await getServerEnvironment();

  if (environment === "personal" || environment === "production") return null;

  if (environment === "development") {
    return (
      <span className="env-badge">
        開発用
        <span className="visually-hidden">（見本のデータです。本物のレシピではありません）</span>
      </span>
    );
  }

  // 答えがない・形が違う・test のとき。裏側が止まっているか、古い版のことが多い
  return (
    <span className="env-badge env-badge--unknown">
      DB を確認できません
      <span className="visually-hidden">（開発用か自分用かを確かめられません。裏側が動いているかを見てください）</span>
    </span>
  );
}

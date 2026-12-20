import { connection } from "next/server";
import { getServerEnvironment } from "@/lib/status";

// 公開デモの案内の帯（機能一覧.md F-62。画面設計.md 3.1）
// - 公開デモ（Rails の production）のときだけ、上の帯のすぐ下に出す
// - 自分の PC（開発用・自分用）で動かすときと、どの DB か確かめられないときは出さない
// - 公開デモは誰でも書き換えられるので、本物の情報を入れないように伝える
export async function DemoNotice() {
  // 開くたびに聞き直す（EnvironmentBadge と同じ。答えは React cache で1回にまとまる）
  await connection();
  const environment = await getServerEnvironment();

  if (environment !== "production") return null;

  return (
    <div className="demo-notice" role="note">
      <p className="demo-notice__inner">
        <strong>公開デモです。</strong>
        {/* 「毎日 午前4時に元に戻ります」は、リセット（F-63）ができてから足す */}
        誰でも書き換えられます。本物の情報は入れないでください
      </p>
    </div>
  );
}

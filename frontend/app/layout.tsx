import type { Metadata } from "next";
import { Suspense } from "react";
import { DemoNotice } from "./components/DemoNotice";
import { EnvironmentBadge } from "./components/EnvironmentBadge";
import { GuardedLink, LeaveGuardProvider } from "./components/LeaveGuard";
import { SiteNav, SiteNavLinks } from "./components/SiteNav";
import { ToastProvider } from "./components/Toast";
import "./globals.css";
// カテゴリー・ラベルの画面と上の帯の見た目。globals.css が長くなりすぎないように分けた
import "./organize.css";

export const metadata: Metadata = {
  title: "Recipe Box（レシピボックス）",
  description: "自分のレシピを、まとめて見られる場所",
};

// すべての画面に共通の枠。上にロゴと「レシピ」「整理」を置く（画面設計.md 3.1・5.3）
// 書体は外から読み込まず、端末に入っているものを使う（試作品と同じ）
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja">
      <body>
        {/* 入力の途中で、ロゴから離れるときの確認（R-06）。ロゴと入力の画面の両方を中に入れる */}
        <LeaveGuardProvider>
          <header className="site-header">
            <div className="site-header__inner">
              <GuardedLink className="logo" href="/recipes" aria-label="Recipe Box（レシピボックス）レシピ一覧へ">
                <span className="logo__mark" aria-hidden="true">
                  <svg className="logo__icon" viewBox="0 0 24 24" focusable="false">
                    <rect className="logo__card" x="7" y="2.5" width="10" height="9.5" rx="1.2" />
                    <path className="logo__card-line" d="M9.5 6h5M9.5 8.6h3" />
                    <path className="logo__box" d="M3.5 11.5h17v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
                    <path className="logo__handle" d="M10 15.5h4" />
                  </svg>
                </span>
                <span className="logo__text" aria-hidden="true">
                  <span className="logo__recipe">Recipe</span>
                  <span className="logo__box-word">Box</span>
                </span>
              </GuardedLink>
              {/* 開発用の DB につないでいるときだけ「開発用」の印を出す（F-61）。聞いている間は何も出さない */}
              <Suspense fallback={null}>
                <EnvironmentBadge />
              </Suspense>
              {/* 住所を読むまでは、どれも目立たせない帯を出しておく */}
              <Suspense fallback={<SiteNavLinks pathname={null} />}>
                <SiteNav />
              </Suspense>
            </div>
          </header>
          {/* 公開デモのときだけ、上の帯のすぐ下に案内を出す（F-62）。聞いている間は何も出さない */}
          <Suspense fallback={null}>
            <DemoNotice />
          </Suspense>
          {/* 知らせの帯（S-09）。画面を移っても消えないよう、外枠に置く */}
          <ToastProvider>{children}</ToastProvider>
        </LeaveGuardProvider>
      </body>
    </html>
  );
}

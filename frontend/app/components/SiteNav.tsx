"use client";

import { usePathname } from "next/navigation";
import { GuardedLink } from "./LeaveGuard";

// 上の帯の右の「レシピ」「整理」（画面設計.md 3.1）
// 今いる画面の文字を目立たせる。入力の途中なら、移る前に確認を出す（GuardedLink。R-06）
// tone は文字の色（#54）。レシピはアクアブルー、整理はモスグリーン（色は organize.css）
const LINKS = [
  { href: "/recipes", text: "レシピ", section: ["/", "/recipes"], tone: "aqua" },
  { href: "/organize", text: "整理", section: ["/organize"], tone: "moss" },
] as const;

// 住所が、その仲間（/recipes なら /recipes/12 なども）に入るか
function inSection(pathname: string, section: readonly string[]): boolean {
  return section.some((base) => pathname === base || (base !== "/" && pathname.startsWith(`${base}/`)));
}

// 今いる住所を読んで、帯を出す
// usePathname は、住所が決まるまで画面の下書き（prerender）を止めるので、layout では Suspense で包む
export function SiteNav() {
  return <SiteNavLinks pathname={usePathname()} />;
}

// 帯の中身。pathname が null（まだ住所を読んでいない）なら、どれも目立たせない
export function SiteNavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav className="site-header__nav" aria-label="画面の切り替え">
      {LINKS.map((link) => {
        // その画面そのものなら "page"、仲間の画面（詳細・入力など）なら "true"
        const current =
          pathname === null ? undefined : pathname === link.href ? "page" : inSection(pathname, link.section) ? "true" : undefined;
        return (
          <GuardedLink key={link.href} className={`site-header__link site-header__link--${link.tone}`} href={link.href} aria-current={current}>
            {link.text}
          </GuardedLink>
        );
      })}
    </nav>
  );
}

"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useMemo, useRef, type ComponentProps, type MouseEvent, type ReactNode } from "react";

// 入力の途中で、画面の外枠のリンク（上のロゴ）から離れるときの確認（R-06・S-07）
// 外枠（layout）と入力の画面（RecipeForm）は別の部品なので、ここでつなぐ
// - 入力の画面は、何か直している間だけ「止める係」をここに置く
// - 外枠のリンクは、押されたら「止める係」に聞く。止められたら移らない

// 離れようとした先を受け取り、確認を出したら true を返す（そのときは移らない）
type LeaveGuard = (href: string) => boolean;

interface LeaveGuardContextValue {
  // 止める係を置く。戻り値は、置いた係を外す関数
  setGuard: (guard: LeaveGuard) => () => void;
  // 移ってよいかを聞く。確認を出したら true
  tryLeave: (href: string) => boolean;
}

const LeaveGuardContext = createContext<LeaveGuardContextValue>({
  setGuard: () => () => {},
  tryLeave: () => false,
});

export function LeaveGuardProvider({ children }: { children: ReactNode }) {
  // 描き直しはいらないので、state ではなく ref に持つ
  const guardRef = useRef<LeaveGuard | null>(null);

  const setGuard = useCallback((guard: LeaveGuard) => {
    guardRef.current = guard;
    return () => {
      // あとから別の係が置かれていたら、そちらは外さない
      if (guardRef.current === guard) guardRef.current = null;
    };
  }, []);

  const tryLeave = useCallback((href: string) => guardRef.current?.(href) ?? false, []);

  const value = useMemo(() => ({ setGuard, tryLeave }), [setGuard, tryLeave]);
  return <LeaveGuardContext.Provider value={value}>{children}</LeaveGuardContext.Provider>;
}

// 入力の画面が、止める係を置くときに使う
export function useLeaveGuard(): LeaveGuardContextValue["setGuard"] {
  return useContext(LeaveGuardContext).setGuard;
}

// 新しいタブで開く押し方（Ctrl・⌘・Shift・中ボタン）か
// そのときは今の画面が残り、入力も消えないので、止めない
function opensElsewhere(event: MouseEvent<HTMLAnchorElement>): boolean {
  return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

type GuardedLinkProps = Omit<ComponentProps<typeof Link>, "href" | "onClick"> & { href: string };

// 外枠に置くリンク。入力の途中なら、移る前に確認を出す
export function GuardedLink({ href, ...rest }: GuardedLinkProps) {
  const { tryLeave } = useContext(LeaveGuardContext);

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (opensElsewhere(event)) return;
    if (tryLeave(href)) event.preventDefault();
  }

  return <Link href={href} onClick={handleClick} {...rest} />;
}

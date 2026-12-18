"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

// S-09 知らせの帯（画面設計.md 3.10）。画面の下に、5秒だけ出る
// 画面全体の外枠（layout）に置くので、画面を移っても消えない
// 例：レシピを消したあと、一覧に移ってから「削除しました」を出す
// 「作った」の「記録しました（取り消す）」でも使う予定（取り消すボタンは、そのときに足す）

const SHOW_MS = 5_000;

type ShowToast = (message: string) => void;

const ToastContext = createContext<ShowToast>(() => {});

// 知らせを出す。ToastProvider の中の部品から呼ぶ
export function useToast(): ShowToast {
  return useContext(ToastContext);
}

interface ToastState {
  id: number; // 同じ文を続けて出したときも、5秒を数え直すための番号
  message: string;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);

  const show = useCallback<ShowToast>((message) => {
    setToast((current) => ({ id: (current?.id ?? 0) + 1, message }));
  }, []);

  // 出してから5秒で消す。新しい知らせが出たら、数え直す
  useEffect(() => {
    if (toast === null) return;
    const timer = window.setTimeout(() => setToast(null), SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {/* 読み上げソフトにも伝わるよう、枠はいつも置いておき、中の文だけを変える */}
      <div className="toast-area" role="status" aria-live="polite">
        {toast && (
          <p key={toast.id} className="toast">
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext.Provider>
  );
}

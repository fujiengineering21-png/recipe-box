"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type FocusEvent,
  type ReactNode,
} from "react";

// S-09 知らせの帯（画面設計.md 3.10）。画面の下に、5秒だけ出る
// 画面全体の外枠（layout）に置くので、画面を移っても消えない
// 例：レシピを消したあと、一覧に移ってから「削除しました」を出す
// 「作った」のときは、帯の中に「取り消す」ボタンを出す（F-31）
// - 帯にマウスを乗せている間と、帯の中にフォーカスがある間は、5秒を数えない
//   キーボードで「取り消す」まで移る間に、消えないようにするため
// - 離れたら、そこからまた5秒を数える

const SHOW_MS = 5_000;

// 帯の中のボタン。押すと帯を閉じてから、onAction を呼ぶ
export interface ToastAction {
  label: string;
  onAction: () => void;
}

type ShowToast = (message: string, action?: ToastAction) => void;

const ToastContext = createContext<ShowToast>(() => {});

// 知らせを出す。ToastProvider の中の部品から呼ぶ
export function useToast(): ShowToast {
  return useContext(ToastContext);
}

// 知らせを、5秒を待たずに閉じる
// 例：「作った」をもう一度押したとき、前の「取り消す」を消す
interface ToastControls {
  close: () => void;
}

const ToastControlsContext = createContext<ToastControls>({ close: () => {} });

export function useToastControls(): ToastControls {
  return useContext(ToastControlsContext);
}

interface ToastState {
  id: number; // 同じ文を続けて出したときも、5秒を数え直すための番号
  message: string;
  action?: ToastAction;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  // 新しい知らせを出すと、前の知らせは消える（「取り消す」も、新しいほうだけになる）
  const show = useCallback<ShowToast>((message, action) => {
    setToast((current) => ({ id: (current?.id ?? 0) + 1, message, action }));
    setHovered(false);
    setFocused(false);
  }, []);

  const close = useCallback(() => {
    setToast(null);
    setHovered(false);
    setFocused(false);
  }, []);

  // 出してから5秒で消す。新しい知らせが出たら、数え直す
  // マウスかフォーカスが帯にある間は数えない。離れたら、また5秒を数える
  const paused = hovered || focused;
  useEffect(() => {
    if (toast === null || paused) return;
    const timer = window.setTimeout(close, SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [toast, paused, close]);

  // フォーカスが帯の外に出たときだけ、数えるのを再び始める（帯の中で移ったときは続けて止める）
  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
  }

  function handleAction(action: ToastAction) {
    close();
    action.onAction();
  }

  const action = toast?.action;
  const controls = useMemo<ToastControls>(() => ({ close }), [close]);

  return (
    <ToastContext.Provider value={show}>
      <ToastControlsContext.Provider value={controls}>{children}</ToastControlsContext.Provider>
      {/* 読み上げソフトにも伝わるよう、枠はいつも置いておき、中の文だけを変える */}
      <div className="toast-area" role="status" aria-live="polite">
        {toast && (
          <div
            key={toast.id}
            className={action ? "toast toast--action" : "toast"}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onFocus={() => setFocused(true)}
            onBlur={handleBlur}
          >
            <span>{toast.message}</span>
            {action && (
              <button type="button" className="toast__action" onClick={() => handleAction(action)}>
                {action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

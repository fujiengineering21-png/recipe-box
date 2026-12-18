"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type ReactNode,
} from "react";

// S-09 知らせの帯（画面設計.md 3.10）。画面の下に出て、5秒で消える
// 画面全体の外枠（layout）に置くので、画面を移っても消えない
// 例：レシピを消したあと、一覧に移ってから「削除しました」を出す
// 「作った」のときは、帯の中に「取り消す」ボタンを出す（F-31）
// - 帯にマウスを乗せている間と、帯の中にフォーカスがある間は、5秒を数えない
// - 帯の外の部品も、数えるのを止められる（hold）
//   例：「作った」の右の「取り消す」。キーボードでは、こちらのほうが近い
// - 離れたら、そこからまた5秒を数える

const SHOW_MS = 5_000;

// 帯の中のボタン
// - onAction：押したとき。帯を閉じてから呼ぶ
// - onClose：帯が閉じたとき（5秒たった・押した・新しい知らせに替わった）。どの場合も1回だけ呼ぶ
export interface ToastAction {
  label: string;
  onAction: () => void;
  onClose?: () => void;
}

type ShowToast = (message: string, action?: ToastAction) => void;

const ToastContext = createContext<ShowToast>(() => {});

// 知らせを出す。ToastProvider の中の部品から呼ぶ
export function useToast(): ShowToast {
  return useContext(ToastContext);
}

// 帯の外から、帯を操る
// - close：5秒を待たずに閉じる。例：「作った」をもう一度押したとき、前の「取り消す」を消す
// - hold：true の間は、5秒を数えない。例：「作った」の右の「取り消す」にフォーカスがある間
interface ToastControls {
  close: () => void;
  hold: (on: boolean) => void;
}

const ToastControlsContext = createContext<ToastControls>({ close: () => {}, hold: () => {} });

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
  const [held, setHeld] = useState(false);
  // 今の知らせ。替えるときに、前の知らせの onClose を呼ぶために持っておく
  const currentRef = useRef<ToastState | null>(null);
  const nextIdRef = useRef(1);

  // 知らせを替える（null なら閉じる）。前の知らせに「閉じた」ことを伝える
  // 新しい知らせを出すと、前の知らせは消える（「取り消す」も、新しいほうだけになる）
  const replace = useCallback((next: ToastState | null) => {
    const previous = currentRef.current;
    currentRef.current = next;
    setToast(next);
    setHovered(false);
    setFocused(false);
    setHeld(false);
    previous?.action?.onClose?.();
  }, []);

  const show = useCallback<ShowToast>(
    (message, action) => {
      const id = nextIdRef.current;
      nextIdRef.current += 1;
      replace({ id, message, action });
    },
    [replace],
  );

  const close = useCallback(() => replace(null), [replace]);

  // 出してから5秒で消す。新しい知らせが出たら、数え直す
  // マウスかフォーカスが帯にある間と、hold の間は数えない。離れたら、また5秒を数える
  const paused = hovered || focused || held;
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
  const controls = useMemo<ToastControls>(() => ({ close, hold: setHeld }), [close]);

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

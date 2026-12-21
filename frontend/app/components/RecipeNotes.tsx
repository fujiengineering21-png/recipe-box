"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useId, useRef, useState, useTransition } from "react";
import { NOTE_FIELDS, type NoteField } from "@/lib/notes";
import { stripEdgeSpaces } from "@/lib/recipeFormValues";
import { RECIPE_LIMITS } from "@/lib/recipeInput";
import { saveRecipeNote } from "../recipes/notesActions";
import { LeaveConfirmDialog } from "./LeaveConfirmDialog";
import { useLeaveGuard } from "./LeaveGuard";
import { useToast } from "./Toast";

// Server Action まで届かなかったとき（Next.js のサーバーが止まっているなど）の文
const SEND_ERROR_MESSAGE = "保存できませんでした。もう一度押してください";

const TITLES: Record<NoteField, string> = { memo: "メモ", impression: "感想" };

type NoteTexts = Record<NoteField, string>;

interface RecipeNotesProps {
  id: number;
  memo: string | null; // サーバーが保存している今の値。null は「書いていない」
  impression: string | null;
}

// 前後の空白を取ると同じか。保存すると前後の空白は消えるので、同じなら「直していない」
function sameText(a: string, b: string): boolean {
  return stripEdgeSpaces(a) === stripEdgeSpaces(b);
}

// 詳細の画面（S-02）の、メモと感想の入力欄（#52。画面設計.md 3.3）
// - 入力欄はいつも出す。それぞれの下の「保存」で、その欄だけを保存する
// - 直している間は、離れるときに確認を出す（R-06）
//   タブを閉じる・再読み込み：ブラウザの確認。画面の中や上の帯のリンク：確認の小窓（S-07）
// - 保存できたら、知らせの帯（S-09）に「〜を保存しました」と出す
export function RecipeNotes({ id, memo, impression }: RecipeNotesProps) {
  const router = useRouter();
  const showToast = useToast();
  const setLeaveGuard = useLeaveGuard();
  const idPrefix = useId();
  const saved: NoteTexts = { memo: memo ?? "", impression: impression ?? "" };

  const [drafts, setDrafts] = useState<NoteTexts>(saved);
  // 前に受け取ったサーバーの値。変わったら、直していない欄だけ新しい値にする
  const [lastSaved, setLastSaved] = useState<NoteTexts>(saved);
  const [savingField, setSavingField] = useState<NoteField | null>(null);
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  // 送っている間は true。描き直しを待たずにすぐ変わるので、すばやい連打も止められる
  const sendingRef = useRef(false);
  // 最後に送った文字（欄ごと）。保存のあとに、入力をサーバーの値に置き換えてよいかを見る
  const [sent, setSent] = useState<Partial<NoteTexts>>({});

  // 保存のあとや「作った」のあとに、画面が作り直されて値が届いたとき
  // 次の欄だけを、新しい値にする（文字までぴったり同じときだけ）
  // - 直していない欄（前に受け取った値のまま）
  // - 送った文字のままの欄（保存した前後の空白を、サーバーの値に合わせる）
  // 直している途中の欄・送ったあとに打ち足した欄は、そのまま残す（入力が消えないように）
  if (lastSaved.memo !== saved.memo || lastSaved.impression !== saved.impression) {
    setLastSaved(saved);
    setDrafts((current) => {
      const next = { ...current };
      for (const field of NOTE_FIELDS) {
        if (current[field] === lastSaved[field] || current[field] === sent[field]) {
          next[field] = saved[field];
        }
      }
      return next;
    });
  }

  const dirtyFields = NOTE_FIELDS.filter((field) => !sameText(drafts[field], saved[field]));
  const isDirty = dirtyFields.length > 0;

  // タブを閉じる・再読み込みのときは、ブラウザの確認を出す（R-06）
  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  // 直している間は、リンクで離れるときに確認の小窓を出す（R-06・S-07）
  // 上の帯・「← 一覧に戻る」・「編集」は、どれも GuardedLink なので、ここに聞きに来る
  useEffect(() => {
    if (!isDirty) return;
    return setLeaveGuard((href) => {
      setLeaveTo(href);
      return true;
    });
  }, [isDirty, setLeaveGuard]);

  // 画面が隠れたら、入力を保存してある値に戻す
  // Next.js は離れた画面を消さずに隠して残す（Activity）。戻さないと、次に開いたときに古い入力が出るため
  const resetWhenHidden = useEffectEvent(() => setDrafts(saved));
  useEffect(() => () => resetWhenHidden(), []);

  function update(field: NoteField, value: string) {
    setDrafts((current) => ({ ...current, [field]: value }));
  }

  function save(field: NoteField) {
    if (sendingRef.current || !dirtyFields.includes(field)) return;
    sendingRef.current = true;
    setSavingField(field);
    const value = drafts[field];
    setSent((current) => ({ ...current, [field]: value }));
    startTransition(async () => {
      try {
        const result = await saveRecipeNote(String(id), field, value);
        showToast(result.ok ? `${TITLES[field]}を保存しました` : result.message);
      } catch (error: unknown) {
        console.error(`${TITLES[field]}を保存できませんでした`, error);
        showToast(SEND_ERROR_MESSAGE);
      } finally {
        sendingRef.current = false;
      }
    });
  }

  return (
    <>
      {NOTE_FIELDS.map((field) => {
        const inputId = `${idPrefix}-${field}`;
        const hintId = `${inputId}-hint`;
        const dirty = dirtyFields.includes(field);
        const saving = isPending && savingField === field;
        return (
          <section key={field} className="detail__section notes">
            <h2 className="section-title">
              <label htmlFor={inputId}>{TITLES[field]}</label>
            </h2>
            <div className="field">
              <textarea
                id={inputId}
                value={drafts[field]}
                rows={4}
                maxLength={RECIPE_LIMITS[field]}
                aria-describedby={dirty ? hintId : undefined}
                onChange={(event) => update(field, event.target.value)}
              />
            </div>
            <div className="notes__actions">
              {/* 押せないときも disabled にしない。押した直後にキーボードのフォーカスが外れないように */}
              <button
                type="button"
                className="button button--primary"
                aria-disabled={!dirty || isPending}
                data-idle={!dirty || undefined}
                onClick={() => save(field)}
              >
                {saving ? "保存中…" : "保存"}
              </button>
              {dirty && (
                <p id={hintId} className="notes__hint">
                  まだ保存していません
                </p>
              )}
            </div>
          </section>
        );
      })}

      <LeaveConfirmDialog
        open={leaveTo !== null}
        onLeave={() => {
          const to = leaveTo;
          setLeaveTo(null);
          setDrafts(saved);
          if (to !== null) router.push(to);
        }}
        onStay={() => setLeaveTo(null)}
      />
    </>
  );
}

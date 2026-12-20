"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { removeRecipe } from "../recipes/[id]/actions";
import { DialogCloseButton } from "./DialogCloseButton";
import { useToast } from "./Toast";

const LIST_PATH = "/recipes";
const SEND_ERROR_MESSAGE = "うまく送れませんでした。削除されていることもあるので、一覧で確かめてください";

interface DeleteRecipeButtonProps {
  id: number;
  name: string;
}

// 詳細の画面の「削除」と、確認の小窓（S-04。画面設計.md 3.5・F-05）
// 消したものは戻せない（ごみ箱は作らない。要件定義書 Q24）ので、必ず確かめてから消す
export function DeleteRecipeButton({ id, name }: DeleteRecipeButtonProps) {
  const router = useRouter();
  const showToast = useToast();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  // 送っている間は true。描き直しを待たずにすぐ変わるので、すばやい連打も止められる
  const sendingRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // 押し間違えて消さないよう、最初は「やめる」を選んだ状態にする
      cancelRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function close() {
    // 送っている間は閉じない（消えたかどうか分からなくなるため）
    if (sendingRef.current) return;
    setOpen(false);
    setError(null);
  }

  // 消せたとき・もうなかったときは、一覧へ移って知らせを出す（S-09）
  // replace で移る：「戻る」で、消したレシピの詳細に戻らないため
  function goToList(message: string) {
    setOpen(false);
    showToast(message);
    router.replace(LIST_PATH);
  }

  function handleDelete() {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setError(null);
    startTransition(async () => {
      try {
        const result = await removeRecipe(String(id));
        if (result.ok) {
          goToList("削除しました");
          return;
        }
        if (result.gone) {
          goToList(result.message);
          return;
        }
        setError(result.message);
      } catch (caught: unknown) {
        // Next.js のサーバーにつながらないときなど
        console.error("削除を送れませんでした", caught);
        setError(SEND_ERROR_MESSAGE);
      } finally {
        sendingRef.current = false;
      }
    });
  }

  return (
    <>
      <button type="button" className="button button--danger" onClick={() => setOpen(true)}>
        削除
      </button>

      <dialog
        ref={dialogRef}
        className="dialog"
        aria-labelledby="delete-confirm-title"
        aria-describedby="delete-confirm-note"
        // Esc キー・× で閉じたときも、「やめる」と同じにする
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
      >
        <DialogCloseButton onClick={close} disabled={isPending} />
        <p id="delete-confirm-title" className="dialog__title">
          「{name}」を削除しますか？
        </p>
        <p id="delete-confirm-note" className="dialog__note">
          元に戻せません。材料と手順も一緒に消えます
        </p>
        {error && (
          <p className="field-error dialog__error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog__actions">
          <button ref={cancelRef} type="button" className="button" onClick={close} disabled={isPending}>
            やめる
          </button>
          <button type="button" className="button button--primary" onClick={handleDelete} disabled={isPending}>
            {isPending ? "削除中…" : "削除する"}
          </button>
        </div>
      </dialog>
    </>
  );
}

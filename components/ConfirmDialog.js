"use client";
import { useEffect, useRef } from "react";
import { Icon } from "./Icons";

// Accessible confirm modal: Esc / backdrop se cancel, Tab modal ke andar hi ghoomta hai, focus safe button par.
export default function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = "Delete",
  onConfirm,
  onCancel,
}) {
  const cancelRef = useRef(null),
    okRef = useRef(null);
  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement,
      prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cancelRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") onCancel();
      if (e.key === "Tab") {
        e.preventDefault();
        (document.activeElement === cancelRef.current
          ? okRef
          : cancelRef
        ).current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-stone-900/50 p-4 print:hidden"
      onMouseDown={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="cd-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="flex items-start gap-3">
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-rose-50 text-rose-600"
            aria-hidden
          >
            <Icon.Trash size={20} />
          </span>
          <div className="min-w-0">
            <h2 id="cd-title" className="font-serif text-xl font-semibold">
              {title}
            </h2>
            <div className="mt-2 text-sm text-stone-600">{children}</div>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium hover:bg-stone-100"
          >
            Cancel
          </button>
          <button
            ref={okRef}
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

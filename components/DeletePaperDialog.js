"use client";
import { useEffect } from "react";

const ICONS = {
  doc: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  pdf: "M6 3h8l4 4v14H6zM14 3v4h4M9 15h6M9 18h4",
  mark: "M7 3h10v18l-5-4-5 4z",
  image: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9.5h.01",
  spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z",
  clock: "M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
};

// Kept as a named export because app/page.js imports it.
export const Icon = ({ n, className = "h-4 w-4" }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden
  >
    <path d={ICONS[n]} />
  </svg>
);

export default function DeletePaperDialog({ data, onConfirm, onCancel }) {
  const open = !!data;

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const { p, counts, stats } = data;
  const items = [
    `${stats.total} questions and analysis`,
    "Uploaded PDF",
    counts.bookmarks > 0 && `${counts.bookmarks} bookmarks and notes`,
    counts.images > 0 && `${counts.images} question images`,
    counts.explanations > 0 && `${counts.explanations} AI explanations`,
  ].filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 print:hidden"
      onMouseDown={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dp-title"
        className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl"
      >
        <h2 id="dp-title" className="text-lg font-semibold text-stone-900">
          Delete this paper?
        </h2>
        <p className="mt-1 text-sm text-stone-500">
          <span className="font-medium text-stone-700">{p.title}</span> (
          {stats.score}/{stats.max}) will be removed from this browser.
        </p>

        <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-stone-600">
          {items.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>

        <p className="mt-4 text-xs text-stone-500">
          You can undo for 8 seconds after deleting.
        </p>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            className="h-10 rounded-lg border border-stone-300 px-4 text-sm font-medium text-stone-700 hover:bg-stone-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-10 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

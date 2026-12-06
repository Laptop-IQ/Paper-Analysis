"use client";
import { useEffect, useState } from "react";

const STYLE = `
@keyframes dpPop{from{opacity:0;transform:translateY(10px) scale(.97)}to{opacity:1;transform:none}}
.dp-pop{animation:dpPop .24s cubic-bezier(.2,.8,.2,1)}
@media (prefers-reduced-motion:reduce){.dp-pop{animation:none}}`;
const R = 12,
  C = 2 * Math.PI * R;

// Delete ke baad: countdown ring + Undo (Ctrl/Cmd+Z bhi chalta hai). `ms` baad khud band.
export default function UndoToast({ title, ms = 8000, onUndo, onExpire }) {
  const [go, setGo] = useState(false);
  const [left, setLeft] = useState(Math.round(ms / 1000));

  useEffect(() => {
    const r = requestAnimationFrame(() => setGo(true));
    const iv = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    const onKey = (e) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "z" &&
        !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)
      ) {
        e.preventDefault();
        onUndo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(r);
      clearInterval(iv);
      window.removeEventListener("keydown", onKey);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 print:hidden"
    >
      <style>{STYLE}</style>
      <div className="dp-pop pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl bg-stone-900/95 py-2.5 pl-3.5 pr-2.5 text-white shadow-[0_16px_48px_-8px_rgba(28,25,23,0.6)] ring-1 ring-white/10 backdrop-blur">
        <span
          className="relative grid h-8 w-8 shrink-0 place-items-center"
          aria-hidden
        >
          <svg viewBox="0 0 32 32" className="absolute inset-0 -rotate-90">
            <circle
              cx="16"
              cy="16"
              r={R}
              fill="none"
              stroke="rgba(255,255,255,.15)"
              strokeWidth="2.5"
            />
            <circle
              cx="16"
              cy="16"
              r={R}
              fill="none"
              stroke="#75c0b0"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={go ? C : 0}
              style={{ transition: `stroke-dashoffset ${ms}ms linear` }}
              onTransitionEnd={(e) =>
                e.propertyName === "stroke-dashoffset" && onExpire()
              }
            />
          </svg>
          <span className="text-xs font-semibold tabular-nums">{left}</span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-tight">Paper deleted</p>
          <p className="truncate text-xs text-white/60">{title}</p>
        </div>
        <button
          type="button"
          onClick={onUndo}
          title="Undo (Ctrl+Z)"
          className="shrink-0 rounded-xl bg-white px-3.5 py-1.5 text-sm font-semibold text-stone-900 outline-none hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-teal-300"
        >
          Undo
        </button>
        <button
          type="button"
          onClick={onExpire}
          aria-label="Dismiss and delete permanently"
          title="Dismiss"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/50 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </div>
  );
}

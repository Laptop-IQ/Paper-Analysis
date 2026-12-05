"use client";
import { useState } from "react";
import ListenButton from "./ListenButton";

// Concept samajhne ke liye: AI diagram.
const CACHE = "visualCache";
const readC = () => {
  try {
    return JSON.parse(localStorage.getItem(CACHE) || "{}");
  } catch {
    return {};
  }
};
const writeC = (k, v) => {
  try {
    let c = { ...readC(), [k]: v };
    const keys = Object.keys(c);
    if (JSON.stringify(c).length > 3_000_000)
      c = Object.fromEntries(
        keys.slice(Math.ceil(keys.length / 2)).map((x) => [x, c[x]]),
      ); // purane hata do
    localStorage.setItem(CACHE, JSON.stringify(c));
  } catch {}
};
const src = (svg) =>
  "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);

const TABS = [["diagram", "🖼 Diagram"]];

export default function ConceptVisual({ id, r, lang, image }) {
  const [tab, setTab] = useState("");
  const [st, setSt] = useState({}); // tab -> { busy, error, slides }
  const [i, setI] = useState(0);

  async function load(kind, force = false) {
    const ck = `${id}|${lang}|${kind}`;
    setTab(kind);
    setI(0);
    if (!force) {
      const hit = readC()[ck];
      if (hit) {
        setSt((s) => ({ ...s, [kind]: { slides: hit } }));
        return;
      }
    }
    setSt((s) => ({ ...s, [kind]: { busy: true } }));
    try {
      const body = {
        section: r.section,
        topic: r.topic,
        text: r.text,
        options: r.options || [],
        correct: r.correct,
        ans: r.ans,
        lang,
        image: image || "",
        mode: kind,
      };
      const res = await fetch("/api/visual", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      writeC(ck, data.slides);
      setSt((s) => ({ ...s, [kind]: { slides: data.slides } }));
    } catch (e) {
      setSt((s) => ({ ...s, [kind]: { error: e.message } }));
    }
  }

  const cur = st[tab] || {};
  const slides = cur.slides || [];
  const slide = slides[Math.min(i, slides.length - 1)];
  const btn = "rounded-lg px-2.5 py-1.5 text-xs font-medium ring-1 ring-inset";

  return (
    <div className="mt-3 border-t border-teal-100 pt-3">
      <p className="mb-2 text-xs font-semibold text-teal-800">
        Understand the concept visually
      </p>
      <div className="flex flex-wrap gap-2">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => (tab === k ? setTab("") : load(k))}
            className={`${btn} ${tab === k ? "bg-teal-600 text-white ring-teal-600" : "bg-white text-teal-800 ring-teal-700/25 hover:bg-teal-50"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab && cur.busy && (
        <p className="mt-3 text-sm text-teal-700">
          Drawing it for you… (10-40 seconds)
        </p>
      )}
      {tab && cur.error && (
        <p className="mt-3 text-sm text-rose-600">
          {cur.error}{" "}
          <button
            onClick={() => load(tab, true)}
            className="font-medium underline"
          >
            Retry
          </button>
        </p>
      )}

      {tab === "diagram" && slide && (
        <div className="mt-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src(slide.svg)}
            alt={slide.title || "Concept diagram"}
            className="w-full rounded-xl border border-stone-200 bg-white"
          />
          <div className="mt-2 flex flex-wrap items-start gap-2">
            <div className="min-w-0 flex-1">
              {slide.title && (
                <p className="text-sm font-semibold text-stone-900">
                  {slide.title}
                </p>
              )}
              {slide.narration && (
                <p className="mt-0.5 text-sm leading-6 text-stone-700">
                  {slide.narration}
                </p>
              )}
            </div>
            {slide.narration && <ListenButton text={slide.narration} plain />}
          </div>
          {slides.length > 1 && (
            <div className="mt-2 flex items-center gap-2 text-xs">
              <button
                disabled={i === 0}
                onClick={() => setI(i - 1)}
                className="rounded-md px-2 py-1 ring-1 ring-stone-200 disabled:opacity-40"
              >
                ← Back
              </button>
              <span className="text-stone-500">
                {i + 1} / {slides.length}
              </span>
              <button
                disabled={i >= slides.length - 1}
                onClick={() => setI(i + 1)}
                className="rounded-md bg-stone-900 px-2 py-1 text-white disabled:opacity-40"
              >
                Next →
              </button>
              <button
                onClick={() => load(tab, true)}
                className="ml-auto text-stone-400 underline"
              >
                Redraw
              </button>
            </div>
          )}
          {slides.length === 1 && (
            <button
              onClick={() => load(tab, true)}
              className="mt-1 text-[11px] text-stone-400 underline"
            >
              Redraw
            </button>
          )}
          <p className="mt-1 text-[11px] text-stone-400">
            AI-drawn. If it disagrees with the answer key, trust the key.
          </p>
        </div>
      )}
    </div>
  );
}

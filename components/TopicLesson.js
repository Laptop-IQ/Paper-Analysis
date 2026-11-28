"use client";
import { useState } from "react";

const K = "aiLessons2",
  MAX = 15; // v2: purane mixed-language lessons ignore hote hain
const L = {
  en: {
    open: "Learn with AI (basic → advanced + shortcuts)",
    close: "Close",
    regen: "Regenerate",
    busy: "AI is preparing your lesson, this can take 20-30 seconds…",
    diagrams: "Diagrams",
    shortcuts: "Shortcuts",
    mistakes: "Common mistakes",
    practice: "Try it yourself",
    ex: "Example",
    eg: "e.g.",
    note: "AI-generated: verify formulas once with a standard book. The lesson is saved in this browser.",
  },
  hi: {
    open: "AI से सीखो (बेसिक → एडवांस + शॉर्टकट)",
    close: "बंद करो",
    regen: "नया बनाओ",
    busy: "AI आपका लेसन बना रहा है, 20-30 सेकंड लग सकते हैं…",
    diagrams: "चित्र",
    shortcuts: "शॉर्टकट",
    mistakes: "आम गलतियाँ",
    practice: "खुद करके देखो",
    ex: "उदाहरण",
    eg: "जैसे",
    note: "AI से बना है: फॉर्मूले एक बार किसी मानक किताब से जाँच लें। यह लेसन इसी ब्राउज़र में सेव रहता है।",
  },
};
const load = () => {
  try {
    return JSON.parse(localStorage.getItem(K) || "{}");
  } catch {
    return {};
  }
};
const save = (o) => {
  const keys = Object.keys(o);
  keys.slice(0, Math.max(0, keys.length - MAX)).forEach((k) => delete o[k]); // sabse purane hata do
  try {
    localStorage.setItem(K, JSON.stringify(o));
  } catch {}
};
const uri = (svg) => "data:image/svg+xml;utf8," + encodeURIComponent(svg);

export default function TopicLesson({ section, topic }) {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState("en");
  const [lesson, setLesson] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const run = async (lg, force = false) => {
    const key = `${section}|${topic}|${lg}`;
    if (!force) {
      const hit = load()[key];
      if (hit) {
        setLesson(hit);
        setErr("");
        return;
      }
    }
    setBusy(true);
    setErr("");
    setLesson(null);
    try {
      const res = await fetch("/api/learn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, topic, lang: lg }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.lesson)
        throw new Error(out.error || `Error ${res.status}`);
      setLesson(out.lesson);
      const all = load();
      delete all[key];
      all[key] = out.lesson;
      save(all);
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  };

  const toggle = () => {
    const o = !open;
    setOpen(o);
    if (o && !lesson && !busy) run(lang);
  };
  const pick = (lg) => {
    setLang(lg);
    run(lg);
  };
  const t = L[lang];
  const pill = (on) =>
    `rounded-full border px-3 py-1 text-xs font-medium ${on ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 hover:bg-stone-100"}`;

  return (
    <div className="mt-3 print:hidden">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
      >
        {open ? t.close : t.open}
      </button>

      {open && (
        <div className="mt-3 rounded-xl border border-stone-200 bg-white p-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => pick("en")}
              className={pill(lang === "en")}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => pick("hi")}
              className={pill(lang === "hi")}
            >
              हिंदी
            </button>
            <button
              type="button"
              onClick={() => run(lang, true)}
              disabled={busy}
              className="ml-auto text-xs text-stone-500 hover:underline disabled:opacity-50"
            >
              {t.regen}
            </button>
          </div>

          {busy && <p className="mt-4 text-stone-500">{t.busy}</p>}
          {err && <p className="mt-4 text-rose-700">{err}</p>}

          {lesson && (
            <div className="mt-4 space-y-5">
              {lesson.intro && (
                <p className="whitespace-pre-line text-stone-700">
                  {lesson.intro}
                </p>
              )}

              {lesson.levels.map((l, i) => (
                <section key={i}>
                  <h4 className="font-semibold">
                    <span className="mr-2 rounded bg-stone-900 px-1.5 py-0.5 text-[11px] text-white">
                      {i + 1}
                    </span>
                    {l.title}
                  </h4>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-stone-700">
                    {l.points.map((p, k) => (
                      <li key={k} className="whitespace-pre-line">
                        {p}
                      </li>
                    ))}
                  </ul>
                  {l.example.q && (
                    <div className="mt-2 rounded-lg bg-stone-50 p-3 text-xs">
                      <p className="whitespace-pre-line font-medium">
                        {t.ex}: {l.example.q}
                      </p>
                      <p className="mt-1 whitespace-pre-line text-stone-600">
                        {l.example.solution}
                      </p>
                    </div>
                  )}
                </section>
              ))}

              {lesson.diagrams.length > 0 && (
                <section>
                  <h4 className="font-semibold">{t.diagrams}</h4>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    {lesson.diagrams.map((g, i) => (
                      <figure
                        key={i}
                        className="rounded-lg border border-stone-200 p-2"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={uri(g.svg)}
                          alt={g.title}
                          className="w-full rounded bg-white"
                        />
                        <figcaption className="mt-1 text-xs text-stone-600">
                          <b>{g.title}</b>
                          {g.caption ? `: ${g.caption}` : ""}
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                </section>
              )}

              {lesson.shortcuts.length > 0 && (
                <section>
                  <h4 className="font-semibold">{t.shortcuts}</h4>
                  <ol className="mt-2 space-y-2">
                    {lesson.shortcuts.map((s, i) => (
                      <li
                        key={i}
                        className="rounded-lg border border-teal-200 bg-teal-50/50 p-3 text-xs"
                      >
                        <p className="text-sm font-semibold">{s.name}</p>
                        <p className="mt-0.5 whitespace-pre-line text-stone-700">
                          {s.trick}
                        </p>
                        {s.example && (
                          <p className="mt-1 whitespace-pre-line text-stone-500">
                            {t.eg} {s.example}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {lesson.mistakes.length > 0 && (
                <section>
                  <h4 className="font-semibold">{t.mistakes}</h4>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-stone-700">
                    {lesson.mistakes.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </section>
              )}

              {lesson.practice.length > 0 && (
                <section>
                  <h4 className="font-semibold">{t.practice}</h4>
                  <div className="mt-2 space-y-2">
                    {lesson.practice.map((p, i) => (
                      <details
                        key={i}
                        className="rounded-lg border border-stone-200 p-3 text-xs"
                      >
                        <summary className="cursor-pointer whitespace-pre-line font-medium">
                          {i + 1}. {p.q}
                        </summary>
                        <p className="mt-2 whitespace-pre-line text-stone-600">
                          {p.a}
                        </p>
                      </details>
                    ))}
                  </div>
                </section>
              )}
              <p className="text-[11px] text-stone-400">{t.note}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

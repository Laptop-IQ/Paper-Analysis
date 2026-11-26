"use client";
import { useEffect, useState } from "react";

// AI explanations are fetched on demand and cached in this browser.
const CACHE = "explainCache";
const read = () => { try { return JSON.parse(localStorage.getItem(CACHE) || "{}"); } catch { return {}; } };

export function useExplain(id, r, startLang = "en", image = "") {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState(startLang);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ck = `${id}|${lang}${image ? "|img" : ""}`;

  useEffect(() => {
    if (!open) return;
    const hit = read()[ck];
    if (hit) { setText(hit); setError(""); return; }
    let dead = false;
    setText(""); setBusy(true); setError("");
    (async () => {
      try {
        const res = await fetch("/api/explain", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            section: r.section, topic: r.topic, text: r.text, options: r.options || [],
            correct: r.correct, ans: r.ans, chosen: r.chosen, needsPdf: r.needsPdf && !image, image, lang,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not get an explanation.");
        if (dead) return;
        setText(data.explanation);
        try { localStorage.setItem(CACHE, JSON.stringify({ ...read(), [ck]: data.explanation })); } catch {}
      } catch (e) { if (!dead) setError(e.message); }
      finally { if (!dead) setBusy(false); }
    })();
    return () => { dead = true; };
  }, [open, ck]);

  const retry = () => { // clear the cached value and refetch
    try { const c = read(); delete c[ck]; localStorage.setItem(CACHE, JSON.stringify(c)); } catch {}
    setOpen(false); setTimeout(() => setOpen(true), 0);
  };
  return { open, setOpen, lang, setLang, text, busy, error, retry };
}

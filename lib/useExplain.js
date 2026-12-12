"use client";
import { useEffect, useState } from "react";

// AI explanations are fetched on demand and cached in this browser.
const CACHE = "explainCache";
const read = () => { try { return JSON.parse(localStorage.getItem(CACHE) || "{}"); } catch { return {}; } };

// Kabhi model JSON ya literal "\n" bhej deta hai: saaf text banao.
export function cleanExplanation(t = "") {
  let x = String(t).trim();
  if (x.startsWith("{")) { try { x = String(JSON.parse(x).explanation ?? x); } catch { x = x.replace(/^\{\s*"explanation"\s*:\s*"/, "").replace(/"\s*\}\s*$/, ""); } }
  return x.replace(/\\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function useExplain(id, r, startLang = "en", image = "") {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState(startLang);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [streaming, setStreaming] = useState(false);
  const ck = `${id}|${lang}${image ? "|img" : ""}|v2`; // v2 = naya professional format

  useEffect(() => {
    if (!open) return;
    const hit = read()[ck];
    if (hit) { setText(cleanExplanation(hit)); setError(""); return; }
    let dead = false;
    setText(""); setBusy(true); setError("");
    (async () => {
      try {
        const res = await fetch("/api/explain", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            section: r.section, topic: r.topic, text: r.text, options: r.options || [],
            correct: r.correct, ans: r.ans, chosen: r.chosen, needsPdf: r.needsPdf && !image, image, lang, stream: true,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Could not get an explanation.");
        }
        // Shabd aate hi dikhao (poore jawab ka intezaar nahi)
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let acc = "";
        setStreaming(true);
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (dead) { reader.cancel(); return; }
          acc += dec.decode(value, { stream: true });
          setText(acc);
          setBusy(false);
        }
        acc = cleanExplanation(acc);
        if (!acc) throw new Error("Could not get an explanation. Please try again.");
        if (dead) return;
        setText(acc);
        try { localStorage.setItem(CACHE, JSON.stringify({ ...read(), [ck]: acc })); } catch {}
      } catch (e) { if (!dead) setError(e.message); }
      finally { if (!dead) { setBusy(false); setStreaming(false); } }
    })();
    return () => { dead = true; };
  }, [open, ck]);

  const retry = () => { // clear the cached value and refetch
    try { const c = read(); delete c[ck]; localStorage.setItem(CACHE, JSON.stringify(c)); } catch {}
    setOpen(false); setTimeout(() => setOpen(true), 0);
  };
  return { open, setOpen, lang, setLang, text, busy, error, retry, streaming };
}

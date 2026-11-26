"use client";
import { useEffect, useState } from "react";

// After a quota error, pause auto-translation for a while so pages do not keep hitting Gemini.
let blockedUntil = 0, blockedMsg = "";
const key = (pid, r) => `${r.pid || pid}|${r.section}|${r.no}`;

// Hindi translations are fetched on demand and cached in this browser.
export function useHindi(pid, rows) {
  const [lang, setLangState] = useState("en");
  const [cache, setCache] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try { setCache(JSON.parse(localStorage.getItem("hiCache") || "{}")); } catch {}
    setLangState(localStorage.getItem("lang") || "en");
  }, []);
  const setLang = (l) => { if (l === "hi") blockedUntil = 0; setLangState(l); try { localStorage.setItem("lang", l); } catch {} };

  // The English section is not translated (it tests the English language itself).
  const todo = rows.filter((r) => r.section !== "English" && r.options && !cache[key(pid, r)]);
  const sig = todo.map((r) => key(pid, r)).join(",");

  useEffect(() => {
    if (lang !== "hi" || !todo.length) { setBusy(false); return; }
    if (Date.now() < blockedUntil) { setError(blockedMsg); setBusy(false); return; }
    let dead = false;
    (async () => {
      setBusy(true); setError("");
      try {
        for (let i = 0; i < todo.length; i += 25) {
          const chunk = todo.slice(i, i + 25);
          const res = await fetch("/api/translate", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ items: chunk.map((r) => ({ id: key(pid, r), text: r.text, options: r.options })) }),
          });
          const data = await res.json();
          if (!res.ok) {
            if (res.status === 429) { blockedUntil = Date.now() + 10 * 60 * 1000; blockedMsg = data.error || "Gemini quota khatam."; }
            throw new Error(data.error || "Translation failed");
          }
          if (dead) return;
          setCache((c) => {
            const n = { ...c };
            data.items.forEach((it) => { n[it.id] = { text: it.text, options: it.options }; });
            try { localStorage.setItem("hiCache", JSON.stringify(n)); } catch {}
            return n;
          });
        }
      } catch (e) { if (!dead) setError(e.message); }
      finally { if (!dead) setBusy(false); }
    })();
    return () => { dead = true; };
  }, [lang, sig]);

  const view = (r) => (lang === "hi" && cache[key(pid, r)]) || r;
  return { lang, setLang, view, busy, error };
}

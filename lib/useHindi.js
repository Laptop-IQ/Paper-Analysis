"use client";
import { useEffect, useState } from "react";

const key = (pid, r) => `${pid}|${r.section}|${r.no}`;

// Hindi anuvaad jab chahiye tab hi API se aata hai, aur browser me save ho jata hai.
export function useHindi(pid, rows) {
  const [lang, setLangState] = useState("en");
  const [cache, setCache] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try { setCache(JSON.parse(localStorage.getItem("hiCache") || "{}")); } catch {}
    setLangState(localStorage.getItem("lang") || "en");
  }, []);
  const setLang = (l) => { setLangState(l); try { localStorage.setItem("lang", l); } catch {} };

  // English section ka Hindi version nahi hota (words/spelling Hindi me bekaar ho jate hain)
  const todo = rows.filter((r) => r.section !== "English" && r.options && !cache[key(pid, r)]);
  const sig = todo.map((r) => key(pid, r)).join(",");

  useEffect(() => {
    if (lang !== "hi" || !todo.length) { setBusy(false); return; }
    let dead = false;
    (async () => {
      setBusy(true); setError("");
      try {
        for (let i = 0; i < todo.length; i += 10) {
          const chunk = todo.slice(i, i + 10);
          const res = await fetch("/api/translate", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ items: chunk.map((r) => ({ id: key(pid, r), text: r.text, options: r.options })) }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Anuvaad fail ho gaya");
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

"use client";
import { useEffect, useState } from "react";

// Full-topic notes (what / when / why / shortcut tips) on demand; cached in this browser.
const CACHE = "topicNotesCache", MAX = 40;
const read = () => { try { return JSON.parse(localStorage.getItem(CACHE) || "{}"); } catch { return {}; } };
const write = (o) => {
  const keys = Object.keys(o);
  keys.slice(0, Math.max(0, keys.length - MAX)).forEach((k) => delete o[k]); // sabse purane hata do
  try { localStorage.setItem(CACHE, JSON.stringify(o)); } catch {}
};

export function useTopicNotes(id, r, lang, enabled) {
  const [notes, setNotes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [nonce, setNonce] = useState(0);
  const ck = `${id}|${lang}`;

  useEffect(() => {
    if (!enabled) return;
    const hit = nonce === 0 ? read()[ck] : null;
    if (hit) { setNotes(hit); setError(""); return; }
    let dead = false;
    setNotes(null); setBusy(true); setError("");
    (async () => {
      try {
        const res = await fetch("/api/topic-notes", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            section: r.section, topic: r.topic, concept: r.concept, text: r.text,
            options: r.options || [], correct: r.correct, ans: r.ans, lang,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.notes) throw new Error(data.error || "Could not get the topic notes.");
        if (dead) return;
        setNotes(data.notes);
        const all = read(); delete all[ck]; all[ck] = data.notes; write(all);
      } catch (e) { if (!dead) setError(e.message); }
      finally { if (!dead) setBusy(false); }
    })();
    return () => { dead = true; };
  }, [enabled, ck, nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  const retry = () => setNonce((n) => n + 1); // cache chhod kar naya banao
  return { notes, busy, error, retry };
}

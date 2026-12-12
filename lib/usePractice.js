"use client";
import { useEffect, useState } from "react";

// Practice me har answer yaad rehta hai: kis question par kitni bar sahi (r) / galat (w) hua.
// Format: { [questionKey]: { r, w, last: "r" | "w", t, streak } }
// Spaced revision (Leitner jaisa, bina AI): galat = abhi due; lagatar sahi hone par gap badhta hai.
const GAPS_DAYS = [0, 1, 3, 7, 21];
export const isDue = (s) => !!s && Date.now() - (s.t || 0) >= GAPS_DAYS[Math.min(s.streak || 0, GAPS_DAYS.length - 1)] * 86400000;
const KEY = "practiceStats";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } };

export function usePractice() {
  const [stats, setStats] = useState({});
  useEffect(() => {
    const load = () => setStats(read());
    load();
    window.addEventListener("practice-stats", load);
    return () => window.removeEventListener("practice-stats", load);
  }, []);
  const record = (key, ok) => {
    const c = read();
    const s = c[key] || { r: 0, w: 0 };
    c[key] = { r: s.r + (ok ? 1 : 0), w: s.w + (ok ? 0 : 1), last: ok ? "r" : "w", t: Date.now(), streak: ok ? (s.streak || 0) + 1 : 0 };
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch {}
    window.dispatchEvent(new Event("practice-stats"));
  };
  return { stats, record };
}

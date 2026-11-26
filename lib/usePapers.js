"use client";
import { useEffect, useState } from "react";
import { papers } from "../data/papers";
import { buildPaper } from "./buildPaper";

const K = "uploadedPapers";

// Static papers + browser (localStorage) me save kiye hue uploaded papers.
// localStorage is the source of truth, and update() writes to it immediately.
export function usePapers() {
  const [uploaded, setUploaded] = useState([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try { setUploaded(JSON.parse(localStorage.getItem(K) || "[]")); } catch {}
    setReady(true);
  }, []);

  // fn(old list) -> new list. Returns whether it was saved in the browser.
  const update = (fn) => {
    let cur = [];
    try { cur = JSON.parse(localStorage.getItem(K) || "[]"); } catch {}
    const next = fn(cur);
    let ok = true;
    try { localStorage.setItem(K, JSON.stringify(next)); } catch { ok = false; }
    setUploaded(next);
    return ok;
  };

  return { list: [...papers, ...uploaded.map((p) => ({ ...p, ...buildPaper(p.title, p.q, p.marks) }))], uploaded, update, ready };
}

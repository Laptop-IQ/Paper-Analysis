"use client";
import { useEffect, useState } from "react";
import { papers } from "../data/papers";

// Static papers + browser me save kiye hue uploaded papers
export function usePapers() {
  const [uploaded, setUploaded] = useState([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try { setUploaded(JSON.parse(localStorage.getItem("uploadedPapers") || "[]")); } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) try { localStorage.setItem("uploadedPapers", JSON.stringify(uploaded)); } catch {}
  }, [uploaded, ready]);

  return { list: [...papers, ...uploaded], uploaded, setUploaded, ready };
}

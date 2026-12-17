"use client";
import { useRef, useState } from "react";

// Sab data browser me hai (localStorage). Browser data clear hua to sab ja sakta hai,
// isliye ek JSON backup download/restore.  PDF files (IndexedDB) backup me shamil nahi hain.
const ARRAYS = ["uploadedPapers"];
const OBJECTS = ["bookmarks", "questionImages", "explainCache", "hiCache", "visualCache", "practiceStats", "qTimeline"];
const PLAIN = ["lang"];

const readJ = (k, d) => {
  try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch { return d; }
};

export default function Backup() {
  const fileRef = useRef(null);
  const [msg, setMsg] = useState("");

  function exportAll() {
    const data = {};
    ARRAYS.forEach((k) => (data[k] = readJ(k, [])));
    OBJECTS.forEach((k) => (data[k] = readJ(k, {})));
    PLAIN.forEach((k) => { const v = localStorage.getItem(k); if (v != null) data[k] = v; });
    const blob = new Blob([JSON.stringify({ app: "paperlab", version: 1, savedAt: new Date().toISOString(), data })], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `paperlab-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg("Backup downloaded.");
  }

  async function importAll(file) {
    if (!file) return;
    try {
      const j = JSON.parse(await file.text());
      if (j?.app !== "paperlab" || !j.data) throw new Error("bad");
      const d = j.data;
      // Merge: maujooda data nahi hatega, sirf naya jud jayega.
      const papers = readJ("uploadedPapers", []);
      const ids = new Set(papers.map((p) => p.id));
      const add = (Array.isArray(d.uploadedPapers) ? d.uploadedPapers : []).filter((p) => p?.id && !ids.has(p.id));
      localStorage.setItem("uploadedPapers", JSON.stringify([...papers, ...add]));
      OBJECTS.forEach((k) => {
        if (d[k] && typeof d[k] === "object") localStorage.setItem(k, JSON.stringify({ ...d[k], ...readJ(k, {}) }));
      });
      if (!localStorage.getItem("lang") && d.lang) localStorage.setItem("lang", d.lang);
      setMsg(`Restored ${add.length} new paper(s). Reloading…`);
      setTimeout(() => window.location.reload(), 800);
    } catch {
      setMsg("This is not a valid PaperLab backup file.");
    }
  }

  const btn = "rounded-md px-2.5 py-1 text-xs font-medium text-stone-600 ring-1 ring-stone-200 hover:bg-stone-100";
  return (
    <div className="flex flex-wrap items-center gap-2 px-4 pb-5 mx-auto max-w-6xl">
      <button onClick={exportAll} className={btn}>Export backup</button>
      <button onClick={() => fileRef.current?.click()} className={btn}>Import backup</button>
      <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only"
        onChange={(e) => { importAll(e.target.files?.[0]); e.target.value = ""; }} />
      <span className="text-xs text-stone-400">{msg || "Papers, bookmarks, notes and AI explanations. PDF files are not included."}</span>
    </div>
  );
}

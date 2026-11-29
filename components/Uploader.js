"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { buildPaper } from "../lib/buildPaper";
import { savePdf } from "../lib/pdfStore";

const MAX = 14 * 1024 * 1024;
const STEPS = ["Upload", "Extract", "Match answers", "Analyse"];
const stepAt = (s) => (s < 4 ? 0 : s < 40 ? 1 : s < 80 ? 2 : 3);
const fmtSize = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.round(b / 1024) + " KB");
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

const fpOf = (f) => `${f.name}|${f.size}|${f.lastModified}`;
const MIN_Q = 100; // is se kam questions = adhoora paper (SSC paper = 100)
const WANT_PARTS = Math.min(6, Math.max(1, +process.env.NEXT_PUBLIC_ANALYZE_MAX_PARTS || 2)); // PDF kitne parts me
const MAX_PART_TRIES = 3; // ek part max itni bar Gemini ko jayega

const rowScore = (r) => (r[3] || "").length + (r[7] || []).filter(Boolean).length * 50;

// Saare parts ki rows jodo; overlap ke duplicate (section + qNo) me poora wala rakho.
function mergeParts(results) {
  const seen = new Map();
  Object.keys(results).sort((a, b) => a - b).forEach((p) =>
    results[p].q.forEach((row) => {
      const k = row[0] + "|" + row[1];
      const old = seen.get(k);
      if (!old || rowScore(row) > rowScore(old)) seen.set(k, row);
    }));
  return [...seen.values()];
}

// Kaun se parts dobara padhne hain: adhoora/khaali part, ya question-number ke gap ke paas wale parts.
function weakParts(job, merged) {
  const weak = new Set();
  const ps = Object.keys(job.results).map(Number);
  ps.forEach((p) => { const r = job.results[p]; if (!r.skipped && (r.partial || r.q.length === 0)) weak.add(p); });
  const bySec = new Map();
  merged.forEach((r) => { if (!bySec.has(r[0])) bySec.set(r[0], new Set()); bySec.get(r[0]).add(r[1]); });
  bySec.forEach((nums, sec) => {
    const max = Math.max(...nums);
    for (let n = 1; n < max; n++)
      if (!nums.has(n))
        ps.forEach((p) => {
          const has = (x) => job.results[p].q.some((r) => r[0] === sec && r[1] === x);
          if (has(n - 1) || has(n + 1)) weak.add(p);
        });
  });
  return [...weak].filter((p) => (job.tries[p] || 0) < MAX_PART_TRIES);
}
const DUP = "Already uploaded. This paper is already in your list.";

export default function Uploader({ onSave, existing = [] }) {
  const router = useRouter();
  const [items, setItems] = useState([]);
  const [drag, setDrag] = useState(false);
  const [, setTick] = useState(0);
  const queue = useRef([]);
  const ctrls = useRef({});
  const running = useRef(false);
  const batch = useRef(0);
  const addRef = useRef(null);
  const jobs = useRef({}); // har file ka progress (kaun se parts ho gaye) - retry yahin se aage badhta hai
  const existingRef = useRef(existing);
  existingRef.current = existing;
  const itemsRef = useRef([]);
  itemsRef.current = items;
  const patch = (id, p) => setItems((l) => l.map((i) => (i.id === id ? { ...i, ...p } : i)));
  const working = items.some((i) => i.status === "working");

  // Pipeline: Upload -> Extract (parts) -> Match answers -> Analyse.
  // Har stage ka result `job` me yaad rehta hai, isliye retry wahin se shuru hota hai jahan ruka tha:
  // sirf fail/adhoore parts dobara Gemini ko jate hain, aur Analyse fail ho to Gemini dobara nahi bulata.
  async function run(id, file) {
    const ctrl = new AbortController();
    ctrls.current[id] = ctrl;
    const sleep = (ms) =>
      new Promise((res) => {
        const t = setTimeout(res, ms);
        ctrl.signal.addEventListener("abort", () => { clearTimeout(t); res(); }, { once: true });
      });
    const job = (jobs.current[id] ||= { results: {}, tries: {}, redo: new Set(), parts: null, merged: null });
    const stage = (n, extra) => patch(id, { stage: n, ...extra });
    const isFatal = (e) => e.fatal || [400, 401, 403, 404].includes(e.status);
    let attempt = 0, unreadable = 0;
    try {
      for (;;) {
        attempt++;
        patch(id, { status: "working", start: Date.now(), error: null, attempt, waiting: 0 });
        try {
          if (!job.merged) {
            // 1) Upload
            stage(0);
            await file.arrayBuffer();

            // 2) Extract: sirf wo parts jo abhi tak nahi hue ya dobara padhne hain
            const total = job.parts ?? WANT_PARTS;
            const todo = [];
            for (let p = 0; p < total; p++) if (!job.results[p] || job.redo.has(p)) todo.push(p);
            stage(1, { partsTodo: todo.map((p) => p + 1).join(", "), partsTotal: total });
            const fetchPart = async (p) => {
              const fd = new FormData();
              fd.append("file", file);
              fd.append("part", String(p));
              fd.append("parts", String(WANT_PARTS));
              const res = await fetch("/api/analyze", { method: "POST", body: fd, signal: ctrl.signal });
              const data = await res.json().catch(() => ({}));
              if (!res.ok) {
                const err = new Error(data.error || "Analysis failed");
                err.status = res.status;
                if (data.daily) err.fatal = true; // daily quota khatam: baar baar retry se kuch nahi hoga
                throw err;
              }
              job.tries[p] = (job.tries[p] || 0) + 1;
              job.parts = data.parts;
              const prev = job.results[p];
              if (!prev || data.q.length > prev.q.length || (prev.partial && !data.partial)) job.results[p] = data;
              job.redo.delete(p);
            };
            const settled = await Promise.allSettled(todo.map(fetchPart));
            const bad = settled.filter((x) => x.status === "rejected").map((x) => x.reason);
            if (bad.length) throw bad.find(isFatal) || bad.find((e) => e.name === "AbortError") || bad[0];

            // 3) Match answers: parts jodo, gaps/adhoore parts pakdo
            stage(2);
            const merged = mergeParts(job.results);
            if (!merged.length) {
              job.results = {}; job.tries = {}; job.parts = null;
              const err = new Error(
                "No questions with chosen/correct answers were found. This looks like a plain question paper, not a response sheet " +
                  "(it needs the green-tick answers and your chosen options).",
              );
              err.status = 422;
              throw err;
            }
            const weak = merged.length < MIN_Q ? weakParts(job, merged) : [];
            if (weak.length) {
              weak.forEach((p) => job.redo.add(p));
              const err = new Error(`Only ${merged.length} of ${MIN_Q} questions found. Re-reading part ${weak.map((p) => p + 1).join(", ")} only`);
              err.status = 206;
              throw err;
            }
            const title = Object.keys(job.results).sort((a, b) => a - b).map((p) => job.results[p].title).find((t) => t && t.trim()) || "";
            job.merged = { title, q: merged };
          }

          // 4) Analyse + save (local; fail ho to sirf yahi stage dobara)
          stage(3);
          const data = job.merged;
          const title = data.title || file.name.replace(/\.pdf$/i, "");
          // Same paper under a different file name: same title + same question count
          const dup = existingRef.current.find((x) => x.title === title && x.q?.length === data.q.length);
          if (dup) {
            const err = new Error(DUP);
            err.fatal = true;
            throw err;
          }
          const p = {
            ...buildPaper(title, data.q),
            fp: fpOf(file),
            id: "up-" + Date.now() + Math.floor(Math.random() * 1000),
            uploaded: true,
          };
          try { await savePdf(p.id, file); } catch {}
          if (!onSave(p)) {
            const err = new Error("Could not save in this browser (storage may be full). Delete old papers and retry.");
            err.fatal = true;
            throw err;
          }
          delete jobs.current[id];
          patch(id, { status: "done", paperId: p.id, count: data.q.length });
          return p.id;
        } catch (e) {
          if (ctrl.signal.aborted || e.name === "AbortError") throw e;
          if (isFatal(e)) throw e;
          // 422 = paper padha nahi ja saka. Kabhi temporary hota hai, isliye 3 baar try, phir ruk jao.
          if (e.status === 422 && ++unreadable >= 3) throw e;
          const wait = e.status === 206 ? 2 : Math.min(30, attempt * 3);
          patch(id, { status: "working", start: 0, lastError: e.message, waiting: wait, resume: job.merged ? 3 : 1 });
          await sleep(wait * 1000);
          if (ctrl.signal.aborted) throw new DOMException("Cancelled", "AbortError");
        }
      }
    } catch (e) {
      patch(id, { status: "error", error: e.name === "AbortError" ? "Cancelled" : e.message });
    } finally {
      delete ctrls.current[id];
    }
  }

  async function drain() {
    if (running.current) return;
    running.current = true;
    const done = [];
    while (queue.current.length) {
      const { id, file } = queue.current.shift();
      const pid = await run(id, file);
      if (pid) done.push(pid);
    }
    running.current = false;
    if (done.length === 1 && batch.current === 1) setTimeout(() => router.push(`/paper?id=${done[0]}`), 900);
  }

  function add(fileList) {
    const list = [...(fileList || [])];
    if (!list.length) return;
    const fresh_fps = new Set();
    const fresh = list.map((file) => {
      let error = null;
      const fp = fpOf(file);
      const seen = existingRef.current.some((p) => p.fp === fp) ||
        itemsRef.current.some((i) => i.fp === fp && i.status !== "error") ||
        fresh_fps.has(fp);
      fresh_fps.add(fp);
      if (seen) error = DUP;
      else if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") error = "This is not a PDF file.";
      else if (file.size > MAX) error = `Too large (${fmtSize(file.size)}). The limit is 14 MB.`;
      return { id: Math.random().toString(36).slice(2), fp, file, name: file.name, size: file.size, status: error ? "error" : "queued", error };
    });
    setItems((l) => [...l, ...fresh]);
    const ok = fresh.filter((f) => f.status === "queued");
    ok.forEach((f) => queue.current.push({ id: f.id, file: f.file }));
    batch.current = ok.length;
    drain();
  }
  addRef.current = add;

  function retry(i) {
    patch(i.id, { status: "queued", error: null });
    queue.current.push({ id: i.id, file: i.file });
    batch.current = 0;
    drain();
  }
  function remove(i) {
    ctrls.current[i.id]?.abort();
    delete jobs.current[i.id];
    queue.current = queue.current.filter((q) => q.id !== i.id);
    if (i.status !== "working") setItems((l) => l.filter((x) => x.id !== i.id));
  }

  // Live timer while something is processing
  useEffect(() => {
    if (!working) return;
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [working]);

  // Warn before closing the tab mid-analysis
  useEffect(() => {
    if (!working) return;
    const f = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", f);
    return () => window.removeEventListener("beforeunload", f);
  }, [working]);

  // Drop a PDF anywhere on the page
  useEffect(() => {
    let n = 0;
    const isFiles = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
    const enter = (e) => { if (isFiles(e)) { e.preventDefault(); n++; setDrag(true); } };
    const leave = () => { n = Math.max(0, n - 1); if (!n) setDrag(false); };
    const over = (e) => { if (isFiles(e)) e.preventDefault(); };
    const drop = (e) => { if (!isFiles(e)) return; e.preventDefault(); n = 0; setDrag(false); addRef.current(e.dataTransfer.files); };
    window.addEventListener("dragenter", enter); window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", over); window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter); window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", over); window.removeEventListener("drop", drop);
    };
  }, []);

  const doneCount = items.filter((i) => i.status === "done").length;
  const label = { queued: "Queued", working: "Processing", done: "Complete", error: "Failed" };
  const dot = { queued: "bg-stone-500", working: "bg-teal-400 motion-safe:animate-pulse", done: "bg-emerald-400", error: "bg-rose-400" };
  const brackets = ["left-3 top-3 border-l-2 border-t-2", "right-3 top-3 border-r-2 border-t-2", "bottom-3 left-3 border-b-2 border-l-2", "bottom-3 right-3 border-b-2 border-r-2"];
  const ghost = "rounded-md px-2.5 py-1 text-xs font-medium text-stone-300 ring-1 ring-white/15 hover:bg-white/10";

  return (
    <div>
      {drag && (
        <div className="pointer-events-none fixed inset-0 z-30 grid place-items-center bg-stone-950/70 backdrop-blur-sm">
          <div className="rounded-xl border border-dashed border-teal-400 px-16 py-12 text-center text-white">
            <p className="text-xl font-semibold">Release to import</p>
            <p className="mt-1 text-sm text-stone-300">PDF files only</p>
          </div>
        </div>
      )}

      <section className="rounded-xl bg-stone-950 p-5 text-stone-100 shadow-xl shadow-stone-900/10 ring-1 ring-white/10"
        style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px)", backgroundSize: "24px 24px" }}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-wide">Import paper</h2>
          <span className="font-mono text-[11px] text-stone-400">{items.length ? `${doneCount}/${items.length} complete` : "PDF · max 14 MB"}</span>
        </div>

        <label className={`group relative mt-4 block cursor-pointer rounded-xl border border-dashed px-6 py-10 text-center transition focus-within:ring-2 focus-within:ring-teal-400 ${drag ? "border-teal-400 bg-teal-400/5" : "border-stone-600 hover:border-teal-400"}`}>
          <input type="file" accept="application/pdf" multiple className="sr-only"
            onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
          {brackets.map((b) => <span key={b} aria-hidden className={`pointer-events-none absolute h-4 w-4 border-teal-400 transition-all group-hover:h-5 group-hover:w-5 ${b}`} />)}
          <svg viewBox="0 0 24 24" className="mx-auto h-9 w-9 text-teal-400" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 16V5m0 0-4 4m4-4 4 4M5 19h14" />
          </svg>
          <p className="mt-3 text-base font-semibold">Drop a response-sheet PDF</p>
          <p className="mt-1 text-sm text-stone-400">Drag it anywhere on this page, or</p>
          <span className="mt-3 inline-flex rounded-md bg-white px-3.5 py-1.5 text-sm font-semibold text-stone-900 group-hover:bg-teal-300">Choose files</span>
          <p className="mt-3 font-mono text-[11px] text-stone-500">Multiple files supported</p>
        </label>

        {items.length > 0 && (
          <ul className="mt-4 space-y-2" aria-live="polite">
            {items.map((i) => {
              const el = i.start ? Math.floor((Date.now() - i.start) / 1000) : 0;
              const cur = i.stage ?? stepAt(el);
              const prog = i.status === "done" ? 100 : i.status === "working" ? Math.max([0, 10, 60, 85][cur] ?? 0, Math.min(95, Math.round(100 * (1 - Math.exp(-el / 45))))) : 0;
              const fatal = i.error === "This is not a PDF file." || i.error === DUP || i.error?.startsWith("Too large");
              return (
                <li key={i.id} className="relative overflow-hidden rounded-lg bg-white/[0.04] ring-1 ring-white/10">
                  <div className="flex items-center gap-3 px-3 py-2.5">
                    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-stone-400" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                      <path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5" />
                    </svg>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium" title={i.name}>{i.name}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-stone-400">
                        <span className={`h-1.5 w-1.5 rounded-full ${dot[i.status]}`} />
                        {label[i.status]} · {fmtSize(i.size)}
                        {i.status === "working" && <> · {mmss(el)}</>}
                        {i.status === "done" && <> · {i.count} questions</>}
                      </p>
                    </div>
                    {i.status === "queued" && <button onClick={() => remove(i)} className={ghost}>Remove</button>}
                    {i.status === "working" && <button onClick={() => remove(i)} className={ghost}>Cancel</button>}
                    {i.status === "done" && <Link href={`/paper?id=${i.paperId}`} className="rounded-md bg-teal-400 px-3 py-1.5 text-xs font-semibold text-stone-950 hover:bg-teal-300">Open analysis →</Link>}
                    {i.status === "error" && (
                      <div className="flex gap-2">
                        {!fatal && <button onClick={() => retry(i)} className={ghost}>Retry</button>}
                        <button onClick={() => remove(i)} className={ghost}>Dismiss</button>
                      </div>
                    )}
                  </div>

                  {i.status === "working" && (
                    <div className="px-3 pb-3">
                      <div className="grid grid-cols-4 gap-1.5">
                        {STEPS.map((s, k) => (
                          <div key={s}>
                            <div className={`h-1 rounded-full ${k < cur ? "bg-teal-400" : k === cur ? "bg-teal-400/60 motion-safe:animate-pulse" : "bg-white/10"}`} />
                            <p className={`mt-1.5 text-[11px] ${k <= cur ? "text-stone-200" : "text-stone-500"}`}>{s}</p>
                          </div>
                        ))}
                      </div>
                      <p className="mt-2 text-[11px] text-stone-500">
                        {cur === 1 && i.partsTotal > 1 && !i.waiting ? <span className="text-stone-400">Reading part{i.partsTodo?.includes(",") ? "s" : ""} {i.partsTodo} of {i.partsTotal}. </span> : null}
                        {i.attempt > 1 || i.waiting ? <span className="text-amber-300">Failed ({i.lastError || "error"}). Retrying automatically from <b>{STEPS[i.resume ?? 1]}</b> (finished steps are kept) · attempt {i.attempt}{i.waiting ? ` · next try in ${i.waiting}s` : ""}. </span> : null}
                        Usually 1–2 minutes. Keep this tab open.
                      </p>
                    </div>
                  )}
                  {i.status === "done" && (
                    <p className={`px-3 pb-2.5 text-[11px] ${i.count < MIN_Q ? "text-amber-300" : "text-stone-500"}`}>
                      {i.count < MIN_Q ? `Fewer than ${MIN_Q} questions were found. Check the analysis for gaps.` : "Opening your analysis…"}
                    </p>
                  )}
                  {i.status === "error" && <p className="px-3 pb-2.5 text-xs text-rose-300">{i.error}</p>}

                  <div role="progressbar" aria-valuenow={prog} aria-valuemin={0} aria-valuemax={100}
                    className={`absolute inset-x-0 bottom-0 h-0.5 ${i.status === "error" ? "bg-rose-400/60" : "bg-white/5"}`}>
                    <div className="h-full bg-teal-400 transition-all duration-700" style={{ width: `${i.status === "error" ? 0 : prog}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {!working && items.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <button onClick={() => setItems((l) => l.filter((i) => i.status === "queued" || i.status === "working"))} className="text-stone-400 hover:text-white">Clear list</button>
            {doneCount > 1 && <Link href="/overall" className="font-semibold text-teal-300 hover:underline">{doneCount} papers added. View overall analysis →</Link>}
          </div>
        )}

        <p className="mt-4 border-t border-white/10 pt-3 text-[11px] leading-relaxed text-stone-500">
          Works best with SSC response sheets that show the green-tick answer key. Your PDF is sent to Google’s Gemini API for processing and is stored only in this browser.
        </p>
      </section>
    </div>
  );
}

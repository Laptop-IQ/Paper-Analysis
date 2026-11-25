"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { buildPaper } from "../lib/buildPaper";
import { usePapers } from "../lib/usePapers";
import { usePdfUrl, savePdf, deletePdf } from "../lib/pdfStore";
import { toRows, tally, qHref } from "../lib/analysis";

export default function Page() {
  const router = useRouter();
  const { list, setUploaded, ready } = usePapers();
  const [pid, setPid] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Pichla dekha hua paper yaad rakho
  useEffect(() => {
    if (ready) setPid(localStorage.getItem("activePaper"));
  }, [ready]);
  const paper = list.find((p) => p.id === pid) || list[0];
  const choose = (id) => { setPid(id); try { localStorage.setItem("activePaper", id); } catch {} };

  const pdfUrl = usePdfUrl(paper);
  const rows = useMemo(() => toRows(paper), [paper]);
  const all = tally(rows, paper.marks);
  const attempted = all.c + all.w;
  const accuracy = attempted ? Math.round((all.c / attempted) * 100) : 0;
  const go = (extra) => router.push(qHref(paper.id, extra));

  async function onUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true); setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/analyze", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis fail ho gaya");
      const p = { ...buildPaper(data.title || file.name.replace(/\.pdf$/i, ""), data.q), id: "up-" + Date.now(), uploaded: true };
      try { await savePdf(p.id, file); } catch {}
      setUploaded((u) => [...u, p]); choose(p.id);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  function removePaper() {
    deletePdf(paper.id).catch(() => {});
    setUploaded((u) => u.filter((p) => p.id !== paper.id));
    choose(list[0].id);
  }

  const rowProps = (extra) => ({
    onClick: () => go(extra),
    onKeyDown: (e) => e.key === "Enter" && go(extra),
    tabIndex: 0,
    role: "link",
    className: "cursor-pointer border-t border-slate-200 hover:bg-indigo-50 focus:bg-indigo-50 focus:outline-none",
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 [color-scheme:light]">
      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{paper.title}: Topic-wise Analysis</h1>
            <p className="mt-1 text-sm text-slate-600">
              Marking +{paper.marks.right} / −{paper.marks.wrong}. Kisi bhi section ya topic par click karo, uske questions naye page par khulenge.
            </p>
          </div>
          {list.length > 1 && (
            <select value={paper.id} onChange={(e) => choose(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
              {list.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          )}
        </div>

        <div className="mt-6 rounded-lg border border-dashed border-slate-300 bg-white p-4 text-sm">
          <label className="font-medium">Naya paper upload karo (PDF)</label>
          <input type="file" accept="application/pdf" disabled={busy} onChange={onUpload} className="mt-2 block w-full text-sm" />
          {busy && <p className="mt-2 text-indigo-700">Paper padh raha hoon, 1-2 minute lag sakte hain...</p>}
          {error && <p className="mt-2 text-rose-700">{error}</p>}
          {paper.uploaded && <button onClick={removePaper} className="mt-2 text-rose-700 underline">Ye paper hatao</button>}
        </div>

        <h2 className="mt-8 text-lg font-semibold">Overall</h2>
        <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr><th className="p-3">Section</th><th className="p-3">Correct</th><th className="p-3">Wrong</th><th className="p-3">Skipped</th><th className="p-3">Score</th></tr>
            </thead>
            <tbody>
              {paper.sections.map((s) => {
                const t = tally(rows.filter((r) => r.section === s.name), paper.marks);
                return (
                  <tr key={s.name} {...rowProps({ section: s.name })}>
                    <td className="p-3 font-medium">{s.name}</td>
                    <td className="p-3">{t.c}</td><td className="p-3">{t.w}</td><td className="p-3">{t.s}</td>
                    <td className="p-3 font-semibold">{t.score} / {t.total * paper.marks.right}</td>
                  </tr>
                );
              })}
              <tr {...rowProps({})} className="cursor-pointer border-t-2 border-slate-300 bg-slate-50 font-bold hover:bg-indigo-50">
                <td className="p-3">Total</td><td className="p-3">{all.c}</td><td className="p-3">{all.w}</td><td className="p-3">{all.s}</td>
                <td className="p-3">{all.score} / {all.total * paper.marks.right}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-slate-600">
          Attempt {attempted}/{all.total} tha aur accuracy ~{accuracy}% hai. Skipped questions: {all.s}.
        </p>

        {paper.sections.map((s, i) => {
          const sr = rows.filter((r) => r.section === s.name);
          const topics = [...new Set(sr.map((r) => r.topic))];
          return (
            <section key={s.name} className="mt-10">
              <h2 className="text-lg font-semibold">{i + 1}. {s.full}</h2>
              <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr><th className="p-3">Topic</th><th className="p-3">Q.No</th><th className="p-3">Result</th><th className="p-3">PDF me kholo</th></tr>
                  </thead>
                  <tbody>
                    {topics.map((t) => {
                      const tr = sr.filter((r) => r.topic === t);
                      const x = tally(tr, paper.marks);
                      return (
                        <tr key={t} {...rowProps({ section: s.name, topic: t })}>
                          <td className="p-3 font-medium">{t}</td>
                          <td className="p-3">{tr.map((r) => r.no).join(", ")}</td>
                          <td className="p-3">
                            <span className="font-semibold">{x.c}/{x.total}</span>
                            {x.w > 0 && <span className="ml-2 text-rose-700">{x.w} galat</span>}
                            {x.s > 0 && <span className="ml-2 text-amber-700">{x.s} skipped</span>}
                            {x.c === x.total && <span className="ml-2 text-emerald-700">sab sahi</span>}
                            {x.c === 0 && <span className="ml-2 text-rose-700">0 sahi</span>}
                          </td>
                          <td className="p-3" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                            {pdfUrl
                              ? [...new Set(tr.map((r) => r.page).filter(Boolean))].sort((a, b) => a - b).map((pg) => (
                                  <a key={pg} href={`${pdfUrl}#page=${pg}`} target="_blank" rel="noreferrer" className="mr-2 text-indigo-700 underline">p.{pg}</a>
                                ))
                              : <span className="text-slate-400">-</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 text-sm">
                <p className="font-semibold">Weak points</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-700">
                  {s.notes.map((n) => <li key={n}>{n}</li>)}
                </ul>
              </div>
            </section>
          );
        })}

        <section className="mt-10">
          <h2 className="text-lg font-semibold">Priority Improvement Plan</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700">
            {paper.plan.map((p) => <li key={p}>{p}</li>)}
          </ol>
        </section>
      </main>
    </div>
  );
}

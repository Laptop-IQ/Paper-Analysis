"use client";
import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { usePapers } from "../../lib/usePapers";
import { usePdfUrl } from "../../lib/pdfStore";
import { useHindi } from "../../lib/useHindi";
import { STATUS, toRows, qHref } from "../../lib/analysis";

function View() {
  const sp = useSearchParams();
  const { list, ready } = usePapers();
  const paper = list.find((p) => p.id === sp.get("paper"));
  if (!ready) return <p className="p-8 text-sm text-slate-500">Load ho raha hai...</p>;
  if (!paper) {
    return (
      <div className="p-8 text-sm">
        Ye paper nahi mila. <Link href="/" className="text-indigo-700 underline">Analysis par wapas jao</Link>
      </div>
    );
  }
  return <List paper={paper} section={sp.get("section")} topic={sp.get("topic")} st={sp.get("st")} />;
}

function List({ paper, section, topic, st }) {
  const pid = paper.id;
  const pdfUrl = usePdfUrl(paper);
  const rows = toRows(paper);
  const base = rows.filter((r) => (!section || r.section === section) && (!topic || r.topic === topic));
  const shown = base.filter((r) => !st || r.st === st);
  const { lang, setLang, view, busy, error } = useHindi(pid, shown);
  const link = (extra) => qHref(pid, { ...(section && { section }), ...(topic && { topic }), ...extra });
  const hasEnglish = shown.some((r) => r.section === "English");

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/" className="text-sm text-indigo-700 underline">← Analysis par wapas</Link>
      <h1 className="mt-3 text-2xl font-bold">{[section, topic].filter(Boolean).join(" › ") || "Saare questions"}</h1>
      <p className="mt-1 text-sm text-slate-600">{paper.title}</p>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        {pdfUrl && shown[0]?.page && (
          <a href={`${pdfUrl}#page=${shown[0].page}`} target="_blank" rel="noreferrer"
            className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700">
            PDF me kholo (page {shown[0].page})
          </a>
        )}
        <div className="inline-flex overflow-hidden rounded-md border border-slate-300 text-sm">
          {[["en", "English"], ["hi", "हिन्दी"]].map(([k, label]) => (
            <button key={k} onClick={() => setLang(k)}
              className={`px-3 py-1.5 ${lang === k ? "bg-slate-800 text-white" : "bg-white hover:bg-slate-100"}`}>{label}</button>
          ))}
        </div>
        {busy && <span className="text-sm text-indigo-700">Hindi me anuvaad ho raha hai...</span>}
      </div>
      {error && <p className="mt-2 text-sm text-rose-700">{error}</p>}
      {lang === "hi" && hasEnglish && (
        <p className="mt-2 text-xs text-slate-500">English Comprehension ke questions Hindi me nahi badle jate, wo English me hi dikhenge.</p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Link href={link({})} className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ring-slate-300 ${!st ? "bg-slate-800 text-white ring-0" : "bg-white"}`}>
          All ({base.length})
        </Link>
        {Object.entries(STATUS).map(([k, v]) => (
          <Link key={k} href={link({ st: k })}
            className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ring-slate-300 ${st === k ? v.chip + " ring-0" : "bg-white"}`}>
            {v.label} ({base.filter((r) => r.st === k).length})
          </Link>
        ))}
      </div>

      <div className="mt-5 space-y-3">
        {shown.map((r) => {
          const v = view(r);
          const opts = r.options ? (v.options || r.options) : null;
          return (
            <article key={r.section + r.no} className={`rounded-lg border border-slate-200 border-l-4 bg-white p-4 ${STATUS[r.st].bar}`}>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-800">{r.section} Q.{r.no}</span>
                <Link href={qHref(pid, { section: r.section, topic: r.topic })} className="rounded bg-slate-100 px-2 py-0.5 hover:bg-slate-200">{r.topic}</Link>
                {pdfUrl && r.page && (
                  <a href={`${pdfUrl}#page=${r.page}`} target="_blank" rel="noreferrer" className="text-indigo-700 underline">PDF p.{r.page}</a>
                )}
                <span className={`ml-auto rounded-full px-2 py-0.5 font-medium ${STATUS[r.st].chip}`}>{STATUS[r.st].label}</span>
              </div>
              <p className="mt-3 whitespace-pre-line text-sm font-medium leading-relaxed">{v.text}</p>
              {opts ? (
                <ul className="mt-3 space-y-1 text-sm">
                  {opts.map((o, i) => {
                    const n = i + 1, right = n === r.correct, mine = n === r.chosen;
                    return (
                      <li key={n} className={`flex gap-2 ${right ? "text-emerald-700" : "text-rose-700"} ${mine ? "font-semibold" : ""}`}>
                        <span className="w-4 shrink-0">{right ? "✓" : "✗"}</span>
                        <span>{n}. {o || <i className="text-slate-400">(option image me hai)</i>}</span>
                        {mine && <span className="ml-auto shrink-0 text-xs text-slate-500">aapka jawab</span>}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-slate-700">
                  Aapka jawab: <b>{r.chosen ? `Option ${r.chosen}` : "Not answered"}</b>
                  <span className="mx-2 text-slate-300">|</span>
                  Sahi jawab: <b className="text-emerald-700">Option {r.correct}: {r.ans}</b>
                </p>
              )}
              {!r.chosen && <p className="mt-2 text-xs text-amber-700">Ye question aapne skip kiya tha.</p>}
              {r.needsPdf && (
                <p className="mt-2 text-xs text-slate-500">Is question me figure ya formula image me hai, jo yahan nahi dikhta. Poora dekhne ke liye original PDF kholo.</p>
              )}
            </article>
          );
        })}
        {shown.length === 0 && <p className="text-sm text-slate-500">Is filter me koi question nahi hai.</p>}
      </div>
    </main>
  );
}

export default function QuestionsPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 [color-scheme:light]">
      <Suspense fallback={<p className="p-8 text-sm text-slate-500">Load ho raha hai...</p>}>
        <View />
      </Suspense>
    </div>
  );
}

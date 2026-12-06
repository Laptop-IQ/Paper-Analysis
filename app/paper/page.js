"use client";
import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { usePapers } from "../../lib/usePapers";
import { usePdfUrl } from "../../lib/pdfStore";
import { toRows, tally, qHref } from "../../lib/analysis";
import { downloadQuizCsv } from "../../lib/exportQuiz";
import { Shell, Card, Stat, Ring, Bar, Chip, Skeleton, pct, toneFor, levelFor } from "../../components/ui";
import { Icon } from "../../components/Icons";

function View() {
  const sp = useSearchParams();
  const { list, ready } = usePapers();
  if (!ready) return <Skeleton />;
  const paper = list.find((p) => p.id === sp.get("id"));
  if (!paper) {
    return (
      <Card className="p-6 text-sm">
        <p>This paper was not found in this browser. It may have been deleted, or the link was opened in a different browser.</p>
        <Link href="/" className="mt-3 inline-block font-medium text-teal-700 hover:underline"><Icon.ArrowLeft size={14} className="mr-1 inline align-[-2px]" />Back to all papers</Link>
      </Card>
    );
  }
  return <Analysis paper={paper} />;
}

function Analysis({ paper }) {
  const router = useRouter();
  const pdfUrl = usePdfUrl(paper);
  const rows = toRows(paper);
  const all = tally(rows, paper.marks);
  const max = all.total * paper.marks.right;
  const sc = pct(all.score, max);
  const review = all.w + all.s;
  const go = (extra) => router.push(qHref(paper.id, extra));
  const rowProps = (extra) => ({
    onClick: () => go(extra),
    onKeyDown: (e) => e.key === "Enter" && go(extra),
    tabIndex: 0, role: "link",
    className: "cursor-pointer border-t border-stone-100 transition hover:bg-teal-50/60 focus:bg-teal-50 focus:outline-none",
  });

  return (
    <>
      <Link href="/" className="text-sm font-medium text-teal-700 hover:underline print:hidden"><Icon.ArrowLeft size={14} className="mr-1 inline align-[-2px]" />All papers</Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight">{paper.title}</h1>
          <p className="text-sm text-stone-500">Marking: +{paper.marks.right} correct, −{paper.marks.wrong} wrong. Click any section or topic to see its questions.</p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm print:hidden">
          {review > 0 && <Link href={qHref(paper.id, { st: "review", mode: "practice" })} className="rounded-xl bg-teal-700 px-3.5 py-2 font-semibold text-white hover:bg-teal-800">Practice {review} mistakes</Link>}
          <Link href={qHref(paper.id)} className="rounded-xl border border-stone-200 bg-white px-3.5 py-2 font-medium hover:bg-stone-50">All questions</Link>
          <button onClick={() => downloadQuizCsv(paper)} className="rounded-xl border border-stone-200 bg-white px-3.5 py-2 font-medium hover:bg-stone-50">Download Excel file</button>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[auto_1fr]">
        <Card className="flex items-center gap-5 p-5">
          <Ring value={sc} tone={toneFor(sc)} size={112} />
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-stone-500">Total score</p>
            <p className="font-serif text-4xl font-semibold">{all.score}<span className="text-base font-medium text-stone-400"> / {max}</span></p>
          </div>
        </Card>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Accuracy" value={`${pct(all.c, all.c + all.w)}%`} sub={`${all.c} of ${all.c + all.w} attempted`} />
          <Stat label="Attempted" value={`${all.c + all.w}/${all.total}`} sub={`${pct(all.c + all.w, all.total)}% of paper`} />
          <Stat label="Skipped" value={all.s} sub="unanswered" />
          <Stat label="Marks lost" value={+(max - all.score).toFixed(1)} sub="vs. a perfect score" />
        </div>
      </div>

      <h2 className="mt-10 font-serif text-xl font-semibold">Sections</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {paper.sections.map((s) => {
          const t = tally(rows.filter((r) => r.section === s.name), paper.marks), a = pct(t.c, t.total);
          return (
            <button key={s.name} onClick={() => go({ section: s.name })} className="text-left">
              <Card className="p-4 transition hover:-transtone-y-0.5 hover:shadow-md">
                <p className="font-semibold">{s.name}</p>
                <p className="mt-1 font-serif text-2xl font-semibold">{t.score}<span className="text-sm font-medium text-stone-400"> / {t.total * paper.marks.right}</span></p>
                <Bar value={a} tone={toneFor(a)} className="mt-2 w-full" />
                <p className="mt-2 text-xs text-stone-500">{t.c} correct · {t.w} wrong · {t.s} skipped</p>
              </Card>
            </button>
          );
        })}
      </div>

      {paper.sections.map((s) => {
        const sr = rows.filter((r) => r.section === s.name);
        const topics = [...new Set(sr.map((r) => r.topic))];
        return (
          <section key={s.name} className="mt-10 break-inside-avoid">
            <h2 className="font-serif text-xl font-semibold">{s.full}</h2>
            <Card className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 bg-stone-50/70 text-[11px] uppercase tracking-[0.08em] text-stone-500">
                  <tr><th className="p-3">Topic</th><th className="p-3">Questions</th><th className="p-3">Result</th><th className="p-3">Accuracy</th><th className="p-3">Level</th><th className="p-3 print:hidden">PDF</th></tr>
                </thead>
                <tbody>
                  {topics.map((t) => {
                    const tr = sr.filter((r) => r.topic === t), x = tally(tr, paper.marks), a = pct(x.c, x.total);
                    return (
                      <tr key={t} {...rowProps({ section: s.name, topic: t })}>
                        <td className="p-3 font-medium">{t}</td>
                        <td className="p-3 text-stone-500">{tr.map((r) => r.no).join(", ")}</td>
                        <td className="p-3">
                          <span className="font-semibold">{x.c}/{x.total}</span>
                          {x.w > 0 && <span className="ml-2 text-rose-600">{x.w} wrong</span>}
                          {x.s > 0 && <span className="ml-2 text-amber-600">{x.s} skipped</span>}
                        </td>
                        <td className="p-3"><Bar value={a} tone={toneFor(a)} /></td>
                        <td className="p-3"><Chip tone={toneFor(a)}>{levelFor(a)}</Chip></td>
                        <td className="p-3 print:hidden" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                          {pdfUrl ? [...new Set(tr.map((r) => r.page).filter(Boolean))].sort((a, b) => a - b).map((pg) => (
                            <a key={pg} href={`${pdfUrl}#page=${pg}`} target="_blank" rel="noreferrer" className="mr-2 font-medium text-teal-700 hover:underline">p.{pg}</a>
                          )) : <span className="text-stone-300">–</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
              <p className="font-semibold text-amber-900">Weak points</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-amber-900/80">{s.notes.map((n) => <li key={n}>{n}</li>)}</ul>
            </div>
          </section>
        );
      })}

      <section className="mt-10">
        <h2 className="font-serif text-xl font-semibold">Priority improvement plan</h2>
        <ol className="mt-3 grid gap-3 sm:grid-cols-2">
          {paper.plan.map((p, i) => (
            <li key={p}><Card className="flex gap-3 p-4 text-sm">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-teal-700 text-xs font-bold text-white">{i + 1}</span>
              <span className="text-stone-700">{p}</span>
            </Card></li>
          ))}
        </ol>
      </section>
    </>
  );
}

export default function Page() {
  return <Shell><Suspense fallback={<Skeleton />}><View /></Suspense></Shell>;
}

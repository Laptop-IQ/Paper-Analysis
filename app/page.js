"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePapers } from "../lib/usePapers";
import { pruneBookmarks } from "../lib/useBookmarks";
import { countPaperData, purgePaperData } from "../lib/paperDelete";
import DeletePaperDialog, { Icon } from "../components/DeletePaperDialog";
import UndoToast from "../components/UndoToast";
import Uploader from "../components/Uploader";
import FixPaper from "../components/FixPaper";
import { toRows, tally, qHref } from "../lib/analysis";
import { Shell, Card, Ring, Bar, Chip, pct, toneFor } from "../components/ui";
import { Icon as Ico } from "../components/Icons";

export default function Home() {
  const { list, uploaded, update, ready } = usePapers();
  const [showAll, setShowAll] = useState(false); // default: sirf 2 papers
  const LIMIT = 2;

  // ---- Pro delete: confirm modal -> turant hide -> 8 sec Undo -> tab permanent safai ----
  const [confirmP, setConfirmP] = useState(null); // { p, counts }
  const [undo, setUndo] = useState(null); // { id, title }
  const pending = useRef(null); // { raw, index } jab tak Undo possible hai

  const flush = () => {
    // undo window khatam: ab asli delete
    if (pending.current) {
      purgePaperData(pending.current.raw.id);
      pending.current = null;
    }
    setUndo(null);
  };
  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Page khulte hi: jin papers ka ab wajood nahi, unke leftover bookmarks saaf karo.
  const pruned = useRef(false);
  useEffect(() => {
    if (!ready || pruned.current) return;
    pruned.current = true;
    pruneBookmarks(list.map((p) => p.id));
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const askRemove = (p) => {
    const t = tally(toRows(p), p.marks);
    setConfirmP({
      p,
      counts: countPaperData(p.id),
      stats: { ...t, max: t.total * p.marks.right },
    });
  };
  const doRemove = () => {
    const { p } = confirmP;
    setConfirmP(null);
    flush(); // pichla pending delete pehle final kar do
    const index = uploaded.findIndex((x) => x.id === p.id);
    if (index < 0) return;
    pending.current = { raw: uploaded[index], index };
    update((u) => u.filter((x) => x.id !== p.id));
    setUndo({ id: p.id, title: p.title });
  };
  const undoRemove = () => {
    const pd = pending.current;
    if (!pd) return;
    pending.current = null;
    update((u) =>
      u.some((x) => x.id === pd.raw.id)
        ? u
        : [...u.slice(0, pd.index), pd.raw, ...u.slice(pd.index)],
    );
    setUndo(null);
  };

  return (
    <Shell>
      <section className="grid items-start gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        <div className="lg:pt-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-stone-500">
            Mock test analysis
          </p>
          <h1 className="mt-3 font-serif text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
            Know exactly where your marks are going.
          </h1>
          <p className="mt-4 max-w-md text-lg text-stone-600">
            Import a response sheet and get topic-level accuracy, a ranked list
            of weak areas, and a practice set built from your own mistakes.
          </p>
          <ol className="mt-8 divide-y divide-stone-200 border-y border-stone-200 text-sm">
            {[
              [
                "01",
                "Import",
                "Drop in the response-sheet PDF from the exam portal.",
              ],
              [
                "02",
                "Review",
                "See accuracy by section and topic, with page links back to the PDF.",
              ],
              [
                "03",
                "Improve",
                "Practise the questions you got wrong or skipped, and keep notes.",
              ],
            ].map(([n, t, d]) => (
              <li key={n} className="flex gap-4 py-3.5">
                <span className="font-mono text-stone-400">{n}</span>
                <p>
                  <span className="font-semibold text-stone-900">{t}.</span>{" "}
                  <span className="text-stone-600">{d}</span>
                </p>
              </li>
            ))}
          </ol>
        </div>
        <Uploader existing={uploaded} onSave={(p) => update((u) => [...u, p])} />
      </section>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl font-semibold">
          My papers <span className="text-stone-400">({list.length})</span>
        </h2>
        <div className="flex items-center gap-2">
          <Link
            href="/overall"
            className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700"
          >
            View overall analysis<Ico.ArrowRight size={14} className="ml-1 inline align-[-2px]" />
          </Link>
        </div>
      </div>

      {list.length === 0 && (
        <p className="mt-4 text-sm text-stone-500">
          Abhi koi paper nahi hai. Upar PDF upload karo.
        </p>
      )}
      <div className="mt-4 grid gap-5 md:grid-cols-2">
        {(showAll ? list : list.slice(0, LIMIT)).map((p) => {
          const rows = toRows(p),
            t = tally(rows, p.marks),
            max = t.total * p.marks.right;
          const sc = pct(t.score, max),
            acc = pct(t.c, t.c + t.w);
          const review = t.w + t.s;
          return (
            <Card key={p.id} className="p-5">
              <div className="flex items-start gap-4">
                <Ring value={sc} tone={toneFor(sc)} size={88} />
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold leading-snug">{p.title}</h3>
                  <p className="mt-1 font-serif text-3xl font-semibold tracking-tight">
                    {t.score}
                    <span className="text-sm font-medium text-stone-400">
                      {" "}
                      / {max}
                    </span>
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Chip tone="emerald">{t.c} correct</Chip>
                    <Chip tone="rose">{t.w} wrong</Chip>
                    <Chip tone="amber">{t.s} skipped</Chip>
                  </div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-xs text-stone-600">
                {p.sections.map((s) => {
                  const st = tally(
                    rows.filter((r) => r.section === s.name),
                    p.marks,
                  );
                  const a = pct(st.c, st.total);
                  return (
                    <div key={s.name}>
                      <div className="flex justify-between">
                        <span>{s.name}</span>
                        <span className="font-medium">{a}%</span>
                      </div>
                      <Bar
                        value={a}
                        tone={toneFor(a)}
                        className="mt-1 w-full"
                      />
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-stone-500">
                Accuracy on attempted questions:{" "}
                <b className="text-stone-700">{acc}%</b>
              </p>
              <FixPaper
                raw={uploaded.find((u) => u.id === p.id)}
                onFixed={(q) => update((l) => l.map((x) => (x.id === p.id ? { ...x, q } : x)))}
              />
              <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
                <Link
                  href={`/paper?id=${p.id}`}
                  className="rounded-xl bg-stone-900 px-3.5 py-2 font-medium text-white hover:bg-stone-700"
                >
                  Open analysis
                </Link>
                {review > 0 && (
                  <Link
                    href={qHref(p.id, { st: "review", mode: "practice" })}
                    className="rounded-xl bg-teal-50 px-3.5 py-2 font-medium text-teal-800 hover:bg-teal-100"
                  >
                    Practice {review} mistakes
                  </Link>
                )}
                {p.uploaded && (
                  <button
                    onClick={() => askRemove(p)}
                    aria-label={`Delete ${p.title}`}
                    className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-stone-500 outline-none transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    <Icon n="trash" className="h-4 w-4" />
                    Delete
                  </button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {list.length > LIMIT && (
        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="rounded-lg border border-stone-300 px-5 py-2 text-sm font-semibold hover:bg-stone-100"
          >
            {showAll ? "Show less" : `View more (${list.length - LIMIT})`}
          </button>
        </div>
      )}
      <DeletePaperDialog
        data={confirmP}
        onConfirm={doRemove}
        onCancel={() => setConfirmP(null)}
      />
      {undo && (
        <UndoToast
          key={undo.id}
          title={undo.title}
          onUndo={undoRemove}
          onExpire={flush}
        />
      )}
    </Shell>
  );
}

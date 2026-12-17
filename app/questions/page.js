"use client";
import { Fragment, Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { usePapers } from "../../lib/usePapers";
import { usePdfUrl } from "../../lib/pdfStore";
import { extractFigures } from "../../lib/pdfFigure";
import { getQImage, saveQImage } from "../../lib/useQImage";
import { useHindi } from "../../lib/useHindi";
import { toRows, qHref } from "../../lib/analysis";
import { Shell, Card, Skeleton } from "../../components/ui";
import QuestionCard from "../../components/QuestionCard";
import PracticeSummary from "../../components/PracticeSummary";
import { usePractice, isDue } from "../../lib/usePractice";
import { bmKey } from "../../lib/useBookmarks";
import { tkey, isHistoryRow, loadTimeline, sortByTime, medianYear, eraOf, ERA_ORDER, syncState } from "../../lib/timeline";

function View() {
  const sp = useSearchParams();
  const { list, ready } = usePapers();
  const isAll = sp.get("paper") === "all";
  const paper = isAll
    ? { id: "all", title: `All papers (${list.length})` }
    : list.find((p) => p.id === sp.get("paper"));
  if (!ready) return <Skeleton />;
  if (!paper) {
    return (
      <Card className="p-6 text-sm">
        <p>
          This paper was not found in this browser. It may have been deleted, or
          the link was opened in a different browser.
        </p>
        <Link
          href="/"
          className="mt-3 inline-block font-medium text-teal-700 hover:underline"
        >
          ← Back to all papers
        </Link>
      </Card>
    );
  }
  return (
    <List
      paper={paper}
      rows={isAll ? list.flatMap(toRows) : toRows(paper)}
      allRows={list.flatMap(toRows)}
      section={sp.get("section")}
      topic={sp.get("topic")}
      concept={sp.get("concept")}
      st={sp.get("st")}
      mode0={sp.get("mode")}
    />
  );
}

function List({ paper, rows, allRows, section, topic, concept, st, mode0 }) {
  const pid = paper.id;
  const pdfUrl = usePdfUrl(paper);
  const [practice, setPractice] = useState(mode0 === "practice");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(30);
  const { stats, record } = usePractice();
  const [session, setSession] = useState({}); // is session ke answers: key -> { ok, r }
  const [wrongSet, setWrongSet] = useState(null); // "Practice only wrong" ke liye questions ki snapshot
  const [epoch, setEpoch] = useState(0); // badalne par cards fresh (bina pick ke) ho jate hain
  const onAnswer = (r, ok, pick, ms) => {
    record(bmKey(r), ok);
    setSession((s) => ({ ...s, [bmKey(r)]: { ok, r, pick, ms, at: Date.now() } }));
  };
  const [tl, setTl] = useState(null); // question key -> { y: year, e: event } (null until loaded)
  const [order, setOrder] = useState("time"); // "time" | "paper"
  const [era, setEra] = useState(""); // timeline filter: period name or "" for all
  useEffect(() => {
    const load = () => setTl(loadTimeline());
    load();
    window.addEventListener("timeline-changed", load);
    return () => window.removeEventListener("timeline-changed", load);
  }, []);
  const T = tl || {};
  const [mode2, setMode2] = useState(""); // "wrong" | "due" | ""
  const startSet = (kind) => {
    const keep = kind === "due" ? (r) => isDue(stats[bmKey(r)]) : (r) => stats[bmKey(r)]?.last === "w";
    setWrongSet(base.filter(keep).map(bmKey));
    setMode2(kind);
    setSession({});
    setLimit(30);
    setEpoch((e) => e + 1);
  };
  const mode = practice ? "practice" : "";
  const searchRef = useRef(null);
  useEffect(() => {
    const f = (e) => {
      if (
        e.key === "/" &&
        !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

  const scope = rows.filter(
    (r) => (!section || r.section === section) && (!topic || r.topic === topic),
  );
  const base = scope.filter((r) => !concept || r.concept === concept);
  // Similar concept: same topic ke andar concepts (sabse zyada questions wale pehle)
  const concepts = Object.entries(
    scope.reduce(
      (m, r) =>
        r.concept ? { ...m, [r.concept]: (m[r.concept] || 0) + 1 } : m,
      {},
    ),
  ).sort((a, b) => b[1] - a[1]);
  if (scope.length > 0 && scope.every(isHistoryRow)) {
    // Oldest period first (Ancient -> Medieval -> Modern ...), once years are known.
    const med = Object.fromEntries(concepts.map(([c]) => [c, medianYear(scope.filter((r) => r.concept === c), T)]));
    concepts.sort((a, b) => (med[a[0]] == null) - (med[b[0]] == null) || (med[a[0]] ?? 0) - (med[b[0]] ?? 0) || b[1] - a[1]);
  }
  const noConcept = scope.filter((r) => !r.concept).length;

  // History-only scope => questions can be studied oldest-first. Missing years are filled automatically.
  const canTime = base.length > 0 && base.every(isHistoryRow);
  const useTime = canTime && order === "time";
  const missing = canTime && tl ? allRows.filter((r) => isHistoryRow(r) && !(tkey(r) in T)) : []; // every saved history question, not just this scope
  // Timeline filter: questions per period, in the order the periods happened.
  const eraCounts = {};
  if (useTime) base.forEach((r) => { const k = eraOf(r, T); eraCounts[k] = (eraCounts[k] || 0) + 1; });
  const eraList = ERA_ORDER.filter((k) => eraCounts[k]);
  const eraSel = useTime && eraCounts[era] ? era : "";
  const match = (r, k) => (k === "review" ? r.st !== "correct" : r.st === k);
  const [figOnly, setFigOnly] = useState(false);
  const [bulk, setBulk] = useState(null); // { done, total, failed } while running
  const runBulk = async () => {
    const todo = base.filter(
      (r) =>
        r.needsPdf && r.page && !getQImage(`${r.pid}|${r.section}|${r.no}`),
    );
    // one AI call per PDF page (not per question)
    const pages = [...new Set(todo.map((r) => r.page))];
    let done = 0,
      failed = 0;
    setBulk({ done, total: todo.length, failed });
    for (const pg of pages) {
      const rows = todo.filter((r) => r.page === pg);
      try {
        const imgs = await extractFigures(pdfUrl, pg, rows);
        rows.forEach((r, i) => {
          if (imgs[i]) {
            try {
              saveQImage(`${r.pid}|${r.section}|${r.no}`, imgs[i]);
            } catch {
              failed++;
            }
          } else failed++;
        });
      } catch (e) {
        if (e.quota) {
          setBulk({
            done: todo.length,
            total: todo.length,
            failed: todo.length - done + failed,
            quota: e.message,
          });
          return;
        }
        failed += rows.length;
      }
      done += rows.length;
      setBulk({ done, total: todo.length, failed });
    }
  };
  const figCount = base.filter((r) => r.needsPdf).length;
  const byStatus = base.filter(
    (r) => (!st || match(r, st)) && (!figOnly || r.needsPdf) && (!eraSel || eraOf(r, T) === eraSel),
  );
  const needle = q.trim().toLowerCase();
  const pool = wrongSet ? byStatus.filter((r) => wrongSet.includes(bmKey(r))) : byStatus;
  const found = needle
    ? pool.filter((r) =>
        `${r.text} ${(r.options || []).join(" ")} ${r.topic}`
          .toLowerCase()
          .includes(needle),
      )
    : pool;
  const ordered = useTime ? sortByTime(found, T) : found;
  const shown = ordered.slice(0, limit);
  const eraSize = {};
  if (useTime) ordered.forEach((r) => { const k = eraOf(r, T); eraSize[k] = (eraSize[k] || 0) + 1; });
  const { lang, setLang, view, busy, error } = useHindi(pid, shown);

  const chips = [
    ["", "All"],
    ["review", "To review"],
    ["wrong", "Wrong"],
    ["skipped", "Skipped"],
    ["correct", "Correct"],
  ];
  const title =
    [section, topic, concept].filter(Boolean).join(" › ") || "All questions";

  return (
    <>
      <Link
        href={pid === "all" ? "/overall" : `/paper?id=${pid}`}
        className="text-sm font-medium text-teal-700 hover:underline"
      >
        ← Back to analysis
      </Link>
      <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight">
        {title}
      </h1>
      <p className="text-sm text-stone-500">
        {paper.title} · {found.length} question{found.length === 1 ? "" : "s"}
      </p>

      <Card className="sticky top-14 z-10 mt-5 flex flex-wrap items-center gap-3 p-3 shadow-sm">
        <input
          ref={searchRef}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setLimit(30);
          }}
          placeholder="Search questions…  (press / to focus)"
          className="min-w-[180px] flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none focus:border-teal-300 focus:bg-white"
        />
        <button
          onClick={() => setPractice(!practice)}
          aria-pressed={practice}
          className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ${practice ? "bg-teal-700 text-white" : "bg-stone-100 text-stone-700 hover:bg-stone-200"}`}
        >
          <span
            className={`h-4 w-7 rounded-full p-0.5 ${practice ? "bg-white/40" : "bg-stone-300"}`}
          >
            <span
              className={`block h-3 w-3 rounded-full bg-white transition ${practice ? "transtone-x-3" : ""}`}
            />
          </span>
          Practice mode
        </button>
        <div className="inline-flex overflow-hidden rounded-xl border border-stone-200 text-sm">
          {[
            ["en", "English"],
            ["hi", "Hindi"],
          ].map(([k, label]) => (
            <button
              key={k}
              onClick={() => setLang(k)}
              className={`px-3 py-2 ${lang === k ? "bg-stone-900 text-white" : "bg-white hover:bg-stone-50"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {pdfUrl && shown[0]?.page && (
          <a
            href={`${pdfUrl}#page=${shown[0].page}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-xl border border-stone-200 px-3 py-2 text-sm font-medium hover:bg-stone-50"
          >
            Open PDF (p.{shown[0].page})
          </a>
        )}
      </Card>
      {busy && (
        <p className="mt-2 text-sm text-teal-700">Translating to Hindi…</p>
      )}
      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
      {lang === "hi" && shown.some((r) => r.section === "English") && (
        <p className="mt-2 text-xs text-stone-500">
          English Comprehension questions are not translated, because they test
          the English language itself.
        </p>
      )}
      {practice && (
        <>
          <p className="mt-2 text-xs text-stone-500">
            Practice mode hides the answers. Pick an option to check yourself.
          </p>
          <PracticeSummary
            session={session}
            stats={stats}
            rows={base}
            mode={mode2}
            onPracticeWrong={() => startSet("wrong")}
            onPracticeDue={() => startSet("due")}
            onShowAll={() => { setWrongSet(null); setMode2(""); setSession({}); setEpoch((e) => e + 1); }}
            onReset={() => { setSession({}); setEpoch((e) => e + 1); }}
          />
        </>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {chips.map(([k, label]) => {
          const count = base.filter((r) => !k || match(r, k)).length,
            on = (st || "") === k;
          return (
            <Link
              key={k}
              href={qHref(pid, { section, topic, concept, st: k, mode })}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${on ? "bg-stone-900 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"}`}
            >
              {label}{" "}
              <span className={on ? "text-white/70" : "text-stone-400"}>
                {count}
              </span>
            </Link>
          );
        })}
      </div>

      {(concepts.length > 0 || noConcept > 0) && (
        <div className="mt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
            Similar concept
          </p>
          {concepts.length > 0 ? (
            <div className="mt-1.5 flex flex-wrap gap-2">
              {[
                ["", "All concepts", scope.length],
                ...concepts.map(([c, k]) => [c, c, k]),
              ].map(([c, label, k]) => {
                const on = (concept || "") === c;
                return (
                  <Link
                    key={c || "all"}
                    href={qHref(pid, { section, topic, concept: c, st, mode })}
                    className={`rounded-md px-3 py-1.5 text-sm font-medium ${on ? "bg-teal-700 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"}`}
                  >
                    {label}{" "}
                    <span className={on ? "text-white/70" : "text-stone-400"}>
                      {k}
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="mt-1 text-xs text-stone-500">
              Is paper ke questions me concept nahi hai. Paper ko Delete karke
              PDF dobara upload karo, tab har question ka concept judega.
            </p>
          )}
          {concepts.length > 0 && noConcept > 0 && (
            <p className="mt-1 text-xs text-stone-400">
              {noConcept} questions ka concept nahi mila (purana paper ya AI ne
              chhod diya).
            </p>
          )}
        </div>
      )}

      {canTime && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="inline-flex rounded-lg bg-stone-100 p-0.5 text-sm font-medium" role="group" aria-label="Question order">
            {[["time", "Timeline"], ["paper", "Paper order"]].map(([k, label]) => (
              <button key={k} onClick={() => { setOrder(k); setLimit(30); }} aria-pressed={order === k}
                className={`rounded-md px-3.5 py-1.5 ${order === k ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"}`}>{label}</button>
            ))}
          </div>
          {missing.length > 0 && !syncState.error && (
            <span className="flex items-center gap-2 text-sm text-teal-700" aria-live="polite">
              <span className="h-2 w-2 rounded-full bg-teal-600 motion-safe:animate-pulse" />
              Arranging by time, {missing.length} left
            </span>
          )}
          {missing.length > 0 && syncState.error && (
            <span className="text-sm text-rose-700">
              {syncState.error}{" "}
              <button onClick={() => { syncState.error = ""; window.dispatchEvent(new Event("timeline-retry")); }} className="font-semibold underline underline-offset-2">Retry</button>
            </span>
          )}
        </div>
      )}

      {useTime && eraList.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Timeline</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {[["", "All periods", base.length], ...eraList.map((k) => [k, k, eraCounts[k]])].map(([k, label, n]) => {
              const on = eraSel === k;
              return (
                <button key={k || "all"} onClick={() => { setEra(k); setLimit(30); }} aria-pressed={on}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium ${on ? "bg-teal-700 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"}`}>
                  {label} <span className={on ? "text-white/70" : "text-stone-400"}>{n}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {figCount > 0 && (
        <button
          onClick={() => {
            setFigOnly(!figOnly);
            setLimit(30);
          }}
          aria-pressed={figOnly}
          className={`mt-3 rounded-md px-3 py-1.5 text-sm font-medium ${figOnly ? "bg-amber-500 text-white" : "bg-amber-50 text-amber-800 ring-1 ring-amber-300 hover:bg-amber-100"}`}
        >
          🖼 Image / Diagram wale questions{" "}
          <span className={figOnly ? "text-white/80" : "text-amber-600"}>
            {figCount}
          </span>
        </button>
      )}
      {figCount > 0 && pdfUrl && (
        <button
          onClick={runBulk}
          disabled={bulk && bulk.done < bulk.total}
          className="ml-2 mt-3 rounded-md bg-teal-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
        >
          {bulk && bulk.done < bulk.total
            ? `AI figures nikal raha hai… ${bulk.done}/${bulk.total}`
            : "✨ Sab figures PDF se AI se nikalo"}
        </button>
      )}
      {bulk && bulk.done === bulk.total && (
        <p className="mt-2 text-sm text-stone-600">
          {bulk.quota
            ? `Roka gaya: ${bulk.quota}`
            : `${bulk.total - bulk.failed} figures add hue${bulk.failed ? `, ${bulk.failed} nahi mile (unhe khud add kar sakte ho)` : ""}.`}
        </p>
      )}

      <div className="mt-5 space-y-4">
        {(() => {
          let prev = null;
          return shown.map((r) => {
            const k = useTime && !eraSel ? eraOf(r, T) : null;
            const head = k && k !== prev;
            prev = k;
            return (
              <Fragment key={r.pid + r.section + r.no + epoch}>
                {head && (
                  <div className="flex items-baseline gap-3 pt-3">
                    <h2 className="font-serif text-xl font-semibold">{k}</h2>
                    <span className="text-xs text-stone-500">{eraSize[k]} question{eraSize[k] === 1 ? "" : "s"}</span>
                    <span className="h-px flex-1 bg-stone-200" />
                  </div>
                )}
                <QuestionCard
                  r={r}
                  stat={stats[bmKey(r)]}
                  onAnswer={onAnswer}
                  v={view(r)}
                  pdfUrl={pid === "all" ? null : pdfUrl}
                  practice={practice}
                  showPaper={pid === "all"}
                  mode={mode}
                  lang={lang}
                />
              </Fragment>
            );
          });
        })()}
        {found.length === 0 && (
          <Card className="p-8 text-center text-sm text-stone-500">
            No questions match these filters.
          </Card>
        )}
        {ordered.length > limit && (
          <button
            onClick={() => setLimit(limit + 30)}
            className="mx-auto block rounded-xl bg-white px-4 py-2 text-sm font-medium ring-1 ring-stone-200 hover:bg-stone-50"
          >
            Show more ({ordered.length - limit} left)
          </button>
        )}
      </div>
    </>
  );
}

export default function QuestionsPage() {
  return (
    <Shell>
      <Suspense fallback={<Skeleton />}>
        <View />
      </Suspense>
    </Shell>
  );
}

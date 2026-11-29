"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { usePapers } from "../../lib/usePapers";
import { aggregate, qHref } from "../../lib/analysis";
import {
  Shell,
  Card,
  Stat,
  Bar,
  Chip,
  Trend,
  pct,
  toneFor,
  levelFor,
} from "../../components/ui";

const topBy = (arr, k, n = 5) =>
  [...arr]
    .filter((t) => t[k] > 0)
    .sort((a, b) => b[k] - a[k])
    .slice(0, n);

// Paper ka year: pehle exam date (dd/mm/yyyy) se, warna title me pehla 20xx.
const yearOf = (t = "") =>
  (t.match(/\b\d{1,2}[\/.-]\d{1,2}[\/.-](20\d{2})\b/) || t.match(/\b(20\d{2})\b/) || [])[1] || "Other";

const summarize = (ls) => {
  const A = aggregate(ls);
  const t = A.perPaper.reduce(
    (a, p) => ({ c: a.c + p.c, w: a.w + p.w, q: a.q + p.total, score: a.score + p.score, max: a.max + p.max }),
    { c: 0, w: 0, q: 0, score: 0, max: 0 },
  );
  return { n: ls.length, avg: ls.length ? t.score / ls.length : 0, max: ls.length ? t.max / ls.length : 0, acc: pct(t.c, t.c + t.w), att: pct(t.c + t.w, t.q), pc: pct(t.score, t.max) };
};

export default function Overall() {
  const router = useRouter();
  const { list: allPapers } = usePapers();
  const [grp, setGrp] = useState("all");
  const years = [...new Set(allPapers.map((p) => yearOf(p.title)))].sort();
  const cur = years.includes(grp) ? grp : "all"; // deleted group par "All" pe wapas
  const list = cur === "all" ? allPapers : allPapers.filter((p) => yearOf(p.title) === cur);
  const [showPlan, setShowPlan] = useState(false); // default: hidden
  const [showPapers, setShowPapers] = useState(false); // default: hidden
  const A = aggregate(list),
    n = list.length;
  const tot = A.perPaper.reduce(
    (a, p) => ({
      c: a.c + p.c,
      w: a.w + p.w,
      s: a.s + p.s,
      q: a.q + p.total,
      score: a.score + p.score,
      max: a.max + p.max,
    }),
    { c: 0, w: 0, s: 0, q: 0, score: 0, max: 0 },
  );
  const go = (extra) => router.push(qHref("all", extra));
  const row = (extra) => ({
    onClick: () => go(extra),
    onKeyDown: (e) => e.key === "Enter" && go(extra),
    tabIndex: 0,
    role: "link",
    className:
      "cursor-pointer border-t border-stone-100 transition hover:bg-teal-50/60 focus:bg-teal-50 focus:outline-none",
  });
  const Top = ({ title, k, unit }) => (
    <Card className="p-4">
      <p className="text-sm font-semibold">{title}</p>
      <ol className="mt-3 space-y-2 text-sm">
        {topBy(A.topics, k).map((t, i) => (
          <li key={t.section + t.topic} className="flex items-center gap-2">
            <span className="grid h-5 w-5 place-items-center rounded-full bg-stone-100 text-xs font-bold text-stone-600">
              {i + 1}
            </span>
            <Link
              href={qHref("all", { section: t.section, topic: t.topic })}
              className="font-medium text-teal-700 hover:underline"
            >
              {t.topic}
            </Link>
            <span className="ml-auto text-xs text-stone-500">
              {t[k]}
              {unit}
            </span>
          </li>
        ))}
        {topBy(A.topics, k).length === 0 && (
          <li className="text-stone-500">Nothing here. Great job!</li>
        )}
      </ol>
    </Card>
  );

  // ---- 80/20 plan: jo topics sabse zyada aate hain (20%), wahi ~80% questions cover karte hain ----
  const TARGET = 75;
  const avgScore = n ? tot.score / n : 0,
    maxPer = n ? tot.max / n : 0;
  const curPct = pct(tot.score, tot.max);
  const gapMarks = Math.max(
    0,
    +((maxPer * TARGET) / 100 - avgScore).toFixed(1),
  );
  const plan = A.sections.map((sec) => {
    const ts = A.topics
      .filter((t) => t.section === sec.name)
      .sort((a, b) => b.total - a.total);
    const secTotal = ts.reduce((a, t) => a + t.total, 0);
    const vital = [];
    let cum = 0;
    for (const t of ts) {
      if (secTotal && cum / secTotal >= 0.8) break;
      cum += t.total;
      vital.push({
        ...t,
        wt: (t.total / secTotal) * 100,
        cum: (cum / secTotal) * 100,
        acc: pct(t.c, t.c + t.w),
      });
    }
    return { name: sec.name, count: ts.length, vital };
  });
  const vitalLostPer = n
    ? plan.reduce((a, s) => a + s.vital.reduce((x, t) => x + t.lost, 0), 0) / n
    : 0;
  const needRecover = vitalLostPer
    ? Math.round((gapMarks / vitalLostPer) * 100)
    : 0;
  const tip = (t) =>
    t.s === 0 && t.w === 0
      ? "Strong hai, bas revise karte raho."
      : t.s >= t.w
        ? "Skip zyada hua: basics aur shortcuts pakke karo, easy questions chhodo mat."
        : "Galtiyan zyada: concept revise karo, pakka na ho to guess mat karo (negative marking).";

  return (
    <Shell>
      <h1 className="font-serif text-3xl font-semibold tracking-tight">
        Overall analysis{" "}
        <span className="text-stone-400">
          ({n} paper{n > 1 ? "s" : ""}{cur !== "all" ? `, ${cur}` : ""})
        </span>
      </h1>
      <p className="mt-1 text-sm text-stone-500">
        All your papers combined. Click any row to see those questions from
        every paper.
      </p>

      {years.length > 1 && (
        <>
          <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Group papers by year">
            {[["all", `All (${allPapers.length})`], ...years.map((y) => [y, `Papers ${y} (${allPapers.filter((p) => yearOf(p.title) === y).length})`])].map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={cur === k}
                onClick={() => setGrp(k)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-inset transition ${cur === k ? "bg-stone-900 text-white ring-stone-900" : "bg-white text-stone-700 ring-stone-300 hover:bg-stone-100"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {cur === "all" && (
            <Card className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 bg-stone-50/70 text-[11px] uppercase tracking-[0.08em] text-stone-500">
                  <tr>
                    <th className="p-3">Year</th><th className="p-3">Papers</th><th className="p-3">Avg score</th>
                    <th className="p-3">Accuracy</th><th className="p-3">Attempt rate</th>
                  </tr>
                </thead>
                <tbody>
                  {years.map((y) => {
                    const g = summarize(allPapers.filter((p) => yearOf(p.title) === y));
                    return (
                      <tr key={y} onClick={() => setGrp(y)} className="cursor-pointer border-t border-stone-100 hover:bg-teal-50/60">
                        <td className="p-3 font-medium">{y}</td>
                        <td className="p-3">{g.n}</td>
                        <td className="p-3"><span className="font-semibold">{g.avg.toFixed(1)}/{Math.round(g.max)}</span> <Chip tone={toneFor(g.pc)}>{g.pc}%</Chip></td>
                        <td className="p-3">{g.acc}%</td>
                        <td className="p-3">{g.att}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          )}
        </>
      )}

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat
          label="Average score"
          value={`${n ? (tot.score / n).toFixed(1) : 0}`}
          sub={`out of ${n ? Math.round(tot.max / n) : 0}`}
        />
        <Stat
          label="Accuracy"
          value={`${pct(tot.c, tot.c + tot.w)}%`}
          sub="on attempted questions"
        />
        <Stat
          label="Attempt rate"
          value={`${pct(tot.c + tot.w, tot.q)}%`}
          sub={`${tot.c + tot.w} of ${tot.q} questions`}
        />
        <Stat label="Skipped" value={tot.s} sub="across all papers" />
      </div>

      {n > 0 && (
        <Card className="mt-6 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold">Path to {TARGET}%: 80/20 plan</h2>
            <button
              type="button"
              onClick={() => setShowPlan((v) => !v)}
              aria-expanded={showPlan}
              className="rounded-full border border-stone-300 px-3 py-1 text-xs font-medium hover:bg-stone-100"
            >
              {showPlan ? "Hide" : "Show"}
            </button>
          </div>
          {showPlan && (
            <>
              {gapMarks === 0 ? (
                <p className="mt-1 text-sm text-emerald-700">
                  Tum already {curPct}% pe ho, target {TARGET}% se upar. Neeche
                  ke topics pakke rakho.
                </p>
              ) : (
                <p className="mt-1 text-sm text-stone-600">
                  Abhi <b>{curPct}%</b> ({avgScore.toFixed(1)}/
                  {Math.round(maxPer)}). {TARGET}% ke liye har paper me{" "}
                  <b>{gapMarks} marks</b> aur chahiye. Exam me jo topics sabse
                  zyada aate hain, unhe pehle seekho: har section ke neeche diye
                  topics hi lagbhag 80% questions cover karte hain.{" "}
                  {needRecover > 100 ? (
                    "Inme se sab recover karke bhi kam padega, baaki topics pe bhi kaam chahiye."
                  ) : (
                    <>
                      In topics me jo marks ja rahe hain unka sirf{" "}
                      <b>{needRecover}%</b> recover kar liya to {TARGET}% ho
                      jaayega.
                    </>
                  )}
                </p>
              )}
              {plan.map((sec) => (
                <div key={sec.name} className="mt-5">
                  <h3 className="text-sm font-semibold">
                    {sec.name}{" "}
                    <span className="font-normal text-stone-500">
                      : {sec.count} me se top {sec.vital.length} topics = 80%
                      questions
                    </span>
                  </h3>
                  <ol className="mt-2 space-y-2 text-sm">
                    {sec.vital.map((t, i) => (
                      <li
                        key={t.topic}
                        className="rounded-xl border border-stone-200 p-3"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="grid h-5 w-5 place-items-center rounded-full bg-stone-900 text-xs font-bold text-white">
                            {i + 1}
                          </span>
                          <Link
                            href={qHref("all", {
                              section: t.section,
                              topic: t.topic,
                            })}
                            className="font-semibold text-teal-700 hover:underline"
                          >
                            {t.topic}
                          </Link>
                          <Chip tone={toneFor(t.acc)}>{t.acc}% accuracy</Chip>
                          <span className="ml-auto text-xs text-stone-500">
                            {t.wt.toFixed(1)}% weightage · cumulative{" "}
                            {t.cum.toFixed(0)}% · {+(t.lost / n).toFixed(1)}{" "}
                            marks lost/paper
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-stone-600">
                          {t.w} wrong, {t.s} skipped. {tip(t)}
                        </p>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
              <p className="mt-4 text-xs text-stone-400">
                Weightage = us topic ke questions ÷ section ke total questions.
                Jitne zyada papers upload karoge, ye utna reliable hoga aur khud
                update hota rahega.
              </p>
            </>
          )}
        </Card>
      )}

      <Card className="mt-6 p-5">
        <h2 className="font-bold">Score trend</h2>
        <p className="text-xs text-stone-500">
          Score as a percentage of the maximum, in the order papers were added.
        </p>
        <div className="mt-2">
          <Trend
            points={A.perPaper.map((p) => ({
              title: p.paper.title,
              pct: pct(p.score, p.max),
            }))}
          />
        </div>
      </Card>

      <div className="mt-10 flex items-center justify-between gap-3">
        <h2 className="font-serif text-xl font-semibold">Papers</h2>
        <button
          type="button"
          onClick={() => setShowPapers((v) => !v)}
          aria-expanded={showPapers}
          className="rounded-full border border-stone-300 px-3 py-1 text-xs font-medium hover:bg-stone-100"
        >
          {showPapers ? "Hide" : "Show"}
        </button>
      </div>
      {showPapers && (
        <Card className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50/70 text-[11px] uppercase tracking-[0.08em] text-stone-500">
              <tr>
                <th className="p-3">#</th>
                <th className="p-3">Paper</th>
                <th className="p-3">Score</th>
                <th className="p-3">Correct</th>
                <th className="p-3">Wrong</th>
                <th className="p-3">Skipped</th>
                <th className="p-3">Accuracy</th>
              </tr>
            </thead>
            <tbody>
              {A.perPaper.map((p, i) => (
                <tr key={p.paper.id} className="border-t border-stone-100">
                  <td className="p-3 text-stone-400">P{i + 1}</td>
                  <td className="p-3">
                    <Link
                      href={`/paper?id=${p.paper.id}`}
                      className="font-medium text-teal-700 hover:underline"
                    >
                      {p.paper.title}
                    </Link>
                  </td>
                  <td className="p-3">
                    <span className="font-semibold">
                      {p.score}/{p.max}
                    </span>
                    <Bar
                      value={pct(p.score, p.max)}
                      tone={toneFor(pct(p.score, p.max))}
                      className="mt-1 w-28"
                    />
                  </td>
                  <td className="p-3">{p.c}</td>
                  <td className="p-3">{p.w}</td>
                  <td className="p-3">{p.s}</td>
                  <td className="p-3">{pct(p.c, p.c + p.w)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <h2 className="mt-10 font-serif text-xl font-semibold">Sections</h2>
      <Card className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50/70 text-[11px] uppercase tracking-[0.08em] text-stone-500">
            <tr>
              <th className="p-3">Section</th>
              <th className="p-3">Questions</th>
              <th className="p-3">Correct</th>
              <th className="p-3">Wrong</th>
              <th className="p-3">Skipped</th>
              <th className="p-3">Accuracy</th>
              <th className="p-3">Avg score / paper</th>
            </tr>
          </thead>
          <tbody>
            {A.sections.map((s) => (
              <tr key={s.name} {...row({ section: s.name })}>
                <td className="p-3 font-medium">{s.name}</td>
                <td className="p-3">{s.total}</td>
                <td className="p-3">{s.c}</td>
                <td className="p-3">{s.w}</td>
                <td className="p-3">{s.s}</td>
                <td className="p-3">{pct(s.c, s.c + s.w)}%</td>
                <td className="p-3 font-semibold">
                  {(s.score / n).toFixed(1)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <h2 className="mt-10 font-serif text-xl font-semibold">
        Where your marks go
      </h2>
      <div className="mt-3 grid gap-4 md:grid-cols-3">
        <Top title="Most marks lost" k="lost" unit=" marks" />
        <Top title="Most skipped" k="s" unit=" skipped" />
        <Top title="Most wrong (negative marking)" k="w" unit=" wrong" />
      </div>

      {A.sections.map((s) => (
        <section key={s.name} className="mt-10">
          <h2 className="font-serif text-xl font-semibold">
            {s.name}: topic-wise
          </h2>
          <Card className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50/70 text-[11px] uppercase tracking-[0.08em] text-stone-500">
                <tr>
                  <th className="p-3">Topic</th>
                  <th className="p-3">Qs</th>
                  <th className="p-3">Weightage</th>
                  <th className="p-3">Correct</th>
                  <th className="p-3">Wrong</th>
                  <th className="p-3">Skipped</th>
                  <th className="p-3">Accuracy</th>
                  <th className="p-3">Level</th>
                  <th className="p-3">Marks lost</th>
                </tr>
              </thead>
              <tbody>
                {A.topics
                  .filter((t) => t.section === s.name)
                  .sort(
                    (a, b) =>
                      b.total - a.total ||
                      pct(a.c, a.total) - pct(b.c, b.total),
                  )
                  .map((t) => {
                    const p = pct(t.c, t.total);
                    const secTotal = A.topics
                      .filter((x) => x.section === s.name)
                      .reduce((a, x) => a + x.total, 0);
                    const wt = secTotal
                      ? +((t.total / secTotal) * 100).toFixed(1)
                      : 0;
                    return (
                      <tr
                        key={t.topic}
                        {...row({ section: s.name, topic: t.topic })}
                      >
                        <td className="p-3 font-medium">{t.topic}</td>
                        <td className="p-3">{t.total}</td>
                        <td className="p-3 font-medium">{wt}%</td>
                        <td className="p-3">{t.c}</td>
                        <td className="p-3">{t.w}</td>
                        <td className="p-3">{t.s}</td>
                        <td className="p-3">
                          <span className="text-xs font-medium">{p}%</span>
                          <Bar
                            value={p}
                            tone={toneFor(p)}
                            className="mt-1 w-24"
                          />
                        </td>
                        <td className="p-3">
                          <Chip tone={toneFor(p)}>{levelFor(p)}</Chip>
                        </td>
                        <td className="p-3">{t.lost}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </Card>
        </section>
      ))}
      {n === 1 && (
        <p className="mt-8 text-sm text-stone-500">
          You have one paper so far. Upload more to see trends and more reliable
          topic accuracy.
        </p>
      )}
    </Shell>
  );
}

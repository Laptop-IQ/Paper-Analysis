"use client";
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

export default function Overall() {
  const router = useRouter();
  const { list } = usePapers();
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

  return (
    <Shell>
      <h1 className="font-serif text-3xl font-semibold tracking-tight">
        Overall analysis{" "}
        <span className="text-stone-400">
          ({n} paper{n > 1 ? "s" : ""})
        </span>
      </h1>
      <p className="mt-1 text-sm text-stone-500">
        All your papers combined. Click any row to see those questions from
        every paper.
      </p>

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

      <h2 className="mt-10 font-serif text-xl font-semibold">Papers</h2>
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
                  .sort((a, b) => pct(a.c, a.total) - pct(b.c, b.total))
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

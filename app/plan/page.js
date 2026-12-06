"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePapers } from "../../lib/usePapers";
import { aggregate, qHref } from "../../lib/analysis";
import { Shell, Card, Stat, Chip, pct, toneFor } from "../../components/ui";
import TopicLesson from "../../components/TopicLesson";
import { Icon } from "../../components/Icons";

const K = "studyPlanSettings";
const num = (v, lo, hi) =>
  Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : lo));
const dateOf = (d) =>
  new Date(Date.now() + (d - 1) * 864e5).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
const range = (a, b) => (a === b ? `Day ${a}` : `Day ${a}–${b}`);

// Total days ko weights ke hisaab se baantna: har item ko kam se kam 1 din, sum exactly `total`.
function split(weights, total) {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const raw = weights.map((w) => (w / sum) * total);
  const out = raw.map((r) => Math.max(1, Math.floor(r)));
  let diff = total - out.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => [r - Math.floor(r), i])
    .sort((a, b) => b[0] - a[0])
    .map((x) => x[1]);
  for (let k = 0; diff > 0; k++, diff--) out[order[k % out.length]]++;
  while (diff < 0) {
    const i = out.indexOf(Math.max(...out));
    if (out[i] <= 1) break;
    out[i]--;
    diff++;
  }
  return out;
}

const tip = (t) =>
  t.s === 0 && t.w === 0
    ? "Strong hai, bas revise karte raho."
    : t.s >= t.w
      ? "Skip zyada hua: basics aur shortcuts pakke karo, easy questions chhodo mat."
      : "Galtiyan zyada: concept revise karo, pakka na ho to guess mat karo (negative marking).";

export default function Plan() {
  const { list, ready } = usePapers();
  const [cfg, setCfg] = useState({ days: 60, hrs: 4, target: 75 });
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(K) || "null");
      if (s) setCfg((c) => ({ ...c, ...s }));
    } catch {}
  }, []);
  const set = (k, lo, hi) => (e) => {
    const next = {
      ...cfg,
      [k]: e.target.value === "" ? "" : num(e.target.value, lo, hi),
    };
    setCfg(next);
    try {
      localStorage.setItem(K, JSON.stringify(next));
    } catch {}
  };

  if (!ready)
    return (
      <Shell>
        <div />
      </Shell>
    );
  const n = list.length;
  const D = num(cfg.days, 1, 365),
    H = num(cfg.hrs, 1, 16),
    T = num(cfg.target, 1, 100);

  const A = aggregate(list);
  const tot = A.perPaper.reduce(
    (a, p) => ({ score: a.score + p.score, max: a.max + p.max }),
    { score: 0, max: 0 },
  );
  const totalQs = A.topics.reduce((a, t) => a + t.total, 0);
  const curPct = pct(tot.score, tot.max);
  const avgScore = n ? tot.score / n : 0,
    maxPer = n ? tot.max / n : 0;
  const gapMarks = Math.max(0, +((maxPer * T) / 100 - avgScore).toFixed(1));

  // Priority = kitna zyada aata hai (weightage) x kitna kamzor hai (1 - accuracy)
  const ranked = A.topics
    .map((t) => ({
      ...t,
      acc: pct(t.c, t.total),
      wt: totalQs ? (t.total / totalQs) * 100 : 0,
      pr: (t.total / (totalQs || 1)) * (1 - t.c / t.total),
    }))
    .filter((t) => t.pr > 0)
    .sort((a, b) => b.pr - a.pr);
  const prSum = ranked.reduce((a, t) => a + t.pr, 0);

  // Phases
  const finalDays =
    D >= 10
      ? Math.max(3, Math.round(D * 0.2))
      : Math.max(1, Math.floor(D * 0.3));
  const learnDays = Math.max(1, D - finalDays);
  const mockDays = Math.floor(learnDays / 7); // har 7th din full mock
  const workDays = Math.max(1, learnDays - mockDays);
  let cum = 0;
  const vital = [];
  for (const t of ranked) {
    if (vital.length >= workDays || (prSum && cum / prSum >= 0.8)) break;
    cum += t.pr;
    vital.push(t);
  }
  const alloc = vital.length
    ? split(
        vital.map((t) => t.pr),
        workDays,
      )
    : [];
  let d = 1;
  const sched = vital.map((t, i) => {
    let left = alloc[i],
      start = null,
      end = d;
    while (left > 0) {
      if (d % 7 !== 0) {
        if (start === null) start = d;
        left--;
        end = d;
      }
      d++;
    }
    return { ...t, start, end, days: alloc[i] };
  });
  const mocks = mockDays + Math.ceil(finalDays / 2);
  const mins = (p) => Math.round(H * 60 * p);
  const daily = [
    ["Naya topic seekho (concept + shortcuts)", mins(0.45)],
    ["Us topic ke questions practice karo", mins(0.3)],
    ["Pichle topics ka revision", mins(0.15)],
    ["Apni galtiyan dobara solve karo", mins(0.1)],
  ];

  const input =
    "w-24 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm";

  return (
    <Shell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-3xl font-semibold">Study plan</h1>
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-semibold hover:bg-stone-100 print:hidden"
        >
          Print
        </button>
      </div>
      <p className="mt-1 text-sm text-stone-600">
        Tumhare papers ke data se bana plan: jo topics zyada aate hain aur jahan
        tum kamzor ho, pehle wahi (80/20).
      </p>

      <Card className="mt-6 p-5 print:hidden">
        <div className="flex flex-wrap items-end gap-5 text-sm">
          <label className="block">
            Exam me kitne din bache
            <input
              type="number"
              min="1"
              max="365"
              value={cfg.days}
              onChange={set("days", 1, 365)}
              className={`${input} mt-1 block`}
            />
          </label>
          <label className="block">
            Roz kitne ghante padh sakte ho
            <input
              type="number"
              min="1"
              max="16"
              value={cfg.hrs}
              onChange={set("hrs", 1, 16)}
              className={`${input} mt-1 block`}
            />
          </label>
          <label className="block">
            Target score %
            <input
              type="number"
              min="1"
              max="100"
              value={cfg.target}
              onChange={set("target", 1, 100)}
              className={`${input} mt-1 block`}
            />
          </label>
        </div>
      </Card>

      {n === 0 ? (
        <Card className="mt-6 p-5 text-sm text-stone-600">
          Plan banane ke liye pehle kam se kam ek paper analyse karna padega.{" "}
          <Link
            href="/"
            className="font-semibold text-teal-700 hover:underline"
          >
            PDF upload karo<Icon.ArrowRight size={14} className="ml-1 inline align-[-2px]" />
          </Link>
        </Card>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="Abhi"
              value={`${curPct}%`}
              sub={`${avgScore.toFixed(1)}/${Math.round(maxPer)} per paper`}
            />
            <Stat
              label="Target"
              value={`${T}%`}
              sub={
                gapMarks
                  ? `${gapMarks} marks aur chahiye`
                  : "Already target ke upar"
              }
            />
            <Stat
              label="Total padhai"
              value={`${D * H} hrs`}
              sub={`${D} din x ${H} hrs`}
            />
            <Stat label="Full mocks" value={mocks} sub="analysis ke saath" />
          </div>

          <h2 className="mt-10 font-serif text-xl font-semibold">
            Roz ka timetable ({H} hrs)
          </h2>
          <Card className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <tbody>
                {daily.map(([label, m], i) => (
                  <tr
                    key={label}
                    className={i ? "border-t border-stone-100" : ""}
                  >
                    <td className="p-3">{label}</td>
                    <td className="p-3 text-right font-medium">
                      {m >= 60
                        ? `${Math.floor(m / 60)}h ${m % 60 ? (m % 60) + "m" : ""}`
                        : `${m}m`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <h2 className="mt-10 font-serif text-xl font-semibold">
            Din-wise plan
          </h2>
          {vital.length === 0 ? (
            <p className="mt-3 text-sm text-emerald-700">
              Saare topics me accuracy 100% hai. Bas mocks aur revision karte
              raho.
            </p>
          ) : (
            <p className="mt-1 text-sm text-stone-600">
              Pehle {learnDays} din topics seekhne ke liye (har 7th din full
              mock), phir aakhri {finalDays} din revision + mocks.
              {vital.length < ranked.length &&
                ` Sirf top ${vital.length} topics liye hain jo tumhare ~80% nuksan ki wajah hain.`}
            </p>
          )}
          <div className="mt-3 space-y-3">
            {sched.map((t, i) => (
              <Card key={t.section + t.topic} className="p-4">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-stone-900 text-xs font-bold text-white">
                    {i + 1}
                  </span>
                  <span className="font-semibold">{range(t.start, t.end)}</span>
                  <span className="text-xs text-stone-500">
                    ({dateOf(t.start)}
                    {t.start !== t.end ? ` – ${dateOf(t.end)}` : ""})
                  </span>
                  <Link
                    href={qHref("all", { section: t.section, topic: t.topic })}
                    className="font-semibold text-teal-700 hover:underline"
                  >
                    {t.topic}
                  </Link>
                  <span className="text-xs text-stone-500">{t.section}</span>
                  <Chip tone={toneFor(t.acc)}>{t.acc}% accuracy</Chip>
                  <span className="ml-auto text-xs text-stone-500">
                    {t.wt.toFixed(1)}% weightage · {t.days} din
                  </span>
                </div>
                <p className="mt-1 text-xs text-stone-600">
                  {t.w} wrong, {t.s} skipped. {tip(t)}
                </p>
                <TopicLesson section={t.section} topic={t.topic} />
              </Card>
            ))}
            {D > learnDays && (
              <Card className="border-teal-200 bg-teal-50/50 p-4 text-sm">
                <span className="font-semibold">{range(learnDays + 1, D)}</span>{" "}
                <span className="text-xs text-stone-500">
                  ({dateOf(learnDays + 1)} – {dateOf(D)})
                </span>
                <p className="mt-1 text-stone-700">
                  Revision + full mocks. Ek din mock, agle din uski poori
                  analysis aur galtiyan (
                  <Link
                    href="/revision"
                    className="font-semibold text-teal-700 hover:underline"
                  >
                    Revision
                  </Link>{" "}
                  page). Naye topics mat shuru karo.
                </p>
              </Card>
            )}
          </div>

          <p className="mt-6 text-xs text-stone-400">
            Priority = topic ka weightage x (100 - accuracy). Naya paper upload
            karne par plan khud update ho jaata hai. Settings is browser me save
            hoti hain.
          </p>
        </>
      )}
    </Shell>
  );
}

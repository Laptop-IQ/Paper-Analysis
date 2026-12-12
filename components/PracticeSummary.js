"use client";
import Link from "next/link";
import { useState } from "react";
import { bmKey } from "../lib/useBookmarks";
import { isDue } from "../lib/usePractice";
import { qHref } from "../lib/analysis";

// Practice summary. Fully rule-based: no AI calls. Score, speed, streak, section/topic
// analysis, insights, wrong list and spaced revision are all computed from the session.
const PLUS = 2,
  MINUS = 0.5; // SSC CGL marking
const sec = (ms) =>
  ms >= 60000
    ? `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`
    : `${Math.round(ms / 1000)}s`;
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const pctOf = (a, b) => (a + b ? Math.round((a / (a + b)) * 100) : 0);
const num = (n) => (n % 1 ? n.toFixed(1) : String(n));
const level = (p) =>
  p >= 80
    ? ["Strong", "text-emerald-700"]
    : p >= 50
      ? ["Okay", "text-amber-700"]
      : ["Weak", "text-rose-700"];
const FOCUS_DARK =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700";

function groupBy(entries, keyFn) {
  const m = {};
  entries.forEach(([, v]) => {
    const k = keyFn(v);
    m[k] ||= { ok: 0, bad: 0, r: v.r };
    v.ok ? m[k].ok++ : m[k].bad++;
  });
  return Object.entries(m).map(([name, g]) => ({
    name,
    ...g,
    p: pctOf(g.ok, g.bad),
  }));
}

// Segmented ring over the whole set: correct, wrong, then the unattempted remainder.
function Ring({ right, wrong, total, label }) {
  const R = 42,
    C = 2 * Math.PI * R;
  const seg = (n) => (total ? (n / total) * C : 0);
  const g = seg(right),
    r = seg(wrong);
  return (
    <div className="relative h-36 w-36 shrink-0 sm:h-40 sm:w-40">
      <svg
        viewBox="0 0 100 100"
        className="h-full w-full -rotate-90"
        role="img"
        aria-label={`${right} correct, ${wrong} wrong, ${total - right - wrong} not attempted`}
      >
        <circle
          cx="50"
          cy="50"
          r={R}
          fill="none"
          stroke="rgba(255,255,255,.12)"
          strokeWidth="9"
        />
        {r > 0 && (
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke="#fb7185"
            strokeWidth="9"
            strokeDasharray={`${r} ${C}`}
            strokeDashoffset={-g}
          />
        )}
        {g > 0 && (
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke="#34d399"
            strokeWidth="9"
            strokeLinecap="butt"
            strokeDasharray={`${g} ${C}`}
          />
        )}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <span className="font-serif text-4xl font-semibold leading-none text-white">
          {label}
        </span>
        <span className="mt-1 text-xs text-teal-100/70">Accuracy</span>
      </div>
    </div>
  );
}

function Figure({ label, value, note, tone = "text-white" }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-teal-100/70">{label}</dt>
      <dd
        className={`mt-0.5 font-serif text-2xl font-semibold leading-tight ${tone}`}
      >
        {value}
      </dd>
      {note && <dd className="text-xs text-teal-100/60">{note}</dd>}
    </div>
  );
}

// Exam-style question palette: one cell per question, in paper order.
function Palette({ rows, session }) {
  const go = (k) =>
    document
      .getElementById("q-" + k)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  return (
    <div>
      <ol className="flex flex-wrap gap-1.5" aria-label="Question palette">
        {rows.map((r, i) => {
          const k = bmKey(r),
            v = session[k];
          const state = !v ? "Not attempted" : v.ok ? "Correct" : "Wrong";
          const cls = !v
            ? "bg-white/10 text-teal-50 ring-white/25"
            : v.ok
              ? "bg-emerald-400 text-emerald-950 ring-emerald-300"
              : "bg-rose-400 text-rose-950 ring-rose-300";
          return (
            <li key={k}>
              <button
                onClick={() => go(k)}
                title={`${r.section} Q${r.no}: ${state}`}
                aria-label={`${r.section} question ${r.no}, ${state}`}
                className={`grid h-9 w-9 place-items-center rounded-lg text-xs font-semibold ring-1 ring-inset transition-transform hover:-translate-y-0.5 motion-reduce:transition-none ${cls} ${FOCUS_DARK}`}
              >
                {i + 1}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-teal-100/70">
        <span className="flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
          Correct
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-sm bg-rose-400" />
          Wrong
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-sm bg-white/10 ring-1 ring-inset ring-white/25" />
          Not attempted
        </span>
      </p>
    </div>
  );
}

// Ranked list with a right/wrong bar per row. Used for both sections and topics.
function Breakdown({ title, items, limit = 6, hrefFor }) {
  const [all, setAll] = useState(false);
  const list = all ? items : items.slice(0, limit);
  return (
    <div>
      <h3 className="text-sm font-semibold text-stone-800">{title}</h3>
      <ul className="mt-2 divide-y divide-stone-100">
        {list.map((g) => {
          const [label, tone] = level(g.p);
          const n = g.ok + g.bad;
          return (
            <li key={g.name} className="py-2.5">
              <div className="flex items-baseline gap-3">
                <span
                  className="min-w-0 flex-1 truncate text-sm font-medium text-stone-900"
                  title={g.name}
                >
                  {g.name}
                </span>
                <span className={`text-xs font-semibold ${tone}`}>{label}</span>
                <span className="w-24 text-right text-xs text-stone-500">
                  {g.ok} of {n} · {g.p}%
                </span>
              </div>
              <div
                className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-stone-100"
                role="img"
                aria-label={`${g.ok} correct, ${g.bad} wrong`}
              >
                <div
                  className="bg-emerald-600"
                  style={{ width: `${(g.ok / n) * 100}%` }}
                />
                <div
                  className="bg-rose-500"
                  style={{ width: `${(g.bad / n) * 100}%` }}
                />
              </div>
              {g.bad > 0 && hrefFor && (
                <Link
                  href={hrefFor(g)}
                  className={`mt-1 inline-block text-xs font-medium text-teal-700 underline underline-offset-2 ${FOCUS}`}
                >
                  Practice {g.name}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      {items.length > limit && (
        <button
          onClick={() => setAll((x) => !x)}
          className={`mt-1 text-xs font-medium text-teal-700 underline underline-offset-2 ${FOCUS}`}
        >
          {all ? "Show fewer" : `Show all ${items.length}`}
        </button>
      )}
    </div>
  );
}

export default function PracticeSummary({
  session,
  stats,
  rows,
  mode,
  onPracticeWrong,
  onPracticeDue,
  onShowAll,
  onReset,
}) {
  const [copied, setCopied] = useState(false);
  const entries = Object.entries(session).sort((a, b) => a[1].at - b[1].at);
  const done = entries.length;
  const right = entries.filter(([, v]) => v.ok).length;
  const wrong = done - right;
  const acc = pctOf(right, wrong);
  const net = right * PLUS - wrong * MINUS;
  const maxNet = rows.length * PLUS;
  const unattempted = Math.max(0, rows.length - done);

  const times = entries
    .filter(([, v]) => v.ms > 0 && v.ms < 20 * 60000)
    .map(([, v]) => v);
  const tAll = avg(times.map((v) => v.ms));
  const tRight = avg(times.filter((v) => v.ok).map((v) => v.ms));
  const tWrong = avg(times.filter((v) => !v.ok).map((v) => v.ms));

  let best = 0,
    run = 0;
  entries.forEach(([, v]) => {
    run = v.ok ? run + 1 : 0;
    best = Math.max(best, run);
  });
  const cur = run;

  const bySection = groupBy(entries, (v) => v.r.section).sort(
    (a, b) => a.p - b.p,
  );
  const byTopic = groupBy(entries, (v) => v.r.topic || v.r.section).sort(
    (a, b) => a.p - b.p || b.bad - a.bad,
  );
  const wrongList = entries.filter(([, v]) => !v.ok).reverse();
  const bank = rows.filter((r) => stats[bmKey(r)]?.last === "w");
  const due = rows.filter((r) => isDue(stats[bmKey(r)]));
  const repeat = rows.filter((r) => (stats[bmKey(r)]?.w || 0) >= 2).length;

  // Rule-based insights. tone: warn | good | info
  const tips = [];
  if (!done)
    tips.push({
      tone: "info",
      t: "Pick an option on any question to start. Your score, speed and weak topics will appear here.",
    });
  else {
    const weak = byTopic.find((t) => t.bad > 0 && t.p < 60);
    const strong = [...byTopic].reverse().find((t) => t.ok >= 2 && t.p >= 80);
    if (weak)
      tips.push({
        tone: "warn",
        t: `Weakest topic is ${weak.name} (${weak.p}%). Practice it next.`,
        link: qHref(weak.r.pid, {
          section: weak.r.section,
          topic: weak.r.topic,
          mode: "practice",
        }),
        cta: `Practice ${weak.name}`,
      });
    if (wrong >= 3 && acc < 60)
      tips.push({
        tone: "warn",
        t: `Accuracy is ${acc}%. Each wrong answer costs ${MINUS} marks, so skip questions you are less than 50% sure about.`,
      });
    if (tWrong && tRight && tWrong > tRight * 1.5)
      tips.push({
        tone: "warn",
        t: `Wrong answers took longer (${sec(tWrong)}) than right ones (${sec(tRight)}). When stuck, eliminate two options and move on.`,
      });
    if (tAll && tAll < 20000 && acc < 70)
      tips.push({
        tone: "warn",
        t: "You are answering very fast with low accuracy. Read all four options before choosing.",
      });
    if (repeat)
      tips.push({
        tone: "warn",
        t: `${repeat} question${repeat > 1 ? "s" : ""} you have got wrong 2+ times. Revise their concepts first.`,
      });
    if (strong)
      tips.push({
        tone: "good",
        t: `${strong.name} is strong (${strong.p}%). A quick revision once a week will keep it that way.`,
      });
    if (best >= 5)
      tips.push({ tone: "good", t: `Best streak: ${best} correct in a row.` });
    if (!wrong)
      tips.push({
        tone: "info",
        t: "No wrong answers so far. Try harder topics to find your gaps.",
      });
  }
  const tint = {
    warn: "border-amber-500 bg-amber-50",
    good: "border-emerald-600 bg-emerald-50",
    info: "border-teal-600 bg-teal-50",
  };

  const copy = async () => {
    const text = wrongList
      .map(
        ([, v]) =>
          `${v.r.section} Q${v.r.no} - ${v.r.topic}${v.r.concept ? ` (${v.r.concept})` : ""}`,
      )
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  const go = (k) =>
    document
      .getElementById("q-" + k)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  const modeLabel =
    mode === "due"
      ? "Revision set: due today"
      : mode === "wrong"
        ? "Wrong-questions set"
        : "";
  const accTone = !done
    ? "text-stone-900"
    : acc >= 80
      ? "text-emerald-700"
      : acc >= 50
        ? "text-amber-700"
        : "text-rose-700";

  return (
    <section
      aria-labelledby="ps-title"
      className="mt-4 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm sm:p-4"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 pb-3 pt-1">
        <h2 id="ps-title" className="font-serif text-xl font-semibold">
          Practice summary
        </h2>
        {modeLabel && (
          <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
            {modeLabel}
          </span>
        )}
        <div className="ml-auto flex items-center gap-4 text-sm">
          {mode && (
            <button
              onClick={onShowAll}
              className={`font-medium text-teal-700 underline underline-offset-2 ${FOCUS}`}
            >
              Show all questions
            </button>
          )}
          {done > 0 && (
            <button
              onClick={onReset}
              className={`text-stone-500 underline underline-offset-2 hover:text-stone-800 ${FOCUS}`}
            >
              Reset session
            </button>
          )}
        </div>
      </div>

      {/* Result panel */}
      <div className="rounded-xl bg-teal-950 p-5 text-white sm:p-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-10">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
            <Ring
              right={right}
              wrong={wrong}
              total={rows.length}
              label={done ? `${acc}%` : "–"}
            />
            <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-3">
              <Figure label="Attempted" value={`${done}/${rows.length}`} />
              <Figure label="Correct" value={right} tone="text-emerald-300" />
              <Figure
                label="Wrong"
                value={wrong}
                tone={wrong ? "text-rose-300" : "text-white"}
              />
              <Figure
                label="Score"
                value={done ? num(net) : "–"}
                note={`of ${num(maxNet)}`}
              />
              <Figure
                label="Avg time"
                value={done && tAll ? sec(tAll) : "–"}
                note={cur > 1 ? `streak ${cur}` : ""}
              />
            </dl>
          </div>
          <div className="lg:ml-auto lg:max-w-[46%] lg:border-l lg:border-white/10 lg:pl-10">
            <Palette rows={rows} session={session} />
          </div>
        </div>
      </div>

      <div className="px-1 pb-1 pt-5">
        {/* Insights */}
        <ul className="space-y-2" aria-label="Insights">
          {tips.map((t, i) => (
            <li
              key={i}
              className={`rounded-lg border-l-4 py-2.5 pl-3.5 pr-3 text-sm text-stone-800 ${tint[t.tone]}`}
            >
              {t.t}
              {t.link && (
                <>
                  {" "}
                  <Link
                    href={t.link}
                    className={`font-semibold text-teal-800 underline underline-offset-2 ${FOCUS}`}
                  >
                    {t.cta}
                  </Link>
                </>
              )}
            </li>
          ))}
        </ul>

        {/* Next steps */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            onClick={onPracticeWrong}
            disabled={!bank.length}
            title="Questions you got wrong"
            className={`group flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-400 disabled:shadow-none ${FOCUS}`}
          >
            Practice wrong answers
            <span className="rounded-full bg-white/20 px-2 text-xs group-disabled:bg-stone-200">
              {bank.length}
            </span>
          </button>
          <button
            onClick={onPracticeDue}
            disabled={!due.length}
            title="Wrong answers, plus right ones again after 1, 3, 7 and 21 days"
            className={`flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 hover:border-teal-700 hover:text-teal-800 disabled:cursor-not-allowed disabled:border-stone-200 disabled:text-stone-400 disabled:hover:border-stone-200 disabled:hover:text-stone-400 ${FOCUS}`}
          >
            Revise due today
            <span className="rounded-full bg-stone-100 px-2 text-xs text-stone-600">
              {due.length}
            </span>
          </button>
        </div>

        {/* Breakdown */}
        {done > 0 && (
          <div className="mt-6 grid gap-x-8 gap-y-6 lg:grid-cols-2">
            <Breakdown title="By section" items={bySection} limit={8} />
            <Breakdown
              title="By topic, weakest first"
              items={byTopic}
              limit={6}
              hrefFor={(g) =>
                qHref(g.r.pid, {
                  section: g.r.section,
                  topic: g.r.topic,
                  mode: "practice",
                })
              }
            />
          </div>
        )}

        {/* Wrong answers */}
        <div className="mt-6 rounded-xl bg-stone-50 p-4">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h3 className="text-sm font-semibold text-stone-900">
              Wrong answers
            </h3>
            <p className="text-xs text-stone-500">
              {wrongList.length} this session, {bank.length} in your wrong bank
            </p>
            {wrongList.length > 0 && (
              <button
                onClick={copy}
                className={`ml-auto text-xs text-stone-500 underline underline-offset-2 hover:text-stone-800 ${FOCUS}`}
              >
                {copied ? "Copied" : "Copy list"}
              </button>
            )}
          </div>
          {wrongList.length > 0 ? (
            <ul className="mt-2 space-y-2">
              {wrongList.map(([k, v]) => (
                <li key={k}>
                  <button
                    onClick={() => go(k)}
                    className={`w-full rounded-lg border border-stone-200 border-l-4 border-l-rose-500 bg-white px-3 py-2 text-left text-sm hover:bg-rose-50 ${FOCUS}`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="font-semibold">
                        {v.r.section} Q{v.r.no}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-stone-500">
                        {v.r.topic}
                        {v.r.concept ? `, ${v.r.concept}` : ""}
                      </span>
                      <span className="shrink-0 text-xs font-medium text-rose-700">
                        wrong {stats[k]?.w || 1}×
                      </span>
                    </span>
                    <span className="mt-0.5 line-clamp-1 block text-xs text-stone-500">
                      {(v.r.text || "").replace(/\s+/g, " ").slice(0, 110)}
                    </span>
                    <span className="mt-1 flex flex-wrap gap-x-4 text-xs">
                      <span className="text-rose-700">You chose {v.pick}</span>
                      <span className="text-emerald-700">
                        Correct is {v.r.correct}
                      </span>
                      {v.ms > 0 && v.ms < 20 * 60000 && (
                        <span className="text-stone-400">{sec(v.ms)}</span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-sm text-stone-500">
              {done ? "No wrong answers in this session." : "None yet."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

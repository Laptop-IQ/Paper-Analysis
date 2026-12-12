"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { STATUS, qHref } from "../lib/analysis";
import { useBookmarks, bmKey } from "../lib/useBookmarks";
import { useExplain, cleanExplanation } from "../lib/useExplain";
import { useQImage } from "../lib/useQImage";
import { extractFigure } from "../lib/pdfFigure";
import ListenButton from "./ListenButton";
import ConceptVisual from "./ConceptVisual";

const HEADING = /^(✅|📘|🧮|❌|⚡|🧠|⚠️|🔗)\s*(.*)$/u;
const TONE = { "✅": "border-emerald-500 text-emerald-800", "📘": "border-sky-500 text-sky-800", "🧮": "border-indigo-500 text-indigo-800", "❌": "border-rose-500 text-rose-800", "⚡": "border-amber-500 text-amber-800", "🧠": "border-fuchsia-500 text-fuchsia-800", "⚠️": "border-orange-500 text-orange-800", "🔗": "border-teal-500 text-teal-800" };

// Professional explanation: har section ka rangin heading + neeche text
function ExplanationText({ text }) {
  const blocks = [];
  cleanExplanation(text).split("\n").forEach((line) => {
    const m = line.trim().match(HEADING);
    if (m) blocks.push({ icon: m[1], title: m[2], lines: [] });
    else if (line.trim()) (blocks.length ? blocks[blocks.length - 1] : blocks[blocks.push({ icon: "", title: "", lines: [] }) - 1]).lines.push(line.trim());
  });
  return (
    <div className="mt-3 space-y-3 text-sm leading-7 text-stone-800">
      {blocks.map((b, i) => (
        <section key={i} className={b.icon ? `rounded-lg border-l-4 bg-white/70 py-1.5 pl-3 pr-2 ${(TONE[b.icon] || "").split(" ")[0]}` : ""}>
          {b.icon && <h4 className={`text-[13px] font-bold ${(TONE[b.icon] || "").split(" ")[1] || ""}`}>{b.icon} {b.title}</h4>}
          {b.lines.map((l, j) => <p key={j} className="whitespace-pre-line text-stone-800">{l}</p>)}
        </section>
      ))}
    </div>
  );
}

export default function QuestionCard({
  r,
  v,
  pdfUrl,
  practice,
  showPaper,
  showNote,
  mode,
  lang,
  stat,
  onAnswer,
}) {
  const { map, toggle, setNote } = useBookmarks();
  const [pick, setPick] = useState(null);
  const [peek, setPeek] = useState(false);
  const cardRef = useRef(null);
  const t0 = useRef(0); // question screen par pehli bar dikhne ka time (answer me kitna time laga)
  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === "undefined") { t0.current = Date.now(); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !t0.current) t0.current = Date.now(); }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const k = bmKey(r);
  const saved = !!map[k];
  const text = v?.text ?? r.text;
  const opts = r.options ? v?.options || r.options : null;
  const reveal = !practice || peek || pick !== null;
  const qi = useQImage(k);
  const [aiBusy, setAiBusy] = useState(false);
  const aiExtract = async () => {
    setAiBusy(true);
    qi.setError("");
    try {
      qi.setData(await extractFigure(pdfUrl, r));
    } catch (e) {
      qi.setError(e.message);
    } finally {
      setAiBusy(false);
    }
  };
  // Question Hindi (Devanagari) me ho to explanation bhi apne aap Hindi me
  const qHindi = /[\u0900-\u097F]/.test(r.text || "");
  const ex = useExplain(k, r, lang === "hi" || qHindi ? "hi" : "en", qi.image);

  return (
    <article
      ref={cardRef}
      id={"q-" + k}
      className={`rounded-xl border border-l-4 p-5 ${r.needsPdf ? "border-amber-300 bg-amber-50/50 ring-1 ring-amber-200" : "border-stone-200/80 bg-white"} ${reveal && !practice ? STATUS[r.st].bar : "border-l-teal-300"}`}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-lg bg-stone-900 px-2 py-0.5 font-semibold text-white">
          {r.section} · Q{r.no}
        </span>
        {stat?.w > 0 && <span className="rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-800">✗ {stat.w}× wrong</span>}
        {stat?.r > 0 && <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">✓ {stat.r}× right</span>}
        <Link
          href={qHref(r.pid, { section: r.section, topic: r.topic, mode })}
          className="rounded-full bg-stone-100 px-2.5 py-0.5 font-medium text-stone-600 hover:bg-stone-200"
        >
          {r.topic}
        </Link>
        {r.concept && (
          <Link
            href={qHref(r.pid, {
              section: r.section,
              topic: r.topic,
              concept: r.concept,
              mode,
            })}
            title="Isi concept ke aur questions"
            className="rounded-full bg-teal-50 px-2.5 py-0.5 font-medium text-teal-800 hover:bg-teal-100"
          >
            {r.concept}
          </Link>
        )}
        {r.needsPdf && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-800 ring-1 ring-inset ring-amber-500/30">
            🖼 Image / Diagram
          </span>
        )}
        {showPaper && (
          <span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-medium text-teal-800">
            {r.ptitle}
          </span>
        )}
        {pdfUrl && r.page && (
          <a
            href={`${pdfUrl}#page=${r.page}`}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-teal-700 hover:underline"
          >
            PDF p.{r.page}
          </a>
        )}
        <span className="ml-auto flex items-center gap-2">
          {!practice && (
            <span
              className={`rounded-md px-2 py-0.5 font-medium ${STATUS[r.st].chip}`}
            >
              {STATUS[r.st].label}
            </span>
          )}
          <ListenButton text={text} opts={opts} correct={r.correct} reveal={reveal} />
          <button
            onClick={() => toggle(k)}
            aria-label={saved ? "Remove from revision" : "Save for revision"}
            className={`text-xl leading-none ${saved ? "text-amber-500" : "text-stone-300 hover:text-amber-400"}`}
          >
            ★
          </button>
        </span>
      </div>

      <p className="mt-3 whitespace-pre-line font-serif text-[17px] leading-8 text-stone-900">
        {text}
      </p>

      {r.needsPdf && (
        <div
          tabIndex={0}
          onPaste={(e) => {
            const f = [...e.clipboardData.files].find((x) =>
              x.type.startsWith("image/"),
            );
            if (f) {
              e.preventDefault();
              qi.add(f);
            }
          }}
          className="mt-3 rounded-lg border border-amber-300 bg-amber-100/70 px-3 py-2 text-sm text-amber-900 outline-none focus:ring-2 focus:ring-amber-400"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span>
              {qi.image
                ? "🖼 Image / diagram add ho gaya hai."
                : "🖼 Is question me image ya diagram hai jo yahan text me nahi dikh raha."}
            </span>
            {pdfUrl && r.page && (
              <a
                href={`${pdfUrl}#page=${r.page}`}
                target="_blank"
                rel="noreferrer"
                className="font-semibold underline"
              >
                Open PDF p.{r.page}
              </a>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <label className="cursor-pointer rounded-md bg-amber-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-600">
              {qi.image ? "Replace image" : "+ Add image / diagram"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  qi.add(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            {pdfUrl && r.page ? (
              <button
                onClick={aiExtract}
                disabled={aiBusy}
                className="rounded-md bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {aiBusy
                  ? "AI PDF se nikal raha hai…"
                  : qi.image
                    ? "✨ Dobara AI se nikalo"
                    : "✨ PDF se AI se nikalo"}
              </button>
            ) : (
              <span className="text-xs text-amber-700">
                AI extract ke liye upar se ek paper select karo
              </span>
            )}
            {qi.image && (
              <button
                onClick={qi.remove}
                className="rounded-md bg-white px-2.5 py-1 text-xs font-medium text-rose-600 ring-1 ring-inset ring-rose-200 hover:bg-rose-50"
              >
                Remove
              </button>
            )}
            {!qi.image && (
              <span className="text-xs text-amber-700">
                ya screenshot copy karke yahan click karke paste (Ctrl+V) karo
              </span>
            )}
          </div>
          {qi.error && <p className="mt-2 text-xs text-rose-600">{qi.error}</p>}
          {qi.image && (
            <img
              src={qi.image}
              alt="Question figure"
              className="mt-3 max-h-80 w-auto max-w-full rounded-md border border-amber-200 bg-white"
            />
          )}
        </div>
      )}

      {opts && (
        <ul className="mt-4 space-y-2 text-sm">
          {opts.map((o, i) => {
            const n = i + 1,
              right = n === r.correct,
              mine = reveal && !practice && n === r.chosen,
              chosenNow = practice && n === pick;
            let cls = "border-stone-200 bg-white text-stone-700";
            let mark = n;
            if (reveal && right) {
              cls = "border-emerald-200 bg-emerald-50 text-emerald-800";
              mark = "✓";
            } else if ((mine && !right) || (chosenNow && !right)) {
              cls = "border-rose-200 bg-rose-50 text-rose-800";
              mark = "✗";
            } else if (!reveal)
              cls += " hover:border-teal-300 hover:bg-teal-50";
            return (
              <li key={n}>
                <button
                  type="button"
                  disabled={reveal || !practice}
                  onClick={() => { setPick(n); onAnswer?.(r, n === r.correct, n, Date.now() - (t0.current || Date.now())); }}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left ${cls}`}
                >
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/80 text-xs font-bold ring-1 ring-black/5">
                    {mark}
                  </span>
                  <span className="flex-1">
                    {o || (
                      <i className="text-stone-400">(option is an image)</i>
                    )}
                  </span>
                  {mine && (
                    <span className="shrink-0 text-xs font-semibold">
                      Your answer
                    </span>
                  )}
                  {chosenNow && (
                    <span className="shrink-0 text-xs font-semibold">
                      Your pick
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {practice && (
        <div className="mt-3 flex items-center gap-3 text-sm">
          {!reveal && (
            <button
              onClick={() => setPeek(true)}
              className="font-medium text-teal-700 hover:underline"
            >
              Show answer
            </button>
          )}
          {reveal && pick !== r.correct && (
            <>
              {pick !== null && <span className="font-semibold text-rose-700">Not quite.</span>}
              <button
                onClick={() => {
                  setPick(null);
                  setPeek(false);
                  t0.current = Date.now();
                }}
                className="font-medium text-teal-700 hover:underline"
              >
                Try again
              </button>
            </>
          )}
        </div>
      )}

      {practice && pick !== null && pick !== r.correct && (
        <div className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-900 ring-1 ring-rose-200">

              <p className="font-semibold">Correct answer: option {r.correct}{opts?.[r.correct - 1] ? `: ${opts[r.correct - 1]}` : ""}</p>
              <p className="mt-1 text-xs opacity-80">Added to your wrong list ({stat?.w || 1}× wrong). Use “Practice only wrong” at the top to redo these.</p>
        </div>
      )}

      {r.options && reveal && (
        <div className="mt-3">
          {!ex.open ? (
            <button
              onClick={() => ex.setOpen(true)}
              className="rounded-lg bg-teal-50 px-3 py-1.5 text-sm font-medium text-teal-800 ring-1 ring-inset ring-teal-700/20 hover:bg-teal-100"
            >
              💡 Explain this question
            </button>
          ) : (
            <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-teal-800">Explanation</span>
                {ex.text && !ex.streaming && <ListenButton text={cleanExplanation(ex.text)} plain />}
                <div className="ml-auto inline-flex overflow-hidden rounded-lg border border-stone-200 bg-white">
                  {[
                    ["en", "English"],
                    ["hi", "हिंदी"],
                  ].map(([k2, label]) => (
                    <button
                      key={k2}
                      onClick={() => ex.setLang(k2)}
                      className={`px-2.5 py-1 ${ex.lang === k2 ? "bg-stone-900 text-white" : "hover:bg-stone-50"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => ex.setOpen(false)}
                  aria-label="Close explanation"
                  className="text-base leading-none text-stone-400 hover:text-stone-700"
                >
                  ×
                </button>
              </div>
              {ex.busy && (
                <p className="mt-3 text-sm text-teal-700">
                  Preparing the explanation…
                </p>
              )}
              {ex.error && (
                <p className="mt-3 text-sm text-rose-600">
                  {ex.error}{" "}
                  <button onClick={ex.retry} className="font-medium underline">
                    Retry
                  </button>
                </p>
              )}
              {ex.text && <ExplanationText text={ex.text} />}
              {ex.text && !ex.streaming && (
                <p className="mt-2 text-[11px] text-stone-400">
                  AI-generated. If it disagrees with the answer key, trust the
                  key.
                </p>
              )}
              {ex.text && !ex.streaming && <ConceptVisual id={k} r={r} lang={ex.lang} image={qi.image} />}
            </div>
          )}
        </div>
      )}

      {!practice && r.chosen === 0 && (
        <p className="mt-3 text-xs font-medium text-amber-700">
          You skipped this question.
        </p>
      )}

      {showNote && saved && (
        <textarea
          value={map[k]?.note || ""}
          onChange={(e) => setNote(k, e.target.value)}
          rows={2}
          placeholder="Add a note: why you missed it, the trick to remember…"
          className="mt-3 w-full rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm outline-none focus:border-teal-300 focus:bg-white"
        />
      )}
    </article>
  );
}

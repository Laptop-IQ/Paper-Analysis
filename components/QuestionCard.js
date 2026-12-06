"use client";
import { useState } from "react";
import Link from "next/link";
import { STATUS, qHref } from "../lib/analysis";
import { useBookmarks, bmKey } from "../lib/useBookmarks";
import { useExplain } from "../lib/useExplain";
import { useQImage } from "../lib/useQImage";
import { extractFigure } from "../lib/pdfFigure";
import ListenButton from "./ListenButton";
import ConceptVisual from "./ConceptVisual";
import ExplanationBody, { ExplanationSkeleton } from "./ExplanationBody";
import { Icon } from "./Icons";

export default function QuestionCard({
  r,
  v,
  pdfUrl,
  practice,
  showPaper,
  showNote,
  mode,
  lang,
}) {
  const { map, toggle, setNote } = useBookmarks();
  const [pick, setPick] = useState(null);
  const [peek, setPeek] = useState(false);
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
  const ex = useExplain(k, r, lang === "hi" ? "hi" : "en", qi.image);

  return (
    <article
      className={`rounded-2xl border border-l-4 p-5 shadow-card sm:p-6 ${r.needsPdf ? "border-amber-300 bg-amber-50/50 ring-1 ring-amber-200" : "border-stone-200/70 bg-white"} ${reveal && !practice ? STATUS[r.st].bar : "border-l-teal-300"}`}
    >
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="rounded-lg bg-stone-900 px-2.5 py-1 font-semibold text-white">
          {r.section} · Q{r.no}
        </span>
        <Link
          href={qHref(r.pid, { section: r.section, topic: r.topic, mode })}
          className="rounded-full bg-stone-100 px-2.5 py-1 font-medium text-stone-600 hover:bg-stone-200"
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
            className="rounded-full bg-teal-50 px-2.5 py-1 font-medium text-teal-800 hover:bg-teal-100"
          >
            {r.concept}
          </Link>
        )}
        {r.needsPdf && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 font-semibold text-amber-800 ring-1 ring-inset ring-amber-500/30">
            <Icon.Image size={12} /> Image / Diagram
          </span>
        )}
        {showPaper && (
          <span className="rounded-full bg-teal-50 px-2.5 py-1 font-medium text-teal-800">
            {r.ptitle}
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
        {!practice && (
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${STATUS[r.st].chip}`}>
            {r.st === "correct" ? <Icon.Check size={12} strokeWidth={2.4} /> : r.st === "wrong" ? <Icon.X size={12} strokeWidth={2.4} /> : <Icon.Minus size={12} strokeWidth={2.4} />}
            {STATUS[r.st].label}
          </span>
        )}
        {pdfUrl && r.page && (
          <a
            href={`${pdfUrl}#page=${r.page}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline"
          >
            <Icon.File size={13} /> PDF p.{r.page}
          </a>
        )}
        <span className="ml-auto flex items-center gap-2">
          <ListenButton text={text} opts={opts} correct={r.correct} reveal={reveal} />
          <button
            type="button"
            onClick={() => toggle(k)}
            aria-pressed={saved}
            aria-label={saved ? "Remove from revision" : "Save for revision"}
            title={saved ? "Saved for revision" : "Save for revision"}
            className={`grid h-8 w-8 place-items-center rounded-full ring-1 ring-inset ${saved ? "bg-amber-50 text-amber-500 ring-amber-300" : "bg-white text-stone-400 ring-stone-300/80 hover:bg-stone-50 hover:text-amber-500"}`}
          >
            {saved ? <Icon.StarFilled size={16} /> : <Icon.Star size={16} />}
          </button>
        </span>
      </div>

      <p className="mt-4 whitespace-pre-line font-serif text-[18px] leading-[1.95] text-stone-900">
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
            <span className="inline-flex items-center gap-1.5">
              <Icon.Image size={15} />
              {qi.image
                ? "Image / diagram add ho gaya hai."
                : "Is question me image ya diagram hai jo yahan text me nahi dikh raha."}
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
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-amber-600">
              {qi.image ? <Icon.Refresh size={13} /> : <Icon.Plus size={13} />}
              {qi.image ? "Replace image" : "Add image / diagram"}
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
                className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {aiBusy ? <Icon.Spinner size={13} className="animate-spin" /> : <Icon.Scan size={13} />}
                {aiBusy
                  ? "PDF se nikal raha hai…"
                  : qi.image
                    ? "Dobara PDF se nikalo"
                    : "PDF se figure nikalo"}
              </button>
            ) : (
              <span className="text-xs text-amber-700">
                AI extract ke liye upar se ek paper select karo
              </span>
            )}
            {qi.image && (
              <button
                onClick={qi.remove}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 ring-1 ring-inset ring-rose-200 hover:bg-rose-50"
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
        <ul className="mt-5 space-y-2.5">
          {opts.map((o, i) => {
            const n = i + 1,
              right = n === r.correct,
              mine = reveal && !practice && n === r.chosen,
              chosenNow = practice && n === pick;
            let cls = "border-stone-200 bg-white text-stone-800";
            let badge = "bg-stone-100 text-stone-600";
            let mark = n;
            if (reveal && right) {
              cls = "border-emerald-300 bg-emerald-50 text-emerald-900";
              badge = "bg-emerald-600 text-white";
              mark = <Icon.Check size={14} strokeWidth={2.6} />;
            } else if ((mine && !right) || (chosenNow && !right)) {
              cls = "border-rose-300 bg-rose-50 text-rose-900";
              badge = "bg-rose-600 text-white";
              mark = <Icon.X size={14} strokeWidth={2.6} />;
            } else if (!reveal)
              cls += " hover:border-teal-400 hover:bg-teal-50/60";
            return (
              <li key={n}>
                <button
                  type="button"
                  disabled={reveal || !practice}
                  onClick={() => setPick(n)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-[15px] leading-7 enabled:cursor-pointer disabled:cursor-default ${cls}`}
                >
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${badge}`}>
                    {mark}
                  </span>
                  <span className="flex-1">
                    {o || (
                      <i className="text-stone-400">(option is an image)</i>
                    )}
                  </span>
                  {(mine || chosenNow) && (
                    <span className="shrink-0 rounded-full bg-white/70 px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ring-current/20">
                      {mine ? "Your answer" : "Your pick"}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {practice && (
        <div className="mt-4 flex items-center gap-3 text-sm">
          {!reveal && (
            <button
              onClick={() => setPeek(true)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium text-teal-700 ring-1 ring-inset ring-teal-700/25 hover:bg-teal-50"
            >
              <Icon.Eye size={15} /> Show answer
            </button>
          )}
          {reveal && (
            <>
              {pick !== null && (
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${pick === r.correct ? "text-emerald-700" : "text-rose-700"}`}
                >
                  {pick === r.correct ? <Icon.Check size={15} strokeWidth={2.4} /> : <Icon.X size={15} strokeWidth={2.4} />}
                  {pick === r.correct ? "Correct!" : "Not quite."}
                </span>
              )}
              <button
                onClick={() => {
                  setPick(null);
                  setPeek(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium text-teal-700 ring-1 ring-inset ring-teal-700/25 hover:bg-teal-50"
              >
                <Icon.Refresh size={14} /> Try again
              </button>
            </>
          )}
        </div>
      )}

      {r.options && reveal && (
        <div className="mt-4">
          {!ex.open ? (
            <button
              onClick={() => ex.setOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-800 ring-1 ring-inset ring-teal-700/20 hover:bg-teal-100"
            >
              <Icon.Bulb size={16} /> Explain this question
            </button>
          ) : (
            <div className="rise rounded-2xl border border-teal-200 bg-teal-50/40 p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-900">
                  <Icon.Bulb size={16} /> Explanation
                </span>
                {ex.text && <ListenButton text={ex.text} plain />}
                <div className="ml-auto inline-flex rounded-lg bg-white p-0.5 ring-1 ring-inset ring-stone-200" role="group" aria-label="Explanation language">
                  {[
                    ["en", "English"],
                    ["hi", "हिंदी"],
                  ].map(([k2, label]) => (
                    <button
                      key={k2}
                      onClick={() => ex.setLang(k2)}
                      aria-pressed={ex.lang === k2}
                      className={`rounded-md px-3 py-1 font-medium ${ex.lang === k2 ? "bg-stone-900 text-white" : "text-stone-600 hover:bg-stone-100"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => ex.setOpen(false)}
                  aria-label="Close explanation"
                  className="grid h-7 w-7 place-items-center rounded-full text-stone-400 hover:bg-white hover:text-stone-700"
                >
                  <Icon.X size={16} />
                </button>
              </div>
              {ex.busy && <ExplanationSkeleton />}
              {ex.error && (
                <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-rose-700">
                  <Icon.Alert size={15} /> {ex.error}
                  <button onClick={ex.retry} className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ring-1 ring-inset ring-rose-300 hover:bg-rose-50">
                    <Icon.Refresh size={12} /> Retry
                  </button>
                </p>
              )}
              {ex.text && <ExplanationBody text={ex.text} />}
              {ex.text && (
                <p className="mt-3 flex flex-wrap items-center gap-x-2 text-[11px] text-stone-500">
                  AI-generated. If it disagrees with the answer key, trust the key.
                  <button onClick={ex.retry} className="inline-flex items-center gap-1 font-medium text-stone-600 underline-offset-2 hover:text-stone-900 hover:underline">
                    <Icon.Refresh size={11} /> Regenerate
                  </button>
                </p>
              )}
              {ex.text && <ConceptVisual id={k} r={r} lang={ex.lang} image={qi.image} />}
            </div>
          )}
        </div>
      )}

      {!practice && r.chosen === 0 && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-600/25">
          <Icon.Minus size={12} strokeWidth={2.4} /> You skipped this question.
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

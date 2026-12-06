"use client";
import { useState } from "react";
import Link from "next/link";
import { STATUS, qHref } from "../lib/analysis";
import { useBookmarks, bmKey } from "../lib/useBookmarks";
import { useExplain } from "../lib/useExplain";
import { useTopicNotes } from "../lib/useTopicNotes";
import TopicNotes, { topicSpeech } from "./TopicNotes";
import { useQImage } from "../lib/useQImage";
import { extractFigure } from "../lib/pdfFigure";
import ListenButton from "./ListenButton";
import ConceptVisual from "./ConceptVisual";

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
  const [view, setView] = useState("q"); // "q" = is question ka explanation, "topic" = poora topic (what/when/why/tips)
  const tn = useTopicNotes(k, r, ex.lang, ex.open && view === "topic");
  const topic = view === "topic";
  const cur = topic ? tn : ex;

  return (
    <article
      className={`rounded-xl border border-l-4 p-5 ${r.needsPdf ? "border-amber-300 bg-amber-50/50 ring-1 ring-amber-200" : "border-stone-200/80 bg-white"} ${reveal && !practice ? STATUS[r.st].bar : "border-l-teal-300"}`}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-lg bg-stone-900 px-2 py-0.5 font-semibold text-white">
          {r.section} · Q{r.no}
        </span>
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
                  onClick={() => setPick(n)}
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
          {reveal && (
            <>
              {pick !== null && (
                <span
                  className={
                    pick === r.correct
                      ? "font-semibold text-emerald-700"
                      : "font-semibold text-rose-700"
                  }
                >
                  {pick === r.correct ? "Correct!" : "Not quite."}
                </span>
              )}
              <button
                onClick={() => {
                  setPick(null);
                  setPeek(false);
                }}
                className="font-medium text-teal-700 hover:underline"
              >
                Try again
              </button>
            </>
          )}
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
                {topic ? tn.notes && <ListenButton text={topicSpeech(tn.notes)} plain /> : ex.text && <ListenButton text={ex.text} plain />}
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
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                {[
                  ["q", "💡 This question"],
                  ["topic", "📚 Full topic: what · when · why · shortcut tips"],
                ].map(([k2, label]) => (
                  <button
                    key={k2}
                    type="button"
                    onClick={() => setView(k2)}
                    className={`rounded-full px-3 py-1 font-medium ring-1 ring-inset ${view === k2 ? "bg-teal-600 text-white ring-teal-600" : "bg-white text-teal-800 ring-teal-700/25 hover:bg-teal-50"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {cur.busy && (
                <p className="mt-3 text-sm text-teal-700">
                  {topic ? "Preparing the full topic notes… (10-30 seconds)" : "Preparing the explanation…"}
                </p>
              )}
              {cur.error && (
                <p className="mt-3 text-sm text-rose-600">
                  {cur.error}{" "}
                  <button onClick={cur.retry} className="font-medium underline">
                    Retry
                  </button>
                </p>
              )}
              {!topic && ex.text && (
                <p className="mt-3 whitespace-pre-line text-sm leading-7 text-stone-800">
                  {ex.text}
                </p>
              )}
              {topic && tn.notes && <TopicNotes notes={tn.notes} />}
              {((!topic && ex.text) || (topic && tn.notes)) && (
                <p className="mt-2 text-[11px] text-stone-400">
                  AI-generated. If it disagrees with the answer key, trust the
                  key. Found something wrong?{" "}
                  <button onClick={cur.retry} className="underline hover:text-stone-600">
                    Regenerate
                  </button>
                </p>
              )}
              {!topic && ex.text && <ConceptVisual id={k} r={r} lang={ex.lang} image={qi.image} />}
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

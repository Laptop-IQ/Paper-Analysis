"use client";

// Full-topic notes: What / When / Why / Key facts / Shortcut tips / Exam traps / Quick revision.
const STYLE = [
  "border-stone-200 bg-white",        // what
  "border-stone-200 bg-white",        // when
  "border-stone-200 bg-white",        // why
  "border-sky-200 bg-sky-50/60",      // key facts
  "border-teal-300 bg-teal-50",       // shortcut tips
  "border-amber-200 bg-amber-50/70",  // exam traps
  "border-stone-300 bg-stone-100",    // quick revision
];

// Poore topic ko ek saath sunne ke liye text (heading + points).
export const topicSpeech = (n) =>
  n ? [n.title, ...n.sections.map((s) => `${s.heading}. ${s.points.join(" ")}`)].filter(Boolean).join("\n") : "";

export default function TopicNotes({ notes }) {
  return (
    <div className="mt-3 space-y-2.5">
      {notes.title && <h4 className="text-sm font-semibold text-stone-900">{notes.title}</h4>}
      {notes.sections.map((s, i) => (
        <section key={i} className={`rounded-lg border p-3 ${STYLE[i] || STYLE[0]}`}>
          <h5 className="text-xs font-bold uppercase tracking-wide text-teal-800">{s.heading}</h5>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-6 text-stone-800">
            {s.points.map((p, k) => <li key={k}>{p}</li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}

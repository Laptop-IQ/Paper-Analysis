"use client";
import { useState } from "react";
import Link from "next/link";
import { usePapers } from "../../lib/usePapers";
import { useBookmarks, bmKey } from "../../lib/useBookmarks";
import { toRows } from "../../lib/analysis";
import { Shell, Card } from "../../components/ui";
import { usePractice } from "../../lib/usePractice";
import QuestionCard from "../../components/QuestionCard";

export default function Revision() {
  const { list } = usePapers();
  const { map } = useBookmarks();
  const [practice, setPractice] = useState(false);
  const { stats, record } = usePractice();
  const all = list.flatMap(toRows).filter((r) => map[bmKey(r)]);
  const [q, setQ] = useState("");
  const [st, setSt] = useState("all");
  const [sec, setSec] = useState("all");
  const [topic, setTopic] = useState("all");
  const sections = [...new Set(all.map((r) => r.section))];
  const topics = [...new Set(all.map((r) => r.topic).filter(Boolean))].sort();
  const needle = q.trim().toLowerCase();
  const rows = all.filter((r) =>
    (st === "all" || r.st === st) &&
    (sec === "all" || r.section === sec) &&
    (topic === "all" || r.topic === topic) &&
    (!needle || `${r.text} ${r.topic} ${r.concept} ${map[bmKey(r)]?.note || ""}`.toLowerCase().includes(needle)));
  const sel = "rounded-lg bg-white px-3 py-2 text-sm text-stone-700 ring-1 ring-stone-200";

  return (
    <Shell>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight">Revision list <span className="text-stone-400">({all.length})</span></h1>
          <p className="text-sm text-stone-500">Questions you starred with ★, with your own notes. Saved in this browser.</p>
        </div>
        {all.length > 0 && (
          <button onClick={() => setPractice(!practice)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${practice ? "bg-teal-700 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50"}`}>
            {practice ? "Practice mode: on" : "Practice mode: off"}
          </button>
        )}
      </div>

      {all.length > 1 && (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search question, topic or note…" className={`${sel} min-w-56 flex-1`} />
          <select value={st} onChange={(e) => setSt(e.target.value)} className={sel}>
            <option value="all">All results</option><option value="wrong">Wrong</option><option value="skipped">Skipped</option><option value="correct">Correct</option>
          </select>
          <select value={sec} onChange={(e) => setSec(e.target.value)} className={sel}>
            <option value="all">All sections</option>{sections.map((x) => <option key={x}>{x}</option>)}
          </select>
          <select value={topic} onChange={(e) => setTopic(e.target.value)} className={sel}>
            <option value="all">All topics</option>{topics.map((x) => <option key={x}>{x}</option>)}
          </select>
          {(q || st !== "all" || sec !== "all" || topic !== "all") && (
            <button onClick={() => { setQ(""); setSt("all"); setSec("all"); setTopic("all"); }} className="text-sm text-stone-500 hover:text-stone-900">Clear</button>
          )}
        </div>
      )}

      <div className="mt-5 space-y-4">
        {rows.map((r) => <QuestionCard key={bmKey(r)} r={r} practice={practice} showPaper showNote stat={stats[bmKey(r)]} onAnswer={(q, ok) => record(bmKey(q), ok)} />)}
        {all.length === 0 && (
          <Card className="p-10 text-center">
            <p className="text-3xl">☆</p>
            <p className="mt-2 font-semibold">Nothing saved yet</p>
            <p className="mt-1 text-sm text-stone-500">Tap the ★ on any question to add it here and attach a note.</p>
            <Link href="/" className="mt-4 inline-block rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">Browse papers</Link>
          </Card>
        )}
        {all.length > 0 && rows.length === 0 && <p className="py-10 text-center text-sm text-stone-500">No saved questions match these filters.</p>}
      </div>
    </Shell>
  );
}

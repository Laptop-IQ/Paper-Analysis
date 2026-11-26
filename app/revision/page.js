"use client";
import { useState } from "react";
import Link from "next/link";
import { usePapers } from "../../lib/usePapers";
import { useBookmarks, bmKey } from "../../lib/useBookmarks";
import { toRows } from "../../lib/analysis";
import { Shell, Card } from "../../components/ui";
import QuestionCard from "../../components/QuestionCard";

export default function Revision() {
  const { list } = usePapers();
  const { map } = useBookmarks();
  const [practice, setPractice] = useState(false);
  const rows = list.flatMap(toRows).filter((r) => map[bmKey(r)]);

  return (
    <Shell>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight">Revision list <span className="text-stone-400">({rows.length})</span></h1>
          <p className="text-sm text-stone-500">Questions you starred with ★, with your own notes. Saved in this browser.</p>
        </div>
        {rows.length > 0 && (
          <button onClick={() => setPractice(!practice)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${practice ? "bg-teal-700 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50"}`}>
            {practice ? "Practice mode: on" : "Practice mode: off"}
          </button>
        )}
      </div>

      <div className="mt-5 space-y-4">
        {rows.map((r) => <QuestionCard key={bmKey(r)} r={r} practice={practice} showPaper showNote />)}
        {rows.length === 0 && (
          <Card className="p-10 text-center">
            <p className="text-3xl">☆</p>
            <p className="mt-2 font-semibold">Nothing saved yet</p>
            <p className="mt-1 text-sm text-stone-500">Tap the ★ on any question to add it here and attach a note.</p>
            <Link href="/" className="mt-4 inline-block rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">Browse papers</Link>
          </Card>
        )}
      </div>
    </Shell>
  );
}

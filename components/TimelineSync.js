"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { usePapers } from "../lib/usePapers";
import { toRows } from "../lib/analysis";
import { tkey, isHistoryRow, loadTimeline, fillTimeline, syncState } from "../lib/timeline";

// Puts every history question already saved in this browser (old papers and new uploads) on the
// shared event timeline, in the background. Runs once; later it only handles new questions.
const COOL = "tlCooldown"; // after a failure, do not auto-retry for 5 minutes
export default function TimelineSync() {
  const path = usePathname();
  const { list, ready } = usePapers();
  const [stat, setStat] = useState(null); // { done, total } | { error }
  const busy = useRef(false);

  const missing = () => {
    const tl = loadTimeline();
    return list.flatMap(toRows).filter((r) => isHistoryRow(r) && !(tkey(r) in tl));
  };
  const run = async (manual) => {
    const todo = missing();
    if (busy.current || !todo.length) return;
    if (!manual) {
      const t = +sessionStorage.getItem(COOL) || 0;
      if (Date.now() - t < 5 * 60000) return;
    }
    busy.current = true;
    syncState.error = "";
    setStat({ done: 0, total: todo.length });
    try {
      await fillTimeline(todo, { onProgress: (p) => setStat({ done: p.done, total: p.total }) });
      setStat(null);
    } catch (e) {
      try { sessionStorage.setItem(COOL, String(Date.now())); } catch {}
      syncState.error = e.message || "Could not arrange by time.";
      window.dispatchEvent(new Event("timeline-changed"));
      setStat({ error: syncState.error });
    } finally { busy.current = false; }
  };

  // The solve page keeps the AI quota to itself.
  useEffect(() => { if (ready && path !== "/solve") run(false); }, [ready, list.length, path]); // eslint-disable-line react-hooks/exhaustive-deps
  // "Retry" button on the questions page
  useEffect(() => {
    const h = () => run(true);
    window.addEventListener("timeline-retry", h);
    return () => window.removeEventListener("timeline-retry", h);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  if (!stat) return null;
  return (
    <div role="status" aria-live="polite" className="fixed bottom-4 right-4 z-30 max-w-xs rounded-xl bg-stone-900 px-4 py-2.5 text-sm text-white shadow-xl">
      {stat.error ? (
        <span>
          Could not arrange history by time.{" "}
          <button onClick={() => { setStat(null); run(true); }} className="font-semibold underline underline-offset-2">Retry</button>
          <button onClick={() => setStat(null)} className="ml-3 text-white/60 hover:text-white" aria-label="Dismiss">Close</button>
        </span>
      ) : (
        <span className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-teal-400 motion-safe:animate-pulse" />
          Arranging saved history questions by time {stat.done}/{stat.total}
        </span>
      )}
    </div>
  );
}

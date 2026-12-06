"use client";
import { useRef, useState } from "react";
import { fixPaper, MIN_Q } from "../lib/extract";
import { Icon } from "./Icons";

// Adhoore paper (100 se kam questions) ke liye: sirf missing questions dobara nikaalta hai.
export default function FixPaper({ raw, onFixed }) {
  const [st, setSt] = useState({ busy: false, msg: "", err: "" });
  const ctrl = useRef(null);
  if (!raw?.uploaded || !raw.q || raw.q.length >= MIN_Q) return null;

  async function go() {
    ctrl.current = new AbortController();
    setSt({ busy: true, msg: "Starting…", err: "" });
    try {
      const { q, missing } = await fixPaper(raw, {
        signal: ctrl.current.signal,
        onProgress: (p) => setSt({ busy: true, msg: `Round ${p.round}/${p.rounds}: finding ${p.hint}`, err: "" }),
      });
      const added = q.length - raw.q.length;
      onFixed(q);
      setSt({ busy: false, err: "", msg: added ? `Added ${added} question${added > 1 ? "s" : ""}. ${missing.length ? "Some are still missing. You can try again." : "Paper is complete."}` : "No new questions found. You can try again." });
    } catch (e) {
      setSt({ busy: false, msg: "", err: e.name === "AbortError" ? "Cancelled" : e.message });
    }
  }

  return (
    <div className="mt-3 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-900 ring-1 ring-amber-200">
      <div className="flex flex-wrap items-center gap-2">
        <span>Only {raw.q.length} of {MIN_Q} questions found.</span>
        {st.busy ? (
          <button onClick={() => ctrl.current?.abort()} className="ml-auto rounded-lg px-2.5 py-1 font-medium ring-1 ring-amber-300 hover:bg-amber-100">Cancel</button>
        ) : (
          <button onClick={go} className="ml-auto rounded-lg bg-amber-500 px-2.5 py-1 font-semibold text-white hover:bg-amber-600">Fix missing questions</button>
        )}
      </div>
      {(st.msg || st.err) && <p className={`mt-1.5 ${st.err ? "text-rose-700" : "text-amber-800"}`}>{st.busy && <Icon.Spinner size={12} className="mr-1 inline animate-spin align-[-2px]" />}{st.err || st.msg}</p>}
    </div>
  );
}

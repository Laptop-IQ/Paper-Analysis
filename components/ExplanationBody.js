// Explanation text ko padhne layak banata hai: "1. ..." wali lines numbered steps, baaki paragraphs.
export default function ExplanationBody({ text }) {
  const lines = String(text || "").split(/\n+/).map((l) => l.trim()).filter(Boolean);
  return (
    <div className="mt-3 space-y-2.5 text-[15px] leading-7 text-stone-800">
      {lines.map((l, i) => {
        const m = l.match(/^(\d{1,2})[.)]\s*(.+)$/);
        return m ? (
          <div key={i} className="flex gap-3">
            <span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-teal-700 text-[11px] font-bold leading-none text-white">{m[1]}</span>
            <p className="min-w-0 flex-1">{m[2]}</p>
          </div>
        ) : (
          <p key={i}>{l}</p>
        );
      })}
    </div>
  );
}

export const ExplanationSkeleton = () => (
  <div className="mt-4 space-y-2.5" role="status" aria-label="Preparing the explanation">
    {[92, 100, 78, 60].map((w, i) => (
      <div key={i} className="h-3 animate-pulse rounded-full bg-teal-100" style={{ width: `${w}%`, animationDelay: `${i * 120}ms` }} />
    ))}
  </div>
);

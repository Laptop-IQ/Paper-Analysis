"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBookmarks, validBookmarkCount } from "../lib/useBookmarks";
import { usePapers } from "../lib/usePapers";
import Backup from "./Backup";
import { Icon } from "./Icons";

// "indigo" is the brand accent (deep teal); the key name is kept for compatibility.
export const TONE = {
  emerald: {
    bar: "bg-emerald-600",
    chip: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
    hex: "#059669",
  },
  amber: {
    bar: "bg-amber-500",
    chip: "bg-amber-50 text-amber-800 ring-amber-600/25",
    hex: "#c4902a",
  },
  rose: {
    bar: "bg-rose-600",
    chip: "bg-rose-50 text-rose-800 ring-rose-600/20",
    hex: "#e11d48",
  },
  indigo: {
    bar: "bg-teal-700",
    chip: "bg-teal-50 text-teal-800 ring-teal-700/20",
    hex: "#0e5a4f",
  },
  slate: {
    bar: "bg-stone-400",
    chip: "bg-stone-100 text-stone-600 ring-stone-500/15",
    hex: "#a9a597",
  },
};
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
export const toneFor = (p) =>
  p >= 75 ? "emerald" : p >= 50 ? "amber" : "rose";
export const levelFor = (p) =>
  p >= 75 ? "Strong" : p >= 50 ? "Average" : "Weak";

export function Shell({ children }) {
  const path = usePathname();
  const { map } = useBookmarks();
  const { list } = usePapers();
  const n = validBookmarkCount(map, list.map((p) => p.id));
  const links = [
    ["/", "Papers", Icon.File],
    ["/overall", "Overall", Icon.Chart],
    ["/plan", "Study Plan", Icon.Calendar],
    ["/revision", "Revision", Icon.Star],
  ];
  const on = (h) =>
    h === "/" ? path === "/" || path.startsWith("/paper") : path.startsWith(h);
  return (
    <div className="app-bg flex min-h-screen flex-col text-stone-900 tabular-nums selection:bg-teal-100 [color-scheme:light]">
      <header className="sticky top-0 z-20 border-b border-stone-200/70 bg-white/75 backdrop-blur-xl backdrop-saturate-150 print:hidden">
        <nav className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:gap-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="brand-mark grid h-8 w-8 place-items-center rounded-lg font-serif text-base font-semibold text-white">
              P
            </span>
            <span className="font-serif text-[19px] font-semibold tracking-tight text-stone-900">
              PaperLab
            </span>
          </Link>
          <div className="flex h-full items-stretch gap-4 overflow-x-auto sm:gap-6">
            {links.map(([h, label, Ico]) => (
              <Link
                key={h}
                href={h}
                aria-current={on(h) ? "page" : undefined}
                className={`relative flex items-center gap-1.5 whitespace-nowrap text-sm font-medium transition ${on(h) ? "text-stone-900 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-amber-500" : "text-stone-500 hover:text-stone-900"}`}
              >
                <Ico size={15} className={on(h) ? "text-teal-700" : ""} />
                <span className="max-sm:hidden">{label}</span>
                {h === "/revision" && n > 0 && (
                  <span className="rounded-full bg-teal-700 px-1.5 text-[11px] font-semibold leading-4 text-white">
                    {n}
                  </span>
                )}
              </Link>
            ))}
          </div>
          <span className="ml-auto hidden font-mono text-[11px] text-stone-400 sm:block">
            Saved in this browser
          </span>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
        {children}
      </main>
      <footer className="border-t border-stone-200 print:hidden">
        <p className="mx-auto max-w-6xl px-4 py-5 text-xs text-stone-400">
          PaperLab · Papers, notes and bookmarks are stored in this browser
          only.
        </p>
        <Backup />
      </footer>
    </div>
  );
}

export const Card = ({ className = "", children }) => (
  <div className={`rounded-2xl border border-stone-200/70 bg-white shadow-card ${className}`}>
    {children}
  </div>
);

export const Chip = ({ tone = "slate", children }) => (
  <span
    className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONE[tone].chip}`}
  >
    {children}
  </span>
);

export const Bar = ({ value, tone = "indigo", className = "w-24" }) => (
  <div
    className={`h-1.5 overflow-hidden rounded-full bg-stone-200/80 ${className}`}
  >
    <div
      className={`h-full rounded-full ${TONE[tone].bar}`}
      style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
    />
  </div>
);

export const Stat = ({ label, value, sub }) => (
  <Card className="p-5">
    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
      {label}
    </p>
    <p className="mt-3 font-serif text-[34px] font-semibold leading-none tracking-tight text-stone-900">
      {value}
    </p>
    {sub && <p className="mt-2 text-xs text-stone-500">{sub}</p>}
  </Card>
);

export function Ring({ value, size = 96, stroke = 8, tone = "indigo", label }) {
  const r = (size - stroke) / 2,
    c = 2 * Math.PI * r,
    v = Math.max(0, Math.min(100, value));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#e9e6dd"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={TONE[tone].hex}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v / 100)}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center font-serif text-xl font-semibold">
        {label ?? `${Math.round(v)}%`}
      </div>
    </div>
  );
}

export const Skeleton = () => (
  <div className="space-y-4" aria-busy="true">
    <div className="h-9 w-72 rounded bg-stone-200 motion-safe:animate-pulse" />
    <div className="h-4 w-96 max-w-full rounded bg-stone-200 motion-safe:animate-pulse" />
    <div className="grid gap-4 sm:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="h-24 rounded-xl bg-stone-200/70 motion-safe:animate-pulse"
        />
      ))}
    </div>
    <div className="h-64 rounded-xl bg-stone-200/70 motion-safe:animate-pulse" />
  </div>
);

export function Trend({ points }) {
  const W = 640,
    H = 200,
    P = 30;
  const x = (i) =>
    points.length === 1 ? W / 2 : P + (i * (W - 2 * P)) / (points.length - 1);
  const y = (v) => H - P - (Math.max(0, v) / 100) * (H - 2 * P);
  const d = points
    .map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.pct)}`)
    .join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
      {[0, 50, 100].map((g) => (
        <g key={g}>
          <line
            x1={P}
            x2={W - P}
            y1={y(g)}
            y2={y(g)}
            stroke="#e9e6dd"
            strokeDasharray="3 4"
          />
          <text x={2} y={y(g) + 4} fontSize="11" fill="#a9a597">
            {g}%
          </text>
        </g>
      ))}
      <path
        d={d}
        fill="none"
        stroke="#0e5a4f"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {points.map((p, i) => (
        <g key={i}>
          <circle
            cx={x(i)}
            cy={y(p.pct)}
            r="4.5"
            fill="#fff"
            stroke="#0e5a4f"
            strokeWidth="2.5"
          >
            <title>{`${p.title}: ${p.pct}%`}</title>
          </circle>
          <text
            x={x(i)}
            y={y(p.pct) - 11}
            fontSize="11"
            textAnchor="middle"
            fill="#43443b"
          >
            {p.pct}%
          </text>
          <text
            x={x(i)}
            y={H - 6}
            fontSize="11"
            textAnchor="middle"
            fill="#a9a597"
          >
            P{i + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}

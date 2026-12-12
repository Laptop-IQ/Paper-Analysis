"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Shell, Card } from "../../components/ui";
import ListenButton from "../../components/ListenButton";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700";
const HIST = "solveHistory";
const svgSrc = (svg) =>
  "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);

/* ---------- small inline icons ---------- */
const P = {
  upload: "M12 16V4m0 0L7 9m5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3",
  camera:
    "M4 8a2 2 0 0 1 2-2h1.5l1-1.5h7L16.5 6H18a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Zm8 8.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z",
  rotate: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7",
  bolt: "M13 3 5 13h6l-1 8 8-10h-6l1-8Z",
  book: "M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Zm0 13a3 3 0 0 1 3-3h10",
  steps: "M5 6h14M5 12h14M5 18h9",
  brain:
    "M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a2 2 0 0 0-3-1Zm6 0a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1",
  warn: "M12 4 3 20h18L12 4Zm0 6v5m0 3v.01",
  bulb: "M9 18h6m-5 3h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z",
  list: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  x: "M6 6l12 12M18 6 6 18",
  check: "m5 12 5 5 9-10",
  flip: "M4 8h13l-3-3m3 11H4l3 3",
  trash:
    "M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3",
  crop: "M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14",
  undo: "M4 9h10a6 6 0 0 1 0 12H8M4 9l4-4M4 9l4 4",
};
const Ico = ({ n, className = "h-5 w-5" }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d={P[n]} />
  </svg>
);

/* ---------- image helpers ---------- */
async function prepare(blob, rot = 0, max = 2000, q = 0.85) {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k),
    h = Math.round(bmp.height * k);
  const turn = rot % 180 !== 0;
  const c = document.createElement("canvas");
  c.width = turn ? h : w;
  c.height = turn ? w : h;
  const x = c.getContext("2d");
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
  x.translate(c.width / 2, c.height / 2);
  x.rotate((rot * Math.PI) / 180);
  x.drawImage(bmp, -w / 2, -h / 2, w, h);
  bmp.close?.();
  return c.toDataURL("image/jpeg", q);
}
const thumbOf = async (dataUrl) =>
  prepare(await (await fetch(dataUrl)).blob(), 0, 140, 0.6);

/* ---------- live camera (desktop); phones use the native camera app ---------- */
function CameraModal({ onClose, onShot, onFallback }) {
  const vid = useRef(null),
    stream = useRef(null);
  const [facing, setFacing] = useState("environment");
  const [err, setErr] = useState("");
  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        stream.current?.getTracks().forEach((t) => t.stop());
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1920 } },
          audio: false,
        });
        if (dead) return s.getTracks().forEach((t) => t.stop());
        stream.current = s;
        if (vid.current) {
          vid.current.srcObject = s;
          vid.current.play?.();
        }
      } catch {
        setErr(
          "Camera is blocked or not available. Allow camera access in the address bar, or pick a photo instead.",
        );
      }
    })();
    return () => {
      dead = true;
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, [facing]);
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const shoot = () => {
    const v = vid.current;
    if (!v?.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d").drawImage(v, 0, 0);
    c.toBlob((b) => b && onShot(b), "image/jpeg", 0.92);
  };
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Take a photo of the question"
      className="fixed inset-0 z-50 grid place-items-center bg-stone-950/80 p-4"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-stone-900 shadow-2xl">
        <div className="relative aspect-[4/3] bg-black">
          <video
            ref={vid}
            playsInline
            muted
            className="h-full w-full object-contain"
          />
          {err && (
            <div className="absolute inset-0 grid place-content-center gap-3 p-6 text-center text-sm text-stone-200">
              <p>{err}</p>
              <button
                onClick={onFallback}
                className={`mx-auto rounded-lg bg-white px-4 py-2 font-semibold text-stone-900 ${FOCUS}`}
              >
                Choose a photo
              </button>
            </div>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 p-4">
          <button
            onClick={onClose}
            className={`rounded-lg px-4 py-2 text-sm font-medium text-stone-300 hover:bg-white/10 ${FOCUS}`}
          >
            Cancel
          </button>
          <button
            onClick={shoot}
            disabled={!!err}
            aria-label="Capture photo"
            className={`grid h-14 w-14 place-items-center rounded-full bg-white ring-4 ring-white/30 transition active:scale-95 disabled:opacity-40 ${FOCUS}`}
          >
            <span className="h-10 w-10 rounded-full border-2 border-stone-900" />
          </button>
          <button
            onClick={() =>
              setFacing((f) => (f === "environment" ? "user" : "environment"))
            }
            aria-label="Switch camera"
            className={`rounded-lg p-2.5 text-stone-300 hover:bg-white/10 ${FOCUS}`}
          >
            <Ico n="flip" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- crop tool: fractions of the image, works with mouse and touch ---------- */
const HANDLES = [
  ["nw", 0, 0],
  ["n", 50, 0],
  ["ne", 100, 0],
  ["e", 100, 50],
  ["se", 100, 100],
  ["s", 50, 100],
  ["sw", 0, 100],
  ["w", 0, 50],
];
const CURSOR = {
  nw: "nwse-resize",
  se: "nwse-resize",
  ne: "nesw-resize",
  sw: "nesw-resize",
  n: "ns-resize",
  s: "ns-resize",
  e: "ew-resize",
  w: "ew-resize",
};
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

function Cropper({ src, onApply, onCancel }) {
  const img = useRef(null),
    drag = useRef(null);
  const [r, setR] = useState({ x: 0.04, y: 0.04, w: 0.92, h: 0.92 });
  const down = (e, mode) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { mode, sx: e.clientX, sy: e.clientY, r: { ...r } };
  };
  const move = (e) => {
    const d = drag.current,
      el = img.current;
    if (!d || !el) return;
    const W = el.clientWidth,
      H = el.clientHeight;
    const dx = (e.clientX - d.sx) / W,
      dy = (e.clientY - d.sy) / H;
    let { x, y, w, h } = d.r;
    if (d.mode === "move") {
      x = clamp(x + dx, 0, 1 - w);
      y = clamp(y + dy, 0, 1 - h);
    } else {
      const mw = 44 / W,
        mh = 44 / H;
      if (d.mode.includes("w")) {
        const nx = clamp(x + dx, 0, x + w - mw);
        w = x + w - nx;
        x = nx;
      }
      if (d.mode.includes("e")) w = clamp(w + dx, mw, 1 - x);
      if (d.mode.includes("n")) {
        const ny = clamp(y + dy, 0, y + h - mh);
        h = y + h - ny;
        y = ny;
      }
      if (d.mode.includes("s")) h = clamp(h + dy, mh, 1 - y);
    }
    setR({ x, y, w, h });
  };
  const up = () => {
    drag.current = null;
  };
  const apply = () => {
    const el = img.current;
    const nw = el.naturalWidth,
      nh = el.naturalHeight;
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(r.w * nw));
    c.height = Math.max(1, Math.round(r.h * nh));
    c.getContext("2d").drawImage(
      el,
      r.x * nw,
      r.y * nh,
      r.w * nw,
      r.h * nh,
      0,
      0,
      c.width,
      c.height,
    );
    c.toBlob((b) => b && onApply(b), "image/jpeg", 0.92);
  };
  const pct = (v) => `${v * 100}%`;
  return (
    <div>
      <div className="grid place-items-center bg-stone-100 p-3">
        <div className="touch-none select-none p-3">
          <div
            className="relative inline-block"
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={img}
              src={src}
              alt="Drag the box to choose the question"
              draggable={false}
              className="block max-h-[26rem] w-auto max-w-full"
            />
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <div
                className="absolute"
                style={{
                  left: pct(r.x),
                  top: pct(r.y),
                  width: pct(r.w),
                  height: pct(r.h),
                  boxShadow: "0 0 0 9999px rgba(12,10,9,.55)",
                }}
              />
            </div>
            <div
              onPointerDown={(e) => down(e, "move")}
              className="absolute cursor-move border-2 border-white"
              style={{
                left: pct(r.x),
                top: pct(r.y),
                width: pct(r.w),
                height: pct(r.h),
                backgroundImage:
                  "linear-gradient(rgba(255,255,255,.35),rgba(255,255,255,.35)),linear-gradient(rgba(255,255,255,.35),rgba(255,255,255,.35)),linear-gradient(rgba(255,255,255,.35),rgba(255,255,255,.35)),linear-gradient(rgba(255,255,255,.35),rgba(255,255,255,.35))",
                backgroundSize: "1px 100%,1px 100%,100% 1px,100% 1px",
                backgroundPosition: "33.33% 0,66.66% 0,0 33.33%,0 66.66%",
                backgroundRepeat: "no-repeat",
              }}
            >
              {HANDLES.map(([m, lx, ly]) => (
                <span
                  key={m}
                  onPointerDown={(e) => down(e, m)}
                  role="presentation"
                  className="absolute grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center"
                  style={{ left: `${lx}%`, top: `${ly}%`, cursor: CURSOR[m] }}
                >
                  <span className="h-3.5 w-3.5 rounded-sm bg-white shadow ring-2 ring-teal-700" />
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 p-4">
        <button
          onClick={() => setR({ x: 0, y: 0, w: 1, h: 1 })}
          className={`rounded-lg px-3 py-2 text-sm font-medium text-stone-600 underline underline-offset-2 hover:text-stone-900 ${FOCUS}`}
        >
          Select all
        </button>
        <button
          onClick={onCancel}
          className={`ml-auto inline-flex items-center rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 hover:border-teal-700 ${FOCUS}`}
        >
          Cancel
        </button>
        <button
          onClick={apply}
          className={`inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 ${FOCUS}`}
        >
          <Ico n="check" className="h-4 w-4" />
          Apply crop
        </button>
      </div>
    </div>
  );
}

/* ---------- result building blocks ---------- */
const TONES = {
  teal: ["bg-teal-50 text-teal-800", "border-stone-200"],
  ink: ["bg-stone-900 text-white", "border-stone-200"],
  amber: ["bg-amber-100 text-amber-800", "border-amber-300 bg-amber-50/60"],
  rose: ["bg-rose-50 text-rose-700", "border-stone-200"],
  green: ["bg-emerald-50 text-emerald-700", "border-stone-200"],
};
function Section({ icon, title, tone = "teal", aside, children }) {
  const [badge, box] = TONES[tone];
  return (
    <section className={`min-w-0 rounded-xl border bg-white p-4 sm:p-5 ${box}`}>
      <div className="flex items-center gap-2.5">
        <span className={`grid h-8 w-8 place-items-center rounded-lg ${badge}`}>
          <Ico n={icon} className="h-4 w-4" />
        </span>
        <h3 className="font-serif text-lg font-semibold">{title}</h3>
        {aside && (
          <span className="ml-auto text-xs font-medium text-stone-500">
            {aside}
          </span>
        )}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}
const Bullets = ({ items, dot = "bg-teal-600" }) => (
  <ul className="space-y-2">
    {items.map((t, i) => (
      <li key={i} className="flex gap-2.5 text-sm leading-6 text-stone-800">
        <span className={`mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
        {t}
      </li>
    ))}
  </ul>
);
const optIdx = (o) => {
  const s = String(o || "")
    .trim()
    .toUpperCase()
    .replace(/[().]/g, "");
  return /^[A-F]$/.test(s)
    ? s.charCodeAt(0) - 65
    : /^[1-6]$/.test(s)
      ? +s - 1
      : -1;
};

function Visual({ st, onRetry }) {
  const [i, setI] = useState(0);
  useEffect(() => setI(0), [st.slides]);
  if (st.busy)
    return (
      <div aria-busy="true">
        <div className="aspect-[8/5] rounded-xl bg-stone-100 motion-safe:animate-pulse" />
        <p className="mt-2 text-sm text-stone-500">Drawing the concept</p>
      </div>
    );
  if (st.error)
    return (
      <p className="text-sm text-rose-700">
        {st.error}{" "}
        <button
          onClick={onRetry}
          className={`font-semibold underline ${FOCUS}`}
        >
          Retry
        </button>
      </p>
    );
  const s = st.slides?.[i];
  if (!s) return null;
  const n = st.slides.length;
  return (
    <div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={svgSrc(s.svg)}
        alt={s.title || "Concept diagram"}
        className="w-full rounded-xl border border-stone-200 bg-white"
      />
      <div className="mt-3 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {s.title && (
            <p className="text-sm font-semibold text-stone-900">{s.title}</p>
          )}
          {s.narration && (
            <p className="mt-0.5 text-sm leading-6 text-stone-700">
              {s.narration}
            </p>
          )}
        </div>
        {s.narration && <ListenButton text={s.narration} plain />}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div className="flex gap-1.5" role="tablist" aria-label="Slides">
          {st.slides.map((_, k) => (
            <button
              key={k}
              role="tab"
              aria-selected={k === i}
              aria-label={`Slide ${k + 1}`}
              onClick={() => setI(k)}
              className={`h-2 rounded-full transition-all ${k === i ? "w-6 bg-teal-700" : "w-2 bg-stone-300 hover:bg-stone-400"} ${FOCUS}`}
            />
          ))}
        </div>
        <span className="text-xs text-stone-500">
          {i + 1} / {n}
        </span>
        <div className="ml-auto flex gap-2">
          <button
            disabled={i === 0}
            onClick={() => setI(i - 1)}
            className={`rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 ${FOCUS}`}
          >
            Back
          </button>
          <button
            disabled={i >= n - 1}
            onClick={() => setI(i + 1)}
            className={`rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 ${FOCUS}`}
          >
            Next
          </button>
          <button
            onClick={onRetry}
            className={`px-1 text-xs text-stone-500 underline ${FOCUS}`}
          >
            Redraw
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- page ---------- */
export default function Solve() {
  const [file, setFile] = useState(null); // current blob (original or cropped)
  const [orig, setOrig] = useState(null); // the photo as first loaded
  const [crop, setCrop] = useState(false);
  const [rot, setRot] = useState(0);
  const [src, setSrc] = useState(""); // processed data URL
  const [lang, setLang] = useState("hi");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [solved, setSolved] = useState(null);
  const [vis, setVis] = useState({});
  const [cam, setCam] = useState(false);
  const [drag, setDrag] = useState(false);
  const [hist, setHist] = useState([]);
  const [copied, setCopied] = useState(false);
  const [undo, setUndo] = useState(null); // last removed recent items, for the Undo toast
  const undoTimer = useRef(null);
  const abort = useRef(null);
  const [slow, setSlow] = useState(false);
  const pick = useRef(null),
    snap = useRef(null),
    top = useRef(null);

  useEffect(() => {
    try {
      setLang(localStorage.getItem("solveLang") === "en" ? "en" : "hi");
      setHist(JSON.parse(localStorage.getItem(HIST) || "[]"));
    } catch {}
  }, []);
  const changeLang = (l) => {
    setLang(l);
    try {
      localStorage.setItem("solveLang", l);
    } catch {}
  };

  const load = useCallback(async (blob) => {
    if (!blob || !blob.type?.startsWith("image/")) {
      setError("Please choose an image file (JPG, PNG or WebP).");
      return;
    }
    setError("");
    setSolved(null);
    setVis({});
    setRot(0);
    setFile(blob);
    setOrig(blob);
    setCrop(false);
    setCam(false);
  }, []);
  useEffect(() => {
    if (!file) {
      setSrc("");
      return;
    }
    let dead = false;
    prepare(file, rot)
      .then((u) => !dead && setSrc(u))
      .catch(
        () =>
          !dead && setError("Could not open this image. Try another photo."),
      );
    return () => {
      dead = true;
    };
  }, [file, rot]);

  // paste a screenshot / photo from the clipboard
  useEffect(() => {
    const h = (e) => {
      const f = [...(e.clipboardData?.files || [])].find((x) =>
        x.type.startsWith("image/"),
      );
      if (f) load(f);
    };
    window.addEventListener("paste", h);
    return () => window.removeEventListener("paste", h);
  }, [load]);

  const openCamera = () => {
    if (
      window.matchMedia?.("(pointer: coarse)").matches ||
      !navigator.mediaDevices?.getUserMedia
    )
      snap.current?.click();
    else setCam(true);
  };

  const remember = async (s, slides) => {
    try {
      const item = {
        id: Date.now(),
        thumb: src ? await thumbOf(src) : "",
        solved: s,
        slides: slides || null,
      };
      let next = [
        item,
        ...hist.filter((h) => h.solved.question !== s.question),
      ].slice(0, 8);
      for (;;) {
        try {
          localStorage.setItem(HIST, JSON.stringify(next));
          break;
        } catch {
          if (next.length <= 1) {
            next = [];
            break;
          }
          next = next.slice(0, -1);
        }
      }
      setHist(next);
    } catch {}
  };

  // fetch that gives up after `ms` so the page never hangs on "Solving"
  async function post(body, ms) {
    const ac = new AbortController();
    abort.current = ac;
    const timer = setTimeout(() => ac.abort("timeout"), ms);
    try {
      const res = await fetch("/api/solve", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: ac.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(
          data.error || `Server error (${res.status}). Please try again.`,
        );
      return data;
    } catch (e) {
      if (e.name === "AbortError" || ac.signal.aborted)
        throw new Error(
          ac.signal.reason === "timeout"
            ? "This is taking too long. Gemini may be busy or the quota is over. Wait a minute and try again."
            : "Cancelled.",
        );
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }

  async function drawVisual(s, l = lang) {
    setVis({ busy: true });
    try {
      const data = await post({ stage: "visual", solved: s, lang: l }, 80000);
      setVis({ slides: data.slides });
      setHist((h) => {
        const next = h.map((x) =>
          x.solved.question === s.question ? { ...x, slides: data.slides } : x,
        );
        try {
          localStorage.setItem(HIST, JSON.stringify(next));
        } catch {}
        return next;
      });
    } catch (e) {
      setVis({ error: e.message });
    }
  }

  async function solve(l = lang) {
    if (!src || busy) return;
    setBusy(true);
    setError("");
    setStep(0);
    setSlow(false);
    const t = setInterval(() => setStep((x) => Math.min(x + 1, 2)), 6000);
    const t2 = setTimeout(() => setSlow(true), 25000);
    try {
      const data = await post({ image: src, lang: l }, 85000);
      setSolved(data.solved);
      setVis({});
      await remember(data.solved);
      setTimeout(
        () =>
          top.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
        50,
      );
    } catch (e) {
      setError(e.message);
    } finally {
      clearInterval(t);
      clearTimeout(t2);
      setBusy(false);
      setSlow(false);
    }
  }

  const persist = (next) => {
    try {
      localStorage.setItem(HIST, JSON.stringify(next));
    } catch {}
  };
  const removeItems = (ids) => {
    const gone = hist
      .map((item, idx) => ({ item, idx }))
      .filter((x) => ids.includes(x.item.id));
    if (!gone.length) return;
    const next = hist.filter((h) => !ids.includes(h.id));
    setHist(next);
    persist(next);
    setUndo(gone);
    clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setUndo(null), 6000);
  };
  const undoRemove = () => {
    if (!undo) return;
    const next = [...hist];
    [...undo]
      .sort((a, b) => a.idx - b.idx)
      .forEach((x) => next.splice(Math.min(x.idx, next.length), 0, x.item));
    setHist(next);
    persist(next);
    setUndo(null);
    clearTimeout(undoTimer.current);
  };
  useEffect(() => () => clearTimeout(undoTimer.current), []);

  const reset = () => {
    setCrop(false);
    setOrig(null);
    setFile(null);
    setSrc("");
    setSolved(null);
    setVis({});
    setError("");
    setRot(0);
  };
  const open = (h) => {
    setFile(null);
    setSrc("");
    setSolved(h.solved);
    setVis(h.slides ? { slides: h.slides } : {});
    setError("");
    setTimeout(() => top.current?.scrollIntoView({ behavior: "smooth" }), 50);
  };

  const copyText = async () => {
    const s = solved;
    const t = [
      `Q: ${s.question}`,
      `Answer: ${s.answer.option} ${s.answer.value}`.trim(),
      "",
      "Steps:",
      ...s.steps.map(
        (x, i) => `${i + 1}. ${x.title ? x.title + ": " : ""}${x.work}`,
      ),
      "",
      `Shortcut: ${s.shortcut.title}`,
      ...s.shortcut.steps.map((x) => `- ${x}`),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(t);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  const STEPS = ["Reading the photo", "Solving it", "Finding shortcuts"];
  const btnP = `inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;
  const btnS = `inline-flex items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 hover:border-teal-700 hover:text-teal-800 ${FOCUS}`;

  const Lang = (
    <div
      className="inline-flex rounded-lg bg-stone-100 p-0.5 text-xs font-semibold"
      role="group"
      aria-label="Solution language"
    >
      {[
        ["en", "English"],
        ["hi", "हिन्दी"],
      ].map(([k, label]) => (
        <button
          key={k}
          onClick={() => {
            if (k !== lang) {
              changeLang(k);
              if (solved && src) solve(k);
            }
          }}
          aria-pressed={lang === k}
          className={`rounded-md px-3 py-1.5 ${lang === k ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"} ${FOCUS}`}
        >
          {label}
        </button>
      ))}
    </div>
  );

  const ci = solved
    ? optIdx(solved.answer.option) >= 0
      ? optIdx(solved.answer.option)
      : optIdx(solved.optionsReview.find((o) => o.correct)?.option)
    : -1;

  return (
    <Shell>
      <div ref={top} className="scroll-mt-20" />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-3xl font-semibold tracking-tight">
          Solve a question
        </h1>
        <div className="ml-auto">{Lang}</div>
      </div>

      <input
        ref={pick}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          load(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={snap}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          load(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {cam && (
        <CameraModal
          onClose={() => setCam(false)}
          onShot={load}
          onFallback={() => {
            setCam(false);
            pick.current?.click();
          }}
        />
      )}

      {/* ---------- input ---------- */}
      {!solved && (
        <div className="mx-auto max-w-3xl">
          {!src ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                load(e.dataTransfer.files?.[0]);
              }}
              className={`rounded-2xl border-2 border-dashed p-8 text-center transition sm:p-14 ${drag ? "border-teal-600 bg-teal-50" : "border-stone-300 bg-white"}`}
            >
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-teal-50 text-teal-700">
                <Ico n="upload" className="h-7 w-7" />
              </span>
              <p className="mt-4 font-serif text-xl font-semibold">
                Drop a photo of the question
              </p>
              <p className="mt-1 text-sm text-stone-500">
                JPG, PNG or WebP. You can also paste with Ctrl+V.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button onClick={() => pick.current?.click()} className={btnP}>
                  <Ico n="upload" className="h-4 w-4" />
                  Upload photo
                </button>
                <button onClick={openCamera} className={btnS}>
                  <Ico n="camera" className="h-4 w-4" />
                  Use camera
                </button>
              </div>
            </div>
          ) : (
            <Card className="overflow-hidden">
              {crop ? (
                <Cropper
                  src={src}
                  onCancel={() => setCrop(false)}
                  onApply={(b) => {
                    setRot(0);
                    setFile(b);
                    setCrop(false);
                  }}
                />
              ) : (
                <>
                  <div className="grid place-items-center bg-stone-100 p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt="Your question"
                      className="max-h-[28rem] w-auto max-w-full rounded-md shadow-sm"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 p-4">
                    <button
                      onClick={() => setCrop(true)}
                      className={btnS}
                      disabled={busy}
                    >
                      <Ico n="crop" className="h-4 w-4" />
                      Crop
                    </button>
                    <button
                      onClick={() => setRot((r) => (r + 90) % 360)}
                      className={btnS}
                      disabled={busy}
                    >
                      <Ico n="rotate" className="h-4 w-4" />
                      Rotate
                    </button>
                    {orig && file !== orig && (
                      <button
                        onClick={() => {
                          setFile(orig);
                          setRot(0);
                        }}
                        className={btnS}
                        disabled={busy}
                      >
                        <Ico n="undo" className="h-4 w-4" />
                        Original
                      </button>
                    )}
                    <button onClick={reset} className={btnS} disabled={busy}>
                      <Ico n="x" className="h-4 w-4" />
                      Remove
                    </button>
                    <button
                      onClick={() => solve()}
                      disabled={busy}
                      className={`${btnP} ml-auto min-w-40`}
                    >
                      {busy ? "Solving" : "Solve this question"}
                    </button>
                  </div>
                </>
              )}
              {busy && (
                <ol
                  className="flex flex-wrap gap-x-6 gap-y-1 border-t border-stone-200 px-4 py-3 text-sm"
                  aria-live="polite"
                >
                  {STEPS.map((s, i) => (
                    <li
                      key={s}
                      className={`flex items-center gap-2 ${i <= step ? "text-stone-900" : "text-stone-400"}`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${i < step ? "bg-emerald-600" : i === step ? "bg-teal-600 motion-safe:animate-pulse" : "bg-stone-300"}`}
                      />
                      {s}
                    </li>
                  ))}
                  <li className="ml-auto flex items-center gap-3 text-xs text-stone-500">
                    {slow && <span>Taking longer than usual</span>}
                    <button
                      onClick={() => abort.current?.abort("user")}
                      className={`font-semibold text-stone-700 underline underline-offset-2 hover:text-rose-700 ${FOCUS}`}
                    >
                      Cancel
                    </button>
                  </li>
                </ol>
              )}
            </Card>
          )}
          {error && (
            <p
              role="alert"
              className="mt-4 rounded-lg border-l-4 border-rose-500 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              {error}
            </p>
          )}

          {hist.length > 0 && !busy && (
            <div className="mt-8">
              <div className="flex items-baseline">
                <h2 className="text-sm font-semibold text-stone-800">Recent</h2>
                <button
                  onClick={() => removeItems(hist.map((h) => h.id))}
                  className={`ml-auto text-xs text-stone-500 underline underline-offset-2 hover:text-rose-700 ${FOCUS}`}
                >
                  Clear all
                </button>
              </div>
              <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {hist.map((h) => (
                  <li key={h.id} className="group relative min-w-0">
                    <button
                      onClick={() => open(h)}
                      className={`flex w-full items-center gap-3 rounded-xl border border-stone-200 bg-white p-2 pr-12 text-left transition hover:border-teal-600 hover:shadow-sm ${FOCUS}`}
                    >
                      {h.thumb ? (
                        /* eslint-disable-next-line @next/next/no-img-element */ <img
                          src={h.thumb}
                          alt=""
                          className="h-12 w-12 shrink-0 rounded-md object-cover"
                        />
                      ) : (
                        <span className="h-12 w-12 shrink-0 rounded-md bg-stone-100" />
                      )}
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">
                          {h.solved.question}
                        </span>
                        <span className="block truncate text-xs text-stone-500">
                          {h.solved.topic}
                          {h.solved.answer.value
                            ? ` · ${h.solved.answer.value}`
                            : ""}
                        </span>
                      </span>
                    </button>
                    <button
                      onClick={() => removeItems([h.id])}
                      aria-label={`Delete: ${h.solved.question.slice(0, 40)}`}
                      title="Delete"
                      className={`absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg bg-white/90 text-stone-400 shadow-sm ring-1 ring-stone-200 transition hover:bg-rose-50 hover:text-rose-600 hover:ring-rose-200 focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100 ${FOCUS}`}
                    >
                      <Ico n="trash" className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* ---------- solution ---------- */}
      {solved && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
          <aside className="min-w-0 space-y-4 lg:sticky lg:top-20 lg:self-start">
            {src && (
              <Card className="overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt="Your question"
                  className="max-h-60 w-full bg-stone-100 object-contain"
                />
              </Card>
            )}
            <Card className="p-4">
              <h2 className="text-sm font-semibold text-stone-800">Question</h2>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-stone-800 [overflow-wrap:anywhere]">
                {solved.question}
              </p>
              {solved.options.length > 0 && (
                <ol className="mt-3 space-y-1.5">
                  {solved.options.map((o, i) => (
                    <li
                      key={i}
                      className={`flex gap-2.5 rounded-lg px-2.5 py-2 text-sm ${i === ci ? "bg-emerald-50 text-emerald-900 ring-1 ring-inset ring-emerald-600/40" : "bg-stone-50 text-stone-700"}`}
                    >
                      <span
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded text-xs font-semibold ${i === ci ? "bg-emerald-600 text-white" : "bg-white text-stone-500 ring-1 ring-inset ring-stone-300"}`}
                      >
                        {String.fromCharCode(65 + i)}
                      </span>
                      <span className="min-w-0">{o}</span>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
            <button onClick={reset} className={`${btnS} w-full`}>
              <Ico n="camera" className="h-4 w-4" />
              Solve another question
            </button>
          </aside>

          <div className="min-w-0 space-y-4 [overflow-wrap:anywhere]">
            {/* answer */}
            <div className="rounded-xl bg-teal-950 p-5 text-white sm:p-6">
              <p className="text-xs text-teal-100/70">Answer</p>
              <p className="mt-1 font-serif text-3xl font-semibold leading-tight sm:text-4xl">
                {solved.answer.option
                  ? `Option ${solved.answer.option.toString().replace(/[().]/g, "")}`
                  : solved.answer.value}
              </p>
              {solved.answer.option && solved.answer.value && (
                <p className="mt-1 text-lg text-emerald-300">
                  {solved.answer.value}
                </p>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-medium">
                {[
                  solved.subject,
                  solved.topic,
                  solved.difficulty,
                  solved.seconds ? `about ${solved.seconds}s` : "",
                ]
                  .filter(Boolean)
                  .map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-white/10 px-3 py-1 text-teal-50"
                    >
                      {t}
                    </span>
                  ))}
                <button
                  onClick={copyText}
                  className={`ml-auto text-teal-100/80 underline underline-offset-2 hover:text-white ${FOCUS.replace("teal-700", "white")}`}
                >
                  {copied ? "Copied" : "Copy solution"}
                </button>
              </div>
            </div>
            {(solved.confidence === "low" || solved.note) && (
              <p className="rounded-lg border-l-4 border-amber-500 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
                {solved.confidence === "low"
                  ? "Check this with your answer key. "
                  : ""}
                {solved.note}
              </p>
            )}
            {busy && (
              <p className="text-sm text-stone-500" aria-live="polite">
                Solving again in {lang === "hi" ? "Hindi" : "English"}
              </p>
            )}

            <Section icon="book" title="Concept" tone="teal">
              {solved.concept.title && (
                <p className="text-sm font-semibold text-stone-900">
                  {solved.concept.title}
                </p>
              )}
              <p className="mt-0.5 text-sm leading-6 text-stone-700">
                {solved.concept.summary}
              </p>
              {solved.concept.formulas.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {solved.concept.formulas.map((f) => (
                    <code
                      key={f}
                      className="max-w-full rounded-md bg-teal-50 px-2.5 py-1 font-mono text-[13px] text-teal-900 [overflow-wrap:anywhere] ring-1 ring-inset ring-teal-700/15"
                    >
                      {f}
                    </code>
                  ))}
                </div>
              )}
            </Section>

            <Section
              icon="steps"
              title="Step-by-step solution"
              tone="ink"
              aside={`${solved.steps.length} steps`}
            >
              <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-[13px] before:top-2 before:w-px before:bg-stone-200">
                {solved.steps.map((s, i) => (
                  <li key={i} className="relative flex gap-3.5">
                    <span className="relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-stone-900 text-xs font-semibold text-white">
                      {i + 1}
                    </span>
                    <div className="min-w-0 pt-0.5">
                      {s.title && (
                        <p className="text-sm font-semibold text-stone-900">
                          {s.title}
                        </p>
                      )}
                      <p className="whitespace-pre-line text-sm leading-6 text-stone-700 [overflow-wrap:anywhere]">
                        {s.work}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </Section>

            {(solved.shortcut.steps.length > 0 || solved.shortcut.title) && (
              <Section
                icon="bolt"
                title="Shortcut"
                tone="amber"
                aside={solved.shortcut.saves}
              >
                {solved.shortcut.title && (
                  <p className="text-sm font-semibold text-stone-900">
                    {solved.shortcut.title}
                  </p>
                )}
                {solved.shortcut.steps.length > 0 && (
                  <ol className="mt-2 space-y-2">
                    {solved.shortcut.steps.map((t, i) => (
                      <li
                        key={i}
                        className="flex gap-2.5 text-sm leading-6 text-stone-800"
                      >
                        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded bg-amber-500 text-xs font-bold text-white">
                          {i + 1}
                        </span>
                        {t}
                      </li>
                    ))}
                  </ol>
                )}
              </Section>
            )}

            <Section icon="eye" title="Visual concept" tone="teal">
              {vis.busy || vis.error || vis.slides ? (
                <Visual st={vis} onRetry={() => drawVisual(solved)} />
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => drawVisual(solved)}
                    className={`inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 hover:border-teal-700 hover:text-teal-800 ${FOCUS}`}
                  >
                    <Ico n="eye" className="h-4 w-4" />
                    Draw visual concept
                  </button>
                  <span className="text-xs text-stone-500">
                    Only when you need it
                  </span>
                </div>
              )}
            </Section>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {solved.tricks.length > 0 && (
                <Section icon="brain" title="Memory trick" tone="teal">
                  <Bullets items={solved.tricks} />
                </Section>
              )}
              {solved.traps.length > 0 && (
                <Section icon="warn" title="Common traps" tone="rose">
                  <Bullets items={solved.traps} dot="bg-rose-500" />
                </Section>
              )}
            </div>
            {solved.tips.length > 0 && (
              <Section icon="bulb" title="Exam tips" tone="green">
                <Bullets items={solved.tips} dot="bg-emerald-600" />
              </Section>
            )}

            {solved.optionsReview.length > 0 && (
              <Section icon="list" title="Every option checked" tone="ink">
                <ul className="divide-y divide-stone-100">
                  {solved.optionsReview.map((o, i) => (
                    <li key={i} className="flex gap-3 py-2.5 text-sm">
                      <span
                        className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${o.correct ? "bg-emerald-600 text-white" : "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200"}`}
                      >
                        {o.correct ? (
                          <Ico n="check" className="h-3.5 w-3.5" />
                        ) : (
                          <Ico n="x" className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <p className="min-w-0 leading-6 text-stone-700">
                        <span className="font-semibold text-stone-900">
                          {o.option}
                        </span>{" "}
                        {o.why}
                      </p>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {solved.revise.length > 0 && (
              <Section icon="link" title="Revise next" tone="teal">
                <Bullets items={solved.revise} />
              </Section>
            )}
          </div>
        </div>
      )}
      {undo && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-4 rounded-xl bg-stone-900 py-2.5 pl-4 pr-2.5 text-sm text-white shadow-xl"
        >
          <span>
            {undo.length > 1
              ? `${undo.length} items removed`
              : "Removed from recent"}
          </span>
          <button
            onClick={undoRemove}
            className="rounded-lg bg-white/15 px-3 py-1 font-semibold hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Undo
          </button>
        </div>
      )}
    </Shell>
  );
}

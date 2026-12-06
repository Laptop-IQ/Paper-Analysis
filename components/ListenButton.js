"use client";
import { useEffect, useRef, useState } from "react";
import { Icon, Eq } from "./Icons";

// Question + options ko awaaz me padh kar sunata hai (browser ka built-in text-to-speech, free).
// Natural lagne ke liye: sabse achhi (Natural / Neural / Google / Enhanced) voice khud chunta hai,
// aur aap dropdown se apni pasand ki voice bhi chun sakte ho.
const hasHi = (t) => /[\u0900-\u097F]/.test(t);
const RATES = [0.8, 0.95, 1.15];
const RATE_KEY = "ttsRate";
const voiceKey = (l) => `ttsVoice-${l}`;
const ENGINE_KEY = "ttsEngine"; // "ai" (human-like) | "device"
const AI_VOICES = {
  hi: [["hi-IN-SwaraNeural", "Swara (female)"], ["hi-IN-MadhurNeural", "Madhur (male)"]],
  en: [["en-IN-NeerjaNeural", "Neerja (female, Indian English)"], ["en-IN-PrabhatNeural", "Prabhat (male, Indian English)"]],
};
const aiKey = (l) => `aiVoice-${l}`;
const aiCache = new Map(); // "voice|text" -> Promise<blob url>
const fetchTts = async (text, voice) => {
  const r = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, voice }) });
  if (!r.ok) {
    const d = await r.json().catch(() => ({}));
    throw new Error(d.error || `tts ${r.status}`);
  }
  return URL.createObjectURL(await r.blob());
};
const aiAudio = (text, voice) => {
  const k = voice + "|" + text;
  if (!aiCache.has(k)) {
    // ek baar apne-aap dobara koshish (temporary network/service error ke liye)
    const p = fetchTts(text, voice).catch(() => new Promise((r) => setTimeout(r, 600)).then(() => fetchTts(text, voice)));
    p.catch(() => aiCache.delete(k));
    aiCache.set(k, p);
  }
  return aiCache.get(k);
};
// Same language ke paas-paas tukde ek saath bhejo. Pehla tukda chhota (audio jaldi shuru ho),
// baaki bade (kam requests, beech me gap nahi).
const groupParts = (parts, max = 450, first = 170) => {
  const out = [];
  parts.forEach((p) => {
    const last = out[out.length - 1];
    const cap = out.length === 1 ? first : max;
    if (last && last.lang === p.lang && last.t.length + p.t.length + 1 <= cap) last.t += " " + p.t;
    else out.push({ ...p });
  });
  return out;
};
// AI voice: agar text me kahin bhi Hindi hai to poora ek hi (Hindi) voice me padho. Hindi neural voice
// English words bhi theek bolti hai, aur voice/language badalne se jo naya request + 4-5 sec ka gap aata tha wo nahi aata.
const oneVoice = (parts) => (parts.some((p) => p.lang === "hi") ? parts.map((p) => ({ ...p, lang: "hi" })) : parts);

// Settings (voice, engine, speed) sab cards me same: localStorage + event se sync.
const DEFAULTS = { rate: 0.95, engine: "ai", pref: { hi: "", en: "" }, aiPref: { hi: AI_VOICES.hi[0][0], en: AI_VOICES.en[0][0] } };
const readSettings = () => {
  try {
    const g = (k) => localStorage.getItem(k) || "";
    const r = parseFloat(g(RATE_KEY));
    return {
      rate: RATES.includes(r) ? r : DEFAULTS.rate,
      engine: g(ENGINE_KEY) === "device" ? "device" : "ai",
      pref: { hi: g(voiceKey("hi")), en: g(voiceKey("en")) },
      aiPref: { hi: g(aiKey("hi")) || DEFAULTS.aiPref.hi, en: g(aiKey("en")) || DEFAULTS.aiPref.en },
    };
  } catch { return DEFAULTS; }
};
function useTts() {
  const [s, setS] = useState(DEFAULTS);
  useEffect(() => {
    const load = () => setS(readSettings());
    load();
    window.addEventListener("tts-settings", load);
    window.addEventListener("storage", load);
    return () => { window.removeEventListener("tts-settings", load); window.removeEventListener("storage", load); };
  }, []);
  const save = (kv) => {
    try { Object.entries(kv).forEach(([k, v]) => localStorage.setItem(k, String(v))); } catch {}
    window.dispatchEvent(new Event("tts-settings"));
  };
  return { ...s, save };
}

let ticket = 0;
let active = null; // { owner, stop }: jo card abhi bol raha hai. Ek time par sirf ek audio chalta hai.

// Voice ka quality score: neural/natural voices robotic nahi lagti.
const score = (v) => {
  const n = v.name.toLowerCase();
  let s = 0;
  if (/natural/.test(n)) s += 100;
  if (/neural|wavenet|studio/.test(n)) s += 90;
  if (/premium|enhanced/.test(n)) s += 80;
  if (/google/.test(n)) s += 60;
  if (/online/.test(n)) s += 40;
  if (!v.localService) s += 20;
  if (/espeak|compact/.test(n)) s -= 80;
  return s;
};
const voicesFor = (all, lang) =>
  all.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(lang)).sort((a, b) => score(b) - score(a));

// Letters wali series (VZAAPVPZ) ko ek-ek letter, comma ke saath (rhythm ke liye); "_" ko "blank".
const clean = (t, hi) =>
  t
    .replace(/_+/g, hi ? ", खाली, " : ", blank, ")
    .replace(/\b[A-Z]{2,}\b/g, (m) => m.split("").join(", "))
    .replace(/\s+/g, " ")
    .trim();

// Poore sentences ek saath (beech me atkna kam), bahut lambe ho to hi todo.
// List number ("1. text") aur decimal ("3.5") par sentence nahi tootna chahiye, warna "1." akela tukda ban jata hai.
const DOT = "\u0001";
const pieces = (text) =>
  (text
    .replace(/(^|\n)\s*\(?(\d{1,2})[.)]\s+/g, "$1$2, ")
    .replace(/(\d)\.(?=\d)/g, "$1" + DOT)
    .match(/[^.!?।\n]+[.!?।]?/g) || [])
    .flatMap((s) => (s.length > 200 ? s.match(/.{1,200}(\s|$)/g) || [s] : [s]))
    .map((s) => s.replaceAll(DOT, ".").trim())
    .filter(Boolean);

// Explanation me markdown (**, #, bullets) aur symbols ko bolne layak banao.
const stripMd = (t) =>
  t
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[*_`#>]+/g, " ")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/→|=>/g, " gives ")
    .replace(/\s*=\s*/g, " equals ")
    .replace(/[ \t]+/g, " "); // newline rakho: pieces() list ke "1." markers pehchanne ke liye inhi par depend karta hai

// Sirf number/symbol wala tukda apni language nahi rakhta: agle (ya pichle) tukde ki language le leta hai.
const langOf = (p) => (hasHi(p) ? "hi" : /[A-Za-z]/.test(p) ? "en" : "inherit");
const settle = (out) => {
  for (let i = out.length - 1; i >= 0; i--) {
    if (out[i].lang !== "inherit") continue;
    const nb = out.slice(i + 1).find((x) => x.lang !== "inherit") || out.slice(0, i).reverse().find((x) => x.lang !== "inherit");
    out[i].lang = nb ? nb.lang : "en";
  }
  return out;
};

function script({ text, opts, correct, reveal, plain }) {
  if (plain) {
    return settle(pieces(stripMd(text)).map((p) => ({ t: clean(p, hasHi(p)), lang: langOf(p) })));
  }
  const hi = hasHi(text) || (opts || []).some(hasHi);
  const out = [];
  const add = (prefix, t) =>
    pieces(t).forEach((p, i) => {
      const h = hasHi(p);
      const lang = h || (i === 0 && !!prefix && hasHi(prefix)) ? "hi" : langOf(p);
      out.push({ t: (i === 0 && prefix ? prefix + " " : "") + clean(p, h), lang });
    });
  add(hi ? "प्रश्न।" : "Question.", text);
  (opts || []).forEach((o, i) => add(hi ? `विकल्प ${i + 1}।` : `Option ${i + 1}.`, String(o)));
  if (reveal && correct)
    add(hi ? `सही उत्तर विकल्प ${correct} है।` : `The correct answer is option ${correct}.`, String(opts?.[correct - 1] || ""));
  return settle(out);
}

export default function ListenButton({ text, opts, correct, reveal, plain }) {
  const [on, setOn] = useState(false);
  const [voices, setVoices] = useState([]);
  const [menu, setMenu] = useState(false);
  const { rate, engine, pref, aiPref, save } = useTts();
  const [loading, setLoading] = useState(false);
  const cur = useRef(null); // chalti hui audio { audio, done }
  const [note, setNote] = useState("");
  const mine = useRef(0);
  const me = useRef({}); // is card ki pehchaan
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const box = useRef(null);

  useEffect(() => {
    if (!menu) return;
    const off = (e) => { if (box.current && !box.current.contains(e.target)) setMenu(false); };
    const esc = (e) => { if (e.key === "Escape") setMenu(false); };
    document.addEventListener("mousedown", off);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("keydown", esc); };
  }, [menu]);

  useEffect(() => {
    if (!supported) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener?.("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", load);
      if (mine.current && mine.current === ticket) window.speechSynthesis.cancel();
    };
  }, [supported]);

  useEffect(() => { if (mine.current && mine.current === ticket) stop(); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!supported) return null;

  const pick = (lang, p = pref) => {
    const list = voicesFor(window.speechSynthesis.getVoices(), lang);
    return list.find((v) => v.voiceURI === p[lang]) || list[0] || null;
  };

  const stopAudio = () => {
    const c = cur.current;
    cur.current = null;
    if (c) { c.audio.pause(); c.done(); }
  };
  const stop = () => {
    ticket++;
    window.speechSynthesis.cancel();
    stopAudio();
    setOn(false);
    setLoading(false);
    if (active?.owner === me.current) active = null;
  };

  // Audio element pehle se load (preload) hota hai, isliye tukde ke beech lagbhag koi gap nahi.
  const loadEl = (url) =>
    new Promise((res) => {
      const a = new Audio();
      a.preload = "auto";
      const t = setTimeout(() => res(a), 4000);
      const ok = () => { clearTimeout(t); res(a); };
      a.addEventListener("canplaythrough", ok, { once: true });
      a.addEventListener("error", ok, { once: true });
      a.src = url;
      a.load();
    });
  const playEl = (audio, r) =>
    new Promise((done) => {
      audio.playbackRate = r;
      cur.current = { audio, done };
      audio.onended = () => { cur.current = null; done(); };
      audio.onerror = () => { cur.current = null; done(new Error("audio")); };
      audio.play().catch(() => { cur.current = null; done(new Error("blocked")); });
    }).then((e) => { if (e instanceof Error) throw e; });

  // Device (browser) voice
  const speakDevice = (parts, id, r, p) => {
    let warned = false;
    const next = (i) => {
      if (id !== ticket) return;
      if (i >= parts.length) { setOn(false); return; }
      const u = new SpeechSynthesisUtterance(parts[i].t);
      u.lang = parts[i].lang === "hi" ? "hi-IN" : "en-IN";
      const v = pick(parts[i].lang, p);
      if (v) { u.voice = v; u.lang = v.lang; }
      else if (parts[i].lang === "hi" && !warned) { warned = true; setNote((n) => (n ? n + " " : "") + "Hindi voice is not installed on this device either."); }
      u.rate = r;
      u.pitch = 1;
      u.onend = () => next(i + 1);
      u.onerror = () => { if (id === ticket) setOn(false); };
      window.speechSynthesis.speak(u);
    };
    next(0);
  };

  const play = async (r = rate, p = pref, eng = engine, ap = aiPref) => {
    if (active && active.owner !== me.current) active.stop(); // doosre card ka audio band
    window.speechSynthesis.cancel();
    stopAudio();
    const id = ++ticket;
    active = { owner: me.current, stop };
    mine.current = id;
    setNote("");
    setOn(true);
    const parts = script({ text, opts, correct, reveal, plain });
    if (eng === "device") return speakDevice(groupParts(parts, 250, 250), id, r, p);
    // Human-like AI voice: agle 3 tukde ek saath (parallel) mangwao aur audio element pehle se load rakho.
    const groups = groupParts(oneVoice(parts));
    const urls = [];
    const els = [];
    const ensure = (i) => {
      if (i < groups.length && !urls[i]) {
        urls[i] = aiAudio(groups[i].t, ap[groups[i].lang]);
        urls[i].catch(() => {});
      }
      return urls[i];
    };
    const prep = (i) => {
      if (!els[i]) { els[i] = ensure(i).then(loadEl); els[i].catch(() => {}); }
      return els[i];
    };
    ensure(0); // pehle sirf pehla tukda (service par ek saath bahut requests na jayein)
    setLoading(true);
    for (let i = 0; i < groups.length; i++) {
      try {
        const audio = await prep(i);
        if (id !== ticket) return;
        setLoading(false);
        ensure(i + 1); ensure(i + 2); // agle 2 tukde parallel mangwao
        if (i + 1 < groups.length) prep(i + 1); // agla tukda chalte-chalte load ho jaye
        await playEl(audio, r);
      } catch (e) {
        if (id !== ticket) return;
        setLoading(false);
        const why = e?.message && !/^(audio|blocked)$/.test(e.message) ? ` (${e.message})` : e?.message === "blocked" ? " (browser blocked autoplay: tap Listen again)" : "";
        setNote(`Human voice failed${why}. Trying device voice.`);
        return speakDevice(groups.slice(i), id, r, p); // jahan fail hua wahin se device voice
      }
      if (id !== ticket) return;
    }
    setOn(false);
    if (active?.owner === me.current) active = null;
  };

  const cycle = () => {
    const r = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
    save({ [RATE_KEY]: r });
    if (on) play(r);
  };

  const choose = (lang, uri) => {
    if (engine === "ai") {
      const a = { ...aiPref, [lang]: uri };
      save({ [aiKey(lang)]: uri });
      play(rate, pref, "ai", a);
      return;
    }
    const p = { ...pref, [lang]: uri };
    save({ [voiceKey(lang)]: uri });
    play(rate, p, "device"); // naya voice turant sunao
  };
  const setEng = (e) => {
    save({ [ENGINE_KEY]: e });
    if (on) stop();
  };

  const all = voices.length ? voices : [];
  const sel = "mt-1 w-full rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-stone-700 outline-none focus:border-teal-500";
  const seg = "border-l border-stone-200 text-stone-600 hover:bg-stone-100 hover:text-stone-900";
  return (
    <span ref={box} className="relative inline-flex items-center gap-2">
      <span className="inline-flex items-stretch overflow-hidden rounded-full bg-white text-xs shadow-xs ring-1 ring-inset ring-stone-300/80">
        <button
          type="button"
          onClick={() => (on ? stop() : play())}
          aria-label={on ? "Stop reading" : "Read aloud"}
          aria-pressed={on}
          className={`flex items-center gap-1.5 py-1.5 pl-2.5 pr-3 font-semibold ${on ? "bg-teal-700 text-white hover:bg-teal-800" : "text-teal-800 hover:bg-teal-50"}`}
        >
          {loading ? <Icon.Spinner size={14} className="animate-spin" /> : on ? <Eq /> : <Icon.Volume size={14} />}
          {loading ? "Loading" : on ? "Stop" : "Listen"}
        </button>
        <button type="button" onClick={cycle} aria-label={`Reading speed ${rate}x. Tap to change`} title="Reading speed"
          className={`min-w-[2.6rem] px-2 text-[11px] font-semibold tabular-nums ${seg}`}>
          {rate}×
        </button>
        <button type="button" onClick={() => setMenu((m) => !m)} aria-label="Voice settings" aria-expanded={menu} title="Voice settings"
          className={`px-2 ${seg} ${menu ? "bg-stone-100 text-stone-900" : ""}`}>
          <Icon.Sliders size={14} />
        </button>
      </span>
      {note && (
        <span role="status" className="inline-flex max-w-xs items-start gap-1 text-[11px] leading-snug text-amber-700">
          <Icon.Alert size={12} className="mt-px" />
          {note}
        </span>
      )}
      {menu && (
        <div role="dialog" aria-label="Voice settings" className="rise absolute right-0 top-full z-30 mt-2 w-72 space-y-3 rounded-2xl border border-stone-200 bg-white p-3.5 text-xs shadow-xl ring-1 ring-black/5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">Voice</span>
            <button type="button" onClick={() => setMenu(false)} aria-label="Close" className="rounded-md p-0.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700">
              <Icon.X size={14} />
            </button>
          </div>
          <div className="flex rounded-lg bg-stone-100 p-0.5">
            {[["ai", "Human voice"], ["device", "Device voice"]].map(([k, label]) => (
              <button key={k} type="button" onClick={() => setEng(k)} aria-pressed={engine === k}
                className={`flex-1 rounded-md px-2 py-1.5 font-medium ${engine === k ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"}`}>
                {label}
              </button>
            ))}
          </div>
          {engine === "ai" && ["hi", "en"].map((l) => (
            <label key={l} className="block">
              <span className="font-semibold text-stone-700">{l === "hi" ? "Hindi voice" : "English voice"}</span>
              <select className={sel} value={aiPref[l]} onChange={(e) => choose(l, e.target.value)}>
                {AI_VOICES[l].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
          ))}
          {engine === "device" && ["hi", "en"].map((l) => {
            const list = voicesFor(all, l);
            return (
              <label key={l} className="block">
                <span className="font-semibold text-stone-700">{l === "hi" ? "Hindi voice" : "English voice"}</span>
                {list.length ? (
                  <select className={sel} value={pick(l)?.voiceURI || ""} onChange={(e) => choose(l, e.target.value)}>
                    {list.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}
                  </select>
                ) : (
                  <span className="mt-1 block text-stone-500">None installed on this device.</span>
                )}
              </label>
            );
          })}
          <p className="text-[11px] leading-snug text-stone-500">
            {engine === "ai"
              ? "Sounds like a real person. Needs internet; if it is unavailable the device voice is used."
              : "Voices with Natural, Neural, Google or Online in the name sound the most human."}
          </p>
        </div>
      )}
    </span>
  );
}

// Server-side helper that calls the Gemini API (never used in the browser).
const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

// Free-tier quotas are per model, so when one model's daily quota is used up we
// try the next one. Override with GEMINI_MODEL and GEMINI_FALLBACK_MODELS (comma separated).
// "light" jobs (translate, explain, figure boxes) try the cheaper model first so the main
// model's small free quota is kept for analysing PDFs.
const list = (v) =>
  (v || "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
const models = (light) =>
  [
    ...(light
      ? [process.env.GEMINI_LIGHT_MODEL || "gemini-3.5-flash-lite"]
      : []),
    process.env.GEMINI_MODEL || "gemini-3.6-flash",
    ...list(
      process.env.GEMINI_FALLBACK_MODELS ||
        "gemini-3.8-flash,gemini-3.5-flash-lite",
    ),
  ].filter((m, i, a) => a.indexOf(m) === i);

// GEMINI_API_KEY may hold several comma-separated keys (each from a different Google project
// has its own free quota); the next key is tried when one runs out.
const keys = () => list(process.env.GEMINI_API_KEY);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isDailyQuota = (out) =>
  /per ?day|PerDay/i.test(JSON.stringify(out.error || {}));
// Seconds Google asks us to wait before retrying (RetryInfo detail, or "retry in 34.5s" in the message).
const retryAfter = (out) => {
  const d = (out.error?.details || []).find((x) => x.retryDelay)?.retryDelay;
  const m = d || out.error?.message?.match(/retry in ([\d.]+)s/i)?.[1];
  const n = parseFloat(m);
  return Number.isFinite(n) ? n : null;
};

async function callModel(model, key, parts, fast = false) {
  let res, out;
  for (let attempt = 0; attempt < 3; attempt++) {
    res = await fetch(`${BASE}/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          responseMimeType: "application/json",
          maxOutputTokens: 60000,
        },
      }),
    });
    out = await res.json().catch(() => ({}));
    if (res.ok) break;
    // Retry only temporary errors; a daily quota will not recover in seconds.
    if (
      ![429, 500, 503].includes(res.status) ||
      (res.status === 429 && isDailyQuota(out))
    )
      break;
    if (attempt === 2) break;
    if (fast && res.status === 429) break; // quick jobs: wait mat karo, seedha agla model try karo
    if (res.status === 429) {
      // Per-minute limit (requests or tokens): wait the time Google asks for (max 65s), then retry.
      const wait = retryAfter(out);
      if (wait && wait > 65) break;
      await sleep(((wait ?? 20) + 1) * 1000);
    } else {
      await sleep(2000 * (attempt + 1));
    }
  }
  return { res, out };
}

// fast: on a 429 move straight to the next model/key instead of waiting (default: same as light).
export async function askGemini(parts, { light = false, fast = light } = {}) {
  const allKeys = keys();
  if (!allKeys.length)
    throw Object.assign(new Error("GEMINI_API_KEY is not set in .env.local."), {
      status: 500,
    });

  let last = null,
    quotaHit = false,
    minuteOnly = true;
  const tried = [];
  const combos = allKeys.flatMap((key) =>
    models(light).map((model) => ({ key, model })),
  );
  for (const { key, model } of combos) {
    const { res, out } = await callModel(model, key, parts, fast);
    if (res.ok) {
      const text = (out.candidates?.[0]?.content?.parts || [])
        .filter((p) => p.text && !p.thought)
        .map((p) => p.text)
        .join("");
      if (text) return text;
      const why = out.promptFeedback?.blockReason;
      throw Object.assign(
        new Error(
          why
            ? `Gemini blocked the request: ${why}`
            : "Gemini returned an empty response.",
        ),
        { status: 502 },
      );
    }
    const msg = out.error?.message || "Gemini API error";
    console.error(`[gemini] ${model} -> HTTP ${res.status}: ${msg}`);
    last = { model, status: res.status, msg };
    tried.push(`${model}: ${res.status}`);
    if (res.status === 429) {
      quotaHit = true;
      if (isDailyQuota(out)) minuteOnly = false;
    }
    // 429 (quota) and 404 (model not available for this key) -> try the next model
    if (res.status !== 429 && res.status !== 404) break;
  }

  throw finalError(last, tried, quotaHit, minuteOnly);
}

function finalError(last, tried, quotaHit, minuteOnly) {
  if (quotaHit && minuteOnly) {
    return Object.assign(
      new Error(
        `Gemini ki per-minute limit lag gayi (bada PDF = bahut tokens). 1-2 minute ruk kar Retry dabao, ` +
          `aur ek time pe ek hi PDF analyse karo. [${tried.join(", ")}]`,
      ),
      { status: 429 },
    );
  }
  if (quotaHit) {
    const wait = last.msg
      .match(/retry in ([\dhms.]+)/i)?.[1]
      ?.replace(/\.\d+/g, "");
    return Object.assign(
      new Error(
        `Gemini ki free quota khatam ho gayi hai (sabhi models try kiye)${wait ? `. Lagbhag ${wait} baad reset hoga` : ""}. ` +
          `Naya API key / billing on karo, ya baad me try karo. [${tried.join(", ")}]`,
      ),
      { status: 429, daily: true },
    );
  }
  return Object.assign(
    new Error(`Gemini (${last.model}, HTTP ${last.status}): ${last.msg}`),
    { status: 502 },
  );
}

// ---- Streaming: jawab ke shabd aate hi dikhne lagte hain (explanation jaldi dikhti hai) ----
async function* readSse(res) {
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true }).replace(/\r\n/g, "\n");
    let i;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const line = buf.slice(0, i).split("\n").find((l) => l.startsWith("data:"));
      buf = buf.slice(i + 2);
      if (!line) continue;
      try {
        const j = JSON.parse(line.slice(5));
        const t = (j.candidates?.[0]?.content?.parts || []).filter((p) => p.text && !p.thought).map((p) => p.text).join("");
        if (t) yield t;
      } catch {}
    }
  }
}

export async function* streamGemini(parts, { light = true, maxOutputTokens = 2000 } = {}) {
  const allKeys = keys();
  if (!allKeys.length)
    throw Object.assign(new Error("GEMINI_API_KEY is not set in .env.local."), { status: 500 });
  let last = null, quotaHit = false, minuteOnly = true;
  const tried = [];
  for (const key of allKeys) {
    for (const model of models(light)) {
      let res, out = {};
      // pehle "thinking band" ke saath (tezz), model na maane to bina uske
      for (const fast of [true, false]) {
        res = await fetch(`${BASE}/${model}:streamGenerateContent?alt=sse`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            contents: [{ role: "user", parts }],
            generationConfig: { maxOutputTokens, ...(fast ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
          }),
        });
        if (res.ok) break;
        out = await res.json().catch(() => ({}));
        if (!(res.status === 400 && fast)) break; // 400 par bina thinkingConfig ke dobara try
      }
      if (res.ok) { yield* readSse(res); return; }
      const msg = out.error?.message || "Gemini API error";
      console.error(`[gemini] ${model} (stream) -> HTTP ${res.status}: ${msg}`);
      last = { model, status: res.status, msg };
      tried.push(`${model}: ${res.status}`);
      if (res.status === 429) { quotaHit = true; if (isDailyQuota(out)) minuteOnly = false; }
      // 429 / 404 / 400 / 5xx: agla model try karo (pehle sirf 429/404 par karte the)
    }
  }
  throw finalError(last, tried, quotaHit, minuteOnly);
}

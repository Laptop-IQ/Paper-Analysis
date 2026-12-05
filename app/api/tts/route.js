import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

// Human-like (neural) awaaz: Microsoft Edge ki free "Read Aloud" neural voices. API key / quota nahi lagta.
const VOICES = new Set([
  "hi-IN-SwaraNeural",
  "hi-IN-MadhurNeural",
  "en-IN-NeerjaNeural",
  "en-IN-PrabhatNeural",
]);
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);

export async function POST(req) {
  const { text, voice } = await req.json().catch(() => ({}));
  if (typeof text !== "string" || !text.trim() || text.length > 1500 || !VOICES.has(voice))
    return Response.json({ error: "Bad request" }, { status: 400 });

  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(esc(text.trim()));
    const chunks = [];
    await new Promise((res, rej) => {
      audioStream.on("data", (d) => chunks.push(d));
      audioStream.on("error", rej);
      audioStream.on("close", res);
    });
    const buf = Buffer.concat(chunks);
    if (!buf.length) throw new Error("empty audio");
    return new Response(buf, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=86400" } });
  } catch (e) {
    console.error("[tts] failed:", e?.message || e);
    return Response.json({ error: "Voice service unavailable" }, { status: 502 });
  } finally {
    try { tts.close(); } catch {}
  }
}

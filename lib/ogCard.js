import { ImageResponse } from "next/og";

// Shared 1200x630 share-card renderer (used by every opengraph-image / twitter-image file).
export const ogSize = { width: 1200, height: 630 };
export const ogType = "image/png";

const INK = "#1c1917", TEAL = "#0f766e", DEEP = "#042f2e", GREEN = "#34d399", ROSE = "#fb7185";

function Ring() {
  const R = 42, C = 2 * Math.PI * R, g = 0.78 * C, r = 0.14 * C;
  return (
    <svg width="190" height="190" viewBox="0 0 100 100">
      <g transform="rotate(-90 50 50)">
        <circle cx="50" cy="50" r={R} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="9" />
        <circle cx="50" cy="50" r={R} fill="none" stroke={ROSE} strokeWidth="9" strokeDasharray={`${r} ${C}`} strokeDashoffset={-g} />
        <circle cx="50" cy="50" r={R} fill="none" stroke={GREEN} strokeWidth="9" strokeDasharray={`${g} ${C}`} />
      </g>
    </svg>
  );
}

const CELLS = "gggggrgggggggrggggggw".split("");
const CELL = { g: GREEN, r: ROSE, c: GREEN, w: "rgba(255,255,255,0.14)" };

export function ogCard({ kicker, title, sub }) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#fafaf9", fontFamily: "sans-serif", position: "relative" }}>
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 10, background: TEAL, display: "flex" }} />

        {/* left: message */}
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 0 56px 72px", width: 700 }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <div style={{ width: 52, height: 52, borderRadius: 12, background: INK, color: "#fff", fontSize: 32, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>P</div>
            <div style={{ marginLeft: 16, fontSize: 34, fontWeight: 700, color: INK, display: "flex" }}>PaperLab</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 26, fontWeight: 600, color: TEAL, display: "flex" }}>{kicker}</div>
            <div style={{ marginTop: 14, fontSize: 70, fontWeight: 800, lineHeight: 1.06, letterSpacing: -1.5, color: INK, display: "flex" }}>{title}</div>
            <div style={{ marginTop: 22, fontSize: 29, lineHeight: 1.35, color: "#57534e", display: "flex", maxWidth: 600 }}>{sub}</div>
          </div>

          <div style={{ display: "flex", fontSize: 24, color: "#78716c" }}>
            {["Analysis", "Weak topics", "Revision", "Solve from photo"].map((t, i) => (
              <div key={t} style={{ display: "flex", marginRight: 22 }}>
                {i > 0 && <span style={{ marginRight: 22, color: "#d6d3d1" }}>/</span>}
                {t}
              </div>
            ))}
          </div>
        </div>

        {/* right: result-panel preview */}
        <div style={{ position: "absolute", right: 56, top: 96, width: 400, height: 440, borderRadius: 30, background: DEEP, display: "flex", flexDirection: "column", alignItems: "center", padding: "30px 30px", boxShadow: "0 24px 60px rgba(4,47,46,0.35)" }}>
          <div style={{ position: "relative", width: 190, height: 190, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Ring />
            <div style={{ position: "absolute", display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div style={{ fontSize: 52, fontWeight: 800, color: "#fff", display: "flex" }}>78%</div>
              <div style={{ fontSize: 17, color: "rgba(204,251,241,0.7)", display: "flex" }}>Accuracy</div>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", marginTop: 26, width: 344, justifyContent: "center" }}>
            {CELLS.map((c, i) => (
              <div key={i} style={{ width: 40, height: 40, margin: 4, borderRadius: 9, background: CELL[c], display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 700, color: c === "w" ? "rgba(255,255,255,0.7)" : DEEP }}>{i + 1}</div>
            ))}
          </div>
        </div>
      </div>
    ),
    { ...ogSize }
  );
}

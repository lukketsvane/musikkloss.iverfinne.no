import { ImageResponse } from "next/og"

export const size = { width: 1200, height: 630 }
export const contentType = "image/png"
export const alt = "musikkloss — ein gesturstyrt musikkloss bygd på micro:bit V2"

// Social share card drawn in the site's own language: paper ground, cobalt
// block with the quarter-rounded top edge, the 5×5 LED grid glowing through.
// Pure shapes + system font — no remote font fetch to fail at build time.
export default async function OpengraphImage() {
  const led = (on: boolean, i: number) => (
    <div
      key={i}
      style={{
        width: 26,
        height: 26,
        borderRadius: 6,
        background: on ? "#ffb64d" : "rgba(255,255,255,.12)",
        boxShadow: on ? "0 0 22px 4px rgba(255,182,77,.55)" : "none",
      }}
    />
  )
  // spell a little "note" glyph on the grid, row-major 5×5
  const pattern = [0, 1, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1]

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          background: "#f3f0e9",
          padding: "0 84px",
          gap: 80,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ fontSize: 26, letterSpacing: 6, textTransform: "uppercase", color: "#5c6373", fontWeight: 600 }}>
            iver·finne
          </div>
          <div style={{ fontSize: 96, lineHeight: 1.04, color: "#10182a", marginTop: 18, fontWeight: 500 }}>
            musikkloss
          </div>
          <div style={{ fontSize: 34, lineHeight: 1.35, color: "#5c6373", marginTop: 22, maxWidth: 560 }}>
            Vri klossen, styr musikken. micro:bit V2 i ein 3D-printa kobolt-kropp.
          </div>
        </div>
        <div
          style={{
            width: 340,
            height: 330,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#12305e",
            borderRadius: "24px 110px 24px 24px",
            boxShadow: "0 24px 60px rgba(16,24,42,.28)",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", width: 5 * 26 + 4 * 18, gap: 18 }}>
            {pattern.map((on, i) => led(on === 1, i))}
          </div>
        </div>
      </div>
    ),
    { ...size },
  )
}

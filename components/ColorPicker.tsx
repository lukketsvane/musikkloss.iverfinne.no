"use client"

import dynamic from "next/dynamic"
import { useEffect, useState } from "react"
import { COLORS } from "@/components/ColorScene"
import { LazyStage } from "@/components/LazyStage"
import { prefersReducedMotion } from "@/lib/motion"

const ColorScene = dynamic(() => import("@/components/ColorScene"), { ssr: false })

const CYCLE_MS = 2800
// open on the warm one, not the near-black kobolt: the stage reads bright and
// the auto-cycle shows the darker colours in their turn anyway
const START = "terrakotta"

export default function ColorPicker() {
  const [colorId, setColorId] = useState<string>(START)
  const [userPicked, setUserPicked] = useState(false)

  // slow-cycle through the palette until the visitor chooses; a manual pick is
  // a decision, so the carousel stops for good. Skipped under reduced motion.
  useEffect(() => {
    if (userPicked || prefersReducedMotion()) return
    const t = setInterval(() => {
      setColorId((current) => {
        const i = COLORS.findIndex((c) => c.id === current)
        return COLORS[(i + 1) % COLORS.length].id
      })
    }, CYCLE_MS)
    return () => clearInterval(t)
  }, [userPicked])

  const pick = (id: string) => {
    setUserPicked(true)
    setColorId(id)
  }

  return (
    <div className="detail-col">
      <LazyStage
        className="detail-stage color-stage"
        role="img"
        aria-label={`3D-modell av klossen i fargen ${COLORS.find((c) => c.id === colorId)?.label ?? colorId}. Dra for å dreia han fritt rundt.`}
      >
        <ColorScene colorId={colorId} />
      </LazyStage>
      <div className="swatches-row">
        <div className="swatches" role="group" aria-label="Vel farge">
          {COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`swatch${c.id === colorId ? " on" : ""}`}
              style={{ ["--swatch" as any]: c.hex }}
              onClick={() => pick(c.id)}
              aria-pressed={c.id === colorId}
              aria-label={c.label}
              title={c.label}
            />
          ))}
        </div>
        <span className="swatch-name" aria-hidden="true">
          {COLORS.find((c) => c.id === colorId)?.label}
        </span>
      </div>
    </div>
  )
}

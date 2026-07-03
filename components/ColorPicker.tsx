"use client"

import dynamic from "next/dynamic"
import { useState } from "react"
import { COLORS } from "@/components/ColorScene"
import { LazyStage } from "@/components/LazyStage"

const ColorScene = dynamic(() => import("@/components/ColorScene"), { ssr: false })

export default function ColorPicker() {
  const [colorId, setColorId] = useState<string>(COLORS[0].id)

  return (
    <div className="detail-col">
      <LazyStage
        className="detail-stage color-stage"
        role="img"
        aria-label={`3D-modell av klossen i fargen ${COLORS.find((c) => c.id === colorId)?.label ?? colorId}. Dra for å dreia han rundt.`}
      >
        <ColorScene colorId={colorId} />
      </LazyStage>
      <div className="swatches" role="group" aria-label="Vel farge">
        {COLORS.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`swatch${c.id === colorId ? " on" : ""}`}
            style={{ ["--swatch" as any]: c.hex }}
            onClick={() => setColorId(c.id)}
            aria-pressed={c.id === colorId}
            aria-label={c.label}
            title={c.label}
          />
        ))}
      </div>
    </div>
  )
}

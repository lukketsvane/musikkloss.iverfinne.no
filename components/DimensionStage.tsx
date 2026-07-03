"use client"

import dynamic from "next/dynamic"
import { LazyStage } from "@/components/LazyStage"

const DimensionScene = dynamic(() => import("@/components/DimensionScene"), { ssr: false })

export default function DimensionStage() {
  return (
    <LazyStage
      className="detail-stage dim-stage"
      role="img"
      aria-label="3D-modell av klossen med mål: 62 gonger 60 gonger 42 millimeter"
    >
      <DimensionScene />
    </LazyStage>
  )
}

"use client"

import { useMemo } from "react"
import { EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing"
import { ToneMappingMode } from "postprocessing"

// Shared realism post-processing, ported from the klossete engine: N8AO ambient
// occlusion grounds the cube, a gentle vignette adds depth, ACES tone mapping
// seats the contrast, SMAA cleans the edges.
//
// aoRadius is in WORLD units, not screen pixels — the same radius reads as a
// subtle grounding shadow in a tight macro shot (LedDetail) but, in a zoomed-out
// view, can cover most of a small recessed feature (the LED dots) and crush an
// emissive material's glow under it. Callers showing small/recessed detail at
// hero distance should pass a smaller aoRadius.
//
// Stages meant to blend seamlessly into the page turn `vignette` and `toneMap`
// off: the vignette's dark corners and ACES's compression of near-white both
// make the canvas background visibly differ from the page behind it. Skipping
// ACES also renders materials at their raw hex values, which is exactly what a
// colour picker wants.
export function PostFx({
  aoRadius = 0.8,
  aoIntensity = 1.3,
  vignette = true,
  toneMap = true,
}: {
  aoRadius?: number
  aoIntensity?: number
  vignette?: boolean
  toneMap?: boolean
}) {
  // phones don't get post-processing at all: N8AO + SMAA on several canvases
  // drags a mobile GPU well under 60 fps, and a choppy gesture feels broken.
  // The context's own MSAA still antialiases, and the shadow-catcher floor
  // already grounds the object without AO. Coarse pointer = touch device.
  const coarse = useMemo(
    () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches,
    [],
  )
  if (coarse) return null

  const effects = [
    <N8AO key="ao" aoRadius={aoRadius} intensity={aoIntensity} distanceFalloff={1} halfRes color="#1c160e" />,
  ]
  if (vignette) effects.push(<Vignette key="vignette" offset={0.35} darkness={0.22} />)
  if (toneMap) effects.push(<ToneMapping key="tonemap" mode={ToneMappingMode.ACES_FILMIC} />)
  effects.push(<SMAA key="smaa" />)
  return <EffectComposer multisampling={0}>{effects}</EffectComposer>
}

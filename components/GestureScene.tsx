"use client"

import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { useGLTF } from "@react-three/drei"
import { Suspense, useEffect, useMemo, useRef } from "react"
import * as THREE from "three"
import { recentre, prepareLedOn } from "@/lib/gltf"
import { prefersReducedMotion } from "@/lib/motion"
import { PostFx } from "@/components/PostFx"
import { Studio } from "@/components/Studio"

const MODEL_URL = "/microbit_cube.glb"
const SIZE = 1.55
const SENS = 0.011 // radians of turn/flip per pixel dragged (desktop-width canvas)
const DEADZONE = 10 // px before a drag locks to an axis
const COMMIT_DEG = 28 // past this, releasing commits a 90° step + fires an action
const FLICK_SPEED = 0.5 // px/ms: a fast short swipe commits too...
const FLICK_MIN_DEG = 9 // ...as long as it moved at least this far
const LIE_DEBOUNCE_MS = 1200 // a pause must LAST before the cube lies down
const RELIE_MS = 2500 // optimistic stand-up falls back down if music never starts
const EASE = 0.18 // settle easing at rest...
const DRAG_EASE = 0.65 // ...but while a finger is down the cube must track it
const LED_FLASH_MS = 450 // the block acknowledges every committed gesture

// a TRULY diagonal drag (a narrow 45°-ish band; sloppy swipes stay turn/flip)
// tips the cube up onto its one rounded edge instead of turning/flipping —
// a distinct pose, toggled, not a 90° snap
const DIAG_MIN_DEG = 36 // drag angle from horizontal must fall in this band...
const DIAG_MAX_DEG = 54 // ...to count as diagonal rather than turn/flip
const BALANCE_DRAG_PX = 150 // px of diagonal drag for a full 0→1 preview (desktop)
const BALANCE_COMMIT_T = 0.55
// The shell's rounded feature is a single edge (not a vertical corner): it
// runs along local Z at local (+X, +Y) — measured directly off the mesh (its
// nearest vertex sits ~11-12 mm from the ideal sharp-box corner; a wide
// bevel, not a point). Balancing is ONLY legal on this edge: the target pose
// is computed from the cube's CURRENT orientation, rotating about the edge's
// world axis, and refused outright when the edge isn't in position — so no
// amount of prior turning/flipping can ever park the cube on a sharp corner.
const EDGE_AXIS_LOCAL = new THREE.Vector3(0, 0, 1)
const EDGE_DIR_LOCAL = new THREE.Vector3(1, 1, 0).normalize()
// an ideal 45° corner would need a 135° roll to point straight down; the
// bevel's asymmetry shaves 1.7° off (the -133.3° measured in earlier builds)
const BALANCE_TUNE = THREE.MathUtils.degToRad(1.7)
// generic per-frame grounding assumes a sharp box corner touches the floor;
// the rounded edge has none — pull the object down by (roughly) the bevel's
// real depth so it doesn't float above its own surface
const BALANCE_CONTACT_INSET_MM = 11.5
const ROCK_AMPLITUDE = THREE.MathUtils.degToRad(2.2) // gentle "still balancing" wobble
const ROCK_SPEED = 1.3

const WORLD_X = new THREE.Vector3(1, 0, 0)
const WORLD_Y = new THREE.Vector3(0, 1, 0)
const DOWN = new THREE.Vector3(0, -1, 0)
// lying flat on its back, window up: the paused pose, and the pose the page
// OPENS in — nothing is playing yet, and the cube says so
const LIE_Q = new THREE.Quaternion().setFromAxisAngle(WORLD_X, -Math.PI / 2)

// distance from the cube's centre down to the floor for a given (face-aligned)
// orientation, so it always rests ON the surface as it turns and tips rather
// than floating or sinking — the world-up axis expressed in the box's own
// frame, dotted against its half-extents.
function support(q: THREE.Quaternion, he: THREE.Vector3) {
  const up = WORLD_Y.clone().applyQuaternion(q.clone().invert())
  return Math.abs(up.x) * he.x + Math.abs(up.y) * he.y + Math.abs(up.z) * he.z
}

// The balance pose reachable from `rest`, or null when physics says no:
// the rounded edge must lie horizontal (you tip ABOUT it) and sit in the
// cube's upper half (you tip ONTO it). The pose rolls the cube about the
// edge's world axis until the centre-to-edge direction points straight down.
function balanceTarget(rest: THREE.Quaternion): THREE.Quaternion | null {
  const axis = EDGE_AXIS_LOCAL.clone().applyQuaternion(rest)
  const dir = EDGE_DIR_LOCAL.clone().applyQuaternion(rest)
  if (Math.abs(axis.y) > 0.3) return null // edge running vertically
  if (dir.y < 0.4) return null // edge not up where a tip could reach it
  const proj = dir.clone().projectOnPlane(axis).normalize()
  const target = DOWN.clone().projectOnPlane(axis).normalize()
  let angle = Math.acos(THREE.MathUtils.clamp(proj.dot(target), -1, 1))
  if (new THREE.Vector3().crossVectors(proj, target).dot(axis) < 0) angle = -angle
  angle -= Math.sign(angle) * BALANCE_TUNE
  return new THREE.Quaternion().setFromAxisAngle(axis, angle).multiply(rest)
}

type Gestures = {
  isPlaying: boolean
  shuffle: boolean
  onPlay: () => void
  onNext: () => void
  onPrev: () => void
  onBalanceChange: (balanced: boolean) => void
}

function Rig({ isPlaying, shuffle, onPlay, onNext, onPrev, onBalanceChange }: Gestures) {
  const gltf = useGLTF(MODEL_URL)
  const group = useRef<THREE.Group>(null)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const gl = useThree((s) => s.gl)
  // base camera pose from the fit below; the per-frame parallax sways around it
  const camBase = useRef(new THREE.Vector3())
  const camTarget = useRef(new THREE.Vector3())
  const sway = useRef(new THREE.Vector2())
  const ledMat = useRef<THREE.MeshStandardMaterial | null>(null)
  const playing = useRef(isPlaying)
  playing.current = isPlaying
  // hold idle animations (LED breathing, balance wobble) still for
  // reduced-motion users — drag-driven movement stays, since they asked for it
  const reduceMotion = useMemo(prefersReducedMotion, [])
  // camera parallax follows a HOVERING pointer; on touch screens the pointer
  // teleports to wherever the finger lands, which read as jagged jumps
  const finePointer = useMemo(
    () => typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches,
    [],
  )
  // drag distances were tuned on a desktop-width canvas; on a phone the same
  // pixel counts mean sweeping the whole screen with a thumb. Scale the
  // sensitivity to the canvas so a 90° turn is the same PROPORTION of a swipe
  // everywhere.
  const dragScale = THREE.MathUtils.clamp(560 / size.width, 1, 1.8)

  // The resting pose is a pure function of state, so it can never drift out
  // of sync with the music: playing = standing upright (any yaw), shuffle =
  // balanced on the rounded edge, paused = lying flat on its back. Flips tip
  // the cube over and SET IT BACK (firing next/prev on the way) instead of
  // accumulating rotations that could leave it lying down mid-song.
  const rest = useRef(LIE_Q.clone()) // the pose the cube eases toward
  const live = useRef(LIE_Q.clone())
  const standing = useRef(new THREE.Quaternion()) // upright yaw-family pose
  const balanced = useRef(false)
  const balanceQ = useRef<THREE.Quaternion | null>(null) // committed edge pose
  const balanceAxis = useRef(new THREE.Vector3(1, 0, 0)) // world edge line, for the wobble
  const pendingBalance = useRef<THREE.Quaternion | null>(null) // this drag's candidate
  const lying = useRef(true) // paused = flat on its back; the page opens paused

  // recompute the resting pose from the flags — the single source of truth
  const settle = () => {
    if (balanced.current && balanceQ.current) {
      rest.current = balanceQ.current.clone()
    } else if (lying.current) {
      rest.current = LIE_Q.clone().multiply(standing.current)
    } else {
      rest.current = standing.current.clone()
    }
  }
  const via = useRef<THREE.Quaternion | null>(null) // transient tumble waypoint
  const ledFlash = useRef(0) // when a gesture last committed (LED acknowledgment)
  const reLie = useRef<ReturnType<typeof setTimeout> | null>(null)
  const drag = useRef<{
    id: number
    x: number
    y: number
    axis: null | "turn" | "flip" | "balance"
    ang: number
    lastT: number
    lastX: number
    lastY: number
    speed: number // px/ms, smoothed — lets a quick flick commit a step
  } | null>(null)

  const { object, scale, he } = useMemo(() => {
    const { object, scale, size: dims } = recentre(gltf.scene, SIZE)
    object.traverse((child) => {
      const mesh = child as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      mesh.receiveShadow = true
      if (mesh.name === "led_on") ledMat.current = prepareLedOn(mesh)
    })
    return { object, scale, he: dims.clone().multiplyScalar(scale / 2) }
  }, [gltf.scene])

  useMemo(() => {
    const aspect = size.width / size.height
    const cam = camera as THREE.PerspectiveCamera
    cam.fov = 32
    const halfV = Math.tan((cam.fov / 2) * (Math.PI / 180))
    const frame = Math.max(he.x, he.y, he.z) * 1.35
    const need = (frame * 1.05) / Math.min(1, aspect)
    const dist = need / halfV + 0.3
    const el = THREE.MathUtils.degToRad(20)
    cam.position.set(0, he.y + Math.sin(el) * dist, Math.cos(el) * dist)
    cam.up.set(0, 1, 0)
    cam.near = 0.1
    cam.far = 100
    cam.aspect = aspect
    camBase.current.copy(cam.position)
    camTarget.current.set(0, he.y * 0.85, 0)
    cam.lookAt(camTarget.current)
    cam.updateProjectionMatrix()
  }, [camera, size, he])

  // enter the balanced pose from the standing yaw — the edge is always
  // reachable from there, since standing keeps the rounded edge up top
  const enterBalance = () => {
    lying.current = false // picked up to balance: no longer flat
    const base = standing.current.clone()
    const target = balanceTarget(base) ?? balanceTarget(new THREE.Quaternion())!
    balanceQ.current = target
    balanceAxis.current = EDGE_AXIS_LOCAL.clone().applyQuaternion(base).normalize()
    balanced.current = true
    settle()
  }

  const leaveBalance = () => {
    balanced.current = false
    // stepping off the edge while the music is paused means lying back down
    lying.current = !playing.current
    settle()
  }

  // the shuffle state is two-way: the balance gesture drives it, but the
  // badge (or Spotify itself) can flip it too — and the cube follows
  // physically, tipping onto its rounded edge or setting back down.
  useEffect(() => {
    if (shuffle === balanced.current) return
    if (shuffle) enterBalance()
    else leaveBalance()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shuffle])

  // posture follows the music: paused (including at load) = flat on its
  // back, LED up; playing = standing. Standing is immediate, but lying down
  // is DEBOUNCED: skipping a track reports a momentary pause, and the cube
  // used to lie down and jump back up on every skip.
  useEffect(() => {
    if (isPlaying) {
      if (lying.current) {
        lying.current = false
        settle()
      }
      return
    }
    if (lying.current) return
    const timer = setTimeout(() => {
      if (lying.current) return
      if (balanced.current) {
        // it leaves the edge on the way down
        balanced.current = false
        onBalanceChange(false)
      }
      lying.current = true
      settle()
    }, LIE_DEBOUNCE_MS)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, onBalanceChange])

  // preview quaternion for the in-progress drag: turn/flip layer a single-axis
  // world rotation on the committed rest pose; balance slerps between the
  // current pose and the edge pose (or back), proportional to drag distance
  const preview = (axis: "turn" | "flip" | "balance", ang: number) => {
    if (axis === "balance") {
      const from = balanced.current ? balanceQ.current! : rest.current
      const to = balanced.current ? standing.current : pendingBalance.current!
      return from.clone().slerp(to, THREE.MathUtils.clamp(ang, 0, 1))
    }
    const worldAxis = axis === "turn" ? WORLD_Y : WORLD_X
    return new THREE.Quaternion().setFromAxisAngle(worldAxis, ang).multiply(rest.current)
  }

  useFrame((state) => {
    const g = group.current
    if (!g) return
    const d = drag.current
    // gentle camera parallax toward the pointer while at rest — the shot
    // feels alive without ever fighting an active drag
    if (!reduceMotion && finePointer) {
      const want = d ? { x: 0, y: 0 } : { x: state.pointer.x, y: state.pointer.y }
      sway.current.x += (want.x - sway.current.x) * 0.04
      sway.current.y += (want.y - sway.current.y) * 0.04
      const cam = camera as THREE.PerspectiveCamera
      cam.position.set(
        camBase.current.x + sway.current.x * 0.09,
        camBase.current.y + sway.current.y * 0.05,
        camBase.current.z,
      )
      cam.lookAt(camTarget.current)
    }
    // priority: live drag preview > tumble follow-through > resting pose
    let target = d && d.axis ? preview(d.axis, d.ang) : (via.current ?? rest.current)
    // once the tumble waypoint is reached, ease onward to the resting pose
    if (!d && via.current && Math.abs(live.current.dot(via.current)) > 0.998) {
      via.current = null
      target = rest.current
    }
    // how far into the balanced pose the live orientation is right now — 0 at
    // upright, 1 fully balanced — so the contact-point correction below can
    // fade in/out with the same drag that's driving the rotation itself
    let balanceBlend = balanced.current ? 1 : 0
    if (d && d.axis === "balance") {
      const t = THREE.MathUtils.clamp(d.ang, 0, 1)
      balanceBlend = balanced.current ? 1 - t : t
    }
    // a small continuous rock while resting balanced, about the edge it
    // stands on — it reads as still finding its footing rather than frozen
    if (!d && balanced.current && !reduceMotion) {
      const wobble = Math.sin((performance.now() / 1000) * ROCK_SPEED) * ROCK_AMPLITUDE
      target = new THREE.Quaternion().setFromAxisAngle(balanceAxis.current, wobble).multiply(target)
    }
    // crisp 1:1 feel under the finger, soft settle when released
    live.current.slerp(target, d ? DRAG_EASE : EASE)
    g.quaternion.copy(live.current)
    // the balanced edge has no sharp box vertex (it's a wide bevel) —
    // support() alone would rest the object on that phantom ideal point,
    // hovering it above where its actual rounded surface is
    g.position.y = support(live.current, he) - BALANCE_CONTACT_INSET_MM * scale * balanceBlend

    if (ledMat.current) {
      const nowMs = performance.now()
      const pulse = reduceMotion ? 0.5 : 0.5 + 0.5 * Math.sin((nowMs / 1000) * 2.1)
      // a committed gesture flashes the LEDs bright immediately — instant
      // feedback even while the music itself is still catching up
      const flashing = nowMs - ledFlash.current < LED_FLASH_MS
      const lvl = flashing ? 17 : playing.current ? 8 + 6 * pulse : 3
      ledMat.current.emissiveIntensity += (lvl - ledMat.current.emissiveIntensity) * (flashing ? 0.35 : 0.08)
    }
  })

  const onDown = (e: PointerEvent) => {
    // one finger drives the cube; a second finger must never hijack the drag
    if (drag.current) return
    if (e.button !== 0 && e.pointerType === "mouse") return
    gl.domElement.style.cursor = "grabbing"
    via.current = null // a new grab overrides any tumble still finishing
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      axis: null,
      ang: 0,
      lastT: e.timeStamp,
      lastX: e.clientX,
      lastY: e.clientY,
      speed: 0,
    }
  }
  const onMove = (e: PointerEvent) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    // smoothed pointer speed so releasing a fast short swipe still commits
    const dt = Math.max(1, e.timeStamp - d.lastT)
    const moved = Math.hypot(e.clientX - d.lastX, e.clientY - d.lastY)
    d.speed = 0.6 * d.speed + 0.4 * (moved / dt)
    d.lastT = e.timeStamp
    d.lastX = e.clientX
    d.lastY = e.clientY
    if (!d.axis) {
      if (Math.hypot(dx, dy) < DEADZONE) return
      const angleFromHorizontal = THREE.MathUtils.radToDeg(Math.atan2(Math.abs(dy), Math.abs(dx)))
      if (angleFromHorizontal > DIAG_MIN_DEG && angleFromHorizontal < DIAG_MAX_DEG) {
        if (balanced.current) {
          d.axis = "balance" // tipping back off the edge is always allowed
        } else {
          // only classify as balance when the rounded edge can actually take
          // it from the current pose; otherwise it's just a sloppy turn/flip
          pendingBalance.current = balanceTarget(rest.current)
          d.axis = pendingBalance.current ? "balance" : Math.abs(dx) >= Math.abs(dy) ? "turn" : "flip"
        }
      } else {
        d.axis = Math.abs(dx) >= Math.abs(dy) ? "turn" : "flip"
      }
    }
    if (d.axis === "balance") {
      d.ang = THREE.MathUtils.clamp((Math.hypot(dx, dy) * dragScale) / BALANCE_DRAG_PX, 0, 1.15)
    } else {
      // turn: drag right = +yaw; flip: drag down = tip forward (+pitch about world X)
      const px = d.axis === "turn" ? dx : dy
      d.ang = THREE.MathUtils.clamp(px * SENS * dragScale, -Math.PI * 0.7, Math.PI * 0.7)
    }
  }
  const onUp = (e: PointerEvent) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    drag.current = null
    gl.domElement.style.cursor = "grab"
    // a cancelled pointer (iOS grabbing the touch for itself) must never
    // commit anything — it used to read as phantom gestures
    if (e.type === "pointercancel") return
    // no tap gesture on the web demo: accidental micro-touches kept toggling
    // playback and made everything around them look broken
    if (!d.axis) return
    if (d.axis === "balance") {
      if (d.ang >= BALANCE_COMMIT_T) {
        if (balanced.current) leaveBalance()
        else if (pendingBalance.current) enterBalance()
        onBalanceChange(balanced.current)
      }
      pendingBalance.current = null
      return
    }
    const deg = THREE.MathUtils.radToDeg(d.ang)
    // a long-enough pull commits — and so does a quick flick that clearly
    // moved in the axis direction, which is how thumbs actually gesture
    let step = Math.abs(deg) >= COMMIT_DEG ? Math.sign(deg) : 0
    if (step === 0 && d.speed >= FLICK_SPEED && Math.abs(deg) >= FLICK_MIN_DEG) {
      step = Math.sign(deg)
    }
    if (step !== 0) {
      ledFlash.current = performance.now() // the block acknowledges instantly
      // every music gesture implies playback: stand up optimistically now
      // instead of waiting seconds for the player to confirm; if nothing
      // actually starts, lie back down shortly after
      const standOptimistically = () => {
        lying.current = false
        if (reLie.current) clearTimeout(reLie.current)
        reLie.current = setTimeout(() => {
          if (!playing.current && !balanced.current && !lying.current && !drag.current) {
            lying.current = true
            settle()
          }
        }, RELIE_MS)
      }
      if (d.axis === "turn") {
        // turns persist as yaw — the cube keeps standing (or balancing)
        const q = new THREE.Quaternion().setFromAxisAngle(WORLD_Y, (Math.PI / 2) * step)
        standing.current = q.clone().multiply(standing.current)
        if (balanced.current && balanceQ.current) {
          // spinning on the edge: pose and edge line turn together
          balanceQ.current = q.clone().multiply(balanceQ.current)
          balanceAxis.current.applyQuaternion(q)
        } else {
          standOptimistically()
        }
        settle()
      } else if (balanced.current) {
        // a flip knocks it off the edge
        balanced.current = false
        onBalanceChange(false)
        settle()
      } else {
        // flips complete the FULL tumble the drag started (follow-through,
        // not a rubber-band snap-back), then the cube rights itself onto the
        // playing pose — so a skip both looks and sounds like something
        via.current = new THREE.Quaternion()
          .setFromAxisAngle(WORLD_X, (Math.PI / 2) * step)
          .multiply(rest.current)
        standOptimistically()
        settle()
      }
      // map the committed step to a playback action, mirroring the product's
      // own vocabulary: turn right = play, turn left = skip; flip = prev/next
      if (d.axis === "turn") step > 0 ? onPlay() : onNext()
      else step > 0 ? onNext() : onPrev()
    }
  }

  // Native listeners instead of R3F's raycast events: pointerdown on the
  // canvas element (a drag can start anywhere in the stage, no mesh hit
  // required), move/up on the WINDOW (a drag can never be lost to a missed
  // capture or an up outside the canvas — the iOS failure modes that made
  // gestures feel broken). Handlers live in a ref so the once-registered
  // listeners always call the latest render's logic.
  const handlers = useRef({ onDown, onMove, onUp })
  handlers.current = { onDown, onMove, onUp }
  useEffect(() => {
    const el = gl.domElement
    const down = (e: PointerEvent) => handlers.current.onDown(e)
    const move = (e: PointerEvent) => handlers.current.onMove(e)
    const up = (e: PointerEvent) => handlers.current.onUp(e)
    el.addEventListener("pointerdown", down)
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up)
    window.addEventListener("pointercancel", up)
    return () => {
      el.removeEventListener("pointerdown", down)
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", up)
      if (reLie.current) clearTimeout(reLie.current)
    }
  }, [gl])

  return (
    <>
      <group ref={group}>
        <group scale={scale}>
          <primitive object={object} dispose={null} />
        </group>
      </group>

      <Studio shadowSpan={1.8} />
    </>
  )
}

export default function GestureScene(props: Gestures) {
  // touch devices trade a little resolution for a steady gesture framerate;
  // they also skip post-processing entirely (see PostFx)
  const coarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches
  return (
    <Canvas
      shadows
      dpr={coarse ? [1, 1.5] : [1, 1.75]}
      gl={{ antialias: true, preserveDrawingBuffer: false, powerPreference: "low-power" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NoToneMapping
        gl.domElement.style.cursor = "grab"
      }}
      style={{ touchAction: "none" }}
    >
      <color attach="background" args={["#f3f0e9"]} />
      <Suspense fallback={null}>
        <Rig {...props} />
      </Suspense>
      <PostFx aoRadius={0.16} aoIntensity={0.9} vignette={false} toneMap={false} />
    </Canvas>
  )
}

useGLTF.preload(MODEL_URL)

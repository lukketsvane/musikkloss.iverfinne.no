"use client"

import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { useGLTF, OrbitControls } from "@react-three/drei"
import { Suspense, useMemo, useRef } from "react"
import * as THREE from "three"
import { recentre, prepareLedOn } from "@/lib/gltf"
import { prefersReducedMotion } from "@/lib/motion"
import { PostFx } from "@/components/PostFx"
import { Studio } from "@/components/Studio"

const MODEL_URL = "/microbit_cube.glb"
const SIZE = 1.55
const REST_YAW = -0.5
// this stage blends into the page rather than reading as a separate photo:
// background, floor and fog-free light all sit on the site's paper colour
const PAPER = "#f3f0e9"

export const COLORS = [
  { id: "kobolt", label: "Kobolt", hex: "#12305e" },
  { id: "kremkvit", label: "Kremkvit", hex: "#dcd3bf" },
  { id: "terrakotta", label: "Terrakotta", hex: "#9c4527" },
  { id: "grafitt", label: "Grafitt", hex: "#242424" },
] as const

// Free-orbit product shot: OrbitControls with damping, full 360° around the
// vertical axis, capped just above the floor so the camera never dives under
// the ground plane. No zoom/pan: the object is the whole subject.
function Turntable({ colorId }: { colorId: string }) {
  const gltf = useGLTF(MODEL_URL)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)

  const { object, scale, halfHeight, shellMat, baseMat } = useMemo(() => {
    const { object, scale, size: dims } = recentre(gltf.scene, SIZE)
    // typed as a record so TS doesn't narrow the closure-assigned values to never
    const tinted: { shellMat: THREE.MeshStandardMaterial | null; baseMat: THREE.MeshStandardMaterial | null } = {
      shellMat: null,
      baseMat: null,
    }
    object.traverse((child) => {
      const mesh = child as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      mesh.receiveShadow = true
      if (mesh.name === "shell" || mesh.name === "base") {
        const mat = (mesh.material as THREE.MeshStandardMaterial).clone()
        mesh.material = mat
        if (mesh.name === "shell") tinted.shellMat = mat
        else tinted.baseMat = mat
      }
      if (mesh.name === "led_on") prepareLedOn(mesh)
    })
    return { object, scale, halfHeight: (dims.y * scale) / 2, ...tinted }
  }, [gltf.scene])

  // recolour by easing toward the picked hex each frame — the pigment change
  // reads as a material crossfade, not a texture swap. Reduced-motion users
  // (and the very first frame) get the colour instantly.
  const targetColor = useRef(new THREE.Color(COLORS.find((c) => c.id === colorId)?.hex ?? COLORS[0].hex))
  const reduceMotion = useMemo(prefersReducedMotion, [])
  useMemo(() => {
    const target = COLORS.find((c) => c.id === colorId) ?? COLORS[0]
    targetColor.current.set(target.hex)
    if (reduceMotion) {
      shellMat?.color.copy(targetColor.current)
      baseMat?.color.copy(targetColor.current)
    }
  }, [colorId, shellMat, baseMat, reduceMotion])

  useFrame(() => {
    if (reduceMotion) return
    shellMat?.color.lerp(targetColor.current, 0.09)
    baseMat?.color.lerp(targetColor.current, 0.09)
  })

  // initial framing only — from here on OrbitControls owns the camera
  useMemo(() => {
    const aspect = size.width / size.height
    const cam = camera as THREE.PerspectiveCamera
    cam.fov = 30
    const halfV = Math.tan((cam.fov / 2) * (Math.PI / 180))
    const half = halfHeight * 1.5
    const need = (half * 1.12) / Math.min(1, aspect)
    const dist = need / halfV + 0.2
    const el = THREE.MathUtils.degToRad(20)
    cam.position.set(0, halfHeight + Math.sin(el) * dist, Math.cos(el) * dist)
    cam.up.set(0, 1, 0)
    cam.near = 0.1
    cam.far = 100
    cam.aspect = aspect
    cam.updateProjectionMatrix()
  }, [camera, size, halfHeight])

  return (
    <>
      <group position={[0, halfHeight, 0]} rotation={[0, REST_YAW, 0]}>
        <group scale={scale}>
          <primitive object={object} dispose={null} />
        </group>
      </group>
      <OrbitControls
        makeDefault
        target={[0, halfHeight, 0]}
        enablePan={false}
        enableZoom={false}
        enableDamping
        dampingFactor={0.08}
        maxPolarAngle={Math.PI / 2 - 0.04}
      />
    </>
  )
}

export default function ColorScene({ colorId }: { colorId: string }) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      gl={{ antialias: true, preserveDrawingBuffer: false, powerPreference: "low-power" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NoToneMapping
        gl.domElement.style.cursor = "grab"
      }}
      style={{ touchAction: "none" }}
    >
      <color attach="background" args={[PAPER]} />
      <Studio />
      <Suspense fallback={null}>
        <Turntable colorId={colorId} />
      </Suspense>
      <PostFx aoRadius={0.16} aoIntensity={0.9} vignette={false} toneMap={false} />
    </Canvas>
  )
}

useGLTF.preload(MODEL_URL)

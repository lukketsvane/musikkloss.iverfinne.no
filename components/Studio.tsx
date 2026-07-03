"use client"

// The shared studio setup for the product stages: one warm key light with
// shadows, a cool fill, warm ambient, and a shadow-catcher floor. The floor
// is INVISIBLE — it only receives the shadow — so the canvas clear colour
// (the page's own paper) shows through everywhere and the object floats on
// the page itself with just a soft contact shadow, never inside a lit "room"
// whose floor renders a different shade than the page behind it.
// (LedDetail keeps its own tighter macro lighting but the same floor.)
export function Studio({ shadowSpan = 1.6 }: { shadowSpan?: number }) {
  return (
    <>
      <ambientLight intensity={0.75} color="#fff3e3" />
      <directionalLight
        position={[-2, 12, -1]}
        intensity={3.2}
        color="#fff0d8"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0009}
        shadow-normalBias={0.045}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-shadowSpan, shadowSpan, shadowSpan, -shadowSpan, 1, 30]}
        />
      </directionalLight>
      <directionalLight position={[6, 5, 4]} intensity={0.8} color="#bcd2ff" />

      <ShadowFloor />
    </>
  )
}

// big enough that a freely orbiting camera never sees the plane's edge
export function ShadowFloor() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[80, 80]} />
      <shadowMaterial transparent opacity={0.22} color="#2a2317" />
    </mesh>
  )
}

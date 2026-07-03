"use client"

// The shared studio setup for the product stages: one warm key light with
// shadows, a cool fill, warm ambient, and the paper-toned floor the cube
// stands on. ColorScene, DimensionScene and GestureScene all shoot in this
// same "room" so the object reads as one physical thing across sections.
// (LedDetail keeps its own tighter macro lighting.)
export function Studio({ shadowSpan = 1.6, floorColor = "#e3dfd4" }: { shadowSpan?: number; floorColor?: string }) {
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

      {/* big enough that a freely orbiting camera never sees the floor's edge */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color={floorColor} roughness={1} metalness={0} />
      </mesh>
    </>
  )
}

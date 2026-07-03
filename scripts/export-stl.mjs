// One-off: pull the printable parts (shell, base) out of the display GLB and
// write them as binary STLs for slicing. Run with:  node scripts/export-stl.mjs
// The GLB is authored in millimetres, so world transforms are baked and the
// STLs come out at true print size (62 × 60 × 42 mm cube).
import { readFile, writeFile, mkdir } from "node:fs/promises"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js"

const GLB = "public/microbit_cube.glb"
const OUT = "public/downloads/print"
const PARTS = ["shell", "base"] // the two FDM parts; board/pcb/leds are bought, not printed

const buf = await readFile(GLB)
const gltf = await new Promise((resolve, reject) =>
  new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", resolve, reject),
)

gltf.scene.updateMatrixWorld(true)
await mkdir(OUT, { recursive: true })
const exporter = new STLExporter()

for (const name of PARTS) {
  const mesh = gltf.scene.getObjectByName(name)
  if (!mesh || !mesh.isMesh) {
    console.error(`part "${name}" not found in ${GLB}`)
    process.exitCode = 1
    continue
  }
  // bake the world transform into a standalone clone so the STL is in real mm
  const baked = new THREE.Mesh(mesh.geometry.clone().applyMatrix4(mesh.matrixWorld))
  const stl = exporter.parse(baked, { binary: true })
  const file = `${OUT}/musikkloss_${name}.stl`
  await writeFile(file, Buffer.from(stl.buffer))
  const tris = (stl.byteLength - 84) / 50
  console.log(`${file}  ${(stl.byteLength / 1024).toFixed(0)} kB  ${tris} triangles`)
}

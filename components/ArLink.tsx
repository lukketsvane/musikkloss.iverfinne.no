"use client"

import { useEffect, useState } from "react"

// AR Quick Look: iOS Safari opens a rel="ar" link straight into its native AR
// viewer with the USDZ model — the real cube, real size, on your own table.
// Feature-detected (relList.supports("ar")), so the link only appears on
// devices that can actually do something with it; everyone else never sees a
// button that would just download a 1.2 MB file.
export function ArLink() {
  const [supported, setSupported] = useState(false)

  useEffect(() => {
    const a = document.createElement("a")
    setSupported(!!a.relList?.supports?.("ar"))
  }, [])

  if (!supported) return null
  return (
    <a className="ar-link" rel="ar" href="/microbit_cube.usdz">
      {/* Quick Look requires the anchor's first child to be an <img> */}
      <img src="/ar.svg" alt="" width={22} height={22} />
      <span>Sjå klossen i AR — i full storleik, på ditt bord</span>
    </a>
  )
}

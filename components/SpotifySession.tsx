"use client"

import { useEffect, useState } from "react"
import { hasSession, logout } from "@/lib/spotify"

// The player itself carries no chrome, so the one session action left —
// logging out of Spotify — lives quietly in the footer, and only for
// visitors who actually have a session.
export function SpotifySession() {
  const [signedIn, setSignedIn] = useState(false)

  useEffect(() => {
    setSignedIn(hasSession())
  }, [])

  if (!signedIn) return null
  return (
    <button
      type="button"
      className="footer-logout"
      onClick={() => {
        logout()
        location.reload()
      }}
    >
      Logg ut av Spotify
    </button>
  )
}

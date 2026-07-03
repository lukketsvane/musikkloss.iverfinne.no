"use client"

import dynamic from "next/dynamic"
import { useCallback, useEffect, useRef, useState } from "react"
import { LazyStage } from "@/components/LazyStage"
import { accessToken, beginLogin, completeLogin, hasSession, logout, webApi } from "@/lib/spotify"

const GestureScene = dynamic(() => import("@/components/GestureScene"), { ssr: false })

// Two playback modes, chosen at mount:
//
//  "full"  - the visitor is logged in with Spotify. The page registers itself
//            as a Spotify Connect device via the Web Playback SDK and the
//            gestures steer real, full-length playback on the visitor's own
//            account. Requires Premium (the SDK's rule, not ours).
//  "embed" - everyone else. Spotify's official Embed IFrame API: no keys, no
//            login; full tracks if signed in to Spotify in the browser, 30 s
//            previews otherwise.
//
// Full mode falls back to embed if the SDK can't run here (mobile browsers,
// no Premium), with a short explanation instead of a dead player.
const TRACKS = [
  "spotify:track:7o2AeQZzfCERsRmOM86EcB", // Xtal
  "spotify:track:643gyipSU7dkmrFhJ8UAIm", // Pulsewidth
  "spotify:track:4LIM4qmpHABufePRrLWbiM", // Qkthr
  "spotify:track:6gbmylJ7sB7NFfMfTQHosf", // Alberto Balsalm
  "spotify:track:7glKwbR1DyuIuE6XvZvJbQ", // #3
  "spotify:track:1uaGSDFsLdReQgg8p7Obwh", // Avril 14th
  "spotify:track:5oKbtirX6EbMMOgD2fMJ6E", // 180db_ [130]
  "spotify:track:5ljMlD10En5rRGZU0cs2Np", // aisatsana [102]
  "spotify:track:7KRQoq9GeWeCm0ZAXg5XMb", // Ageispolis
  "spotify:track:3JJ4BoL9WVHk4Yye2EGJC7", // Flim
]

const EMBED_API_SRC = "https://open.spotify.com/embed/iframe-api/v1"
const SDK_SRC = "https://sdk.scdn.co/spotify-player.js"
const READY_TIMEOUT_MS = 8000

type Mode = "detect" | "embed" | "full"

export default function GesturePlayer() {
  const [mode, setMode] = useState<Mode>("detect")
  const modeRef = useRef<Mode>("detect")
  modeRef.current = mode
  // a quiet affordance over the cube until the first touch — then it has
  // done its job and leaves for good
  const [hintDismissed, setHintDismissed] = useState(false)

  // ---- shared gesture/play state -------------------------------------------
  // the cube plays whenever ANYTHING plays: the SDK (full mode) or the embed
  // itself (pressing play on the visible Spotify player must raise the cube)
  const [isPlaying, setIsPlaying] = useState(false)
  const sdkPlaying = useRef(false)
  const embedPlaying = useRef(false)
  const syncPlaying = useCallback(() => {
    setIsPlaying(sdkPlaying.current || embedPlaying.current)
  }, [])
  const [shuffle, setShuffle] = useState(false)
  const shuffleRef = useRef(false)
  shuffleRef.current = shuffle

  // ---- embed mode ------------------------------------------------------------
  const embedRef = useRef<HTMLDivElement>(null)
  const controller = useRef<any>(null)
  const index = useRef(0)
  const pendingUri = useRef<string | null>(null)
  const pendingTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const embedStarted = useRef(false)
  const [embedReady, setEmbedReady] = useState(false)
  const embedReadyRef = useRef(false)
  const [embedFailed, setEmbedFailed] = useState(false)

  // ---- full mode ---------------------------------------------------------------
  const player = useRef<any>(null)
  const deviceId = useRef<string | null>(null)
  const fullStarted = useRef(false) // has this device begun a playback session?
  const fullUri = useRef<string | null>(null) // current SDK track, mirrored into the embed
  const [fullNote, setFullNote] = useState<string | null>(null)

  // ---- mode detection: URL callback code beats stored session -------------------
  useEffect(() => {
    const url = new URL(location.href)
    const code = url.searchParams.get("spotify_code")
    const error = url.searchParams.get("spotify_error")
    if (code || error) {
      url.searchParams.delete("spotify_code")
      url.searchParams.delete("spotify_error")
      history.replaceState(null, "", url.pathname + url.search)
    }
    if (code) {
      completeLogin(code).then((tokens) => setMode(tokens ? "full" : "embed"))
    } else {
      setMode(hasSession() ? "full" : "embed")
    }
  }, [])

  // ---- embed lifecycle (all modes: it IS the visible Spotify player) ------------
  const startPending = useCallback((c: any) => {
    if (!pendingUri.current) return
    embedStarted.current = true
    try {
      c.resume()
    } catch {}
    pendingUri.current = null
    if (pendingTimer.current) {
      clearTimeout(pendingTimer.current)
      pendingTimer.current = null
    }
  }, [])

  useEffect(() => {
    if (mode === "detect") return
    let cancelled = false
    let readyTimer: ReturnType<typeof setTimeout> | null = null
    const make = (IFrameAPI: any) => {
      if (cancelled || !embedRef.current || controller.current) return
      IFrameAPI.createController(
        embedRef.current,
        { uri: TRACKS[0], width: "100%", height: "80" },
        (ctrl: any) => {
          controller.current = ctrl
          ctrl.addListener("ready", () => {
            if (readyTimer) clearTimeout(readyTimer)
            embedReadyRef.current = true
            setEmbedReady(true)
            setEmbedFailed(false) // a late ready withdraws an earlier timeout
          })
          ctrl.addListener("playback_update", (e: any) => {
            embedPlaying.current = !e.data.isPaused
            syncPlaying()
            // confirm the requested track actually swapped in before resuming
            if (pendingUri.current && e.data.playingURI === pendingUri.current) {
              startPending(ctrl)
            }
          })
        },
      )
    }
    ;(window as any).onSpotifyIframeApiReady = make
    if ((window as any).SpotifyIframeApi) {
      make((window as any).SpotifyIframeApi)
    } else if (!document.getElementById("spotify-iframe-api")) {
      const s = document.createElement("script")
      s.id = "spotify-iframe-api"
      s.src = EMBED_API_SRC
      s.async = true
      s.onerror = () => setEmbedFailed(true)
      document.body.appendChild(s)
    }
    // fail on "never became ready", not "controller missing" - a created but
    // blocked iframe would otherwise show the connecting note forever
    readyTimer = setTimeout(() => {
      if (!cancelled && !embedReadyRef.current) setEmbedFailed(true)
    }, READY_TIMEOUT_MS)
    return () => {
      cancelled = true
      if (readyTimer) clearTimeout(readyTimer)
      if (pendingTimer.current) clearTimeout(pendingTimer.current)
      try {
        controller.current?.destroy?.()
      } catch {}
      controller.current = null
      embedReadyRef.current = false
      embedPlaying.current = false
      syncPlaying()
    }
  }, [mode, startPending, syncPlaying])

  const loadEmbedTrack = useCallback(
    (i: number) => {
      const c = controller.current
      if (!c) return
      index.current = (i + TRACKS.length) % TRACKS.length
      const uri = TRACKS[index.current]
      pendingUri.current = uri
      c.loadEntity(uri)
      if (pendingTimer.current) clearTimeout(pendingTimer.current)
      pendingTimer.current = setTimeout(() => startPending(c), 1200)
    },
    [startPending],
  )

  // embed-mode shuffle picks a random other track; full mode asks Spotify itself
  const pickIndex = useCallback((dir: 1 | -1) => {
    if (shuffleRef.current && TRACKS.length > 1) {
      let r = index.current
      while (r === index.current) r = Math.floor(Math.random() * TRACKS.length)
      return r
    }
    return index.current + dir
  }, [])

  // ---- full-mode lifecycle (Web Playback SDK) --------------------------------
  useEffect(() => {
    if (mode !== "full") return
    let cancelled = false
    let readyTimer: ReturnType<typeof setTimeout> | null = null
    const failFull = (note: string) => {
      if (cancelled) return
      setFullNote(note)
      setMode("embed")
    }
    const init = () => {
      if (cancelled || player.current) return
      const p = new (window as any).Spotify.Player({
        name: "musikkloss",
        getOAuthToken: (cb: (t: string) => void) => {
          accessToken().then((t) => {
            if (t) cb(t)
          })
        },
        volume: 0.7,
      })
      p.addListener("ready", ({ device_id }: { device_id: string }) => {
        deviceId.current = device_id
        if (readyTimer) clearTimeout(readyTimer)
      })
      p.addListener("not_ready", () => {
        deviceId.current = null
      })
      p.addListener("player_state_changed", (s: any) => {
        if (!s) return
        fullStarted.current = true
        sdkPlaying.current = !s.paused
        syncPlaying()
        setShuffle(!!s.shuffle)
        // the embed below the cube mirrors whatever the account is playing,
        // so the Spotify player stays visible in full mode too
        const uri = s.track_window?.current_track?.uri
        if (uri && uri !== fullUri.current) {
          fullUri.current = uri
          try {
            controller.current?.loadEntity?.(uri)
          } catch {}
          const i = TRACKS.indexOf(uri)
          if (i >= 0) index.current = i // logging out mid-song keeps the embed in place
        }
      })
      // browsers the SDK can't run in (most mobile ones) or non-Premium
      // accounts: say why, then hand over to the embed
      p.addListener("initialization_error", () => {
        failFull("Nettlesaren støttar ikkje full avspeling, so du får den innebygde spelaren i staden.")
      })
      p.addListener("account_error", () => {
        failFull("Full avspeling krev Spotify Premium, so du får den innebygde spelaren i staden.")
      })
      p.addListener("authentication_error", () => {
        logout()
        failFull("Spotify-innlogginga gjekk ut. Logg inn på nytt.")
      })
      p.connect().then((ok: boolean) => {
        if (!ok) failFull("Fekk ikkje kopla til Spotify her, so du får den innebygde spelaren i staden.")
      })
      player.current = p
      // iOS Safari fails SILENTLY: no error event, the device just never
      // becomes ready — which used to leave the page in full mode with no
      // player at all ("Spotify is fully gone"). Prove readiness or fall back.
      readyTimer = setTimeout(() => {
        if (!cancelled && !deviceId.current) {
          failFull("Full avspeling verkar ikkje i denne nettlesaren, so du får den innebygde spelaren i staden.")
        }
      }, 8000)
    }
    ;(window as any).onSpotifyWebPlaybackSDKReady = init
    if ((window as any).Spotify?.Player) init()
    else if (!document.getElementById("spotify-sdk")) {
      const s = document.createElement("script")
      s.id = "spotify-sdk"
      s.src = SDK_SRC
      s.async = true
      s.onerror = () => {
        failFull("Fekk ikkje lasta Spotify-spelaren, so du får den innebygde i staden.")
      }
      document.body.appendChild(s)
    }
    return () => {
      cancelled = true
      if (readyTimer) clearTimeout(readyTimer)
      try {
        player.current?.disconnect?.()
      } catch {}
      player.current = null
      deviceId.current = null
      fullStarted.current = false
      sdkPlaying.current = false
      syncPlaying()
    }
  }, [mode, syncPlaying])

  // start a fresh session on this device with the site's playlist
  const seedFullPlayback = useCallback(() => {
    if (!deviceId.current) return
    webApi(`/me/player/play?device_id=${deviceId.current}`, "PUT", { uris: TRACKS })
  }, [])

  // ---- gesture callbacks: one vocabulary, two players --------------------------
  const onPlay = useCallback(() => {
    if (modeRef.current === "full") {
      if (fullStarted.current) player.current?.resume()
      else seedFullPlayback()
      return
    }
    const c = controller.current
    if (!c) return
    if (embedStarted.current) c.resume()
    else {
      embedStarted.current = true
      c.play()
    }
  }, [seedFullPlayback])

  const onTogglePlay = useCallback(() => {
    if (modeRef.current === "full") {
      if (fullStarted.current) player.current?.togglePlay()
      else seedFullPlayback()
      return
    }
    controller.current?.togglePlay()
  }, [seedFullPlayback])

  const onNext = useCallback(() => {
    if (modeRef.current === "full") {
      if (fullStarted.current) player.current?.nextTrack()
      else seedFullPlayback()
      return
    }
    loadEmbedTrack(pickIndex(1))
  }, [loadEmbedTrack, pickIndex, seedFullPlayback])

  const onPrev = useCallback(() => {
    if (modeRef.current === "full") {
      if (fullStarted.current) player.current?.previousTrack()
      else seedFullPlayback()
      return
    }
    loadEmbedTrack(pickIndex(-1))
  }, [loadEmbedTrack, pickIndex, seedFullPlayback])

  const onBalanceChange = useCallback((balanced: boolean) => {
    setShuffle(balanced)
    if (modeRef.current === "full" && deviceId.current) {
      webApi(`/me/player/shuffle?state=${balanced}&device_id=${deviceId.current}`, "PUT")
    }
  }, [])

  // keyboard fallback for the pointer-only cube gestures, mapped onto the
  // same vocabulary: arrows = turn/flip, space = tap
  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const actions: Record<string, () => void> = {
        ArrowRight: onPlay,
        ArrowLeft: onNext,
        ArrowDown: onNext,
        ArrowUp: onPrev,
        " ": onTogglePlay,
        Enter: onTogglePlay,
      }
      const act = actions[e.key]
      if (!act) return
      e.preventDefault()
      act()
    },
    [onPlay, onNext, onPrev, onTogglePlay],
  )

  return (
    <div className="stage gesture-stage">
      <LazyStage
        className="gesture-canvas-layer"
        role="application"
        tabIndex={0}
        aria-label="Interaktiv musikkloss. Dra for å vri, eller bruk tastaturet: pil høgre spelar, pil venstre hoppar over, pil opp og ned byter spor, mellomrom er pause."
        onKeyDown={onKeyDown}
        onPointerDownCapture={() => setHintDismissed(true)}
      >
        <GestureScene
          isPlaying={isPlaying}
          shuffle={shuffle}
          onPlay={onPlay}
          onNext={onNext}
          onPrev={onPrev}
          onBalanceChange={onBalanceChange}
        />
        {!hintDismissed && (
          <span className="drag-hint" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 11.5V5.8a1.6 1.6 0 0 1 3.2 0v4.9" />
              <path d="M12.2 10.4a1.6 1.6 0 0 1 3.2.4v1.3a1.6 1.6 0 0 1 3.1.6c0 3.6-.8 4.6-1.7 5.8-.8 1-2.2 1.5-4 1.5-2.7 0-3.8-1-5.3-3.6L5.2 13.7c-.6-1-.1-2 .8-2.3.7-.2 1.5 0 2 .7l1 1.4" />
            </svg>
            dra for å vri
          </span>
        )}
      </LazyStage>

      {/* two-way: the balance gesture lights it, tapping it balances the cube */}
      <button
        type="button"
        className={`shuffle-badge${shuffle ? " on" : ""}`}
        aria-pressed={shuffle}
        aria-label={shuffle ? "Slå av shuffle" : "Slå på shuffle"}
        onClick={() => onBalanceChange(!shuffleRef.current)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 17h2.8c1 0 1.9-.5 2.5-1.4l5.4-8.2c.6-.9 1.5-1.4 2.5-1.4H20" />
          <path d="M17 3l3 3-3 3M4 7h2.8c1 0 1.9.5 2.5 1.4l.7 1M17 21l3-3-3-3" />
        </svg>
      </button>

      {/* the Spotify player is always visible under the cube: it IS the
          player in embed mode, and a live mirror of the account's playback
          in full mode */}
      <div className="spotify-card">
        {mode === "detect" ? (
          <div className="spotify-loading">Koplar til Spotify…</div>
        ) : (
          <>
            <div ref={embedRef} className="spotify-embed" />
            {!embedReady && !embedFailed && <div className="spotify-loading">Koplar til Spotify…</div>}
            {embedFailed && (
              <div className="spotify-loading">
                Fekk ikkje kontakt med Spotify.{" "}
                <a href="https://open.spotify.com/artist/6kBDZFXuLrZgHnvmPu9NsG" target="_blank" rel="noopener">
                  Opne i Spotify
                </a>
              </div>
            )}
          </>
        )}
      </div>

      {mode === "embed" && (
        <div className="spotify-upgrade">
          {fullNote && <p className="spotify-note">{fullNote}</p>}
          <button type="button" className="spotify-login" onClick={() => beginLogin()}>
            Logg inn med Spotify
          </button>
          <span className="spotify-login-why">for heile spor på din eigen konto</span>
        </div>
      )}
    </div>
  )
}

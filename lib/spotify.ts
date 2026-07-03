// Client-side Spotify auth + Web API, against the registered app KLOSSMAJOR.
// Authorization Code with PKCE runs entirely in the browser: the client ID is
// public by design and no secret is ever needed. Tokens live in localStorage
// and refresh themselves. The registered redirect URI is
// https://musikkloss.iverfinne.no/api/auth/callback/spotify, which just
// bounces the ?code back to the page (see app/api/auth/callback/spotify) so
// the code_verifier waiting in sessionStorage can finish the exchange.

const CLIENT_ID = "8f06abc8c27c45ab9628f47abb912eb0"
const AUTH_URL = "https://accounts.spotify.com/authorize"
const TOKEN_URL = "https://accounts.spotify.com/api/token"
// streaming + identity scopes are the Web Playback SDK's minimum; the two
// playback scopes let the gestures steer via the Web API
const SCOPES = [
  "streaming",
  "user-read-email",
  "user-read-private",
  "user-read-playback-state",
  "user-modify-playback-state",
].join(" ")
const TOKEN_KEY = "musikkloss_spotify_tokens"
const VERIFIER_KEY = "musikkloss_spotify_verifier"

type Tokens = { access: string; refresh: string; expiresAt: number }

const redirectUri = () => `${location.origin}/api/auth/callback/spotify`

function b64url(bytes: ArrayBuffer | Uint8Array) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let s = ""
  for (const x of b) s += String.fromCharCode(x)
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

function loadTokens(): Tokens | null {
  try {
    return JSON.parse(localStorage.getItem(TOKEN_KEY) || "null")
  } catch {
    return null
  }
}

export function hasSession() {
  return !!loadTokens()?.refresh
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY)
}

/** Send the browser to Spotify's consent page. Returns only on failure. */
export async function beginLogin() {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)))
  sessionStorage.setItem(VERIFIER_KEY, verifier)
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))
  const q = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: "code",
    redirect_uri: redirectUri(),
    scope: SCOPES,
    code_challenge_method: "S256",
    code_challenge: b64url(digest),
  })
  location.assign(`${AUTH_URL}?${q}`)
}

async function tokenRequest(body: URLSearchParams): Promise<Tokens | null> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  })
  if (!res.ok) return null
  const d = await res.json()
  const tokens: Tokens = {
    access: d.access_token,
    // Spotify may omit refresh_token on refresh grants; keep the one we have
    refresh: d.refresh_token ?? loadTokens()?.refresh ?? "",
    expiresAt: Date.now() + (d.expires_in - 60) * 1000,
  }
  localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens))
  return tokens
}

/** Finish the PKCE dance with the ?code Spotify sent back. */
export async function completeLogin(code: string) {
  const verifier = sessionStorage.getItem(VERIFIER_KEY)
  if (!verifier) return null
  sessionStorage.removeItem(VERIFIER_KEY)
  return tokenRequest(
    new URLSearchParams({
      client_id: CLIENT_ID,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri(),
      code_verifier: verifier,
    }),
  )
}

/** Valid access token, refreshing behind the scenes when needed. */
export async function accessToken(): Promise<string | null> {
  const t = loadTokens()
  if (!t) return null
  if (Date.now() < t.expiresAt) return t.access
  if (!t.refresh) return null
  const refreshed = await tokenRequest(
    new URLSearchParams({ client_id: CLIENT_ID, grant_type: "refresh_token", refresh_token: t.refresh }),
  )
  if (!refreshed) logout() // dead refresh token: force a clean re-login
  return refreshed?.access ?? null
}

/** Small Web API helper for the player endpoints the gestures need. */
export async function webApi(path: string, method: "PUT" | "POST", body?: unknown) {
  const token = await accessToken()
  if (!token) return false
  const res = await fetch(`https://api.spotify.com/v1${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  return res.ok
}

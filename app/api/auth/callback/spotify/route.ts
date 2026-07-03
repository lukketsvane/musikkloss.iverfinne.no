import { type NextRequest, NextResponse } from "next/server"

// Spotify's registered redirect URI. The PKCE code_verifier lives in the
// browser's sessionStorage, so the token exchange has to happen client-side:
// this route only relays Spotify's ?code (or ?error) back onto the page URL,
// where lib/spotify.ts picks it up and finishes the login.
export function GET(req: NextRequest) {
  const home = new URL("/", req.url)
  const code = req.nextUrl.searchParams.get("code")
  const error = req.nextUrl.searchParams.get("error")
  if (code) home.searchParams.set("spotify_code", code)
  if (error) home.searchParams.set("spotify_error", error)
  return NextResponse.redirect(home)
}

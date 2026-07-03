# musikkloss.iverfinne.no

Produktside for **musikklossen** — ein gesturstyrt musikkloss bygd på micro:bit V2 i ein
3D-printa kropp. Vri klossen til høgre så spelar musikken; vri til venstre så hoppar han
vidare; vipp for spor fram/tilbake; eit lite trykk er pause. Inga skjerm, ingen knappar —
berre form.

Sida er ein interaktiv utstillingsmonter: fire WebGL-scener av same GLB-modell
(nærbilete av LED-rutenettet, måltekning, fargeveljar og ein dra-styrbar kloss som
kontrollerer ein ekte Spotify-spelar via Spotify sitt offisielle Embed IFrame API).

## Stack

- [Next.js](https://nextjs.org) (App Router) + React 19 + TypeScript (strict)
- [Three.js](https://threejs.org) via `@react-three/fiber` og `@react-three/drei`
- `@react-three/postprocessing` (N8AO, SMAA, ACES-tonemapping, vignett)
- Ingen backend, ingen nøklar — Spotify-avspelinga er embed-iframen sjølv

## Utvikling

```sh
pnpm install
pnpm dev        # dev-server på localhost:3000
pnpm build      # produksjonsbygg
pnpm typecheck  # tsc --noEmit
```

## Struktur

| Sti | Kva |
| --- | --- |
| `app/` | App Router: side, layout, OG-bilete, ikon, manifest, sitemap |
| `components/GesturePlayer.tsx` | Spotify-avspeling (full via Web Playback SDK når innlogga, embed elles) + tastatur |
| `lib/spotify.ts` | PKCE-innlogging, token-fornying, Web API-kall (app: KLOSSMAJOR) |
| `app/api/auth/callback/spotify/` | OAuth-redirect: sender ?code tilbake til sida |
| `components/GestureScene.tsx` | Dra-gestene (vri/vipp/balanser) på 3D-klossen |
| `components/ColorScene.tsx` / `ColorPicker.tsx` | Dreieskive + fargeval |
| `components/DimensionScene.tsx` | Måltekning med callout-linjer |
| `components/LedDetail.tsx` | Makro-shot av LED-vindauget |
| `components/Studio.tsx` | Delt lys- og golvoppsett for scenene |
| `components/LazyStage.tsx` | Monterer WebGL-canvas berre nær viewport (kontekst-tak på mobil) |
| `lib/gltf.ts` | Recentrering/skalering av GLB + LED-prep |
| `public/microbit_cube.glb` | Modellen alle scenene deler |
| `public/microbit_cube.usdz` | Same modell for AR Quick Look på iOS |
| `product/microbit/` | Fastvare (MakeCode TypeScript) for micro:bit V2 |
| `product/ios/` | SwiftUI-følgjeapp: BLE UART → Spotify App Remote |
| `public/downloads/` | Nedlastingane sida tilbyr: STL-ar, zip-pakkar av fastvare/app |
| `scripts/export-stl.mjs` | Genererer print-STL-ane frå GLB-en (`node scripts/export-stl.mjs`) |

## Den fysiske klossen

Kjelda til den fysiske klossen ligg i `product/` og vert tilboden som gratis
nedlasting på sida (seksjonen «Bygg din eigen»):

- **Fastvare** (`product/microbit/main.ts`): gest-attkjenning med akselerometer
  + kompass, hendingar over standard Bluetooth UART (Nordic UART). Flashast
  via makecode.microbit.org — sjå `product/microbit/README.md`.
- **iOS-app** (`product/ios/`): CoreBluetooth-central som abonnerer på klossen
  og styrer Spotify gjennom App Remote SDK — sjå `product/ios/README.md`.
- **Print-filer** (`public/downloads/print/`): skal og baseplate som binær-STL i
  ekte storleik (62 × 60 × 42 mm), eksportert frå GLB-en.

Endrar du GLB-modellen, regenerer STL-ane og zip-pakkane:

```sh
node scripts/export-stl.mjs
(cd product && zip -r ../public/downloads/musikkloss-firmware.zip microbit)
(cd product && zip -r ../public/downloads/musikkloss-ios-app.zip ios)
cp product/microbit/main.ts public/downloads/musikkloss-firmware-main.ts.txt
```

## Merknader

- Scenene respekterer `prefers-reduced-motion` (ingen pulsering/vogging).
- Gestene har tastatur-ekvivalentar (piltastar + mellomrom) på spelar-scena.
- Utan Spotify-innlogging spelar embeden 30 s førehandsvisingar; innlogga får heile spor.

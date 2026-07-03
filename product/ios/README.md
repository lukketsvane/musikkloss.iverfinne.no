# musikkloss — iOS-følgjeapp

Ein liten SwiftUI-app som lyttar på klossen over Bluetooth (Nordic UART) og
styrer Spotify på same telefon gjennom Spotify sitt App Remote SDK. Appen er
berre eit statuspanel — heile poenget med produktet er at du aldri ser på
skjermen.

```
Kloss (micro:bit, BLE UART)  →  CubeLink.swift  →  SpotifyController.swift  →  Spotify-appen
```

| Fil | Kva |
| --- | --- |
| `Musikkloss/MusikklossApp.swift` | inngangspunkt; koplar hendingsstraumen til Spotify |
| `Musikkloss/CubeLink.swift` | CoreBluetooth-central: skann, kopla, les gest-linjer |
| `Musikkloss/SpotifyController.swift` | alt Spotify-SDK-flate; kartlegg gestene til spelaren |
| `Musikkloss/ContentView.swift` | statuspanel |

## Oppsett

1. **Xcode**: lag eit nytt iOS-app-prosjekt (SwiftUI, iOS 16+), kall det
   `Musikkloss`, og dra dei fire `.swift`-filene inn (erstatt genererte filer
   med same namn).
2. **Spotify SDK**: last ned `SpotifyiOS.xcframework` (v3.x) frå
   [github.com/spotify/ios-sdk](https://github.com/spotify/ios-sdk) og dra det
   inn under *Frameworks, Libraries, and Embedded Content* (Embed & Sign).
3. **Spotify-app-registrering**: opprett ein app på
   [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard),
   legg til redirect-URI `musikkloss://spotify-callback`, og lim klient-ID-en
   inn i `SpotifyController.clientID`.
4. **Info.plist**:
   - `NSBluetoothAlwaysUsageDescription` — t.d. «Appen koplar til musikklossen
     over Bluetooth.»
   - `LSApplicationQueriesSchemes` → `spotify`
   - URL-scheme `musikkloss` (URL Types → Identifier + Scheme), så
     Spotify-appen finn tilbake etter autorisering.
5. Bygg på ein **fysisk telefon** (BLE og Spotify-appen finst ikkje i
   simulatoren). Spotify-appen må vera installert og innlogga.

## Bruk

1. Start klossen (fastvara i `../microbit/`). Diamant-ikonet = klar.
2. Opne appen — ho finn klossen sjølv (skannar etter UART-tenesta).
3. Trykk **Kopla til Spotify** og godkjenn.
4. Legg frå deg telefonen. Vri klossen.

## Merknader

- API-flata er skriven mot Spotify iOS SDK v3.x; små namneendringar kan
  førekoma i nyare versjonar — alt SDK-avhengig ligg samla i
  `SpotifyController.swift`.
- App Remote krev at Spotify-appen køyrer (autoriseringa vekkjer henne).
- Klossen kan styra kva som helst anna òg: hendingane er reine tekstlinjer
  (`play`, `next`, `prev`, `toggle`, `shuffle:on`, `shuffle:off`) over standard
  Nordic UART — byt ut `SpotifyController` med kva du vil.

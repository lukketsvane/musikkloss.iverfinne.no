# musikkloss — micro:bit-fastvare

Fastvara som gjer klossen til ein Bluetooth-musikkfjernkontroll. Ho les gestene
med akselerometeret og kompasset, og sender hendingar som tekstlinjer over den
standard Bluetooth UART-tenesta (Nordic UART):

| Gest | Hending |
| --- | --- |
| Vri høgre (~90°) | `play` |
| Vri venstre (~90°) | `next` |
| Vipp framover | `next` |
| Vipp bakover | `prev` |
| Lite trykk på klossen | `toggle` |
| Balanser på den runde kanten (~0,6 s) | `shuffle:on` / `shuffle:off` |

Følgjeappen for iOS (i denne pakka) abonnerer på desse og styrer Spotify.

## Flash

1. Gå til [makecode.microbit.org](https://makecode.microbit.org) → **New Project**.
2. Byt til **JavaScript**-visinga og lim inn heile `main.ts`.
3. **Extensions** → søk `bluetooth` → legg til (godta at `radio` vert fjerna).
4. Tannhjulet → **Project Settings** → vel **No Pairing Required: Anyone can
   connect via Bluetooth** (enklast saman med følgjeappen).
5. **Download** og kopier `.hex`-fila til micro:biten (USB).

## Første oppstart

- micro:bit V2 har ikkje gyroskop, så *vriding* (som ikkje endrar tyngdekrafta)
  vert lesen frå kompasset. Første gong ber skjermen deg kalibrera: vipp brettet
  til alle lysa er fylte. Gjer det unna høgtalarar og magnetar.
- Diamant-ikonet = klar, ventar på tilkopling. Hake = tilkopla.

## Montering

Fastvara reknar med at brettet står **loddrett** bak frontvindauget: LED-nettet
ut, logoen opp, micro-USB mot høgre (slik skalet i denne pakka er teikna). Sit
brettet annleis hos deg, juster forteikna i `classify()` i `main.ts` —
konstantane øvst i fila er meint å fiklast med.

## Justering

| Konstant | Gjer |
| --- | --- |
| `TURN_DEG` | kor langt du må vri før det tel |
| `TAP_DELTA` | kor hardt trykket må vera |
| `BALANCE_HOLD_MS` | kor lenge kanten må haldast for shuffle |
| `EVENT_COOLDOWN_MS` | ro etter kvar hending (hindrar dobbelutløysing) |

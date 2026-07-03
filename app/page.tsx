import DetailStage from "@/components/DetailStage"
import ColorPicker from "@/components/ColorPicker"
import GesturePlayer from "@/components/GesturePlayer"
import DimensionStage from "@/components/DimensionStage"
import { ArLink } from "@/components/ArLink"
import { Reveal } from "@/components/Reveal"

// structured data so search engines read this as a physical product page,
// not just an article — mirrors the visible spec table
const PRODUCT_JSONLD = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "musikkloss",
  description:
    "Ein gesturstyrt musikkloss. Vri klossen, styr musikken. micro:bit V2 i ein 3D-printa kobolt-kropp.",
  url: "https://musikkloss.iverfinne.no",
  brand: { "@type": "Person", name: "Iver Finne", url: "https://iverfinne.no" },
  material: "PLA (3D-printa)",
  size: "62 × 60 × 42 mm",
}

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(PRODUCT_JSONLD) }}
      />
      <header>
        <div className="wrap">
          <div className="brand">
            iver<b>·</b>finne
          </div>
          <a className="nav" href="https://iverfinne.no" target="_blank" rel="noopener">
            iverfinne.no →
          </a>
        </div>
      </header>

      <main className="wrap">
        <section className="hero">
          <h1 className="serif">
            musikk&shy;klossen
            <br />
            du <em>vrir</em> på.
          </h1>
          <p className="lede">
            Ein kloss du held i handa. Vri han ein veg så spelar musikken; vri han ein annan så
            hoppar han vidare. Inga skjerm, ingen knappar — berre form.
          </p>
          <div className="meta">
            <div>
              <b>Form</b>half cylinder
            </div>
            <div>
              <b>Kjerne</b>micro:bit V2
            </div>
            <div>
              <b>Kropp</b>3D-printa kobolt
            </div>
          </div>
        </section>

        <section className="block">
          <div className="two">
            <Reveal>
              <div className="k">kropp</div>
              <h2 className="serif">Ein massiv liten ting.</h2>
              <p>
                Kvart-runden på toppen gjev klossen ei retning utan å rope om det. LED-rutenettet
                glør gjennom eit 1,2 mm skin — meir lampe enn skjerm. Kobolt, matt, med mjukt runda
                kantar; eit leiketøy-uttrykk i måla tre.
              </p>
              <p>
                Brettet sit ståande med 0,8 mm klaring og 5 mm luft til frontveggen så knappane går
                klar. Micro-USB ut høgre side. Skrur saman med ei baseplate og fire føter.
              </p>
            </Reveal>
            <Reveal delay={120} className="detail-col">
              <DetailStage />
              <ul className="spec">
                <li>
                  <span>Ytre mål</span>
                  <span>62 × 60 × 42 mm</span>
                </li>
                <li>
                  <span>Veggtjukkelse</span>
                  <span>2,4 mm</span>
                </li>
                <li>
                  <span>LED-vindauge</span>
                  <span>1,2 mm skin</span>
                </li>
                <li>
                  <span>LED-rutenett</span>
                  <span>5 × 5 · 3,8 mm</span>
                </li>
                <li>
                  <span>Skruer</span>
                  <span>M2 sjølvgjengande</span>
                </li>
                <li>
                  <span>Print</span>
                  <span>FDM · kobolt PLA</span>
                </li>
              </ul>
            </Reveal>
          </div>
        </section>

        <section className="block">
          <div className="two">
            <Reveal>
              <div className="k">mål</div>
              <h2 className="serif">Får plass i handa.</h2>
              <p>
                62 × 60 × 42 millimeter — lita nok til å liggja i ei hand, tung nok til å kjennast
                ekte. Kvar flate er målsett ned til millimeteren.
              </p>
            </Reveal>
            <Reveal delay={120} className="detail-col">
              <DimensionStage />
              <ArLink />
            </Reveal>
          </div>
        </section>

        <section className="block">
          <div className="two">
            <Reveal>
              <div className="k">farge</div>
              <h2 className="serif">Din eigen kloss.</h2>
              <p>
                Kvar kloss vert 3D-printa i PLA — same form, ulikt pigment. Drei han rundt og vel
                fargen din.
              </p>
            </Reveal>
            <Reveal delay={120}>
              <ColorPicker />
            </Reveal>
          </div>
        </section>

        <section className="block">
          <div className="two">
            <Reveal>
              <div className="k">styring</div>
              <h2 className="serif">Same vri, ekte Spotify.</h2>
              <p>
                Ingen knappar, ingen app. Vri klossen til høgre so spelar musikken; vri til venstre
                so hoppar han vidare. Vipp han framover eller bakover for spor fram og tilbake. Eit
                lite trykk er pause.
              </p>
              <p>
                Prøv sjølv, under — vri og vipp klossen, so styrer du ein ekte Spotify-spelar. Same
                gest som den ekte klossen bruker.
              </p>
            </Reveal>
            <Reveal delay={120}>
              <GesturePlayer />
            </Reveal>
          </div>
        </section>

        <section className="block">
          <div className="two">
            <Reveal>
              <div className="k">bygg</div>
              <h2 className="serif">Bygg din eigen.</h2>
              <p>
                Alt du treng er fritt tilgjengeleg: print-filene, fastvara til micro:biten og
                følgjeappen for iOS. Print skalet, skru fast brettet, flash koden — så har du
                klossen i handa.
              </p>
              <ul className="bom">
                <li>
                  <span>micro:bit V2</span>
                  <span>hjernen — akselerometer, kompass, Bluetooth</span>
                </li>
                <li>
                  <span>PLA-filament</span>
                  <span>skal + baseplate, ~60 g</span>
                </li>
                <li>
                  <span>4 × M2 sjølvgjengande</span>
                  <span>skruer gjennom baseplata</span>
                </li>
                <li>
                  <span>Micro-USB-kabel</span>
                  <span>straum og flashing, ut høgre side</span>
                </li>
              </ul>
            </Reveal>
            <Reveal delay={120}>
              <ul className="downloads">
                <li>
                  <a href="/downloads/print/musikkloss_shell.stl" download>
                    <b>musikkloss_shell.stl</b>
                    <span>skalet, 62 × 60 × 42 mm · 335 kB</span>
                  </a>
                </li>
                <li>
                  <a href="/downloads/print/musikkloss_base.stl" download>
                    <b>musikkloss_base.stl</b>
                    <span>baseplata · 225 kB</span>
                  </a>
                </li>
                <li>
                  <a href="/downloads/musikkloss-firmware.zip" download>
                    <b>musikkloss-firmware.zip</b>
                    <span>MakeCode-fastvare for micro:bit V2 + bruksrettleiing · 4 kB</span>
                  </a>
                </li>
                <li>
                  <a href="/downloads/musikkloss-ios-app.zip" download>
                    <b>musikkloss-ios-app.zip</b>
                    <span>SwiftUI-følgjeapp (CoreBluetooth + Spotify) · 7 kB</span>
                  </a>
                </li>
                <li>
                  <a href="/microbit_cube.glb" download>
                    <b>microbit_cube.glb</b>
                    <span>3D-modellen frå denne sida · 1,2 MB</span>
                  </a>
                </li>
                <li>
                  <a href="/microbit_cube.usdz" download>
                    <b>microbit_cube.usdz</b>
                    <span>same modell for AR Quick Look · 1,2 MB</span>
                  </a>
                </li>
              </ul>
              <p className="downloads-note">
                Fastvara kan du òg{" "}
                <a href="/downloads/musikkloss-firmware-main.ts.txt" target="_blank" rel="noopener">
                  lesa i nettlesaren
                </a>{" "}
                og lima rett inn i makecode.microbit.org.
              </p>
            </Reveal>
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap">
          <div>© 2026 Iver Finne — half cylinder / musikkloss</div>
          <div>
            <a href="https://iverfinne.no" target="_blank" rel="noopener">
              iverfinne.no
            </a>
          </div>
        </div>
      </footer>
    </>
  )
}

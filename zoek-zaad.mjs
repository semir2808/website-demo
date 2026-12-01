// Hulpje: zoekt een zaad waarbij geen twee zaken in dezelfde gemeente op elkaar lijken.
// Alleen nodig als je een zaak of lay-out toevoegt en build.mjs waarschuwt.
//
// Gebruik: node zoek-zaad.mjs   (schrijft de nieuwe zaden in data/varianten.json)

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { kiesVariant, themaVan, zoekDubbels } from "./kies.mjs";

const pad = (naam) => join(import.meta.dirname, "data", naam);
const salons = JSON.parse(readFileSync(pad("salons.json"), "utf8"));
const varianten = JSON.parse(readFileSync(pad("varianten.json"), "utf8"));

// Probeert 1, 2, 3 ... tot er geen dubbels meer zijn en alles ongeveer even vaak voorkomt
for (const soort of ["layout"]) {
  for (let zaad = 1; ; zaad++) {
    varianten.zaden[soort] = zaad;
    if (zoekDubbels(salons, varianten).some((regel) => regel.endsWith(soort))) continue;

    // Vaste keuzes uit varianten.json, bv. "barbershop-hoevenen": { "layout": "poster" }
    const vast = Object.entries(varianten.vast ?? {}).every(([slug, wens]) => {
      const salon = salons.find((s) => s.slug === slug);
      return !wens[soort] || kiesVariant(salon, varianten)[soort].naam === wens[soort];
    });
    if (!vast) continue;

    const gelijkVerdeeld = ["donker", "licht"].every((thema) => {
      const groep = salons.filter((s) => themaVan(s) === thema);
      const aantal = {};
      for (const s of groep) { const n = kiesVariant(s, varianten)[soort].naam; aantal[n] = (aantal[n] ?? 0) + 1; }
      const lijst = varianten[thema].layouts;
      const allesGebruikt = Object.keys(aantal).length === Math.min(lijst.length, groep.length);
      return allesGebruikt && Math.max(...Object.values(aantal)) <= Math.ceil(groep.length / lijst.length) + 1;
    });
    if (gelijkVerdeeld) { console.log(`${soort}: zaad ${zaad}`); break; }
  }
}
writeFileSync(pad("varianten.json"), JSON.stringify(varianten, null, 2) + "\n");

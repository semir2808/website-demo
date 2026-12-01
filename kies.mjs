// Kiest per zaak een hero-foto en een lay-out op basis van de slug.
// build.mjs en zoek-zaad.mjs gebruiken allebei dit bestand, zodat ze altijd hetzelfde kiezen.

// Zet een tekst om in een getal. Dezelfde tekst geeft altijd hetzelfde getal (een "hash", FNV-1a).
export function hash(tekst) {
  let getal = 2166136261;
  for (const teken of tekst) getal = Math.imul(getal ^ teken.codePointAt(0), 16777619) >>> 0;
  return getal;
}

export const themaVan = (salon) => (/barbershop/i.test(salon.type) ? "donker" : "licht");

// "Stabroek (Putte)" en "Stabroek" tellen als dezelfde gemeente
export const gemeenteVan = (salon) => salon.gemeente.split(" (")[0];

// % geeft de rest na een deling: hash % 3 is altijd 0, 1 of 2.
// Elk "zaad" is een getal dat mee in de hash gaat. Een ander zaad = een andere verdeling.
export function kiesVariant(salon, varianten) {
  const { heros, layouts } = varianten[themaVan(salon)];
  const kies = (lijst, soort) => lijst[hash(`${salon.slug}-${soort}${varianten.zaden[soort]}`) % lijst.length];
  return {
    hero: heros[hash(`${salon.slug}-${varianten.zaden.foto}`) % heros.length],
    layout: kies(layouts, "layout"),
  };
}

// Geeft een lijst met zaken uit dezelfde gemeente die te veel op elkaar lijken (leeg = goed)
export function zoekDubbels(salons, varianten) {
  const dubbels = [];
  for (const [i, a] of salons.entries()) {
    for (const b of salons.slice(i + 1)) {
      if (gemeenteVan(a) !== gemeenteVan(b) || themaVan(a) !== themaVan(b)) continue;
      const va = kiesVariant(a, varianten), vb = kiesVariant(b, varianten);
      for (const soort of ["hero", "layout"]) {
        if (va[soort] === vb[soort]) dubbels.push(`${a.slug} en ${b.slug}: zelfde ${soort}`);
      }
    }
  }
  return dubbels;
}

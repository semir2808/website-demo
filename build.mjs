// Maakt van template/ + data/ een kant-en-klare demo in docs/<slug>/ (GitHub Pages toont de map docs/)
//
// Gebruik:  node build.mjs barbershop-hoevenen   (één zaak)
//           node build.mjs --alles               (alle zaken)

import { readFileSync, writeFileSync, mkdirSync, copyFileSync, cpSync } from "node:fs";
import { join } from "node:path";
import { kiesVariant, themaVan, zoekDubbels } from "./kies.mjs";

const ROOT = import.meta.dirname; // de map waarin dit script staat
const lees = (...pad) => readFileSync(join(ROOT, ...pad), "utf8");
const instellingen = JSON.parse(lees("data", "instellingen.json"));
const letters = JSON.parse(lees("data", "letterbreedtes.json")); // breedte van elke letter per lettertype, in em
const varianten = JSON.parse(lees("data", "varianten.json")); // hero-foto's en lay-outs

// ---------- 1. Instellingen per thema ----------

// Het type zaak bepaalt alles: een barbershop krijgt het donkere thema en een stoere toon,
// elke andere zaak (kapsalon, thuissalon) het lichte thema en een warme toon.
const THEMAS = {
  donker: {
    font: "oswald-latin-wght-normal.woff2",
    beroep: "Barbier", kopDiensten: "Prijzen", kopFotos: "Foto's",
    prijszin: "Vraag over een prijs? Bel even naar",
    galerijFotografen: ["Michael DeMoya", "Gulom Nazarov", "Nathon Oski", "Joshua Lawrence"],
    hero: { breed: 1600, hoog: 1200, klein: 900, mobielHoog: 1000, sizes: "100vw" },
    modusknop: '<button class="modus" type="button">Lichte versie</button>',
  },
  licht: {
    font: "fraunces-latin-wght-normal.woff2",
    beroep: "Kapper", kopDiensten: "Diensten en prijzen", kopFotos: "Foto's",
    prijszin: "Vraag over een prijs of een behandeling? Bel gerust naar",
    galerijFotografen: ["Adam Winger", "Jessie Dee Dabrowski", "Baylee Gramling", "Lindsay Cash"],
    hero: { breed: 1300, hoog: 1300, klein: 700, mobielHoog: 750, sizes: "(min-width: 48rem) 620px, 92vw" },
    modusknop: "", // dit thema is al licht
  },
};

// ---------- 2. Kleine hulpfuncties ----------

// Maakt tekst veilig voor HTML: "Snit & brushing" wordt "Snit &amp; brushing"
const veilig = (tekst) =>
  String(tekst).replace(/[&<>"']/g, (t) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[t]);

const telLink = (nummer) => nummer.replace(/\s/g, "");          // voor de link: "+32473905983"
const telBelgisch = (nummer) => nummer.replace(/^\+32\s*/, "0"); // om te tonen: "0473 90 59 83"
const hoofdletter = (woord) => woord[0].toUpperCase() + woord.slice(1);
const inTekst = (uren) => uren.replace("-", " tot ");            // "09:00-19:00" -> "09:00 tot 19:00"

const naarBuiten = 'target="_blank" rel="noopener noreferrer"';

// ---------- 3. Stukjes HTML bouwen ----------

// data-van en data-tot zijn er voor script.js, dat daarmee de live status berekent
function maakUren(openingsuren) {
  return Object.entries(openingsuren).map(([dag, uren]) => {
    if (uren === "gesloten") {
      return `<div data-dag="${dag}" class="dicht"><dt>${hoofdletter(dag)}</dt><dd>Gesloten</dd></div>`;
    }
    const [van, tot] = uren.split("-");
    return `<div data-dag="${dag}" data-van="${van}" data-tot="${tot}"><dt>${hoofdletter(dag)}</dt><dd>${inTekst(uren)}</dd></div>`;
  }).join("\n");
}

// Voegt opeenvolgende dagen met dezelfde uren samen: "Ma t/m za  09:00 tot 19:00"
function maakUrenKort(openingsuren) {
  const groepen = [];
  for (const [dag, uren] of Object.entries(openingsuren)) {
    const vorige = groepen.at(-1);
    if (vorige?.uren === uren) vorige.laatste = dag;
    else groepen.push({ eerste: dag, laatste: dag, uren });
  }
  return groepen.map(({ eerste, laatste, uren }) => {
    const dagen = eerste === laatste ? eerste.slice(0, 2) : `${eerste.slice(0, 2)} t/m ${laatste.slice(0, 2)}`;
    return `<div><dt>${hoofdletter(dagen)}</dt><dd>${uren === "gesloten" ? "Gesloten" : inTekst(uren)}</dd></div>`;
  }).join("\n");
}

// Hoe breed is deze tekst in de kopletter? Uitkomst in "em": 5.2 = 5,2 keer de lettergrootte.
const breedte = (tekst, thema) =>
  [...(thema === "donker" ? tekst.toUpperCase() : tekst)].reduce((som, t) => som + (letters[thema][t] ?? 0.7), 0);

// ---------- Titel ----------
// Elke regel krijgt zijn eigen breedte mee (--b), zodat CSS hem precies passend kan maken.
function maakTitel({ voor, groot, na }, thema) {
  const regel = (tekst, soort) => tekst && `<span class="regel regel-${soort}" style="--b:${breedte(tekst, thema).toFixed(2)}">${veilig(tekst)}</span>`;
  // donker: elke regel even breed, zoals een houten affiche. licht: de eigennaam groot, de rest klein.
  const soort = thema === "donker" ? "vol" : "klein";
  return `<h1 class="titel">${[regel(voor, soort), regel(groot, thema === "donker" ? "vol" : "groot"), regel(na, soort)].filter(Boolean).join(" ")}</h1>`;
}

// ---------- JSON-LD (schema.org) ----------
const DAG_ENGELS = { maandag: "Monday", dinsdag: "Tuesday", woensdag: "Wednesday", donderdag: "Thursday", vrijdag: "Friday", zaterdag: "Saturday", zondag: "Sunday" };
function maakJsonLd(s, straat, postplaats) {
  const [postcode, ...plaats] = postplaats.split(" ");
  const gegevens = {
    "@context": "https://schema.org",
    "@type": "HairSalon", // een soort LocalBusiness
    name: s.naam,
    telephone: telLink(s.telefoons[0]),
    address: { "@type": "PostalAddress", streetAddress: straat, postalCode: postcode, addressLocality: plaats.join(" "), addressCountry: "BE" },
    openingHoursSpecification: Object.entries(s.openingsuren).filter(([, uren]) => uren !== "gesloten").map(([dag, uren]) => {
      const [opens, closes] = uren.split("-");
      return { "@type": "OpeningHoursSpecification", dayOfWeek: DAG_ENGELS[dag], opens, closes };
    }),
  };
  if (s.socials.length) gegevens.sameAs = s.socials.map((x) => x.url);
  // Alleen echte prijzen: voorbeeldprijzen horen niet in gegevens voor Google
  if (!s.voorbeeldprijzen) {
    gegevens.makesOffer = s.diensten.map((d) => ({
      "@type": "Offer", itemOffered: { "@type": "Service", name: d.dienst },
      priceSpecification: { "@type": "PriceSpecification", priceCurrency: "EUR", [d.prijs.startsWith("vanaf") ? "minPrice" : "price"]: Number(d.prijs.replace(/\D/g, "")) },
    }));
  }
  return JSON.stringify(gegevens).replace(/</g, "\\u003c"); // < mag niet letterlijk in een script-blok
}

// De foto heet in docs/ altijd hero-*.webp, welke foto het ook is
function maakHero(hero, m) {
  return `<!--! Hero-foto: ${hero.fotograaf}, ${hero.bron} (Unsplash License) -->
    <picture class="hero-foto">
      <source media="(max-width: 47.99rem)" srcset="fotos/hero-mobiel.webp" width="800" height="${m.mobielHoog}">
      <img src="fotos/hero-groot.webp" srcset="fotos/hero-klein.webp ${m.klein}w, fotos/hero-groot.webp ${m.breed}w" sizes="${m.sizes}" width="${m.breed}" height="${m.hoog}" fetchpriority="high" alt="">
    </picture>`;
}

function maakGegevens(s) {
  const thema = themaVan(s);
  const { galerijFotografen, hero: maten, ...teksten } = THEMAS[thema];
  const { hero, layout } = kiesVariant(s, varianten);
  const adresDelen = s.adres.split(", ");
  const [, straat, huisnummer] = adresDelen[0].match(/^(.*) (\d+\w*)$/);
  const NAV = { prijzen: ["diensten", "Prijzen"], uren: ["uren", "Openingsuren"], over: ["over", "Over ons"], contact: ["contact", "Contact"] };
  const telefoon = telBelgisch(s.telefoons[0]);

  // "Stabroek (Putte)" -> kijk alleen naar "Stabroek"
  const gemeenteInNaam = s.naam.toLowerCase().includes(s.gemeente.split(" (")[0].toLowerCase());

  // Open Graph heeft een volledig adres nodig (https://...). Dat ken je pas als de demo
  // op GitHub Pages staat; vul het dan in bij "demoAdressen" in instellingen.json.
  let adres = instellingen.demoAdressen[s.slug] ?? "";
  if (adres && !adres.endsWith("/")) adres += "/";

  const mailAdres = instellingen.eigenaarEmail;
  const onderwerp = encodeURIComponent(`Website voor ${s.naam}`);

  // Lege string ("") = dat onderdeel verschijnt niet op de site
  const noten = [];
  if (s.voetnootPrijzen) noten.push(`<p class="noot">${veilig(s.voetnootPrijzen)}</p>`);
  if (s.voorbeeldprijzen) noten.push('<p class="voorbeeldprijzen">Voorbeeldprijzen. De echte prijzen vul ik in na overleg.</p>');

  return {
    thema,
    ...teksten,
    hero,
    layout: layout.naam,
    secties: layout.secties,
    titel: maakTitel(s.titel, thema),
    jsonLd: maakJsonLd(s, adresDelen[0], adresDelen[1]),
    straat,
    huisnummer,
    postplaats: adresDelen[1],
    waarom: s.waarom.map((punt) => `<li class="punt" data-in>${veilig(punt)}</li>`).join("\n"),
    // het menu volgt de volgorde van de secties in deze lay-out
    navigatie: layout.secties.filter(([naam]) => NAV[naam]).map(([naam]) => `      <a href="#${NAV[naam][0]}">${NAV[naam][1]}</a>`).join("\n"),
    overGroot: s.overOns[0],
    overRest: s.overOns[1],
    kopContact: "Kom langs",
    ogAlt: `${hero.alt} (stockfoto)`,
    fotocredit: `Stockfoto's via Unsplash: ${[...new Set([hero.fotograaf, ...galerijFotografen])].join(", ")}.`,
    googleLink: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${s.naam}, ${s.adres}`),
    naam: s.naam,
    slug: s.slug,
    naamlang: (breedte(s.naam, thema) * 1.04).toFixed(2), // hele naam, met wat marge
    slogan: s.slogan,
    telefoon,
    paginaTitel: `${s.naam} | ${teksten.beroep} in ${s.gemeente} (voorbeeldsite)`,
    beschrijving: `${teksten.beroep} in ${s.gemeente}: prijzen, openingsuren en route naar ${adresDelen[0]}. Bel ${telefoon}. Voorbeeldsite gemaakt door Semir.`,
    ogAdres: adres,
    ogUrl: adres ? `<meta property="og:url" content="${veilig(adres)}">` : "",
    plaats: gemeenteInNaam ? "" : `<p class="plaats">${veilig(s.gemeente)}</p>`,
    adresTekst: s.adres,
    telLink: telLink(s.telefoons[0]),
    routeLink: "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(s.adres),
    boekingsknop: s.boekingslink
      ? `<a class="knop knop-rand" href="${veilig(s.boekingslink)}" ${naarBuiten}>Online boeken<span class="onzichtbaar"> (nieuw tabblad)</span></a>`
      : "",
    diensten: s.diensten.map((d) => `<div><dt>${veilig(d.dienst)}</dt><dd>${veilig(d.prijs)}</dd></div>`).join("\n"),
    prijsnoot: noten.join("\n"),
    uren: maakUren(s.openingsuren),
    urenKort: maakUrenKort(s.openingsuren),
    adres: `<p>${adresDelen.map(veilig).join("<br>")}</p>`,
    telefoons: `<p>${s.telefoons.map((t) => `<a href="tel:${telLink(t)}">${veilig(telBelgisch(t))}</a>`).join("<br>")}</p>`,
    socials: s.socials.length
      ? `<p class="socials">${s.socials.map((x) => `<a href="${veilig(x.url)}" ${naarBuiten}>${x.naam}<span class="onzichtbaar"> (nieuw tabblad)</span></a>`).join(" ")}</p>`
      : "",
    mailLink: `mailto:${mailAdres}?subject=${onderwerp}`,
    css: ["basis", thema].map((naam) => lees("template", "css", `${naam}.css`)).join("\n").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " "), // zonder commentaar en witruimte
    heroFoto: maakHero(hero, maten),
    fotos: lees("template", "onderdelen", `fotos-${thema}.html`).trimEnd().replace('class="galerij"', `class="galerij g-${layout.galerij}"`),
  };
}

// ---------- 4. Template invullen ----------

// Zet de template in elkaar: de hero en de secties van de gekozen lay-out, in de juiste volgorde
function stelSamen({ layout, secties }) {
  const stukken = secties.map(([naam, toon]) => lees("template", "secties", `${naam}.html`).replace("{{toon}}", toon));
  return lees("template", "index.html")
    .replace(/<!--(?!!)[\s\S]*?-->/g, "") // commentaar eerst weg, daar staat [[hero]] ook in
    .replace("[[hero]]", () => lees("template", "heros", `${layout}.html`))
    .replace("[[secties]]", () => stukken.join(""));
}

function vulIn(template, gegevens) {
  const waarde = (naam) => {
    // Typfout in de template? Dan stoppen we, liever dan een kapotte pagina maken.
    if (!(naam in gegevens)) throw new Error(`Onbekende plaatshouder in template: ${naam}`);
    return gegevens[naam];
  };
  return template
    .replace(/\{\{\{(\w+)\}\}\}|\{\{(\w+)\}\}/g, (_, html, tekst) =>
      html ? waarde(html) : veilig(waarde(tekst)))
    .replace(/<!--(?!!)[\s\S]*?-->/g, "") // uitleg voor jou weg; <!--! fotobronnen blijven staan
    .replace(/^\s*\n/gm, ""); // lege regels weg
}

function bouw(salon) {
  if (!salon.overOns.length) throw new Error(`${salon.slug}: "overOns" is nog leeg in salons.json`);
  const gegevens = maakGegevens(salon);
  const bron = (...pad) => join(ROOT, "template", ...pad);
  const doel = (...pad) => join(ROOT, "docs", salon.slug, ...pad);

  // Hier komt alles terecht; bestaande bestanden worden overschreven
  mkdirSync(doel("fonts"), { recursive: true });
  writeFileSync(doel("index.html"), vulIn(stelSamen(gegevens), gegevens));
  for (const bestand of ["script.js", "robots.txt"]) copyFileSync(bron(bestand), doel(bestand));
  copyFileSync(bron("onderdelen", `favicon-${gegevens.thema}.svg`), doel("favicon.svg"));
  copyFileSync(bron("fonts", gegevens.font), doel("fonts", gegevens.font)); // alleen het font van dit thema

  // De galerij van dit thema, plus alleen de gekozen hero-foto
  const fotos = bron("fotos", gegevens.thema);
  cpSync(fotos, doel("fotos"), { recursive: true, filter: (pad) => pad !== join(fotos, "hero") });
  for (const maat of ["groot.webp", "klein.webp", "mobiel.webp"]) {
    copyFileSync(join(fotos, "hero", `${gegevens.hero.bestand}-${maat}`), doel("fotos", `hero-${maat}`));
  }
  copyFileSync(join(fotos, "hero", `${gegevens.hero.bestand}-og.jpg`), doel("fotos", "og.jpg"));
  console.log(`Klaar: docs/${salon.slug}/`);
}

// ---------- 5. Starten ----------

const salons = JSON.parse(lees("data", "salons.json"));
const keuze = process.argv[2];
const teBouwen = keuze === "--alles" ? salons : salons.filter((s) => s.slug === keuze);

if (!teBouwen.length) {
  console.log("Kies een zaak:  node build.mjs <slug>   of   node build.mjs --alles\n");
  console.log(salons.map((s) => "  " + s.slug).join("\n"));
  process.exit(1);
}
teBouwen.forEach(bouw);

// Leeg bestand: zegt tegen GitHub Pages "geef alles gewoon zoals het is, zonder Jekyll".
// Bewust GEEN docs/index.html: salons mogen elkaars demo niet kunnen zien.
writeFileSync(join(ROOT, "docs", ".nojekyll"), "");

if (!instellingen.eigenaarEmail.includes("@")) {
  console.log("\nLet op: vul je e-mailadres nog in bij eigenaarEmail in data/instellingen.json.");
}

// Waarschuw als twee zaken in dezelfde gemeente te veel op elkaar lijken
const dubbels = zoekDubbels(salons, varianten);
if (dubbels.length) console.log("\nLet op, te gelijkend (draai zoek-zaad.mjs):\n  " + dubbels.join("\n  "));

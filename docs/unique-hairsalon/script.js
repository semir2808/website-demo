// De site werkt ook zonder dit script: dan is er gewoon geen live status,
// staat het menu altijd open en is er geen knop voor de lichte modus.

// ---------- 1. Live status: "Nu open · sluit om 19:00" ----------

const DAGEN = ["maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag", "zondag"];
const rijen = DAGEN.map((dag) => document.querySelector(`[data-dag="${dag}"]`));

// Welke dag en hoe laat is het in België? (ook juist voor een bezoeker in het buitenland)
function nuInBelgie() {
  const delen = new Intl.DateTimeFormat("nl-BE", {
    weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Brussels",
  }).formatToParts(new Date());
  const pak = (soort) => delen.find((deel) => deel.type === soort).value;
  return { dag: DAGEN.indexOf(pak("weekday")), uur: `${pak("hour")}:${pak("minute")}` };
}

// Uren staan als "09:00" in de HTML. Tekst vergelijken werkt hier even goed als
// getallen vergelijken, want elk uur heeft evenveel tekens: "08:59" < "09:00".
function bepaalStatus({ dag, uur }) {
  const { van, tot } = rijen[dag].dataset;
  if (van && uur >= van && uur < tot) return { open: true, tekst: `Nu open · sluit om ${tot}` };
  if (van && uur < van) return { open: false, tekst: `Gesloten · opent vandaag om ${van}` };

  // Zoek de eerstvolgende dag waarop de zaak open is. % 7 springt van zondag terug naar maandag.
  for (let i = 1; i <= 7; i++) {
    const volgende = rijen[(dag + i) % 7].dataset;
    if (volgende.van) return { open: false, tekst: `Gesloten · opent ${volgende.dag} om ${volgende.van}` };
  }
  return { open: false, tekst: "Gesloten" };
}

function toonStatus() {
  const nu = nuInBelgie();
  const { open, tekst } = bepaalStatus(nu);
  rijen.forEach((rij, i) => {
    rij.classList.toggle("is-vandaag", i === nu.dag);
    // "vandaag" ook voor schermlezers
    if (i === nu.dag) rij.setAttribute("aria-current", "date");
    else rij.removeAttribute("aria-current");
  });
  for (const plek of document.querySelectorAll("[data-status]")) {
    plek.textContent = tekst;
    plek.classList.toggle("is-open", open);
    plek.hidden = false;
  }
}

toonStatus();
setInterval(toonStatus, 60_000); // elke minuut opnieuw

// ---------- 2. Hamburger-menu ----------

const hamburger = document.querySelector(".hamburger");
const menu = document.querySelector("#menu");

function zetMenu(open) {
  menu.classList.toggle("is-open", open);
  hamburger.setAttribute("aria-expanded", open); // vertelt een schermlezer of het open is
}

hamburger.addEventListener("click", () => zetMenu(!menu.classList.contains("is-open")));
menu.addEventListener("click", (e) => { if (e.target.closest("a")) zetMenu(false); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menu.classList.contains("is-open")) {
    zetMenu(false);
    hamburger.focus();
  }
});

// ---------- 3. Scroll-animatie ----------
// IntersectionObserver vertelt ons wanneer een element in beeld komt. Dat is veel lichter
// dan bij elke scrollbeweging zelf te rekenen. Wie bewegingen uitzet, krijgt er geen.

if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const kijker = new IntersectionObserver((items) => {
    for (const item of items) {
      if (!item.isIntersecting) continue;
      item.target.classList.add("is-in");
      kijker.unobserve(item.target); // één keer is genoeg
    }
  }, { rootMargin: "0px 0px -8% 0px" });
  document.documentElement.classList.add("beweeg");
  for (const el of document.querySelectorAll("[data-in]")) kijker.observe(el);
}

// ---------- 4. Lichte modus (alleen barbershop-thema) ----------
// localStorage onthoudt de keuze in de browser zelf. Dat is geen cookie: er wordt niets verstuurd.

const modusknop = document.querySelector(".modus");
if (modusknop) {
  const html = document.documentElement;
  const toonTekst = () => {
    modusknop.textContent = html.dataset.modus === "licht" ? "Donkere versie" : "Lichte versie";
  };
  modusknop.addEventListener("click", () => {
    if (html.dataset.modus === "licht") delete html.dataset.modus;
    else html.dataset.modus = "licht";
    try { localStorage.setItem("modus-" + html.dataset.slug, html.dataset.modus ?? "donker"); } catch {}
    toonTekst();
  });
  toonTekst();
}

// Toont de demo's op je eigen pc: http://localhost:3000/barbershop-hoevenen/
// Start: node bekijk.mjs     Stop: Ctrl + C
// "127.0.0.1" betekent: alleen deze pc kan erbij, niets staat online.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";

const DOCS = join(import.meta.dirname, "docs");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
};

createServer(async (vraag, antwoord) => {
  // new URL(...) haalt "../" uit het adres, zodat niemand buiten docs/ kan kijken
  let pad = new URL(vraag.url, "http://localhost").pathname;
  if (pad.endsWith("/")) pad += "index.html";
  try {
    const inhoud = await readFile(join(DOCS, pad));
    antwoord.writeHead(200, { "Content-Type": TYPES[extname(pad)] ?? "text/plain" });
    antwoord.end(inhoud);
  } catch {
    antwoord.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    antwoord.end("Niet gevonden. Vergeet de / op het einde niet.");
  }
}).listen(3000, "127.0.0.1", () => {
  console.log("Open http://localhost:3000/barbershop-hoevenen/");
});

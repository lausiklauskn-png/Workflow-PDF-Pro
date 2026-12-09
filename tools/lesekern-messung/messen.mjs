// Messung „Seiten putzen“ (native/lesekern/seite-putzen.js) am Messstand der Recherche-Sitzung O.
// Nur erfundene Briefe (briefe-bauen.mjs, byte-gleich aus Meine-Familienakte tools/ocr-vergleich).
// Bewertung (Zeichenfehler, Wortfehler, Feldtreffer) wie O's messen.mjs; Modell = das der App
// (upstream/workflow-pdf/vendor/tesseract/lang/deu.traineddata, tessdata_fast).
//
// Verfahren siehe VERFAHREN unten; „aus“ ist die Gegenprobe (Putzen aus → O's alte Werte).
// Dazu je Seite: Bild des Lesekerns == Bild aus O's ocr-kern.mjs (Pixel für Pixel)?
// Aufruf: node messen.mjs [heute,putzen6,aus,an,heute200,an200]  → ausgabe/ergebnis.md, ausgabe/ergebnis.json
import { createWorker } from "tesseract.js";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { vorbereiten as vorbereitenO } from "./ocr-kern-o.mjs";

const hier = (p) => fileURLToPath(new URL(p, import.meta.url));
await import("../../native/lesekern/seite-putzen.js"); // klassisches Skript: legt globalThis.WFPSeitePutzen an
const Kern = globalThis.WFPSeitePutzen;
const LANG = hier("../../upstream/workflow-pdf/vendor/tesseract/lang");
const WAHRHEIT = JSON.parse(readFileSync(hier("ausgabe/briefe/wahrheit.json"), "utf8"));
const leinwand = (w, h) => createCanvas(w, h);

// psm: Seitenaufteilung. Ohne Angabe nimmt tesseract.js 7 „6“ (ein Block) – so lesen die Apps heute.
// O's Messstand setzte „3“ (automatisch) für alle Verfahren.
const VERFAHREN = {
  heute:    { titel: "Heute in den Apps: 1800 px, PSM 6 (Vorgabe von tesseract.js), nicht geputzt", breite: 1800, psm: "6", putzen: false },
  putzen6:  { titel: "1800 px, PSM 6, geputzt", breite: 1800, psm: "6", putzen: true },
  aus:      { titel: "1800 px, PSM 3, nicht geputzt (= O's „A_heute“)", breite: 1800, psm: "3", putzen: false },
  an:       { titel: "1800 px, PSM 3, geputzt (= O's „L_heute_vor“, Lesekern ab Werk)", breite: 1800, psm: Kern.PARAMETER.psm, putzen: true },
  heute200: { titel: "200 dpi (Scanner des Kerns), PSM 6, nicht geputzt", dpi: 200, psm: "6", putzen: false },
  an200:    { titel: "200 dpi, PSM 3, geputzt (Lesekern ab Werk)", dpi: 200, psm: Kern.PARAMETER.psm, putzen: true },
};

function skal(c, f) {
  if (Math.abs(f - 1) < 0.01) return c;
  const o = createCanvas(Math.round(c.width * f), Math.round(c.height * f)), x = o.getContext("2d");
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0, o.width, o.height); return o;
}
async function seite(s, v) {
  const bild = await loadImage(readFileSync(hier(`ausgabe/briefe/${s.datei}`)));
  let c = createCanvas(bild.width, bild.height); c.getContext("2d").drawImage(bild, 0, 0);
  const dpiQuelle = bild.width / (s.breiteMm / 25.4);
  if (v.dpi) c = skal(c, v.dpi / dpiQuelle);
  const t0 = performance.now();
  let winkel = null, gleichO = null;
  if (v.putzen) {
    const r = Kern.putzen(c, { leinwand, breite: v.breite });
    winkel = r.winkel;
    if (v.breite) { // Gleichheitsprobe gegen O's Rechnung (nur wo O genau so gerechnet hat)
      const o = vorbereitenO(c, dpiQuelle, { breite: v.breite, vor: { farbe: true, hintergrund: true, gerade: true } }).canvas;
      const a = r.leinwand.getContext("2d").getImageData(0, 0, r.leinwand.width, r.leinwand.height).data;
      const b = o.getContext("2d").getImageData(0, 0, o.width, o.height).data;
      gleichO = a.length === b.length && Buffer.compare(Buffer.from(a.buffer), Buffer.from(b.buffer)) === 0;
    }
    c = r.leinwand;
  } else if (v.breite) c = skal(c, v.breite / c.width);
  const msPutzen = performance.now() - t0;
  return { png: c.toBuffer("image/png"), w: c.width, h: c.height, msPutzen, winkel, gleichO };
}

// Bewertung wie O's messen.mjs
const norm = (s) => s.normalize("NFC").replace(/[–—‐‑−]/g, "-").replace(/[„“”"]/g, '"').replace(/[‚‘’']/g, "'").replace(/\s+/g, " ").trim();
function levenshtein(a, b) {
  if (a.length < b.length) [a, b] = [b, a];
  let prev = new Int32Array(b.length + 1), cur = new Int32Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) { cur[0] = i; const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j++) { const k = prev[j - 1] + (ca === b.charCodeAt(j - 1) ? 0 : 1), d = prev[j] + 1, e = cur[j - 1] + 1; cur[j] = k < d ? (k < e ? k : e) : (d < e ? d : e); }
    [prev, cur] = [cur, prev]; }
  return prev[b.length];
}
function wortFehler(wahr, ocr) {
  const z = new Map(); for (const w of ocr.split(" ")) z.set(w, (z.get(w) || 0) + 1);
  const worte = wahr.split(" "); let fehlt = 0;
  for (const w of worte) { const n = z.get(w) || 0; if (n) z.set(w, n - 1); else fehlt++; }
  return fehlt / worte.length;
}
const felder = (f, ocr) => { const ohne = ocr.replace(/\s+/g, ""), o = {}; for (const [k, v] of Object.entries(f)) o[k] = ohne.includes(v.replace(/\s+/g, "")); return o; };
function zeilen(data) { // wie ocrZeilen der Apps: Sicherheit ≥ 30, mit Buchstabe/Ziffer
  const out = [];
  for (const bl of data.blocks || []) for (const pa of bl.paragraphs || []) for (const li of pa.lines || []) {
    const t = String(li.text || "").replace(/\s+/g, " ").trim();
    if (t && li.confidence >= 30 && /[\p{L}\p{N}]/u.test(t)) out.push(t);
  }
  return out;
}

const wahl = (process.argv[2] || Object.keys(VERFAHREN).join(",")).split(",");
const auftraege = []; for (const vk of wahl) for (const s of WAHRHEIT) auftraege.push({ vk, s });
const PARALLEL = Math.max(1, Math.min(4, availableParallelism()));
const erg = []; let naechster = 0;
async function arbeiter() {
  const w = await createWorker(["deu"], 1, { langPath: LANG, gzip: false, cacheMethod: "none" });
  while (naechster < auftraege.length) {
    const { vk, s } = auftraege[naechster++], v = VERFAHREN[vk];
    await w.setParameters({ tessedit_pageseg_mode: v.psm });
    const sb = await seite(s, v), t0 = performance.now();
    const r = await w.recognize(sb.png, {}, { blocks: true, text: true });
    const msOcr = performance.now() - t0, ocr = norm(zeilen(r.data).join(" ")), wahr = norm(s.text);
    erg.push({ verfahren: vk, datei: s.datei, id: s.id, stufe: s.stufe, schraeg: s.winkel, winkel: sb.winkel, gleichO: sb.gleichO,
      cer: levenshtein(wahr, ocr) / wahr.length, wer: wortFehler(wahr, ocr), felder: felder(s.felder, ocr), msPutzen: sb.msPutzen, msOcr, px: [sb.w, sb.h] });
  }
  await w.terminate();
}
await Promise.all(Array.from({ length: PARALLEL }, arbeiter));

const mw = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const median = (a) => { const b = [...a].sort((x, y) => x - y); return b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2; };
const pct = (x) => `${(x * 100).toFixed(1)} %`;
const md = [`Stand ${new Date().toISOString()} · ${WAHRHEIT.length} Seiten · ${PARALLEL} Erkennungen gleichzeitig auf ${availableParallelism()} Kernen`, "",
  "| Verfahren | Zeichenfehler Ø | mittel | stark | Wortfehler Ø | Feldtreffer | Putzen/Seite (Median) | Erkennung/Seite (Median) | Bild = O's Rechnung |",
  "|---|---|---|---|---|---|---|---|---|"];
for (const vk of wahl) {
  const e = erg.filter((x) => x.verfahren === vk), f = e.flatMap((x) => Object.values(x.felder)), g = e.filter((x) => x.gleichO !== null);
  md.push(`| ${vk} – ${VERFAHREN[vk].titel} | ${pct(mw(e.map((x) => x.cer)))} | ${pct(mw(e.filter((x) => x.stufe === "mittel").map((x) => x.cer)))} | ${pct(mw(e.filter((x) => x.stufe === "stark").map((x) => x.cer)))} | ${pct(mw(e.map((x) => x.wer)))} | ${f.filter(Boolean).length}/${f.length} | ${VERFAHREN[vk].putzen ? (median(e.map((x) => x.msPutzen)) / 1000).toFixed(2) + " s" : "–"} | ${(median(e.map((x) => x.msOcr)) / 1000).toFixed(1)} s | ${g.length ? `${g.filter((x) => x.gleichO).length}/${g.length}` : "–"} |`);
}
const winkel = erg.filter((x) => x.verfahren === "an");
if (winkel.length) md.push("", `Schräglage geschätzt (an): ${winkel.map((x) => `${x.datei.replace(".jpg", "")} ${x.winkel.toFixed(2)}° (wahr ${x.schraeg}°)`).join(" · ")}`);
mkdirSync(hier("ausgabe"), { recursive: true });
writeFileSync(hier("ausgabe/ergebnis.json"), JSON.stringify({ stand: new Date().toISOString(), parallel: PARALLEL, einzeln: erg }, null, 1));
writeFileSync(hier("ausgabe/ergebnis.md"), md.join("\n") + "\n");
console.log(md.join("\n"));

// Messung im Browser (Chromium headless) mit dem echten Bündel (www, vorher `npm run build:web`):
// O's 16 erfundene Briefe → Leinwand → Tesseract-Arbeitskraft der App (umhüllt vom Lesekern) → „Schnell“ (Tesseract) oder
// „Genau“ (PaddleOCR). Bewertung wie messen.mjs (Zeichenfehler, Wortfehler, Feldtreffer), dazu Zeit je Seite.
// Die Seite wird wie in der Android-App mit COOP/COEP ausgeliefert (mehrere Rechenfäden möglich); ISOLIERT=0 ohne.
//   node browser-messen.mjs [schnell1800,genau1800,genau300]   (WFP_CHROMIUM=… für einen eigenen Chromium)
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const hier = (p) => fileURLToPath(new URL(p, import.meta.url));
const { chromium } = createRequire(hier("../../package.json"))("playwright-core");
const WAHRHEIT = JSON.parse(readFileSync(hier("ausgabe/briefe/wahrheit.json"), "utf8"));
const ISOLIERT = process.env.ISOLIERT !== "0";
const VERFAHREN = {
  schnell1800: { titel: "Schnell (Tesseract) + Seiten putzen, 1800 px", leser: "schnell", breite: 1800 },
  genau1800: { titel: "Genau (PaddleOCR) + Seiten putzen, 1800 px", leser: "genau", breite: 1800 },
  genau300: { titel: "Genau (PaddleOCR) + Seiten putzen, 300 dpi (= O's „S_paddle_mobil_vor“)", leser: "genau", breite: 0 },
};
const wahl = (process.argv[2] || Object.keys(VERFAHREN).join(",")).split(",");

const www = hier("../../www"), briefe = hier("ausgabe/briefe");
const server = createServer(async (req, res) => { try {
  const pfad = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const [b, rel] = pfad.startsWith("/__briefe/") ? [briefe, pfad.slice(9)] : [www, pfad];
  const p = resolve(b, "." + rel); if (p !== b && !p.startsWith(b + "/")) throw Error();
  const f = p === www ? join(p, "index.html") : p;
  if (ISOLIERT && f.endsWith(".html")) { res.setHeader("Cross-Origin-Opener-Policy", "same-origin"); res.setHeader("Cross-Origin-Embedder-Policy", "credentialless"); } // wie Isolation.java der Android-App
  res.setHeader("Content-Type", ({ ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".jpg": "image/jpeg" })[extname(f)] || "application/octet-stream");
  res.end(await readFile(f));
} catch { res.statusCode = 404; res.end(); } });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {});
const erg = [];
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error("Seitenfehler:", e.message));
  await page.addInitScript(() => {
    const f = {}; for (const m of ["begin", "append", "finish", "abort", "save", "share", "print", "openLink"]) f[m] = async () => ({}); f.appInfo = async () => ({ version: "1.0.26" });
    window.Capacitor = { isNativePlatform: () => true, Plugins: { WorkflowFiles: f } };
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => window.__wfpdf && window.WFPLesekern && window.WFPPaddleLeser);
  const info = await page.evaluate(async () => {
    await new Promise((ok, nein) => { const s = document.createElement("script"); s.src = "vendor/tesseract/tesseract.min.js"; s.onload = ok; s.onerror = nein; document.head.appendChild(s); });
    const abs = (u) => new URL(u, location.href).href;
    window.__w = await window.Tesseract.createWorker("deu", 1, { workerPath: abs("vendor/tesseract/worker.min.js"), corePath: abs("vendor/tesseract/"), langPath: abs("vendor/tesseract/lang"), gzip: false, cacheMethod: "none" });
    const t0 = performance.now(); const r = await window.WFPPaddleLeser.vorbereiten();
    return { isoliert: self.crossOriginIsolated, kerne: navigator.hardwareConcurrency, threads: r.threads, ladenMs: performance.now() - t0 };
  });
  console.error(`crossOriginIsolated ${info.isoliert}, Kerne ${info.kerne}, onnxruntime-Fäden ${info.threads}, Modelle laden ${(info.ladenMs / 1000).toFixed(1)} s`);
  for (const vk of wahl) {
    const v = VERFAHREN[vk];
    for (const s of WAHRHEIT) {
      const r = await page.evaluate(async ({ datei, v }) => {
        window.WFPLesekern.waehlen(v.leser);
        const bild = await createImageBitmap(await (await fetch("/__briefe/" + datei)).blob());
        const f = v.breite ? v.breite / bild.width : 1, c = document.createElement("canvas");
        c.width = Math.round(bild.width * f); c.height = Math.round(bild.height * f);
        const x = c.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(bild, 0, 0, c.width, c.height); bild.close();
        const t0 = performance.now(), e = await window.__w.recognize(c, {}, { blocks: true, text: true }), ms = performance.now() - t0;
        const zeilen = [];
        for (const bl of e.data.blocks || []) for (const pa of bl.paragraphs || []) for (const li of pa.lines || []) {
          const t = String(li.text || "").replace(/\s+/g, " ").trim(); if (t && li.confidence >= 30 && /[\p{L}\p{N}]/u.test(t)) zeilen.push(t); }
        c.width = c.height = 0;
        const l = window.WFPLesekern.stand.letzte;
        const woerter = (e.data.woerter || []).map((w) => [w.text, w.sicher]);
        return { woerter, unsicher: (e.data.unsicher || []).length, schwelle: e.data.unsicherSchwelle, ocr: zeilen.join(" "), ms, leser: l.leser, ersatz: l.ersatz || null, msPutzen: l.ms, px: [c.width, c.height] };
      }, { datei: s.datei, v });
      erg.push({ verfahren: vk, ...s, ...r });
      process.stderr.write(".");
    }
    process.stderr.write("\n");
  }
} finally { await browser.close(); server.close(); }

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
const wortFehler = (wahr, ocr) => { const z = new Map(); for (const w of ocr.split(" ")) z.set(w, (z.get(w) || 0) + 1); const ws = wahr.split(" "); let f = 0; for (const w of ws) { const n = z.get(w) || 0; if (n) z.set(w, n - 1); else f++; } return f / ws.length; };
const felder = (f, ocr) => { const o = ocr.replace(/\s+/g, ""); return Object.values(f).map((v) => o.includes(v.replace(/\s+/g, ""))); };
const mw = (a) => a.reduce((x, y) => x + y, 0) / a.length, med = (a) => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; }, pct = (x) => `${(x * 100).toFixed(1)} %`;
const md = [`Stand ${new Date().toISOString()} · Chromium headless · ${WAHRHEIT.length} Seiten · Seite mit COOP/COEP: ${ISOLIERT ? "ja" : "nein"}`, "",
  "| Verfahren | Zeichenfehler Ø | mittel | stark | Wortfehler Ø | Feldtreffer | Zeit/Seite (Median, Putzen + Lesen) | Ersatz (Tesseract) |", "|---|---|---|---|---|---|---|---|"];
for (const vk of wahl) {
  const e = erg.filter((x) => x.verfahren === vk); for (const x of e) { const w = norm(x.text), o = norm(x.ocr); x.cer = levenshtein(w, o) / w.length; x.wer = wortFehler(w, o); x.f = felder(x.felder, o); }
  const f = e.flatMap((x) => x.f);
  md.push(`| ${VERFAHREN[vk].titel} | ${pct(mw(e.map((x) => x.cer)))} | ${pct(mw(e.filter((x) => x.stufe === "mittel").map((x) => x.cer)))} | ${pct(mw(e.filter((x) => x.stufe === "stark").map((x) => x.cer)))} | ${pct(mw(e.map((x) => x.wer)))} | ${f.filter(Boolean).length}/${f.length} | ${(med(e.map((x) => x.ms)) / 1000).toFixed(1)} s | ${e.filter((x) => x.ersatz).length} |`);
}
// „Unsichere Wörter“: jedes erkannte Wort ist richtig, wenn es (Satzzeichen am Rand weg) im wahren Text steht (Mehrfachmenge).
// Für jede Schwelle: gefunden = Anteil der falschen Wörter darunter; Fehlalarm = Anteil der richtigen unter den markierten. Beste = höchstes F1.
const rand = (w) => norm(w).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
md.push("", "Unsichere Wörter (Schwelle auf die Sicherheit 0–1):", "", "| Leser | Wörter | davon falsch | Schwelle im Kern | gefunden | Fehlalarm unter den markierten | beste Schwelle (F1) | gefunden | Fehlalarm |", "|---|---|---|---|---|---|---|---|---|");
for (const vk of wahl) {
  const e = erg.filter((x) => x.verfahren === vk), liste = [];
  for (const x of e) { const z = new Map(); for (const w of norm(x.text).split(" ").map(rand)) z.set(w, (z.get(w) || 0) + 1);
    for (const [t, s] of x.woerter) { const w = rand(t); if (!w) continue; const n = z.get(w) || 0; if (n) z.set(w, n - 1); liste.push({ s, falsch: !n, wort: w.length >= 3 && /\p{L}/u.test(w) }); } }
  for (const [art, l] of [["alle Wörter", liste], ["Wörter mit Buchstaben, ab 3 Zeichen", liste.filter((x) => x.wort)]]) {
    const falsch = l.filter((x) => x.falsch).length;
    const bei = (th) => { const m = l.filter((x) => x.s < th), tp = m.filter((x) => x.falsch).length; const rec = falsch ? tp / falsch : 0, prec = m.length ? tp / m.length : 0; return { rec, alarm: m.length ? 1 - prec : 0, f1: rec + prec ? 2 * rec * prec / (rec + prec) : 0 }; };
    let best = { th: 0, f1: -1 }; for (let th = 0.05; th <= 0.995; th += 0.01) { const b = bei(th); if (b.f1 > best.f1) best = { th: Math.round(th * 100) / 100, ...b }; }
    const k = bei(e[0]?.schwelle ?? 0.5);
    md.push(`| ${VERFAHREN[vk].titel} · ${art} | ${l.length} | ${falsch} | ${e[0]?.schwelle} | ${pct(k.rec)} | ${pct(k.alarm)} | ${best.th} | ${pct(best.rec)} | ${pct(best.alarm)} |`);
  }
}
mkdirSync(hier("ausgabe"), { recursive: true });
writeFileSync(hier("ausgabe/browser-ergebnis.json"), JSON.stringify(erg.map(({ text, ...r }) => r), null, 1));
writeFileSync(hier("ausgabe/browser-ergebnis.md"), md.join("\n") + "\n");
console.log(md.join("\n"));

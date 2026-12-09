// Gemeinsamer Kern der Texterkennung für den Messstand (Vorverarbeitung + Tesseract). Reines JS auf Canvas-Pixeln:
// dieselben Schritte laufen im Browser auf einem HTMLCanvasElement (getImageData/putImageData) – so ließe sich der Kern
// als EIN Baustein in alle Apps legen (wie das Tresor-Paket).
import { createCanvas } from "@napi-rs/canvas";

// ---------- Vorverarbeitung (reines JS, so auch im Browser auf einem Canvas machbar) ----------
export function grauAus(img, farbe) {
  const { width: w, height: h, data: d } = img, g = new Uint8ClampedArray(w * h);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) {
    // Farbmuster entfernen: der hellste Kanal. Farbige Sicherheitsmuster/Wasserzeichen sind in mindestens einem Kanal hell,
    // schwarze Schrift in keinem.
    g[j] = farbe ? Math.max(d[i], d[i + 1], d[i + 2]) : 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  }
  return { g, w, h };
}
export function hintergrund({ g, w, h }) {
  // Papierhelligkeit schätzen: grob verkleinern (Maximum je Kachel), Maximum der Nachbarn, glätten; dann teilen.
  const k = 16, nw = Math.ceil(w / k), nh = Math.ceil(h / k), m = new Float32Array(nw * nh);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y / k) | 0) * nw + ((x / k) | 0), v = g[y * w + x]; if (v > m[i]) m[i] = v; }
  const fil = (a, f) => { const b = new Float32Array(a.length); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { let s = f === "max" ? 0 : 0, n = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = y + dy, xx = x + dx; if (yy < 0 || yy >= nh || xx < 0 || xx >= nw) continue; const v = a[yy * nw + xx]; if (f === "max") s = Math.max(s, v); else { s += v; n++; } } b[y * nw + x] = f === "max" ? s : s / n; } return b; };
  const bg = fil(fil(m, "max"), "mittel");
  const out = new Uint8ClampedArray(w * h), hist = new Uint32Array(256);
  for (let y = 0; y < h; y++) {
    const fy = Math.min(nh - 1.001, Math.max(0, y / k - 0.5)), y0 = fy | 0, ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(nw - 1.001, Math.max(0, x / k - 0.5)), x0 = fx | 0, tx = fx - x0, i = y0 * nw + x0;
      const b = (bg[i] * (1 - tx) + bg[i + 1] * tx) * (1 - ty) + (bg[i + nw] * (1 - tx) + bg[i + nw + 1] * tx) * ty;
      const v = Math.min(255, (g[y * w + x] / Math.max(40, b)) * 255); out[y * w + x] = v; hist[v | 0]++;
    }
  }
  // Kontrast strecken: dunkelste 0,3 % → schwarz; heller als 92 % des Papiers → weiß (blasser Thermodruck wird kräftig)
  let n = 0, lo = 0; const grenze = w * h * 0.003; while (lo < 255 && (n += hist[lo]) < grenze) lo++;
  const hi = 235, s = 255 / Math.max(20, hi - lo);
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) * s;
  return { g: out, w, h };
}
export function winkelSchaetzen({ g, w, h }) {
  // Projektionsprofil: Winkel, bei dem die Zeilensummen am „schärfsten“ sind (Summe der Quadrate)
  // jede Zeile, jede 4. Spalte, Fächer 1 px hoch (jede n-te Zeile + breite Fächer täuscht bei 0° eine Spitze vor)
  const pkt = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x += 4) if (g[y * w + x] < 110) pkt.push(x, y);
  const guete = (grad) => { const a = grad * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), off = w * Math.abs(s) + 5, bins = new Float64Array(Math.ceil(h + 2 * off) + 10);
    for (let i = 0; i < pkt.length; i += 2) bins[(pkt[i + 1] * c - pkt[i] * s + off) | 0]++;
    let q = 0; for (const b of bins) q += b * b; return q; };
  let best = 0, bq = -1;
  for (let a = -4; a <= 4.001; a += 0.1) { const q = guete(a); if (q > bq) { bq = q; best = a; } }
  const grob = best;
  for (let a = grob - 0.1; a <= grob + 0.1; a += 0.02) { const q = guete(a); if (q > bq) { bq = q; best = a; } }
  return best;
}
export function alsCanvas({ g, w, h }) {
  const c = createCanvas(w, h), x = c.getContext("2d"), img = x.createImageData(w, h);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) { img.data[i] = img.data[i + 1] = img.data[i + 2] = g[j]; img.data[i + 3] = 255; }
  x.putImageData(img, 0, 0); return c;
}
export function grauVonCanvas(c) { return grauAus(c.getContext("2d").getImageData(0, 0, c.width, c.height), false); }
export function drehen(c, grad) {
  // Entzerren: zurückdrehen (rotate(+grad) im Bild hebt eine Schräglage von -grad auf), Rand weiß
  const o = createCanvas(c.width, c.height), x = o.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, o.width, o.height); x.imageSmoothingQuality = "high";
  x.translate(o.width / 2, o.height / 2); x.rotate(grad * Math.PI / 180); x.translate(-o.width / 2, -o.height / 2); x.drawImage(c, 0, 0); return o;
}
export function skalieren(c, f) {
  if (Math.abs(f - 1) < 0.01) return c;
  const o = createCanvas(Math.round(c.width * f), Math.round(c.height * f)), x = o.getContext("2d");
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0, o.width, o.height); return o;
}
export function sauvola({ g, w, h }, fenster = 25, k = 0.2) {
  const W = w + 1, S = new Float64Array(W * (h + 1)), Q = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) { let s = 0, q = 0; for (let x = 0; x < w; x++) { const v = g[y * w + x]; s += v; q += v * v; S[(y + 1) * W + x + 1] = S[y * W + x + 1] + s; Q[(y + 1) * W + x + 1] = Q[y * W + x + 1] + q; } }
  const r = fenster >> 1, out = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) { const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), n = (y1 - y0) * (x1 - x0);
      const s = S[y1 * W + x1] - S[y0 * W + x1] - S[y1 * W + x0] + S[y0 * W + x0], q = Q[y1 * W + x1] - Q[y0 * W + x1] - Q[y1 * W + x0] + Q[y0 * W + x0];
      const m = s / n, sd = Math.sqrt(Math.max(0, q / n - m * m)); out[y * w + x] = g[y * w + x] > m * (1 + k * (sd / 128 - 1)) ? 255 : 0; } }
  return { g: out, w, h };
}


/** Seite für die Erkennung vorbereiten. c: Canvas der Seite, dpiQuelle: Auflösung, v: { breite?, vor?: { farbe, hintergrund, gerade, dpi, sauvola } } */
export function vorbereiten(c, dpiQuelle, v = {}) {
  let winkel = null;
  if (v.breite) c = skalieren(c, v.breite / c.width);
  if (v.vor) {
    const o = v.vor;
    let gr = grauAus(c.getContext("2d").getImageData(0, 0, c.width, c.height), !!o.farbe);
    if (o.hintergrund) gr = hintergrund(gr);
    c = alsCanvas(gr);
    if (o.gerade) { winkel = winkelSchaetzen(gr); if (Math.abs(winkel) >= 0.15) c = drehen(c, -winkel); }
    if (o.dpi) c = skalieren(c, o.dpi / dpiQuelle);
    if (o.sauvola) c = alsCanvas(sauvola(grauVonCanvas(c), Math.round(25 * c.width / 2480) | 1));
  }
  return { canvas: c, winkel };
}

/** Zeilen wie ocrZeilen in den Apps (Sicherheit ≥ 30, mit Buchstabe/Ziffer), mit Lage in Prozent. */
export function zeilenAus(data, w, h) {
  const out = [];
  for (const bl of data.blocks || []) for (const pa of bl.paragraphs || []) for (const li of pa.lines || []) {
    const t = String(li.text || "").replace(/\s+/g, " ").trim();
    if (t && li.confidence >= 30 && /[\p{L}\p{N}]/u.test(t)) out.push({ text: t, y: li.bbox.y0 / h * 100, x: li.bbox.x0 / w * 100 });
  }
  return out;
}

// Trennblatt zum Ausdrucken für „Stapel prüfen“ (native/trennblatt.pdf). Derselbe QR-Code wie in der Familienakte
// („FA-TRENNBLATT-1“, nie ändern): ein Blatt gilt für beide Apps. QR mit qrcode.js und PDF mit pdf-lib aus dem Kern
// (upstream/workflow-pdf/vendor, nur gelesen). Prüft, dass das Muster TRENNBLATT_QR des übernommenen Kerns
// (native/stapel-kern/erkennung.mjs) genau dem erzeugten QR-Code entspricht.
// Aufruf: node tools/native/trennblatt-erzeugen.mjs [--pruefen]   (--pruefen: Muster und Datei vergleichen, nichts schreiben)
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const VENDOR = path.join(ROOT, 'upstream/workflow-pdf/vendor');
const ZIEL = path.join(ROOT, 'native/trennblatt.pdf');
const laden = (datei, name) => { const ctx = { self: {}, window: {} }; vm.createContext(ctx); vm.runInContext(readFileSync(datei, 'utf8') + `;this.__x = typeof ${name} !== "undefined" ? ${name} : (self.${name} || window.${name}); this.__datum = (t) => new Date(t); this.__liste = (...a) => a;`, ctx); return Object.assign(ctx.__x, { __datum: ctx.__datum, __liste: ctx.__liste }); };

export async function kern() { return import(path.join(ROOT, 'native/stapel-kern/erkennung.mjs')); }
export async function qrMatrix() {
  const lib = await kern(), qrcode = laden(path.join(VENDOR, 'qrcode.js'), 'qrcode');
  const q = qrcode(2, 'Q'); q.addData(lib.TRENNBLATT_INHALT); q.make();
  const n = q.getModuleCount(), zeilen = [];
  for (let r = 0; r < n; r++) { let s = ''; for (let c = 0; c < n; c++) s += q.isDark(r, c) ? '#' : '.'; zeilen.push(s); }
  return zeilen;
}
export async function trennblattPdf() {
  const { PDFDocument, StandardFonts, rgb, __datum: datum, __liste: liste } = laden(path.join(VENDOR, 'pdf-lib.min.js'), 'PDFLib');
  const doc = await PDFDocument.create();
  doc.setTitle('Trennblatt – Familienakte · Workflow PDF Pro'); doc.setProducer('Workflow PDF Pro'); doc.setCreator('Workflow PDF Pro · Trennblatt');
  doc.setCreationDate(datum('2026-12-09T00:00:00Z')); doc.setModificationDate(datum('2026-12-09T00:00:00Z'));
  const seite = doc.addPage(liste(595.28, 841.89));
  const fett = await doc.embedFont(StandardFonts.HelveticaBold), normal = await doc.embedFont(StandardFonts.Helvetica);
  const mitte = (text, schrift, groesse, y, farbe = rgb(0, 0, 0)) => seite.drawText(text, { x: (595.28 - schrift.widthOfTextAtSize(text, groesse)) / 2, y, size: groesse, font: schrift, color: farbe });
  mitte('TRENNBLATT', fett, 72, 712);
  mitte('– Familienakte · Workflow PDF Pro –', fett, 24, 664);
  const m = await qrMatrix(), n = m.length;
  const qr = (feld, x0, y0) => { for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m[r][c] === '#') seite.drawRectangle({ x: x0 + c * feld, y: y0 + (n - 1 - r) * feld, width: feld + 0.05, height: feld + 0.05, color: rgb(0, 0, 0) }); };
  qr(10, (595.28 - n * 10) / 2, 330);
  const zeilen = ['Zwischen zwei Briefe in den Scanner legen.', 'Die App trennt den Stapel an dieser Stelle', 'und lässt dieses Blatt weg.', '', 'Nur einseitig drucken – immer wieder verwendbar.'];
  zeilen.forEach((z, i) => z && mitte(z, normal, 16, 270 - i * 24, rgb(0.15, 0.15, 0.15)));
  mitte('FA-TRENNBLATT-1', normal, 9, 32, rgb(0.4, 0.4, 0.4));
  qr(4, (595.28 - n * 4) / 2, 50);
  return await doc.save({ useObjectStreams: false });
}
export async function pruefen() {
  const lib = await kern(), m = await qrMatrix();
  if (m.join('\n') !== lib.TRENNBLATT_QR.join('\n')) throw new Error('TRENNBLATT_QR im Stapel-Kern weicht vom erzeugten QR-Code ab');
  const soll = Buffer.from(await trennblattPdf()), ist = readFileSync(ZIEL);
  if (!soll.equals(ist)) throw new Error('native/trennblatt.pdf ist nicht das erzeugte Blatt (node tools/native/trennblatt-erzeugen.mjs)');
  return createHash('sha256').update(ist).digest('hex');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (!process.argv.includes('--pruefen')) writeFileSync(ZIEL, await trennblattPdf());
    console.log('✓ Trennblatt (QR „FA-TRENNBLATT-1“) stimmt, sha256 ' + await pruefen());
  } catch (e) { console.error('✗ ' + e.message); process.exit(1); }
}

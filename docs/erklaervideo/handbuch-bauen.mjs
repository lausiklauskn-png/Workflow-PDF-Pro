// Baut ein erfundenes, langes Handbuch (84 Seiten) für das Kapitel „Übersetzen“: _roh/Handbuch Gartenpumpe GP-40.pdf
// Nur erfundener Text. Aufruf: node docs/erklaervideo/handbuch-bauen.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
const HIER = path.dirname(fileURLToPath(import.meta.url));
const SEITEN = 84;
const KAP = ['Sicherheit', 'Lieferumfang', 'Aufstellen', 'Anschließen', 'Erste Inbetriebnahme', 'Bedienung', 'Wartung', 'Winterlager', 'Störungen beheben', 'Technische Daten', 'Ersatzteile', 'Entsorgung'];
const SATZ = ['Lesen Sie diesen Abschnitt vollständig, bevor Sie die Pumpe einschalten.', 'Stellen Sie die Pumpe auf einen ebenen, trockenen Untergrund.', 'Der Saugschlauch darf nicht geknickt werden.',
  'Prüfen Sie vor jedem Start den Wasserstand im Vorfilter.', 'Ziehen Sie vor allen Arbeiten den Netzstecker.', 'Die Pumpe ist nicht für Trinkwasser geeignet.', 'Reinigen Sie den Filter nach jeweils zwanzig Betriebsstunden.',
  'Lagern Sie das Gerät frostfrei und entleeren Sie es vorher vollständig.', 'Verwenden Sie nur Ersatzteile aus der Liste in diesem Handbuch.', 'Bei ungewöhnlichen Geräuschen schalten Sie die Pumpe sofort aus.'];
const pdf = await PDFDocument.create(); const f = await pdf.embedFont(StandardFonts.Helvetica), fett = await pdf.embedFont(StandardFonts.HelveticaBold);
for (let s = 0; s < SEITEN; s++) {
  const p = pdf.addPage([595, 842]);
  if (s === 0) {
    p.drawRectangle({ x: 0, y: 560, width: 595, height: 282, color: rgb(.11, .36, .55) });
    p.drawText('Gartenpumpe GP-40', { x: 56, y: 700, size: 38, font: fett, color: rgb(1, 1, 1) });
    p.drawText('Bedienungsanleitung', { x: 56, y: 655, size: 22, font: f, color: rgb(1, 1, 1) });
    p.drawText('Musterwerk Gartentechnik (erfunden) · Ausgabe 2026', { x: 56, y: 600, size: 12, font: f, color: rgb(1, 1, 1) });
    p.drawText('Bitte vor dem ersten Gebrauch lesen und aufbewahren.', { x: 56, y: 500, size: 14, font: f });
    continue;
  }
  const k = Math.floor((s - 1) / 7), u = (s - 1) % 7;
  p.drawText(`${k + 1}  ${KAP[k % KAP.length]}`, { x: 56, y: 780, size: u === 0 ? 24 : 12, font: fett, color: rgb(.11, .36, .55) });
  let y = u === 0 ? 735 : 750;
  for (let a = 0; a < 6; a++) {
    p.drawText(`${k + 1}.${u * 6 + a + 1}  ${['Hinweis', 'Schritt', 'Achtung', 'Tipp'][(s + a) % 4]}`, { x: 56, y, size: 13, font: fett }); y -= 20;
    for (let z = 0; z < 4; z++) { p.drawText(SATZ[(s * 3 + a * 5 + z) % SATZ.length], { x: 56, y, size: 11, font: f }); y -= 16; }
    y -= 14;
  }
  p.drawText(`Gartenpumpe GP-40 · Seite ${s + 1} von ${SEITEN} · erfundenes Beispiel`, { x: 56, y: 40, size: 9, font: f, color: rgb(.4, .4, .4) });
}
fs.mkdirSync(path.join(HIER, '_roh'), { recursive: true });
const ziel = path.join(HIER, '_roh', 'Handbuch Gartenpumpe GP-40.pdf'); fs.writeFileSync(ziel, await pdf.save());
console.log(ziel, fs.statSync(ziel).size, 'Bytes,', SEITEN, 'Seiten');

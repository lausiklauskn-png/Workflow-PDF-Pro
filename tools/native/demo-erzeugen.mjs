// Demo-Bestand für den Demo-Modus (native/native-demo.js): erfundene PDFs, selbst erzeugt mit pdf-lib (gepinnt in package.json).
// NUR erfundene Namen, Adressen und Zahlen – das Repo ist öffentlich. Reproduzierbar: gleiche Fassung von pdf-lib → gleiche Bytes.
// Die gescannte Seite ist ein Bild ohne Textebene: die Schrift wird hier selbst gerastert (Glyphen aus NotoSans des Kerns,
// upstream/workflow-pdf/vendor/fonts, nur gelesen), leicht schief und mit festem Rauschen – zum Ausprobieren von „OCR“.
// Aufruf: node tools/native/demo-erzeugen.mjs [--pruefen]   (--pruefen: nichts schreiben, Dateien und Liste vergleichen)
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts, rgb, PDFName, PDFString, PDFArray } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ZIEL = path.join(ROOT, 'native/demo');
const DATUM = new Date('2026-12-21T00:00:00Z');
const A4 = [595.28, 841.89];

// Die erfundene Familie und ihre Absender
const EMPF = ['Familie Elvira und Jonas Brennwald', 'Amselweg 7', '12345 Musterstadt'];
const ABS = {
  lindenhof: ['Hausverwaltung Lindenhof GmbH', 'Ahornallee 12', '12345 Musterstadt', 'Telefon 0123 456780'],
  hausrat: ['Sonnenfeld Hausrat Versicherung AG', 'Postfach 10 20 30', '54321 Erfundenheim', 'Telefon 0800 0000 111'],
  finanzamt: ['Finanzamt Musterstadt-Nord', 'Am Steuerplatz 1', '12345 Musterstadt', 'Telefon 0123 9990'],
  bank: ['Bank Erfundenheim eG', 'Marktstraße 3', '54321 Erfundenheim', 'Telefon 0321 77 88 99'],
  praxis: ['Praxis Dr. Mira Sonnberg', 'Allgemeinmedizin', 'Lindenstraße 40', '12345 Musterstadt'],
  kasse: ['Krankenkasse Beispielland', 'Geschäftsstelle Musterstadt', 'Gesundweg 5', '12345 Musterstadt'],
  stadtwerke: ['Stadtwerke Musterstadt', 'Kundenservice', 'Energieweg 2', '12345 Musterstadt'],
  depot: ['Bank Erfundenheim eG', 'Wertpapierservice', 'Marktstraße 3', '54321 Erfundenheim'],
  schule: ['Grundschule am Lindenpark', 'Sekretariat', 'Parkweg 9', '12345 Musterstadt']
};

async function neu(titel) {
  const doc = await PDFDocument.create();
  doc.setTitle(titel); doc.setAuthor('Workflow PDF Pro – Demo (erfunden)'); doc.setProducer('Workflow PDF Pro');
  doc.setCreator('Workflow PDF Pro · Demo'); doc.setCreationDate(DATUM); doc.setModificationDate(DATUM);
  const f = { n: await doc.embedFont(StandardFonts.Helvetica), b: await doc.embedFont(StandardFonts.HelveticaBold) };
  return { doc, f };
}
const speichern = doc => doc.save({ useObjectStreams: false });

// Zeilen umbrechen auf Breite
function umbrechen(text, font, size, breite) {
  const out = [];
  for (const absatz of text.split('\n')) {
    let z = '';
    for (const w of absatz.split(' ')) { const t = z ? z + ' ' + w : w; if (z && font.widthOfTextAtSize(t, size) > breite) { out.push(z); z = w; } else z = t; }
    out.push(z);
  }
  return out;
}

/* Ein Brief nach DIN 5008 (vereinfacht): Absender oben rechts, Rücksendezeile, Anschrift, Ort/Datum, Betreff, Text.
   Gibt die Seite und die nächste freie y-Lage zurück. */
function briefkopf(seite, f, abs, ort, datum, betreff) {
  const schwarz = rgb(0.1, 0.1, 0.1), grau = rgb(0.35, 0.35, 0.35);
  abs.forEach((z, i) => seite.drawText(z, { x: 360, y: 790 - i * 13, size: i ? 9.5 : 11, font: i ? f.n : f.b, color: i ? grau : schwarz }));
  seite.drawText(abs[0] + ' · ' + abs.slice(-2, -1)[0], { x: 70, y: 690, size: 7, font: f.n, color: grau });
  seite.drawLine({ start: { x: 70, y: 686 }, end: { x: 300, y: 686 }, thickness: 0.4, color: grau });
  EMPF.forEach((z, i) => seite.drawText(z, { x: 70, y: 670 - i * 14, size: 11, font: f.n, color: schwarz }));
  seite.drawText(ort + ', ' + datum, { x: 360, y: 590, size: 10.5, font: f.n, color: schwarz });
  seite.drawText(betreff, { x: 70, y: 556, size: 12, font: f.b, color: schwarz });
  return 526;
}
function absatz(seite, f, text, y, opt = {}) {
  const size = opt.size || 10.5;
  for (const z of umbrechen(text, opt.font || f.n, size, opt.breite || 455)) { seite.drawText(z, { x: opt.x || 70, y, size, font: opt.font || f.n, color: rgb(0.1, 0.1, 0.1) }); y -= size * 1.45; }
  return y - 6;
}
function brief(doc, f, b) {
  const seiten = [];
  let seite = doc.addPage(A4); seiten.push(seite);
  let y = briefkopf(seite, f, b.abs, b.ort || 'Musterstadt', b.datum, b.betreff);
  for (const t of b.text) {
    if (y < 120) { seite = doc.addPage(A4); seiten.push(seite); seite.drawText(b.abs[0] + ' · ' + b.betreff + ' · Seite ' + seiten.length, { x: 70, y: 800, size: 8, font: f.n, color: rgb(0.4, 0.4, 0.4) }); y = 770; }
    y = absatz(seite, f, t, y);
  }
  y = absatz(seite, f, 'Mit freundlichen Grüßen', y - 6);
  absatz(seite, f, b.gruss || b.abs[0], y - 20);
  seiten.forEach((s, i) => s.drawText('Erfundenes Demo-Dokument · Seite ' + (i + 1) + ' von ' + seiten.length, { x: 70, y: 36, size: 7.5, font: f.n, color: rgb(0.5, 0.5, 0.5) }));
  return seiten;
}

// ---------- Die Dokumente ----------
const BRIEFE = {
  nebenkosten: { abs: ABS.lindenhof, datum: '14.03.2026', betreff: 'Nebenkostenabrechnung 2025 – Wohnung Amselweg 7, 2. OG links', text: [
    'Sehr geehrte Frau Brennwald, sehr geehrter Herr Brennwald,',
    'anbei erhalten Sie die Abrechnung der Betriebskosten für den Zeitraum 01.01.2025 bis 31.12.2025. Die Kosten wurden nach Wohnfläche (78,4 m²) und nach Verbrauch verteilt.',
    'Heizung und Warmwasser: 1.142,60 Euro · Wasser und Abwasser: 386,15 Euro · Müllabfuhr: 211,40 Euro · Hausreinigung und Garten: 298,70 Euro · Versicherungen des Gebäudes: 164,30 Euro.',
    'Summe Ihres Anteils: 2.203,15 Euro. Geleistete Vorauszahlungen: 2.160,00 Euro. Es ergibt sich eine Nachzahlung von 43,15 Euro.',
    'Bitte überweisen Sie den Betrag bis zum 15.04.2026 auf das Ihnen bekannte Konto. Ab dem 01.05.2026 beträgt Ihre monatliche Vorauszahlung 185,00 Euro.',
    'Die Belege können Sie nach Absprache in unserem Büro einsehen.'] },
  hausrat: { abs: ABS.hausrat, ort: 'Erfundenheim', datum: '02.11.2026', betreff: 'Ihre Hausratversicherung HR-2048-1177: Beitrag ab 01.01.2027', text: [
    'Sehr geehrte Familie Brennwald,',
    'zum 01.01.2027 passen wir die Beiträge in der Hausratversicherung an. Grund sind gestiegene Kosten für Reparaturen und Ersatz.',
    'Ihr neuer Jahresbeitrag beträgt 148,20 Euro statt bisher 139,80 Euro. Die Versicherungssumme bleibt bei 62.000 Euro, der Schutz gegen Fahrraddiebstahl ist weiter eingeschlossen.',
    'Sie können der Anpassung bis zum 31.12.2026 widersprechen. Dann endet der Vertrag zum 01.01.2027.',
    'Bei Fragen erreichen Sie uns werktags von 8 bis 18 Uhr.'] },
  steuer: { abs: ABS.finanzamt, datum: '21.07.2026', betreff: 'Bescheid für 2025 über Einkommensteuer – Steuernummer 123/456/78901', text: [
    'Sehr geehrte Frau Brennwald, sehr geehrter Herr Brennwald,',
    'die Einkommensteuer für das Jahr 2025 wird festgesetzt auf 6.412,00 Euro. Darauf angerechnet werden die einbehaltene Lohnsteuer von 7.096,00 Euro.',
    'Es ergibt sich eine Erstattung von 684,00 Euro. Der Betrag wird auf Ihr Konto bei der Bank Erfundenheim eG überwiesen.',
    'Rechtsbehelfsbelehrung: Gegen diesen Bescheid ist der Einspruch zulässig. Er ist bis zum 21.08.2026 beim Finanzamt Musterstadt-Nord schriftlich einzureichen.',
    'Dieser Bescheid wurde maschinell erstellt und ist ohne Unterschrift gültig.'] },
  bank: { abs: ABS.bank, ort: 'Erfundenheim', datum: '30.09.2026', betreff: 'Kontoauszug Nr. 9/2026 – Girokonto 4711 0815', text: [
    'Guten Tag Familie Brennwald,',
    'hier ist Ihr Kontoauszug für September 2026.',
    '01.09. Miete Hausverwaltung Lindenhof  -860,00 Euro',
    '03.09. Gehalt Musterwerk GmbH  +2.940,00 Euro',
    '05.09. Stadtwerke Musterstadt Abschlag  -96,00 Euro',
    '12.09. Musikschule Klangwiese Beitrag  -38,50 Euro',
    '18.09. Erstattung Finanzamt Musterstadt-Nord  +684,00 Euro',
    '27.09. Sonnenfeld Hausrat Versicherung  -139,80 Euro',
    'Alter Kontostand 1.215,30 Euro · Neuer Kontostand 3.705,00 Euro.',
    'Ab dem 01.11.2026 senken wir den Zinssatz für Überziehungen auf 9,9 Prozent.'] },
  praxis: { abs: ABS.praxis, datum: '08.12.2026', betreff: 'Terminbestätigung Vorsorgeuntersuchung', gruss: 'Ihr Praxisteam Dr. Sonnberg', text: [
    'Liebe Frau Brennwald,',
    'wir bestätigen Ihren Termin zur Vorsorgeuntersuchung am 12.01.2027 um 09:30 Uhr.',
    'Bitte kommen Sie nüchtern und bringen Sie Ihre Versichertenkarte sowie den Impfpass mit.',
    'Falls Sie den Termin nicht wahrnehmen können, sagen Sie bitte bis zum 08.01.2027 ab.'] }
};
// Der Stapel: drei Briefe in einer Datei (ungetrennt), wie aus dem Scanner mit Texterkennung
const STAPEL = [
  { abs: ABS.stadtwerke, datum: '04.12.2026', betreff: 'Abschlag Strom und Gas ab Januar 2027', text: [
    'Sehr geehrter Herr Brennwald,', 'ab dem 15.01.2027 beträgt Ihr monatlicher Abschlag für Strom und Gas 104,00 Euro.',
    'Der Betrag wird wie bisher von Ihrem Konto abgebucht. Ihre Kundennummer: 700 123 456.'] },
  { abs: ABS.depot, ort: 'Erfundenheim', datum: '01.12.2026', betreff: 'Depotauszug zum 30.11.2026 – Depot 55 66 77', text: [
    'Sehr geehrte Frau Brennwald,', 'hier ist Ihr Depotauszug. Bestand zum 30.11.2026:',
    ...Array.from({ length: 22 }, (_, i) => `Position ${i + 1}: Erfundener Fonds ${String.fromCharCode(65 + i)} · ${(12 + i * 3.5).toFixed(2).replace('.', ',')} Anteile · Kurswert ${(410 + i * 97.25).toFixed(2).replace('.', ',')} Euro`),
    'Gesamtwert des Depots: 32.017,00 Euro.'] },
  { abs: ABS.schule, datum: '10.12.2026', betreff: 'Einladung zum Elternabend der Klasse 3b', gruss: 'Frau Kiesling, Klassenleitung 3b', text: [
    'Liebe Eltern der Klasse 3b,', 'wir laden Sie herzlich zum Elternabend am 20.01.2027 um 19:00 Uhr im Raum 12 ein.',
    'Themen: Klassenfahrt im Mai, Lesepaten, Wahl der Elternvertretung.', 'Bitte geben Sie den Abschnitt bis zum 15.01.2027 zurück.'] }
];

async function briefPdf(b) { const { doc, f } = await neu(b.betreff); brief(doc, f, b); return speichern(doc); }

async function stapelPdf() {
  const { doc, f } = await neu('Stapel – drei Briefe ungetrennt');
  for (const b of STAPEL) brief(doc, f, b);
  return speichern(doc);
}

// Mehrseitig: Mietvertrag, sechs Seiten mit großen Seitenzahlen (zum Ordnen, Drehen, Zusammenführen)
async function mietvertragPdf() {
  const { doc, f } = await neu('Mietvertrag Amselweg 7 (6 Seiten)');
  const teile = [
    ['§ 1 Mietsache', 'Vermietet wird die Wohnung im 2. Obergeschoss links, Amselweg 7, 12345 Musterstadt, bestehend aus drei Zimmern, Küche, Bad und Balkon, Wohnfläche 78,4 m². Mitvermietet sind ein Kellerabteil (Nr. 7) und ein Fahrradstellplatz.'],
    ['§ 2 Mietzeit', 'Das Mietverhältnis beginnt am 01.04.2021 und läuft auf unbestimmte Zeit. Es kann von beiden Seiten mit gesetzlicher Frist gekündigt werden.'],
    ['§ 3 Miete', 'Die monatliche Grundmiete beträgt 860,00 Euro. Hinzu kommt eine Vorauszahlung auf die Betriebskosten von 180,00 Euro. Die Miete ist bis zum dritten Werktag eines Monats zu zahlen.'],
    ['§ 4 Kaution', 'Die Mieter leisten eine Kaution von 2.580,00 Euro. Sie wird auf einem getrennten Konto angelegt und nach Ende des Mietverhältnisses mit Zinsen zurückgezahlt.'],
    ['§ 5 Schönheitsreparaturen und Hausordnung', 'Die Hausordnung ist Bestandteil dieses Vertrags. Ruhezeiten von 22 bis 6 Uhr. Das Treppenhaus wird im wöchentlichen Wechsel gereinigt.'],
    ['§ 6 Unterschriften', 'Musterstadt, 15.03.2021\n\nHausverwaltung Lindenhof GmbH (Vermieterin)\n\nElvira Brennwald · Jonas Brennwald (Mieter)']
  ];
  teile.forEach(([titel, text], i) => {
    const s = doc.addPage(A4);
    s.drawText('Mietvertrag über Wohnraum', { x: 70, y: 790, size: 16, font: f.b });
    s.drawText('Hausverwaltung Lindenhof GmbH und Familie Brennwald · erfunden', { x: 70, y: 770, size: 9, font: f.n, color: rgb(0.4, 0.4, 0.4) });
    s.drawText(titel, { x: 70, y: 720, size: 13, font: f.b });
    absatz(s, f, text, 696);
    const zahl = String(i + 1);
    s.drawText(zahl, { x: (A4[0] - f.b.widthOfTextAtSize(zahl, 120)) / 2, y: 260, size: 120, font: f.b, color: rgb(0.86, 0.89, 0.95) });
    s.drawText('Seite ' + zahl + ' von 6', { x: 70, y: 36, size: 9, font: f.n, color: rgb(0.4, 0.4, 0.4) });
  });
  return speichern(doc);
}

// Formular (AcroForm). leer: alle Felder leer; sonst ausgefüllt.
async function formularPdf(art) {
  const ausgefuellt = art === 'ausgefuellt';
  const titel = ausgefuellt ? 'Anmeldung Musikschule Klangwiese (ausgefüllt)' : 'Antrag auf Bewohnerparken (leer)';
  const { doc, f } = await neu(titel);
  const s = doc.addPage(A4), form = doc.getForm();
  s.drawText(ausgefuellt ? 'Musikschule Klangwiese (erfunden)' : 'Stadt Musterstadt · Straßenverkehrsamt (erfunden)', { x: 70, y: 790, size: 10, font: f.n, color: rgb(0.35, 0.35, 0.35) });
  s.drawText(ausgefuellt ? 'Anmeldung zum Unterricht' : 'Antrag auf einen Bewohnerparkausweis', { x: 70, y: 760, size: 17, font: f.b });
  const felder = ausgefuellt
    ? [['Name des Kindes', 'kind', 'Lotta Brennwald'], ['Geburtsdatum', 'geburt', '03.06.2018'], ['Instrument', 'instrument', 'Geige'],
       ['Name der Eltern', 'eltern', 'Elvira und Jonas Brennwald'], ['Anschrift', 'anschrift', 'Amselweg 7, 12345 Musterstadt'], ['Telefon', 'telefon', '0123 4455667'],
       ['Beginn', 'beginn', '01.02.2027']]
    : [['Name, Vorname', 'name', ''], ['Anschrift (Hauptwohnsitz)', 'anschrift', ''], ['Amtliches Kennzeichen', 'kennzeichen', ''],
       ['Fahrzeughalter (falls abweichend)', 'halter', ''], ['Telefon', 'telefon', ''], ['E-Mail', 'mail', ''], ['Gültig ab', 'ab', '']];
  let y = 712;
  for (const [label, id, wert] of felder) {
    s.drawText(label, { x: 70, y: y + 22, size: 9.5, font: f.n, color: rgb(0.25, 0.25, 0.25) });
    const tf = form.createTextField(id); tf.setText(wert || undefined);
    tf.addToPage(s, { x: 70, y, width: 440, height: 20, font: f.n, borderColor: rgb(0.55, 0.55, 0.6), borderWidth: 0.8, backgroundColor: rgb(0.97, 0.97, 1) });
    y -= 52;
  }
  const haken = ausgefuellt ? [['Einverstanden mit Fotos für die Schulzeitung', 'fotos', true], ['Lastschrift erlaubt', 'lastschrift', true]]
    : [['Ich bin mit Hauptwohnsitz in der Zone gemeldet', 'zone', false], ['Ich habe keinen privaten Stellplatz', 'stellplatz', false]];
  for (const [label, id, an] of haken) {
    const cb = form.createCheckBox(id); cb.addToPage(s, { x: 70, y, width: 14, height: 14, borderColor: rgb(0.4, 0.4, 0.45), borderWidth: 0.8 }); if (an) cb.check();
    s.drawText(label, { x: 92, y: y + 3, size: 10, font: f.n }); y -= 30;
  }
  s.drawText(ausgefuellt ? 'Musterstadt, 09.12.2026 · Unterschrift: E. Brennwald' : 'Ort, Datum, Unterschrift: ______________________________', { x: 70, y: y - 30, size: 10, font: f.n });
  s.drawText('Erfundenes Demo-Formular', { x: 70, y: 36, size: 7.5, font: f.n, color: rgb(0.5, 0.5, 0.5) });
  form.updateFieldAppearances(f.n);
  return speichern(doc);
}

// Mit Markierungen: der Kontoauszug mit gelben Markierungen (Highlight-Anmerkungen mit Erscheinungsbild) und einer Notiz
async function markiertPdf() {
  const { doc, f } = await neu('Kontoauszug September 2026 (mit Markierungen)');
  const b = { ...BRIEFE.bank, betreff: 'Kontoauszug Nr. 9/2026 – Girokonto 4711 0815 (markiert)' };
  const [s] = brief(doc, f, b);
  // Lage der markierten Zeilen: Absätze ab y=526, je 10,5*1,45+6
  const zeilenY = i => 526 - i * (10.5 * 1.45 + 6);
  const markieren = (i, farbe, notiz) => {
    const y = zeilenY(i), text = b.text[i], w = f.n.widthOfTextAtSize(text, 10.5);
    const rect = [68, y - 3, 72 + w, y + 11];
    const bw = (rect[2] - rect[0]).toFixed(2), bh = (rect[3] - rect[1]).toFixed(2);
    const strom = doc.context.flateStream(`/GS0 gs ${farbe.join(' ')} rg 0 0 ${bw} ${bh} re f`, { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, Number(bw), Number(bh)],
      Resources: { ExtGState: { GS0: { Type: 'ExtGState', BM: 'Multiply', CA: 1, ca: 0.45 } } } });
    const apRef = doc.context.register(strom);
    const quad = [rect[0], rect[3], rect[2], rect[3], rect[0], rect[1], rect[2], rect[1]];
    const annot = doc.context.obj({ Type: 'Annot', Subtype: 'Highlight', Rect: rect, QuadPoints: quad, C: farbe, CA: 0.45, F: 4,
      T: PDFString.of('Elvira'), Contents: PDFString.of(notiz), M: PDFString.of('D:20261221000000Z'), AP: { N: apRef } });
    const ref = doc.context.register(annot);
    let annots = s.node.lookup(PDFName.of('Annots'));
    if (!(annots instanceof PDFArray)) { annots = doc.context.obj([]); s.node.set(PDFName.of('Annots'), annots); }
    annots.push(ref);
  };
  markieren(3, [1, 0.92, 0.23], 'Gehalt eingegangen');
  markieren(6, [1, 0.92, 0.23], 'Erstattung Steuer – passt zum Bescheid');
  markieren(9, [1, 0.6, 0.6], 'Überziehungszins prüfen');
  return speichern(doc);
}

// ---------- Gescannter Brief: Bild ohne Textebene ----------
const SCAN_TEXT = ['Krankenkasse Beispielland', 'Geschäftsstelle Musterstadt · Gesundweg 5', '', 'Familie Brennwald', 'Amselweg 7', '12345 Musterstadt', '',
  'Musterstadt, 26.11.2026', '', 'Ihre Bonuskarte 2026', '', 'Sehr geehrte Frau Brennwald,', 'für Ihre Vorsorge erhalten Sie',
  'eine Bonuszahlung von 60,00 Euro.', 'Der Betrag wird bis zum 31.12.2026', 'auf Ihr Konto überwiesen.', '', 'Mit freundlichen Grüßen', 'Ihre Krankenkasse Beispielland'];

function rastern(font, zeilen, B, H) {
  const px = new Float32Array(B * H);                // Deckung 0..1
  const sub = 4;                                     // Unterzeilen je Pixel
  const winkel = 0.35 * Math.PI / 180, cw = Math.cos(winkel), sw = Math.sin(winkel);
  let y0 = 150;
  for (const zeile of zeilen) {
    const groesse = zeile === SCAN_TEXT[0] || zeile === 'Ihre Bonuskarte 2026' ? 46 : 36;
    if (!zeile) { y0 += groesse * 0.9; continue; }
    const s = groesse / font.unitsPerEm, run = font.layout(zeile);
    let xPen = 140;
    const kanten = [];                              // [x0,y0,x1,y1,richtung] in Pixeln
    run.glyphs.forEach((g, gi) => {
      const pos = run.positions[gi];
      let cx = 0, cy = 0, sx = 0, sy = 0; const pts = [];
      const T = (x, y) => { const X = xPen + (x + pos.xOffset) * s, Y = y0 - (y + pos.yOffset) * s; return [X * cw - Y * sw + 40, X * sw + Y * cw]; };
      const linie = (a, b) => { if (a[1] !== b[1]) kanten.push(a[1] < b[1] ? [a[0], a[1], b[0], b[1], 1] : [b[0], b[1], a[0], a[1], -1]); };
      for (const c of g.path.commands) {
        const a = c.args;
        if (c.command === 'moveTo') { if (pts.length) linie(T(cx, cy), T(sx, sy)); cx = sx = a[0]; cy = sy = a[1]; pts.push(1); }
        else if (c.command === 'lineTo') { linie(T(cx, cy), T(a[0], a[1])); cx = a[0]; cy = a[1]; }
        else if (c.command === 'quadraticCurveTo') { let p = T(cx, cy); for (let k = 1; k <= 8; k++) { const t = k / 8, u = 1 - t; const q = T(u * u * cx + 2 * u * t * a[0] + t * t * a[2], u * u * cy + 2 * u * t * a[1] + t * t * a[3]); linie(p, q); p = q; } cx = a[2]; cy = a[3]; }
        else if (c.command === 'bezierCurveTo') { let p = T(cx, cy); for (let k = 1; k <= 10; k++) { const t = k / 10, u = 1 - t; const q = T(u * u * u * cx + 3 * u * u * t * a[0] + 3 * u * t * t * a[2] + t * t * t * a[4], u * u * u * cy + 3 * u * u * t * a[1] + 3 * u * t * t * a[3] + t * t * t * a[5]); linie(p, q); p = q; } cx = a[4]; cy = a[5]; }
        else if (c.command === 'closePath') { linie(T(cx, cy), T(sx, sy)); cx = sx; cy = sy; }
      }
      if (pts.length) linie(T(cx, cy), T(sx, sy));
      xPen += pos.xAdvance * s;
    });
    // Scanline mit Nonzero-Regel
    let ymin = Infinity, ymax = -Infinity; for (const k of kanten) { ymin = Math.min(ymin, k[1]); ymax = Math.max(ymax, k[3]); }
    for (let py = Math.max(0, Math.floor(ymin)); py < Math.min(H, Math.ceil(ymax)); py++) {
      for (let u = 0; u < sub; u++) {
        const yy = py + (u + 0.5) / sub, xs = [];
        for (const k of kanten) if (yy >= k[1] && yy < k[3]) xs.push([k[0] + (yy - k[1]) / (k[3] - k[1]) * (k[2] - k[0]), k[4]]);
        xs.sort((a, b) => a[0] - b[0]);
        let w = 0;
        for (let i = 0; i < xs.length - 1; i++) {
          w += xs[i][1]; if (!w) continue;
          const a = Math.max(0, xs[i][0]), b = Math.min(B, xs[i + 1][0]);
          for (let x = Math.floor(a); x < Math.ceil(b); x++) { const d = Math.min(b, x + 1) - Math.max(a, x); if (d > 0) px[py * B + x] += d / sub; }
        }
      }
    }
    y0 += groesse * 1.45;
  }
  return px;
}
function png(B, H, grau) {
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = b => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const stueck = (typ, daten) => { const l = Buffer.alloc(4); l.writeUInt32BE(daten.length); const td = Buffer.concat([Buffer.from(typ), daten]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(B, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 0;
  const roh = Buffer.alloc((B + 1) * H); for (let y = 0; y < H; y++) grau.copy(roh, y * (B + 1) + 1, y * B, y * B + B);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), stueck('IHDR', ihdr), stueck('IDAT', deflateSync(roh)), stueck('IEND', Buffer.alloc(0))]);
}
async function scanPdf() {
  const font = fontkit.create(readFileSync(path.join(ROOT, 'upstream/workflow-pdf/vendor/fonts/NotoSans-Regular.ttf')));
  const B = 1240, H = 1754, dek = rastern(font, SCAN_TEXT, B, H), grau = Buffer.alloc(B * H);
  let z = 20261221;
  for (let i = 0; i < B * H; i++) {
    z = (Math.imul(z, 1103515245) + 12345) >>> 0;
    // leicht graues Papier (unten dunkler, in Stufen) und vereinzelte Staubpunkte – wenig Rauschen, damit die Datei klein bleibt
    const rausch = (z >>> 16) % 97 === 0 ? -60 : 0, papier = 242 - Math.floor(Math.floor(i / B) / H * 5) * 2;
    grau[i] = Math.max(0, Math.min(255, Math.round(papier - Math.min(1, dek[i]) * 205 + rausch)));
  }
  const { doc } = await neu('Gescannter Brief – Krankenkasse Beispielland');
  const bild = await doc.embedPng(png(B, H, grau));
  doc.addPage(A4).drawImage(bild, { x: 0, y: 0, width: A4[0], height: A4[1] });
  return speichern(doc);
}

// ---------- Liste ----------
export const ORDNER = ['Wohnen', 'Finanzen', 'Gesundheit', 'Posteingang'];
export const DOKUMENTE = [
  { datei: 'nebenkosten-2025.pdf', name: 'Nebenkostenabrechnung 2025', ordner: 'Wohnen', art: 'brief', machen: () => briefPdf(BRIEFE.nebenkosten) },
  { datei: 'hausrat-beitrag-2027.pdf', name: 'Hausratversicherung – Beitrag 2027', ordner: 'Wohnen', art: 'brief', machen: () => briefPdf(BRIEFE.hausrat) },
  { datei: 'mietvertrag-6-seiten.pdf', name: 'Mietvertrag Amselweg 7 (6 Seiten)', ordner: 'Wohnen', art: 'mehrseitig', machen: mietvertragPdf },
  { datei: 'steuerbescheid-2025.pdf', name: 'Steuerbescheid 2025', ordner: 'Finanzen', art: 'brief', machen: () => briefPdf(BRIEFE.steuer) },
  { datei: 'kontoauszug-markiert.pdf', name: 'Kontoauszug September 2026 (mit Markierungen)', ordner: 'Finanzen', art: 'markiert', machen: markiertPdf },
  { datei: 'praxis-termin.pdf', name: 'Praxis Dr. Sonnberg – Terminbestätigung', ordner: 'Gesundheit', art: 'brief', machen: () => briefPdf(BRIEFE.praxis) },
  { datei: 'krankenkasse-gescannt.pdf', name: 'Krankenkasse – gescannter Brief', ordner: 'Gesundheit', art: 'scan', machen: scanPdf },
  { datei: 'stapel-3-briefe.pdf', name: 'Stapel – drei Briefe ungetrennt', ordner: 'Posteingang', art: 'stapel', machen: stapelPdf },
  { datei: 'formular-bewohnerparken-leer.pdf', name: 'Antrag Bewohnerparken (leer)', ordner: 'Posteingang', art: 'formular-leer', machen: () => formularPdf('leer') },
  { datei: 'formular-musikschule-ausgefuellt.pdf', name: 'Anmeldung Musikschule (ausgefüllt)', ordner: 'Posteingang', art: 'formular-ausgefuellt', machen: () => formularPdf('ausgefuellt') }
];
const sha = b => createHash('sha256').update(b).digest('hex');

export async function erzeugen() {
  const dateien = new Map(), liste = [];
  for (const d of DOKUMENTE) { const bytes = Buffer.from(await d.machen()); dateien.set(d.datei, bytes); liste.push({ datei: d.datei, name: d.name, ordner: d.ordner, art: d.art, bytes: bytes.length, sha256: sha(bytes) }); }
  const manifest = Buffer.from(JSON.stringify({ fassung: 1, hinweis: 'Erfundene Demo-Dokumente (tools/native/demo-erzeugen.mjs). Keine echten Personen, Firmen oder Adressen.', ordner: ORDNER, dokumente: liste }, null, 2) + '\n');
  dateien.set('demo.json', manifest);
  return dateien;
}
export async function pruefen() {
  const soll = await erzeugen(), ist = readdirSync(ZIEL).sort();
  if (ist.join('|') !== [...soll.keys()].sort().join('|')) throw new Error('native/demo enthält andere Dateien als erzeugt: ' + ist.join(', '));
  for (const [name, bytes] of soll) if (!bytes.equals(readFileSync(path.join(ZIEL, name)))) throw new Error('native/demo/' + name + ' ist nicht die erzeugte Datei (node tools/native/demo-erzeugen.mjs)');
  return sha(soll.get('demo.json'));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (!process.argv.includes('--pruefen')) {
      const d = await erzeugen(); rmSync(ZIEL, { recursive: true, force: true }); mkdirSync(ZIEL, { recursive: true });
      for (const [name, bytes] of d) writeFileSync(path.join(ZIEL, name), bytes);
    }
    console.log('✓ Demo-Bestand (' + DOKUMENTE.length + ' Dokumente, ' + ORDNER.length + ' Ordner) stimmt, demo.json sha256 ' + await pruefen());
  } catch (e) { console.error('✗ ' + (e.stack || e.message)); process.exit(1); }
}

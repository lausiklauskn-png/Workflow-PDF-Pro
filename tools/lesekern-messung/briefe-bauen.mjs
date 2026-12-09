// Baut erfundene deutsche Briefe, Bescheide, Rechnungen und einen Kassenbon – sauber gesetzt mit 300 dpi –
// und verschlechtert sie wie einen Scan vom Dokumentenscanner (graues/getöntes Papier, Sicherheitsmuster, Wasserzeichen,
// blasser Thermodruck, Schräglage, Rauschen, Unschärfe, JPEG). Alle Namen, Nummern und Beträge sind ERFUNDEN.
// Ausgabe: ausgabe/briefe/<id>-<stufe>.jpg (das Seitenbild), .pdf (Bild-PDF ohne Textschicht wie Epson Smart Panel)
// und ausgabe/briefe/wahrheit.json (richtiger Text + Felder je Seite).
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { PDFDocument } from "pdf-lib";
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const DPI = 300, MM = DPI / 25.4, PT = DPI / 72;
const SCHRIFT = {
  sans: ["/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf", "Liberation Sans"],
  serif: ["/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf", "DejaVu Serif"],
  mono: ["/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf", "/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf", "Liberation Mono"],
  dsans: ["/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "DejaVu Sans"],
};
for (const [, [r, b, name]] of Object.entries(SCHRIFT)) { GlobalFonts.registerFromPath(r, name); GlobalFonts.registerFromPath(b, name); }

// ---------- Zufall mit festem Startwert (jede Messung gleich) ----------
function zufall(saat) { let s = saat >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(r) { let u = 0, v = 0; while (u === 0) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

// ---------- Setzen: ein kleiner Satzspiegel, der den richtigen Text mitschreibt ----------
export class Blatt {
  constructor(breiteMm = 210, hoeheMm = 297) {
    this.w = Math.round(breiteMm * MM); this.h = Math.round(hoeheMm * MM);
    this.c = createCanvas(this.w, this.h); this.x = this.c.getContext("2d");
    this.x.fillStyle = "#fff"; this.x.fillRect(0, 0, this.w, this.h);
    this.zeilen = []; this.y = 20 * MM; this.links = 25 * MM; this.breite = this.w - 45 * MM; this.farbe = "#111";
  }
  font(pt, art = "sans", fett = false) { this.x.font = `${fett ? "bold " : ""}${pt * PT}px "${SCHRIFT[art][2]}"`; }
  // eine Zeile an fester Stelle (mm); zaehlt = in den richtigen Text aufnehmen
  text(t, xMm, yMm, pt = 10, art = "sans", fett = false, farbe = this.farbe, zaehlt = true) {
    this.font(pt, art, fett); this.x.fillStyle = farbe; this.x.textBaseline = "alphabetic";
    this.x.fillText(t, xMm * MM, yMm * MM); if (zaehlt) this.zeilen.push({ y: yMm, x: xMm, t });
  }
  // Absatz mit Umbruch ab der aktuellen Höhe
  absatz(t, pt = 10, art = "sans", fett = false, abstand = 1.35, xMm = null, breiteMm = null) {
    this.font(pt, art, fett);
    const x0 = xMm == null ? this.links : xMm * MM, bw = breiteMm == null ? this.breite : breiteMm * MM;
    const worte = t.split(/\s+/); let zeile = "";
    const zeilenH = pt * PT * abstand;
    const raus = (z) => { this.y += zeilenH; this.x.fillStyle = this.farbe; this.x.fillText(z, x0, this.y); this.zeilen.push({ y: this.y / MM, x: x0 / MM, t: z }); };
    for (const w of worte) { const probe = zeile ? `${zeile} ${w}` : w; if (this.x.measureText(probe).width > bw && zeile) { raus(zeile); zeile = w; } else zeile = probe; }
    if (zeile) raus(zeile);
    this.y += zeilenH * 0.45;
  }
  luecke(mm) { this.y += mm * MM; }
  // Tabelle: Spaltenbreiten in mm, Zeilen als Arrays; rechtsbündig für Spalten in rechts[]
  tabelle(spalten, zeilen, pt = 9, art = "sans", rechts = [], kopfFett = true, linien = true) {
    const x0 = this.links, zh = pt * PT * 1.7; this.font(pt, art);
    const gesamt = spalten.reduce((a, b) => a + b, 0) * MM;
    zeilen.forEach((z, i) => {
      const yo = this.y; this.y += zh; let x = x0;
      if (linien) { this.x.strokeStyle = "#555"; this.x.lineWidth = 2; this.x.beginPath(); this.x.moveTo(x0, yo); this.x.lineTo(x0 + gesamt, yo); this.x.stroke(); }
      const sichtbar = [];
      z.forEach((zelle, j) => {
        this.font(pt, art, kopfFett && i === 0); this.x.fillStyle = this.farbe;
        const bw = spalten[j] * MM, pad = 1.5 * MM;
        const tx = rechts.includes(j) ? x + bw - pad - this.x.measureText(zelle).width : x + pad;
        this.x.fillText(zelle, tx, this.y - zh * 0.3); if (zelle) sichtbar.push(zelle); x += bw;
      });
      if (linien) { let lx = x0; this.x.beginPath(); for (const s of [0, ...spalten]) { lx += s * MM; this.x.moveTo(lx, yo); this.x.lineTo(lx, this.y); } this.x.stroke(); }
      this.zeilen.push({ y: this.y / MM, x: x0 / MM, t: sichtbar.join(" ") });
    });
    if (linien) { this.x.beginPath(); this.x.moveTo(x0, this.y); this.x.lineTo(x0 + gesamt, this.y); this.x.stroke(); }
    this.y += 4 * MM;
  }
  // richtiger Text in Lesereihenfolge (oben → unten, in einer Höhe links → rechts)
  wahrheit() {
    const z = [...this.zeilen].sort((a, b) => (Math.abs(a.y - b.y) < 1.2 ? a.x - b.x : a.y - b.y));
    const out = []; let letzte = null;
    for (const e of z) { if (letzte && Math.abs(letzte.y - e.y) < 1.2) out[out.length - 1] += ` ${e.t}`; else out.push(e.t); letzte = e; }
    return out.join("\n");
  }
}

// ---------- Hintergründe, die VOR dem Text liegen (Muster auf dem Papier) ----------
function guilloche(b, farbe, dichte = 70) {
  const x = b.x; x.save(); x.strokeStyle = farbe; x.lineWidth = 2.2;
  for (let k = 0; k < dichte; k++) {
    x.beginPath(); const y0 = (k / dichte) * b.h, a = 25 + (k % 7) * 6, f = 0.004 + (k % 5) * 0.0011;
    for (let px = 0; px <= b.w; px += 6) { const y = y0 + a * Math.sin(px * f + k) + 12 * Math.sin(px * 0.017 + k * 0.3); if (px) x.lineTo(px, y); else x.moveTo(px, y); }
    x.stroke();
  }
  x.restore();
}
function punktraster(b, farbe, abstand = 14, r = 2.3) {
  const x = b.x; x.save(); x.fillStyle = farbe;
  for (let py = 0; py < b.h; py += abstand) for (let px = (py / abstand) % 2 ? abstand / 2 : 0; px < b.w; px += abstand) { x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
  x.restore();
}
function wasserzeichen(b, text, farbe, pt = 120, winkel = -35) {
  const x = b.x; x.save(); x.translate(b.w / 2, b.h / 2); x.rotate(winkel * Math.PI / 180);
  x.font = `bold ${pt * PT}px "Liberation Sans"`; x.fillStyle = farbe; x.textAlign = "center"; x.fillText(text, 0, 0); x.restore();
}
function logo(b, xMm, yMm, farbe) { const x = b.x; x.save(); x.fillStyle = farbe; x.beginPath(); x.arc(xMm * MM, yMm * MM, 9 * MM, 0, 7); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(xMm * MM, yMm * MM, 5 * MM, 0, 7); x.fill(); x.restore(); }

// ---------- Die erfundenen Unterlagen ----------
const ANSCHRIFT = ["Frau Lena Beispiel", "Ahornweg 17", "99999 Nordwalden"];
export function anschrift(b, absenderZeile) {
  b.text(absenderZeile, 25, 50, 7, "sans", false, "#333"); ANSCHRIFT.forEach((z, i) => b.text(z, 25, 58 + i * 5.2, 10.5));
}

export const DOKUMENTE = [
  { id: "steuerbescheid", art: "Bescheid", hintergrund: () => {}, papier: [226, 226, 222], schraeg: [1.0, 1.6], grau: true,
    felder: { datum: "14.11.2026", betrag: "1.284,37", aktenzeichen: "21/815/08150", iban: "DE12 5005 0000 0012 3456 78", frist: "16.12.2026" },
    bauen(b) {
      b.text("Steueramt Nordwalden", 25, 22, 15, "serif", true); b.text("Postfach 12 34 · 99990 Nordwalden", 25, 28, 8.5, "serif");
      anschrift(b, "Steueramt Nordwalden · Postfach 12 34 · 99990 Nordwalden");
      b.text("Steuernummer: 21/815/08150", 125, 58, 9.5); b.text("Datum: 14.11.2026", 125, 63.5, 9.5); b.text("Telefon: 0999 123-456", 125, 69, 9.5);
      b.y = 92 * MM; b.absatz("Bescheid für 2025 über Einkommensteuer und Solidaritätszuschlag", 12, "sans", true);
      b.absatz("Sehr geehrte Frau Beispiel, aufgrund Ihrer Erklärung vom 03.09.2026 wird die Steuer wie folgt festgesetzt. Die Festsetzung ist nach § 165 Abs. 1 AO teilweise vorläufig.", 10);
      b.tabelle([95, 35, 30], [["Festsetzung", "Einkommensteuer", "Soli"], ["festgesetzt werden", "4.917,00 €", "0,00 €"], ["ab Steuerabzug vom Lohn", "6.201,37 €", "0,00 €"], ["verbleibende Beträge", "-1.284,37 €", "0,00 €"]], 9.5, "sans", [1, 2]);
      b.absatz("Der Betrag von 1.284,37 € wird Ihnen auf das Konto DE12 5005 0000 0012 3456 78 erstattet. Bitte prüfen Sie den Bescheid.", 10);
      b.absatz("Rechtsbehelfsbelehrung: Gegen diesen Bescheid ist der Einspruch gegeben. Der Einspruch ist bis zum 16.12.2026 schriftlich oder elektronisch beim Steueramt Nordwalden einzulegen. Die Frist für die Einlegung des Einspruchs beträgt einen Monat nach Bekanntgabe.", 9.5);
      b.absatz("Erläuterungen: Die Aufwendungen für die doppelte Haushaltsführung konnten nur in Höhe von 2.430,00 € berücksichtigt werden, da die Fahrtkosten über 1.000 € nicht nachgewiesen wurden.", 9.5);
    } },
  { id: "rechnung", art: "Rechnung", papier: [250, 250, 248], schraeg: [0.5, 1.2], grau: false,
    felder: { datum: "02.12.2026", betrag: "2.381,43", aktenzeichen: "RE-2026-0412", iban: "DE89 3704 0044 0532 0130 00", frist: "16.12.2026" },
    hintergrund: (b) => { b.x.fillStyle = "#1f5aa6"; b.x.fillRect(0, 0, b.w, 12 * MM); wasserzeichen(b, "HB", "rgba(31,90,166,0.10)", 260, 0); },
    bauen(b) {
      logo(b, 180, 30, "#1f5aa6");
      b.text("Malerbetrieb Holm Beispiel GmbH", 25, 24, 14, "sans", true, "#1f5aa6"); b.text("Lindenstraße 4 · 99998 Südwalden · USt-IdNr. DE000111222", 25, 30, 8, "sans", false, "#333");
      anschrift(b, "Holm Beispiel GmbH · Lindenstraße 4 · 99998 Südwalden");
      b.text("Rechnung Nr. RE-2026-0412", 125, 58, 10, "sans", true); b.text("Rechnungsdatum: 02.12.2026", 125, 63.5, 9); b.text("Kundennummer: 30-5521", 125, 68.5, 9);
      b.y = 88 * MM; b.absatz("Rechnung für Malerarbeiten im Treppenhaus", 12, "sans", true);
      b.absatz("Wir bedanken uns für Ihren Auftrag und berechnen die folgenden Leistungen:", 9.5);
      b.tabelle([12, 88, 18, 20, 22], [["Pos.", "Leistung", "Menge", "Einzel", "Gesamt"], ["1", "Wände spachteln und schleifen", "46 m²", "8,90", "409,40"], ["2", "Dispersionsfarbe weiß, zweimal streichen", "46 m²", "12,40", "570,40"], ["3", "Geländer entrosten, Grundierung", "14 m", "18,75", "262,50"], ["4", "Lackierung Türzargen (6 Stück)", "6 St.", "79,50", "477,00"], ["5", "Abdeckarbeiten, Entsorgung", "1 psch.", "282,00", "282,00"]], 8, "sans", [2, 3, 4]);
      b.tabelle([140, 20], [["Nettobetrag", "2.001,20 €"], ["zzgl. 19 % USt.", "380,23 €"], ["Rechnungsbetrag", "2.381,43 €"]], 9, "sans", [1], false, false);
      b.absatz("Zahlbar ohne Abzug bis zum 16.12.2026 auf das Konto IBAN DE89 3704 0044 0532 0130 00, BIC COBADEFFXXX, Verwendungszweck RE-2026-0412.", 9.5);
      b.absatz("Gemäß § 14 Abs. 4 UStG weisen wir darauf hin, dass Sie die Rechnung zwei Jahre aufbewahren müssen. Lohnanteil für Ihre Steuererklärung (§ 35a EStG): 1.612,40 €.", 8);
    } },
  { id: "krankenkasse", art: "Bescheid", papier: [247, 250, 246], schraeg: [2.0, -1.8], grau: false,
    felder: { datum: "25.11.2026", betrag: "318,60", aktenzeichen: "K204918736", iban: "DE44 2005 0550 1234 5678 90", frist: "28.12.2026" },
    hintergrund: (b) => guilloche(b, "rgba(64,150,90,0.33)", 90),
    bauen(b) {
      b.text("BKK Lindenbach", 25, 22, 16, "dsans", true, "#2f7d47"); b.text("Die Betriebskrankenkasse für Nordwalden und Umgebung", 25, 28, 8.5, "dsans");
      anschrift(b, "BKK Lindenbach · Am Markt 9 · 99997 Lindenbach");
      b.text("Versichertennummer: K204918736", 120, 58, 9); b.text("Unser Zeichen: LB-7/ESt", 120, 63, 9); b.text("Lindenbach, 25.11.2026", 120, 68, 9);
      b.y = 88 * MM; b.absatz("Ihr Antrag auf Kostenübernahme – Bescheid", 12, "dsans", true);
      b.absatz("Sehr geehrte Frau Beispiel, wir haben Ihren Antrag vom 12.10.2026 auf Übernahme der Kosten für Physiotherapie geprüft. Wir übernehmen die Kosten in Höhe von 318,60 € abzüglich der gesetzlichen Zuzahlung.", 10, "dsans");
      b.tabelle([80, 30, 30], [["Leistung", "Anzahl", "Betrag"], ["Krankengymnastik", "6", "222,00 €"], ["Wärmetherapie", "6", "96,60 €"], ["Summe", "", "318,60 €"]], 9, "dsans", [1, 2]);
      b.absatz("Die Erstattung erfolgt auf Ihr Konto DE44 2005 0550 1234 5678 90. Bitte reichen Sie die Originalbelege bis zum 28.12.2026 ein, sonst können wir die Zahlung nicht anweisen.", 10, "dsans");
      b.absatz("Gegen diesen Bescheid können Sie innerhalb eines Monats nach Bekanntgabe Widerspruch erheben. Der Widerspruch ist schriftlich oder zur Niederschrift bei der BKK Lindenbach einzulegen.", 9, "dsans");
    } },
  { id: "kassenbon", art: "Kassenbon", papier: [253, 252, 247], schraeg: [0.8, 1.9], grau: true, thermo: true, breite: 80, hoehe: 190,
    felder: { datum: "05.12.2026", betrag: "47,86", aktenzeichen: "4711-0815" },
    hintergrund: () => {},
    bauen(b) {
      b.links = 5 * MM; b.breite = 70 * MM; const z = (t, pt = 8.5, fett = false) => { b.y += pt * PT * 1.45; b.text(t, 5, b.y / MM, pt, "mono", fett, "#222"); };
      b.y = 8 * MM; z("   MARKT AM ECK", 11, true); z("  Ahornweg 3, 99999 Nordwalden"); z("  Tel. 0999 / 44 55 66"); z(""); z("Bon-Nr. 4711-0815   Kasse 2");
      for (const [n, p] of [["Vollkornbrot 750g", "3,49"], ["Milch 3,5% 1l", "1,19"], ["Äpfel Elstar 1kg", "2,99"], ["Käse Gouda 400g", "4,79"], ["Kaffee gemahlen", "7,99"], ["Spülmittel", "1,45"], ["Tomaten 500g", "2,29"], ["Butter 250g", "2,39"], ["Rotwein Spätlese", "8,99"], ["Haferflocken", "1,09"], ["Zahnpasta", "1,95"], ["Gurken", "0,89"], ["Pfand", "0,75"], ["Mehl Type 405", "0,79"], ["Süßkartoffeln", "3,49"], ["Eier 10 St.", "3,33"]])
        z(`${n.padEnd(24, " ")}${p.padStart(7, " ")} A`);
      z("-----------------------------------"); z(`SUMME EUR${"47,86".padStart(22, " ")}`, 10, true); z("Gegeben EC-Karte          47,86");
      z("MwSt  netto   steuer   brutto"); z("A 7%  44,73    3,13     47,86"); z(""); z("05.12.2026  18:42   Kassierer 07"); z("Vielen Dank für Ihren Einkauf!");
    } },
  { id: "mahnung", art: "Mahnung", papier: [247, 240, 214], schraeg: [-1.2, 2.0], grau: false,
    felder: { datum: "30.11.2026", betrag: "612,40", aktenzeichen: "FS-77/2026-0193", iban: "DE27 1001 0010 0987 6543 21", frist: "14.12.2026" },
    hintergrund: (b) => { wasserzeichen(b, "KOPIE", "rgba(200,40,40,0.16)", 150); },
    bauen(b) {
      b.text("Forderungsstelle Süd", 25, 22, 15, "serif", true); b.text("Inkasso und Forderungsmanagement · Bergstraße 1 · 99996 Südheim", 25, 28, 8, "serif");
      anschrift(b, "Forderungsstelle Süd · Bergstraße 1 · 99996 Südheim");
      b.text("Aktenzeichen: FS-77/2026-0193", 118, 58, 9.5, "serif"); b.text("Datum: 30.11.2026", 118, 63.5, 9.5, "serif");
      b.y = 86 * MM; b.absatz("Zweite Mahnung – letzte Aufforderung vor gerichtlichem Mahnverfahren", 12, "serif", true);
      b.absatz("Sehr geehrte Frau Beispiel, trotz unserer Erinnerung vom 02.11.2026 konnten wir keinen Zahlungseingang feststellen. Wir fordern Sie auf, den offenen Betrag bis zum 14.12.2026 zu begleichen.", 10, "serif");
      b.tabelle([110, 40], [["Forderung", "Betrag"], ["Hauptforderung Rechnung 2026-338", "540,00 €"], ["Mahngebühren", "45,00 €"], ["Verzugszinsen (5 % über Basiszins)", "27,40 €"], ["Offener Gesamtbetrag", "612,40 €"]], 9.5, "serif", [1]);
      b.absatz("Bitte überweisen Sie 612,40 € auf das Konto IBAN DE27 1001 0010 0987 6543 21 unter Angabe des Aktenzeichens FS-77/2026-0193.", 10, "serif");
      b.absatz("Sollten Sie die Forderung bestreiten, teilen Sie uns dies bitte schriftlich mit. Nach fruchtlosem Fristablauf beantragen wir ohne weitere Ankündigung einen Mahnbescheid; dadurch entstehen Ihnen weitere Kosten.", 9.5, "serif");
    } },
  { id: "versicherung-klein", art: "Police", papier: [244, 246, 250], schraeg: [0.6, -1.4], grau: false,
    felder: { datum: "01.12.2026", betrag: "187,20", aktenzeichen: "HR-55.102.884", iban: "DE68 2105 0170 0012 3456 78", frist: "31.12.2026" },
    hintergrund: (b) => punktraster(b, "rgba(120,140,200,0.30)", 15, 2.4),
    bauen(b) {
      b.text("Hausrat Beispiel Versicherung AG", 25, 22, 13, "sans", true, "#24408e"); b.text("Kundenservice 0999 777 888 · Postfach 4 · 99995 Westwalden", 25, 27.5, 7.5);
      anschrift(b, "Hausrat Beispiel Versicherung AG · Postfach 4 · 99995 Westwalden");
      b.text("Versicherungsnummer HR-55.102.884", 118, 58, 8); b.text("Ausgestellt am 01.12.2026", 118, 62.5, 8);
      b.y = 80 * MM; b.absatz("Beitragsrechnung und Nachtrag zum Versicherungsschein", 11, "sans", true);
      b.tabelle([70, 40, 40], [["Baustein", "Versicherungssumme", "Jahresbeitrag"], ["Hausrat Grundschutz", "65.000 €", "142,80 €"], ["Fahrraddiebstahl", "1.500 €", "29,40 €"], ["Glasbruch", "–", "15,00 €"], ["Gesamt", "", "187,20 €"]], 8, "sans", [1, 2]);
      b.absatz("Der Jahresbeitrag von 187,20 € wird am 15.01.2027 von Ihrem Konto DE68 2105 0170 0012 3456 78 abgebucht (Mandatsreferenz HB-0099-1182).", 8);
      b.absatz("Wichtige Hinweise zu Ihrem Vertrag: Sie können den Vertrag zum Ablauf des Versicherungsjahres kündigen. Die Kündigung muss uns spätestens bis zum 31.12.2026 in Textform zugehen. Bei Beitragserhöhung steht Ihnen ein Sonderkündigungsrecht innerhalb eines Monats nach Zugang der Mitteilung zu.", 7);
      b.absatz("§ 1 Versicherte Sachen: Versichert ist der gesamte Hausrat in der im Versicherungsschein bezeichneten Wohnung. Dazu gehören alle Sachen, die dem Haushalt zur privaten Nutzung dienen, einschließlich Bargeld bis 1.500 € und Wertsachen bis 20 % der Versicherungssumme.", 7);
      b.absatz("§ 2 Versicherte Gefahren: Brand, Blitzschlag, Explosion, Einbruchdiebstahl, Raub, Vandalismus nach einem Einbruch, Leitungswasser, Sturm und Hagel. Schäden durch Überschwemmung sind nur mit dem Baustein Elementar versichert.", 7);
      b.absatz("§ 3 Obliegenheiten: Nach einem Schaden ist uns dieser unverzüglich anzuzeigen; Einbruchschäden sind zusätzlich der Polizei zu melden und eine Liste der abhandengekommenen Sachen ist einzureichen.", 7);
      b.absatz("Datenschutz: Informationen zur Verarbeitung Ihrer Daten finden Sie in unserem Merkblatt, das Sie jederzeit anfordern können. Ihre Hausrat Beispiel Versicherung AG.", 7);
    } },
  { id: "bussgeld", art: "Bescheid", papier: [236, 236, 236], schraeg: [-0.7, 1.3], grau: true, unscharf: true,
    felder: { datum: "19.11.2026", betrag: "58,50", aktenzeichen: "552.381.904.7", iban: "DE02 1203 0000 0000 2020 51", frist: "10.12.2026" },
    hintergrund: () => {},
    bauen(b) {
      b.text("Bußgeldstelle Kreis Musterau", 25, 22, 14, "sans", true); b.text("Ordnungsamt · Schlossplatz 2 · 99994 Musterau", 25, 27.5, 8.5);
      anschrift(b, "Kreis Musterau · Bußgeldstelle · Schlossplatz 2 · 99994 Musterau");
      b.text("Aktenzeichen 552.381.904.7", 120, 58, 9.5); b.text("Musterau, 19.11.2026", 120, 63.5, 9.5);
      b.y = 86 * MM; b.absatz("Bußgeldbescheid", 13, "sans", true);
      b.absatz("Ihnen wird vorgeworfen, am 21.10.2026 um 07:48 Uhr in Musterau, Hauptstraße 12, als Führerin des Pkw MU-LB 417 die zulässige Höchstgeschwindigkeit innerhalb geschlossener Ortschaften um 14 km/h überschritten zu haben. §§ 41 Abs. 1, 49 StVO; § 24 StVG.", 10);
      b.tabelle([100, 40], [["Festsetzung", "Betrag"], ["Geldbuße", "30,00 €"], ["Gebühr", "25,00 €"], ["Auslagen", "3,50 €"], ["Gesamtbetrag", "58,50 €"]], 9.5, "sans", [1]);
      b.absatz("Der Gesamtbetrag ist bis zum 10.12.2026 auf das Konto DE02 1203 0000 0000 2020 51 zu zahlen. Geben Sie bitte das Aktenzeichen an.", 10);
      b.absatz("Rechtsbehelfsbelehrung: Gegen diesen Bescheid kann innerhalb von zwei Wochen nach Zustellung Einspruch eingelegt werden. Der Bescheid wird rechtskräftig und vollstreckbar, wenn kein Einspruch eingelegt wird.", 9);
    } },
  { id: "kontoauszug", art: "Kontoauszug", papier: [236, 243, 250], schraeg: [0.9, -2.0], grau: false,
    felder: { datum: "30.11.2026", betrag: "2.914,08", aktenzeichen: "11/2026", iban: "DE75 5121 0800 1245 1261 99" },
    hintergrund: (b) => { b.x.fillStyle = "rgba(40,110,180,0.12)"; for (let i = 0; i < 18; i++) b.x.fillRect(0, (96 + i * 9.4) * MM, b.w, 4.7 * MM); },
    bauen(b) {
      b.text("Sparkasse Beispielstadt", 25, 20, 13, "sans", true, "#c00"); b.text("Kontoauszug 11/2026", 140, 20, 10, "sans", true);
      b.text("Lena Beispiel · IBAN DE75 5121 0800 1245 1261 99", 25, 30, 8.5); b.text("Erstellt am 30.11.2026", 140, 30, 8.5);
      b.y = 88 * MM;
      b.tabelle([20, 20, 88, 30], [["Buchung", "Valuta", "Vorgang", "Betrag EUR"],
        ["03.11.", "03.11.", "Lastschrift Stadtwerke Nordwalden Abschlag", "-84,00"], ["04.11.", "04.11.", "Gutschrift Gehalt November", "3.212,55"], ["05.11.", "05.11.", "Kartenzahlung Markt am Eck", "-47,86"],
        ["08.11.", "08.11.", "Dauerauftrag Miete Ahornweg 17", "-780,00"], ["10.11.", "10.11.", "Überweisung BKK Lindenbach Zuzahlung", "-20,00"], ["12.11.", "12.11.", "Lastschrift Hausrat Beispiel Versicherung", "-187,20"],
        ["15.11.", "15.11.", "Gutschrift Kindergeld", "255,00"], ["18.11.", "18.11.", "Kartenzahlung Apotheke am Markt", "-12,49"], ["21.11.", "21.11.", "Überweisung Malerbetrieb Holm Beispiel", "-2.381,43"],
        ["24.11.", "24.11.", "Bargeldauszahlung Automat 0412", "-100,00"], ["27.11.", "27.11.", "Lastschrift Mobilfunk Beispiel", "-19,99"], ["28.11.", "28.11.", "Gutschrift Erstattung Steueramt", "1.284,37"]], 8, "sans", [3]);
      b.tabelle([128, 30], [["Alter Kontostand", "1.693,13"], ["Neuer Kontostand", "2.914,08"]], 9, "sans", [1], false, false);
      b.absatz("Bitte erheben Sie Einwendungen gegen einzelne Buchungen unverzüglich. Rechnungsabschluss: Die Abrechnung gilt als genehmigt, wenn Sie nicht innerhalb von sechs Wochen widersprechen.", 7.5);
    } },
];

// ---------- Scan nachahmen ----------
export function verschlechtern(quelle, d, stufe, saat) {
  const r = zufall(saat), stark = stufe === "stark";
  const w = quelle.w, h = quelle.h;
  // 1) Papier: Text und Muster als „Tinte“ auf getöntes, leicht fleckiges Papier
  const sx = quelle.x.getImageData(0, 0, w, h).data;
  const out = createCanvas(w, h), ox = out.getContext("2d"), img = ox.createImageData(w, h), px = img.data;
  const gx = 24, gy = 24, nx = Math.ceil(w / gx) + 2, ny = Math.ceil(h / gy) + 2, feld = new Float32Array(nx * ny), blass = new Float32Array(nx * ny);
  for (let i = 0; i < feld.length; i++) { feld[i] = gauss(r) * (stark ? 7 : 4); blass[i] = r(); }
  // grobes Feld weichzeichnen (Flecken statt Pixelrauschen)
  const glatt = (a) => { const b = new Float32Array(a.length); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { let s = 0, n = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < ny && xx >= 0 && xx < nx) { s += a[yy * nx + xx]; n++; } } b[y * nx + x] = s / n; } return b; };
  const f2 = glatt(feld), b2 = glatt(glatt(blass));
  let bmin = 1, bmax = 0; for (const v of b2) { bmin = Math.min(bmin, v); bmax = Math.max(bmax, v); }
  const [pr, pg, pb] = d.papier;
  for (let y = 0; y < h; y++) {
    const fy = y / gy, y0 = Math.floor(fy), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = x / gx, x0 = Math.floor(fx), tx = fx - x0, k = y0 * nx + x0;
      const fl = (f2[k] * (1 - tx) + f2[k + 1] * tx) * (1 - ty) + (f2[k + nx] * (1 - tx) + f2[k + nx + 1] * tx) * ty;
      const i = (y * w + x) * 4;
      // Deckung der Tinte je Kanal (0 = Papier, 1 = volle Farbe)
      let ar = (255 - sx[i]) / 255, ag = (255 - sx[i + 1]) / 255, ab = (255 - sx[i + 2]) / 255;
      if (d.thermo) { // Thermodruck: blasser, ungleichmäßig, teils fast weg
        const bl = ((b2[k] * (1 - tx) + b2[k + 1] * tx) * (1 - ty) + (b2[k + nx] * (1 - tx) + b2[k + nx + 1] * tx) * ty - bmin) / (bmax - bmin + 1e-6);
        const deck = (stark ? 0.30 : 0.42) + bl * (stark ? 0.38 : 0.45); ar *= deck; ag *= deck; ab *= deck;
      }
      px[i] = Math.max(0, (pr + fl) * (1 - ar)); px[i + 1] = Math.max(0, (pg + fl) * (1 - ag)); px[i + 2] = Math.max(0, (pb + fl) * (1 - ab)); px[i + 3] = 255;
    }
  }
  ox.putImageData(img, 0, 0);
  // 2) Schräglage (Einzug im Scanner) – Rand in Papierfarbe
  const winkel = d.schraeg[stark ? 1 : 0];
  const gedreht = createCanvas(w, h), gxo = gedreht.getContext("2d");
  gxo.fillStyle = `rgb(${pr},${pg},${pb})`; gxo.fillRect(0, 0, w, h);
  gxo.translate(w / 2, h / 2); gxo.rotate(winkel * Math.PI / 180); gxo.translate(-w / 2, -h / 2); gxo.drawImage(out, 0, 0);
  // 3) Optik: leichte Unschärfe (Scanner-Optik), dazu Sensorrauschen
  const d2 = gxo.getImageData(0, 0, w, h), q = d2.data;
  const radius = d.unscharf ? (stark ? 2 : 1) : (stark ? 1 : 0);
  if (radius) boxBlur(q, w, h, radius);
  const sigma = stark ? 14 : 7;
  for (let i = 0; i < q.length; i += 4) { const n = gauss(r) * sigma; q[i] = clamp(q[i] + n); q[i + 1] = clamp(q[i + 1] + n + gauss(r) * 2); q[i + 2] = clamp(q[i + 2] + n + gauss(r) * 2); }
  // Staubkörner
  for (let s = 0; s < (stark ? 260 : 80); s++) { const x = Math.floor(r() * w), y = Math.floor(r() * h), g = 2 + Math.floor(r() * 3); for (let dy = 0; dy < g; dy++) for (let dx = 0; dx < g; dx++) { const i = ((y + dy) * w + x + dx) * 4; if (i < q.length) q[i] = q[i + 1] = q[i + 2] = 40; } }
  if (d.grau) for (let i = 0; i < q.length; i += 4) { const g = 0.299 * q[i] + 0.587 * q[i + 1] + 0.114 * q[i + 2]; q[i] = q[i + 1] = q[i + 2] = g; }
  gxo.setTransform(1, 0, 0, 1, 0, 0); gxo.putImageData(d2, 0, 0);
  return { canvas: gedreht, winkel };
}
const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
function boxBlur(q, w, h, rad) {
  const tmp = new Float32Array(w * h);
  for (let c = 0; c < 3; c++) {
    for (let y = 0; y < h; y++) { let s = 0; const row = y * w; for (let x = -rad; x <= rad; x++) s += q[(row + Math.min(w - 1, Math.max(0, x))) * 4 + c]; for (let x = 0; x < w; x++) { tmp[row + x] = s / (2 * rad + 1); s += q[(row + Math.min(w - 1, x + rad + 1)) * 4 + c] - q[(row + Math.max(0, x - rad)) * 4 + c]; } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -rad; y <= rad; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { q[(y * w + x) * 4 + c] = s / (2 * rad + 1); s += tmp[Math.min(h - 1, y + rad + 1) * w + x] - tmp[Math.max(0, y - rad) * w + x]; } }
  }
}

// ---------- los (nur bei direktem Aufruf; stapel-bauen.mjs holt sich Blatt/verschlechtern) ----------
if (import.meta.url === pathToFileURL(process.argv[1]).href) await bauen();
async function bauen() {
mkdirSync("ausgabe/briefe", { recursive: true });
const wahrheit = [];
let saat = 20261209;
for (const d of DOKUMENTE) {
  const b = new Blatt(d.breite || 210, d.hoehe || 297);
  d.hintergrund?.(b); d.bauen(b);
  const text = b.wahrheit();
  for (const [k, v] of Object.entries(d.felder)) if (!text.replace(/\s+/g, " ").includes(v)) throw new Error(`${d.id}: Feld ${k} „${v}“ steht nicht im Text`);
  writeFileSync(`ausgabe/briefe/${d.id}-sauber.png`, b.c.toBuffer("image/png"));
  for (const stufe of ["mittel", "stark"]) {
    const { canvas, winkel } = verschlechtern(b, d, stufe, saat++);
    const jpg = canvas.toBuffer("image/jpeg", stufe === "stark" ? 70 : 85);
    writeFileSync(`ausgabe/briefe/${d.id}-${stufe}.jpg`, jpg);
    const pdf = await PDFDocument.create(); const bild = await pdf.embedJpg(jpg);
    const seite = pdf.addPage([b.w * 72 / DPI, b.h * 72 / DPI]); seite.drawImage(bild, { x: 0, y: 0, width: seite.getWidth(), height: seite.getHeight() });
    writeFileSync(`ausgabe/briefe/${d.id}-${stufe}.pdf`, await pdf.save());
    wahrheit.push({ datei: `${d.id}-${stufe}.jpg`, id: d.id, art: d.art, stufe, winkel, breiteMm: d.breite || 210, text, felder: d.felder });
    console.log(`${d.id}-${stufe}: ${b.w}×${b.h} px, ${winkel}°, ${(jpg.length / 1024).toFixed(0)} KB`);
  }
}
writeFileSync("ausgabe/briefe/wahrheit.json", JSON.stringify(wahrheit, null, 1));
}

// Gegenprobe zu test-text-aendern.mjs: jede Sabotage muss den genannten Teil rot machen. Sabotage = Schalter (window.__textAlt) oder eine
// Ersetzung in einer Kopie des Bündels. NUR_FALL="…" fährt nur passende Fälle · NUR_ANKER=1 prüft nur, ob die Stellen noch da sind.
import { grundVon } from './gp-grund.mjs';
import { spawnSync } from 'node:child_process';
import { cp, rm, readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
const KERN = 'native/textkern/text-kern.js', BILD = 'native/textkern/text-bild.js', TA = 'native/textkern/text-aendern.js', UI = 'native/pro-text-aendern.js', OCR = 'native/native-ocr.js', DOK = 'native/native-dokument.js', CSS = 'native/pro-text-aendern.css', SICH = 'native/native-sicherung.js', MARK = 'native/pro-markieren.js', REIN = 'native/native-pdf-rein.js';
const FAELLE = [
  { name: 'alter Weg: Kasten über dem alten Text', teil: 'B', schalter: { nurDecken: true } },
  { name: 'alter Weg: Prüfkern meldet unsichtbaren Text', teil: 'D', schalter: { nurDecken: true }, grund: /VERSTECKTER|versteckter/i },
  { name: 'alter Seiteninhalt bleibt als verwaistes Objekt', teil: 'B', datei: KERN, alt: 'if (!da.has(ref)) { ctx.delete(ref); n++; }', neu: 'if (false) { ctx.delete(ref); n++; }', auch: [['native/pro-pdf-rein.js', 'ab.forEach(function (x) { ctx.delete(x[0]);', 'ab.forEach(function (x) {']], grund: /verwaistes Objekt/ },
  { name: 'Nachbartext rückt nach (kein Vorschub)', teil: 'C', datei: KERN, alt: 'schub += -g.adv * 1000 / (z.tfs * z.th);', neu: '' },
  { name: 'Farbe geht verloren', teil: 'B', datei: KERN, alt: "z.farbe.fuell || '0 g', z.tr === 1", neu: "'0 g', z.tr === 1" },
  { name: 'eingebettete Schrift nie weiterbenutzt', teil: 'B', datei: KERN, alt: 'const da = !a.eigen && a.g.lauf.e === E', neu: 'const da = false && a.g.lauf.e === E' },
  { name: 'Teilschrift: fehlende Zeichen nicht geprüft', teil: 'B', datei: KERN, alt: "[...a.text].every((u) => u === ' ' || f.gesehen.has(u))", neu: 'true' },
  { name: 'rechtsbündiges Datum wandert', teil: 'B', datei: KERN, alt: "const lage = li ? 'links'", neu: "const lage = true ? 'links'" },
  { name: 'Tabellenlinie begrenzt nicht', teil: 'B', datei: KERN, alt: 'if (a[0] >= p2 - 0.5) rechts = Math.min(rechts, a[0] - 1.5);', neu: '', grund: /zu lang für die Tabellenzelle/ },
  { name: 'Tabellenzellen verschmelzen', teil: 'I', datei: KERN, alt: '(g.p - ende > g.hoehe * 0.2 && strichDazwischen(A, s, g, ende))', neu: 'false' },
  { name: 'Vorlesetext behält den alten Wortlaut', teil: 'C', datei: KERN, alt: "teil('ActualText'); teil('Alt'); teil('E');", neu: '' },
  { name: 'unsichtbare Kopie bleibt', teil: 'C', datei: KERN, alt: 'if (!sichtbar(g) ? Math.abs(q - zeile.q) < zeile.hoehe * 0.5 :', neu: 'if (!sichtbar(g) ? false :' },
  { name: 'geteiltes Formular ändert auch die andere Seite', teil: 'C', datei: KERN, alt: "xd.set(N(frei), ctx.register(x));", neu: "xd.set(N(frei), ctx.register(x)); for (const [r, q] of ctx.enumerateIndirectObjects()) if (q === e.obj) ctx.assign(r, x);" },
  { name: 'JPEG wird neu komprimiert', teil: 'A', datei: BILD, alt: 'fertig: () => jpegPacken(J) };', neu: 'fertig: () => { J.komp.forEach((c) => { for (let i = 0; i < c.k.length; i += 64) if (i % 640 === 0) c.k[i] += 1; }); return jpegPacken(J); } };' },
  { name: 'Scan: Bild behält die alte Schrift', teil: 'F', schalter: { scanNurDecken: true } },
  { name: 'Scan: i-Punkte bleiben stehen', teil: 'F', schalter: { scanZuFlach: true } },
  { name: 'Scan: Kandidaten in kleiner Größe gesetzt (Pixelraster entscheidet)', teil: 'AA', schalter: { kleinSetzen: true }, grund: /Pixelraster/ },
  { name: 'Handy: Tippfläche des Zustands hängt an der Schrift', teil: 'T', datei: CSS, alt: 'align-self: center; min-width: 1.25rem; }', neu: 'align-self: center; }', grund: /schmaler Schrift|360: .{0,40}"w":2[0-3]/ },
  { name: 'Schriftwahl: gewählte Schrift wird nicht genommen', teil: 'BB', datei: KERN, alt: 'const da = !a.eigen && a.g.lauf.e === E', neu: 'const da = a.g.lauf.e === E', grund: /umgestellt/ },
  { name: 'Geänderte Zeile zerfällt in zwei Stücke', teil: 'E', datei: KERN, alt: 'key = [!!st, l.fontName', neu: 'key = [st, l.fontName', grund: /verliert nichts/ },
  { name: 'Schriftwahl: halbe Wörter umgestellt', teil: 'BB', datei: KERN, alt: 'if (opt.stil && !nurStil) {', neu: 'if (false) {', grund: /nur das Neue kursiv/ },
  { name: 'Schriftwahl am Scan übergangen', teil: 'BB', datei: TA, alt: 'H, umfeld.stil || (nb && nb.ganz ? nb.st : null)', neu: 'H, (nb && nb.ganz ? nb.st : null)', grund: /am Scan umgestellt/ },
  { name: 'Schriftwahl: zurückgestellt zählt als Änderung', teil: 'BB', datei: UI, alt: 'a.stil = st && !gleichStil(st, a.erkannt) ? st : null;', neu: 'a.stil = st;', grund: /zurückgestellt/ },
  { name: 'Schriftwahl: Knöpfe zu klein', teil: 'BB', datei: CSS, alt: '.wpp-ta-schrift { font-size: .8125rem;', neu: '.wpp-ta-k.wpp-ta-schrift { width: 1.25rem; height: 1.25rem; font-size: .8125rem;', grund: /24 px/ },
  { name: 'Scan: Neigung nicht beachtet', teil: 'F', datei: TA, alt: 'return wert > null0 * 1.06 ? best : 0;', neu: 'return 0;' },
  { name: 'Scan: Linien werden mit entfernt', teil: 'F', datei: BILD, alt: 'if (c - luecke - s >= lang && ', neu: 'if (false && ' },
  { name: 'Scan: ganze Zeile statt geändertes Wort', teil: 'F', datei: TA, alt: 'while (!alles && v < nw.length && v < aw.length && nw[v] === aw[v].text) v++;', neu: '' },
  { name: 'Scan: Schrift nicht verglichen', teil: 'F', datei: TA, alt: 'for (const st of nur ? [nur] : KAND) {', neu: 'for (const st of nur ? [nur] : KAND.slice(0, 1)) {' },
  { name: 'Scan: unsichtbarer alter Text bleibt', teil: 'F', datei: KERN, alt: 'q < zeile.q + zeile.hoehe * 1.0) entf.add(g);', neu: 'q < zeile.q - 9) entf.add(g);' },
  { name: 'Scan: nach einer Änderung ist der Rest der Zeile nicht mehr antippbar (alter Stand)', teil: 'CC', schalter: { ganzeZeileWeg: true }, grund: /steht als eine ganze Zeile da/ },
  { name: 'Scan: beim zweiten Ändern bleibt das zuvor Eingesetzte stehen', teil: 'CC', schalter: { eigenesBleibt: true }, grund: /steht als eine ganze Zeile da|altes nicht mehr/ },
  { name: 'Scan: Schrift des Eingesetzten geht beim nächsten Mal verloren', teil: 'CC', datei: TA, alt: "{ familie: z.fest.familie || 'sans', fett: !!z.fest.fett", neu: "{ familie: 'mono', fett: !!z.fest.fett", grund: /Schrift wie die Zeile/ },
  { name: 'Scan schief: gelesene Wörter folgen der Neigung nicht', teil: 'CD', schalter: { woerterFlach: true }, grund: /scan-schief/ },
  { name: 'Scan: neue Wörter stehen in der Suche am Ende der Seite', teil: 'CE', schalter: { woerterHinten: true }, grund: /Suche kennt beide/ },
  { name: 'Scan: fremder Text nimmt die ganze Zeile mit', teil: 'CE', datei: TA, alt: 'const s = stuecke.find((q) => (gelesen || !q.eigen) && drin(q, w));', neu: 'const s = stuecke.find((q) => (gelesen || !q.eigen) && (drin(q, w) || (!q.eigen && hoehe(q, w))));', grund: /fremder Text/ },
  { name: 'Scan: eingesetztes Wort lässt sich als Textschicht „berichtigen“', teil: 'CE', datei: TA, alt: 'if (weg.some((q) => q.echt)) throw', neu: 'if (false) throw', grund: /sichtbarer Text/ },
  { name: 'Notweg ohne Frage', teil: 'G', datei: UI, alt: "if (!await frage(T('bildTitel')", neu: "if (false && !await frage(T('bildTitel')" },
  { name: 'Notweg: Seite nicht mehr durchsuchbar', teil: 'G', datei: TA, alt: 'await gedreht(U, c, dreh) : jpg, uns.concat(rest), r.satz', neu: 'await gedreht(U, c, dreh) : jpg, [], r.satz' },
  { name: 'Suche findet weiter den alten Text', teil: 'D', datei: DOK, alt: 'recNeu ? Object.assign', neu: 'false ? Object.assign' },
  { name: 'Original wird nicht aufgehoben', teil: 'E', schalter: { ohneOriginal: true } },
  { name: 'aufgehobene Fassung überlebt das Löschen', teil: 'E', datei: OCR, alt: "[id + VOR, id + '~vorText']", neu: "[id + VOR, id + '~nichts']" },
  { name: 'Tipp auf andere Zeile verwirft die Eingabe', teil: 'E', datei: UI, alt: 'if (geaendert(akt)) { const t = z.text', neu: 'if (false) { const t = z.text' },
  { name: 'Esc übernimmt', teil: 'E', datei: UI, alt: 'e.stopPropagation(); schliessen(); direktEnde(); }', neu: 'e.stopPropagation(); uebernehmen(); }' },
  { name: 'Rückgängig ohne Vorschaubild', teil: 'E', datei: UI, alt: 'if (l.thumb) x.thumb = l.thumb;', neu: '' },
  { name: 'Eingabe wandert ins nächste Dokument', teil: 'E', datei: UI, alt: 'if (akt) schliessen(); an && setzen(false);', neu: '' },
  { name: 'Zustand der Texterkennung fehlt', teil: 'H', schalter: { __standAlt: true } },
  { name: '„jetzt lesen“ tut nichts', teil: 'H', datei: OCR, alt: 'if (!an()) { setzen(true); beschriften(); } void nachtraeglich();', neu: '' },
  { name: 'Handy: Zeile wird nicht herangeholt', teil: 'V', schalter: { ohneHeran: true }, grund: /an Ort und Stelle/ },
  { name: 'Handy: Eingabe liegt auf der Werkzeugleiste', teil: 'V', schalter: { ueberLeiste: true }, datei: DOK, alt: "ed.style.setProperty('--wpp-pl-r', !frei && !u && p.seite !== 'l' ? b + 'px' : '0px');", neu: "ed.style.setProperty('--wpp-pl-r', '0px');", grund: /nichts über der Werkzeugleiste/ },
  { name: 'Doppeltipp zoomt nur', teil: 'V', datei: DOK, alt: "|| alt('doppelNurZoom'))", neu: '|| true)', grund: /Doppeltipp öffnet die Zeile/ },
  { name: 'Doppeltipp neben der Schrift öffnet Text statt zu zoomen', teil: 'V', datei: UI, alt: 'if (!aufZeile(d.woerter, el, p)) return false; direkt', neu: 'direkt', grund: /daneben: Zoom/ },
  { name: 'einfacher Tipp öffnet schon', teil: 'V', datei: DOK, alt: 'else { tipp = t; tippWo', neu: 'else { doppel(e); tipp = t; tippWo', grund: /einfacher Tipp/ },
  { name: 'Zweite Meldung des Doppeltipps zoomt heraus', teil: 'V', schalter: { zweiterTippZoomt: true }, grund: /zweite Meldung/ },
  { name: 'zweite Meldung des Doppeltipps (dblclick) zoomt gleich zurück', teil: 'VD', datei: DOK, alt: "if (e.timeStamp - fingerDoppel < 700) return; ", neu: '', grund: /spät gemeldet, größer/ },
  { name: 'Doppeltipp auch beim Markieren', teil: 'V', datei: DOK, alt: '|| (marker && marker.aktiv) ||', neu: '||', auch: [[DOK, '.pm-lage[data-modus] *', '.pm-lage-aus *']], grund: /beim Markieren/ },
  { name: 'Scan: Füße der Buchstaben gelten als Linie und bleiben stehen', teil: 'J', datei: BILD, alt: ' && istLinie(sy, a, s, c - luecke, n1)', neu: '', grund: /Rest der alten Schrift/ },
  { name: '✓ × verdecken die nächste Zeile', teil: 'V', schalter: { pilleEgal: true }, grund: /verdecken keine Schrift/ },
  { name: 'Leiste unten steht auch bei einer Zeile', teil: 'V', datei: UI, alt: 'if (direkt) return;   //', neu: '//', grund: /kein Fenster unten/ },
  { name: 'Schreibmarke immer am Ende', teil: 'V', datei: UI, alt: 'tipp ? zeichenBei(spiegel, el, tipp) : ', neu: '', auch: [[UI, 'const n = zeichenBei(a.spiegel, a.el, a.tipp[0]);', 'const n = f.value.length;']], grund: /Schreibmarke/ },
  { name: 'Ansicht bleibt nach dem Ändern vergrößert', teil: 'V', datei: UI, alt: 'if (!w) zoomZurueck();', neu: '', grund: /wieder wie vorher/ },
  { name: 'linker Rand der vergrößerten Seite nicht zu erreichen', teil: 'V', datei: 'native/native-dokument.css', alt: '#sc-ed.on #seiten { width: max-content; min-width: 100%; }', neu: '' , grund: /linke Rand|Werkzeugleiste/ },
  { name: 'ungelesene Seite: Doppeltipp tut nichts', teil: 'W', schalter: { nurGelesen: true }, grund: /es wird nicht gelesen/ },
  { name: 'eine Seite lesen: Fortschritt nicht zu sehen', teil: 'W', datei: UI, alt: "z.className = 'wpp-ta-liest';", neu: "z.className = 'wpp-nichts';", grund: /Fortschritt an der getippten Stelle/ },
  { name: 'Texterkennung liest beim Schreiben weiter: alter Text kommt zurück', teil: 'X', datei: OCR, alt: 'if (opt.halt && gehalten && kernLiest())', neu: 'if (false)', grund: /angehalten|kommt nicht zurück|liest sie nicht/ },
  { name: 'Texterkennung liest danach nicht weiter', teil: 'X', datei: OCR, alt: 'if (!gehalten && an() && !kernLiest()) void nachtraeglich();', neu: '', grund: /liest nach dem Schreiben weiter/ },
  { name: 'Hinweis nach jedem Lesen', teil: 'Y', datei: UI, alt: 'if (localStorage.getItem(EINMAL)) return;', neu: '', grund: /nur beim ersten Mal/ },
  { name: 'Tipp daneben verwirft', teil: 'Y', datei: UI, alt: "dialog')) return; uebernehmen(); }, true);", neu: "dialog')) return; schliessen(); direktEnde(); }, true);", grund: /Tipp daneben/ },
  { name: 'niedriges Fenster: Leiste schneidet ab, statt zu rollen', teil: 'Z', datei: 'native/native-dokument.css', alt: 'gap: 1px; overflow-y: auto; overscroll-behavior: contain; font-family', neu: 'gap: 1px; overflow: clip; overscroll-behavior: contain; font-family', grund: /640×200/ },
  { name: 'Werkzeug steht nicht unter OCR', teil: 'Y', datei: DOK, alt: "    { id: 'textaendern', d: P.textaendern, c: '#1d4ed8' },\n", neu: '' },
  { name: 'Hinweis über das ganze Fenster', teil: 'b', datei: 'native/native-bibliothek.css', alt: '.toast:has(~ #modals > .dlg-grund) { bottom: auto !important; }', neu: '', grund: /Text ändern|unteren Rand/ },
  { name: 'Handy: Hinweis liegt auf der Leiste', teil: 'I', datei: CSS, alt: '.wpp-ta-an .toast {', neu: '.gibtsnicht .toast {' },
  { name: 'Handy: überlappende Tippflächen treffen die falsche Zeile', teil: 'I', datei: UI, alt: 'const n = e.clientX || e.clientY ? naechste(lage, e.clientX, e.clientY) || b : b;', neu: 'const n = b;' },
  { name: 'Baustein ändert die Eingabe-Bytes', teil: 'K', datei: TA, alt: 'async function aendern(o, U) {', neu: 'async function aendern(o, U) { if (o.neu.length > 3) setTimeout(() => { o.bytes[0] ^= 1; }, 0);', grund: /unverändert/ },
  { name: 'zu lang: wird still kleiner', teil: 'K', datei: KERN, alt: "|| (f < 0.97 && !opt.eng)", neu: '' },
  { name: 'zu lang: nur das neue Stück wird gequetscht', teil: 'M', datei: KERN, alt: 'if (W0 > platz + 0.05 && v > 0 && !opt.ganz)', neu: 'if (false)' },
  { name: 'Berichtigen: alter Verleser bleibt in der Suche', teil: 'L', datei: TA, alt: '!weg.some((x) => x.roh && String(x.roh) === String(it))', neu: 'true' },
  { name: 'Berichtigen ändert auch das Bild', teil: 'L', datei: TA, alt: "farbe: [0, 0, 0], stil: { familie: 'sans' }, unsichtbar: true }", neu: "farbe: [0, 0, 0], stil: { familie: 'sans' } }" },
  { name: 'Titel, XMP und Lesezeichen behalten den alten Text', teil: 'N', datei: TA, alt: 'function neben(dok, a, n) {', neu: 'function neben(dok, a, n) { return [];' },
  { name: 'Unterschrift: keine Frage vorher', teil: 'N', datei: TA, alt: "=> enthaelt(bytes, '/ByteRange')", neu: '=> false' },
  { name: 'schiefer Scan: Zeile zerfällt', teil: 'O', schalter: { ohneSteigung: true }, grund: /bleibt ganz/ },
  { name: 'schiefer Scan: schräge Schrift geraten', teil: 'O', schalter: { ohneVorrang: true }, grund: /nicht als schräg/ },
  { name: 'fremde Textschicht: Rest der alten Schrift bleibt', teil: 'O', schalter: { ohneSchriftbreite: true }, grund: /alten Schrift/ },
  { name: 'Neuzeichnen verschluckt die Eingabe', teil: 'P', datei: UI, alt: 'seitenBeobachten(); wiederAuf(); }', neu: 'seitenBeobachten(); }' },
  { name: 'Werkzeug bleibt nach dem Wechsel noch an', teil: 'P', datei: UI, alt: 'get an() { wechsel(); return an; }', neu: 'get an() { return an; }', auch: [[UI, 'setInterval(wechsel, 200)', 'setInterval(() => {}, 200)']], grund: /sofort aus/ },
  // Zusammenspiel mit „PDF ohne Reste“
  { name: 'Seite gelöscht: aufgehobenes Original bleibt', teil: 'Q', datei: DOK, alt: 'if (vorTextWeg) delete d.wppText;', neu: 'vorTextWeg = false;', grund: /gelöscht: aufgehobenes Original/ },
  { name: 'nur Löschen erkannt, Umordnen und Drehen nicht', teil: 'Q', datei: DOK, alt: 'var vorTextWeg = !d.pages.every(function (_, k) { return plan[k] && eigen(plan[k]) && plan[k].quelle === k && !plan[k].dreh && !plan[k].fein; });', neu: 'var vorTextWeg = plan.length < d.pages.length;', grund: /umgeordnet/ },
  { name: 'Rückgängig der Seiten bringt das Original nicht zurück', teil: 'Q', datei: DOK, alt: "if (st.vorText) { await DB.put('files', st.vorText);", neu: 'if (st.vorText) {', grund: /Rückgängig legt es zurück/ },
  { name: 'Vermerk am Dokument bleibt beim Löschen stehen', teil: 'Q', datei: DOK, alt: 'if (textAm) x.wppText = k(textAm); else delete x.wppText;', neu: '', grund: /Vermerk weg/ },
  { name: 'Notiz entfernt: bleibt im aufgehobenen Original', teil: 'R', datei: MARK, alt: 'if (o.abgelegt) try', neu: 'if (false) try', grund: /entfernt: aufgehobenes Original/ },
  { name: 'Rückgängig legt die Notiz dort nicht zurück', teil: 'R', datei: DOK, alt: 'var rein = neu.filter(function (x) { return merk.some(selbe(x)); });', neu: 'var rein = [];', grund: /Rückgängig: aufgehobenes Original/ },
  { name: 'neuer Strich wandert ins Original', teil: 'R', datei: DOK, alt: 'var rein = neu.filter(function (x) { return merk.some(selbe(x)); });', neu: 'var rein = neu;', grund: /nicht im Original/ },
  { name: 'schon betroffene Ablage: Original behält die gelöschte Seite', teil: 'U', datei: REIN, alt: 'if (rv.geaendert) await DB.put', neu: 'if (false) await DB.put', grund: /auch das Original/ },
  { name: 'Fassung vor der Texterkennung behält die Notiz', teil: 'R', datei: DOK, alt: 'if (weg && d.wppOcr && d.wppOcr.vorOcr) {', neu: 'if (false) {', grund: /vor der Texterkennung/ },
  { name: 'geteilt: zuerst geschriebener Titel bleibt', teil: 'S', datei: TA, alt: 'function neben(dok, a, n) {', neu: 'function neben(dok, a, n) { return [];', grund: /einmal geändert/ },
  { name: 'geteilt: alter Seiteninhalt steckt als Rest darin', teil: 'S', schalter: { nurDecken: true }, grund: /einmal geändert/ },
  { name: 'Tipp auf „T✓“ sagt nichts', teil: 'T', datei: OCR, alt: "el.setAttribute('role', 'button'); el.tabIndex = 0; el.onclick = function () {", neu: "el.setAttribute('role', 'button'); el.tabIndex = 0; el.onclick = function () { return;" },
  { name: 'Tippfläche von „T✓“ zu klein', teil: 'T', datei: CSS, alt: 'padding: 0 .25rem .9rem; margin: 0 -.25rem -.9rem;', neu: 'padding: 0;', grund: /360: / },
  { name: 'Sicherung: Vermerk ohne Original geht mit', probe: 'test-sicherung-vorocr.mjs', teil: '', datei: SICH, alt: 'if (!vt) delete raus.wppText;', neu: '', grund: /fehlt/ },
  { name: 'Sicherung: Original mit anderer Seitenzahl geht mit', probe: 'test-sicherung-vorocr.mjs', teil: '', datei: SICH, alt: 'if (aus.bereinigt || !await rein.vorOcrPasst(d, vt)) vt = null; else { const v3', neu: '{ const v3', grund: /andere Seitenzahl/ },
  { name: 'Sicherung: Original geht nicht mit', probe: 'test-sicherung-vorocr.mjs', teil: '', datei: SICH, alt: "if (vt) await datei(d.id, 'vorText', '', vt);", neu: '' },
  // 1.0.42: Feld wie auf der Seite, Strichstärke gemessen, verdeckter Text, Hinweis, Vertrag
  { name: 'Feld: Größe und Breite wieder aus dem Rahmen geraten', teil: 'DA', schalter: { feldRaten: true }, grund: /Breite|statt|gl|\bo\b|\bl\b/ },
  { name: 'Feld: Grundlinie nicht gemessen', teil: 'DA', datei: UI, alt: "Z.top = oben - (i.bottom - a.satz.getBoundingClientRect().top) + 'px';", neu: "Z.top = '3px';", grund: /“: (gl|o|u) / },
  { name: 'Scan: fett nach Augenmaß', teil: 'DB', schalter: { fettRaten: true }, grund: /ist nicht fett/ },
  { name: 'Scan: breite Schrift fehlt', teil: 'DB', datei: TA, alt: ", ['verdana'], ['verdana', 1]]", neu: ']', grund: /Seite 2/ },
  { name: 'Scan: nicht gelesenes „€“ wird überdeckt', teil: 'DB', schalter: { fremdesEgal: true }, grund: /€/ },
  { name: 'Scan: Beträge rutschen aus der Spalte', teil: 'DB', schalter: { immerLinks: true }, grund: /rechtsbündig|Spalte/ },
  { name: 'Scan: ungenaue Wortgrenzen übernommen', teil: 'DB', schalter: { ohneRaster: true }, grund: /ungenaue Wortgrenze/ },
  { name: 'Scan: Papier mischt die graue Fläche darüber hinein', teil: 'DB', schalter: { grobesPapier: true }, grund: /Schatten/ },
  { name: 'Zoom: jeder Schritt nimmt die verrückte Stelle', teil: 'DI', datei: 'native/native-dokument.js', alt: "if (g && jetzt - g.zeit < 400", neu: "if (false && jetzt - g.zeit < 400", grund: /weggerückt/ },
  { name: 'Zoom: das offene Feld holt die Seite zurück', teil: 'DI', schalter: { zoomRueckt: true }, grund: /weggerückt|bleibt klein/ },
  { name: 'Zeile neben einem Bild: verdeckter Rest lässt ablehnen', teil: 'DJ', schalter: { halbVerdeckt: true }, grund: /neben dem Bild/ },
  { name: 'Betrag: Schrift der Seite zählt zu wenig', teil: 'DK', schalter: { zahlWieText: true }, grund: /fremder Schrift/ },
  { name: 'nur der verdeckte Text ändert sich', teil: 'DC', schalter: { verdecktSichtbar: true }, grund: /das Bild der Seite ändert sich/ },
  { name: 'weiße Textschicht gilt als sichtbar', teil: 'DC', datei: TA, alt: "if (!alt('verdecktSichtbar')) weisserText(A);", neu: '', grund: /weiß auf dem Bild/ },
  { name: 'weiße Schrift im Kasten gilt als verdeckt', teil: 'DF', schalter: { kastenEgal: true }, grund: /Kasten ist zu sehen/ },
  { name: 'weiße Schrift mit Rand gilt als verdeckt', teil: 'DF', schalter: { randEgal: true }, grund: /Rand ist zu sehen/ },
  { name: 'Formular zählt nicht als Fläche', teil: 'DF', datei: KERN, alt: 'const malen = (fuellt) => { flaeche(', neu: 'const malen = (fuellt) => { if (E.tief) rahmen = null; flaeche(', grund: /Formular ist zu sehen/ },
  { name: 'Bild im schrägen Ausschnitt deckt alles', teil: 'DF', datei: KERN, alt: 'z.schief = true;', neu: '', grund: /Raute ist zu sehen/ },
  { name: 'Nur Suchtext ändert die Seite und speichert', teil: 'DF', schalter: { schichtEgal: true }, grund: /bricht ab/ },
  { name: 'Seite als Bild: übriger Suchtext der Zeile weg', teil: 'DF', schalter: { stueckWeg: true }, grund: /behält/ },
  { name: 'nicht gelesene Ziffer: „Enger setzen“ lässt anderen Betrag stehen', teil: 'DG', schalter: { restEgal: true, zifferEgal: true }, grund: /anderer Betrag/ },
  { name: 'nicht gelesene erste Ziffer: „199,50“ statt „99,50“', teil: 'DH', schalter: { zifferEgal: true }, grund: /"ohne (erste|letzte|zwei)","erg":"geändert"/ },
  { name: 'Tabellenlinie gilt als Ziffer', teil: 'DH', datei: TA, alt: 'strich[i] = m >= em * 1.3;', neu: 'strich[i] = false;', grund: /"was":"ganz","erg":"abgelehnt"/ },
  { name: '„€“ gilt als Ziffer', teil: 'DH', datei: TA, alt: 'if (euro < 0.6) return false;', neu: 'return false;', grund: /"was":"ganz","erg":"abgelehnt"/ },
  { name: 'Hinweis liegt auf der geänderten Zeile', teil: 'DD', schalter: { hinweisDrauf: true }, grund: /auf der Zeile/ },
  { name: 'Vertrag: kein Hinweis', teil: 'DE', schalter: { ohneVertrag: true }, grund: /vor dem Schreiben gefragt/ },
  { name: 'Vertrag: jedes beiläufige Wort zählt', teil: 'DE', datei: UI, alt: 'return !m[1].trim() ||', neu: 'return true ||', grund: /Sandmoor|Geschäftsbedingungen/ },
  { name: 'Suchtext berichtigen steht wieder neben ✓', teil: 'L', datei: UI, alt: "reihe.append(nur); a.pille.append(hin);", neu: 'a.pille.append(nur, hin);', grund: /steht nicht neben/ },
  { name: 'Suchtext berichtigen: das Feld sagt es nicht', teil: 'L', datei: UI, alt: "a.box.classList.toggle('nursuche', a.nurSchicht); a.pille.classList.toggle('nursuche', a.nurSchicht);", neu: '', grund: /solange es an ist/ },
];
/* Kontrolle: ohne Sabotage müssen die benutzten Teile grün sein, sonst zählt das Rot der Sabotagen nicht. Je Teil ein eigener Lauf mit eigener Frist –
   die ganze Reihe in einem Lauf riss auf einem langsamen Rechner dessen Frist (22.12.2026) – und reihum auf die Stücke verteilt. */
const benutzt = [...new Map(FAELLE.map((f) => [(f.probe || '') + f.teil, f])).values()];
FAELLE.unshift(...benutzt.map((f) => ({ name: 'Kontrolle ' + (f.teil || f.probe), teil: f.teil, probe: f.probe, gruen: true })));
const nur = process.env.NUR_FALL || ''; let gefangen = 0, durch = 0, tot = 0;
const [stueck, vonStuecken] = (process.env.STUECK || '1/1').split('/').map(Number);   // STUECK=2/3: jeder dritte Fall; alle Stücke zusammen sind alle Fälle
if (!(stueck >= 1 && stueck <= vonStuecken)) throw new Error('STUECK=' + process.env.STUECK + ' gibt es nicht');
for (const f of FAELLE.filter((x, i) => (!nur || x.name.includes(nur)) && i % vonStuecken === stueck - 1)) {
  let ziel = join(root, 'www');
  if (f.datei) { const t = await readFile(join(ziel, f.datei), 'utf8'); if (t.split(f.alt).length !== 2) { console.log('TOT   ' + f.name + ' (' + (t.split(f.alt).length - 1) + '×)'); tot++; continue; } if (process.env.NUR_ANKER) { for (const [d, a] of f.auch || []) if ((await readFile(join(ziel, d), 'utf8')).split(a).length !== 2) { console.log('TOT   ' + f.name + ' (auch)'); tot++; } continue; } const o = await mkdtemp(join(tmpdir(), 'wpp-ta-')); await cp(ziel, o, { recursive: true }); await writeFile(join(o, f.datei), t.replace(f.alt, () => f.neu)); ziel = o;
    // auch: zweiter Riegel, der die Stelle sonst deckt (ein Fall schaltet beide ab)
    let fehlt = false; for (const [d, a, n] of f.auch || []) { const x = await readFile(join(o, d), 'utf8'); if (x.split(a).length !== 2) { fehlt = true; break; } await writeFile(join(o, d), x.replace(a, () => n)); }
    if (fehlt) { console.log('TOT   ' + f.name + ' (auch)'); tot++; await rm(o, { recursive: true, force: true }); continue; } } else if (process.env.NUR_ANKER) continue;
  const t0 = Date.now(), r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-concurrency=1', join(root, 'tools/native', f.probe || 'test-text-aendern.mjs')], { env: { ...process.env, WWW: ziel, NUR_TEIL: f.teil, FOTOS: '', TEXT_ALT: f.schalter ? JSON.stringify(f.schalter) : '' }, encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 26 });
  const rot = r.status !== 0, e = /^  error: (?:\|-?\n((?:    .*\n?)+)|(.*))/m.exec(r.stdout || ''), grund = rot ? grundVon(r) : '';
  if (/browserType.launch/.test(grund)) { console.log('KEIN BROWSER – Lauf ungültig (WFP_CHROMIUM setzen)'); process.exit(1); }
  if (f.gruen) { console.log((rot ? 'ROT   ' : 'GRÜN  ') + f.name + (rot ? ' — ' + grund : '') + ` (${Math.round((Date.now() - t0) / 1000)} s)`); if (rot) durch++; } else if (rot && f.grund && !f.grund.test(e ? e[0] : '')) { durch++; console.log('FALSCHER GRUND ' + f.name + ' — ' + grund); } else if (rot) { gefangen++; console.log(`gefangen ${f.name} — ${f.teil}: ${grund} (${Math.round((Date.now() - t0) / 1000)} s)`); } else { durch++; console.log('DURCHGERUTSCHT ' + f.name); }
  if (ziel !== join(root, 'www')) await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);

// Gegenprobe zu tools/native/test-copilot.mjs: jede Sabotage (ein Riegel weg) muss die Probe ROT machen.
// Legt je Fall eine Kopie des Bündels an (Verweise auf www/, nur der Copilot echt kopiert), fährt den zuständigen Teil der Probe.
// NUR_FALL="…" fährt nur Fälle, deren Name das enthält. Kontrolle: das unveränderte Bündel muss grün sein.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm, cp } from 'node:fs/promises';
import { tmpdir, freemem } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';

const WWW = join(root, 'www');
const RUF = 'KI/pro-copilot-rufnummern.mjs', NAMEN = 'KI/pro-copilot-namen.mjs', KI = 'KI/pro-copilot-ki.mjs', LAUF = 'KI/pro-copilot-lauf.mjs', MASKE = 'KI/pro-copilot-maske.mjs', VOR = 'KI/pro-copilot-vorbereiten.mjs', UI = 'native/pro-copilot.js', CSS = 'native/pro-copilot.css', BIB = 'native/native-bibliothek.js', ANG = 'native/native-angaben.js', SICH = 'native/native-sicherung.js', VORL = 'native/native-vorlesen.js', ANS = 'native/native-ki-anschluss.js', UEB = 'KI/pro-copilot-uebersetzen.mjs', FREMD = 'KI/pro-copilot-fremd.mjs', SPM = 'native/native-sprache.mjs';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'ADEGHJKLMNOPQRSTUVWXYZbcdefgk', gruen: true },
  { name: 'Maske aus: Frage und Umfang gehen im Klartext hinaus', teil: 'E', datei: KI, alt: 's = await schluesselHolen(e.anbieter), modus = modusLesen();', neu: "s = await schluesselHolen(e.anbieter), modus = 'offen';" },
  { name: 'Umfang/Stücke ohne Maske', teil: 'E', datei: LAUF, alt: "if (o.modus !== 'maske') return { hinaus: fertig(klar), map };", neu: 'return { hinaus: fertig(klar), map };', auch: [["if (o.modus === 'maske' && (o.umfang || []).length) {", 'if (false) {']] },
  { name: 'keine Rückübersetzung der Antwort', teil: 'E', datei: LAUF, alt: "const r = antwortHinaus ? o.tor.zurueck(antwortHinaus, map) : { text: '', offen: [] };", neu: "const r = { text: antwortHinaus, offen: [] };" },
  { name: 'Empfänger aus dem Briefkopf mit „An“ im Profil', teil: 'E', datei: MASKE, alt: ".replace(/^\\s*(?:an|z\\.\\s?hd\\.?|zu händen|empfänger)\\s+/i, '')", neu: '' },
  { name: 'Schlüssel landet im Protokoll (Konsole)', teil: 'E', datei: KI, alt: 'const { betas, ...rumpf } = bitte;', neu: "const { betas, ...rumpf } = bitte; console.log('Schlüssel', wert);" },
  { name: 'Schleuse weg: Anweisung an eine KI geht hinaus', teil: 'F', datei: KI, alt: 'const anweisung = anweisungPruefer(await pruefliste());\n      // Klartext', neu: 'const anweisung = () => [];\n      // Klartext' },
  { name: 'ganzer Schlüssel in der Anzeige', teil: 'D', datei: KI, alt: "ende: s.wert ? schluesselEnde(s.wert) : ''", neu: "ende: s.wert || ''" },
  { name: 'Kopier-Weg geht ins Netz', teil: 'G', datei: UI, alt: "if (Z.weg === 'kopie') {\n      Z.tafel = null;", neu: "if (false) {\n      Z.tafel = null;" },
  { name: 'Schlüssel im Klartext abgelegt', teil: 'D', datei: ANS, alt: "return k === 'toJSON' ? function () { return Object.assign({}, klar); } : werte[k];", neu: "return k === 'toJSON' ? function () { return Object.assign({}, werte); } : werte[k];" },
  { name: 'Web-Fassung legt den Schlüssel ab', teil: 'c', datei: ANS, alt: "if (!PRO) { werte[a] = w; sitzung[a] = true;", neu: "if (!PRO) { werte[a] = w; klar[a] = w; sitzung[a] = true;" },
  { name: 'Klartext gelöscht, bevor ein Neustart das Paket geöffnet hat', teil: 'H', datei: ANS, alt: "await verschliessen(a, vorher)) delete fehler[a];", neu: "await verschliessen(a, vorher)) { delete fehler[a]; delete klar[a]; kernSpeichern(); }" },
  { name: 'Klartext bleibt für immer', teil: 'H', datei: ANS, alt: "if (klar[a]) { delete klar[a]; kernSpeichern(); } }", neu: '}' },
  { name: 'Klartext gelöscht, obwohl das Verschlüsseln scheiterte', teil: 'b', datei: ANS, alt: "if (w) { werte[a] = w; if (klar[a])", neu: "if (true) { if (w) werte[a] = w; if (klar[a])" },
  { name: 'nicht zu öffnendes Paket wird weggeworfen', teil: 'b', datei: ANS, alt: "catch (_) { fehler[a] = 'zu'; }", neu: "catch (_) { fehler[a] = 'zu'; delete pakete[a]; schreiben(PAKETE, pakete); }" },
  { name: 'Copilot-Schlüssel gilt nicht für den Kern', teil: 'c', datei: ANS, alt: "Object.defineProperty(einst, 'schluessel',", neu: "if (false) Object.defineProperty(einst, 'schluessel'," },
  { name: 'Anbieter des Kerns bleibt ohne Schlüssel', teil: 'c', datei: ANS, alt: "if (einst && werte[a] && !text(werte[einst.anbieter]))", neu: 'if (false)' },
  { name: 'zwei Schlüssel: der des Kerns wird still gelöscht', teil: 'k', datei: ANS, alt: "if (w && vorher && w !== vorher) streit[a] = w;", neu: 'if (false) ;' },
  { name: 'zwei Schlüssel: Wahl wirkt nicht', teil: 'k', datei: ANS, alt: "if (welcher === 'kern') await ablegenBehalten(a, kern);", neu: "if (false) ;" },
  { name: 'zwei Schlüssel: Frage zeigt den ganzen Schlüssel', teil: 'k', datei: ANS, alt: "text(w).slice(-4)", neu: "text(w)" },
  { name: 'Entfernen lässt das Paket liegen', teil: 'H', datei: ANS, alt: "if (alle && alle[a]) { delete alle[a]; schreiben(PAKETE, alle); }", neu: '' },
  { name: 'Sprache wird dem Dialog nicht genannt', teil: 'd', datei: KI, alt: ", v.sprache ? { nach: v.sprache } : undefined)", neu: ')' },
  { name: 'Kopieren nimmt die erste Antwort', teil: 'd', datei: UI, alt: "const m = Z.n[+b.dataset.i], ok = Boolean(m && m.text)", neu: "const m = Z.n.find(x => x.text), ok = Boolean(m && m.text)" },
  { name: 'Maske lädt nicht: Klartext statt Sperre', teil: 'e', datei: ANS, alt: "return { texte: [], sperre: s, zurueck: async function () { throw new Error(s); } };", neu: "return { texte: texte, sperre: '', zurueck: async function (x) { return x; } };" },
  { name: 'Übersetzen folgt dem Modus „offen“', teil: 'e', datei: KI, alt: "const uebersetzen = maskeBauen({", neu: "const uebersetzen = modusLesen() === 'offen' ? { verdecken: async (t) => ({ texte: t, sperre: '', zurueck: async (x) => x }) } : maskeBauen({" },
  ...[
    { name: 'Übersetzen: ohne Gelerntes aus dem Dokument', teil: 'B', datei: UEB, alt: "ganz && ganz.length ? [ganz.join('\\n')] : []", neu: '[]' },
    { name: 'Übersetzen: Absätze ohne das Gelernte verdeckt', teil: 'AB', datei: UEB, alt: "personen: [...new Set([...(profil.personen || []), ...g.personen])], werte: [...(profil.werte || []), ...g.werte]", neu: '' },
    { name: 'Einträge ohne Angabe der Felder gehen hinaus', teil: 'D', datei: UEB, alt: "if (info.zweck === 'eintraege' && !felder) return zu('felder');", neu: '' },
    { name: 'Einträge: persönliche Werte nicht ganz verdeckt', teil: 'D', datei: UEB, alt: "(istPersoenlich(f.label, f.typ, t) ||", neu: '(' },
    { name: 'Übersetzen: Fehlermeldung mit Text in der Konsole', teil: 'F', datei: UEB, alt: "console.warn('Maske', e && e.name); return zu('maske'); }", neu: "console.warn('Maske', e && e.message); return zu('maske'); }" },
    { name: 'Übersetzen: erfundener Platzhalter wird übernommen', teil: 'G', datei: UEB, alt: "if (r.offen.length) throw", neu: 'if (false) throw' },
    { name: 'Wächter vergleicht Nummern mit Gliederung', teil: 'H', datei: UEB, alt: 'eng.includes(nummer(suchform(x.wert)))', neu: 'eng.includes(x.wert)' },
    { name: 'Übersetzen: jede Seite lernt das ganze Dokument neu', teil: 'I', datei: UEB, alt: 'if (!g || g.stand !== stand) {', neu: 'if (true) {' },
    { name: 'arabischer Name im deutschen Brief lesbar', teil: 'L', datei: UEB, alt: 'const schrift = ohne ? [] : andereSchrift(t2);', neu: 'const schrift = [];' },
    { name: 'Übersetzen: fremdsprachige Regeln nicht benutzt', teil: 'JK', datei: UEB, alt: "[...fremdeFunde(e, von), ...bekannteFunde(e, bekannt)]", neu: '[]' },
    { name: 'Sprache ohne Regeln geht still hinaus', teil: 'L', datei: UEB, alt: "if (!umgebung.fragen || await umgebung.fragen(satz('frage', umgebung.sprache())) !== true) return zu('sprache');", neu: '' },
  ].map((f) => ({ ...f, probe: 'test-ki-uebersetzen.mjs' })),
  ...[
    { name: 'fremd: Anrede fehlt', teil: 'DEF', alt: "re(`${VOR}(?:${ANREDE})[ ]+(?:(?:${ANREDE})[ ]+)?(${NAME})`),", neu: '' },
    { name: 'fremd: russische Beugung', teil: 'M', alt: 'if (kyrillisch(x)) aus.push(...formen(t, x));', neu: 'if (kyrillisch(x)) aus.push(x);' },
    { name: 'fremd: Vatersname', teil: 'E', alt: '(?:ович|евич|йович|ьич|овн|евн|ичн|івн|ївн)', neu: '(?:xxxx)' , auch: [['(?:ОВИЧ|ЕВИЧ|ЙОВИЧ|ЬИЧ|ОВН|ЕВН|ИЧН|ІВН|ЇВН)', '(?:XXXX)'], ["if (/ /.test(x) && gross.test(x) &&", 'if (false &&']] },
    { name: 'fremd: Straße in GROSS', teil: 'D', alt: "[ ]*\\\\w{1,5})?)`, 'giu'),", neu: "[ ]*\\\\w{1,5})?)`, 'gu')," },
    { name: 'fremd: Anschriften werden gefunden, aber nicht genommen', teil: 'F', alt: "dazu(m[1], 'ADRESSE');\n  if (deutsch", neu: "void 0;\n  if (deutsch" },
    { name: 'fremd: Geburtsdatum', teil: 'ADEF', alt: "for (const r of GEBURT)", neu: 'for (const r of [])' },
    { name: 'fremd: Telefon', teil: 'ADE', alt: "for (const r of TELEFON)", neu: 'for (const r of [])' },
    { name: 'fremd: Nummern', teil: 'ADEF', alt: "for (const r of NUMMERN)", neu: 'for (const r of [])' },
    { name: 'fremd: Orte', teil: 'BDF', alt: "for (const r of ORTE) for", neu: 'for (const r of []) for' },
    { name: 'fremd: mitten im Satz', teil: 'CDL', alt: "(?!\\\\p{L}))`))) name(m[1]);\n}", neu: "(?!\\\\p{L}))`))) void 0;\n}" },
    { name: 'fremd: Überschriften gelten als Namen', teil: 'H', alt: "while (w.length && nie(w[0])) w.shift(); const i = w.findIndex(nie);", neu: 'const i = -1;', auch: [["&& !x.split(/[ -]/).some((y) => KEIN_NAME.has(y.toLocaleLowerCase('de')))", '']] },
    { name: 'fremd: Firmen gelten als Namen', teil: 'H', alt: '|| FIRMA.test(n)', neu: '' },
    { name: 'fremd: greift in deutschen Text', teil: 'I', alt: "if (!genau && !istDeutsch(t)) return t;", neu: 'return t;' },
    { name: 'fremd: bekannte Namen ohne lateinische Schreibweise', teil: 'G', alt: "for (const m of t.matchAll(re(`${VOR}${latein(x)}${NACH}`, 'giu')))", neu: 'for (const m of [])' },
    { name: 'fremd: andere Vorwahl', teil: 'G', alt: 'nr.slice(-Math.min(9, nr.length))', neu: 'nr' },
    { name: 'fremd: unbekannte Sprache nicht gemeldet', teil: 'J', alt: "if (z > mit * 1.3 && new Set(", neu: 'if (false && new Set(' },
    { name: 'fremd: arabische Ziffern', teil: 'J', alt: "|[٠-٩]{7,34})", neu: ')', auch: [["?[\\\\d٠-٩](?:[ ()./-]{0,3}[\\\\d٠-٩]){5,14})", "?\\\\d(?:[ ()./-]{0,3}\\\\d){5,14})"]] },
  ].map((f) => ({ datei: FREMD, ...f, probe: 'test-maske-fremd.mjs' })),
  { name: 'Sprachfrage: gemeinsame Erkennung nicht benutzt', teil: 'B', probe: 'test-maske-sprache.mjs', datei: 'KI/pro-copilot-sprache.mjs', alt: "if (ohne) return ohne; if (!fremdsprachig(t)) return '';", neu: "return '';" },
  { name: 'Sprachfrage: auch bei Sprachen mit Regeln', teil: 'A', probe: 'test-maske-sprache.mjs', datei: 'KI/pro-copilot-sprache.mjs', alt: 'const ganz = spracheMitRegeln(t);', neu: "return 'unklar'; const ganz = '';" },
  { name: 'Sprachfrage: ein Brief mit Regeln deckt das Stück ohne Regeln', teil: 'B', probe: 'test-maske-sprache.mjs', datei: 'KI/pro-copilot-sprache.mjs', alt: "  for (const a of t.split(", neu: "  if (ganz) return '';\n  for (const a of t.split(" , auch: [["ohne = spracheOhneRegeln(t); if (ohne) return ohne;", "ohne = '';"]] },
  { name: 'Größen-Knopf mit Wort statt Symbol', teil: 'C', datei: UI, alt: '${I.min}</button>', neu: 'Minimieren</button>' },
  { name: 'Lage und Größe nicht gemerkt', teil: 'C', datei: UI, alt: 'const merken = () => schreib(MERK,', neu: 'const merken = () => (' },
  { name: 'Eingabezeile darf aus dem Bild', teil: 'C', datei: UI, alt: 'innerHeight - 4 - untenFrei() - r.bottom);\n    o.style.transform', neu: '1e9);\n    o.style.transform' },
  { name: 'Ziehen des ✦ öffnet das Fenster', teil: 'C', datei: UI, alt: "if (Date.now() - (+b.dataset.gezogen || 0) < 400) return; auf();", neu: 'auf();' },
  { name: '✦ liegt unter Dialogen', teil: 'B', datei: CSS, alt: '--cp-z: 2147482500;', neu: '--cp-z: 5;' },
  { name: 'Bedienflächen unter 24 px', teil: 'I', datei: CSS, alt: '--cp-min: 1.5rem;', neu: '--cp-min: 1rem;' },
  { name: 'Arabisch nicht rechts-nach-links', teil: 'I', datei: UI, alt: "spr() === 'ar' ? 'rtl' : 'ltr'", neu: "'ltr'" },
  // Stufe 2: Claude ändert nie selbst
  { name: 'Vorschlag wird ohne Tipp ausgeführt', teil: 'J', datei: KI, alt: 'karten.set(v.nr, { v, karte, protokoll: r.protokoll.id }); neueKarten.push(v.nr); }', neu: 'karten.set(v.nr, { v, karte, protokoll: r.protokoll.id }); neueKarten.push(v.nr); await bestaetigen(v.nr); }' },
  { name: 'Platzhalter landen im Dokument (kein Rückweg)', teil: 'J', datei: 'KI/pro-copilot-werkzeuge.mjs', alt: "art: 'textfeld', text: klar(e.text)", neu: "art: 'textfeld', text: e.text" },
  { name: 'Unterschrift wird ausgefüllt', teil: 'K', datei: KI, alt: "const SPERR_FELD = new Set(['unterschrift', 'qr', 'check']);", neu: 'const SPERR_FELD = new Set([]);' },
  { name: 'Einordnen/Frist schreibt den ganzen Datensatz (gerade Ausgefülltes weg)', teil: 'L', datei: KI, alt: "(x) => { for (const k of angaben) if (x !== d) {", neu: "(x) => { for (const k of Object.keys(d)) if (x !== d) { werte[k] = klon(d[k]);" },
  { name: 'Übernehmen ändert nur den Speicher, nicht die Datenbank', teil: 'L', datei: KI, alt: "const r = await window.WPPDocAendern(d.id, (x) =>", neu: "const r = d; void ((x) =>" },
  { name: 'Rückgängig der Seiten setzt nur die Datei zurück, nicht Seiten und Felder', teil: 'X', datei: KI, alt: "x.pages = klon(st.pages); x.fields = klon(st.fields); x.thumb", neu: "x.thumb" },
  { name: 'Rückgängig „mit meinen Angaben“ lässt neue Felder stehen', teil: 'X', datei: KI, alt: "x.fields = (x.fields || []).filter((y) => !neuIds.includes(y.id));", neu: "x.fields = x.fields || [];" },
  { name: 'neues PDF landet ohne Ordner', teil: 'L', datei: KI, alt: "ordner || null, { still: true", neu: "null, { still: true" },
  { name: 'neues PDF lässt sich nicht zurücknehmen', teil: 'L', datei: KI, alt: "e.zurueck = async () => { for (const st of ['docs', 'files', 'texte'])", neu: "e.zurueckX = async () => { for (const st of ['docs', 'files', 'texte'])" },
  { name: 'Trennstelle wird nicht gesetzt', teil: 'M', datei: KI, alt: "if (v.wie === 'trennen' && vorher === 'kein') spaltKlick(st.p, i);", neu: '' },
  { name: 'Mikrofon nicht angeschlossen', teil: 'N', datei: UI, alt: '\n    mikroAnhaengen();', neu: '' },
  { name: 'Vorlesen ab Werk automatisch', teil: 'O', datei: VORL, alt: "VORGABE = { stimme: '', sprache: '', tempo: 1, hoehe: 1, lautst: 1, auto: false }", neu: "VORGABE = { stimme: '', sprache: '', tempo: 1, hoehe: 1, lautst: 1, auto: true }" },
  { name: 'Vorlesen mit einer Netz-Stimme (Windows, Browser)', teil: 'O', datei: VORL, alt: 'v.localService === true', neu: 'true' },
  { name: 'Vorlesen nennt die Stimme nicht, der Browser wählt selbst', teil: 'O', datei: VORL, alt: 'u.voice = v;', neu: 'if (e.stimme || !v.default) u.voice = v;', grund: /nie die Netz-Stimme/ },
  { name: 'Tempo wird nicht angewendet', teil: 'O', datei: VORL, alt: 'u.rate = e.tempo;', neu: 'u.rate = 1;' },
  { name: 'Kachel „Mit KI ✦“ nicht angeschlossen', teil: 'P', datei: BIB, alt: "window.WPPCopilot.auf(sel && sel.size ? { docIds: [...sel] } : {});", neu: "toast(t('kiBald'));" },
  { name: 'Demo teilt das Masken-Profil', teil: 'Q', datei: KI, alt: "const imBestand = (k) => (demo() ?", neu: "const imBestand = (k) => (false ?" },
  { name: 'Demo: Schlüssel getrennt (neu eintragen nötig)', teil: 'Q', datei: ANS, alt: "var pakete = lesen(PAKETE) || {}, A = null;", neu: "var pakete = (window.WFPDemo && window.WFPDemo.aktiv ? null : lesen(PAKETE)) || {}, A = null;" },
  { name: 'Mikrofon-Zeile nennt die Wahl nicht', teil: 'N', datei: UI, alt: "l = ' · ' + e.sprech.toUpperCase();", neu: "l = '';" },
  { name: 'Modellwahl wieder dauerhaft in der Steuerzeile', teil: 'I', datei: UI, alt: '<span class="cp-leiste-luft"></span>', neu: '<span class="cp-leiste-luft"></span><select class="cp-modell" aria-label="Modell"><option>Opus</option></select>' },
  { name: 'Umfang wieder als eigene Zeile', teil: 'I', datei: UI, alt: 'if (Z.umfangAuf && !Z.tafel) h += umfangHtml(off);', neu: 'if (!Z.tafel) h += umfangHtml(off);' },
  { name: 'Steuerzeile bricht um (Weg/Maske als Wörter)', teil: 'I', datei: CSS, alt: '.cp-leiste { display: flex; align-items: center; gap: .25rem; min-height: var(--cp-k); flex-wrap: nowrap;', neu: '.cp-leiste { display: flex; align-items: center; gap: .25rem; min-height: var(--cp-k); flex-wrap: wrap; } .cp-leiste::before { content: "Kopieren und einfügen · durch die Maske"; flex: 1 0 100%;' },
  { name: 'Schnellaufträge brechen um', teil: 'I', datei: CSS, alt: '.cp-wege { flex-wrap: nowrap; }', neu: '.cp-wege { flex-wrap: wrap; }' },
  { name: 'ohne Stimme kein ehrlicher Hinweis', teil: 'O', datei: UI, alt: ": `<p class=\"cp-spur rot\" data-keine-stimme>${esc(keineStimme())}</p>`}", neu: ": ''}" },
  // Klaus 22.12.2026: Vorlesen über Androids Sprachausgabe, Spracherkennung direkt im Copilot, einfache Worte
  { name: 'Android liest nicht über das eigene Plugin', teil: 'X', datei: VORL, alt: "const plugin = () => (window.Capacitor?.isNativePlatform?.()", neu: "const plugin = () => (false && window.Capacitor?.isNativePlatform?.()" },
  { name: 'Netz-Stimme angeboten (Text ginge an den Anbieter)', teil: 'X', datei: VORL, alt: '!v.netz && !v.fehlt', neu: '!v.fehlt' },
  { name: 'nicht geladene Stimme angeboten', teil: 'X', datei: VORL, alt: '!v.netz && !v.fehlt', neu: '!v.netz' },
  { name: 'neue Stimme erst nach Neustart', teil: 'X', datei: VORL, alt: "geladen = null; laden(); } });", neu: "} });" },
  { name: 'Anhalten hält nicht an', teil: 'X', datei: VORL, alt: "Promise.resolve(p.stopp({})).catch(() => {});", neu: '' },
  { name: 'gescheitertes Vorlesen bleibt still', teil: 'X', datei: UI, alt: "V.lesen(text, i, () => toast(T('lesefehler')))", neu: 'V.lesen(text, i, () => {})' },
  { name: 'Spracherkennung fehlt im Copilot', teil: 'N', datei: UI, alt: 'window.WPPSprache?.zeigeIn?.(p)', neu: 'false' },
  { name: 'Modelle im Copilot hinter einem Fenster', teil: 'N', datei: SPM, alt: "if (V.art === 'copilot') return wahl", neu: "if (false) return wahl" },
  { name: 'Testfeld liegt als Fenster über dem Copilot', teil: 'N', datei: SPM, alt: "#wppSprache .wpp-sr-test:not([hidden]),", neu: "#wppSpracheKi .wpp-sr-test:not([hidden]),#wppSprache .wpp-sr-test:not([hidden])," },
  { name: 'Maske aus, aber „verdeckt Namen“ versprochen', teil: 'N', datei: UI, alt: "K.modus.lesen() === 'maske' ? 'k_leer' : 'k_leer_offen'", neu: "'k_leer'" },
  // Vorschau statt Tabellenkarten, Werkzeuge je Ansicht, Scanner (HS-WPP 21.12.2026)
  { name: 'Vorschau erscheint nicht im Dokument', teil: 'J', datei: UI, alt: "const el = seiten[r.seite]; if (!el) continue;", neu: 'continue;' },
  { name: 'Verwerfen lässt die Vorschau stehen', teil: 'J', datei: UI, alt: "if (!k || (k.stand !== 'offen' && !hell) || !k.vorschau) continue;", neu: "if (!k || !k.vorschau) continue;" },
  // Werkzeugliste mit Direktausführung (Klaus 21.12.2026)
  { name: 'angehakt wird nicht selbst ausgeführt', teil: 'JR', datei: UI, alt: "if (k && k.stand === 'offen' && K.werkzeuge.selbst(k.art)) auto.push(nr);", neu: '' },
  { name: 'Haken weg wirkt nicht (immer selbst)', teil: 'JK', datei: 'KI/pro-copilot-werkzeuge.mjs', alt: "(wahl && typeof wahl[name] === 'boolean' ? wahl[name] : SELBST_AB_WERK.has(name))", neu: 'true' },
  { name: 'Rückgängig nimmt nur den letzten Schritt zurück', teil: 'J', datei: UI, alt: "for (const nr of (c === 'alle-zurueck' ? m.karten.slice().reverse() : m.karten))", neu: "for (const nr of (c === 'alle-zurueck' ? m.karten.slice(-1) : m.karten))" },
  { name: 'Selbst-Ausführung ohne Hervorhebung in der Ansicht', teil: 'J', datei: UI, alt: "k.auto = true; k.hell = Date.now() + 4000; if (x.neuId)", neu: "k.auto = true; if (x.neuId)" },
  { name: 'neues PDF ab Werk selbst ausgeführt', teil: 'J', datei: 'KI/pro-copilot-werkzeuge.mjs', alt: "SELBST_AB_WERK = new Set(['notiz_vorschlagen', 'markieren_vorschlagen', 'angaben_ausfuellen',", neu: "SELBST_AB_WERK = new Set(['pdf_entwerfen', 'notiz_vorschlagen', 'markieren_vorschlagen', 'angaben_ausfuellen'," },
  { name: 'Feldart wird nicht übernommen', teil: 'K', datei: KI, alt: 'f.value = w.wert; if (w.typ) f.type = w.typ;', neu: 'f.value = w.wert;' },
  { name: 'Werkzeuge nicht je Ansicht (alle überall)', teil: 'KMR', datei: 'KI/pro-copilot-werkzeuge.mjs', alt: 'return aktiveWerkzeuge(wahl).filter((w) => l.includes(w.name));', neu: 'return aktiveWerkzeuge(wahl);' },
  { name: 'Scanner: Verwerfen stellt das Bild nicht zurück', teil: 'R', datei: KI, alt: 'const z = scanner(); if (z) scanZurueck(z, e.scanVorher); e.scanVorher = null;', neu: 'e.scanVorher = null;' },
  { name: 'Scanner: keine Vorschau (Nachher = Vorher)', teil: 'R', datei: KI, alt: 'scanSetzen(z, e.v.einst); await naechsterRahmen(); e.karte.bildNachher', neu: 'await naechsterRahmen(); e.karte.bildNachher' },
  { name: 'Scanner: Bild wird nicht auf dem Gerät gemessen', teil: 'R', datei: KI, alt: "const m = bildMessen(); if (!m) return { stuecke: [], gesperrt: [], leer: 'Gerade ist kein Scanner-Bild offen.' };", neu: "const m = null; if (!m) return { stuecke: [], gesperrt: [], leer: 'Gerade ist kein Scanner-Bild offen.' };" },
  // Meine Angaben + „Mit meinen Angaben ausfüllen“ (Klaus 21.12.2026)
  { name: 'Angaben: Werte gehen an Claude', teil: 'S', datei: KI, alt: "${l.map((a) => `${a.schluessel} · ${a.titel}", neu: "${l.map((a) => `${a.schluessel} · ${a.titel} = ${angabeWert(a.schluessel)}" },
  { name: 'Angaben im Klartext abgelegt', teil: 'S', datei: ANG, alt: "paket = await A.zu(hex, 'geraet', ZWECK, JSON.stringify(s));", neu: 'paket = s;' },
  { name: 'Sicherung ohne Angaben (Kopfstück)', teil: 'S', datei: SICH, alt: "...(angaben && Array.isArray(angaben.personen) && angaben.personen.length ? { angaben } : {}), ", neu: '' },
  { name: 'Sicherung der App gibt die Angaben nicht mit', teil: 'S', datei: SICH, alt: '{ signal: l.signal, jetzt, quittungen, ausgaenge, angaben, fort:', neu: '{ signal: l.signal, jetzt, quittungen, ausgaenge, fort:' },
  { name: 'Zurückholen überschreibt/verdoppelt Angaben', teil: 'S', datei: ANG, alt: 'var dazu = neu.filter(function (p) { return !da[p.id]; });', neu: 'var dazu = neu;' },
  { name: 'Demo teilt die echten Angaben', teil: 'S', datei: ANG, alt: "var schl = function () { return demo() ?", neu: "var schl = function () { return false ?" },
  { name: 'Datumsangabe wird kein Datumsfeld', teil: 'S', datei: KI, alt: "const t = z.typ || (angabeDatum(z.angabe) ? 'datum' : ''); if (t) f.type = t;", neu: '' },
  { name: 'Namen aus „Meine Angaben“ nicht in der Maske', teil: 'S', datei: KI, alt: 'ANGABEN_MASKE = a ?', neu: 'ANGABEN_MASKE = false ?' },
  { name: 'Person aus dem Auftrag („für Lio“) übergangen', teil: 'S', datei: ANG, alt: 'if (imText.length === 1) return imText[0];', neu: '' },
  { name: 'Angaben: Unterschrift wird ausgefüllt', teil: 'S', datei: KI, alt: "if (SPERR_FELD.has(f.type)) return { ok: false, grund: `Das Feld ${z.feld} (Unterschrift", neu: "if (false) return { ok: false, grund: `Das Feld ${z.feld} (Unterschrift" },
  // ✦ weicht Fußzeilen aus (HS-WPP/B5 21.12.2026)
  { name: '✦ weicht nicht aus (liegt auf „Speichern“)', teil: 'T', datei: UI, alt: 'for (let i = 0; i < 4; i++) {\n      const k = b.getBoundingClientRect(), oben = fussOben(k);', neu: 'for (let i = 0; i < 0; i++) {\n      const k = b.getBoundingClientRect(), oben = fussOben(k);' },
  { name: '✦ beachtet nur Knöpfe, nicht die Fußleiste', teil: 'T', datei: UI, alt: 'for (const e of document.querySelectorAll(FUSS_FLAECHEN)) {', neu: "for (const e of document.querySelectorAll('.nichts-da')) {" },
  { name: '✦: Eingang-Zeile vergessen', teil: 'T', datei: UI, alt: "const RAND_LEISTEN = '#nativeIncoming, ", neu: "const RAND_LEISTEN = '", auch: [["if (!e.closest('#cp, #cp-stern, #dokGitter > .dok')) dazu(e, true);", "if (!e.closest('#cp, #cp-stern, #dokGitter > .dok, #nativeIncoming')) dazu(e, true);"]] },
  { name: '✦: Leisten am Rand nur als Knöpfe (ganze Fläche vergessen)', teil: 'T', datei: UI, alt: "[data-fusszeile], ' + RAND_LEISTEN;", neu: "[data-fusszeile]';" },
  { name: '✦: Toast zählt auch unsichtbar', teil: 'T', datei: UI, alt: "if (st.display === 'none' || st.visibility === 'hidden' || +st.opacity < 0.05) return false; }\n    return true;", neu: "if (st.display === 'none') return false; }\n    return true;" },
  { name: 'Ausweichen überschreibt die gemerkte Lage', teil: 'T', datei: UI, alt: 'if (y <= 4 - r.top) break;\n    }', neu: 'if (y <= 4 - r.top) break;\n    }\n    if (fussOben({ top: -1e9, bottom: 1e9, left: -1e9, right: 1e9 }) != null) { knopfLage = { x, y }; schreib(KNOPF, knopfLage); }' },
  // Dokumentansicht (#117): Markieren, Seiten, Zusammenführen
  { name: 'Markieren ab Werk nicht selbst', teil: 'U', datei: 'KI/pro-copilot-werkzeuge.mjs', alt: "SELBST_AB_WERK = new Set(['notiz_vorschlagen', 'markieren_vorschlagen', ", neu: "SELBST_AB_WERK = new Set(['notiz_vorschlagen', " },
  { name: 'Seiten ab Werk ohne Rückfrage', teil: 'U', datei: 'KI/pro-copilot-werkzeuge.mjs', alt: "SELBST_AB_WERK = new Set(['notiz_vorschlagen', 'markieren_vorschlagen', ", neu: "SELBST_AB_WERK = new Set(['notiz_vorschlagen', 'markieren_vorschlagen', 'seiten_ordnen_vorschlagen', 'seiten_loeschen_vorschlagen', " },
  { name: 'Markierung bleibt nach Rückgängig', teil: 'U', datei: KI, alt: 'const mk = window.WPPDokument.marker; await mk.radieren(id);', neu: 'const mk = window.WPPDokument.marker;' },
  { name: 'alle Seiten löschbar', teil: 'U', datei: KI, alt: "if (v.seiten.length >= n) return { ok: false, grund: 'Mindestens eine Seite muss bleiben.", neu: "if (false) return { ok: false, grund: 'Mindestens eine Seite muss bleiben." },
  { name: 'Seiten-Rückgängig stellt die Datei nicht her', teil: 'U', datei: KI, alt: 'e.zurueck = async () => { await dokStandZurueck(stand, nachher); };', neu: 'e.zurueck = async () => {};' },
  { name: 'Seiten-Rückgängig auf geändertem Stand', teil: 'U', datei: KI, alt: "if (nachher && !gleicheBytes(await DB().getFile(st.id), nachher)) throw", neu: "if (false) throw" },
  { name: 'unvollständige Reihenfolge löscht stillschweigend Seiten', teil: 'U', datei: KI, alt: "if (v.reihenfolge && (v.reihenfolge.length !== n || new Set(v.reihenfolge).size !== n || v.reihenfolge.some((q) => q < 1 || q > n)))", neu: "if (false)" },
  { name: 'Zusammenführen nicht angeschlossen', teil: 'U', datei: KI, alt: 'await window.WPPDokument.zusammenMit(v.kennungen.map', neu: 'void (v.kennungen.map' },
  // Schutz beim Dokumentwechsel (HS-WPP 21.12.2026)
  { name: 'Wechsel: Vorschlag trifft das andere Dokument', teil: 'V', datei: KI, alt: 'if (anDok(v)) { if (v.docId === undefined)', neu: 'if (false) { if (v.docId === undefined)' },
  { name: 'Wechsel: Kennung erst beim Tipp statt beim Start', teil: 'V', datei: KI, alt: 'if (v.docId === undefined) v.docId = startDoc;', neu: 'v.docId = offenesDok() ? offenesDok().id : null;' },
  { name: 'Wechsel: Rückgängig im falschen Dokument', teil: 'V', datei: KI, alt: 'if (e.v.docId && anDok(e.v)) {', neu: 'if (false) {' },
  { name: 'Rückgängig vergleicht Felder und Seiten nicht', teil: 'U', datei: KI, alt: "if (e.nach && !kette && (await standVon(e.nach.id)) !== e.nach.stand) return", neu: "if (false) return" },
  // Abnahme 2 (HS-WPP 21.12.2026)
  { name: 'Abnahme 2: ✦ sucht keine freie Stelle', teil: 'W', datei: UI, alt: 'if (trifft(b.getBoundingClientRect(), H)) { const p', neu: 'if (false) { const p' },
  { name: 'Abnahme 2: ✦ übersieht Eingabefelder', teil: 'W', datei: UI, alt: `const BEDIEN = 'button, a[href], input:not([type="hidden"]), select, textarea, `, neu: "const BEDIEN = 'button, a[href], " },
  { name: 'Abnahme 2: ✦ rechnet beim Rollen nicht neu', teil: 'W', datei: UI, alt: "document.addEventListener('scroll', (ev) => { if", neu: "document.addEventListener('scroll-aus', (ev) => { if" },
  // „Straßen im Fließtext“ hat hier keinen Fall mehr: seit dem KI-Kern ca42808 verdeckt sie auch der Kern, ein Riegel allein zeigt nichts. Die Probe W prüft sie weiter.
  { name: 'Abnahme 2: „In der Anlage 3“ als Straße verdeckt', teil: 'W', datei: MASKE, alt: "if (name.split(/\\s+/).some((w) => KEINE_STRASSE.has(w.toLocaleLowerCase('de')))) { lesbar.push(ganz); return ganz; }", neu: '' },
  { name: 'Gegenfälle nicht vor dem Kern geschützt', teil: 'M', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: 'firmenSchuetzen([...firmen, ...str.lesbar, ', neu: 'firmenSchuetzen([...firmen, ', grund: /Im Quartal 4/ },
  { name: 'Abnahme 2: Begrüßung ohne Werkzeugliste', teil: 'W', datei: UI, alt: "${K ? leerWerkzeuge() : ''}</p>", neu: '</p>' },
  { name: 'Abnahme 2: Begrüßung folgt der Einstellung nicht', teil: 'W', datei: UI, alt: 'an = l.filter(x => x.an).map(kurz), aus = l.filter(x => !x.an).map(kurz)', neu: 'an = l.map(kurz), aus = []' },
  { name: 'Abnahme 2: Platzhalter bei 360 abgeschnitten', teil: 'W', datei: UI, alt: "feld.placeholder = passt(feld, T('feld')) ? T('feld') : T('feld_kurz');", neu: "feld.placeholder = T('feld');" },
  { name: 'Abnahme 2: „einzeln ›“ bei 360 abgeschnitten', teil: 'W', datei: CSS, alt: '.cp-vleiste { display: flex; gap: .375rem; flex-wrap: wrap; align-items: center; }\n.cp-vleiste .cp-k { white-space: nowrap; flex: 0 0 auto; }', neu: '.cp-vleiste { display: flex; gap: .375rem; align-items: center; }\n.cp-vleiste .cp-k { }' },
  { name: 'Abnahme 2: abgebrochenes Zeichnen des Kerns (console.error) in der Konsole', teil: 'W', datei: UI, alt: 'if (a.length === 1 && abgebrochenesZeichnen(a[0])) return; return', neu: 'return' },
  { name: 'Abnahme 2: abgebrochenes Zeichnen in der Konsole', teil: 'W', datei: UI, alt: "window.addEventListener('unhandledrejection', (ev) => {", neu: "window.addEventListener('unhandledrejection-aus', (ev) => {" },
  { name: 'Dicht: Dokumentname in der Lage im Klartext', teil: 'Y', datei: LAUF, alt: 'const lageR = o.lage ?', neu: 'const lageR = o.lage ? { hinaus: o.lage, map } : o.lage ?' },
  { name: 'Dicht: Ablehnung nennt die Beschriftung im Klartext', teil: 'Y', datei: LAUF, alt: 'if (g.leck) grund =', neu: 'if (true) { /* offen */ } else if (g.leck) grund =' },
  { name: 'Dicht: Klartext-Verlauf geht nach dem Umschalten mit', teil: 'Y', datei: KI, alt: '(verlaufOffen || strenger(', neu: '(strenger(' },
  { name: 'Dicht: Name aus dem Brief bleibt in der Frage', teil: 'Y', datei: LAUF, alt: "if (o.modus === 'maske' && (o.umfang || []).length) {", neu: 'if (false) {' },
  { name: 'F1: Feldwerte wieder als JSON', teil: '1', datei: KI, alt: "`„${String(x.value ?? '').replace(/\\r\\n?/g, '\\n')}“`", neu: "JSON.stringify(String(x.value ?? ''))", grund: /F1/ },
  { name: 'F2: jeder Absender bleibt lesbar', teil: '1', datei: KI, alt: 'stellen: stellen.filter((s) => istFirma(s, bekannt)),', neu: 'stellen,', grund: /F2/ },
  { name: 'F3: Ort der Verbesserung im Klartext', teil: '2', datei: KI, alt: "ort = o.leck ? 'Ansicht' : o.text;", neu: 'ort = x.ort;', grund: /F3/ },
  { name: 'F4/F7: Zeichen nicht vereinheitlicht', teil: 'V', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: 'ocrUmlauteZusammen(ebnen(x))', neu: 'ocrUmlauteZusammen(String(x))', auch: [['ocrUmlauteZusammen(ebnen(text))', 'ocrUmlauteZusammen(String(text))']], grund: /Sonderzeichen/ },
  { name: 'F5: Meine Angaben erst nach der ersten Frage bekannt', teil: '2', datei: KI, alt: 'if (!p) return null; await angabenLaden();', neu: 'if (!p) return null;', grund: /F5/ },
  { name: 'F6: Umfang vor der Maske geschnitten', teil: '1', datei: VOR, alt: 'grenze = max + 4000;', neu: 'grenze = max;', auch: [['const RAND = 400;', 'const RAND = 0;'], ['t.slice(0, i > max ? i : grenze)', 't.slice(0, grenze)']], grund: /F6/ },
  { name: 'F6: halber Platzhalter am Schnitt', teil: '1', datei: VOR, alt: 'if (e < text.length && auf2 > zu2) e = auf2;', neu: '', grund: /F6/ },
  { name: 'F6: Suche vor der Maske geschnitten', teil: '1', datei: KI, alt: 't.slice(Math.max(0, i - 520), i + 620)', neu: 't.slice(Math.max(0, i - 120), i + 220)', auch: [['vorne: i > 520, hinten: i + 620 < t.length', 'vorne: false, hinten: false']], grund: /F6/ },
  { name: 'F6: Stapel vor der Maske geschnitten', teil: '2', datei: KI, alt: ".map((z) => z.text).join('\\n')}`, max: 1500", neu: ".map((z) => z.text).join('\\n').slice(0, 1500)}`, max: 0", grund: /Stapel/ },
  { name: 'F7: Nummern nur mit einfachem Leerzeichen', teil: '1', datei: VOR, alt: "const G = '[ .\\\\n-]{0,2}'", neu: "const G = '[ ]?'", grund: /F7/ },
  { name: 'F8: Name im Dateinamen nicht erkannt', teil: '5', datei: VOR, alt: 'export const dateiNamen = (t, merke) => t.replace(', neu: 'export const dateiNamen = (t, merke) => t || t.replace(', grund: /M2/ },
  { name: 'F8: zusammengeschriebene Namen offen', teil: '1', datei: MASKE, alt: 't = geklebteNamen(t, [...an', neu: 'void ((x) => x)(t, [...an', auch: [['(m, name) => merker(m, \'PERSON\', name)); const', '() => 0); const']], grund: /F7|F8/ },
  { name: 'F9: fremder Platzhalter mit bekannter Nummer bleibt', teil: '1', datei: MASKE, alt: '(eigen && Object.hasOwn(map, m)', neu: '(Object.hasOwn(map, m)', auch: [['(wie.eigen && Object.hasOwn(map0 || {}, m)', '(Object.hasOwn(map0 || {}, m)']], grund: /F9/ },
  { name: 'F10: eigene Zeichen aus der Antwort kommen ins Dokument', teil: '1', datei: MASKE, alt: 'offen: [...r.offen, ...fremd]', neu: 'offen: r.offen', grund: /F10/ },
  // ── Maske, Profil, Auge, Seiten-Umfang (test-copilot-maske.mjs) ──
  ...[
    { name: 'Maske: Kontrolle unverändert grün', teil: 'ABCDEFGHJK', gruen: true },
    { name: 'Maske: eigene Zeichen zählen als „schon verdeckt“ (Befund in 1.0.30)', teil: 'C', datei: MASKE, alt: 'return `⟦m${st.length}⟧`; };', neu: 'return `⟦FREI-${st.length}⟧`; };', auch: [['const klarVon = (s) => s.replace(/⟦m(\\d+)⟧/g', 'const klarVon = (s) => s.replace(/⟦FREI-(\\d+)⟧/g'], ['const ein = (s, wie) => s.replace(/⟦m(\\d+)⟧/g', 'const ein = (s, wie) => s.replace(/⟦FREI-(\\d+)⟧/g'], ['.replace(/⟦(?!m\\d+⟧)/g', '.replace(/⟦(?!FREI-\\d+⟧)/g'], ['(?<!⟦m\\d+)⟧', '(?<!⟦FREI-\\d+)⟧'], ["if (r.schonPseudonymisiert) return { text: ''", "if (false) return { text: ''"]] },
    { name: 'Maske: fremde ⟦…⟧ im Dokument nicht entschärft', teil: 'C', datei: MASKE, alt: 'tok: m }) : `‹${x}›`)', neu: 'tok: m }) : m)', auch: [['(map0 || {}, m) ? m : `‹${x}›`)', '(map0 || {}, m) ? m : m)'], [".replace(/⟦(?!m\\d+⟧)/g, '‹')", ''], [".replace(/(?<!⟦m\\d+)⟧/g, '›')", ''], ["if (r.schonPseudonymisiert) return { text: ''", "if (false) return { text: ''"]] },
    { name: 'Maske: keine eigenen Funde (Versichertennummer, Karten, Nummern)', teil: 'A', datei: MASKE, alt: 't = eigeneFunde(t, merker, firmen, ', neu: 't = ((x) => x)(t, merker, firmen, ' },
    { name: 'Maske: Diagnose-Gruppe geht hinaus', teil: 'C', datei: MASKE, alt: '(x.includes(`${k.map[t]} [${g}]`) ? m : t)', neu: 'm', grund: /ohne Gruppe/ },
    { name: 'Spalten: Abstand wird wieder ein Leerzeichen', teil: 'K', datei: VOR, alt: '<= Math.max(0.6, s.h * hochkant * 1.1)', neu: '<= 99', grund: /Spalten/ },
    { name: 'Spalten: leere Zelle verschiebt den Rest', teil: 'K', datei: VOR, alt: 'if (kopf && z.y - kopf.y', neu: 'if (false && z.y - kopf.y', grund: /Spalten/ },
    { name: 'Tabelle endet an der Leerzeile', teil: 'K', datei: VOR, alt: "if (tr !== '1' && tr !== ',' && k + 1", neu: 'if (false && k + 1', grund: /Asbeck/ },
    { name: 'Betrieb ohne Rechtsform über der Anschrift verdeckt', teil: 'K', datei: VOR, alt: 'BRANCHE.test(x) || UEBERSCHRIFT.test(x) ||', neu: '', grund: /Sonnenschein/ },
    { name: 'zerlegter Umlaut bleibt getrennt', teil: 'K', datei: VOR, alt: ".replace(LEER, ' ').normalize('NFC');", neu: ".replace(LEER, ' ');", grund: /Umlaut/ },
    { name: 'Titel ohne Endung verrät den Namen', teil: 'K', datei: VOR, alt: "(titel.has(n) ? a + sauber(n) : z))", neu: 'z)', grund: /Kowalzik/ },
    { name: 'Dateiname im Fließtext', teil: 'K', datei: VOR, alt: '|| TITEL_WORT.test(x.split(', neu: '|| false && TITEL_WORT.test(x.split(', grund: /Kowalzik/ },
    { name: '„Absender: Testfeld Mara“', teil: 'K', datei: VOR, alt: '? m : a + b + merke(n, ', neu: '? m : true ? m : a + b + merke(n, ', grund: /Testfeld|Mara/ },
    { name: 'fremder Name über der eigenen Anschrift', teil: 'K', datei: VOR, alt: 'if (!(Z_BEIDES.test(hier) || (', neu: 'if (!(false && (', auch: [['if (!istAdresse(z)) return m;', 'return m;']], grund: /Kolja/ },
    { name: 'zwei Schreibweisen werden eine', teil: 'K', datei: VOR, alt: 'else if (map[x] !== o) tok = neu(x, o);', neu: '', grund: /zwei Schreibweisen/ },
    { name: 'Fehler im Kern fliegt nach außen', teil: 'K', datei: MASKE, alt: "catch (f) { console.warn('Maske', f && f.name);", neu: 'catch (f) { throw f;' },
    { name: 'Maske: Beträge werden mit verdeckt', teil: 'A', datei: MASKE, alt: "if (n > 0 && (DATUM_TEIL.test(m[2])", neu: "if (false && (DATUM_TEIL.test(m[2])", auch: [["((w.match(/\\d/g) || []).length >= 4 && !DATUM_TEIL.test(w)", "((w.match(/\\d/g) || []).length >= 3"]] },
    { name: 'Maske: Tabellenkopf übersehen', teil: 'A', datei: MASKE, alt: "|| !(z[i].match(NR_KOPF) || []).length) continue;", neu: '|| true) continue;', auch: [['tabellenVerdecken(t, merke, bleibt)', 't']] },
    { name: 'Maske: Name im Anschriftfeld übersehen', teil: 'A', datei: MASKE, alt: 'return namenAmAnschriftfeld(', neu: 'return ((x) => x)(' },
    { name: 'Müller-Thurgau: kürzester Eintrag gewinnt', teil: 'B', datei: MASKE, alt: "l.sort((a, b) => b.w.replace(/[\\s-]/g, '').length - a.w.replace(/[\\s-]/g, '').length", neu: "l.sort((a, b) => a.w.replace(/[\\s-]/g, '').length - b.w.replace(/[\\s-]/g, '').length" },
    { name: 'Müller-Thurgau: Trennung am Zeilenende übersehen', teil: 'B', datei: MASKE, alt: "join('(?:[ \\\\t]*-\\\\s*|\\\\s+)')", neu: "join('(?:-|[ ])')" },
    { name: 'Müller-Thurgau: Ausnahme wirkt nicht', teil: 'B', datei: MASKE, alt: '!x.an ? zeichen({ klar: s, offen: true })', neu: 'false ? zeichen({ klar: s, offen: true })' },
    { name: 'Doppelname nur halb verdeckt', teil: 'B', datei: MASKE, alt: "t.replace(DOPPELNAME, (m, a, n) => a + merker(n, 'NAME'))", neu: 't' },
    { name: 'Korrektur vergisst den Verleser', teil: 'D', datei: MASKE, alt: 'gelesen: aehnlich ? [...z.gelesen, z.text] : z.gelesen', neu: 'gelesen: z.gelesen' },
    { name: 'ähnliche Schreibweisen bleiben offen', teil: 'D', datei: MASKE, alt: 't = aehnlicheVerdecken(t, eintraege, docId, merker);', neu: '' },
    { name: 'Entferntes kommt von selbst wieder', teil: 'D', datei: MASKE, alt: '|| p.weg.some((x) => gleichWort(x, w));', neu: ';' },
    { name: '„Kontakt www.…“ wird übernommen', teil: 'D', datei: MASKE, alt: "if (/www\\.|https?:|@|", neu: 'if (/§§§|', auch: [['/^(?:Kontakt|Telefon', '/^(?:Telefon']] },
    { name: 'Umrechnen gibt alles frei', teil: 'E', datei: MASKE, alt: "text: w, an: true, quelle: 'selbst' }); if (e && !da", neu: "text: w, an: false, quelle: 'selbst' }); if (e && !da" },
    { name: 'unklare Angabe gilt als lesbar', teil: 'E', datei: MASKE, alt: 'an: e.an !== false, dok', neu: 'an: e.an === true, dok' },
    { name: 'Ausnahme gilt in jedem Dokument', teil: 'E', datei: MASKE, alt: 'e.an !== false && !(docId && e.dok.includes(docId))', neu: 'e.an !== false && !e.dok.length' },
    { name: 'Leck-Prüfung kennt Ausnahmen nicht (Fehlalarm)', teil: 'E', datei: MASKE, alt: "const pruef = ein(roh, () => '⟦·⟧');", neu: 'const pruef = ein(roh, (x) => x.klar);' },
    { name: 'Ordner gleichen Namens macht lesbar', teil: 'E', datei: MASKE, alt: '...(profil.stellen || []).filter((s) => !istAn(s)),', neu: '...(profil.stellen || []),', auch: [['...firmen])].filter((w) => !istAn(w)) };', '...firmen])] };'], ["!x.an ? zeichen({ klar: s, offen: true }) : selbstVerdecken(x.e) ? merker(s, NUR_NUMMER(x.e.text) ? 'NUMMER' : 'PERSON', x.e.text) : s", "!x.an ? zeichen({ klar: s, offen: true }) : s"], ['t = aehnlicheVerdecken(t, eintraege, docId, merker);', '']] },
    { name: 'Dokument der Ausnahme kommt nicht im Lauf an', teil: 'F', datei: KI, alt: 'k ? zurueckKenn.get(k) || null : startDoc', neu: 'null' },
    { name: 'Haken umgekehrt', teil: 'F', datei: UI, alt: "K.maske.haken(e.closest('[data-zeile]').dataset.zeile, e.checked,", neu: "K.maske.haken(e.closest('[data-zeile]').dataset.zeile, !e.checked," },
    { name: 'übernommene Zeile ohne ✕', teil: 'F', datei: UI, alt: '<button type="button" class="cp-kb cp-chip" data-c="m-weg"', neu: '<button type="button" ${z.quelle === \'empfaenger\' ? \'data-x\' : \'data-c\'}="m-weg" class="cp-kb cp-chip"' },
    { name: 'Eingabezeile bleibt in den Einstellungen', teil: 'F', datei: UI, alt: 'e.hidden = weg;', neu: '' },
    { name: 'Hinzufügen verliert den Fokus (Tastatur springt)', teil: 'F', datei: UI, alt: 'if (n) { n.focus({ preventScroll: true });', neu: 'if (false) {' },
    { name: 'Auge: Freigabe wirkt nur in der Anzeige', teil: 'G', datei: UI, alt: 'K.maske.fund(f.wert, f.an, f.docId); return vorschauRechnen();', neu: "f.nur = 1; if (!f.an) { const i = Z.vor.stuecke[0]; i.text = i.text.replace(/⟦IBAN-1⟧/, '\\uE000' + f.wert + '\\uE001'); } return zeichnen();" },
    { name: 'Auge: offene Stelle nicht gekennzeichnet', teil: 'G', datei: MASKE, alt: '(zeigen ? `\\uE000${x.klar}\\uE001` : x.klar)', neu: 'x.klar' },
    { name: 'Umfang Seiten: andere Seiten lesbar', teil: 'H', datei: KI, alt: 'const erlaubt = (docId, nr) => !nurSeiten', neu: 'const erlaubt = (docId, nr) => true || !nurSeiten' },
    { name: 'Umfang Seiten: ganzes Dokument geht mit', teil: 'H', datei: UI, alt: "u === 'seite' ? [o.seite] : nrs);", neu: "u === 'seite' ? [o.seite] : null);" },
    { name: 'Umfang Seiten: Ändern außerhalb erlaubt', teil: 'H', datei: KI, alt: 'if (ausserhalb(v)) return', neu: 'if (false) return' },
    { name: 'Dokumentliste: gleiche Namen nicht zu unterscheiden', teil: 'H', datei: UI, alt: '<small>${esc(dokZusatz(d))}</small>', neu: '<small></small>' },
    { name: 'eigenes Zahnrad (Sonne)', teil: 'J', datei: UI, alt: "get rad() { return svgVon('einst'); }", neu: "rad: '<svg viewBox=\"0 0 24 24\"><path d=\"M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1\"/></svg>'" },
    { name: 'Tablet: Öffnen holt die Tastatur', teil: 'J', datei: UI, alt: "&& matchMedia('(pointer:fine)').matches && !/Android/i.test(navigator.userAgent)", neu: '' },
    { name: 'Feld verschwindet ohne Abmelden', teil: 'J', datei: UI, alt: ' alt.blur();', neu: ' window.__nichts = 1;' },
  ].map((f) => ({ ...f, probe: 'test-copilot-maske.mjs' })),
  { name: 'F11: alter Verlauf geht nach strengerer Maske mit', teil: '2', datei: KI, alt: '(verlaufOffen || strenger(verlaufStand, standJetzt))', neu: 'verlaufOffen', grund: /F11/ },
  { name: 'F11: neuer Profileintrag zählt nicht', teil: '2', datei: KI, alt: " || neu.zu.some((x) => !alt.zu.includes(x) && !neu.frei.some((f) => f.split('|')[0] === x))", neu: '', grund: /F11/ },
  { name: 'F12: Gründe im Klartext', teil: '3', datei: LAUF, alt: 'const v = o.tor.verdecken(String(g), map); if (v.leck)', neu: 'if (true) return String(g); const v = { leck: 1 }; if (v.leck)', grund: /3: / },
  { name: 'N1: Werte aus „Meine Angaben“ nicht in der Maske', teil: '4', datei: MASKE, alt: 'f0.zurueck(werteVerdecken(f0.schuetzen(t), profil.werte || [], merker))', neu: 't', grund: /N1 Text/ },
  { name: 'N1: persönliches Feld geht im Klartext', teil: '4', datei: KI, alt: '(istPersoenlich(x.label, x.type, x.value) || eigene', neu: '(eigene', grund: /N1 Feld/ },
  { name: 'N1: Wert aus „Meine Angaben“ in fremd beschriftetem Feld', teil: '4', datei: KI, alt: " || eigene.has(ebnen(x.value).trim().toLocaleLowerCase('de')))", neu: ')', grund: /N1 kurz/ },
  { name: 'N1: gewöhnlicher Feldwert verdeckt den übrigen Text', teil: '4', datei: MASKE, alt: "merker(g, 'ANGABE', nurHier(klarVon(g)))", neu: "merker(g, 'ANGABE')", grund: /übriger Text lesbar|assert\.ok\(drei\)/ },
  { name: 'N1: Zeichen am gewöhnlichen Wert bleibt auf dem Rückweg', teil: '4', datei: MASKE, alt: 'ohneMarke(nurHierWeg(r.text))', neu: 'ohneMarke(r.text)', grund: /Rückweg/ },
  { name: 'M1: Freigabe öffnet das ganze Feld', teil: '5', datei: MASKE, alt: "for (const g of ganz.map((x) => fremde(rein(x))).filter((x) => x.trim() && !eintraege.some((e) => !eintragAn(e, docId) && [e.text, ...e.gelesen].some((w) => gleichWort(w, x)))))", neu: "for (const g of ganz.map((x) => fremde(rein(x))).filter((x) => x.trim() && !eintraege.some((e) => !eintragAn(e, docId) && x.includes(e.text))))", grund: /M1/ },
  { name: 'M2: Name nur mit Unterstrich gemerkt', teil: '5', datei: VOR, alt: "merke(m, 'NAME', m.split(ganz[ab - 1]).join(' '))", neu: "merke(m, 'NAME')", grund: /M2/ },
  { name: 'M3: Vermieter, Mieter, Kind nicht persönlich', teil: '5', datei: VOR, alt: 'return PERSOENLICH.test(l) || PERSON_RE.test(l);', neu: 'return PERSOENLICH.test(l);', grund: /M3 Quendel/ },
  { name: 'M3: Datum ohne Beschriftung lesbar', teil: '5', datei: VOR, alt: 'return heute.getFullYear() - j > 1; }', neu: 'return false; }', grund: /M3 3/ },
  { name: 'L3: „Name des Produkts“ gilt als persönlich', teil: '5', datei: VOR, alt: 'if (v && !PERSON_RE.test(v[1])) return false;', neu: '', grund: /L3 Feld/ },
  { name: 'A: Name über der Anschrift übersehen', teil: '5', datei: MASKE, alt: 'return namenAmAnschriftfeld(', neu: 'return ((x) => x)(', grund: /'A / },
  { name: 'A: Name vor der Anschrift in einer Zeile übersehen', teil: 'X', probe: 'test-copilot-maske.mjs', datei: VOR, alt: 'return x ? co + n.replace(x,', neu: 'return false ? co + n.replace(x,', grund: /Regel Name vor der Anschrift/ },
  { name: 'A: Firma über der Anschrift verdeckt', teil: '5', datei: VOR, alt: "|| istFirma(x) || FIRMA_EIGEN.test(x) ||", neu: '||', grund: /A bleibt lesbar/ },
  { name: 'L2: Datum mit Monatskürzel', teil: '5', datei: VOR, alt: "|${MONAT_KURZ[m - 1] || 'x'}", neu: '', grund: /L2/ },
  { name: 'L3: eigener Ort im Behördennamen verdeckt', teil: '5', datei: MASKE, alt: ', ...werteLesbar(t, profil.werte || [])', neu: '', grund: /L3 Behörde/ },
  { name: 'Tempo: jede Frage prüft den ganzen Verlauf', teil: '6', datei: LAUF, alt: 'if (m && !koennteStehen(m.v, werte.slice(m.bis)))', neu: 'if (false)', grund: /noch einmal/ },
  { name: 'Tempo: neuer Name wird im alten Text übersehen', teil: '6', datei: LAUF, alt: 'if (m && !koennteStehen(m.v, werte.slice(m.bis)))', neu: 'if (m)', grund: /später bekannter/ },
  { name: 'Tipp: Neuzeichnen nimmt den Knopf unter dem Finger weg', teil: '7', datei: UI, alt: 'if (druck) { druck.offen = true; return; }', neu: '', grund: /unter dem Finger/ },
  { name: 'Tipp: langes Halten blockiert das Zeichnen', teil: '7', datei: UI, alt: 'const DRUCK_MS = 1500;', neu: 'const DRUCK_MS = 1e6;' },
  { name: 'Tipp: aufgeschobenes Zeichnen fällt aus', teil: '7', datei: UI, alt: 'if (d.offen) zeichnen(); }', neu: '}' },
  { name: 'L1: innere Marke in „Wer ist wer?“', teil: '5', datei: KI, alt: "nurHierWeg(map[token] || '')", neu: "map[token] || ''", grund: /L1/ },
  { name: 'Striche: Sonderstriche nicht gleich behandelt', teil: '8', datei: VOR, alt: "replace(/[\\u2010\\u2011\\u2012\\u2043\\ufe58\\ufe63]/g, '-')", neu: "replace(/[\\u2010]/g, '-')", grund: /U\+2011/ },
  { name: 'Striche: Halbgeviertstrich und Minus zwischen Ziffern', teil: '8', datei: VOR, alt: "? '-' : c; });", neu: "? c : c; });", grund: /U\+2013/ },
  { name: 'Striche: Vollbreite und arabische Ziffern lesbar', teil: '8', datei: VOR, alt: '.replace(/[\\u0660-\\u0669]/g, (c) => String(c.charCodeAt(0) - 0x660))', neu: '', grund: /arabische Ziffern/ },
  { name: 'Striche: Original wird umgeschrieben', teil: '8', datei: VOR, alt: "return pos === flach.length ? { ...r, map, text: aus.join('') } : { ...r, map };", neu: 'return { ...r, map };', grund: /Zeichen für Zeichen/ },
  { name: 'Striche: Zuordnung merkt nicht das Original', teil: '8', datei: VOR, alt: 'NUR_HIER + e.slice(pos, ende) + NUR_HIER : e.slice(pos, ende);', neu: 'r.map[x] : r.map[x];', grund: /Original im Vorschlag/ },
  { name: 'Striche: U+2015 fehlt', teil: '8', datei: VOR, alt: '[\\u2013\\u2014\\u2015\\u2212]', neu: '[\\u2013\\u2014\\u2212]', grund: /U\+2015/ },
  { name: 'fremde ⟪…⟫ werden zum Platzhalter', teil: '9', datei: VOR, alt: "merker(x, 'NAME')) : m; }).replace(", neu: "merker(x, 'NAME')) : m; }).replace(/⟪([^⟪⟫\\n]*)⟫/g, '⟦$1⟧').replace(", grund: /fremde Klammern/ },
  { name: 'Tabellen nicht spaltenweise', teil: '9', datei: MASKE, alt: 'tabellenVerdecken(t, merke, bleibt)', neu: 't', grund: /Tabelle mit/ },
  { name: 'Tabellen: Sache unter „Name“ und Ort verdeckt', teil: '9', datei: MASKE, alt: ", ...bleibt.map((x) => x.replace(/\\t/g, ' '))", neu: '', grund: /bleibt: / },
  { name: 'Tabellen: Warenliste gilt als Personen', teil: '9', datei: VOR, alt: 'if (ware) continue;', neu: 'if (ware) arten[arten.indexOf("name")] = "sicher";', grund: /Druckerpapier/ },
  { name: 'Name auf zwei Zeilen unter „Name:“', teil: 'X', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: 'namenAusBeschriftung(nameUnterFeld(', neu: 'namenAusBeschriftung(((x) => x)(', grund: /Regel zwei Zeilen/ },
  { name: 'kurzer Vorname bleibt stehen', teil: '9', datei: MASKE, alt: "t = ganzeNamen(t, [...an.filter((w) => !/\\d/.test(w)), ...profil.personen], merker);", neu: '', grund: /Hallo Jo/ },
  { name: 'Telefon mit Punkt, IBAN klein', teil: '9', datei: MASKE, alt: "t = kontaktFinden(namenAusBeschriftung(t, merke).replace(/\\t/g, ' '), merke);", neu: "t = namenAusBeschriftung(t, merke).replace(/\\t/g, ' ');", grund: /Tel 0171/ },
  { name: 'Straßen: Bindestrich-Straße ohne PLZ lesbar', teil: '9', datei: MASKE, alt: 'kettenVerdecken(strassenVorab(t, merke), merke)', neu: 'kettenVerdecken(t, merke)', grund: /Ossietzky/ },
  { name: 'Straßen: Uhrzeit und Betrag gelten als Hausnummer', teil: '9', datei: VOR, alt: '(?![\\\\p{L}\\\\p{N}]|[.,:]\\\\d|', neu: '(?![\\\\p{L}\\\\p{N}]|', grund: /18:30|Stellplatz/ },
  { name: 'Name über der Anschrift', teil: '9', datei: MASKE, alt: 'return namenAmAnschriftfeld(', neu: 'return ((x) => x)(', grund: /weg: (?:Kowalzik Lena|Hier wohnt|Jan)/ },
  { name: '„Stellplatz 20,00 EUR“ als Anschrift', teil: '9', datei: MASKE, alt: '...keineAnschrift(t, [...an, ...profil.personen]), ', neu: '', grund: /Stellplatz/ },
  { name: 'Alter Markt 5 bleibt lesbar', teil: 'M', probe: 'test-copilot-maske.mjs', datei: VOR, alt: '|chaussee|markt|wall|graben|tor|steig|stieg|steg|kai|bleichen|burstah)', neu: '|chaussee)', grund: /Alter Markt 5/ },
  { name: 'Ernst-Reuter-Haus 4 bleibt lesbar', teil: 'M', probe: 'test-copilot-maske.mjs', datei: VOR, alt: '{2,8}(?:haus|heim|stift)', neu: '{2,8}(?:haus9)', grund: /Ernst-Reuter-Haus 4/ },
  { name: 'Nummer mit Klammern bleibt lesbar', teil: 'M', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: '(?:[([]0[)', neu: '(?:[([]9[)', grund: /4321|171/ },
  { name: 'Zahl vor der Nummer: Erkennung fällt aus', teil: 'M', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "const TEL_VOR = '(?<![", neu: "const TEL_VOR = '(?<!\\\\d )(?<![", auch: [["telefonFinden(rufnummernFinden(t, merker), merker)", "telefonFinden(t, merker)"]], grund: /vor der Nummer „(?:Linden|Zimmer)/ },
  { name: 'Punkt vor der Nummer: Erkennung fällt aus', teil: 'M', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: '[\\\\p{L}\\\\p{N},/+-])(?<!', neu: '[\\\\p{L}\\\\p{N}.,/+-])(?<!', auch: [['telefonFinden(rufnummernFinden(t, merker), merker)', 'telefonFinden(t, merker)']], grund: /vor der Nummer „(?:Fon|Nr)/ },
  { name: '„(0 43 21)“ ohne Stichwort lesbar', teil: 'M', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: '(?:[ ]?\\\\d){1,5}\\\\)$', neu: '\\\\d{1,5}\\\\)$', auch: [['telefonFinden(rufnummernFinden(t, merker), merker)', 'telefonFinden(t, merker)']], grund: /43 21/ },
  { name: 'Monate und Daten gelten als Telefon', teil: 'M', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: 'if (d) {', neu: 'if (false) {', grund: /lesbar: Datum|Datum, Betrag|vor der Nummer „am/ },
  { name: 'Betrag in Zweiergruppen gilt als Telefon', teil: 'M', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: '|[ ]?(?:€|EUR|Euro))`', neu: ')`', grund: /bleibt: 0 12 34/ },
  { name: 'Zahlenreihe gilt als Telefon', teil: 'M', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: '|| !(/\\d{3}/.test(m[0])', neu: '|| !(true', grund: /bleibt: (?:Pos|08)/ },
  { name: 'Datum und Nummer gelten als Kartennummer', teil: 'M', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: 'luhn(m) && !TEL_DATUM.test(m)', neu: 'luhn(m)', grund: /01-12-2026/ },
  { name: 'Telefonnummer mit Umbruch bleibt lesbar', teil: 'M', probe: 'test-copilot-maske.mjs', datei: VOR, alt: '[/-]?[ ]*\\n[ ]*\\d(?:[ -]?\\d){3,9}', neu: '[/-]?[ ]*\\n[ ]*\\d(?:[ -]?\\d){30,90}', grund: /Tel/ },
  { name: 'Belegnummer gilt als Telefon', teil: 'M', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: '(?:Beleg|Bon|Artikel|', neu: '(?:Artikel|', grund: /Beleg/ },
  { name: 'Langer Wert: Muster sprengt den Stapel', teil: 'L', probe: 'test-copilot-maske.mjs', datei: VOR, alt: 'if (w.length > LANG) return langesMuster(w);', neu: '', grund: /kleinster Fall/ },
  { name: 'Langer Eintrag wird abgeschnitten', teil: 'L', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: '.trim().slice(0, 200000); if', neu: '.trim().slice(0, 200); if', grund: /unverdeckt/ },
  { name: 'Riesenwort geht lesbar hinaus', teil: 'L', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "t.replace(RIESENWORT, (m) => inStuecken(m, (x) => merke(x, 'ANGABE')))", neu: 't' },
  { name: 'Dateiname verrät den Namen', teil: '9', datei: MASKE, alt: 't = titelImText(riesenWorte(', neu: 't = ((x) => x)(riesenWorte(', grund: /Dateiname/ },
  { name: 'falsch geklammerter Platzhalter geht durch', teil: '9', datei: LAUF, alt: ', ...falschGeklammert(x, map, verlauf)', neu: '', grund: /abgelehnt/ },
  { name: '„[Name 1]“ aus dem Brief wird abgelehnt', teil: '9', datei: LAUF, alt: 'return f.filter((y) => !texte.some((t) => t.includes(y)));', neu: 'return f;', grund: /aus dem Brief/ },
  { name: 'Maske → offen: Karte zeigt Platzhalter', teil: '9', datei: LAUF, alt: '(Object.hasOwn(map, m) ? o.tor.zurueck(m, map).text : m)', neu: 'm', grund: /zurückgeführt/ },
  { name: 'Betrag gilt als gespeichertes Telefon', teil: 'M', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "x.art === 'TELEFON' && istBetrag(", neu: "false && istBetrag(", grund: /Betrag bleibt/ },
  { name: 'Nummer in Betragsform bleibt lesbar', teil: 'M', probe: 'test-copilot-maske.mjs', datei: VOR, alt: 'return !NR_WORT.test(t.slice(Math.max(0, s - 24), s));', neu: 'return true;', grund: /Nummer verdeckt/ },
  { name: 'Text ändern: Platzhalter nicht zurückübersetzt', teil: 'g', datei: 'KI/pro-copilot-werkzeuge.mjs', alt: 'alt: klar(e.alt), neu: klar(e.neu)', neu: 'alt: e.alt, neu: e.neu', grund: /./ },
  { name: 'Text ändern: Vorschau fehlt im Dokument', teil: 'g', datei: 'KI/pro-copilot-ki.mjs', alt: "text: v.probe.neu, typ: 'druck'", neu: "text: v.alt, typ: 'druck'", grund: /Vorschau im Dokument/ },
  { name: 'Text ändern: Rückgängig nimmt nur den letzten Schritt', teil: 'g', datei: 'KI/pro-copilot-ki.mjs', alt: 'window.WPPText.rueckgaengig(schritt, true)', neu: 'true', grund: /Rückgängig stellt/ },
  { name: 'Text ändern läuft ab Werk selbst', teil: 'g', datei: 'KI/pro-copilot-werkzeuge.mjs', alt: "SELBST_AB_WERK = new Set(['notiz_vorschlagen',", neu: "SELBST_AB_WERK = new Set(['text_aendern_vorschlagen', 'notiz_vorschlagen',", grund: /fragt ab Werk/ },
  { name: 'Notiz: Rückgängig lässt sie stehen', teil: 'g', datei: 'KI/pro-copilot-ki.mjs', alt: "await mk.radieren(id); if ((mk.marken || []).some((x) => x.id === id)) throw new Error('Die Notiz", neu: "if (false) throw new Error('Die Notiz", grund: /Notiz wieder weg/ },
  { name: 'Fremdsprachig: nicht verdeckt, die Gegenkontrolle sperrt', teil: 'N', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: 't = fremdVerdecken(t, map, merker);', neu: '', grund: /gesperrt/ },
  { name: 'Fremdsprachig: weder verdeckt noch gesperrt', teil: 'N', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: 't = fremdVerdecken(t, map, merker);', neu: '', auch: [['if (x) leck = x.wert;', '']], grund: /lesbar: / },
  { name: 'Fremdsprachig: Name aus dem Brief in der nächsten Frage lesbar', teil: 'N', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "gelernt.set(nurHierWeg(w), 'NAME');", neu: ';', grund: /Frage: / },
  { name: 'Sprache ohne Regeln: still gesendet', teil: 'h', datei: KI, alt: 'const k = fragenNoetig(ebnen(String(x || \'\')));', neu: 'const k = \'\';', grund: /wpp-ki-sprache/ },
  { name: 'Sprache ohne Regeln: Werkzeug liest ohne Frage', teil: 'h', datei: KI, alt: "modus === 'maske' ? mitFrage(ausfuehrer) : ausfuehrer", neu: 'ausfuehrer', grund: /wpp-ki-sprache/ },
  { name: 'Name hinter einer Beschriftung lesbar', teil: 'X', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: 'namenAusBeschriftung(nameUnterFeld(', neu: '((x) => x)(nameUnterFeld(', grund: /Regel hinter der Beschriftung/ },
  { name: 'Beschriftung: zweiter Name hinter „und“ lesbar', teil: 'O', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "LABEL_UND = '(?:und|", neu: "LABEL_UND = '(?:§§|", grund: /mehrere oder klein/ },
  { name: 'Klein geschriebener Name lesbar', teil: 'O', probe: 'test-copilot-maske.mjs', datei: VOR, alt: '=> (n.split(\' \').filter((x) => !LABEL_U.test(x)).some((x) => LABEL_ALLTAG', neu: '=> (true || n.split(\' \').filter((x) => !LABEL_U.test(x)).some((x) => LABEL_ALLTAG', grund: /mehrere oder klein/ },
  { name: "Schnitt: kein zweiter, versetzter Durchgang", teil: 'T', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "if (st.some((x) => x.schnitt)) { map = r.map;", neu: "if (false) { map = r.map;", grund: /Schnitt nach Titel/ },
  { name: "Anrede: Adelswort", teil: 'X', probe: 'test-copilot-maske.mjs', datei: VOR, alt: ".replace(ANREDE_ADEL, (m, a, n) => a + merker(n, 'NAME'))", neu: "", grund: /Regel Adelswort/ },
  { name: "Anrede: GROSS", teil: 'X', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "return v ? a + merker(v, 'NAME', undefined,", neu: "return false && v ? a + merker(v, 'NAME', undefined,", grund: /Regel GROSS/ },
  { name: "PLZ und Ort in GROSS", teil: 'X', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "? m : v + merker(plz + ort, 'ORT')", neu: "? m : m", grund: /Regel Ort in GROSS/ },
  { name: 'Leeres Formular: die nächste Beschriftung gilt als Name', teil: 'X', probe: 'test-copilot-maske.mjs', datei: VOR, alt: 'if (/^[ \\t]*:/.test(ganz.slice(', neu: 'if (false && /^[ \\t]*:/.test(ganz.slice(', grund: /Regel leeres Formular/ },
  { name: 'Beschriftungen vor Gericht', teil: 'R', probe: 'test-copilot-maske.mjs', datei: VOR, alt: '|kläger${IN}|', neu: '|', grund: /Beschriftung Kläger/ },
  { name: "Name über den Zeilenumbruch", teil: 'R', probe: 'test-copilot-maske.mjs', datei: VOR, alt: ".replace(ANREDE_UMBRUCH,", neu: ".replace(/(?!)/g,", grund: /Umbruch lesbar/ },
  { name: "Name mit Trennstrich am Zeilenende", teil: 'R', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "text.replace(SILBE, (m, a, n) => a + merker(n, 'NAME'))", neu: "text", grund: /Umbruch lesbar/ },
  { name: "Weg ohne übliche Endung", teil: 'R', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "(?:stieg|steig|steg|kamp|redder|twiete|brook|koppel|horst|pfad)[ ]", neu: "(?:xxxx)[ ]", grund: /Weg lesbar/ },
  { name: "Kennwort und PIN", teil: 'R', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "(m, w, z) => w + merke(z, 'SCHLUESSEL')", neu: "(m, w, z) => m", grund: /Kennwort lesbar/ },
  { name: "Ausweisnummern anderer Länder im deutschen Text", teil: 'R', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "(?:PESEL|NIP|", neu: "(?:XXXX|NIP|", grund: /Ausweis lesbar/ },
  { name: "Name vor „geboren“", teil: 'R', probe: 'test-copilot-maske.mjs', datei: VOR, alt: ".replace(NAME_GEBOREN,", neu: ".replace(/(?!)/g,", grund: /Geboren lesbar/ },
  { name: "Ordnername in der Maske", teil: 'R', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "a + titelVerdecken(n, merke) + e);   // Ordnernamen", neu: "a + n + e);   // Ordnernamen", grund: /Ordner lesbar/ },
  { name: "Alltagswörter hinter einer Beschriftung", teil: 'R', probe: 'test-copilot-maske.mjs', datei: VOR, alt: ".some((x) => LABEL_ALLTAG.test(x) || LABEL_ENDUNG.test(x) || kein(x))", neu: ".some((x) => kein(x))", grund: /Alltag verdeckt/ },
  { name: "Feste Ausdrücke wie „Kind Krank“", teil: 'R', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "const fest = [...new Set(festeAusdruecke(t))]", neu: "const fest = [...new Set([])]", grund: /Alltag verdeckt/ },
  { name: "Ordnernamen gehen offen hinaus", teil: 'j', datei: KI, alt: "const ordnerForm = (name) => `Ordner „${String(name).replace(/[„“\\n]/g, ' ')}“`;", neu: "const ordnerForm = (name) => String(name);", grund: /Ordner lesbar/ },
  { name: "Lage nennt den Ordner", teil: 'j', datei: KI, alt: "${ortMitOrdner(o.ort || 'Bibliothek')}", neu: "${o.ort || 'Bibliothek'}", grund: /Ordner lesbar/ },
  { name: "Name geht hinter dem Fund weiter", teil: 'S', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "const neu = text.replace(WEITER,", neu: "const neu = text.replace(/(?!)/g,", grund: /neu lesbar|Name geht weiter/ },
  { name: "Netz: der Kern sieht den unveränderten Text nicht", teil: 'S', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "const namen = [...new Set([...spaet, ...netz, ...amSchnitt])]", neu: "const namen = [...new Set([...spaet])]", grund: /neu lesbar/ },
  { name: 'Name und Ort rund um die Anschrift', teil: 'S', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "const A = '⟦ADRESSE-", neu: "return text; const A = '⟦ADRESSE-", grund: /neu lesbar|Name geht weiter/ },
  { name: "Name in der letzten Spalte über der Anschrift", teil: 'X', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "namenWeiter(spalteUeberAnschrift(t, merke), nameKlar, merke)", neu: "namenWeiter(t, nameKlar, merke)", auch: [['t = namenVorAnschrift(anschriftGanz(t, merke), istAdresse, merke);', 't = anschriftGanz(t, merke);'], ['roh = umAnschrift(roh, (k, art)', 'roh = ((x) => x)(roh, (k, art)'], ['const neu = umAnschrift(roh, merke, nameKlar);', 'const neu = roh;']], grund: /Regel Name in der letzten Spalte/ },
  { name: "Beschriftung gleich hinter einem Namen", teil: 'X', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "t = kontaktFinden(namenAusBeschriftung(t, merke)", neu: "t = kontaktFinden(((x) => x)(t)", grund: /Regel Beschriftung hinter/ },
  { name: "Beschriftung mitten in der Zeile", teil: 'X', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "durchgehen(durchgehen(text, LABEL_RE, einsetzen), LABEL_MITTEN, einsetzen)", neu: "durchgehen(text, LABEL_RE, einsetzen)", grund: /Regel Beschriftung mitten/ },
  { name: "Eine Behörde gilt als Name", teil: 'S', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "|(?:Bundesa|A)gentur für Arbeit|", neu: "|XXXX|", grund: /bleibt lesbar/ },
  { name: "„20 Euro Dr.“ gilt als englische Anschrift", teil: 'S', probe: 'test-copilot-maske.mjs', datei: FREMD, alt: "Dr(?!\\\\.?[ ]+[\\\\p{Lu}⟦])", neu: "Dr", grund: /bleibt lesbar|neu lesbar|Name geht weiter/ },
  { name: "Der erste Blick rechnet auf langen Texten im Quadrat", teil: 'O', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "von + 1000); if", neu: "von + 12000); if", auch: [['if (u.length > 20000) u =', 'if (false) u =']], grund: /Tempo/ },
  { name: 'Lange Bindestrich-Kette hält den ersten Blick an', teil: 'S', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: 'eigeneFunde(kettenVerdecken(strassenVorab(u, mz), mz), mz,', neu: 'eigeneFunde(strassenVorab(u, mz), mz,', grund: /Kette/ },
  { name: 'Sache hinter dem Namen gilt als Name und sperrt den nächsten Text', teil: 'S', probe: 'test-copilot-maske.mjs', datei: VOR, alt: '|mietbeginn|konto|', neu: '|mietbeginn|', auch: [['|kontoauszug|konto|', '|kontoauszug|']], grund: /Konto/ },
  { name: "Anschrift als Ganzes", teil: 'T', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "namenVorAnschrift(anschriftGanz(t, merke), istAdresse, merke)", neu: "t", grund: / lesbar: / },
  { name: "Ort mit „St.“ allein", teil: 'X', probe: 'test-copilot-maske.mjs', datei: VOR, alt: ".replace(AN_ORT_ALLEIN, (m, o) => merker(o, 'ORT'))", neu: "", grund: /Regel Ort mit/ },
  { name: '„Alter Markt 3“: das erste Wort der Straße bleibt lesbar', teil: 'X', probe: 'test-copilot-maske.mjs', datei: VOR, alt: '|${AN_EIGEN}[ ]', neu: '', grund: /Straße aus zwei/ },
  { name: "Rufnummer am Satzende bleibt lesbar", teil: 'Y', probe: 'test-copilot-maske.mjs', datei: RUF, alt: "[TELEFONE, SATZENDE, NACH_ZAHL]", neu: "[TELEFONE, NACH_ZAHL]", grund: /Rufnummer lesbar/ },
  { name: "Rufnummer in Klammern hinter einem Datum bleibt lesbar", teil: 'Y', probe: 'test-copilot-maske.mjs', datei: RUF, alt: "[TELEFONE, SATZENDE, NACH_ZAHL]", neu: "[SATZENDE, NACH_ZAHL]", grund: /Rufnummer lesbar/ },
  { name: "„Version 0123.45678“ gilt als Rufnummer", teil: 'Y', probe: 'test-copilot-maske.mjs', datei: RUF, alt: "T_KEIN_VOR.test(", neu: "!T_KEIN_VOR.test(", grund: /keine Rufnummer/ },
  { name: "Name unter dem Gruß", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "return gruesse(text, merke)", neu: "return text", grund: /Name lesbar/ },
  { name: "Vorname in der Anrede", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "sicher(x) || wieName(text0, x) ? verdecke(x, merke) : merke(x, 'NAME', `\\uE010${x}\\uE010`))).join('')", neu: "x)).join('')", grund: /Name lesbar/ },
  { name: "„Mein Sohn heißt …“", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: ".replace(HEISST, eins)", neu: "", grund: /Name lesbar/ },
  { name: "„Meine Tochter Berit ist krank“", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: ".replace(VERWANDT_RE, eins)", neu: "", grund: /Name lesbar/ },
  { name: "„RA Koch“", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: ".replace(BERUF, (m, a, n) =>", neu: ".replace(BERUF, (m, a, n) => true ? m :", grund: /Name lesbar/ },
  { name: "„Name: von Berg“", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "return !n || n.split(", neu: "return true || n.split(", grund: /Name lesbar/ },
  { name: "„ZOË DE VRIES“ ohne Anrede", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "return w.length < 2 ||", neu: "return true ||", grund: /Name lesbar/ },
  { name: "Zeile aus Beschriftung und Wert", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "if (n < 2 || !t.some(", neu: "if (true || n < 2 || !t.some(", grund: /Name lesbar/ },
  { name: "Zwei Unterschriften nebeneinander", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "text = unterschriften(text, merke).split(", neu: "text = text.split(", grund: /Name lesbar/ },
  { name: "Rollen gelten als Namen („Liebe Nachbarn“)", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "ROLLE.test(w) || GRUPPE.test(w) ||", neu: "", grund: /bleibt lesbar/ },
  { name: "Überschrift gilt als Name („RÜCKGABE VON GERÄTEN“)", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "&& UEBERSCHRIFT.test(x)", neu: "&& false", grund: /bleibt lesbar/ },
  { name: "„Peter“ aus der Anschrift steht noch im Text", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "&& nameVorStrasse(v)) || []", neu: "&& false) || []", grund: /Name lesbar/ },
  { name: "Name hinter dem eigenen Eintrag „Dr“", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "(nurTitel(klar(z) || '') ? rest(m, a, n) : m)", neu: "m", grund: /eigener Eintrag/ },
  { name: "Das Wort „Name“ sperrt den nächsten Text", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "const FELDWORT = /^(?:(?:Vor|Nach)?name|", neu: "const FELDWORT = /^(?:§|", grund: /sperrt den nächsten|Rückweg oder gesperrt/ },
  { name: "„Mieter“ unter dem Vertrag gilt als Name", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "!(ROLLENWORT.test(w) && teile.length > 1 &&", neu: "!(false && teile.length > 1 &&", grund: /bleibt lesbar|Vertrag/ },
  { name: "Lange Zeile unter dem Gruß wird zerschnitten", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "if (z.length > 90) {", neu: "if (z.length > 90) { z = z.slice(0, 90);", grund: /Prüfung|gesperrt/ },
  { name: "Anrede an eine Gruppe gilt als Name", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "ROLLE.test(w) || GRUPPE.test(w) ||", neu: "ROLLE.test(w) ||", grund: /bleibt lesbar/ },
  { name: "Unbekanntes Wort der Anrede wird im ganzen Brief gelernt", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "merke(x, 'NAME', `\\uE010${x}\\uE010`)", neu: "merke(x, 'NAME')", grund: /nicht gelernt/ },
  { name: "Tabellenkopf gilt als Paar aus Rolle und Name", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "if (n < 2 || !t.some(", neu: "if (n < 2 || false && !t.some(", grund: /bleibt lesbar/ },
  { name: "„Er heißt Flur.“ gilt als Name", teil: 'Z', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "(sicher(n.split(' ')[0]) ||", neu: "(true ||", grund: /bleibt lesbar/ },
  { name: 'Eigener Name mit Nachname vorn sperrt die Frage', teil: 'Z', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: '(k, art, wert) => (nurEigene(k) ? k : merke(k, art, wert))', neu: 'merke', grund: /Nachname vorn/ },
  { name: '„Lieferadresse“ geht mit der Straße im Platzhalter weg', teil: 'Z', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: 'const l = ohneAnschriftWort(v); if (!l) return z;', neu: 'const l = ohneAnschriftWort(v); return z;', grund: /Beschriftung der Anschrift/ },
  { name: "Name hinter der Behörde vor der Anschrift", teil: 'a', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "roh = nameVorAnschrift(roh,", neu: "roh = ((x) => x)(roh,", grund: /Runde/ },
  { name: "Name der Behörde geht mit in den Platzhalter", teil: 'a', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "if (v >= 0) k = v; else {", neu: "if (v < 0) {", grund: /Runde/ },
  { name: "Fester Ausdruck ohne Wortgrenze („MietVertragsnummer“)", teil: 'a', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: ", ...bleibt.map((x) => x.replace(/\\t/g, ' '))]);", neu: ", ...bleibt.map((x) => x.replace(/\\t/g, ' ')), ...festeAusdruecke(t)]);", grund: /ganze Wörter/ },
  { name: "Unbekannter Vorname wird trotz „… kommt“ nicht gelernt", teil: 'a', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "sicher(x) || wieName(text0, x) ?", neu: "sicher(x) ?", grund: /Runde/ },
  { name: "Rolle als Nachname („Dr. Eigentümer“)", teil: 'a', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "(?<!\\p{L})(?:Dr|Prof)\\.[ ]|(?:^|", neu: "(?:^|", grund: /Runde/ },
  { name: "Zweiter Gruß in derselben Zeile", teil: 'a', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "GRUSS.lastIndex = ab; }", neu: "GRUSS.lastIndex = ab + neu.length; }", grund: /Runde/ },
  { name: "Unterschriften mit angeklebtem Text davor", teil: 'a', probe: 'test-copilot-maske.mjs', datei: NAMEN, alt: "o = o.slice(eng ? -1 : -2)", neu: "o = o.slice(0, eng ? 1 : 2)", grund: /Runde/ },
  { name: "„Raum 312 04841 - 77 31 20“", teil: 'a', probe: 'test-copilot-maske.mjs', datei: RUF, alt: "[TELEFONE, SATZENDE, NACH_ZAHL]", neu: "[TELEFONE, SATZENDE]", grund: /Runde/ },
  { name: "Name vor der Anschrift", teil: 'X', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "namenVorAnschrift(anschriftGanz(t, merke), istAdresse, merke)", neu: "anschriftGanz(t, merke)", auch: [["roh = nameVorAnschrift(roh,", "roh = ((x) => x)(roh,"]], grund: /Regel Name|Runde/ },
  { name: "Frist gilt als Geburtsdatum", teil: 'T', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "(/geburt|(?<!\\p{L})geb/iu.test(klar(/⟦[^⟧]+⟧/.exec(a)[0]) || '') ? a + merke(z, 'GEBURTSDATUM') : m)", neu: "a + merke(z, 'GEBURTSDATUM')", grund: /Frist oder Anrede/ },
  { name: "Zweite Telefonnummer hinter dem Tabulator", teil: 'T', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "(m, a, z) => a + merke(z, 'TELEFON'))\n    .replace(/(⟦(?:ORT", neu: "(m) => m)\n    .replace(/(⟦(?:ORT", grund: /zwei Nummern lesbar/ },
  { name: '„Herr“ wird mitverdeckt', teil: 'T', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: 'for (let n = 0, neu = true; neu && n < 6; n++)', neu: 'for (let n = 0, neu = false; neu && n < 6; n++)', grund: /Frist oder Anrede|Titel/ },
  { name: '„Dr“ bleibt in der Zuordnung und sperrt den Brief', teil: 'T', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: 'filter(([t]) => !titel.has(t))', neu: 'filter(() => true)', auch: [['filter(([, v]) => !titelNur(v))', 'filter(() => true)']], grund: /Titel lesbar/ },
  { name: 'Titel verliert seine Zuordnung, der Platzhalter geht hinaus', teil: 'U', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: 'fertig = teile.join(w); neu = true;', neu: 'neu = true;', auch: [['.some((z) => !Object.hasOwn(aus, z))', '.some(() => false)']], grund: /Titel im Rückweg|ohne Zuordnung/ },
  { name: 'Name hinter „DR. MED. DENT.“ bleibt lesbar', teil: 'U', probe: 'test-copilot-maske.mjs', datei: VOR, alt: '(?:${T_KETTE})?|${T_KETTE})(?:(?:von', neu: ')(?:(?:von', grund: /hinter dem Titel/ },
  { name: 'Nachname hinter Titel und Zeilenumbruch', teil: 'U', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "n.includes(' ') || KEIN_NAME.test(x) || KEIN_ANSCHRIFTNAME", neu: "true || n.includes(' ') || KEIN_NAME.test(x) || KEIN_ANSCHRIFTNAME", grund: /Zeilenumbruch/ },
  { name: 'Kurzer Name gilt als Titel („Phil“)', teil: 'W', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "T_KOPF = '(?:Dr|", neu: "T_KOPF = '(?:Phil|PHIL|Pol|POL|Dr|", grund: /kurzer Name/ },
  { name: 'Eigener Eintrag „Dr“ wirkt nicht', teil: 'W', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: 'titelNur = (x) => nurTitel(x) && !istEigen(x),', neu: 'titelNur = (x) => nurTitel(x),', auch: [['w.length < 80 && !istEigen(w))', 'w.length < 80)']], grund: /kurzer Name/ },
  { name: '„Vorname: PHIL“ gilt als Abkürzung', teil: 'W', probe: 'test-copilot-maske.mjs', datei: VOR, alt: ' && !/^(?:vor|nach|zu|familien|geburts)name$/i.test(label))', neu: ')', grund: /kurzer Name/ },
  { name: '„FRAU PROF“ ohne Namen dahinter bleibt lesbar', teil: 'W', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "merker(n, 'NAME', undefined, /^(?:PROF|DIPL)$/.test(n))", neu: "merker(n, 'NAME')", grund: /PROF/ },
  { name: 'Zeile „Vertragsnr.“ gilt als Nachname', teil: 'T', probe: 'test-copilot-maske.mjs', datei: VOR, alt: '/^(?:\\p{L}+nr|person|', neu: '/^(?:person|', grund: /Vertragsnr|Policennr|Frist oder Anrede/ },
  { name: 'STRASSE DES FRIEDENS, ALLEE DER …', teil: 'T', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "beides('Straße|Strasse|Allee|", neu: "beides('Xx|", grund: /Straße der lesbar/ },
  { name: "Beschriftungen Besteller, Verfasser, Betroffene", teil: 'T', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "LABEL_PERSON = `besteller${IN}|", neu: "LABEL_PERSON = `", grund: /Beschriftung Besteller/ },
  { name: "Verbesserungen nennen Ordner im Satz", teil: 'j', datei: KI, alt: "t.verdecken(ordnerImText(x.text), m)", neu: "t.verdecken(x.text, m)", grund: /Ordner lesbar/ },
  { name: "Verbesserungen nennen einen gelöschten Ordner", teil: 'j', datei: KI, alt: "return m ? m[1] + ordnerForm(m[2]) : ort;", neu: "return ort;", grund: /Ordner lesbar/ },
  { name: "Zweite Beschriftung steckt im Fund der ersten", teil: 'X', probe: 'test-copilot-maske.mjs', datei: VOR, alt: "pos = r.lastIndex = e.bis; }", neu: "pos = e.bis; r.lastIndex = e.bis + 40; }", grund: /Regel mehrere Beschriftungen/ },
  { name: 'Zweimal verdeckt: dieselbe Angabe bekommt einen zweiten Platzhalter', teil: '2', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: '{ roh = roh.split(k).join(v); delete aus[k]; }', neu: '{ }', grund: /dieselbe Angabe hat einen zweiten Platzhalter/ },
  { name: 'Zweimal verdeckt: Platzhalter steckt im Wert eines anderen', teil: '2', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "(m !== k && typeof aus[m] === 'string' ? nurHierWeg(aus[m]) : m)", neu: 'm', grund: /gemischt, Durchgang/ },
  { name: 'Trennzeichen der Maske bleiben im Text', teil: 'P', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: "return !x ? m : x.tok || wie(x); });", neu: "return !x || /^\\s+$/.test(x.klar || '') ? m : x.tok || wie(x); });", grund: /Trennzeichen im Text/ },
  { name: 'Trennzeichen der Maske gehen hinaus', teil: 'i', datei: MASKE, alt: "return !x ? m : x.tok || wie(x); });", neu: "return !x || /^\\s+$/.test(x.klar || '') ? m : x.tok || wie(x); });", grund: /Fenster nach|Anfragen|Protokoll|gespeichertes/ },
  { name: 'Lange Leerstrecke hält die Oberfläche an', teil: 'O', probe: 'test-copilot-maske.mjs', datei: MASKE, alt: 't = langesTeilen(festMerken(t), zeichen);', neu: '', grund: /Tempo/ },
  { name: 'Beschriftung: Firma gilt als Name', teil: 'O', probe: 'test-copilot-maske.mjs', datei: VOR, alt: '|| istFirma(n) || FIRMA_EIGEN.test(n) || BRANCHE.test(n)) return m;', neu: ') return m;', grund: /bleibt: / },
  { name: 'Kopier-Weg: kein zweiter Durchgang', teil: 'f', datei: KI, alt: 'if (mitMaske) for (const x of [w, ...teile]) {', neu: 'if (false) for (const x of [w, ...teile]) {', grund: /Kopie: / },
  { name: 'Russisch: gebeugter Name lesbar', teil: 'M', probe: 'test-maske-fremd.mjs', datei: FREMD, alt: 'if (kyrillisch(x)) aus.push(...formen(t, x));', neu: 'if (kyrillisch(x)) aus.push(x);', grund: /Соколов/ },
  { name: 'Arabisch: Regeln fehlen', teil: 'N', probe: 'test-copilot-maske.mjs', datei: FREMD, alt: 'if (arabisch(t)) for', neu: 'if (false) for', grund: /ar(?: lesbar|: gesperrt)/ },
  { name: 'Englische Teile nicht erkannt', teil: 'N', probe: 'test-copilot-maske.mjs', datei: FREMD, alt: "const t = fremderTeil(ganz, von === 'auto')", neu: "const t = kyrillisch(ganz) || arabisch(ganz) ? ganz : ''", grund: /en lesbar/ },
  { name: 'Englische Regeln auf deutsche Briefe', teil: 'N', probe: 'test-copilot-maske.mjs', datei: FREMD, alt: "const t = fremderTeil(ganz, von === 'auto')", neu: 'const t = ganz', grund: /bleibt lesbar|verdeckt zu viel/ },
  { name: 'Fremdsprachig: im Copilot nicht verdeckt', teil: 'f', datei: MASKE, alt: 't = fremdVerdecken(t, map, merker);', neu: '', auch: [['if (x) leck = x.wert;', '']], grund: /Umfang und Frage/ },
  { name: 'N2: Verlauf nicht noch einmal verdeckt', teil: '4', datei: LAUF, alt: "if (o.modus === 'maske' && verlauf.length) {", neu: 'if (false) {', grund: /N2/ },
  { name: 'N3: Unterstriche überall getrennt', teil: '4', datei: MASKE, alt: 'ocrUmlauteZusammen(ebnen(x))', neu: "ocrUmlauteZusammen(ebnen(x).replace(/_/g, ' '))", grund: /N3/ },
  { name: 'N4: Nachnamen mit Firmenendung geschützt', teil: '4', datei: VOR, alt: 'const FIRMA_TEIL = /(?:kasse|', neu: 'const FIRMA_TEIL = /(?:bank|markt|bau|land|kreis|post|kasse|', grund: /N4/ },
  { name: 'N5: Schleuse sieht nur den rohen Text', teil: 'L', probe: 'test-copilot-maske.mjs', datei: LAUF, alt: 'const f = anweisung(text), e = ebnen(text);', neu: 'const f = anweisung(text), e = text;', grund: /N5/ },
  { name: 'N6: Name an Ziffern geklebt', teil: '4', datei: VOR, alt: '(?<=\\\\p{Ll}|\\\\d|(?<!\\\\p{L})\\\\p{Lu})', neu: '(?<=\\\\p{Ll})', grund: /N6/ },
  { name: 'N1: Ort in einem Firmennamen sperrt das Dokument', teil: '4', datei: MASKE, alt: 'leckSuchen(fs.schuetzen(pruef), Object', neu: 'leckSuchen(pruef, Object', grund: /Firma mit Ort/ },
];

async function kopie(fall) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-copilot-gp-'));
  for (const e of await readdir(WWW)) if (e !== 'native' && e !== 'index.html') await symlink(join(WWW, e), join(ziel, e));
  await mkdir(join(ziel, 'native'));
  const ordner = (await readdir(join(WWW, 'native'))).find(e => /^copilot-[0-9a-f]{12}$/.test(e));
  for (const e of await readdir(join(WWW, 'native'))) if (e !== ordner && !['pro-copilot.js', 'pro-copilot.css', 'native-bibliothek.js', 'native-angaben.js', 'native-ki-anschluss.js', 'native-sicherung.js'].includes(e)) await symlink(join(WWW, 'native', e), join(ziel, 'native', e));
  await cp(join(WWW, 'native', ordner), join(ziel, 'native', ordner), { recursive: true });
  for (const rel of ['index.html', UI, CSS, BIB, ANG, ANS, SICH]) await writeFile(join(ziel, rel), await readFile(join(WWW, rel)));
  if (fall.datei) {
    const rel = fall.datei.replace(/^KI\//, `native/${ordner}/`);
    const vorher = await readFile(join(ziel, rel), 'utf8'); let s = vorher.replace(fall.alt, fall.neu);
    if (s === vorher) throw new Error('toter Anker: ' + fall.name);
    // auch: weitere Stellen derselben Datei, wenn zwei Riegel einander decken (ein Fall nimmt beide weg)
    for (const [a, n] of fall.auch || []) { const t = s.replace(a, n); if (t === s) throw new Error('toter Anker: ' + fall.name + ' (auch)'); s = t; }
    await rm(join(ziel, rel), { force: true });   // sonst schriebe der Fall durch den Verweis in das echte Bündel (Befund 22.12.2026)
    await writeFile(join(ziel, rel), s);
  }
  return ziel;
}

const nur = process.env.NUR_FALL || '';
/** Ein Fall in einer EIGENEN Prozessgruppe; danach wird die ganze Gruppe beendet (auch nach Frist oder Speichergrenze).
 *  Befund 21.12.2026 („runner received a shutdown signal“ in der CI, lokal ein Speicher-Abbruch): in Teil Q ließ eine rote
 *  assert.equal(ElementHandle, null) den Node-Testlauf beim Bauen der Meldung auf > 12 GB wachsen; behoben in test-copilot
 *  (Zählen statt Handle), und je Fall stehen Dauer und höchster Speicher im Log. */
const SPEICHER_GRENZE_MB = 1500;
function fallFahren(fall, ziel) {
  return new Promise((fertig) => {
    const c = spawn(process.execPath, ['--test', '--test-reporter=tap', '--test-concurrency=1', '--test-name-pattern=^[' + fall.teil + '] ', join(root, 'tools/native', fall.probe || 'test-copilot.mjs')], { env: { ...process.env, WWW: ziel, FOTOS: '' }, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; });
    const gruppeWeg = () => { try { process.kill(-c.pid, 'SIGKILL'); } catch { /* schon weg */ } };
    const frist = setTimeout(gruppeWeg, 900000);
    // Höchster Speicher der Prozessgruppe (Node-Testlauf; Chromium läuft in eigener Gruppe). Befund 21.12.2026: eine rote
    // assert.equal(ElementHandle, null) ließ Node beim Bauen der Meldung auf > 12 GB wachsen – so etwas bricht hier ab.
    let spitze = 0;
    const messen = setInterval(() => { const kb = (spawnSync('ps', ['-o', 'rss=', '-g', String(c.pid)], { encoding: 'utf8' }).stdout || '').split('\n').reduce((n, z) => n + (Number(z.trim()) || 0), 0); spitze = Math.max(spitze, kb);
      if (kb > SPEICHER_GRENZE_MB * 1024) { out += `\nerror: 'Speicher ${Math.round(kb / 1024)} MB > ${SPEICHER_GRENZE_MB} MB'`; gruppeWeg(); } }, 500);
    c.on('close', (status) => { clearTimeout(frist); clearInterval(messen); gruppeWeg(); fertig({ status, stdout: out, spitzeMb: Math.round(spitze / 1024) }); });
  });
}
/** Durchgefallene Teile mit ganzer Fehlermeldung aus der TAP-Ausgabe. Der Reporter steht oben fest: Node ab 23 schreibt ohne Terminal
 *  sonst „spec“, dann fehlte der Grund (CI #133: Kontrolle rot, Protokoll leer). */
function roteTeile(out = '') {
  return [...out.matchAll(/^not ok \d+ - (.*)\n  ---\n([\s\S]*?)\n  \.\.\./gm)].map(([, name, y]) => {
    const f = y.match(/^  error: (?:\|-?\n((?:    .*\n?|\n)+)|(.*))/m), ort = y.slice(Math.max(0, y.indexOf('  stack:'))).match(/test-copilot(?:-maske)?\.mjs:\d+/);
    const mehr = ['expected', 'actual'].map((k) => (y.match(new RegExp(`^  ${k}: .*(?:\\n    .*)*`, 'm')) || [''])[0].trim()).filter(Boolean).join(' · ');
    return { name, meldung: [((f && (f[1] || f[2])) || '').trim(), mehr, ort && ort[0]].filter(Boolean).join('\n').slice(0, 2000) };
  });
}
let gefangen = 0, durch = 0, tot = 0, speicherFaelle = 0;
const [stueck, vonStuecken] = (process.env.STUECK || '1/1').split('/').map(Number);   // STUECK=2/3: jeder dritte Fall; alle Stücke zusammen sind alle Fälle
if (!(stueck >= 1 && stueck <= vonStuecken)) throw new Error('STUECK=' + process.env.STUECK + ' gibt es nicht');
for (const fall of FAELLE.filter((f, i) => (!nur || nur.split('|').some(n => f.name.includes(n))) && (!process.env.NUR_PROBE || f.probe) && i % vonStuecken === stueck - 1)) {
  let ziel;
  try { ziel = await kopie(fall); } catch (e) { console.log('TOT  ', fall.name, '—', e.message); tot++; continue; }
  const t0 = Date.now();
  const r = await fallFahren(fall, ziel);
  const rot0 = r.status !== 0;
  const rote = roteTeile(r.stdout), grund = rote.length ? `${rote[0].name.slice(0, 1)}: ${rote[0].meldung.replace(/\s+/g, ' ')}` : `ohne Meldung (Status ${r.status})`;
  const rot = rot0 && (!fall.grund || fall.grund.test(grund)); if (rot0 && !rot) console.log('      falscher Grund:', grund.slice(0, 200));   // rot zählt nur beim erwarteten Fund
  if (fall.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', fall.name, rot ? '— ' + grund : ''); if (rot) { durch++; for (const x of rote) console.log(`      durchgefallen: ${x.name}\n${x.meldung.replace(/^/gm, '        ')}`); if (!rote.length) console.log((r.stdout || '').slice(-3000)); } }
  else if (rot) { gefangen++; console.log('ROT  ', fall.name, '— gefangen:', grund.slice(0, 140)); }
  else { durch++; console.log('GRÜN ', fall.name, '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
  // Messung je Fall (HS-WPP 21.12.2026: „runner shutdown“ belegen): Dauer, freier Speicher, übrige Browser-Prozesse.
  if (r.spitzeMb > SPEICHER_GRENZE_MB) speicherFaelle++;
  console.log(`      ${((Date.now() - t0) / 1000).toFixed(1)} s · Testlauf höchstens ${r.spitzeMb} MB · frei ${Math.round(freemem() / 1048576)} MB`);
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker · ${speicherFaelle} Fälle über ${SPEICHER_GRENZE_MB} MB`);
process.exit(durch || tot || speicherFaelle ? 1 : 0);

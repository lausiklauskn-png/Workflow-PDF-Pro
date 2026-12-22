/* Workflow PDF Pro · Spracherkennung: Google (wie bisher), Android (System, wo möglich auf dem Gerät) oder Whisper auf dem Gerät, gemeinsame Ablage der Modelle, Testfeld
   (Nachtsitzung 01.12.2026, Bauregel Sage docs/BAUREGEL_WHISPER_ABLAGE.md und docs/components/21_spracheingabe.md § „Dritter Weg“).
   Rechnungen, Laden, Aufnahme und Ablage stehen im Sprachkern (native/sprachkern/, byte-gleich aus Mein Rezeptbuch, nie von Hand ändern).
   Diese Datei ist Pro-eigen: Kasten in den Einstellungen des Kerns, Testfeld, und die Wahl der Erkennung für die Mikrofone der App.
   Die Mikrofone des Kerns (assets/sprechen.js, WFSprechen) nehmen `window.SpeechRecognition`; hier steht davor eine Klasse, die beim
   Start entscheidet: Whisper (Wahl „Auf dem Gerät“ und Stufe da) oder die bisherige Erkennung (Android: native-speech.js, sonst Browser).
   Vorbild Oberfläche und Verhalten: Mein Mixarium neu/spracherkennung.mjs und denkt() in neu/app.mjs. */
import { STUFEN_FOLGE, STUFEN, stufenName, ladeGroesse, mb, speicherUrteil, wegFuer, GOOGLE_VORZUG, probesatz, trefferquote,
  stufeDa, belegt, stufeLaden, stufeLoeschen, erkenne, rechenStand, aufnehmen, geraetErkennung, freigebenImHintergrund, geladeneStufe, freigeben, ABLAGE } from './sprachkern/spracherkennung.mjs';
import { nativAndroid, paket, holen, umziehen, vorhanden, entfernen, eintragen, andereApps, geladenVon, hfUrl, paketGroesse, mikroErlaubnis, weiterNachStart,
  WHISPER_ORDNER, BEDEUTUNG_ORDNER } from './sprachkern/modellablage.mjs';
import { text, fuelle } from './sprachkern/sprache.mjs';

const W = window;
const APP = 'Workflow PDF Pro', MERK = 'wpp_spracherkennung_v1', WEITER = 'wpp_sr_weiter_v1';
const MODELL = { klein: 'Whisper base', mittel: 'Whisper small', gross: 'Whisper large-v3-turbo' };
const SPRACHEN = [['de', 'de-DE'], ['en', 'en-US'], ['ru', 'ru-RU'], ['ar', 'ar-SA'], ['tr', 'tr-TR'], ['pl', 'pl-PL'], ['uk', 'uk-UA'], ['fr', 'fr-FR'],
  ['es', 'es-ES'], ['it', 'it-IT'], ['pt', 'pt-PT'], ['fa', 'fa-IR'], ['ps', 'ps-AF'], ['zh', 'zh-CN']];
const spr = () => String(document.documentElement.lang || 'de').slice(0, 2).toLowerCase();
/* Russisch und Arabisch: native-sprache-texte.js (der Sprachkern hat dafür keine Tabelle) */
const L = (de, en) => W.WPPSpracheTexte?.[spr()]?.[de] ?? text(spr(), de, en);
const stufe4 = (x) => L(stufenName(x, 'de'), stufenName(x, 'en'));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sprachName = (k) => { try { return new Intl.DisplayNames([spr()], { type: 'language' }).of(k) || k; } catch { return k; } };
const kurzSprache = () => (SPRACHEN.find(([k]) => k === spr()) || SPRACHEN[0])[1];
/* „Sprache beim Sprechen“ (HS-WPP 21.12.2026): Automatisch = Sprache der App; sonst fest; „wie das Dokument“, wenn die Sprache des offenen
   Dokuments bekannt ist (Übersetzung des Kerns: uebersetzung.nach). Gilt für alle Mikrofone der App (WahlErkennung unten) und je Weg:
   Google/Android bekommen sie als lang (EXTRA_LANGUAGE), Whisper als language. Whisper erkennt hier nicht selbst: der Sprachkern setzt die
   Sprache immer (whisperSprache), „Automatisch“ heißt darum auch dort: Sprache der App. */
const SPRECH = [['auto', ''], ['de', 'de-DE'], ['en', 'en-US'], ['ru', 'ru-RU'], ['ar', 'ar-SA'], ['dok', '']];
const EIGENNAME = { de: 'Deutsch', en: 'English', ru: 'Русский', ar: 'العربية' };
const dokSprache = () => { const k = String(W.__wfpdf?.S?.doc?.uebersetzung?.nach || '').slice(0, 2).toLowerCase(); return EIGENNAME[k] ? k : ''; };
const code = (k) => (SPRECH.find(([x]) => x === k) || [])[1] || '';
function sprechSprache(vorgabe) {
  const e = E();
  if (e.sprech === 'dok') { const d = dokSprache(); return d ? code(d) : (vorgabe || kurzSprache()); }
  return e.sprech === 'auto' ? (vorgabe || kurzSprache()) : code(e.sprech);
}
const kuerzel = (lang) => String(lang || '').slice(0, 2).toLowerCase();

/* ---------- Einstellung (nur dieses Gerät) ---------- */
function E() {
  let e = null; try { e = JSON.parse(localStorage.getItem(MERK) || 'null'); } catch { /* privat */ }
  if (!e || typeof e !== 'object') e = {};
  if (e.weg !== 'geraet' && e.weg !== 'android') e.weg = 'google';
  if (!STUFEN[e.stufe]) e.stufe = 'mittel';
  if (!e.jeSprache || typeof e.jeSprache !== 'object') e.jeSprache = {};
  if (!SPRECH.some(([k]) => k === e.sprech)) e.sprech = 'auto';   /* „Sprache beim Sprechen“ (HS-WPP 21.12.2026) */
  if (!e.paketFehlt || typeof e.paketFehlt !== 'object') e.paketFehlt = {};   /* Android „auf dem Gerät“: Sprachpaket fehlt → Google */
  return e;
}
const sichern = (e) => { try { localStorage.setItem(MERK, JSON.stringify(e)); } catch { /* nur dieses Mal */ } };

/* ---------- Stand ---------- */
const nativ = nativAndroid();                         /* nur in der Android-APK: Ordnerwahl und gemeinsame Ablage */
/* Wahl „Android“ (Klaus 09.12.2026, wie in den anderen Pro-Apps): die Spracherkennung des Systems, wo möglich auf dem Gerät.
   Nur in der Android-App (Plugin WorkflowSpeech); sonst ausgegraut. native-speech.js fragt beim Start, welche Art gemeint ist. */
const androidDa = nativ && !!W.Capacitor?.Plugins?.WorkflowSpeech;
const ab = { gewaehlt: false, ort: '', von: {}, bedeutung: '' };
const da = { klein: false, mittel: false, gross: false }, platz = {};
let laedt = null, meldung = '', kaputt = false;
const gb = () => { const n = Number(navigator.deviceMemory); return Number.isFinite(n) && n > 0 ? n : null; };
/* Eigener Satz statt urteilText des Kerns: in der App steht nirgends „Browser“ (Leitfaden der Pro-Apps, Probe test-ohne-web). */
const urteilText = (u, g) => u === 'unbekannt' ? L('Gerätespeicher: das Gerät nennt keinen Wert', 'Device memory: the device does not tell')
  : fuelle(L('Gerätespeicher: {0} GB', 'Device memory: {0} GB'), String(g)) + ' · ' + (u === 'passt' ? L('passt', 'fits') : u === 'knapp' ? L('knapp', 'tight') : L('zu wenig', 'too little'));
const irgendeine = () => STUFEN_FOLGE.some((x) => da[x]);
/* Bedeutungsmodell (Sinn-Suche, Modul 03 des Kerns): liegt es in der Ablage, liest Modul 03 es von dort (SBKIM_MODEL_ROOT). Gesetzt wird
   SOFORT aus dem gemerkten Stand, weil der Kern Modul 03 jederzeit laden kann; stand() bestätigt oder nimmt es zurück. */
if (nativ && E().bedeutungAblage && !W.SBKIM_MODEL_ROOT) W.SBKIM_MODEL_ROOT = nativ.url(BEDEUTUNG_ORDNER) + '/';

async function stand() {
  if (nativ) { try { const s = await nativ.stand(); ab.gewaehlt = !!s.gewaehlt; ab.ort = s.ort || ''; } catch { ab.gewaehlt = false; } }
  ABLAGE.basis = ab.gewaehlt ? nativ.url(WHISPER_ORDNER) + '/' : ''; ABLAGE.unter = {}; ABLAGE.groesse = {};
  if (ab.gewaehlt) for (const x of STUFEN_FOLGE) { const p = paket(x);
    try { if ((await vorhanden(nativ, p)) === 'ja') { ABLAGE.unter[x] = p.unter; ABLAGE.groesse[x] = paketGroesse(p); ab.von[x] = await geladenVon(nativ, p); } } catch { /* Ordner nicht lesbar */ } }
  for (const x of STUFEN_FOLGE) { da[x] = await stufeDa(x); platz[x] = da[x] ? await belegt(x) : 0; }
  const e = E();
  if (ab.gewaehlt) { try { ab.bedeutung = await vorhanden(nativ, paket('bedeutung')); } catch { ab.bedeutung = ''; } } else ab.bedeutung = '';
  e.bedeutungAblage = ab.bedeutung === 'ja';
  if (e.bedeutungAblage && nativ) W.SBKIM_MODEL_ROOT = nativ.url(BEDEUTUNG_ORDNER) + '/';
  if (e.weg === 'geraet' && !da[e.stufe]) { const ers = STUFEN_FOLGE.find((x) => da[x]); if (ers) e.stufe = ers; else e.weg = 'google'; }
  sichern(e);
}
const bereit = (sprache) => { const e = E(); return !kaputt && wegFuer(sprache, e, da[e.stufe]) === 'geraet'; };

/* ---------- „Modell arbeitet“: drei drehende Punkte mit laufender Zeit, ohne Neuzeichnen (Vorbild denkt() in Mein Mixarium) ---------- */
const DENK = new Map(); let denkUhr = null;
function denkt(schluessel, finde, t) {
  if (!t) DENK.delete(schluessel); else DENK.set(schluessel, { t, finde, seit: (DENK.get(schluessel) || {}).seit || Date.now() });
  denkTakt(); if (DENK.size && !denkUhr) denkUhr = setInterval(denkTakt, 500); if (!DENK.size && denkUhr) { clearInterval(denkUhr); denkUhr = null; }
}
function denkTakt() {
  document.querySelectorAll('.wpp-denkt').forEach((el) => { if (!DENK.has(el.dataset.anker)) el.remove(); });
  for (const [k, d] of DENK) {
    const ort = d.finde(); if (!ort) continue;
    let el = [...ort.querySelectorAll(':scope > .wpp-denkt')].find((x) => x.dataset.anker === k);
    if (!el) { el = document.createElement('span'); el.className = 'wpp-denkt'; el.dataset.anker = k; el.setAttribute('role', 'status'); el.innerHTML = '<i class="wpp-punkte" aria-hidden="true"><b></b><b></b><b></b></i><span></span>'; ort.append(el); }
    el.lastChild.textContent = d.t + ' ' + Math.floor((Date.now() - d.seit) / 1000) + ' s';
  }
}
const balkenJetzt = () => [...document.querySelectorAll('[data-wfs]')].find((b) => !b.hidden) || null;

/* ---------- Mikrofone der App: Wahl beim Start jeder Aufnahme ---------- */
const Original = W.SpeechRecognition || W.webkitSpeechRecognition || null;   /* Android: native-speech.js (Androids Erkennung), sonst Browser */
const RUFE = ['onresult', 'onerror', 'onend', 'onstart', 'onspeechstart', 'onspeechend', 'onsoundstart', 'onsoundend', 'onaudiostart', 'onaudioend', 'onnomatch'];
let letzterTipp = 0, zwingeGoogle = false;
W.WFPSprachArt = (lang) => (!zwingeGoogle && androidDa && E().weg === 'android' && !E().paketFehlt[kuerzel(lang || sprechSprache())] ? 'android' : 'google');
W.WFPSprechSprache = (vorgabe) => (zwingeGoogle ? (vorgabe || kurzSprache()) : sprechSprache(vorgabe));
let letzte = null;   /* zuletzt gestartet: { weg, lang } – für die Proben */
/* Android „auf dem Gerät“ ohne Sprachpaket (native-speech.js meldet es und nimmt Google): ehrlich sagen, sich merken. */
W.addEventListener('wpp-sprachpaket-fehlt', (ev) => {
  const lang = ev.detail?.lang || '', k = kuerzel(lang), e = E(); e.paketFehlt[k] = true; sichern(e);
  meldung = fuelle(L('Für {0} fehlt Androids Sprachpaket auf dem Gerät. Google erkennt diese Sprache, bis du das Paket in den Android-Einstellungen (Spracherkennung auf dem Gerät) lädst.', 'Android’s on-device language pack for {0} is missing. Google recognises this language until you download the pack in Android settings (on-device speech recognition).'), sprachName(k));
  malen();
});
for (const ev of ['pointerdown', 'click', 'keydown']) document.addEventListener(ev, () => { letzterTipp = Date.now(); }, true);
const mikro = (wo) => mikroErlaubnis({ wo, schluessel: WEITER, vorher: freigeben });
function whisperKlasse() {
  const e = E();
  const phase = { laedt: L('Modell lädt …', 'Model is loading …'), erkennt: L('Modell erkennt …', 'Model is recognising …') };
  return geraetErkennung({ stufe: e.stufe, beiPhase: (p) => denkt('diktat', balkenJetzt, phase[p] || '') });
}
class WahlErkennung {
  constructor() { this.lang = kurzSprache(); this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; this._i = null; this._geraet = false; }
  start() {
    if (this._i) throw new DOMException('Already started', 'InvalidStateError');
    const lang = zwingeGoogle ? this.lang : sprechSprache(this.lang);   /* Testfeld: seine eigene Sprache */
    const geraet = !zwingeGoogle && bereit(lang);
    const I = geraet ? whisperKlasse() : Original;
    if (!I) { setTimeout(() => { this.onerror?.({ error: 'not-allowed' }); this.onend?.(); }); return; }
    const i = this._i = new I(); this._geraet = geraet;
    for (const k of ['lang', 'continuous', 'interimResults', 'maxAlternatives']) try { i[k] = this[k]; } catch { /* nur lesbar */ }
    try { i.lang = lang; } catch { /* nur lesbar */ }
    letzte = { weg: geraet ? 'geraet' : W.WFPSprachArt(lang), lang };
    for (const n of RUFE) i[n] = (ev) => {
      if (n === 'onend') this._i = null;
      if (n === 'onerror' && geraet && ev && ev.error === 'geraet') { kaputt = true; meldung = L('Whisper ging hier nicht. Bis zum Neustart erkennt wieder Google.', 'Whisper did not work here. Until restart, Google recognises again.'); malen(); }
      if (typeof this[n] === 'function') this[n](ev);
    };
    if (!geraet) { i.start(); return; }
    (async () => { if (!(await mikro('diktat'))) { this._i = null; this.onerror?.({ error: 'not-allowed' }); this.onend?.(); return; } if (this._i === i) i.start(); })();
  }
  /* Der Kern beendet eine Aufnahme nach 8 s ohne Text von selbst – Whisper liefert erst NACH dem Sprechen Text. Darum hört Whisper
     nur auf einen Tipp (Stopp/Mikrofon) und auf seine eigene Ruhe-Erkennung (1,4 s), nicht auf den Zeitgeber des Kerns. */
  stop() { if (!this._i) return; if (this._geraet && Date.now() - letzterTipp > 1500) return; this._i.stop(); }
  abort() { if (this._i) this._i.abort(); }
}
if (Original || E().weg === 'geraet') W.SpeechRecognition = WahlErkennung;
freigebenImHintergrund(document);

/* ---------- Kasten in den Einstellungen ---------- */
const T = { offen: false, modelle: false, sprache: '', nr: 0, eigen: null, laeuft: '', karten: [] };
let kasten = null, oben = null, test = null, hoerOrt = null, karten = null;
const tSprache = () => T.sprache || sprechSprache(kurzSprache());
const tSatz = () => (T.eigen != null ? T.eigen : probesatz(tSprache(), T.nr, 'kueche'));

function stufeZeile(x) {
  const e = E(), u = speicherUrteil(x, gb()), n = stufe4(x), jetzt = e.weg === 'geraet' && e.stufe === x;
  const marke = x === 'mittel' ? ` <em class="wpp-sr-marke">· ${L('empfohlen', 'recommended')}</em>` : u === 'knapp' || u === 'zu-wenig' ? ` <em class="wpp-sr-marke warn">· ${u === 'knapp' ? L('knapp', 'tight') : L('zu wenig Speicher', 'too little memory')}</em>` : '';
  const unter = laedt && laedt.stufe === x ? fuelle(L('wird geladen: {0} %', 'loading: {0} %'), Math.round(laedt.anteil * 100))
    : da[x] && ABLAGE.unter[x] ? (ab.von[x] ? fuelle(L('vorhanden (von {0} geladen) · {1} MB', 'available (loaded by {0}) · {1} MB'), ab.von[x], mb(platz[x])) : fuelle(L('vorhanden · {0} MB', 'available · {0} MB'), mb(platz[x])))
    : da[x] ? fuelle(L('geladen · belegt {0} MB', 'loaded · uses {0} MB'), mb(platz[x])) : fuelle(L('{0} · Download {1} MB', '{0} · download {1} MB'), MODELL[x], mb(ladeGroesse(x)));
  const weg = fuelle(L('{0} löschen', 'Delete {0}'), n);
  const knoepfe = laedt && laedt.stufe === x ? '' : da[x]
    ? (jetzt ? `<span class="wpp-sr-an">✓ ${L('in Gebrauch', 'in use')}</span>` : `<button type="button" class="pro-knopf" data-sr="nehmen" data-st="${x}">${L('Nehmen', 'Use')}</button>`)
      + `<button type="button" class="pro-knopf wpp-sr-muell" data-sr="loeschen" data-st="${x}" aria-label="${esc(weg)}" title="${esc(weg)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg></button>`
    : `<button type="button" class="pro-knopf" data-sr="laden" data-st="${x}" ${laedt ? 'disabled' : ''}>${L('Herunterladen', 'Download')}</button>`;
  return `<div class="wpp-sr-zeile" data-st="${x}"><span class="wpp-sr-name">${esc(n)}${marke}<small>${esc(unter)}</small></span><span class="wpp-sr-knoepfe">${knoepfe}</span></div>`;
}
function sprechHtml(e) {
  const d = dokSprache(), sp = (k) => k === 'auto' ? fuelle(L('Automatisch ({0})', 'Automatic ({0})'), EIGENNAME[kuerzel(kurzSprache())] || sprachName(kuerzel(kurzSprache())))
    : k === 'dok' ? fuelle(L('wie das Dokument ({0})', 'like the document ({0})'), EIGENNAME[d] || '?') : EIGENNAME[k];
  const wahl = SPRECH.filter(([k]) => k !== 'dok' || d || e.sprech === 'dok').map(([k]) => `<button type="button" class="pro-knopf" role="radio" aria-checked="${e.sprech === k}" data-sr="sprech" data-sp="${k}"${k === 'auto' || k === 'dok' ? '' : ` lang="${k}" dir="auto"`}>${esc(sp(k))}</button>`).join('');
  const fehlt = Object.keys(e.paketFehlt).filter((k) => e.paketFehlt[k]);
  const paket = e.weg === 'android' && fehlt.length ? `<small class="wpp-sr-hin" data-sr-paket>${esc(fuelle(L('Android auf dem Gerät: Sprachpaket fehlt für {0} – dort erkennt Google.', 'Android on the device: language pack missing for {0} – Google recognises there.'), fehlt.map(sprachName).join(', ')))}</small>` : '';
  return `<div class="wpp-sr-sprechkopf">${L('Sprache beim Sprechen', 'Language when speaking')}</div><div class="wpp-sr-wahl wpp-sr-sprech" role="radiogroup" aria-label="${esc(L('Sprache beim Sprechen', 'Language when speaking'))}">${wahl}</div>${paket}`;
}
function obenHtml() {
  const e = E(), sp = kurzSprache(), k = sp.split('-')[0], weg = wegFuer(sp, e, da[e.stufe]);
  const wahl = `<div class="wpp-sr-wahl" role="radiogroup" aria-label="${esc(L('Spracherkennung', 'Speech recognition'))}">
    <button type="button" class="pro-knopf" role="radio" aria-checked="${e.weg === 'google' || (e.weg === 'android' && !androidDa)}" data-sr="weg" data-weg="google">Google</button>
    <button type="button" class="pro-knopf" role="radio" aria-checked="${e.weg === 'android' && androidDa}" data-sr="weg" data-weg="android" ${androidDa ? '' : 'disabled'}>Android</button>
    <button type="button" class="pro-knopf" role="radio" aria-checked="${e.weg === 'geraet'}" data-sr="weg" data-weg="geraet" ${irgendeine() ? '' : 'disabled'}>${L('Auf dem Gerät', 'On the device')}</button></div>
    ${irgendeine() ? '' : `<small class="wpp-sr-hin">${L('„Auf dem Gerät“ wird wählbar, sobald eine Stufe geladen ist.', '“On the device” becomes available once a level is loaded.')}</small>`}`
    + sprechHtml(e);
  const spZeile = e.weg === 'geraet' ? `<div class="wpp-sr-zeile"><span class="wpp-sr-name">${esc(fuelle(L('Für {0}', 'For {0}'), sprachName(k)))}<small>${esc(weg === 'geraet' ? L('auf dem Gerät', 'on the device') : 'Google' + (GOOGLE_VORZUG.has(k) && !e.jeSprache[k] ? ' · ' + L('Whisper erkennt diese Sprache schwach', 'Whisper recognises this language poorly') : ''))}</small></span><span class="wpp-sr-knoepfe"><button type="button" class="pro-knopf" data-sr="sprache">${L('Umschalten', 'Switch')}</button></span></div>` : '';
  const geraet = `<div class="wpp-sr-zeile"><span class="wpp-sr-name">${L('Dieses Gerät', 'This device')}<small>${esc(urteilText(speicherUrteil(e.stufe, gb()), gb()))}</small></span></div>`;
  const ablage = !nativ ? '' : `<div class="wpp-sr-zeile" data-sr-teil="ablage"><span class="wpp-sr-name">${L('Ablage', 'Storage place')}<small>${ab.gewaehlt ? esc(fuelle(L('„{0}“ auf {1}', '“{0}” on {1}'), WHISPER_ORDNER, ab.ort || '?')) : L('Speicher dieser App', 'This app’s storage')}</small></span><span class="wpp-sr-knoepfe"><button type="button" class="pro-knopf" data-sr="ablage" ${laedt ? 'disabled' : ''}>${ab.gewaehlt ? L('Ändern', 'Change') : L('Ablage wählen', 'Choose place')}</button></span></div>`
    + (ab.gewaehlt ? '' : `<p class="wpp-sr-hin">${L('Lege einen Ordner „KI-Modelle“ an und wähle ihn. Alle Apps wählen denselben.', 'Create a folder “KI-Modelle” and choose it. All apps choose the same one.')}</p>`)
    + (ab.gewaehlt ? `<p class="wpp-sr-hin">${esc(fuelle(L('Das Modell liegt in „{0}“ auf {1} und bleibt beim Deinstallieren erhalten. Löschen über den Mülleimer oder die Datei-App.', 'The model is in “{0}” on {1} and stays when the app is uninstalled. Delete it with the bin or the Files app.'), WHISPER_ORDNER, ab.ort || '?'))}</p>`
      + `<div class="wpp-sr-zeile" data-sr-teil="bedeutung"><span class="wpp-sr-name">${L('Bedeutungsmodell (Suche nach Bedeutung)', 'Meaning model (search by meaning)')}<small>${ab.bedeutung === 'ja' ? esc(fuelle(L('liegt in „{0}“', 'is in “{0}”'), BEDEUTUNG_ORDNER)) : esc(fuelle(L('nicht in der Ablage · {0} MB', 'not in the storage place · {0} MB'), mb(paketGroesse(paket('bedeutung')))))}</small></span>${ab.bedeutung === 'ja' ? '' : `<span class="wpp-sr-knoepfe"><button type="button" class="pro-knopf" data-sr="bedeutung" ${laedt ? 'disabled' : ''}>${L('In die Ablage holen', 'Put into storage place')}</button></span>`}</div>` : '');
  /* Testfeld klein (HS-WPP nach Klaus' Fotos): eine Zeile „Erkennung testen ›“, das Testfeld selbst geht als Unterblatt auf */
  const testKnopf = `<div class="wpp-sr-zeile wpp-sr-testzeile"><button type="button" class="wpp-sr-testknopf" data-sr="test" aria-expanded="${T.offen}" aria-haspopup="dialog">${L('Erkennung testen', 'Test recognition')} <span aria-hidden="true">›</span></button></div>`;
  /* Modelle klein (HS-WPP): eine Zeile „Modelle auf dem Gerät ›“ mit kurzem Stand; Stufen, Ablage, Gerät stehen im Unterblatt */
  const geladen = STUFEN_FOLGE.filter((x) => da[x]).map((x) => stufe4(x));
  const stand = laedt ? fuelle(L('{0} wird geladen', '{0} is loading'), stufe4(laedt.stufe)) : geladen.length ? fuelle(L('{0} geladen', '{0} loaded'), geladen.join(', ')) : L('keins geladen', 'none loaded');
  const modellZeile = `<div class="wpp-sr-zeile wpp-sr-modellzeile"><button type="button" class="wpp-sr-testknopf" data-sr="modelle" aria-expanded="${T.modelle}" aria-haspopup="dialog">${L('Modelle auf dem Gerät', 'Models on the device')} <span aria-hidden="true">›</span></button><small class="wpp-sr-hin">${esc(stand)}</small></div>`;
  const modelle = `<div class="wpp-sr-modelle wpp-sr-blatt" role="dialog" aria-label="${esc(L('Modelle auf dem Gerät', 'Models on the device'))}" ${T.modelle ? '' : 'hidden'}><div class="wpp-sr-blattkopf"><button type="button" class="wpp-sr-rund" data-sr="modelle" aria-label="${esc(L('Zurück', 'Back'))}" title="${esc(L('Zurück', 'Back'))}">‹</button><b>${L('Modelle auf dem Gerät', 'Models on the device')}</b><button type="button" class="wpp-sr-rund" data-sr="alles-zu" aria-label="${esc(L('Schließen', 'Close'))}" title="${esc(L('Schließen', 'Close'))}">×</button></div>`
    + STUFEN_FOLGE.map(stufeZeile).join('') + ablage + spZeile + geraet + '</div>';
  return wahl + modellZeile + modelle + (meldung ? `<p class="wpp-sr-meldung" role="status">${esc(meldung)}</p>` : '') + testKnopf;
}
function testKopfHtml() {
  const sp = tSprache(), geladen = STUFEN_FOLGE.filter((x) => da[x]);
  const optionen = SPRACHEN.map(([k, c]) => `<option value="${c}" ${c === sp ? 'selected' : ''}>${esc(sprachName(k))}</option>`).join('');
  const los = T.laeuft ? `<button type="button" class="pro-knopf" disabled>${T.laeuft === 'google' ? L('Google hört zu …', 'Google is listening …') : T.laeuft === 'hoert' ? L('Whisper hört zu …', 'Whisper is listening …') : L('Erkennt …', 'Recognising …')}</button>${T.laeuft === 'hoert' || T.laeuft === 'google' ? `<button type="button" class="pro-knopf" data-pro-haupt data-sr="stopp">${L('Fertig', 'Done')}</button>` : ''}`
    : `<button type="button" class="pro-knopf" data-sr="los" data-weg="google" ${Original ? '' : 'disabled'}>🎙 Google</button><button type="button" class="pro-knopf" data-sr="los" data-weg="geraet" ${geladen.length ? '' : 'disabled'}>🎙 Whisper</button>`;
  return `<div class="wpp-sr-kopf"><select data-sr-feld="sprache" aria-label="${esc(L('Sprache des Satzes', 'Language of the sentence'))}">${optionen}</select>
    <button type="button" class="pro-knopf" aria-pressed="${T.eigen == null}" data-sr="satz" data-w="bsp">${L('Beispiel', 'Example')}</button><button type="button" class="pro-knopf" data-sr="satz" data-w="anders">${L('Anderer Satz', 'Other sentence')}</button><button type="button" class="pro-knopf" aria-pressed="${T.eigen != null}" data-sr="satz" data-w="eigen">${L('Eigener Satz', 'Own sentence')}</button></div>
    ${T.eigen != null ? `<textarea data-sr-feld="eigen" rows="2" dir="auto" aria-label="${esc(L('Eigener Satz', 'Own sentence'))}">${esc(T.eigen)}</textarea>` : `<p class="wpp-sr-satz" dir="auto">„${esc(tSatz())}“</p>`}
    <p class="wpp-sr-hin">${L('Tippe auf „Google“ und sprich den Satz, dann auf „Fertig“. Danach dasselbe mit „Whisper“. Nichts läuft gleichzeitig.', 'Tap “Google” and speak the sentence, then “Done”. Then the same with “Whisper”. Nothing runs at the same time.')}</p>
    <div class="wpp-sr-los">${los}</div>`;
}
function kartenHtml() {
  const geladen = STUFEN_FOLGE.filter((x) => da[x]);
  const folge = (E().weg === 'geraet' ? [...geladen, 'google'] : ['google', ...geladen]);
  const zahl = (ms) => (ms / 1000).toFixed(1).replace('.', spr() === 'en' ? '.' : ',') + ' s';
  return folge.map((w) => { const r = T.karten.find((x) => x.weg === w); if (!r) return '';
    const name = w === 'google' ? 'Google' : stufe4(w);
    const zeilen = r.text == null ? `<p class="wpp-sr-leer">${esc(r.hinweis || '')}</p>` : `<p class="wpp-sr-text" dir="auto">${esc(r.text || '—')}</p>
      <dl><dt>${L('Dauer', 'Time')}</dt><dd>${r.ms != null ? zahl(r.ms) : '—'}</dd><dt>${L('Trefferquote', 'Match rate')}</dt><dd>${r.quote != null ? Math.round(r.quote * 100) + ' %' : '—'}</dd>
      ${r.kerne ? `<dt>${L('Kerne', 'Cores')}</dt><dd>${r.kerne}${r.kerne === 1 ? ' · ' + esc(L('mehr lässt das Gerät nicht zu', 'the device allows no more')) : ''}${r.hinten ? '' : ' · ' + esc(L('im Vordergrund', 'in the foreground'))}</dd>` : ''}
      <dt>${L('Platz', 'Storage')}</dt><dd>${w === 'google' ? '—' : platz[w] ? mb(platz[w]) + ' MB' : '—'}</dd></dl>
      <button type="button" class="pro-knopf" data-sr="test-nehmen" data-weg="${w}">${w === 'google' ? L('Google nehmen', 'Use Google') : L('Diese Stufe nehmen', 'Use this level')}</button>`;
    return `<article class="wpp-sr-karte" data-weg="${w}"><h4>${esc(name)}</h4>${zeilen}</article>`; }).join('')
    + `<p class="wpp-sr-hin">${L('Nur gemessene Werte. Dauer: vom Ende des Sprechens bis zum Text. Trefferquote: Anteil der Wörter des Satzes, die richtig ankamen. Platz: was die Stufe belegt.', 'Measured values only. Time: from the end of speaking to the text. Match rate: share of the sentence’s words that arrived correctly. Storage: what the level uses.')}</p>`;
}
function malen() {
  if (!kasten || !document.contains(kasten.element)) return;
  oben.innerHTML = obenHtml();
  test.hidden = !T.offen;
  if (T.offen) { test.querySelector('[data-sr-teil="kopf"]').innerHTML = testKopfHtml(); karten.innerHTML = kartenHtml(); }
}
function bauen() {
  if (!W.ProBedienung) return null;
  const erkl = L('Welche Erkennung schreibt, was du ins Mikrofon sprichst. Google: Androids Spracherkennung, der Ton geht dafür meist an Google und braucht Netz. Android: die Spracherkennung des Systems, wo möglich auf dem Gerät ohne Netz (sonst wie das Gerät es anbietet); nur in der Android-App. Auf dem Gerät: Ein Whisper-Modell rechnet in diesem Gerät, ohne Netz. Es wird einmal geladen. In den Arbeitsspeicher kommt es nur, wenn du sprichst; ist die App im Hintergrund, wird es freigegeben. Whisper rechnet nach dem Sprechen, das dauert je nach Gerät Sekunden bis eine Minute. Ruhe geht nicht an das Modell, weil Whisper sonst Sätze erfindet. Die Ablage (nur Android) ist ein Ordner, den alle Pro-Apps gemeinsam benutzen, damit jedes Modell nur einmal auf dem Gerät liegt.',
    'Which recognition writes what you say into the microphone. Google: Android’s speech recognition; the audio usually goes to Google and needs a network. Android: the system’s speech recognition, on the device without a network where possible (otherwise as the device offers it); only in the Android app. On the device: a Whisper model computes on this device, without a network. It is loaded once. It only goes into memory while you speak and is released when the app is in the background. Whisper computes after you speak; depending on the device this takes seconds up to a minute. Silence is not sent to the model, because Whisper would otherwise invent sentences. The storage place (Android only) is a folder that all Pro apps share, so every model is on the device only once.');
  const k = W.ProBedienung.kasten('spracherkennung', L('Spracherkennung', 'Speech recognition'), { erklaerung: erkl });
  k.element.id = 'wppSprache'; k.element.dataset.keinUe = '';
  oben = document.createElement('div'); oben.className = 'wpp-sr-oben';
  test = document.createElement('div'); test.className = 'wpp-sr-test'; test.hidden = true;
  test.setAttribute('role', 'dialog'); test.setAttribute('aria-label', L('Erkennung testen', 'Test recognition'));
  test.innerHTML = `<div class="wpp-sr-blattkopf"><button type="button" class="wpp-sr-rund" data-sr="test" aria-label="${esc(L('Zurück', 'Back'))}" title="${esc(L('Zurück', 'Back'))}">‹</button><b>${L('Erkennung testen', 'Test recognition')}</b><button type="button" class="wpp-sr-rund" data-sr="alles-zu" aria-label="${esc(L('Schließen', 'Close'))}" title="${esc(L('Schließen', 'Close'))}">×</button></div>`
    + '<div data-sr-teil="kopf"></div><div class="wpp-sr-hoer"></div><div class="wpp-sr-karten"></div>';
  hoerOrt = test.querySelector('.wpp-sr-hoer'); karten = test.querySelector('.wpp-sr-karten');
  k.rumpf.append(oben, test);
  k.element.addEventListener('click', (ev) => { const b = ev.target.closest('[data-sr]'); if (b && !b.disabled) tun(b.dataset.sr, b); });
  k.element.addEventListener('change', (ev) => { if (ev.target.dataset.srFeld === 'sprache') { T.sprache = ev.target.value; T.nr = 0; T.karten = []; malen(); } });
  k.element.addEventListener('input', (ev) => { if (ev.target.dataset.srFeld === 'eigen') T.eigen = ev.target.value; });
  return k;
}
function einsetzen() {
  const backup = document.getElementById('stSicherung');
  if (!backup || document.getElementById('wppSprache')) return;
  if (!kasten || kasten.lang !== spr()) { kasten = bauen(); if (kasten) kasten = Object.assign({ ...kasten }, { lang: spr() }); } if (!kasten) return;   // nach einem Sprachwechsel neu
  backup.parentElement.after(kasten.element);
  malen(); stand().then(malen, malen);
}

/* ---------- Testfeld ---------- */
let aufn = null, goo = null;
const karte = (weg, satz, k, r) => (!r.text ? { weg, hinweis: r.hinweis } : { weg, text: r.text, ms: r.ms, quote: trefferquote(satz, r.text, k).quote });
/** Google über DENSELBEN Weg wie das Diktat der App (WFSprechen des Kerns mit der Erkennung von native-speech.js). In Mein Mixarium
 *  hörte eine eigene Erkennung im Testfeld am Tab S6 nie etwas. Die Aufnahme endet mit „Fertig“ oder – wie im Diktat – nach einer Pause. */
function googleEinmal(sprache) {
  return new Promise((gut) => {
    if (!W.WFSprechen) { gut({ hinweis: L('gibt es hier nicht', 'not available here') }); return; }
    const knopf = document.createElement('button'); knopf.type = 'button'; knopf.hidden = true; hoerOrt.append(knopf);
    const anker = document.createElement('div'); hoerOrt.append(anker);
    let letzte = 0, davor = 0, wert = '', fehler = '', fertig = false, angefangen = false;
    zwingeGoogle = true;
    const h = W.WFSprechen.anhaengen({ knopf, nach: anker, sprache: () => sprache,
      text: (t, f) => { davor = letzte; letzte = Date.now(); wert = t; if (f) fertig = true; }, meldung: (m) => { fehler = m; } });
    if (!h) { zwingeGoogle = false; knopf.remove(); anker.remove(); gut({ hinweis: L('gibt es hier nicht', 'not available here') }); return; }
    goo = h; knopf.click();
    const uhr = setInterval(() => { if (h.laeuft()) { angefangen = true; return; } if (!angefangen && !fertig && !fehler) { angefangen = true; return; }
      clearInterval(uhr); zwingeGoogle = false; goo = null;
      setTimeout(() => { h.balken.remove(); knopf.remove(); anker.remove(); gut(wert ? { text: wert.trim(), ms: davor && letzte ? letzte - davor : null } : { hinweis: fehler || L('Google hat nichts erkannt', 'Google recognised nothing') }); }, 300); }, 250);
  });
}
async function testLos(w) {
  if (T.laeuft) return;
  const satz = tSatz(), sp = tSprache(), k = sp.split('-')[0], stufen = STUFEN_FOLGE.filter((y) => da[y]);
  if (!satz.trim()) { meldung = L('Bitte zuerst einen Satz eintragen.', 'Please enter a sentence first.'); malen(); return; }
  meldung = '';
  if (w === 'google') {
    T.laeuft = 'google'; malen();
    const r = await googleEinmal(sp);
    T.karten = T.karten.filter((x) => x.weg !== 'google').concat(karte('google', satz, k, r)); T.laeuft = ''; malen(); return;
  }
  if (!stufen.length) return;
  if (!(await mikro('testfeld'))) { meldung = L('Ohne Mikrofon-Erlaubnis geht es nicht.', 'It does not work without microphone permission.'); malen(); return; }
  T.laeuft = 'hoert'; malen();
  aufn = aufnehmen({ maxSek: 60, stilleEnde: Infinity });   /* hört bis „Fertig“ (Luft holen beendet nichts) */
  let ton;
  try { ton = await aufn.fertig; } catch (e) { T.laeuft = ''; aufn = null; meldung = L('Mikrofon ging nicht', 'Microphone did not work') + ': ' + String((e && e.message) || e).slice(0, 80); malen(); return; }
  aufn = null; T.laeuft = 'rechnet'; malen();
  const ort = () => test.querySelector('.wpp-sr-los');
  for (const x of stufen) {
    const n = stufe4(x);
    try {
      if (geladeneStufe() !== x) { denkt('test', ort, fuelle(L('{0}: Modell lädt …', '{0}: model is loading …'), n)); await stufeLaden(x); }
      denkt('test', ort, fuelle(L('{0}: Modell erkennt …', '{0}: model is recognising …'), n));
      const r = await erkenne(ton.audio, { stufe: x, sprache: sp }), rs = rechenStand();
      T.karten = T.karten.filter((y) => y.weg !== x).concat(r.stille ? { weg: x, hinweis: L('Nur Ruhe gehört, nichts erkannt', 'Only silence heard, nothing recognised') } : { ...karte(x, satz, k, r), kerne: rs.kerne, hinten: rs.worker });
    } catch (e) { T.karten = T.karten.filter((y) => y.weg !== x).concat({ weg: x, hinweis: L('Fehler beim Rechnen', 'Error while computing') + ': ' + String((e && e.message) || e).slice(0, 80) }); }
    denkt('test', ort, ''); malen();
  }
  T.laeuft = ''; malen();
}

/* ---------- Laden, Ablage, Löschen ---------- */
async function mitFortschritt(titel, arbeit) {
  const host = document.createElement('div'); oben.after(host);
  const f = W.ProBedienung.fortschritt(host, { text: titel });
  try { const r = await arbeit((anteil, t) => f.schritt(Math.round(anteil * 1000), 1000, t)); f.fertig(); setTimeout(() => host.remove(), 1500); return r; }
  catch (e) { f.fehler(); setTimeout(() => host.remove(), 3000); throw e; }
}
const cache = async () => { try { return await caches.open('transformers-cache'); } catch { return null; } };
/* Modul 03 des Kerns legt das Bedeutungsmodell unter der Wurzel ab, aus der es lud: Server des Betreibers, sonst Hugging Face „main“. */
const bedeutungUrls = (p) => (d) => [hfUrl(p, d), `https://huggingface.co/${p.modell}/resolve/main/${d}`, `https://family-projekt.de/models/${p.modell}/${d}`];
async function bedeutungInAblage() {
  const p = paket('bedeutung'), c = await cache();
  let e = await umziehen(nativ, p, { app: APP, cache: c, urls: bedeutungUrls(p) });
  if (e === 'nichts') e = await mitFortschritt(L('Bedeutungsmodell wird geladen …', 'Loading meaning model …'), (fort) => holen(nativ, p, { app: APP, quelle: (d) => fetch(hfUrl(p, d)),
    fortschritt: (a, g, t) => fort(a, fuelle(L('{0} von {1} MB', '{0} of {1} MB'), mb(g), mb(t))) }));
  W.SBKIM_MODEL_ROOT = nativ.url(BEDEUTUNG_ORDNER) + '/';
  return e;
}
async function ablageWaehlen() {
  // Befund Private Brain Pro 1.0.67: das Plugin gibt bei neuer Wahl die alte Freigabe zurück. Benutzen Ablage, Tresor oder Sicherung
  // denselben Ordner, legt WorkflowVault die Adresse vorher beiseite und danach (auch bei Abbruch) wieder hin (Freigaben.java).
  const V = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.WorkflowVault, schutz = V && typeof V.modellwahlVorher === 'function';
  if (schutz) { try { await V.modellwahlVorher({}); } catch { /* ohne Schutz wie bisher */ } }
  let r; try { r = await nativ.wahl(); } catch (f) { if (schutz) { try { await V.modellwahlNachher({}); } catch { /* beim nächsten Start */ } } const m = String((f && f.message) || f); if (!/abgebrochen|cancel/i.test(m)) { meldung = m; malen(); } return; }
  if (schutz) { try { await V.modellwahlNachher({}); } catch { /* beim nächsten Start */ } }
  ab.gewaehlt = true; ab.ort = r.ort || '';
  try { await eintragen(nativ, WHISPER_ORDNER, APP); await eintragen(nativ, BEDEUTUNG_ORDNER, APP); } catch { meldung = L('In den Ordner lässt sich nicht schreiben.', 'Cannot write to the folder.'); malen(); return; }
  const c = await cache(); let um = 0;
  for (const x of STUFEN_FOLGE) {
    const p = paket(x), n = stufe4(x);
    try { const e = await mitFortschritt(fuelle(L('{0} zieht um …', 'Moving {0} …'), n), (fort) => umziehen(nativ, p, { app: APP, cache: c, fortschritt: (a, g, t) => fort(a, fuelle(L('{0} zieht um: {1} von {2} MB', 'Moving {0}: {1} of {2} MB'), n, mb(g), mb(t))) }));
      if (e === 'umgezogen' || e === 'vorhanden') um++;
    } catch (f) { meldung = f && f.name === 'PinFehler' ? L('Die Datei im App-Speicher stimmt nicht mit der Prüfsumme überein; sie bleibt dort.', 'The file in the app storage does not match the checksum; it stays there.') : L('Umzug hat nicht geklappt.', 'Moving failed.'); }
  }
  try { const p = paket('bedeutung'); if ((await umziehen(nativ, p, { app: APP, cache: c, urls: bedeutungUrls(p) })) !== 'nichts') { um++; W.SBKIM_MODEL_ROOT = nativ.url(BEDEUTUNG_ORDNER) + '/'; } } catch { /* bleibt im App-Speicher */ }
  freigeben(); await stand();
  meldung = um ? fuelle(L('Ablage gewählt. {0} Modell(e) liegen jetzt dort.', 'Place chosen. {0} model(s) are there now.'), um) : L('Ablage gewählt. Im Speicher dieser App lag kein Modell zum Umziehen; was du ab jetzt herunterlädst, kommt in den Ordner.', 'Place chosen. There was no model in this app’s storage to move; what you download from now on goes into the folder.');
  malen();
}
async function stufeHolen(x) {
  if (laedt || !STUFEN[x]) return;
  const u = speicherUrteil(x, gb()), n = stufe4(x);
  const frage = fuelle(ab.gewaehlt ? L('{0} laden? Lädt {1} MB von Hugging Face ({2}) in den gewählten Ordner, falls die Stufe dort noch fehlt. Das geschieht einmal; danach geht es ohne Netz.', 'Load {0}? Downloads {1} MB from Hugging Face ({2}) into the chosen folder if the level is not there yet. This happens once; afterwards it works without a network.')
    : L('{0} laden? Lädt {1} MB von Hugging Face ({2}) in den Speicher dieser App. Das geschieht einmal; danach geht es ohne Netz.', 'Load {0}? Downloads {1} MB from Hugging Face ({2}) into this app’s storage. This happens once; afterwards it works without a network.'), n, mb(ladeGroesse(x)), MODELL[x])
    + '\n\n' + urteilText(u, gb()) + (u === 'zu-wenig' ? ' · ' + L('Die Erkennung kann scheitern; dann bleibt Google.', 'Recognition may fail; Google remains.') : '');
  if (!W.confirm(frage)) return;
  laedt = { stufe: x, anteil: 0 }; meldung = ''; malen();
  const zeile = (a) => { laedt.anteil = a; const el = oben.querySelector(`.wpp-sr-zeile[data-st="${x}"] small`); if (el) el.textContent = fuelle(L('wird geladen: {0} %', 'loading: {0} %'), Math.round(a * 100)); };
  try {
    let e = 'geladen';
    if (ab.gewaehlt) { const p = paket(x);   /* erst nachsehen, ob die Stufe schon im gemeinsamen Ordner liegt (eine andere App) */
      e = await mitFortschritt(fuelle(L('{0} wird geladen …', 'Loading {0} …'), n), (fort) => holen(nativ, p, { app: APP, quelle: (d) => fetch(hfUrl(p, d)),
        fortschritt: (a, g, t) => { zeile(a); fort(a, fuelle(L('{0}: {1} von {2} MB', '{0}: {1} of {2} MB'), n, mb(g), mb(t))); } }));
    } else {
      await mitFortschritt(fuelle(L('{0} wird geladen …', 'Loading {0} …'), n), (fort) => stufeLaden(x, { fortschritt: (a, g, t) => { zeile(a); fort(a, fuelle(L('{0}: {1} von {2} MB', '{0}: {1} of {2} MB'), n, mb(g), mb(t))); } }));
      try { await navigator.storage?.persist?.(); } catch { /* der Browser darf nein sagen */ }
    }
    laedt = null; await stand(); const ez = E(); if (ez.weg !== 'geraet') { ez.stufe = x; sichern(ez); }
    meldung = e === 'vorhanden' ? fuelle(L('{0} lag schon im Ordner und ist übernommen.', '{0} was already in the folder and has been taken over.'), n) : fuelle(L('{0} ist geladen und geprüft.', '{0} is loaded and verified.'), n);
  } catch (f) {
    laedt = null; await stand();
    meldung = f && f.name === 'PinFehler' ? L('Die geladene Datei stimmt nicht mit der Prüfsumme überein und wurde gelöscht.', 'The downloaded file does not match the checksum and was deleted.') : L('Laden hat nicht geklappt. Google bleibt.', 'Loading failed. Google remains.');
  }
  malen();
}
async function stufeWeg(x) {
  const n = stufe4(x);
  if (ABLAGE.unter[x]) {
    const andere = await andereApps(nativ, WHISPER_ORDNER, APP).catch(() => []);
    if (!W.confirm(andere.length ? fuelle(L('Wird auch von {0} benutzt. Trotzdem löschen?', 'Also used by {0}. Delete anyway?'), andere.join(', ')) : fuelle(L('{0} löschen? Gibt {1} MB frei.', 'Delete {0}? Frees {1} MB.'), n, mb(platz[x])))) return;
    if (geladeneStufe() === x) freigeben(); await entfernen(nativ, paket(x), APP);
  } else {
    if (!W.confirm(fuelle(L('{0} löschen? Gibt {1} MB frei. Du kannst die Stufe später wieder laden.', 'Delete {0}? Frees {1} MB. You can load the level again later.'), n, mb(platz[x])))) return;
    await stufeLoeschen(x);
  }
  await stand(); malen();
}
function tun(a, b) {
  const e = E();
  if (a === 'sprech') { e.sprech = b.dataset.sp; T.sprache = ''; T.karten = []; sichern(e); malen(); }
  else if (a === 'weg') { if (b.dataset.weg === 'geraet' && !irgendeine()) return; if (b.dataset.weg === 'android' && !androidDa) return; if (b.dataset.weg === 'android') e.paketFehlt = {}; e.weg = b.dataset.weg; if (e.weg === 'geraet' && !da[e.stufe]) e.stufe = STUFEN_FOLGE.find((x) => da[x]); kaputt = false; sichern(e); malen(); }
  else if (a === 'nehmen' || a === 'test-nehmen') { const w = a === 'nehmen' ? b.dataset.st : b.dataset.weg; if (w === 'google') e.weg = 'google'; else { e.weg = 'geraet'; e.stufe = w; } kaputt = false; sichern(e);
    meldung = w === 'google' ? L('Spracherkennung: Google', 'Speech recognition: Google') : fuelle(L('Spracherkennung: {0} auf dem Gerät', 'Speech recognition: {0} on the device'), stufe4(w)); malen(); }
  else if (a === 'laden') stufeHolen(b.dataset.st);
  else if (a === 'loeschen') stufeWeg(b.dataset.st);
  else if (a === 'sprache') { const k = kurzSprache().split('-')[0]; e.jeSprache[k] = wegFuer(kurzSprache(), e, da[e.stufe]) === 'geraet' ? 'google' : 'geraet'; sichern(e); malen(); }
  else if (a === 'ablage') { if (nativ && !laedt) ablageWaehlen(); }
  else if (a === 'bedeutung') { if (nativ && !laedt) bedeutungInAblage().then(async (r) => { await stand(); meldung = r === 'nichts' ? '' : L('Das Bedeutungsmodell liegt jetzt in der Ablage.', 'The meaning model is now in the storage place.'); malen(); },
    (f) => { meldung = f && f.name === 'PinFehler' ? L('Die geladene Datei stimmt nicht mit der Prüfsumme überein und wurde gelöscht.', 'The downloaded file does not match the checksum and was deleted.') : L('Laden hat nicht geklappt.', 'Loading failed.'); malen(); }); }
  else if (a === 'test') { T.offen = !T.offen; malen(); }
  else if (a === 'alles-zu') {   // × im Unterblatt: überall gleich – Blatt zu, Aufnahme aus, Einstellungen zu (‹ geht zurück in die Liste)
    if (aufn) aufn.stopp(); if (goo) goo.stop(); T.offen = false; T.modelle = false; malen(); document.querySelector('.dlg.wpp-einst .wpp-es-zu')?.click(); }
  else if (a === 'modelle') { T.modelle = !T.modelle; malen(); }
  else if (a === 'satz') { const w = b.dataset.w; if (w === 'bsp') { T.eigen = null; T.nr = 0; } else if (w === 'anders') { T.eigen = null; T.nr++; } else if (T.eigen == null) T.eigen = '';
    T.karten = []; malen(); if (w === 'eigen') test.querySelector('[data-sr-feld="eigen"]')?.focus(); }
  else if (a === 'los') testLos(b.dataset.weg);
  else if (a === 'stopp') { if (aufn) aufn.stopp(); if (goo) goo.stop(); }
}

/* ---------- Start ---------- */
const STIL = `
#wppSprache .wpp-sr-wahl{display:flex;flex-wrap:wrap;gap:6px}
#wppSprache .wpp-sr-wahl [aria-checked="true"],#wppSprache [aria-pressed="true"]{border-color:var(--pro-akzent);box-shadow:inset 0 0 0 1px var(--pro-akzent);font-weight:600}
#wppSprache .wpp-sr-zeile{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:6px 0;border-top:1px solid var(--pro-linie);min-width:0}
#wppSprache .wpp-sr-name{flex:1 1 12em;min-width:0;overflow-wrap:anywhere}
#wppSprache .wpp-sr-name small{display:block;color:var(--pro-leise);font-size:.85em}
#wppSprache .wpp-sr-marke{font-style:normal;color:var(--pro-leise);font-size:.88em}#wppSprache .wpp-sr-marke.warn{color:var(--pro-warn)}
#wppSprache .wpp-sr-knoepfe{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
#wppSprache .wpp-sr-an{font-size:.9em;color:var(--pro-gut)}
#wppSprache .wpp-sr-muell svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
#wppSprache .wpp-sr-hin,#wppSprache .wpp-sr-leer{margin:4px 0;color:var(--pro-leise);font-size:.86em;overflow-wrap:anywhere}
#wppSprache .wpp-sr-meldung{margin:6px 0;font-size:.9em;overflow-wrap:anywhere}
#wppSprache .wpp-sr-test{border-top:1px solid var(--pro-linie);padding-top:8px;min-width:0}
#wppSprache .wpp-sr-sprechkopf{margin:8px 0 4px;font-size:.88em;font-weight:600}
#wppSprache .wpp-sr-modellzeile{border-top:0}#wppSprache .wpp-sr-modellzeile small{flex:1 1 auto;text-align:end}
#wppSprache .wpp-sr-testknopf{display:inline-flex;align-items:center;gap:6px;border:0;background:none;color:var(--pro-akzent);font:inherit;font-weight:600;padding:0;cursor:pointer}
#wppSprache .wpp-sr-test:not([hidden]),#wppSprache .wpp-sr-blatt:not([hidden]){position:fixed;z-index:75;inset:0;margin:0;background:var(--pro-flaeche,#fff);overflow:auto;padding:0 12px 16px;border:0;box-sizing:border-box}
@media (min-width:601px){#wppSprache .wpp-sr-test:not([hidden]),#wppSprache .wpp-sr-blatt:not([hidden]){inset:5vh auto auto 50%;transform:translateX(-50%);width:min(40rem,calc(100vw - 2rem));max-height:90vh;border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.3)}}
#wppSprache .wpp-sr-blattkopf{position:sticky;top:0;z-index:1;display:flex;align-items:center;gap:6px;padding:8px 0;background:var(--pro-flaeche,#fff);border-bottom:1px solid var(--pro-linie);margin:0 0 8px}
#wppSprache .wpp-sr-blattkopf b{flex:1;min-width:0;font-size:1rem}
#wppSprache .wpp-sr-rund{flex:none;width:28px;height:28px;padding:0;border:1px solid var(--pro-linie);border-radius:50%;background:var(--pro-flaeche,#fff);color:var(--pro-tinte);font-size:16px;line-height:1;cursor:pointer}
[dir="rtl"] #wppSprache .wpp-sr-blattkopf .wpp-sr-rund:first-child{transform:scaleX(-1)}
#wppSprache .wpp-sr-kopf,#wppSprache .wpp-sr-los{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0}
#wppSprache .wpp-sr-kopf select,#wppSprache textarea{font:inherit;max-width:100%;min-height:30px;box-sizing:border-box;border:1px solid var(--pro-linie);border-radius:6px;background:var(--pro-flaeche);color:var(--pro-tinte)}
#wppSprache textarea{width:100%}
#wppSprache .wpp-sr-satz{margin:6px 0;overflow-wrap:anywhere}
#wppSprache .wpp-sr-karten{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,15em),1fr));gap:8px;margin-top:8px}
#wppSprache .wpp-sr-karte{border:1px solid var(--pro-linie);border-radius:8px;padding:8px 10px;min-width:0}
#wppSprache .wpp-sr-karte h4{margin:0 0 4px;font-size:.95rem}
#wppSprache .wpp-sr-text{margin:0 0 6px;overflow-wrap:anywhere}
#wppSprache .wpp-sr-karte dl{display:grid;grid-template-columns:auto 1fr;gap:2px 8px;margin:0 0 6px;font-size:.86em}
#wppSprache .wpp-sr-karte dt{color:var(--pro-leise)}#wppSprache .wpp-sr-karte dd{margin:0;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
#wppSprache .wpp-sr-karten > .wpp-sr-hin{grid-column:1/-1}
.wpp-denkt{display:inline-flex;align-items:center;gap:8px;font-size:.88em;color:var(--pro-tinte,inherit);min-width:0}
.wpp-denkt span{font-variant-numeric:tabular-nums}
.wpp-punkte{position:relative;flex:none;width:18px;height:18px;animation:wpp-denkt-drehen 1.1s linear infinite}
.wpp-punkte b{position:absolute;width:5px;height:5px;border-radius:50%;background:var(--pro-akzent,#2f5fa8);left:6.5px;top:0}
.wpp-punkte b:nth-child(2){transform:rotate(120deg);transform-origin:2.5px 9px;opacity:.75}
.wpp-punkte b:nth-child(3){transform:rotate(240deg);transform-origin:2.5px 9px;opacity:.5}
@keyframes wpp-denkt-drehen{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.wpp-punkte{animation-duration:3s}}`;
const stil = document.createElement('style'); stil.dataset.wppSprache = ''; stil.textContent = STIL; document.head.append(stil);
new MutationObserver(einsetzen).observe(document.documentElement, { childList: true, subtree: true });
stand().then(malen, () => {});
/* Nach einem Neustart während der Mikrofon-Frage (Android baut die App dabei manchmal neu auf): Testfeld wieder öffnen. */
const weiter = weiterNachStart({ schluessel: WEITER });
if (weiter && weiter.wo === 'testfeld') { T.offen = true; setTimeout(() => document.getElementById('btnEinst')?.click(), 800); }
W.WPPSprache = Object.freeze({ stand, einsetzen, E, nativ: !!nativ, bereit, Original: !!Original, ABLAGE, sprechSprache, letzte: () => letzte });

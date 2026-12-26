/* Workflow PDF Pro · Spracherkennung: Google (wie bisher), Android (System, wo möglich auf dem Gerät) oder Whisper auf dem Gerät, gemeinsame Ablage der Modelle, Testfeld
   (Nachtsitzung 01.12.2026, Bauregel Sage docs/BAUREGEL_WHISPER_ABLAGE.md und docs/components/21_spracheingabe.md § „Dritter Weg“).
   Rechnungen, Laden, Aufnahme und Ablage stehen im Sprachkern (native/sprachkern/, byte-gleich aus Mein Rezeptbuch, nie von Hand ändern).
   Diese Datei ist Pro-eigen: Kasten in den Einstellungen des Kerns, Testfeld, und die Wahl der Erkennung für die Mikrofone der App.
   Die Mikrofone des Kerns (assets/sprechen.js, WFSprechen) nehmen `window.SpeechRecognition`; hier steht davor eine Klasse, die beim
   Start entscheidet: Whisper (Wahl „Auf dem Gerät“ und Stufe da) oder die bisherige Erkennung (Android: native-speech.js, sonst Browser).
   Vorbild Oberfläche und Verhalten: Mein Mixarium neu/spracherkennung.mjs und denkt() in neu/app.mjs. */
import { STUFEN_FOLGE, STUFEN, stufenName, ladeGroesse, mb, speicherUrteil, GOOGLE_VORZUG, probesatz, trefferquote,
  stufeDa, belegt, stufeLaden, stufeLoeschen, erkenne, rechenStand, aufnehmen, geraetErkennung, freigebenImHintergrund, geladeneStufe, freigeben, ABLAGE, STILLE_SCHWELLE } from './sprachkern/spracherkennung.mjs';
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
/* Web-Version (window.WPPWeb, nur im Web-Bau): dort hört der Browser – Chrome schickt den Ton an Google, Edge an Microsoft, Safari an Apple. „Google“ wäre
   dort eine falsche Aussage darüber, wohin der Ton geht; „Android“ gibt es nicht (kein toter Knopf). In Android und Windows ändert sich nichts. */
const WEB = !!W.WPPWeb, BROWSER = { de: 'Browser', en: 'Browser', ru: 'Браузер', ar: 'المتصفح' };
const GOOGLE = () => (WEB ? BROWSER[spr()] || 'Browser' : 'Google');
const L0 = (de, en) => W.WPPSpracheTexte?.[spr()]?.[de] ?? text(spr(), de, en);
const L = (de, en) => (WEB && !de.includes('Hugging') ? L0(de, en).replace(', Google ', ', the browser ').replace('; Google ', '; the browser ').replaceAll('Google', GOOGLE()) : L0(de, en));
const stufe4 = (x) => L(stufenName(x, 'de'), stufenName(x, 'en'));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sprachName = (k) => { try { return new Intl.DisplayNames([spr()], { type: 'language' }).of(k) || k; } catch { return k; } };
const kurzSprache = () => (SPRACHEN.find(([k]) => k === spr()) || SPRACHEN[0])[1];
/* „Sprache beim Sprechen“ (HS-WPP 21.12.2026): Automatisch = Sprache der App; sonst fest; „wie das Dokument“, wenn die Sprache des offenen
   Dokuments bekannt ist (Übersetzung des Kerns: uebersetzung.nach). Gilt für alle Mikrofone der App (WahlErkennung unten) und je Weg:
   Google/Android bekommen sie als lang (EXTRA_LANGUAGE), Whisper als language. Whisper erkennt hier nicht selbst: der Sprachkern setzt die
   Sprache immer (whisperSprache), „Automatisch“ heißt darum auch dort: Sprache der App. */
const EIGENNAME = { de: 'Deutsch', en: 'English', ru: 'Русский', ar: 'العربية', ps: 'پښتو' };
/* Diktat-Sprache unabhängig von der Sprache der App (Klaus 22.12.2026): alle Sprachen der Liste, die vier der App vorn, dazu gemerkt, was
   zuletzt benutzt wurde. „Von selbst erkennen“ gibt es nicht: der gepinnte Sprachkern sagt Whisper die Sprache immer (whisperSprache), und
   Google/Android brauchen sie beim Start. Geschrieben wird, was gesprochen wurde – nichts wird übersetzt (task: transcribe). */
const VORN = ['de', 'en', 'ru', 'ar'];
const kennt = (k) => SPRACHEN.some(([x]) => x === k);
const eigenName = (k) => { if (EIGENNAME[k]) return EIGENNAME[k]; try { const n = new Intl.DisplayNames([k], { type: 'language' }).of(k); return n && n !== k ? n[0].toLocaleUpperCase(k) + n.slice(1) : sprachName(k); } catch { return sprachName(k); } };
const RTL = new Set(['ar', 'fa', 'ps']);
const dokSprache = () => { const k = String(W.__wfpdf?.S?.doc?.uebersetzung?.nach || '').slice(0, 2).toLowerCase(); return kennt(k) ? k : ''; };
const code = (k) => (SPRACHEN.find(([x]) => x === k) || [])[1] || '';
function sprechSprache(vorgabe) {
  const e = E();
  if (e.sprech === 'dok') { const d = dokSprache(); return d ? code(d) : (vorgabe || kurzSprache()); }
  return e.sprech === 'auto' ? (vorgabe || kurzSprache()) : code(e.sprech);
}
const kuerzel = (lang) => String(lang || '').slice(0, 2).toLowerCase();

/* ---------- Einstellung (nur dieses Gerät) ---------- */
let systemGeraet = null;   /* Androids Erkennung auf dem Gerät vorhanden (ProSpeechPlugin.available)? null = noch keine Antwort */
/* Blieb „Android“ als Vorgabe stumm (weder Text noch Fehler), ist hier ab dann „Google“ die Vorgabe; eine ausdrückliche Wahl bleibt, wie sie ist. */
const vorgabeWeg = (e) => (systemGeraet && !e.androidStumm ? 'android' : 'google');
function E() {
  let e = null; try { e = JSON.parse(localStorage.getItem(MERK) || 'null'); } catch { /* privat */ }
  if (!e || typeof e !== 'object') e = {};
  /* Vorgabe (HS-WPP 22.12.2026, wie Familienakte und Private Akte): „Android“, wenn das System eine Erkennung auf dem Gerät hat – dann geht weniger
     hinaus –, sonst Google. Eine Vorgabe wird nie gespeichert; was schon gespeichert ist, bleibt, wie es ist. */
  if (e.weg !== 'geraet' && e.weg !== 'android' && e.weg !== 'google') { e.weg = vorgabeWeg(e); Object.defineProperty(e, 'vorgabe', { value: true, writable: true, enumerable: false }); }
  if (!STUFEN[e.stufe]) e.stufe = 'mittel';
  if (!e.jeSprache || typeof e.jeSprache !== 'object') e.jeSprache = {};
  if (e.sprech !== 'auto' && e.sprech !== 'dok' && !kennt(e.sprech)) e.sprech = 'auto';   /* „Sprache beim Sprechen“ (HS-WPP 21.12.2026) */
  e.zuletzt = Array.isArray(e.zuletzt) ? e.zuletzt.filter(kennt).slice(0, 4) : [];   /* zuletzt benutzte Diktat-Sprachen, neueste vorn */
  if (!e.paketFehlt || typeof e.paketFehlt !== 'object') e.paketFehlt = {};   /* Android „auf dem Gerät“: Sprachpaket fehlt → Google */
  return e;
}
const sichern = (e) => { try { localStorage.setItem(MERK, JSON.stringify(e.vorgabe ? { ...e, weg: undefined } : e)); } catch { /* nur dieses Mal */ } };

/* ---------- Stand ---------- */
const nativ = nativAndroid();                         /* nur in der Android-APK: Ordnerwahl und gemeinsame Ablage */
/* Karte zwischen „Datei da“ und Prüfsumme abgezogen: das Plugin meldet eine leere Prüfsumme. Der gepinnte Sprachkern hielte die Datei für falsch und löschte sie,
   sobald die Karte wieder da ist. Leer heißt darum: nicht erreichbar. */
if (nativ) { const roh = nativ.pruefsumme; nativ.pruefsumme = async (p) => { const h = await roh(p); if (!h) throw new Error('Ablage nicht erreichbar'); return h; }; }
/* Wahl „Android“ (Klaus 09.12.2026, wie in den anderen Pro-Apps): die Spracherkennung des Systems, auf dem Gerät.
   Nur in der Android-App (Plugin WorkflowSpeech); sonst ausgegraut. native-speech.js fragt beim Start, welche Art gemeint ist. */
const androidDa = nativ && !!W.Capacitor?.Plugins?.WorkflowSpeech;
if (androidDa) Promise.resolve(W.Capacitor.Plugins.WorkflowSpeech.available?.({})).then((r) => { if (r?.geraet) { systemGeraet = true; malen(); } else if (r) { systemGeraet = false; malen(); } }, () => {});
const androidGeht = () => androidDa && systemGeraet !== false;   /* wählbar; eine schon gespeicherte Wahl bleibt trotzdem stehen */
const ab = { gewaehlt: false, ort: '', von: {}, bedeutung: '' };
const da = { klein: false, mittel: false, gross: false }, platz = {};
let laedt = null, meldung = '';
const gb = () => { const n = Number(navigator.deviceMemory); return Number.isFinite(n) && n > 0 ? n : null; };
/* Eigener Satz statt urteilText des Kerns: in der App steht nirgends „Browser“ (Leitfaden der Pro-Apps, Probe test-ohne-web). */
const urteilText = (u, g) => u === 'unbekannt' ? L('Gerätespeicher: das Gerät nennt keinen Wert', 'Device memory: the device does not tell')
  : fuelle(L('Gerätespeicher: {0} GB', 'Device memory: {0} GB'), String(g)) + ' · ' + (u === 'passt' ? L('passt', 'fits') : u === 'knapp' ? L('knapp', 'tight') : L('zu wenig', 'too little'));
const irgendeine = () => STUFEN_FOLGE.some((x) => da[x]);
/* Bedeutungsmodell (Sinn-Suche, Modul 03 des Kerns): liegt es in der Ablage, liest Modul 03 es von dort (SBKIM_MODEL_ROOT). Die Adresse gilt für den
   Kern als „Modell ist da“ und er startet damit; wäre die Karte inzwischen abgezogen, holte Modul 03 rund 135 MB ungefragt aus dem Netz. Darum erst
   nachsehen (nur Größe, das geht sofort; die Prüfsumme prüft stand()), dann setzen und die Suche starten.
   „Nicht erreichbar“ ist nicht „fehlt“ (1.0.37): das Plugin antwortet bei abgezogener Karte mit „Datei nicht da“. Beim Wählen der Ablage schreibt jede App in beide
   Ordner eine LIESMICH; ist keiner der beiden Ordner zu sehen, ist die Ablage nicht erreichbar ('zu'). Dann bleibt gemerkt, dass das Modell dort liegt,
   nichts wird neu geladen, und sobald der Ordner wieder da ist, startet die Suche von selbst. Gesucht wird auch, wenn hier noch nichts gemerkt ist:
   eine andere Pro-App kann das Modell in dieselbe Ablage gelegt haben. */
const bedeutungWurzel = () => nativ.url(BEDEUTUNG_ORDNER) + '/';
const ablageErreichbar = async () => { for (const o of [BEDEUTUNG_ORDNER, WHISPER_ORDNER]) if ((await nativ.info(o))?.da) return true; return false; };
/** 'ja' | 'nein' | 'zu' (Ablage gerade nicht erreichbar oder nicht mehr freigegeben) | '' (keine Ablage) */
async function bedeutungNachsehen() {
  if (!nativ) return '';
  const p = paket('bedeutung');
  try {
    if (!(await nativ.stand()).gewaehlt) return E().bedeutungAblage ? 'zu' : '';
    for (const [d, [, n]] of Object.entries(p.gross)) { const i = await nativ.info(`${p.ordner}/${p.unter}/${d}`); if (!i || !i.da || Number(i.groesse) !== n) return await ablageErreichbar() ? 'nein' : 'zu'; }
    return 'ja';
  } catch { return 'zu'; }
}
function bedeutungMerken(wo) {
  ab.bedeutung = wo; const e = E(), war = !!e.bedeutungAblage;
  if (wo === 'ja') e.bedeutungAblage = true; else if (wo === 'nein' || wo === 'falsch') e.bedeutungAblage = false;   /* 'zu' ändert nichts */
  if (war !== !!e.bedeutungAblage) sichern(e);
  if (wo === 'ja') W.SBKIM_MODEL_ROOT = bedeutungWurzel(); else if (nativ && W.SBKIM_MODEL_ROOT === bedeutungWurzel()) delete W.SBKIM_MODEL_ROOT;
}
let bedLauf = null;
const bedeutungAnschliessen = () => bedLauf || (bedLauf = (async () => {
  const wo = await bedeutungNachsehen(); bedeutungMerken(wo); if (wo !== 'ja') return wo;
  for (let i = 0; i < 600 && !document.querySelector('#dokGitter > *'); i++) await new Promise((r) => setTimeout(r, 100));   /* erst die Bibliothek; gesperrt wartet sie */
  const w = W.__wfpdf; if (w?.EINST?.bedeutung && w.bedeutung?.BED?.zustand === 'aus' && W.SBKIM_MODEL_ROOT === bedeutungWurzel()) void w.bedeutung.bedeutungStarten({ einordnen: false });
  return wo;
})().finally(() => { bedLauf = null; }));
void bedeutungAnschliessen();
/* Karte wieder drin: beim Zurückkommen in die App nachsehen, aber nur, wenn sie zuletzt nicht erreichbar war */
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ab.bedeutung === 'zu') void bedeutungAnschliessen().then((wo) => { if (wo !== 'zu') return stand().then(malen); }); });

let standDa = false, fertigNachgesehen; const nachgesehen = new Promise((gut) => { fertigNachgesehen = gut; });   /* erstes Nachsehen, welche Modelle es gibt */
async function stand() {
  if (nativ) { try { const s = await nativ.stand(); ab.gewaehlt = !!s.gewaehlt; ab.ort = s.ort || ''; } catch { ab.gewaehlt = false; } }
  ABLAGE.basis = ab.gewaehlt ? nativ.url(WHISPER_ORDNER) + '/' : ''; ABLAGE.unter = {}; ABLAGE.groesse = {};
  if (ab.gewaehlt) for (const x of STUFEN_FOLGE) { const p = paket(x);
    try { if ((await vorhanden(nativ, p)) === 'ja') { ABLAGE.unter[x] = p.unter; ABLAGE.groesse[x] = paketGroesse(p); ab.von[x] = await geladenVon(nativ, p); } } catch { /* Ordner nicht lesbar */ } }
  for (const x of STUFEN_FOLGE) { da[x] = await stufeDa(x); platz[x] = da[x] ? await belegt(x) : 0; }
  let wo = '', erreichbar = true;
  if (ab.gewaehlt) { try { wo = await vorhanden(nativ, paket('bedeutung')); erreichbar = wo === 'ja' || await ablageErreichbar(); } catch { erreichbar = false; } if (!erreichbar) wo = 'zu'; } else if (nativ && E().bedeutungAblage) wo = 'zu';
  bedeutungMerken(wo);
  const e = E();   /* erst jetzt lesen: was inzwischen gewählt wurde, bleibt */
  /* Eine andere geladene Stufe ja, aber nie von selbst weg von „Auf dem Gerät“: das hat jemand gewählt, damit nichts hinausgeht */
  if (erreichbar && e.weg === 'geraet' && !da[e.stufe]) { const ers = STUFEN_FOLGE.find((x) => da[x]); if (ers) e.stufe = ers; }
  sichern(e);
}
/* Wer hört zu? „Auf dem Gerät“ ist immer ausdrücklich gewählt: dann Whisper oder 'fehlt' (nur melden), nie von selbst Google. Ausnahmen, beide mit einem Tipp:
   „Umschalten“ für eine Sprache (jeSprache) und „Diesmal Google“ für eine einzige Aufnahme. */
function hoert(lang) {
  if (zwinge) return zwinge; if (einmalGoogle) return 'google';
  const e = E(); if (e.weg !== 'geraet') return W.WFPSprachArt(lang);
  return e.jeSprache[kuerzel(lang)] === 'google' ? 'google' : da[e.stufe] ? 'geraet' : 'fehlt';
}
const bereit = (sprache) => !zwinge && hoert(sprache) === 'geraet';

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
let einmalGoogle = false, letzterKnopf = null;   /* „Diesmal Google“: gilt nur, solange dieser Tipp das Mikrofon startet */
let letzterTipp = 0, zwinge = '', testOhnePaket = false, testStumm = false;   /* zwinge: Testfeld – 'google' oder 'android', egal was gewählt ist */
const ersatzFuer = (e, lang) => !!(e.vorgabe && e.paketFehlt[kuerzel(lang)]);   /* fehlendes Sprachpaket: Google nur, solange „Android“ bloß Vorgabe ist */
W.WFPSprachArt = (lang) => { if (zwinge) return zwinge; if (einmalGoogle) return 'google'; const e = E(); return androidDa && e.weg === 'android' && !ersatzFuer(e, lang || sprechSprache()) ? 'android' : 'google'; };
/* „Android“ ausdrücklich gewählt (auch im Testfeld): das Plugin nimmt NUR die Erkennung auf dem Gerät. Ohne diesen Schalter nähme es ohne Dienst still den
   Standarddienst, meist Google – und zwar auch dann, wenn der Tipp schneller ist als die Antwort von available(). */
W.WFPSprachNurGeraet = () => zwinge === 'android' || (!zwinge && !E().vorgabe);
W.WFPSprechSprache = (vorgabe) => (zwinge ? (vorgabe || kurzSprache()) : sprechSprache(vorgabe));
let letzte = null;   /* zuletzt gestartet: { weg, lang } – für die Proben */
/* Android „auf dem Gerät“ ohne Sprachpaket (HS-WPP 23.12.2026, ersetzt den Beschluss vom 21.12.): war „Android“ nur Vorgabe, ehrlich sagen, merken, und
   native-speech.js nimmt Google. Ausdrücklich gewählt: nichts geht an Google, nur die Meldung; das nächste Diktat versucht es wieder mit Android. */
W.addEventListener('wpp-sprachpaket-fehlt', (ev) => {
  if (zwinge === 'android') { testOhnePaket = true; ev.preventDefault(); return; }   /* Testfeld „Android“: nichts von Google unter Androids Namen zeigen */
  const lang = ev.detail?.lang || '', k = kuerzel(lang), e = E();
  if (!e.vorgabe) {
    ev.preventDefault();
    meldung = fuelle(L('Für {0} fehlt Androids Sprachpaket auf dem Gerät. Du hast „Android“ gewählt, darum geht nichts an Google. Lade das Paket in den Android-Einstellungen (Spracherkennung auf dem Gerät), oder wähle in den Einstellungen der App unter „Spracherkennung“ „Google“ oder „Auf dem Gerät“.', 'Android’s on-device language pack for {0} is missing. You chose “Android”, so nothing goes to Google. Download the pack in Android settings (on-device speech recognition), or choose “Google” or “On the device” in the app settings under “Speech recognition”.'), sprachName(k));
    malen(); hinweis(meldung); return;
  }
  e.paketFehlt[k] = true; sichern(e);
  meldung = fuelle(L('Für {0} fehlt Androids Sprachpaket auf dem Gerät. Google erkennt diese Sprache, bis du das Paket in den Android-Einstellungen (Spracherkennung auf dem Gerät) lädst.', 'Android’s on-device language pack for {0} is missing. Google recognises this language until you download the pack in Android settings (on-device speech recognition).'), sprachName(k));
  malen(); hinweis(meldung);   /* auch am Mikrofon sagen, BEVOR Google zuhört – der Kasten steht nur in den Einstellungen */
});
/* „Android“ antwortet nicht (native-speech.js): war es nur Vorgabe, hört ab jetzt Google zu, mit Hinweis. Ausdrücklich gewählt: nur melden – wer
   „Android“ wählt, will vielleicht gerade nicht, dass etwas an Google geht. */
W.addEventListener('wpp-sprache-stumm', (ev) => {
  if (zwinge) { testStumm = true; ev.preventDefault(); return; }
  const e = E();
  if (e.vorgabe) { e.androidStumm = true; sichern(e); meldung = L('Androids Spracherkennung antwortet auf diesem Gerät nicht. Ab jetzt erkennt Google. Bitte noch einmal sprechen.', 'Android’s speech recognition does not respond on this device. From now on Google recognises. Please speak again.'); }
  else { ev.preventDefault(); meldung = L('Androids Spracherkennung auf dem Gerät fehlt oder antwortet nicht. Du hast „Android“ gewählt, darum geht nichts an Google. Wähle in den Einstellungen der App unter „Spracherkennung“ „Google“ oder „Auf dem Gerät“.', 'Android’s on-device speech recognition is missing or does not respond. You chose “Android”, so nothing goes to Google. Choose “Google” or “On the device” in the app settings under “Speech recognition”.'); }
  malen(); hinweis(meldung);
});
function hinweis(t, aktion) { try { W.__wfpdf?.dlg?.toast?.(t, aktion); } catch { /* Meldung steht auch im Kasten */ } }
/* Meldung mit Ausweg: ein Tipp auf „Diesmal Google“ startet dasselbe Mikrofon noch einmal, nur diese eine Aufnahme über Google; die Wahl bleibt. */
function ausweg(t) {
  const k = letzterKnopf;
  hinweis(t, Original && k ? { text: fuelle(L('Diesmal {0}', 'This time {0}'), GOOGLE()), tun: () => { if (laufend || !k.isConnected) return; einmalGoogle = true; try { k.click(); } finally { einmalGoogle = false; } } } : undefined);
}
for (const ev of ['pointerdown', 'click', 'keydown']) document.addEventListener(ev, () => { letzterTipp = Date.now(); }, true);
/* Aufnahme mit sicherem Ende (Befund WPP-B7, 22.12.2026). Der gepinnte Sprachkern (aufnehmen) verschluckt einen Stopp, der kommt, bevor das Mikrofon offen
   ist: sein Ende tut nichts, solange noch kein Ton läuft, und danach blieb das Mikrofon AN und nichts wurde je fertig. Hier: Stopp vor dem Öffnen
   beendet sofort (leerer Ton = „nichts gehört“), und ein Mikrofon, das dann noch aufgeht, wird im selben Augenblick wieder geschlossen.
   Bricht der Kern NACH dem Öffnen ab (AudioContext, Quelle oder ScriptProcessor wirft), schließt er das Mikrofon ebenfalls nicht: das macht `raeumen`.
   Solange noch kein Ton ankommt, steht „Mikrofon startet …“ statt „Ich höre zu …“ – was man vorher sagt, hört niemand. */
let tonStand = { laeuft: false, gehoert: false };   /* laeuft = Ton kommt wirklich an, gehoert = lauter als Ruhe (für die Proben: WPPSprache.aufnahme) */
/* „Mikrofon startet …“ statt „Ich höre zu …“, bis wirklich zugehört wird; gibt das Ende der Anzeige zurück */
function startAnzeige() {
  const balken = balkenJetzt(), uhr = setTimeout(() => { if (balken && !balken.hidden) { balken.classList.add('wpp-sr-startet'); denkt('start', () => (balken.hidden ? null : balken), L('Mikrofon startet …', 'Microphone is starting …')); } }, 250);
  return () => { clearTimeout(uhr); if (balken) balken.classList.remove('wpp-sr-startet'); denkt('start', null, ''); };
}
function aufnehmenSicher(o = {}) {
  const st = tonStand = { laeuft: false, gehoert: false }, medien = navigator.mediaDevices, Ton = W.AudioContext || W.webkitAudioContext; let zu = false, offen = false, leer, strom = null, ton = null;
  const vorher = new Promise((gut) => { leer = () => gut({ audio: new Float32Array(0), rate: 16000, sek: 0 }); });
  const startet = startAnzeige();
  const raeumen = () => { strom?.getTracks().forEach((t) => t.stop()); ton?.close().catch(() => {}); };
  const kern = aufnehmen({ ...o, AC: Ton && function () { return (ton = new Ton()); },
    medien: medien && { getUserMedia: async (c) => { strom = await medien.getUserMedia(c); if (zu) { strom.getTracks().forEach((t) => t.stop()); throw new DOMException('beendet', 'AbortError'); } offen = true; return strom; } },
    beiPegel: (p) => { if (!st.laeuft) { st.laeuft = true; startet(); } if (p >= STILLE_SCHWELLE) st.gehoert = true; o.beiPegel?.(p); } });
  const fertig = Promise.race([kern.fertig, vorher]).finally(() => { startet(); st.laeuft = false; });
  kern.fertig.catch(() => { if (offen) raeumen(); });   /* nach einem frühen Stopp wartet niemand mehr darauf */
  return { fertig, stopp: () => { zu = true; if (offen) kern.stopp(); else leer(); } };
}
const mikro = (wo) => mikroErlaubnis({ wo, schluessel: WEITER, vorher: freigeben });
function whisperKlasse() {
  const e = E();
  const phase = { laedt: L('Modell lädt …', 'Model is loading …'), erkennt: L('Modell erkennt …', 'Model is recognising …') };
  return geraetErkennung({ stufe: e.stufe, aufnahme: aufnehmenSicher, beiPhase: (p) => denkt('diktat', balkenJetzt, phase[p] || '') });
}
let laufend = null;   /* die gerade hörende Erkennung (Sprachwahl am Mikrofon bricht sie ab) */
class WahlErkennung {
  constructor() { this.lang = kurzSprache(); this.continuous = false; this.interimResults = false; this.maxAlternatives = 1; this._i = null; this._geraet = false; }
  start() {
    if (this._i) throw new DOMException('Already started', 'InvalidStateError');
    const lang = zwinge ? this.lang : sprechSprache(this.lang), weg = hoert(lang);   /* Testfeld: seine eigene Sprache */
    if (!zwinge) benutzt(kuerzel(lang));
    if (weg !== 'fehlt') { this._los(lang, weg); return; }
    /* „Auf dem Gerät“ gewählt, kein Modell da: es geht kein Mikrofon auf, nur die Meldung. Ist gleich nach dem Start noch nicht nachgesehen, welche
       Modelle es gibt, wird darauf gewartet (sonst hieße es fälschlich „kein Modell“). */
    const platz = this._i = { stop() {}, abort() {} }; this._geraet = this._wartet = true; laufend = this;
    const zu = startAnzeige();
    Promise.race([nachgesehen, new Promise((gut) => setTimeout(gut, 8000))]).then(() => {
      zu(); if (this._i !== platz) return;   /* inzwischen gestoppt */
      this._i = null; this._geraet = this._wartet = false; if (laufend === this) laufend = null;
      const jetzt = hoert(lang); if (jetzt !== 'fehlt') { this._los(lang, jetzt); return; }
      this._vorbei('aborted'); ausweg(L('Für „Auf dem Gerät“ ist kein Modell geladen. Es wurde nichts aufgenommen. Lade in den Einstellungen unter „Spracherkennung“ ein Modell, oder wähle dort „Google“.', 'No model is loaded for “On the device”. Nothing was recorded. Load a model in the settings under “Speech recognition”, or choose “Google” there.'));
    });
  }
  _los(lang, weg) {
    const geraet = weg === 'geraet', I = geraet ? whisperKlasse() : Original;
    if (!I) { setTimeout(() => { this.onerror?.({ error: 'not-allowed' }); this.onend?.(); }); return; }
    const i = this._i = new I(); this._geraet = geraet; laufend = this;
    for (const k of ['lang', 'continuous', 'interimResults', 'maxAlternatives']) try { i[k] = this[k]; } catch { /* nur lesbar */ }
    try { i.lang = lang; } catch { /* nur lesbar */ }
    letzte = { weg, lang };
    for (const n of RUFE) i[n] = (ev) => {
      if (n === 'onend') { this._i = null; if (laufend === this) laufend = null; }
      if (typeof this[n] === 'function') this[n](ev);
      /* Whisper scheitert: nichts geht von selbst an Google, auch beim nächsten Diktat nicht (HS-WPP 23.12.2026) */
      if (n === 'onerror' && geraet && ev && ev.error === 'geraet') { meldung = L('Die Erkennung auf dem Gerät hat nicht geklappt. Es ging nichts an Google. Bitte noch einmal sprechen. Hilft das nicht: in den Einstellungen unter „Spracherkennung“ ein kleineres Modell oder „Google“ wählen.', 'Recognition on the device did not work. Nothing went to Google. Please speak again. If that does not help: choose a smaller model or “Google” in the settings under “Speech recognition”.'); malen(); ausweg(meldung); }
    };
    if (!geraet) { i.start(); return; }
    this._wartet = true;   /* Android fragt die Erlaubnis ab, das Mikrofon ist noch zu */
    (async () => { const darf = await mikro('diktat'); if (this._i !== i) return; this._wartet = false;   /* inzwischen gestoppt: nie mehr aufmachen */
      if (!darf) { this._i = null; this.onerror?.({ error: 'not-allowed' }); this.onend?.(); return; } i.start(); })();
  }
  /* Der Kern beendet eine Aufnahme nach 8 s ohne Text von selbst – Whisper liefert erst NACH dem Sprechen Text. Darum hört Whisper
     nur auf einen Tipp (Stopp/Mikrofon) und auf seine eigene Ruhe-Erkennung (1,4 s), nicht auf den Zeitgeber des Kerns. */
  stop() { if (!this._i) return; if (this._geraet && Date.now() - letzterTipp > 1500) return; if (this._wartet) return this._vorbei('no-speech'); this._i.stop(); }
  abort() { if (!this._i) return; if (this._wartet) return this._vorbei(''); this._i.abort(); }
  _vorbei(fehler) { this._i = null; this._wartet = false; if (laufend === this) laufend = null; if (fehler) this.onerror?.({ error: fehler }); this.onend?.(); }
}
if (Original || E().weg === 'geraet') W.SpeechRecognition = WahlErkennung;
function benutzt(k) { if (!kennt(k)) return; const e = E(); if (e.zuletzt[0] === k) return; e.zuletzt = [k, ...e.zuletzt.filter((x) => x !== k)].slice(0, 4); sichern(e); }
function sprechSetzen(k) { const e = E(); e.sprech = k; sichern(e); if (kennt(k)) benutzt(k); T.sprache = ''; T.karten = []; malen(); }

/* ---------- Sprache direkt am Mikrofon (Klaus 22.12.2026: „auch in verschiedenen Sprachen“) ----------
   Jeder Balken des Diktats (WFSprechen des Kerns) bekommt einen kleinen Chip „DE ▾“. Ein Tipp öffnet die Liste, zuletzt benutzte oben;
   die Wahl gilt ab sofort überall und für die laufende Aufnahme: das bisher falsch Verstandene fällt weg, die Aufnahme beginnt neu.
   Text in Arabisch, Persisch, Paschtu steht im Feld von rechts nach links (dir="auto", sobald Text da ist). */
let sprachListe = null;
function sprachListeZu() { if (sprachListe) { sprachListe.remove(); sprachListe = null; } }
document.addEventListener('pointerdown', (ev) => { if (sprachListe && !ev.target.closest?.('.wpp-sr-liste, .wpp-sr-lang')) sprachListeZu(); }, true);
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && sprachListe) { ev.stopPropagation(); sprachListeZu(); } }, true);
const folge = () => { const e = E(), d = dokSprache(), l = e.zuletzt.filter(kennt); return { zuletzt: l, dok: d, rest: [...VORN, ...SPRACHEN.map(([k]) => k)].filter((k, i, a) => a.indexOf(k) === i && !l.includes(k)) }; };
const sprechName = (k) => k === 'auto' ? fuelle(L('Automatisch ({0})', 'Automatic ({0})'), eigenName(kuerzel(kurzSprache()))) : k === 'dok' ? fuelle(L('wie das Dokument ({0})', 'like the document ({0})'), eigenName(dokSprache()) || '?') : eigenName(k);
function sprachListeAuf(chip, gewaehlt) {
  if (sprachListe) { sprachListeZu(); return; }
  const e = E(), f = folge(), l = sprachListe = document.createElement('div');
  l.className = 'wpp-sr-liste'; l.dataset.keinUe = ''; l.setAttribute('role', 'menu'); l.setAttribute('aria-label', L('Sprache beim Sprechen', 'Language when speaking'));
  const z = (k) => `<button type="button" role="menuitemradio" aria-checked="${e.sprech === k}" data-sp="${k}"${k.length === 2 ? ` lang="${k}"` : ''}>${esc(sprechName(k))}</button>`;
  l.innerHTML = (f.zuletzt.length ? `<small>${esc(L('Zuletzt benutzt', 'Recently used'))}</small>` + f.zuletzt.map(z).join('') + '<hr>' : '') + z('auto') + (f.dok ? z('dok') : '') + f.rest.map(z).join('');
  l.addEventListener('pointerdown', (ev) => ev.preventDefault());   /* das Feld behält den Fokus, die Tastatur bleibt */
  l.addEventListener('click', (ev) => { const b = ev.target.closest('[data-sp]'); if (!b) return; sprachListeZu(); gewaehlt(b.dataset.sp); });
  document.body.append(l);
  const c = chip.getBoundingClientRect(), h = l.offsetHeight, b = l.offsetWidth, oben2 = c.top - h - 4;
  l.style.top = Math.max(8, c.bottom + 4 + h <= innerHeight - 8 ? c.bottom + 4 : oben2) + 'px';
  l.style.left = Math.max(8, Math.min(innerWidth - b - 8, c.left)) + 'px';
}
if (W.WFSprechen && !W.WFSprechen.wppSprachwahl) {
  const vorher = W.WFSprechen.anhaengen;
  W.WFSprechen.wppSprachwahl = true;
  W.WFSprechen.anhaengen = (opt) => {
    let neu = false, h = null;
    const feld = opt.feld || null;
    opt.knopf?.addEventListener('click', () => { if (!zwinge) letzterKnopf = opt.knopf; }, true);   /* vor dem Start: für „Diesmal Google“ */
    h = vorher({ ...opt,
      /* Der Kern sagt beim ersten Mal „geht zur Erkennung an Google“ – das stimmt nur, wenn Google hört. */
      sprache: () => (hoert(sprechSprache()) !== 'google' && !zwinge ? kurzSprache() : (opt.sprache ? opt.sprache() : kurzSprache())),
      text: (t, fertig) => { if (neu) return; if (feld) { feld.dir = 'auto'; feld.dataset.wppDiktat = ''; } opt.text?.(t, fertig); } });
    if (!h || opt.ohneSprachwahl) return h;
    const chip = document.createElement('button'); chip.type = 'button'; chip.className = 'wpp-sr-lang'; chip.dataset.keinUe = '';
    const schreib = () => { const k = kuerzel(sprechSprache(kurzSprache())); chip.innerHTML = `${esc(k.toUpperCase())}<span aria-hidden="true"> ▾</span>`; const n = L('Sprache beim Sprechen', 'Language when speaking') + ': ' + eigenName(k); chip.title = n; chip.setAttribute('aria-label', n); };
    schreib(); h.balken.insertBefore(chip, h.balken.querySelector('.wfs-fertig'));
    new MutationObserver(() => { if (h.balken.hidden) sprachListeZu(); else schreib(); }).observe(h.balken, { attributes: true, attributeFilter: ['hidden'] });
    chip.addEventListener('pointerdown', (ev) => ev.preventDefault());
    chip.addEventListener('click', (ev) => { ev.stopPropagation(); sprachListeAuf(chip, (k) => {
      const lief = h.laeuft(); neu = lief; sprechSetzen(k); schreib();
      if (!lief) return;
      if (laufend) laufend.abort();
      let n = 0; const u = setInterval(() => { if (h.laeuft() && ++n < 40) return; clearInterval(u); neu = false; if (!h.laeuft()) opt.knopf.click(); }, 50); }); });
    return h;
  };
}
freigebenImHintergrund(document);

/* ---------- Diktat in Formularfeldern und Notizen (Klaus 22.12.2026: „überall zum Diktieren“) ----------
   Suche, Bildbeschreibung und Copilot haben ein eigenes Mikrofon. Für Textfelder im Dokument (Ausfüllen), „Inhalt“/„Bezeichnung“ eines Feldes und
   Notizen an Markierungen erscheint EIN kleiner Mikrofon-Knopf neben dem Feld, in dem gerade geschrieben wird. Gesprochenes kommt an die
   Schreibstelle; gespeichert wird auf dem Weg des Feldes selbst (input/change). Datum, E-Mail, Telefon: kein Diktat. */
const DIKTAT_FELDER = '#sc-ed .feld input, #sc-ed .feld textarea, #eigWert, #eigLabel, textarea.pm-notiztext';
let fm = null;   /* { host, knopf, h, feld, vor, nach, id } */
const istDiktatFeld = (e) => !!e?.matches?.(DIKTAT_FELDER) && (e.tagName === 'TEXTAREA' || e.type === 'text') && !e.readOnly && !e.disabled;
function feldLage() {
  if (!fm || fm.host.hidden) return; const f = fm.feld, r = f.getBoundingClientRect(), h = fm.host, an = fm.h?.laeuft();
  if (!f.isConnected && !an) { h.hidden = true; return; } if (!f.isConnected) return;
  const b = h.offsetWidth, ho = h.offsetHeight, rechts = getComputedStyle(f).direction !== 'rtl';
  let x = an ? r.left : rechts ? r.right + 4 : r.left - b - 4, y = an ? r.bottom + 4 : r.top + Math.min(0, (r.height - ho) / 2);
  if (!an && (x + b > innerWidth - 4 || x < 4)) { x = rechts ? r.right - b : r.left; y = r.top - ho - 4; if (y < 4) y = r.bottom + 4; }
  if (an && y + ho > (W.visualViewport?.height || innerHeight) - 4) y = r.top - ho - 4;
  h.style.left = Math.max(4, Math.min(innerWidth - b - 4, x)) + 'px'; h.style.top = Math.max(4, y) + 'px';
}
function feldJetzt() { if (fm.feld.isConnected || !fm.id) return fm.feld; const n = document.querySelector(`#sc-ed .feld[data-id="${CSS.escape(fm.id)}"] :is(input,textarea)`); if (n) fm.feld = n; return fm.feld; }
function feldMikro(f) {
  if (!W.WFSprechen || !(W.SpeechRecognition || W.webkitSpeechRecognition)) return;
  if (!fm) {
    const host = document.createElement('div'); host.className = 'wpp-sr-feld'; host.dataset.keinUe = ''; host.hidden = true;
    host.innerHTML = '<button type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button><i hidden></i>';
    document.body.append(host); fm = { host, knopf: host.firstChild, feld: f };
    host.addEventListener('pointerdown', (ev) => ev.preventDefault());   /* Feld behält Fokus und Tastatur */
    fm.knopf.addEventListener('click', () => { if (fm.h?.laeuft()) return; const x = feldJetzt(), v = x.value, a = x.selectionStart ?? v.length, b = x.selectionEnd ?? a;
      fm.vor = v.slice(0, a).replace(/(\S)$/, '$1 '); fm.nach = v.slice(b).replace(/^(?=[^\s.,;:!?])/, ' '); }, true);
    fm.h = W.WFSprechen.anhaengen({ knopf: fm.knopf, nach: host.lastChild, sprache: kurzSprache,
      text: (t, fertig) => { const x = feldJetzt(), nach = fm.nach === ' ' ? '' : fm.nach; if (!x.isConnected) return; x.value = fm.vor + t + nach; if (x.tagName === 'TEXTAREA' || !x.dir) x.dir = 'auto';
        try { x.setSelectionRange(fm.vor.length + t.length, fm.vor.length + t.length); } catch { /* ohne Schreibstelle */ }
        x.dispatchEvent(new Event('input', { bubbles: true })); if (fertig) x.dispatchEvent(new Event('change', { bubbles: true })); feldLage(); },
      meldung: (m) => W.__wfpdf?.dlg?.toast?.(m) });
    if (fm.h) new MutationObserver(() => feldLage()).observe(fm.h.balken, { attributes: true, attributeFilter: ['hidden'] });
  }
  if (!fm.h || fm.h.laeuft()) return;
  fm.feld = f; fm.id = f.closest('.feld')?.dataset.id || ''; const n = L('Hier sprechen statt tippen', 'Speak here instead of typing');
  fm.knopf.title = n; fm.knopf.setAttribute('aria-label', n); fm.host.hidden = false; feldLage();
}
document.addEventListener('focusin', (ev) => { if (istDiktatFeld(ev.target)) feldMikro(ev.target); });
document.addEventListener('focusout', () => setTimeout(() => { if (fm && !fm.h?.laeuft() && !istDiktatFeld(document.activeElement)) fm.host.hidden = true; }, 150));
for (const [z, n, o] of [[document, 'scroll', { capture: true, passive: true }], [W, 'resize', undefined], [document, 'input', { capture: true }]]) z.addEventListener(n, feldLage, o);

/* ---------- Kasten in den Einstellungen ---------- */
/* EIN Kasten, zwei Orte (HS-WPP 22.12.2026): in den Einstellungen und direkt im Copilot (⚙ › Mikrofon). Beide zeigen denselben Zustand und rufen
   dieselben Wege; eine Ansicht hält nur ihre Teile und was gerade aufgeklappt ist. */
const T = { frage: '', sprache: '', nr: 0, eigen: null, laeuft: '', karten: [] };
const ANSICHT = { einst: null, copilot: null };
let aktiv = null;   /* die Ansicht, in der zuletzt getippt wurde: dort stehen Fortschritt und Aufnahme-Balken */
const imBild = () => Object.values(ANSICHT).filter((v) => v && document.contains(v.element));
const tSprache = () => T.sprache || sprechSprache(kurzSprache());
const tSatz = () => (T.eigen != null ? T.eigen : probesatz(tSprache(), T.nr, 'kueche'));

function stufeZeile(x, knapp) {   /* knapp: im Copilot eine schlanke Zeile „Klein · 77 MB“ wie in der Familienakte */
  const e = E(), u = speicherUrteil(x, gb()), n = stufe4(x), jetzt = e.weg === 'geraet' && e.stufe === x;
  const marke = x === 'mittel' ? ` <em class="wpp-sr-marke">· ${L('empfohlen', 'recommended')}</em>` : u === 'knapp' || u === 'zu-wenig' ? ` <em class="wpp-sr-marke warn">· ${u === 'knapp' ? L('knapp', 'tight') : L('zu wenig Speicher', 'too little memory')}</em>` : '';
  const unter = laedt && laedt.stufe === x ? fuelle(L('wird geladen: {0} %', 'loading: {0} %'), Math.round(laedt.anteil * 100))
    : da[x] && ABLAGE.unter[x] ? (ab.von[x] ? fuelle(L('vorhanden (von {0} geladen) · {1} MB', 'available (loaded by {0}) · {1} MB'), ab.von[x], mb(platz[x])) : fuelle(L('vorhanden · {0} MB', 'available · {0} MB'), mb(platz[x])))
    : da[x] ? fuelle(L('geladen · belegt {0} MB', 'loaded · uses {0} MB'), mb(platz[x])) : knapp === true ? mb(ladeGroesse(x)) + ' ' + L('MB', 'MB') : fuelle(L('{0} · Download {1} MB', '{0} · download {1} MB'), MODELL[x], mb(ladeGroesse(x)));
  const weg = fuelle(L('{0} löschen', 'Delete {0}'), n);
  const knoepfe = laedt && laedt.stufe === x ? '' : da[x]
    ? (jetzt ? `<span class="wpp-sr-an">✓ ${L('in Gebrauch', 'in use')}</span>` : `<button type="button" class="pro-knopf" data-sr="nehmen" data-st="${x}">${L('Nehmen', 'Use')}</button>`)
      + `<button type="button" class="pro-knopf wpp-sr-muell" data-sr="loeschen" data-st="${x}" aria-label="${esc(weg)}" title="${esc(weg)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg></button>`
    : `<button type="button" class="pro-knopf" data-sr="laden" data-st="${x}" ${laedt ? 'disabled' : ''}>${L('Herunterladen', 'Download')}</button>`;
  const frage = T.frage !== x ? '' : `<div class="wpp-sr-frage" role="group" aria-label="${esc(n)}"><p>${esc(fuelle(L('{0} braucht {1} MB. Am besten liegt das Modell in einem Ordner „KI-Modelle“: Alle Apps benutzen es dann gemeinsam, und dieser App bleibt mehr Platz. Wird der Gerätespeicher sehr voll, kann sonst der Speicher dieser App geräumt werden, auch deine Dokumente darin.', '{0} needs {1} MB. The model is best kept in a folder “KI-Modelle”: all apps then share it, and this app keeps more space. If the device storage gets very full, this app’s storage may otherwise be cleared, including your documents in it.'), n, mb(ladeGroesse(x))))}</p>
    <span class="wpp-sr-knoepfe"><button type="button" class="pro-knopf" data-pro-haupt data-sr="frage-ablage" data-st="${x}">${L('Ablage wählen', 'Choose place')}</button><button type="button" class="pro-knopf" data-sr="frage-trotzdem" data-st="${x}">${L('In die App laden', 'Load into the app')}</button><button type="button" class="pro-knopf" data-sr="frage-nein">${L('Abbrechen', 'Cancel')}</button></span></div>`;
  return `<div class="wpp-sr-zeile" data-st="${x}"><span class="wpp-sr-name">${esc(n)}${marke}<small>${knapp === true ? '· ' : ''}${esc(unter)}</small></span><span class="wpp-sr-knoepfe">${frage ? '' : knoepfe}</span>${frage}</div>`;
}
function sprechHtml(e) {
  const d = dokSprache(), f = folge(), mehr = [...f.zuletzt, e.sprech].filter((k, i, a) => kennt(k) && !VORN.includes(k) && a.indexOf(k) === i);
  const wahl = ['auto', ...(d || e.sprech === 'dok' ? ['dok'] : []), ...VORN, ...mehr].map((k) => `<button type="button" class="pro-knopf" role="radio" aria-checked="${e.sprech === k}" data-sr="sprech" data-sp="${k}"${k === 'auto' || k === 'dok' ? '' : ` lang="${k}" dir="auto"`}>${esc(sprechName(k))}</button>`).join('');
  const rest = SPRACHEN.map(([k]) => k).filter((k) => !VORN.includes(k) && !mehr.includes(k));
  const weitere = rest.length ? `<select class="wpp-sr-mehr" data-sr-feld="sprech" aria-label="${esc(L('Weitere Sprachen', 'More languages'))}"><option value="">${esc(L('Weitere Sprachen', 'More languages'))} …</option>${rest.map((k) => `<option value="${k}" lang="${k}">${esc(eigenName(k))}</option>`).join('')}</select>` : '';
  const fehlt = Object.keys(e.paketFehlt).filter((k) => e.paketFehlt[k]);
  const paket = e.weg === 'android' && e.vorgabe && fehlt.length ? `<small class="wpp-sr-hin" data-sr-paket>${esc(fuelle(L('Android auf dem Gerät: Sprachpaket fehlt für {0} – dort erkennt Google.', 'Android on the device: language pack missing for {0} – Google recognises there.'), fehlt.map(sprachName).join(', ')))}</small>`
    : e.vorgabe && systemGeraet && e.androidStumm ? `<small class="wpp-sr-hin" data-sr-stumm>${esc(L('Androids Spracherkennung hat auf diesem Gerät nicht geantwortet, darum erkennt Google.', 'Android’s speech recognition did not respond on this device, so Google recognises.'))}</small>` : '';
  return `<div class="wpp-sr-sprechkopf">${L('Sprache beim Sprechen', 'Language when speaking')}</div><div class="wpp-sr-wahl wpp-sr-sprech" role="radiogroup" aria-label="${esc(L('Sprache beim Sprechen', 'Language when speaking'))}">${wahl}${weitere}</div>${paket}`;
}
/* Einmal gefragt (HS-WPP 22.12.2026): „Google“ steht gespeichert – oft nur, weil frühere Fassungen die Vorgabe mitgespeichert haben –, und das System kann
   Sprache selbst erkennen. Nichts wird von selbst umgestellt; ruhige Zeile im Kasten, bis hier eine Erkennung gewählt ist, danach nie wieder. */
const einmalFaellig = (e) => androidDa && systemGeraet && e.weg === 'google' && !e.vorgabe && !e.gefragt && !e.androidStumm;
const einmalHtml = (e) => !einmalFaellig(e) ? '' : `<div class="wpp-sr-frage" data-sr-einmal role="group" aria-label="${esc(L('Spracherkennung', 'Speech recognition'))}"><p>${esc(L('Dein Gerät kann Sprache selbst erkennen, ohne Internet.', 'Your device can recognise speech itself, without the internet.'))}</p>
    <span class="wpp-sr-knoepfe"><button type="button" class="pro-knopf" data-sr="einmal" data-weg="android">${L('Android nehmen', 'Use Android')}</button><button type="button" class="pro-knopf" data-sr="einmal" data-weg="google">${L('Bei Google bleiben', 'Stay with Google')}</button></span></div>`;
function obenHtml(V) {
  const e = E(), sp = sprechSprache(kurzSprache()), k = sp.split('-')[0], weg = e.jeSprache[k] === 'google' ? 'google' : 'geraet';
  const wahl = `<div class="wpp-sr-wahl" role="radiogroup" aria-label="${esc(L('Spracherkennung', 'Speech recognition'))}">
    <button type="button" class="pro-knopf" role="radio" aria-checked="${e.weg === 'google' || (e.weg === 'android' && !androidDa)}" data-sr="weg" data-weg="google">${GOOGLE()}</button>
    ${WEB ? '' : `<button type="button" class="pro-knopf" role="radio" aria-checked="${e.weg === 'android' && androidDa}" data-sr="weg" data-weg="android" ${androidGeht() ? '' : 'disabled'}>Android</button>`}
    <button type="button" class="pro-knopf" role="radio" aria-checked="${e.weg === 'geraet'}" data-sr="weg" data-weg="geraet" ${irgendeine() ? '' : 'disabled'}>${L('Auf dem Gerät', 'On the device')}</button></div>
    ${androidDa && !androidGeht() ? `<small class="wpp-sr-hin" data-sr-keindienst>${L('„Android“ geht hier nicht: Das Gerät hat keine eigene Spracherkennung, die antwortet.', '“Android” does not work here: the device has no speech recognition of its own that responds.')}</small>` : ''}
    ${irgendeine() ? '' : e.weg === 'geraet' && standDa ? `<small class="wpp-sr-hin" data-sr-keinmodell>${L('„Auf dem Gerät“ ist gewählt, aber kein Modell ist geladen. Bis dahin schreibt das Mikrofon nichts, und nichts geht an Google.', '“On the device” is chosen, but no model is loaded. Until then the microphone writes nothing, and nothing goes to Google.')}</small>` : `<small class="wpp-sr-hin">${L('„Auf dem Gerät“ wird wählbar, sobald eine Stufe geladen ist.', '“On the device” becomes available once a level is loaded.')}</small>`}`;
  const sprechen = einmalHtml(e) + sprechHtml(e);
  const spZeile = e.weg === 'geraet' ? `<div class="wpp-sr-zeile"><span class="wpp-sr-name">${esc(fuelle(L('Für {0}', 'For {0}'), sprachName(k)))}<small>${esc((weg === 'geraet' ? L('auf dem Gerät', 'on the device') : GOOGLE()) + (weg === 'geraet' && GOOGLE_VORZUG.has(k) ? ' · ' + L('Whisper erkennt diese Sprache schwach', 'Whisper recognises this language poorly') : ''))}</small></span><span class="wpp-sr-knoepfe"><button type="button" class="pro-knopf" data-sr="sprache">${L('Umschalten', 'Switch')}</button></span></div>` : '';
  const geraet = `<div class="wpp-sr-zeile"><span class="wpp-sr-name">${L('Dieses Gerät', 'This device')}<small>${esc(urteilText(speicherUrteil(e.stufe, gb()), gb()))}</small></span></div>`;
  const ablage = !nativ ? '' : `<div class="wpp-sr-zeile" data-sr-teil="ablage"><span class="wpp-sr-name">${L('Ablage', 'Storage place')}<small>${ab.gewaehlt ? esc(fuelle(L('„{0}“ auf {1}', '“{0}” on {1}'), WHISPER_ORDNER, ab.ort || '?')) : L('Speicher dieser App', 'This app’s storage')}</small></span><span class="wpp-sr-knoepfe"><button type="button" class="pro-knopf" data-sr="ablage" ${laedt ? 'disabled' : ''}>${ab.gewaehlt ? L('Ändern', 'Change') : L('Ablage wählen', 'Choose place')}</button></span></div>`
    + (ab.gewaehlt ? '' : `<p class="wpp-sr-hin">${L('Lege einen Ordner „KI-Modelle“ an und wähle ihn. Alle Apps wählen denselben.', 'Create a folder “KI-Modelle” and choose it. All apps choose the same one.')}</p>`)
    + (ab.gewaehlt ? `<p class="wpp-sr-hin">${esc(fuelle(L('Das Modell liegt in „{0}“ auf {1} und bleibt beim Deinstallieren erhalten. Löschen über den Mülleimer oder die Datei-App.', 'The model is in “{0}” on {1} and stays when the app is uninstalled. Delete it with the bin or the Files app.'), WHISPER_ORDNER, ab.ort || '?'))}</p>`
: '')
    + (!ab.gewaehlt && ab.bedeutung !== 'zu' ? '' : `<div class="wpp-sr-zeile" data-sr-teil="bedeutung"><span class="wpp-sr-name">${L('Bedeutungsmodell (Suche nach Bedeutung)', 'Meaning model (search by meaning)')}<small>${esc(ab.bedeutung === 'ja' ? fuelle(L('liegt in „{0}“', 'is in “{0}”'), BEDEUTUNG_ORDNER)
      : ab.bedeutung === 'zu' ? fuelle(L('„{0}“ ist gerade nicht erreichbar: Speicherkarte abgezogen oder Ordner nicht mehr freigegeben.', '“{0}” cannot be reached right now: memory card removed or folder no longer shared.'), BEDEUTUNG_ORDNER)
        : fuelle(L('nicht in der Ablage · {0} MB', 'not in the storage place · {0} MB'), mb(paketGroesse(paket('bedeutung')))))}</small></span>${ab.bedeutung === 'ja' ? '' : `<span class="wpp-sr-knoepfe"><button type="button" class="pro-knopf" data-sr="${ab.bedeutung === 'zu' ? 'bed-nachsehen' : 'bedeutung'}" ${laedt ? 'disabled' : ''}>${ab.bedeutung === 'zu' ? L('Nachsehen', 'Check again') : L('In die Ablage holen', 'Put into storage place')}</button></span>`}</div>`);
  /* Testfeld klein (HS-WPP nach Klaus' Fotos): eine Zeile „Erkennung testen ›“, das Testfeld selbst geht als Unterblatt auf */
  const testKnopf = `<div class="wpp-sr-zeile wpp-sr-testzeile"><button type="button" class="wpp-sr-testknopf" data-sr="test" aria-expanded="${V.offen}" aria-haspopup="dialog">${L('Erkennung testen', 'Test recognition')} <span aria-hidden="true">›</span></button></div>`;
  /* Modelle klein (HS-WPP): eine Zeile „Modelle auf dem Gerät ›“ mit kurzem Stand; Stufen, Ablage, Gerät stehen im Unterblatt */
  const geladen = STUFEN_FOLGE.filter((x) => da[x]).map((x) => stufe4(x));
  const stand = laedt ? fuelle(L('{0} wird geladen', '{0} is loading'), stufe4(laedt.stufe)) : geladen.length ? fuelle(L('{0} geladen', '{0} loaded'), geladen.join(', ')) : L('keins geladen', 'none loaded');
  const modellZeile = `<div class="wpp-sr-zeile wpp-sr-modellzeile"><button type="button" class="wpp-sr-testknopf" data-sr="modelle" aria-expanded="${V.modelle}" aria-haspopup="dialog">${L('Modelle auf dem Gerät', 'Models on the device')} <span aria-hidden="true">›</span></button><small class="wpp-sr-hin">${esc(stand)}</small></div>`;
  const modelle = `<div class="wpp-sr-modelle wpp-sr-blatt" role="dialog" aria-label="${esc(L('Modelle auf dem Gerät', 'Models on the device'))}" ${V.modelle ? '' : 'hidden'}><div class="wpp-sr-blattkopf"><button type="button" class="wpp-sr-rund" data-sr="modelle" aria-label="${esc(L('Zurück', 'Back'))}" title="${esc(L('Zurück', 'Back'))}">‹</button><b>${L('Modelle auf dem Gerät', 'Models on the device')}</b><button type="button" class="wpp-sr-rund" data-sr="alles-zu" aria-label="${esc(L('Schließen', 'Close'))}" title="${esc(L('Schließen', 'Close'))}">×</button></div>`
    + STUFEN_FOLGE.map((x) => stufeZeile(x)).join('') + ablage + spZeile + geraet + '</div>';
  /* Im Copilot steht alles gleich da, ohne ein weiteres Fenster: Stufen mit Herunterladen, Ablage, Sprache; das Testfeld klappt darunter auf */
  if (V.art === 'copilot') return wahl + einmalHtml(e) + (meldung ? `<p class="wpp-sr-meldung" role="status">${esc(meldung)}</p>` : '') + `<div class="wpp-sr-sprechkopf">${L('Modelle auf dem Gerät', 'Models on the device')}</div>` + STUFEN_FOLGE.map((x) => stufeZeile(x, true)).join('') + geraet + ablage + spZeile + sprechHtml(e) + testKnopf;
  return wahl + sprechen + modellZeile + modelle + (meldung ? `<p class="wpp-sr-meldung" role="status">${esc(meldung)}</p>` : '') + testKnopf;
}
/* Je Sprache und Stufe gemessen (22.12.2026, Rechner, dieselben Modelle int8 mit transformers.js 4.3.2): falsche Wörter je 100, je 40 Aufnahmen aus
   10 erfundenen Sätzen, gesprochen von KÜNSTLICHEN Stimmen (Piper, zwei je Sprache; Arabisch nur eine in zwei Güten), halb mit Rauschen.
   Echte Stimmen am Gerät sind nicht gemessen. Empfohlen ist die kleinste Stufe mit höchstens 10 falschen Wörtern je 100. */
const GEMESSEN = { de: { klein: 13, mittel: 7, gross: 2 }, en: { klein: 2, mittel: 2, gross: 2 }, ru: { klein: 21, mittel: 9, gross: 4 }, ar: { klein: 31, mittel: 19, gross: 6 } };
function empfehlungHtml(k, geladen) {
  const g = GEMESSEN[k]; if (!g) return '';
  const gut = STUFEN_FOLGE.find((x) => g[x] <= 10), zuKlein = geladen.length && STUFEN_FOLGE.indexOf(geladen.at(-1)) < STUFEN_FOLGE.indexOf(gut);
  return `<p class="wpp-sr-hin" data-sr-empfehlung="${gut}"><b>${esc(fuelle(zuKlein ? L('Für {0} besser {1}.', 'For {0} better {1}.') : L('Für {0} empfohlen: {1}.', 'Recommended for {0}: {1}.'), sprachName(k), 'Whisper ' + stufe4(gut)))}</b> ${esc(fuelle(L('Falsche Wörter je 100: {0}. Gemessen mit künstlichen Stimmen und erfundenen Sätzen.', 'Wrong words per 100: {0}. Measured with artificial voices and made-up sentences.'), STUFEN_FOLGE.map((x) => stufe4(x) + ' ' + g[x]).join(' · ')))}</p>`;
}
function testKopfHtml() {
  const sp = tSprache(), geladen = STUFEN_FOLGE.filter((x) => da[x]);
  const optionen = SPRACHEN.map(([k, c]) => `<option value="${c}" ${c === sp ? 'selected' : ''}>${esc(sprachName(k))}</option>`).join('');
  const los = T.laeuft ? `<button type="button" class="pro-knopf" disabled>${T.laeuft === 'google' ? L('Google hört zu …', 'Google is listening …') : T.laeuft === 'android' ? L('Android hört zu …', 'Android is listening …') : T.laeuft === 'hoert' ? L('Whisper hört zu …', 'Whisper is listening …') : L('Erkennt …', 'Recognising …')}</button>${T.laeuft === 'hoert' || T.laeuft === 'google' || T.laeuft === 'android' ? `<button type="button" class="pro-knopf" data-pro-haupt data-sr="stopp">${L('Fertig', 'Done')}</button>` : ''}`
    : `<button type="button" class="pro-knopf" data-sr="los" data-weg="google" ${Original ? '' : 'disabled'}>🎙 ${GOOGLE()}</button>${WEB ? '' : `<button type="button" class="pro-knopf" data-sr="los" data-weg="android" ${androidGeht() ? '' : `disabled title="${esc(androidDa ? L('„Android“ geht hier nicht: Das Gerät hat keine eigene Spracherkennung, die antwortet.', '“Android” does not work here: the device has no speech recognition of its own that responds.') : L('nur in der Android-App', 'only in the Android app'))}"`}>🎙 Android</button>`}<button type="button" class="pro-knopf" data-sr="los" data-weg="geraet" ${geladen.length ? '' : 'disabled'}>🎙 Whisper</button>`;
  return `<div class="wpp-sr-kopf"><select data-sr-feld="sprache" aria-label="${esc(L('Sprache des Satzes', 'Language of the sentence'))}">${optionen}</select>
    <button type="button" class="pro-knopf" aria-pressed="${T.eigen == null}" data-sr="satz" data-w="bsp">${L('Beispiel', 'Example')}</button><button type="button" class="pro-knopf" data-sr="satz" data-w="anders">${L('Anderer Satz', 'Other sentence')}</button><button type="button" class="pro-knopf" aria-pressed="${T.eigen != null}" data-sr="satz" data-w="eigen">${L('Eigener Satz', 'Own sentence')}</button></div>
    ${T.eigen != null ? `<textarea data-sr-feld="eigen" rows="2" dir="auto" aria-label="${esc(L('Eigener Satz', 'Own sentence'))}">${esc(T.eigen)}</textarea>` : `<p class="wpp-sr-satz" dir="auto">„${esc(tSatz())}“</p>`}
    <p class="wpp-sr-hin">${L('Tippe auf einen Knopf und sprich den Satz, dann auf „Fertig“. Danach dasselbe mit den anderen und vergleichen. Nichts läuft gleichzeitig.', 'Tap a button and speak the sentence, then “Done”. Then the same with the others and compare. Nothing runs at the same time.')}</p>
    <div class="wpp-sr-los">${los}</div>${empfehlungHtml(kuerzel(sp), geladen)}`;
}
function kartenHtml() {
  const geladen = STUFEN_FOLGE.filter((x) => da[x]);
  const system = androidDa ? ['google', 'android'] : ['google'];
  const folge = (E().weg === 'geraet' ? [...geladen, ...system] : [...system, ...geladen]);
  const zahl = (ms) => (ms / 1000).toFixed(1).replace('.', spr() === 'en' ? '.' : ',') + ' s';
  return folge.map((w) => { const r = T.karten.find((x) => x.weg === w) || { hinweis: L('noch nicht gesprochen', 'not spoken yet') };
    const name = w === 'google' ? GOOGLE() : w === 'android' ? 'Android' : 'Whisper · ' + stufe4(w);
    const zeilen = r.text == null ? `<p class="wpp-sr-leer">${esc(r.hinweis || '')}</p>` : `<p class="wpp-sr-text" dir="auto">${esc(r.text || '—')}</p>
      <dl><dt>${L('Dauer', 'Time')}</dt><dd>${r.ms != null ? zahl(r.ms) : '—'}</dd><dt>${L('Trefferquote', 'Match rate')}</dt><dd>${r.quote != null ? Math.round(r.quote * 100) + ' %' : '—'}</dd>
      ${r.kerne ? `<dt>${L('Kerne', 'Cores')}</dt><dd>${r.kerne}${r.kerne === 1 ? ' · ' + esc(L('mehr lässt das Gerät nicht zu', 'the device allows no more')) : ''}${r.hinten ? '' : ' · ' + esc(L('im Vordergrund', 'in the foreground'))}</dd>` : ''}
      <dt>${L('Platz', 'Storage')}</dt><dd>${w === 'google' || w === 'android' ? '—' : platz[w] ? mb(platz[w]) + ' MB' : '—'}</dd></dl>
      <button type="button" class="pro-knopf" data-sr="test-nehmen" data-weg="${w}">${w === 'google' ? L('Google nehmen', 'Use Google') : w === 'android' ? L('Android nehmen', 'Use Android') : L('Diese Stufe nehmen', 'Use this level')}</button>`;
    return `<article class="wpp-sr-karte" data-weg="${w}"><h4>${esc(name)}</h4>${zeilen}</article>`; }).join('')
    + `<p class="wpp-sr-hin">${L('Nur gemessene Werte. Dauer: vom Ende des Sprechens bis zum Text. Trefferquote: Anteil der Wörter des Satzes, die richtig ankamen. Platz: was die Stufe belegt.', 'Measured values only. Time: from the end of speaking to the text. Match rate: share of the sentence’s words that arrived correctly. Storage: what the level uses.')}</p>`;
}
function malen() {
  for (const V of imBild()) {
    V.oben.innerHTML = obenHtml(V);
    V.test.hidden = !V.offen;
    if (V.offen) { V.test.querySelector('[data-sr-teil="kopf"]').innerHTML = testKopfHtml(); V.karten.innerHTML = kartenHtml(); }
  }
}
function bauen(art) {
  if (!W.ProBedienung) return null;
  const erkl = WEB ? L0('Welche Erkennung schreibt, was du ins Mikrofon sprichst. Browser: die Spracherkennung deines Browsers. Sie braucht Netz, und der Ton geht an den Hersteller des Browsers (Chrome: Google, Safari: Apple). Auf dem Gerät: Ein Whisper-Modell rechnet in diesem Gerät, ohne Netz. Es wird einmal geladen und liegt im Speicher dieses Browsers. Whisper rechnet nach dem Sprechen, das dauert je nach Gerät Sekunden bis eine Minute.',
    'Which recognition writes what you say into the microphone. Browser: your browser’s speech recognition. It needs a network, and the audio goes to the browser’s maker (Chrome: Google, Safari: Apple). On the device: a Whisper model computes on this device, without a network. It is loaded once and is kept in this browser’s storage. Whisper computes after you speak; depending on the device this takes seconds up to a minute.') : L('Welche Erkennung schreibt, was du ins Mikrofon sprichst. Google: Androids Spracherkennung, der Ton geht dafür meist an Google und braucht Netz. Android: die Spracherkennung des Systems auf dem Gerät, ohne Netz; nur in der Android-App und nur, wenn das Gerät eine hat (ab Android 12). Auf dem Gerät: Ein Whisper-Modell rechnet in diesem Gerät, ohne Netz. Es wird einmal geladen. In den Arbeitsspeicher kommt es nur, wenn du sprichst; ist die App im Hintergrund, wird es freigegeben. Whisper rechnet nach dem Sprechen, das dauert je nach Gerät Sekunden bis eine Minute. Ruhe geht nicht an das Modell, weil Whisper sonst Sätze erfindet. Die Ablage (nur Android) ist ein Ordner, den alle Pro-Apps gemeinsam benutzen, damit jedes Modell nur einmal auf dem Gerät liegt.',
    'Which recognition writes what you say into the microphone. Google: Android’s speech recognition; the audio usually goes to Google and needs a network. Android: the system’s speech recognition on the device, without a network; only in the Android app and only if the device has one (from Android 12). On the device: a Whisper model computes on this device, without a network. It is loaded once. It only goes into memory while you speak and is released when the app is in the background. Whisper computes after you speak; depending on the device this takes seconds up to a minute. Silence is not sent to the model, because Whisper would otherwise invent sentences. The storage place (Android only) is a folder that all Pro apps share, so every model is on the device only once.');
  const k = W.ProBedienung.kasten('spracherkennung', L('Spracherkennung', 'Speech recognition'), { erklaerung: erkl });
  k.element.id = art === 'copilot' ? 'wppSpracheKi' : 'wppSprache'; k.element.dataset.keinUe = '';
  const oben = document.createElement('div'), test = document.createElement('div'); oben.className = 'wpp-sr-oben';
  test.className = 'wpp-sr-test'; test.hidden = true;
  test.setAttribute('role', art === 'copilot' ? 'group' : 'dialog'); test.setAttribute('aria-label', L('Erkennung testen', 'Test recognition'));
  test.innerHTML = (art === 'copilot' ? '' : `<div class="wpp-sr-blattkopf"><button type="button" class="wpp-sr-rund" data-sr="test" aria-label="${esc(L('Zurück', 'Back'))}" title="${esc(L('Zurück', 'Back'))}">‹</button><b>${L('Erkennung testen', 'Test recognition')}</b><button type="button" class="wpp-sr-rund" data-sr="alles-zu" aria-label="${esc(L('Schließen', 'Close'))}" title="${esc(L('Schließen', 'Close'))}">×</button></div>`)
    + '<div data-sr-teil="kopf"></div><div class="wpp-sr-hoer"></div><div class="wpp-sr-karten"></div>';
  const V = { art, lang: spr(), element: k.element, oben, test, hoerOrt: test.querySelector('.wpp-sr-hoer'), karten: test.querySelector('.wpp-sr-karten'), offen: false, modelle: false };
  k.rumpf.append(oben, test);
  k.element.addEventListener('click', (ev) => { const b = ev.target.closest('[data-sr]'); if (b && !b.disabled) { aktiv = V; tun(b.dataset.sr, b, V); } });
  k.element.addEventListener('change', (ev) => { const f = ev.target.dataset.srFeld; if (f === 'sprache') { T.sprache = ev.target.value; T.nr = 0; T.karten = []; malen(); } else if (f === 'sprech' && ev.target.value) sprechSetzen(ev.target.value); });
  k.element.addEventListener('input', (ev) => { if (ev.target.dataset.srFeld === 'eigen') T.eigen = ev.target.value; });
  return V;
}
function ansicht(art) {   // nach einem Sprachwechsel neu
  const V = ANSICHT[art]; if (V && V.lang === spr()) return V;
  const n = bauen(art); if (n && V) { n.offen = V.offen; n.modelle = V.modelle; } if (n && aktiv === V) aktiv = n;
  ANSICHT[art] = n || V; return ANSICHT[art];
}
let testNachStart = false;
function einsetzen() {
  const backup = document.getElementById('stSicherung');
  if (!backup || document.getElementById('wppSprache')) return;
  const V = ansicht('einst'); if (!V) return;
  if (testNachStart) { testNachStart = false; V.offen = true; }
  backup.parentElement.after(V.element);
  malen(); stand().then(malen, malen);
}
/** Derselbe Kasten im Copilot. Der Copilot zeichnet seine Tafel oft neu; der Kasten bleibt derselbe und wird nur wieder hineingelegt. */
function zeigeIn(host) {
  const V = ansicht('copilot'); if (!V || !host) return false;
  if (V.element.parentElement !== host) host.append(V.element);
  malen(); if (!V.geprueft) { V.geprueft = true; stand().then(malen, malen); }
  return true;
}

/* ---------- Testfeld ---------- */
let aufn = null, goo = null;
const karte = (weg, satz, k, r) => (!r.text ? { weg, hinweis: r.hinweis } : { weg, text: r.text, ms: r.ms, quote: trefferquote(satz, r.text, k).quote });
/** Google und Android über DENSELBEN Weg wie das Diktat der App (WFSprechen des Kerns mit der Erkennung von native-speech.js). In Mein Mixarium
 *  hörte eine eigene Erkennung im Testfeld am Tab S6 nie etwas. Die Aufnahme endet mit „Fertig“ oder – wie im Diktat – nach einer Pause. */
function systemEinmal(sprache, art) {
  const V = aktiv, hoerOrt = V.hoerOrt;
  return new Promise((gut) => {
    if (!W.WFSprechen) { gut({ hinweis: L('gibt es hier nicht', 'not available here') }); return; }
    const knopf = document.createElement('button'); knopf.type = 'button'; knopf.hidden = true; hoerOrt.append(knopf);
    const anker = document.createElement('div'); hoerOrt.append(anker);
    let letzte = 0, davor = 0, wert = '', fehler = '', fertig = false, angefangen = false;
    zwinge = art; testOhnePaket = testStumm = false;
    const h = W.WFSprechen.anhaengen({ ohneSprachwahl: true, knopf, nach: anker, sprache: () => sprache,
      text: (t, f) => { davor = letzte; letzte = Date.now(); wert = t; if (f) fertig = true; }, meldung: (m) => { fehler = m; } });
    if (!h) { zwinge = ''; knopf.remove(); anker.remove(); gut({ hinweis: L('gibt es hier nicht', 'not available here') }); return; }
    goo = h; knopf.click();
    const uhr = setInterval(() => { if (h.laeuft()) { angefangen = true; if (!imBlick(V)) h.stop(); return; } if (!angefangen && !fertig && !fehler) { angefangen = true; return; }
      clearInterval(uhr); zwinge = ''; goo = null;
      setTimeout(() => { h.balken.remove(); knopf.remove(); anker.remove(); gut(testOhnePaket ? { hinweis: fuelle(L('Für {0} fehlt Androids Sprachpaket auf dem Gerät.', 'Android’s on-device language pack for {0} is missing.'), sprachName(kuerzel(sprache))) }
        : testStumm ? { hinweis: L('Androids Spracherkennung antwortet nicht', 'Android’s speech recognition does not respond') }
        : wert ? { text: wert.trim(), ms: davor && letzte ? letzte - davor : null } : { hinweis: fehler || (art === 'android' ? L('Android hat nichts erkannt', 'Android recognised nothing') : L('Google hat nichts erkannt', 'Google recognised nothing')) }); }, 300); }, 250);
  });
}
/* Testfeld verlassen (‹, Zurück, Esc, Tipp daneben): was niemand mehr sieht, hört auch nicht weiter zu (WPP-B7, 22.12.2026). */
const imBlick = (V) => V.test.isConnected && V.test.getClientRects().length > 0;
async function testLos(w) {
  if (T.laeuft) return;
  const satz = tSatz(), sp = tSprache(), k = sp.split('-')[0], stufen = STUFEN_FOLGE.filter((y) => da[y]);
  if (!satz.trim()) { meldung = L('Bitte zuerst einen Satz eintragen.', 'Please enter a sentence first.'); malen(); return; }
  meldung = '';
  if (w === 'google' || w === 'android') {
    if (w === 'android' && !androidGeht()) return;
    T.laeuft = w; malen();
    const r = await systemEinmal(sp, w);
    T.karten = T.karten.filter((x) => x.weg !== w).concat(karte(w, satz, k, r)); T.laeuft = ''; malen(); return;
  }
  if (!stufen.length) return;
  if (!(await mikro('testfeld'))) { meldung = L('Ohne Mikrofon-Erlaubnis geht es nicht.', 'It does not work without microphone permission.'); malen(); return; }
  if (T.laeuft) return;   /* Doppeltipp während der Erlaubnis-Abfrage: nur eine Aufnahme, sonst blieb die erste bis zu 60 s an */
  T.laeuft = 'hoert'; malen();
  aufn = aufnehmenSicher({ maxSek: 60, stilleEnde: Infinity });   /* hört bis „Fertig“ (Luft holen beendet nichts) */
  const V = aktiv, hier = aufn, wache = setInterval(() => { if (!imBlick(V)) hier.stopp(); }, 250);
  let ton;
  try { ton = await aufn.fertig; } catch (e) { T.laeuft = ''; aufn = null; meldung = L('Mikrofon ging nicht', 'Microphone did not work') + ': ' + String((e && e.message) || e).slice(0, 80); malen(); return; } finally { clearInterval(wache); }
  aufn = null; T.laeuft = 'rechnet'; malen();
  const ort = () => V.test.querySelector('.wpp-sr-los');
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
  const host = document.createElement('div'); (aktiv || imBild()[0]).oben.after(host);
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
async function stufeHolen(x, trotzdem = false) {
  if (laedt || !STUFEN[x]) return;
  const u = speicherUrteil(x, gb()), n = stufe4(x);
  /* Große Modelle im App-Speicher machen es wahrscheinlicher, dass die WebView ihn bei vollem Gerät räumt – samt Dokumenten (docs/SICHERUNG-UND-HINTERGRUND.md) */
  if (nativ && !ab.gewaehlt && x !== 'klein' && !trotzdem) { T.frage = x; malen(); return; }
  const frage = fuelle(ab.gewaehlt ? L('{0} laden? Lädt {1} MB von Hugging Face ({2}) in den gewählten Ordner, falls die Stufe dort noch fehlt. Das geschieht einmal; danach geht es ohne Netz.', 'Load {0}? Downloads {1} MB from Hugging Face ({2}) into the chosen folder if the level is not there yet. This happens once; afterwards it works without a network.')
    : L('{0} laden? Lädt {1} MB von Hugging Face ({2}) in den Speicher dieser App. Das geschieht einmal; danach geht es ohne Netz.', 'Load {0}? Downloads {1} MB from Hugging Face ({2}) into this app’s storage. This happens once; afterwards it works without a network.'), n, mb(ladeGroesse(x)), MODELL[x])
    + '\n\n' + urteilText(u, gb()) + (u === 'zu-wenig' ? ' · ' + L('Die Erkennung kann scheitern.', 'Recognition may fail.') : '');
  if (!W.confirm(frage)) return;
  laedt = { stufe: x, anteil: 0 }; meldung = ''; malen();
  const zeile = (a) => { laedt.anteil = a; for (const el of document.querySelectorAll(`:is(#wppSprache,#wppSpracheKi) .wpp-sr-zeile[data-st="${x}"] small`)) el.textContent = fuelle(L('wird geladen: {0} %', 'loading: {0} %'), Math.round(a * 100)); };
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
    meldung = f && f.name === 'PinFehler' ? L('Die geladene Datei stimmt nicht mit der Prüfsumme überein und wurde gelöscht.', 'The downloaded file does not match the checksum and was deleted.') : L('Laden hat nicht geklappt. Deine Wahl bleibt, wie sie war.', 'Loading failed. Your choice stays as it was.');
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
function tun(a, b, V) {
  const e = E();
  if (a === 'sprech') sprechSetzen(b.dataset.sp);
  else if (a === 'einmal') { e.gefragt = true; if (b.dataset.weg === 'android') { e.weg = 'android'; e.paketFehlt = {}; delete e.androidStumm; } sichern(e); malen(); }
  else if (a === 'weg') { if (b.dataset.weg === 'geraet' && !irgendeine()) return; if (b.dataset.weg === 'android' && !androidGeht()) return; if (b.dataset.weg === 'android') { e.paketFehlt = {}; delete e.androidStumm; } e.weg = b.dataset.weg; e.vorgabe = false; e.gefragt = true; if (e.weg === 'geraet' && !da[e.stufe]) e.stufe = STUFEN_FOLGE.find((x) => da[x]); sichern(e); malen(); }
  else if (a === 'nehmen' || a === 'test-nehmen') { const w = a === 'nehmen' ? b.dataset.st : b.dataset.weg; e.vorgabe = false; e.gefragt = true; if (w === 'google') e.weg = 'google'; else if (w === 'android') { e.weg = 'android'; e.paketFehlt = {}; delete e.androidStumm; } else { e.weg = 'geraet'; e.stufe = w; } sichern(e);
    meldung = w === 'google' ? L('Spracherkennung: Google', 'Speech recognition: Google') : w === 'android' ? L('Spracherkennung: Android', 'Speech recognition: Android') : fuelle(L('Spracherkennung: {0} auf dem Gerät', 'Speech recognition: {0} on the device'), stufe4(w)); malen(); }
  else if (a === 'laden') stufeHolen(b.dataset.st);
  else if (a === 'frage-nein') { T.frage = ''; malen(); }
  else if (a === 'frage-trotzdem') { T.frage = ''; malen(); stufeHolen(b.dataset.st, true); }
  else if (a === 'frage-ablage') { const x = b.dataset.st; if (nativ && !laedt) ablageWaehlen().then(() => { if (!ab.gewaehlt) return; T.frage = ''; malen(); if (!da[x]) stufeHolen(x); }); }   /* abgebrochen: die Frage bleibt stehen */
  else if (a === 'loeschen') stufeWeg(b.dataset.st);
  else if (a === 'sprache') { const sp = sprechSprache(kurzSprache()), k = kuerzel(sp); e.jeSprache[k] = e.jeSprache[k] === 'google' ? 'geraet' : 'google'; sichern(e); malen(); }
  else if (a === 'ablage') { if (nativ && !laedt) ablageWaehlen(); }
  else if (a === 'bed-nachsehen') { void bedeutungAnschliessen().then(async (wo) => { await stand(); meldung = wo === 'zu' ? L('Immer noch nicht erreichbar.', 'Still not reachable.') : ''; malen(); }); }
  else if (a === 'bedeutung') { if (nativ && !laedt) bedeutungInAblage().then(async (r) => { await stand(); meldung = r === 'nichts' ? '' : L('Das Bedeutungsmodell liegt jetzt in der Ablage.', 'The meaning model is now in the storage place.'); malen(); },
    (f) => { meldung = f && f.name === 'PinFehler' ? L('Die geladene Datei stimmt nicht mit der Prüfsumme überein und wurde gelöscht.', 'The downloaded file does not match the checksum and was deleted.') : L('Laden hat nicht geklappt.', 'Loading failed.'); malen(); }); }
  else if (a === 'test') { V.offen = !V.offen; malen(); if (V.offen && V.art === 'copilot') V.test.scrollIntoView({ block: 'nearest' }); }
  else if (a === 'alles-zu') {   // × im Unterblatt: überall gleich – Blatt zu, Aufnahme aus, Einstellungen zu (‹ geht zurück in die Liste)
    if (aufn) aufn.stopp(); if (goo) goo.stop(); V.offen = false; V.modelle = false; malen(); document.querySelector('.dlg.wpp-einst .wpp-es-zu')?.click(); }
  else if (a === 'modelle') { V.modelle = !V.modelle; malen(); }
  else if (a === 'satz') { const w = b.dataset.w; if (w === 'bsp') { T.eigen = null; T.nr = 0; } else if (w === 'anders') { T.eigen = null; T.nr++; } else if (T.eigen == null) T.eigen = '';
    T.karten = []; malen(); if (w === 'eigen') V.test.querySelector('[data-sr-feld="eigen"]')?.focus(); }
  else if (a === 'los') testLos(b.dataset.weg);
  else if (a === 'stopp') { if (aufn) aufn.stopp(); if (goo) goo.stop(); }
}

/* ---------- Start ---------- */
const STIL = `
:is(#wppSprache,#wppSpracheKi) .wpp-sr-wahl{display:flex;flex-wrap:wrap;gap:6px}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-wahl [aria-checked="true"],:is(#wppSprache,#wppSpracheKi) [aria-pressed="true"]{border-color:var(--pro-akzent);box-shadow:inset 0 0 0 1px var(--pro-akzent);font-weight:600}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-zeile{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:6px 0;border-top:1px solid var(--pro-linie);min-width:0}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-name{flex:1 1 12em;min-width:0;overflow-wrap:anywhere}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-name small{display:block;color:var(--pro-leise);font-size:.85em}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-marke{font-style:normal;color:var(--pro-leise);font-size:.88em}:is(#wppSprache,#wppSpracheKi) .wpp-sr-marke.warn{color:var(--pro-warn)}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-knoepfe{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-an{font-size:.9em;color:var(--pro-gut)}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-muell svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-hin,:is(#wppSprache,#wppSpracheKi) .wpp-sr-leer{margin:4px 0;color:var(--pro-leise);font-size:.86em;overflow-wrap:anywhere}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-meldung{margin:6px 0;font-size:.9em;overflow-wrap:anywhere}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-test{border-top:1px solid var(--pro-linie);padding-top:8px;min-width:0}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-sprechkopf{margin:8px 0 4px;font-size:.88em;font-weight:600}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-modellzeile{border-top:0}:is(#wppSprache,#wppSpracheKi) .wpp-sr-modellzeile small{flex:1 1 auto;text-align:end}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-testknopf{display:inline-flex;align-items:center;gap:6px;min-height:28px;border:0;background:none;color:var(--pro-akzent);font:inherit;font-weight:600;padding:0;cursor:pointer}
#wppSprache .wpp-sr-test:not([hidden]),#wppSprache .wpp-sr-blatt:not([hidden]){position:fixed;z-index:75;inset:0;margin:0;background:var(--pro-flaeche,#fff);overflow:auto;padding:0 12px 16px;border:0;box-sizing:border-box}
@media (min-width:601px){#wppSprache .wpp-sr-test:not([hidden]),#wppSprache .wpp-sr-blatt:not([hidden]){inset:5vh auto auto 50%;transform:translateX(-50%);width:min(40rem,calc(100vw - 2rem));max-height:90vh;border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.3)}}
#wppSprache .wpp-sr-blattkopf{position:sticky;top:0;z-index:1;display:flex;align-items:center;gap:6px;padding:8px 0;background:var(--pro-flaeche,#fff);border-bottom:1px solid var(--pro-linie);margin:0 0 8px}
#wppSprache .wpp-sr-blattkopf b{flex:1;min-width:0;font-size:1rem}
#wppSprache .wpp-sr-rund{flex:none;width:28px;height:28px;padding:0;border:1px solid var(--pro-linie);border-radius:50%;background:var(--pro-flaeche,#fff);color:var(--pro-tinte);font-size:16px;line-height:1;cursor:pointer}
[dir="rtl"] #wppSprache .wpp-sr-blattkopf .wpp-sr-rund:first-child{transform:scaleX(-1)}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-kopf,:is(#wppSprache,#wppSpracheKi) .wpp-sr-los{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-kopf select,:is(#wppSprache,#wppSpracheKi) textarea{font:inherit;max-width:100%;min-height:30px;box-sizing:border-box;border:1px solid var(--pro-linie);border-radius:6px;background:var(--pro-flaeche);color:var(--pro-tinte)}
:is(#wppSprache,#wppSpracheKi) textarea{width:100%}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-satz{margin:6px 0;overflow-wrap:anywhere}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-karten{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,15em),1fr));gap:8px;margin-top:8px}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-karte{border:1px solid var(--pro-linie);border-radius:8px;padding:8px 10px;min-width:0}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-karte h4{margin:0 0 4px;font-size:.95rem}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-text{margin:0 0 6px;overflow-wrap:anywhere}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-karte dl{display:grid;grid-template-columns:auto 1fr;gap:2px 8px;margin:0 0 6px;font-size:.86em}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-karte dt{color:var(--pro-leise)}:is(#wppSprache,#wppSpracheKi) .wpp-sr-karte dd{margin:0;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-karten > .wpp-sr-hin{grid-column:1/-1}
[data-wfs].wpp-sr-startet .wfs-status{display:none}
.wpp-denkt{display:inline-flex;align-items:center;gap:8px;font-size:.88em;color:var(--pro-tinte,inherit);min-width:0}
.wpp-denkt span{font-variant-numeric:tabular-nums}
.wpp-punkte{position:relative;flex:none;width:18px;height:18px;animation:wpp-denkt-drehen 1.1s linear infinite}
.wpp-punkte b{position:absolute;width:5px;height:5px;border-radius:50%;background:var(--pro-akzent,#2f5fa8);left:6.5px;top:0}
.wpp-punkte b:nth-child(2){transform:rotate(120deg);transform-origin:2.5px 9px;opacity:.75}
.wpp-punkte b:nth-child(3){transform:rotate(240deg);transform-origin:2.5px 9px;opacity:.5}
#wppSpracheKi{border:0;padding:0;margin:0;background:transparent}
#wppSpracheKi .pro-kasten-kopf>h3{font-size:.9375rem}
#wppSpracheKi .pro-knopf{min-height:1.75rem;font-size:.8125rem;padding:0 .625rem}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-frage{flex:1 0 100%;padding:6px 8px;border-radius:8px;background:var(--pro-flaeche2);font-size:.86em}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-frage p{margin:0 0 6px;overflow-wrap:anywhere}
#wppSpracheKi .wpp-sr-zeile{padding:3px 0;min-height:2.25rem}
#wppSpracheKi .wpp-sr-zeile[data-st] small{display:inline;margin-inline-start:.375rem}
#wppSpracheKi .wpp-sr-wahl .pro-knopf{min-height:1.5rem;border-radius:999px}
:is(#wppSprache,#wppSpracheKi) .wpp-sr-mehr{font:inherit;font-size:.75rem;height:1.5rem;max-width:11rem;border:1px solid var(--pro-linie);border-radius:999px;background:var(--pro-flaeche);color:var(--pro-tinte);padding:0 .5rem}
.wpp-sr-lang{flex:none;height:24px;min-width:24px;padding:0 6px;border:1px solid rgba(224,35,27,.35);border-radius:12px;background:#fff;color:#8c120c;font:600 .75rem/1 system-ui,sans-serif;cursor:pointer;white-space:nowrap}
.wpp-sr-liste{position:fixed;z-index:2147483000;box-sizing:border-box;min-width:11rem;max-width:calc(100vw - 16px);max-height:min(20rem,calc(100vh - 16px));overflow:auto;display:flex;flex-direction:column;padding:4px;border:1px solid var(--pro-linie);border-radius:10px;background:var(--pro-flaeche,#fff);color:var(--pro-tinte,#1d2127);box-shadow:0 8px 28px rgba(0,0,0,.25)}
.wpp-sr-liste button{flex:none;min-height:32px;padding:0 10px;border:0;border-radius:6px;background:transparent;color:inherit;font:inherit;font-size:.875rem;text-align:start;cursor:pointer}
.wpp-sr-liste button[aria-checked="true"]{font-weight:700}.wpp-sr-liste button[aria-checked="true"]::after{content:' ✓'}
.wpp-sr-liste button:hover{background:var(--pro-flaeche2)}
.wpp-sr-liste small{padding:4px 10px 2px;color:var(--pro-leise)}.wpp-sr-liste hr{flex:none;width:100%;margin:4px 0;border:0;border-top:1px solid var(--pro-linie)}
[data-wpp-diktat]:placeholder-shown{direction:inherit}
.wpp-sr-feld{position:fixed;z-index:70;max-width:min(20rem,calc(100vw - 8px))}
.wpp-sr-feld[hidden]{display:none}
.wpp-sr-feld>button{display:grid;place-items:center;width:28px;height:28px;padding:0;border:1px solid var(--pro-linie);border-radius:50%;background:var(--pro-flaeche,#fff);color:#b3170f;box-shadow:0 1px 4px rgba(0,0,0,.18);cursor:pointer}
.wpp-sr-feld>button.hoert{display:none}
.wpp-sr-feld svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}
.wpp-sr-feld .wfs-balken{margin:0;width:min(20rem,calc(100vw - 8px));background:#fff5f4;box-shadow:0 4px 16px rgba(0,0,0,.2)}
@keyframes wpp-denkt-drehen{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.wpp-punkte{animation-duration:3s}}`;
const stil = document.createElement('style'); stil.dataset.wppSprache = ''; stil.textContent = STIL; document.head.append(stil);
new MutationObserver(einsetzen).observe(document.documentElement, { childList: true, subtree: true });
stand().catch(() => {}).then(() => { standDa = true; fertigNachgesehen(); malen(); });
/* Nach einem Neustart während der Mikrofon-Frage (Android baut die App dabei manchmal neu auf): Testfeld wieder öffnen. */
const weiter = weiterNachStart({ schluessel: WEITER });
if (weiter && weiter.wo === 'testfeld') { testNachStart = true; setTimeout(() => document.getElementById('btnEinst')?.click(), 800); }
W.WPPSprache = Object.freeze({ bedeutungWo: () => ab.bedeutung, bedeutungNachsehen: bedeutungAnschliessen, stand, einsetzen, E, nativ: !!nativ, bereit, Original: !!Original, ABLAGE, sprechSprache, letzte: () => letzte, aufnahme: () => ({ ...tonStand }),
  zeigeIn, setzen: sprechSetzen, gewaehlt: () => { const e = E(); return e.weg === 'android' && !androidDa ? 'google' : e.weg; } });

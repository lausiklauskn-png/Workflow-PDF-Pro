#!/usr/bin/env node
// Gegenprobe Spracherkennung (Wahl „Android“, Klaus 09.12.2026): je Fall wird die Korrektur in einer Wegwerf-Kopie zurückgenommen;
// tools/native/test-sprache.mjs muss dann rot werden. Braucht WFP_CHROMIUM wie die Probe. NUR_FALL=<Teil des Titels>, FALL_TEIL=2/4 (jeder vierte Fall, zum Aufteilen).
import { grundVon } from './gp-grund.mjs';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const faelle = [
  ['Kontrolle (ohne Fehler)', 'native/native-sprache.mjs', 'const W = window;', 'const W = window;'],
  ['Mikrofon gibt die Art nicht weiter', 'native/native-speech.js', "this.art=window.WFPSprachArt?.(this.lang)||'google';", "this.art='google';"],
  ['Wahl „Android“ wirkt nicht', 'native/native-sprache.mjs', "androidDa && e.weg === 'android' && !ersatzFuer(e, lang || sprechSprache()) ? 'android' : 'google'; };", "'google'; };"],
  /* „Sprache beim Sprechen“ (HS-WPP 21.12.2026) */
  ['Gewählte Sprache geht nicht an die Erkennung', 'native/native-sprache.mjs', '    try { i.lang = lang; } catch { /* nur lesbar */ }\n', ''],
  ['„Sprache beim Sprechen“ wird vergessen', 'native/native-sprache.mjs', "  if (e.sprech !== 'auto' && e.sprech !== 'dok' && !kennt(e.sprech)) e.sprech = 'auto';", "  e.sprech = 'auto';"],
  ['„Automatisch“ nimmt nicht die Sprache der App', 'native/native-sprache.mjs', "return e.sprech === 'auto' ? (vorgabe || kurzSprache()) : code(e.sprech);", "return e.sprech === 'auto' ? 'en-US' : code(e.sprech);"],
  ['Fehlendes Sprachpaket: kein Rückfall auf Google', 'native/native-speech.js', "if(event.error==='language-unavailable'&&rec.art==='android'&&!rec.zweit){", 'if(false){'],
  ['Fehlendes Sprachpaket wird nicht gemerkt', 'native/native-sprache.mjs', ' && !ersatzFuer(e, lang || sprechSprache())', ''],
  ['Java meldet fehlendes Sprachpaket nicht', 'android/app/src/main/java/de/familyprojekt/workflowpdf/pro/ProSpeechPlugin.java', 'case 12:case 13:return "language-unavailable";', ''],
  /* „Android“ schweigt (Abnahme API 31, 23.12.2026), Java-Teil */
  ['Java wartet ewig auf die stumme Erkennung', 'android/app/src/main/java/de/familyprojekt/workflowpdf/pro/ProSpeechPlugin.java', 'if(Objects.equals(active,id)&&!antwortet[0])schweigt(id);', ''],
  ['Java nimmt einen Dienst, den es nicht gibt', 'android/app/src/main/java/de/familyprojekt/workflowpdf/pro/ProSpeechPlugin.java', '&&dienstVorhanden();', ';'],
  ['Java: „nur auf dem Gerät“ nimmt doch den Standarddienst', 'android/app/src/main/java/de/familyprojekt/workflowpdf/pro/ProSpeechPlugin.java', '        if(ohneDienst(call,id))return;\n', ''],
  ['Java fragt nach dem Mikrofon, obwohl es den Dienst nicht gibt', 'android/app/src/main/java/de/familyprojekt/workflowpdf/pro/ProSpeechPlugin.java', 'if(!cancelled.contains(id)&&ohneDienst(call,id))return;', ''],
  ['Java nennt die stumme Erkennung weiter als vorhanden', 'android/app/src/main/java/de/familyprojekt/workflowpdf/pro/ProSpeechPlugin.java', '!geraetStumm&&aufDemGeraet()', 'aufDemGeraet()'],
  ['Testfeld und Modelle kein Unterblatt', 'native/native-sprache.mjs', '#wppSprache .wpp-sr-test:not([hidden]),#wppSprache .wpp-sr-blatt:not([hidden]){position:fixed;', '#wppSprache .wpp-sr-test:not([hidden]),#wppSprache .wpp-sr-blatt:not([hidden]){position:static;'],
  ['Modelle stehen offen in der Liste', 'native/native-sprache.mjs', "aria-label=\"${esc(L('Modelle auf dem Gerät', 'Models on the device'))}\" ${V.modelle ? '' : 'hidden'}>", "aria-label=\"${esc(L('Modelle auf dem Gerät', 'Models on the device'))}\">"],
  ['„Android“ auch ohne Android-App wählbar', 'native/native-sprache.mjs', `data-weg="android" \${androidGeht() ? '' : 'disabled'}`, 'data-weg="android"'],
  /* Stopp, bevor das Mikrofon offen ist (WPP-B7, 22.12.2026) */
  ['Diktat: Stopp vor dem Öffnen verschluckt, Mikrofon bleibt an', 'native/native-sprache.mjs', 'aufnahme: aufnehmenSicher, ', ''],
  ['Testfeld: „Fertig“ vor dem Öffnen verschluckt', 'native/native-sprache.mjs', 'aufn = aufnehmenSicher({ maxSek: 60,', 'aufn = aufnehmen({ maxSek: 60,'],
  ['Spät geöffnetes Mikrofon wird nicht geschlossen', 'native/native-sprache.mjs', 'if (zu) { strom.getTracks().forEach((t) => t.stop());', 'if (zu) {'],
  ['Stopp in der Erlaubnis-Abfrage verschluckt', 'native/native-sprache.mjs', "if (this._wartet) return this._vorbei('no-speech'); ", ''],
  ['Nach dem Stopp in der Abfrage geht das Mikrofon doch auf', 'native/native-sprache.mjs', 'if (this._i !== i) return; this._wartet = false;', 'this._wartet = false;'],
  ['Sprachwechsel in der Abfrage lässt die alte Aufnahme laufen', 'native/native-sprache.mjs', "if (this._wartet) return this._vorbei(''); ", ''],
  ['„Ich höre zu“, obwohl das Mikrofon noch zu ist', 'native/native-sprache.mjs', '[data-wfs].wpp-sr-startet .wfs-status{display:none}', ''],
  /* Drei Fälle aus Private Brain Pro und was beim Nachstellen dazukam (WPP-B7, 22.12.2026) */
  ['Fehler nach dem Öffnen: Mikrofon bleibt an', 'native/native-sprache.mjs', 'if (offen) raeumen(); });', '});'],
  ['Fehler nach dem Öffnen: Tonweg bleibt offen', 'native/native-sprache.mjs', ' ton?.close().catch(() => {});', ''],
  ['„Android“: nach dem Stopp hört Google weiter zu', 'native/native-speech.js', '||rec.aus)', ')'],
  ['Testfeld: Doppeltipp öffnet zwei Mikrofone', 'native/native-sprache.mjs', '  if (T.laeuft) return;   /* Doppeltipp', '  /* Doppeltipp'],
  ['Testfeld verlassen: Whisper hört weiter zu', 'native/native-sprache.mjs', 'if (!imBlick(V)) hier.stopp();', ''],
  ['Testfeld verlassen: Android hört weiter zu', 'native/native-sprache.mjs', ' if (!imBlick(V)) h.stop();', ''],
  ['Mikrofon an aufnehmenSicher vorbei', 'native/native-sprache.mjs', 'const W = window;', 'const W = window; const eigenesMikro = () => navigator.mediaDevices.getUserMedia({ audio: true });'],
  /* Klaus 22.12.2026: Sprache am Mikrofon, Testfeld „Android“, Felder und Notizen */
  ['Mikrofon ohne Sprachwahl', 'native/native-sprache.mjs', "h.balken.insertBefore(chip, h.balken.querySelector('.wfs-fertig'));", ''],
  ['Neue Sprache: alte Aufnahme läuft weiter', 'native/native-sprache.mjs', '      if (laufend) laufend.abort();\n', ''],
  ['Falsch Gehörtes wird beim Sprachwechsel abgeschickt', 'native/native-sprache.mjs', 'text: (t, fertig) => { if (neu) return; ', 'text: (t, fertig) => { '],
  ['Zuletzt benutzte Sprachen nicht gemerkt', 'native/native-sprache.mjs', 'function benutzt(k) { if (!kennt(k)) return;', 'function benutzt(k) { return;'],
  ['Arabisch von links nach rechts', 'native/native-sprache.mjs', "feld.dir = 'auto'; feld.dataset", "feld.dir = 'ltr'; feld.dataset"],
  ['Nur vier Sprachen', 'native/native-sprache.mjs', 'const rest = SPRACHEN.map(([k]) => k).filter(', 'const rest = [].filter('],
  ['Testfeld „Android“ nimmt Google', 'native/native-sprache.mjs', '    zwinge = art; testOhnePaket', "    zwinge = 'google'; testOhnePaket"],
  ['Testfeld „Android“ zeigt Googles Text', 'native/native-sprache.mjs', 'testOhnePaket = true; ev.preventDefault(); return;', 'return;'],
  ['Formularfeld ohne Mikrofon', 'native/native-sprache.mjs', "'#sc-ed .feld input, #sc-ed .feld textarea, #eigWert, #eigLabel, textarea.pm-notiztext'", "'textarea.pm-notiztext'"],
  ['Diktat im Feld überschreibt den Rest', 'native/native-sprache.mjs', 'x.value = fm.vor + t + nach;', 'x.value = t;'],
  ['Diktat im Feld wird nicht gespeichert', 'native/native-sprache.mjs', "if (fertig) x.dispatchEvent(new Event('change', { bubbles: true }));", ''],
  ['Empfehlung für zu kleine Stufe fehlt', 'native/native-sprache.mjs', "fuelle(zuKlein ? L(", "fuelle(false ? L("],
  ['Messung nicht als künstlich benannt', 'native/native-sprache.mjs', 'Gemessen mit künstlichen Stimmen und erfundenen Sätzen.', 'Gemessen.'],
  ['Groß ohne Ablage ohne Frage geladen', 'native/native-sprache.mjs', "if (nativ && !ab.gewaehlt && x !== 'klein' && !trotzdem)", 'if (false)'],
  ['Nach der Ordnerwahl geht es nicht weiter', 'native/native-sprache.mjs', 'if (!da[x]) stufeHolen(x); }); }', '}); }'],
  /* „Android“ antwortet nicht (HS-WPP 23.12.2026) */
  ['Stummes Android: „service-silent“ der App zählt nicht', 'native/native-speech.js', "if(event.error==='service-silent'", "if(event.error==='nie'"],
  ['Stummes Android: keine Frist', 'native/native-speech.js', 'this.uhr=setTimeout(()=>this.stumm(id,false),STUMM_MS);', ''],
  ['Stummes Android: Ende ohne Text zählt nicht', 'native/native-speech.js', '&&!rec.aus){rec.stumm(rec.id,true);return;}', '&&!rec.aus){}'],
  ['Stummes Android: Google hört zu, bevor die alte Aufnahme zu ist', 'native/native-speech.js', 'alteZu.then(()=>{if(this.id!==neu)return;', 'Promise.resolve().then(()=>{if(this.id!==neu)return;'],
  ['Stummes Android: alte Aufnahme bleibt offen', 'native/native-speech.js', 'zu?Promise.resolve():Promise.resolve(api.stop({id,abort:true}))', 'Promise.resolve()'],
  ['Stummes Android: nach „Fertig“ hört Google zu', 'native/native-speech.js', 'if(this.aus){this.end();return;}', ''],
  ['Stummes Android: Lebenszeichen hält die Frist nicht an', 'native/native-speech.js', 'rec.lebt=true;clearTimeout(rec.uhr);', ''],
  ['Stummes Android: Erlaubnis-Abfrage zählt mit', 'native/native-speech.js', "    los(id){\n", "    los(id){\n      if(this.art==='android')this.uhr=setTimeout(()=>this.stumm(id,false),STUMM_MS);\n"],
  ['Stummes Android: „nichts gehört“ gilt als stumm', 'native/native-speech.js', '      rec.fehler=true;\n', ''],
  ['Ausdrücklich „Android“: trotzdem zu Google', 'native/native-sprache.mjs', "  else { ev.preventDefault(); meldung = L('Androids", "  else { meldung = L('Androids"],
  ['Ausdrücklich „Android“: Wahl wird umgestellt', 'native/native-sprache.mjs', '  if (e.vorgabe) { e.androidStumm = true;', "  if (true) { e.weg = 'google'; e.androidStumm = true;"],
  ['Stummes Android nicht gemerkt', 'native/native-sprache.mjs', 'systemGeraet && !e.androidStumm ?', 'systemGeraet ?'],
  ['Zu Google ohne Hinweis am Mikrofon', 'native/native-sprache.mjs', 'W.__wfpdf?.dlg?.toast?.(t, aktion);', ''],
  ['Ausdrücklich „Android“, Sprachpaket fehlt: Google hört zu', 'native/native-sprache.mjs', '    ev.preventDefault();\n    meldung = fuelle(', '    meldung = fuelle('],
  ['Ausdrücklich „Android“, Paket früher als fehlend gemerkt: gleich Google', 'native/native-sprache.mjs', '!!(e.vorgabe && e.paketFehlt[', '!!(e.paketFehlt['],
  ['Android-Sprachpaket fehlt, keine Meldung am Mikrofon', 'native/native-sprache.mjs', 'malen(); hinweis(meldung); return;', 'malen(); return;'],
  ['Ausdrücklich „Android“ ohne Dienst: Schalter „nur Gerät“ fehlt', 'native/native-sprache.mjs', "zwinge === 'android' || (!zwinge && !E().vorgabe);", 'false;'],
  ['Schalter „nur Gerät“ geht nicht an die App', 'native/native-speech.js', ",nurGeraet:this.art==='android'&&window.WFPSprachNurGeraet?.()===true", ''],
  ['Schalter „nur Gerät“ auch bei der Vorgabe', 'native/native-sprache.mjs', "zwinge === 'android' || (!zwinge && !E().vorgabe);", 'true;'],
  ['„Android“ ohne Dienst weiter wählbar', 'native/native-sprache.mjs', 'androidDa && systemGeraet !== false;', 'androidDa;'],
  ['„Android“ ohne Dienst: Wahl still umgestellt', 'native/native-sprache.mjs', 'else if (r) { systemGeraet = false; malen(); }', "else if (r) { systemGeraet = false; const x = E(); if (x.weg === 'android') { x.weg = 'google'; sichern(x); } malen(); }"],
  ['„Android“ ohne Dienst: kein Grund genannt', 'native/native-sprache.mjs', '${androidDa && !androidGeht() ?', '${false ?'],
  ['Fristen für stummes Android: JavaScript nicht länger als Java', 'native/native-speech.js', 'STUMM_MS=5000', 'STUMM_MS=3000'],
  ['Testfeld „Android“ stumm: Google springt ein', 'native/native-sprache.mjs', 'if (zwinge) { testStumm = true; ev.preventDefault(); return; }', ''],
  ['„Android“ neu gewählt: bleibt als stumm gemerkt', 'native/native-sprache.mjs', "if (b.dataset.weg === 'android') { e.paketFehlt = {}; delete e.androidStumm; }", "if (b.dataset.weg === 'android') { e.paketFehlt = {}; }"],
  ['Java: App verlassen sieht aus wie stumm', 'android/app/src/main/java/de/familyprojekt/workflowpdf/pro/ProSpeechPlugin.java', 'event(active,"error",null,"aborted",false);', ''],
  /* „Auf dem Gerät“ gewählt: nie von selbst Google (HS-WPP 23.12.2026) */
  ['Auf dem Gerät ohne Modell: Google hört zu', 'native/native-sprache.mjs', "da[e.stufe] ? 'geraet' : 'fehlt';", "da[e.stufe] ? 'geraet' : 'google';"],
  ['Auf dem Gerät ohne Modell: Wahl wird umgestellt', 'native/native-sprache.mjs', 'if (ers) e.stufe = ers; }', "if (ers) e.stufe = ers; else e.weg = 'google'; }"],
  ['Auf dem Gerät ohne Modell: stumm', 'native/native-sprache.mjs', "this._vorbei('aborted'); ausweg(", "this._vorbei('aborted'); void ("],
  ['Auf dem Gerät ohne Modell: Kasten sagt nichts', 'native/native-sprache.mjs', "e.weg === 'geraet' && standDa ?", 'false ?'],
  ['Whisper scheitert: keine Meldung mit Ausweg', 'native/native-sprache.mjs', 'malen(); ausweg(meldung); }', 'malen(); }'],
  ['Whisper scheitert: danach hört Google zu', 'native/native-sprache.mjs', "malen(); ausweg(meldung); }", "malen(); ausweg(meldung); const x = E(); x.weg = 'google'; sichern(x); }"],
  ['„Diesmal Google“ gilt für immer', 'native/native-sprache.mjs', 'finally { einmalGoogle = false; }', 'finally { /* nichts */ }'],
  ['„Diesmal Google“ tut nichts', 'native/native-sprache.mjs', "if (einmalGoogle) return 'google';\n  const e = E();", 'const e = E();'],
  ['„Diesmal Google“ nimmt Android', 'native/native-sprache.mjs', "if (einmalGoogle) return 'google'; const e = E(); return androidDa", "const e = E(); if (einmalGoogle) return 'android'; return androidDa"],
  ['Früher Tipp: nicht nachgesehen, „kein Modell“', 'native/native-sprache.mjs', 'Promise.race([nachgesehen, ', 'Promise.race([Promise.resolve(), '],
  ['„Fertig“ beim Warten: Mikrofon geht trotzdem auf', 'native/native-sprache.mjs', 'if (this._i !== platz) return;', ''],
  ['Paschtu von selbst zu Google', 'native/native-sprache.mjs', "return e.jeSprache[kuerzel(lang)] === 'google' ?", "return e.jeSprache[kuerzel(lang)] === 'google' || (GOOGLE_VORZUG.has(kuerzel(lang)) && !e.jeSprache[kuerzel(lang)]) ?"],
  ['Vorgabe nicht „Android“, obwohl auf dem Gerät erkannt wird', 'native/native-sprache.mjs', 'if (r?.geraet) { systemGeraet = true;', 'if (false) { systemGeraet = true;'],
  ['Vorgabe wird als Wahl gespeichert', 'native/native-sprache.mjs', 'JSON.stringify(e.vorgabe ? { ...e, weg: undefined } : e)', 'JSON.stringify(e)'],
  ['Hinweis bei gespeichertem Google fehlt', 'native/native-sprache.mjs', 'const einmalFaellig = (e) => androidDa &&', 'const einmalFaellig = (e) => false && androidDa &&'],
  ['Hinweis auch ohne Erkennung auf dem Gerät', 'native/native-sprache.mjs', "androidDa && systemGeraet && e.weg === 'google'", "androidDa && e.weg === 'google'"],
  ['Hinweis kommt immer wieder', 'native/native-sprache.mjs', " && !e.vorgabe && !e.gefragt &&", ' && !e.vorgabe &&'],
  ['Gespeichertes Google wird von selbst umgestellt', 'native/native-sprache.mjs', "if (r?.geraet) { systemGeraet = true;", "if (r?.geraet) { systemGeraet = true; const x = E(); if (x.weg === 'google') { x.weg = 'android'; sichern(x); }"],
  ['Wahl „Android“ wird vergessen', 'native/native-sprache.mjs', "  if (e.weg !== 'geraet' && e.weg !== 'android' && e.weg !== 'google') {", "  if (e.weg !== 'geraet' && e.weg !== 'google') {"],
  ['„Android“ fehlt in der Erklärung', 'native/native-sprache.mjs', 'Android: die Spracherkennung des Systems auf dem Gerät, ohne Netz; nur in der Android-App und nur, wenn das Gerät eine hat (ab Android 12). ', ''],
];
const nur = process.env.NUR_FALL, [teil, teile] = (process.env.FALL_TEIL || '1/1').split('/').map(Number);
let gefangen = 0, durch = 0;
for (const [nr, [titel, datei, alt, neu]] of faelle.entries()) {
  if ((nur && !titel.includes(nur)) || nr % teile !== teil - 1) continue;
  const tmp = mkdtempSync(join(tmpdir(), 'sprache-gp-'));
  try {
    for (const teil of ['android/app/src', 'android/app/build.gradle', 'windows/src-tauri/tauri.conf.json', 'native', 'tools', 'upstream', 'docs', 'windows/bridge', 'package.json']) cpSync(join(repo, teil), join(tmp, teil), { recursive: true });
    symlinkSync(join(repo, 'node_modules'), join(tmp, 'node_modules'));
    const text = readFileSync(join(tmp, datei), 'utf8');
    if (!text.includes(alt)) { console.log(`TOTER ANKER    ${titel}`); durch++; continue; }
    const geaendert = text.replace(alt, neu);
    if (!titel.startsWith('Kontrolle') && geaendert === text) { console.log(`OHNE WIRKUNG   ${titel}`); durch++; continue; }
    writeFileSync(join(tmp, datei), geaendert);
    let rot = false, wo = '';
    try {
      execFileSync('node', [join(tmp, 'tools/native/prepare-web.mjs')], { stdio: 'pipe', cwd: tmp });
      execFileSync('node', ['--test', '--test-reporter=tap', join(tmp, 'tools/native/test-sprache.mjs')], { encoding: 'utf8', cwd: tmp, timeout: 400000, stdio: 'pipe' });
    } catch (e) { rot = true; wo = grundVon(e, 120) + ' ← ' + [...String(e.stdout || '').matchAll(/^(?:not ok \d+ - |✖ )(.{0,60})/gm)].map((m) => m[1]).filter((x, i, a) => a.indexOf(x) === i).join(' | '); }
    if (titel.startsWith('Kontrolle')) { console.log(`${rot ? 'KONTROLLE ROT ' : 'KONTROLLE GRÜN'} ${titel}`); if (rot) durch++; continue; }
    console.log(`${rot ? 'GEFANGEN      ' : 'DURCHGERUTSCHT'} ${titel}${wo ? '   ← ' + wo : ''}`);
    rot ? gefangen++ : durch++;
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht`);
process.exit(durch ? 1 : 0);

// Gegenprobe zu tools/native/test-web-version.mjs: jede Sabotage an der Web-Schicht muss ROT werden, die Kontrolle grün bleiben.
// Gebaut wird je Fall eine eigene Web-Version in einem eigenen Ordner; www/ und www-pwa/ bleiben unberührt. NUR_FALL=… wählt, FALL_TEIL=1/3 teilt auf.
import { grundVon } from './gp-grund.mjs';
import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root, digest } from './prepare-web.mjs';
import { ziel } from './prepare-pwa.mjs';
const R = 'native/web/raum.js', SW = 'native/web/sw-vorlage.js', S = 'native/web/web-schicht.js';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'BDE', gruen: true },
  { name: 'Datenbanken nicht getrennt', teil: 'B', datei: R, alt: 'return open.call(this, mit(name), ...rest);', neu: 'return open.call(this, name, ...rest);' },
  { name: 'Löschen trifft fremde Datenbank', teil: 'B', datei: R, alt: 'return deleteDatabase.call(this, mit(name));', neu: 'return deleteDatabase.call(this, name);' },
  { name: 'fremde Datenbanken sichtbar', teil: 'B', datei: R, alt: 'l.filter(d => eigen(d.name)).map(d => ({ ...d, name: ohne(d.name) }))', neu: 'l' },
  { name: 'localStorage schreibt ohne Vorsatz', teil: 'B', datei: R, alt: 'return roh.setItem.call(ziel(this), mit(k), v);', neu: 'return roh.setItem.call(ziel(this), k, v);' },
  { name: 'localStorage liest Fremdes', teil: 'B', datei: R, alt: "return roh.getItem.call(ziel(this), mit(k));", neu: 'return roh.getItem.call(ziel(this), mit(k)) ?? roh.getItem.call(ziel(this), k);' },
  { name: 'Aufzählen zeigt Fremdes', teil: 'B', datei: R, alt: 'if (eigen(k)) l.push(ohne(k));', neu: 'l.push(eigen(k) ? ohne(k) : k);' },
  { name: '„Alles löschen“ trifft fremde Vorräte', teil: 'B', datei: R, alt: "setzen(C, 'delete', function (n) { return loeschen.call(this, mit(n)); });\n    setzen(C, 'keys', function () { return alle(this).then(l => l.map(ohne).filter(n => !BLEIBT.includes(n))); });", neu: '' },
  { name: 'Abmelden trifft fremde Dienste', teil: 'B', datei: R, alt: 'l.filter(r => r.scope.startsWith(bereich))', neu: 'l' },
  { name: 'Suche über alle Vorräte findet Fremdes', teil: 'B', datei: R, alt: 'await alle(this)) {', neu: 'await keys.call(this)) {' },
  { name: 'startet trotz gescheiterter Trennung', teil: 'C', datei: R, alt: 'window.stop();', neu: 'return;' },
  { name: 'Prüfsumme wird nicht verglichen', teil: 'DE', datei: SW, alt: 'if (await summe(b) === soll) return b; falsch = true;', neu: 'return b;' },
  { name: 'Modelle schon beim Start', teil: 'D', datei: SW, alt: "self.addEventListener('install', e => e.waitUntil(schaleFuellen()));", neu: "self.addEventListener('install', e => e.waitUntil(schaleFuellen().then(() => fetch(adresse('vendor/tesseract/lang/deu.traineddata')))));" },
  { name: 'Modell wird nicht abgelegt', teil: 'D', datei: SW, alt: 'await c.put(schluessel, antwort(pfad, b));', neu: '' },
  { name: 'nicht offline', teil: 'D', datei: SW, alt: 'const da = await (await caches.open(VORRAT)).match(adresse(pfad)); if (da) return da;', neu: 'if (pfad === "index.html") return fetch(e.request);' },
  { name: 'Update ohne Frist: hängt an einer stehenden Leitung', teil: 'X', beide: true, datei: SW, alt: 'uhr = setTimeout(() => ab.abort(), STILLE);', neu: '' },
  { name: 'kaputte Fassung wird übernommen', teil: 'E', datei: SW, alt: 'await neu.put(adresse(pfad), antwort(pfad, bytes || await holen(pfad, soll)));', neu: 'await neu.put(adresse(pfad), antwort(pfad, bytes || await holen(pfad, soll).catch(() => new TextEncoder().encode("").buffer)));', beide: true },
  { name: 'Aufräumen nach dem Update vergisst alte Schale', teil: 'E', datei: SW, alt: 'n !== VORRAT) await caches.delete(n);', neu: 'n !== VORRAT) void 0;', beide: true },
  { name: 'Update lädt alles neu', teil: 'E', datei: SW, alt: 'if (await summe(b) === soll) { bytes = b; break; }', neu: '', beide: true },
  { name: '⟳ geht den Weg des Kerns', teil: 'E', datei: S, alt: "e.stopImmediatePropagation(); void aktualisieren();", neu: '' },
  { name: 'zweites Fenster bleibt alt', teil: 'E', datei: S, alt: 'if (vorher) void neuLaden();', neu: 'if (vorher && laeuft) void neuLaden();' },
  { name: 'Dokument nach dem Update nicht wieder offen', teil: 'E', datei: S, alt: "sessionStorage.setItem('wfpdf_weiter_v1'", neu: "sessionStorage.setItem('x'" },
  { name: 'Name des Kerns im Installieren-Hinweis', teil: 'F', datei: S, alt: "s.replace(ALT, 'Workflow PDF Pro')", neu: 's' },
  { name: 'App-Stellen in den Einstellungen (Schalter fehlt)', teil: 'F', datei: 'native/native-einstellungen.js', alt: "ts === 'ablage' && window.WPPWeb", neu: 'false' },
  { name: 'toter Knopf „Android“', teil: 'F', datei: 'native/native-sprache.mjs', alt: 'const WEB = !!W.WPPWeb', neu: 'const WEB = false' },
  { name: 'Meine Angaben: Versprechen der App im Web', teil: 'F', datei: 'native/native-angaben.js', alt: "T(window.WPPWeb ? 'info_web' : 'info')", neu: "T('info')" },
  { name: 'Teilen wird nicht angenommen', teil: 'G', datei: SW, alt: "r.method === 'POST' && pfad === 'teilen-empfang'", neu: 'false' },
  { name: 'Geteiltes liegt im Vorrat von Basic', teil: 'G', datei: SW, alt: "const GETEILT = VORSATZ + 'workfloh-pdf-geteilt'", neu: "const GETEILT = 'workfloh-pdf-geteilt'" },
  { name: 'Vorlesen mit Netz-Stimme', teil: 'V', datei: 'native/native-vorlesen.js', alt: 'v.localService === true', neu: 'true' },
  { name: 'Diktat geht ohne Modell von selbst an den Browser-Hersteller', teil: 'V', datei: 'native/native-sprache.mjs', alt: "da[e.stufe] ? 'geraet' : 'fehlt'", neu: "da[e.stufe] ? 'geraet' : 'google'" },
  { name: 'Datenschutz ohne Pro-Abschnitt', teil: 'V', datei: 'native/web/datenschutz.html', alt: 'Bilder werden nicht verdeckt', neu: '' },
  { name: 'Web-Zweig auch in der App (Einstellungen)', teil: 'I', www: true, datei: 'native/native-einstellungen.js', alt: "ts === 'ablage' && window.WPPWeb", neu: "ts === 'ablage'" },
  { name: 'Web-Zweig auch in der App (Spracherkennung)', teil: 'I', www: true, datei: 'native/native-sprache.mjs', alt: 'const WEB = !!W.WPPWeb', neu: 'const WEB = true' },
  { name: 'Datenschutz der App: beide Plattformen gemischt', teil: 'W', www: true, datei: 'native/native-datenschutz.js', alt: 'e.hidden = e.dataset.plattform !== p;', neu: 'e.hidden = false;' },
  { name: 'Datenschutz der App ohne die Update-Abfrage', teil: 'W', www: true, datei: 'native/datenschutz-app.html', alt: 'höchstens einmal je Stunde, ', neu: '' },
  { name: 'Copilot verschweigt den offenen Schlüssel im Web', teil: 'W', datei: 'native/pro-copilot.js', alt: "st.klartextWeb ? 'klartext_web' : 'sitzung'", neu: "'sitzung'" },
  { name: 'Übersetzen mit KI ohne Maske (Web)', teil: 'V', datei: 'native/native-ki-anschluss.js', alt: 'W.kiMaske = {', neu: 'W.kiMaskeAus = {' },
  { name: 'Übersetzen mit KI ohne Maske (App)', teil: 'W', www: true, datei: 'native/native-ki-anschluss.js', alt: 'W.kiMaske = {', neu: 'W.kiMaskeAus = {' },
  { name: 'Fremde Sprache geht ohne Ja hinaus', teil: 'W', www: true, datei: 'native/native-ki-anschluss.js', alt: "return w === 'ja'; });", neu: 'return true; });' },
  { name: 'Datenschutz verschweigt offene Stapel', teil: 'W', www: true, datei: 'native/datenschutz-app.html', alt: 'Ein Stapel, der noch nicht abgelegt oder verworfen ist', neu: 'Ein Stapel' },
  { name: 'Datenschutz verschweigt, was lesbar bleibt', teil: 'V', datei: 'native/web/datenschutz.html', alt: 'Auch Angaben zu Gesundheit, Pflegegrad oder Religion können lesbar mitgehen', neu: 'Weiteres' },
  { name: '⟳ von Basic räumt wieder alles weg (bis Kern 1.2.13)', teil: 'B', basic: true, datei: 'upstream/workflow-pdf/assets/app.js', alt: "if (k.startsWith('workfloh-pdf-v')) await caches.delete(k);", neu: 'await caches.delete(k);' },
];
const [nr, von] = (process.env.FALL_TEIL || '1/1').split('/').map(Number), wahl = FAELLE.filter((f, i) => f.gruen || ((!process.env.NUR_FALL || f.name.includes(process.env.NUR_FALL)) && i % von === nr - 1));
let gefangen = 0, durch = 0, tot = 0;
for (const f of wahl) {
  const dort = await mkdtemp(join(tmpdir(), 'wpp-web-gp-')); await cp(f.basic ? join(root, 'upstream/workflow-pdf') : f.www ? join(root, 'www') : ziel, dort, { recursive: true });
  if (f.datei) {
    const datei = { [SW]: 'sw.js', 'native/web/datenschutz.html': 'impressum.html', 'native/datenschutz-app.html': 'impressum.html' }[f.datei] || (f.basic ? f.datei.replace('upstream/workflow-pdf/', '') : f.datei);   // daraus entstehen sw.js und impressum.html
    const alt = await readFile(join(dort, datei), 'utf8'); if (alt.split(f.alt).length !== 2) { console.log('TOT  ', f.name); tot++; await rm(dort, { recursive: true }); continue; }
    const neu = Buffer.from(alt.replace(f.alt, () => f.neu)), h0 = digest(Buffer.from(alt)), h1 = digest(neu); await writeFile(join(dort, datei), neu);
    if (f.datei !== SW && !f.www && !f.basic) { const sw = await readFile(join(dort, 'sw.js'), 'utf8'); await writeFile(join(dort, 'sw.js'), sw.replaceAll(h0, h1)); }   // sonst fiele nur die Prüfsumme auf
  }
  const t0 = Date.now(), r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-web-version.mjs')], { env: { ...process.env, [f.basic ? 'BASIC' : f.www ? 'WWW' : 'PWA']: dort, TEIL: f.teil, SABOTAGE_SW: f.beide ? JSON.stringify([f.alt, f.neu]) : '' }, encoding: 'utf8', timeout: 240000 }), rot = r.status !== 0, s = Math.round((Date.now() - t0) / 1000) + ' s';
  const grund = rot ? grundVon(r) : '';
  if (f.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', f.name, s, rot ? r.stdout.slice(-1500) : ''); if (rot) durch++; } else if (rot) { gefangen++; console.log('ROT  ', f.name, '— gefangen', s, '·', grund); } else { durch++; console.log('GRÜN ', f.name, '— DURCHGERUTSCHT', s); }
  await rm(dort, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);

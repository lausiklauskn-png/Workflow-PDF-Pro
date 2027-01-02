// Web-Version (PWA) von Workflow PDF Pro bauen (WPP-B7, 22.12.2026): www-pwa/ aus dem fertigen www/.
// www/ (Android, Windows) wird nur gelesen und bleibt byte-gleich; der Kern (upstream/) ebenso. Nur die Web-Version bekommt: den eigenen Raum
// (native/web/raum.js), einen eigenen Service Worker mit Prüfsummen (native/web/sw-vorlage.js), eigenes manifest, eigene Symbole, version.json
// und die Web-Schicht (native/web/web-schicht.js). Beschreibung: docs/WEB-VERSION.md.
// Zwei Arten aus demselben Bau: „pro“ (www-pwa, Workflow-PDF-Pro/, Vorsatz wpp-web:) und „browser“ (www-browser, die Browser-App „Workflow PDF“ an der Stelle der
// einfachen App, Klaus 28.12.2026; docs/BROWSER-APP.md). Die zweite benutzt die Datenbank der einfachen App weiter und holt den Bestand der ersten.
import { readFile, writeFile, mkdir, rm, readdir, lstat } from 'node:fs/promises';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, digest, prepareWeb, datenschutzText } from './prepare-web.mjs';

export const ziel = join(root, 'www-pwa');
export const BASIS = '/Workflow-PDF-Pro/';
export const VORSATZ = 'wpp-web:';
/** Namen, die die Browser-App mit der bisherigen einfachen App teilt (deren Dokumente, Einstellungen, Modelle). Alles andere trägt ihren eigenen Vorsatz. */
export const FREI = /^(WorkflohPDF1|WorkflohPDFStapel1|sbkim_workflowpdf|wfpdf_\w+|wfp_(texterkennung|seite_putzen)_v1|sbkim_(geraetename|tips_off|rdv_ui_pos|(netz|rdv_pending|backup_made|rdv_miclang|sperre|siblings|widerrufe|buergen)_workflowpdf|eigener_text_workfloh-pdf-backup)|workfloh-pdf-(modell-v1|geteilt)|transformers-cache)$/;
export const ARTEN = {
  pro: { ordner: 'www-pwa', basis: BASIS, vorsatz: VORSATZ, vorrat: 'wpp-web-v', name: 'Workflow PDF Pro', kurz: 'PDF Pro', symbole: 'icons' },
  browser: { ordner: 'www-browser', basis: '/Workflow-PDF/', vorsatz: 'wpdf-web:', vorrat: 'wpdf-web-v', name: 'Workflow PDF', kurz: 'Workflow PDF', symbole: 'icons-browser',
    // Eigene Nummer, zählt weiter, wo die einfache App aufhörte (1.2.23; HS-WPP 28.12.2026). HIER erhöhen, bevor eine neue Fassung ausgeliefert wird – sonst zeigt sich kein Fähnchen.
    version: '2.0.4' }
};
/* „Pro“ heißt nur die App für Android und Windows (Klaus, 28.12.2026). In der Browser-App ersetzt der Bau den Namen; jeder andere Satz, in dem „Pro“ im Browser zu
   sehen ist, steht hier einzeln. Die Probe geht alle Fenster in vier Sprachen durch (test-browser-app.mjs, N). */
export const OHNE_PRO = [
  ['native/native-bibliothek.js', '</span> <small>Pro</small>', '</span> <small>PDF</small>'],
  ['index.html', 'Workflow <b>PDF Pro</b>', 'Workflow <b>PDF</b>'],
  // „Chefcode“: dieselbe Funktion haben auch andere Apps, im Browser ohne „Pro“
  ['native/pro-chefcode.js', 'Wer in einer Pro-App im selben', 'Wer in einer der Apps im selben'], ['native/pro-chefcode.js', "'Pro apps in the same", "'Apps in the same"],
  ['native/pro-chefcode.js', "'Pro-приложения в одной", "'Приложения в одной"], ['native/pro-chefcode.js', "'تطبيقات Pro في نفس", "'التطبيقات في نفس"],
  ['native/pro-ueberall.js', 'dort legen alle Pro-Apps auf', 'dort legen alle Apps auf'], ['native/pro-ueberall.js', 'where every Pro app on', 'where every app on'],
  ['native/pro-ueberall.js', 'там все Pro-приложения на этом', 'там все приложения на этом'], ['native/pro-ueberall.js', 'تحفظ كل تطبيقات Pro على', 'تحفظ كل التطبيقات على'],
  ['native/native-dokument.js', "'an Pro-Apps weitergeben'", "'an andere Apps weitergeben'"], ['native/native-dokument.js', "'Pass on to Pro apps'", "'Pass on to other apps'"],
  ['native/native-dokument.js', "'Передать в Pro-приложения'", "'Передать в другие приложения'"], ['native/native-dokument.js', "'تمرير إلى تطبيقات Pro'", "'تمرير إلى تطبيقات أخرى'"],
  [/^native\/copilot-[0-9a-f]+\/pro-copilot-ki\.mjs$/, 'Repo Workflow-PDF-Pro. Verbesserungen', 'Browser-App Workflow PDF. Verbesserungen']
];
/* Datenschutz der Browser-App, mit HS-WPP abgestimmt (28.12.2026; Klaus sieht die Sätze vor der Auslieferung). Der Abschnitt war als „Pro neben der einfachen App“ geschrieben;
   ohne „Pro“ meinten beide Seiten dieselbe App. Neu ist nur der Satz zur Übernahme (uebernahme.js). */
export const RECHTSTEXT = [
  ['<p>Was für Workflow PDF zusätzlich oder anders gilt, steht unten unter <a href="#pro">Workflow PDF</a>.</p>', '<p>Was zusätzlich oder anders gilt, steht unten unter <a href="#pro">Weitere Funktionen</a>.</p>'],
  ['<h2 id="pro">Zusätzlich in Workflow PDF (Web-Version)</h2>', '<h2 id="pro">Weitere Funktionen</h2>'],
  ['<p>Diese Abschnitte beschreiben, was Workflow PDF über die Punkte oben hinaus tut. Stand: 01.01.2027.</p>', '<p>Diese Abschnitte beschreiben, was die App über die Punkte oben hinaus tut. Stand: 01.01.2027.</p>'],
  ['Was Abschnitt 4a zum Klartext in der Web-Version sagt, gilt für Workflow PDF nicht.', 'Was Abschnitt 4a zum Klartext in der Web-Version sagt, gilt hier nicht.'],
  ['<p>Der Browser ordnet diesen Speicher der Internetadresse zu.', '<p>Dokumente aus der früheren Web-Version unter derselben Internetadresse kopiert die App beim Start in ihren Speicher. Das geschieht nur auf dem Gerät. Die frühere Kopie bleibt dort liegen.</p>\n<p>Der Browser ordnet diesen Speicher der Internetadresse zu.']
];
/** Was die Web-Version nicht braucht: der Kern-Anschluss des Lesekerns samt zweiter Kopie der Modelle, das Stapel-Werkzeug des Kerns und
 *  sein Netz-Schalter (prepare-web lässt ihre Skripte weg), die Chrome-Fläche der App, Nachweise. */
export const WEG = [/^assets\/lesekern\//, /^assets\/lesekern-anschluss\.js$/, /^assets\/stapel(\.js$|\/)/, /^assets\/netz\.js$/, /^assets\/pro-pdf-rein\.js$/,
  /^native\/chrome\//, /^native\/pro-verbund\.html$/, /^native\/native-datenschutz\.js$/, /^native-bundle\.json$/, /^icons\/(icon-|favicon-|apple-)/, /^(sw\.js|manifest\.webmanifest)$/];
/** Erst beim ersten Gebrauch geladen (Service Worker, nach Prüfsumme abgelegt); alles andere ist die Schale. */
export const NACHLADEN = [/^vendor\/tesseract\//, /^vendor\/scanic\//, /^native\/lesekern\/(modelle|onnxruntime)\//, /^native\/textkern\/schriften\//, /^native\/schriften\//, /^native\/demo\/.*\.pdf$/, /^beispiele\//];
const trifft = (l, p) => l.some(r => r.test(p));

function einmal(html, vor, nach) { if (html.split(vor).length !== 2) throw new Error('Web-Version: Anker geändert: ' + vor.slice(0, 90)); return html.replace(vor, () => nach); }
async function dateien(ordner) {
  const l = [];
  for (const e of await readdir(ordner, { recursive: true, withFileTypes: true })) {
    if (e.isDirectory()) continue;
    const voll = join(e.parentPath, e.name); if (!e.isFile() || (await lstat(voll)).isSymbolicLink()) throw new Error('Keine gewöhnliche Datei: ' + voll);
    l.push(relative(ordner, voll).split(sep).join('/'));
  }
  return l.sort();
}
/** 1.0.33 → 1000033: der Kern vergleicht die Zahl hinter „-v“ (Update-Fähnchen), sie muss mit jeder Fassung steigen. */
export function vorratsZahl(v) { const m = /^(\d+)\.(\d{1,3})\.(\d{1,3})$/.exec(v); if (!m) throw new Error('Version unbrauchbar: ' + v); return +m[1] * 1e6 + +m[2] * 1e3 + +m[3]; }

export async function preparePwa({ www = join(root, 'www'), out = ziel, version = null, commit = process.env.WPP_COMMIT || '', art = 'pro' } = {}) {
  const A = ARTEN[art], browser = art === 'browser'; if (out === ziel) out = join(root, A.ordner);
  out = resolve(out); if (!/^www-(pwa|browser)[a-z0-9-]*$/.test(relative(root, out)) && !process.env.WPP_PWA_FREI) throw new Error('Ziel muss www-pwa oder www-browser im Repo sein.');
  const stand = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')).version; version ||= A.version || stand;
  const inhalt = new Map();
  for (const p of await dateien(www)) if (!trifft(WEG, p)) inhalt.set(p, await readFile(join(www, p)));
  const web = async n => readFile(join(root, 'native/web', n));
  inhalt.set('native/web/raum.js', await web('raum.js')); inhalt.set('native/web/web-schicht.js', await web('web-schicht.js')); inhalt.set('native/web/web.css', Buffer.concat([await web('web.css'), ...(browser ? [Buffer.from(`\n/* woraus gebaut: Nummer der Apps für Android und Windows, klein neben der eigenen in den Einstellungen */\n[data-einst-version]::after { content: " · ${stand}"; }\n[data-einst-version]:lang(de)::after { content: " · Stand ${stand}"; }\n`)] : [])]));
  if (browser) inhalt.set('native/web/uebernahme.js', await web('uebernahme.js'));
  for (const n of [...(browser ? ['icon-192-maskable.png'] : []), 'icon-192.png', 'icon-512.png', 'icon-512-maskable.png', 'apple-touch-icon.png', 'favicon-32.png', 'favicon-64.png']) inhalt.set('icons/' + n, await web(A.symbole + '/' + n));
  if (!inhalt.get('native/web/raum.js').includes(`const VORSATZ = '${VORSATZ}'`)) throw new Error('Vorsatz in raum.js und prepare-pwa.mjs verschieden');
  if (browser) {
    const ein = (p, vor, nach) => inhalt.set(p, Buffer.from(einmal(inhalt.get(p).toString('utf8'), vor, nach)));
    ein('native/web/raum.js', "const VORSATZ = 'wpp-web:'", `const VORSATZ = '${A.vorsatz}'`); ein('native/web/raum.js', '/*FREI*/null', String(FREI)); ein('native/web/raum.js', '/*BISHER*/null', `'${VORSATZ}'`);
    for (const [p, vor, nach] of OHNE_PRO) ein(typeof p === 'string' ? p : [...inhalt.keys()].find(x => p.test(x)), vor, nach);
    for (const [p, b] of inhalt) if (/^native\/.*\.(js|mjs)$|^(index|sicherheit|impressum)\.html$/.test(p) && b.includes(ARTEN.pro.name)) inhalt.set(p, Buffer.from(b.toString('utf8').replaceAll(ARTEN.pro.name, A.name)));
  }
  const marke = n => 'native/web/' + n + '?v=' + digest(inhalt.get('native/web/' + n)).slice(0, 16);
  const raum = tiefe => '<script src="' + tiefe + marke('raum.js') + '"></script>';

  // --- Hauptseite ---
  let html = inhalt.get('index.html').toString('utf8');
  html = einmal(html, '<meta charset="utf-8">\n', '<meta charset="utf-8">\n' + (browser ? '<meta name="wpdf-dienst" content="">\n<script>' + (await web('tor.js')).toString('utf8').trimEnd() + '</script>\n' : '') + raum('') + '\n');   // vor native-demo.js und vor jedem Skript des Kerns
  // Den Worker meldet raum.js an (erst NACH der Trennung, ohne Zwischenspeicher für sw.js selbst).
  html = einmal(html, "<script>if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(function(){});</script>\n", '');
  const vm = html.match(/<meta name="wfp-version" content="" data-cache="[^"]*">/g); if (vm?.length !== 1) throw new Error('Web-Version: Anker geändert: wfp-version');
  const vorrat = A.vorrat + vorratsZahl(version);
  if (browser) html = html.replace(/(icons\/(?:favicon-32|favicon-64|apple-touch-icon)\.png)\?v=1/g, (_, p) => p + '?v=' + digest(inhalt.get(p)).slice(0, 8));   // neues Symbol, neue Adresse
  html = einmal(html, vm[0], `<meta name="wfp-version" content="${version}" data-cache="${vorrat}">`);
  // In der installierten Web-App hält der Browser die Ränder selbst; ohne viewport-fit=cover wie in der App-Seite.
  html = einmal(html, '</head>', '<link rel="stylesheet" href="' + marke('web.css') + '">\n</head>');
  html = einmal(html, '<script defer src="native/native-texte.js', '<script defer src="' + marke('web-schicht.js') + '"></script>\n' + (browser ? '<script defer src="' + marke('uebernahme.js') + '"></script>\n' : '') + '<script defer src="native/native-texte.js');
  inhalt.set('index.html', Buffer.from(html));
  // --- Nebenseiten: dieselbe Trennung (Sprache steht im localStorage), eigener Name ---
  let s = inhalt.get('sicherheit.html').toString('utf8'); s = einmal(s, '<meta charset="utf-8">', '<meta charset="utf-8">\n' + raum('')); inhalt.set('sicherheit.html', Buffer.from(s));
  let imp = inhalt.get('impressum.html').toString('utf8'); if (imp.split('Workfloh PDF').length !== 3) throw new Error('Web-Version: Anker geändert: impressum.html'); imp = imp.replaceAll('Workfloh PDF', A.name);
  // Was Pro darüber hinaus tut (Copilot, Whisper, Vorlesen, Ablage): eigener Abschnitt der Hülle vor „5. API-Schlüssel“ des Kerns
  // Den Abschnitt der App (native/datenschutz-app.html, aus prepare-web) durch den der Web-Version ersetzen, samt seinem Skript
  const app = imp.match(/<!--WPP-PRO-->[\s\S]*<!--\/WPP-PRO-->\n/), skript = imp.match(/\n<script defer src="native\/native-datenschutz\.js[^"]*"><\/script>/); if (!app || !skript) throw new Error('Web-Version: Anker geändert: Datenschutz der App');
  imp = einmal(imp, app[0], datenschutzText((await web('datenschutz.html')).toString('utf8').replaceAll(ARTEN.pro.name, A.name), inhalt)); imp = einmal(imp, skript[0], ''); if (browser) for (const [vor, nach] of RECHTSTEXT) imp = einmal(imp, vor, nach); inhalt.set('impressum.html', Buffer.from(imp));
  // --- manifest ---
  const m = JSON.parse(await readFile(join(www, 'manifest.webmanifest'), 'utf8'));
  Object.assign(m, { name: A.name, short_name: A.kurz, id: A.basis, start_url: './', scope: './',
    description: A.name + ': PDFs und Fotos einlesen, Text erkennen, markieren, ausfüllen, Stapel sortieren und weitergeben. Alles bleibt auf dem Gerät.' });
  m.icons = [['icon-192.png', '192x192', 'any'], ['icon-512.png', '512x512', 'any'], ...(browser ? [['icon-192-maskable.png', '192x192', 'maskable']] : []), ['icon-512-maskable.png', '512x512', 'maskable']].map(([n, sizes, purpose]) => ({ src: 'icons/' + n + '?v=' + digest(inhalt.get('icons/' + n)).slice(0, 8), sizes, type: 'image/png', purpose }));
  inhalt.set('manifest.webmanifest', Buffer.from(JSON.stringify(m, null, 2) + '\n'));

  // --- Service Worker: Listen mit Prüfsummen ---
  const schale = {}, modelle = {};
  for (const [p, b] of [...inhalt].sort(([a], [b]) => (a < b ? -1 : 1))) (trifft(NACHLADEN, p) ? modelle : schale)[p] = digest(b);
  const fassung = version + '-' + digest(Buffer.from(JSON.stringify([schale, modelle]))).slice(0, 12);
  let sw = (await web('sw-vorlage.js')).toString('utf8');
  for (const [k, v, leer] of [['VORSATZ', A.vorsatz, "''"], ['ABLOESEN', browser ? 'workfloh-pdf-v' : '', "''"], ['FASSUNG', fassung, "''"], ['SCHALE', schale, '{}'], ['MODELLE', modelle, '{}']]) sw = einmal(sw, `/*${k}*/${leer}`, JSON.stringify(v));
  inhalt.set('sw.js', Buffer.from(sw));
  inhalt.set('version.json', Buffer.from(JSON.stringify({ version, ...(browser ? { app: A.name, stand } : {}), cache: vorrat, fassung, ...(commit ? { commit } : {}) }) + '\n'));
  inhalt.set('.nojekyll', Buffer.alloc(0));   // GitHub Pages: Dateien unverändert ausliefern

  await rm(out, { recursive: true, force: true });
  for (const [p, b] of inhalt) { await mkdir(dirname(join(out, p)), { recursive: true }); await writeFile(join(out, p), b); }
  const mb = l => (Object.keys(l).reduce((n, p) => n + inhalt.get(p).length, 0) / 1e6).toFixed(1) + ' MB';
  console.log(`${browser ? 'Browser-App' : 'Web-Version'} ${fassung}: Schale ${Object.keys(schale).length} Dateien (${mb(schale)}), bei Bedarf ${Object.keys(modelle).length} (${mb(modelle)})`);
  return { fassung, version, vorrat, schale, modelle };
}
/** Die alte Adresse der Pro-Web-Version nach dem Umzug: eine Seite, ihr Dienst, version.json mit höherer Nummer (das Fähnchen der alten Fassung zeigt sich). */
export async function prepareWeiter({ out = join(root, 'www-weiter') } = {}) {
  const version = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')).version; await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
  for (const n of ['index.html', 'sw.js']) await writeFile(join(out, n), await readFile(join(root, 'native/web/weiterleitung', n)));
  await writeFile(join(out, 'version.json'), JSON.stringify({ version, weiter: '/Workflow-PDF/', cache: ARTEN.pro.vorrat + (vorratsZahl(version) + 1) }) + '\n'); await writeFile(join(out, '.nojekyll'), '');
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const mit = a => process.argv.includes(a);
  if (mit('--weiter')) await prepareWeiter(); else { await prepareWeb(); await preparePwa({ art: mit('--browser') ? 'browser' : 'pro' }); if (mit('--alle')) { await preparePwa({ art: 'browser' }); await prepareWeiter(); } }
}

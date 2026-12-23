// Web-Version (PWA) von Workflow PDF Pro bauen (WPP-B7, 22.12.2026): www-pwa/ aus dem fertigen www/.
// www/ (Android, Windows) wird nur gelesen und bleibt byte-gleich; der Kern (upstream/) ebenso. Nur die Web-Version bekommt: den eigenen Raum
// (native/web/raum.js), einen eigenen Service Worker mit Prüfsummen (native/web/sw-vorlage.js), eigenes manifest, eigene Symbole, version.json
// und die Web-Schicht (native/web/web-schicht.js). Beschreibung: docs/WEB-VERSION.md.
import { readFile, writeFile, mkdir, rm, readdir, lstat } from 'node:fs/promises';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, digest, prepareWeb, datenschutzText } from './prepare-web.mjs';

export const ziel = join(root, 'www-pwa');
export const BASIS = '/Workflow-PDF-Pro/';
export const VORSATZ = 'wpp-web:';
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

export async function preparePwa({ www = join(root, 'www'), out = ziel, version = null, commit = process.env.WPP_COMMIT || '' } = {}) {
  out = resolve(out); if (!/^www-pwa[a-z0-9-]*$/.test(relative(root, out)) && !process.env.WPP_PWA_FREI) throw new Error('Ziel muss www-pwa im Repo sein.');
  version ||= JSON.parse(await readFile(join(root, 'package.json'), 'utf8')).version;
  const inhalt = new Map();
  for (const p of await dateien(www)) if (!trifft(WEG, p)) inhalt.set(p, await readFile(join(www, p)));
  const web = async n => readFile(join(root, 'native/web', n));
  inhalt.set('native/web/raum.js', await web('raum.js')); inhalt.set('native/web/web-schicht.js', await web('web-schicht.js')); inhalt.set('native/web/web.css', await web('web.css'));
  for (const n of ['icon-192.png', 'icon-512.png', 'icon-512-maskable.png', 'apple-touch-icon.png', 'favicon-32.png', 'favicon-64.png']) inhalt.set('icons/' + n, await web('icons/' + n));
  if (!inhalt.get('native/web/raum.js').includes(`const VORSATZ = '${VORSATZ}'`)) throw new Error('Vorsatz in raum.js und prepare-pwa.mjs verschieden');
  const marke = n => 'native/web/' + n + '?v=' + digest(inhalt.get('native/web/' + n)).slice(0, 16);
  const raum = tiefe => '<script src="' + tiefe + marke('raum.js') + '"></script>';

  // --- Hauptseite ---
  let html = inhalt.get('index.html').toString('utf8');
  html = einmal(html, '<meta charset="utf-8">\n', '<meta charset="utf-8">\n' + raum('') + '\n');   // vor native-demo.js und vor jedem Skript des Kerns
  // Den Worker meldet raum.js an (erst NACH der Trennung, ohne Zwischenspeicher für sw.js selbst).
  html = einmal(html, "<script>if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(function(){});</script>\n", '');
  const vm = html.match(/<meta name="wfp-version" content="" data-cache="[^"]*">/g); if (vm?.length !== 1) throw new Error('Web-Version: Anker geändert: wfp-version');
  const vorrat = 'wpp-web-v' + vorratsZahl(version);
  html = einmal(html, vm[0], `<meta name="wfp-version" content="${version}" data-cache="${vorrat}">`);
  // In der installierten Web-App hält der Browser die Ränder selbst; ohne viewport-fit=cover wie in der App-Seite.
  html = einmal(html, '</head>', '<link rel="stylesheet" href="' + marke('web.css') + '">\n</head>');
  html = einmal(html, '<script defer src="native/native-texte.js', '<script defer src="' + marke('web-schicht.js') + '"></script>\n<script defer src="native/native-texte.js');
  inhalt.set('index.html', Buffer.from(html));
  // --- Nebenseiten: dieselbe Trennung (Sprache steht im localStorage), eigener Name ---
  let s = inhalt.get('sicherheit.html').toString('utf8'); s = einmal(s, '<meta charset="utf-8">', '<meta charset="utf-8">\n' + raum('')); inhalt.set('sicherheit.html', Buffer.from(s));
  let imp = inhalt.get('impressum.html').toString('utf8'); if (imp.split('Workfloh PDF').length !== 3) throw new Error('Web-Version: Anker geändert: impressum.html'); imp = imp.replaceAll('Workfloh PDF', 'Workflow PDF Pro');
  // Was Pro darüber hinaus tut (Copilot, Whisper, Vorlesen, Ablage): eigener Abschnitt der Hülle vor „5. API-Schlüssel“ des Kerns
  // Den Abschnitt der App (native/datenschutz-app.html, aus prepare-web) durch den der Web-Version ersetzen, samt seinem Skript
  const app = imp.match(/<!--WPP-PRO-->[\s\S]*<!--\/WPP-PRO-->\n/), skript = imp.match(/\n<script defer src="native\/native-datenschutz\.js[^"]*"><\/script>/); if (!app || !skript) throw new Error('Web-Version: Anker geändert: Datenschutz der App');
  imp = einmal(imp, app[0], datenschutzText((await web('datenschutz.html')).toString('utf8'), inhalt)); imp = einmal(imp, skript[0], ''); inhalt.set('impressum.html', Buffer.from(imp));
  // --- manifest ---
  const m = JSON.parse(await readFile(join(www, 'manifest.webmanifest'), 'utf8'));
  Object.assign(m, { name: 'Workflow PDF Pro', short_name: 'PDF Pro', id: BASIS, start_url: './', scope: './',
    description: 'Workflow PDF Pro: PDFs und Fotos einlesen, Text erkennen, markieren, ausfüllen, Stapel sortieren und weitergeben. Alles bleibt auf dem Gerät.' });
  m.icons = [['icon-192.png', '192x192', 'any'], ['icon-512.png', '512x512', 'any'], ['icon-512-maskable.png', '512x512', 'maskable']].map(([n, sizes, purpose]) => ({ src: 'icons/' + n + '?v=' + digest(inhalt.get('icons/' + n)).slice(0, 8), sizes, type: 'image/png', purpose }));
  inhalt.set('manifest.webmanifest', Buffer.from(JSON.stringify(m, null, 2) + '\n'));

  // --- Service Worker: Listen mit Prüfsummen ---
  const schale = {}, modelle = {};
  for (const [p, b] of [...inhalt].sort(([a], [b]) => (a < b ? -1 : 1))) (trifft(NACHLADEN, p) ? modelle : schale)[p] = digest(b);
  const fassung = version + '-' + digest(Buffer.from(JSON.stringify([schale, modelle]))).slice(0, 12);
  let sw = (await web('sw-vorlage.js')).toString('utf8');
  for (const [k, v, leer] of [['VORSATZ', VORSATZ, "''"], ['FASSUNG', fassung, "''"], ['SCHALE', schale, '{}'], ['MODELLE', modelle, '{}']]) sw = einmal(sw, `/*${k}*/${leer}`, JSON.stringify(v));
  inhalt.set('sw.js', Buffer.from(sw));
  inhalt.set('version.json', Buffer.from(JSON.stringify({ version, cache: vorrat, fassung, ...(commit ? { commit } : {}) }) + '\n'));
  inhalt.set('.nojekyll', Buffer.alloc(0));   // GitHub Pages: Dateien unverändert ausliefern

  await rm(out, { recursive: true, force: true });
  for (const [p, b] of inhalt) { await mkdir(dirname(join(out, p)), { recursive: true }); await writeFile(join(out, p), b); }
  const mb = l => (Object.keys(l).reduce((n, p) => n + inhalt.get(p).length, 0) / 1e6).toFixed(1) + ' MB';
  console.log(`Web-Version ${fassung}: Schale ${Object.keys(schale).length} Dateien (${mb(schale)}), bei Bedarf ${Object.keys(modelle).length} (${mb(modelle)})`);
  return { fassung, version, vorrat, schale, modelle };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) { await prepareWeb(); await preparePwa(); }

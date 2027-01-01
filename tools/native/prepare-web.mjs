import { textkernPruefen } from './textkern-pins.mjs';
import { readFile, writeFile, mkdir, readdir, rename, rm, lstat } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { basename, resolve, dirname, join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pruefen as stapelKernPruefen } from './stapel-kern-nachziehen.mjs';
import { pruefen as kiKernPruefen, ZIELE as kiKernZiele } from './ki-kern-nachziehen.mjs';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const runtimeRoots = ['assets/', 'vendor/', 'icons/', 'sbkim/', 'beispiele/'];
export const runtimeFiles = ['index.html', 'sw.js', 'manifest.webmanifest', 'impressum.html',
  'sicherheit.html', 'LICENSE', 'RECHTE.md', 'THIRD_PARTY.md'];
export const vaultFiles=['vault-codec.js','vault-records.js','vault-journal.js','vault-notstand.js','vault-zwischen.js','vault-db.js','vault-gate.js','vault-preferences.js','vault-migration.js','native-vault.js','native-tresor-befund.js','native-tresorordner.js','native-wo-liegt-was.js'];
// Gemeinsame Bedien-Bausteine aller Pro-Apps (Quelle Private Brain Pro, byte-gleich, Pin native/pro-bedienung-herkunft.json).
export const bedienFiles = ['pro-bedienung.js', 'pro-bedienung.css', 'pro-hintergrund.js', 'pro-geraet.js', 'pro-ueberall.js', 'pro-ueberall.css', 'pro-chefcode.js'];
// Scanner und Kamera unter Windows (Pro-Umbau 5): hier gepflegt, byte-gleich nach BookLedgerPro (Pin native/pro-scanner-herkunft.json).
export const scannerFiles = ['pro-scanner.js', 'pro-scanner.css'];
// Gemeinsamer Lesekern „Seiten putzen“ (Klaus 09.12.2026): hier gepflegt, Pin native/lesekern/HERKUNFT.json, byte-gleich in die anderen Apps.
// PaddleOCR („Genau“, Klaus 09.12.2026): Leser, Modelle und onnxruntime-web liegen im Lesekern, alle gepinnt.
export const lesekernFiles = ['lesekern/seite-putzen.js', 'lesekern/paddle-leser.js', 'native-lesekern.js'];
export const lesekernDaten = ['lesekern/modelle/paddle-det-v4-mobil.onnx', 'lesekern/modelle/paddle-latin-v5-mobil-rec.onnx', 'lesekern/modelle/paddle-latin-dict.txt', 'lesekern/modelle/LICENSE-Apache-2.0.txt',
  'lesekern/onnxruntime/ort.wasm.min.js', 'lesekern/onnxruntime/ort-wasm-simd-threaded.mjs', 'lesekern/onnxruntime/ort-wasm-simd-threaded.wasm', 'lesekern/onnxruntime/LICENSE.txt'];
// Dokumentansicht nach Klaus' Entwurf (Bausitzung WPP-B2): Leser, schwebende Werkzeugleiste; Markieren/Radieren als eigener Baustein.
export const dokumentFiles = ['pro-markieren.js', 'pro-markieren.css', 'pro-ziehen.js', 'pro-zusammen.js', 'pro-zusammen.css', 'pro-pdf-rein.js', 'native-pdf-rein.js', 'textkern/text-kern.js', 'textkern/text-bild.js', 'textkern/text-aendern.js', 'textkern/text-umgebung.js', 'pro-text-aendern.js', 'pro-text-aendern.css', 'native-dokument.js', 'native-dokument.css', 'native-scan-gerade.js', 'native-seiten-gerade.js', 'native-scan-ansicht.js', 'native-aufheben.js', 'native-scan-ansicht.css', 'schriften/NotoSansArabic-Regular.ttf', 'schriften/OFL-NotoSansArabic.txt',
  // Ersatzschriften für „Text ändern“ (maßgleich mit Arial, Times, Courier, Calibri, dazu DejaVu Sans für breite Schriften wie Verdana; mit Kyrillisch), Pin native/textkern/HERKUNFT.json
  ...['LiberationSans', 'LiberationSerif', 'LiberationMono', 'Carlito', 'DejaVuSans'].flatMap(f => ['Regular', 'Bold', 'Italic', 'BoldItalic'].map(s => `textkern/schriften/${f}-${s}.ttf`)), 'textkern/schriften/OFL-Liberation.txt', 'textkern/schriften/LIZENZ-DejaVu.txt', 'textkern/schriften/OFL-Carlito.txt'];
export const nativeFiles = ['native-texte.js', ...bedienFiles, ...scannerFiles, ...lesekernFiles, 'native-ocr-schrift.js','native-ocr.js', 'native-angaben.js', 'native-ki-anschluss.js', 'native-sprache-texte.js', 'native-vorlesen.js', 'pro-copilot.js', 'pro-copilot.css', ...dokumentFiles, ...lesekernDaten, 'native-ohne-web.js', 'native-stapel.css', 'trennblatt.pdf', 'native-ueberall.js', 'native-chefcode.js', 'native-netz.js', 'native-kopf.js', 'native-karten.js', 'native-bibliothek.js', 'native-sinn.js', 'pro-zeichen.js', 'pro-zeichen.css', 'pro-video-handbuch.js', 'pro-video-handbuch.css', 'native-video-handbuch.js', 'native-bibliothek.css', 'native-karten.css', 'native-einstellungen.js', 'native-einstellungen.css', 'native-verbund-karte.js', 'pro-verbund.html', 'native-updates.js', 'native-hintergrund.js', 'native-scan-direkt.js', 'native-sicherung.js', 'native-bootstrap.js', 'native-files.js', 'native-import.js', 'pro-transfer-contract.js', 'pro-transfer-store.js', 'native-durable-import.js', 'native-pro-transfers.js', 'native-pro-verbund.js', 'native-incoming.js', 'native-chrome.js', 'native-speech.js', 'native-translate.js', 'chrome/helper.html', 'chrome/helper.js', ...vaultFiles, 'native.css', 'native-fenster.js', 'native-fenster.css', 'PRIVATE-BRAIN-LICENSE.txt', 'native-demo.js', 'native-datenschutz.js'];
// Spracherkennung auf dem Gerät (Nachtsitzung 01.12.2026): Pro-eigene Oberfläche + Sprachkern byte-gleich aus Mein Rezeptbuch
// (Pin native/sprachkern/HERKUNFT.json). Der Kern liegt im Bündel unter einem Ordner mit Prüfsumme im Namen, damit der Service Worker
// des Kerns (Vorrat zuerst) nach einem Update nie eine alte Fassung liefert; die drei Module importieren sich gegenseitig relativ.
export const stapelKernFiles = ['erkennung.mjs', 'lesbar.mjs'];
export const sprachkernFiles = ['sprache.mjs', 'spracherkennung.mjs', 'modellablage.mjs'];
export const digest = bytes => createHash('sha256').update(bytes).digest('hex');

// This allowlist is deliberately independent of a recursive checkout copy.
// Documents, signing material, sessions, tests and repository metadata never enter the APK.
export function isRuntime(path) {
  return runtimeFiles.includes(path) || runtimeRoots.some(prefix => path.startsWith(prefix));
}
function replaceOnce(html, before, after) {
  if (html.split(before).length !== 2) throw new Error('Native injection anchor changed: ' + before);
  return html.replace(before, after);
}
/** Absätze zwischen <!--KI-MASKE--> nur, wenn der Kern WFP.kiMaske benutzt: die Seite sagt nichts zu, was der Code nicht tut. */
export function datenschutzText(text, kern) { return /kiMaske/.test(kern.get('assets/app.js').toString('utf8')) ? text : text.replace(/<!--KI-MASKE-->[\s\S]*?<!--\/KI-MASKE-->\n?/g, ''); }
/* www/ nie halb: mehrere Reihen bauen es nebeneinander (jede npm-Probe baut vorher). Früher wurde es geleert und neu gefüllt; lud in dem Moment eine
   andere Probe die App, fehlten ihr Dateien, sie wurde nie bereit und lief in ihre Zeitgrenze (test-tresor-schneller A, 22.12.2026).
   Steht schon genau dasselbe da, bleibt es unberührt; sonst wird daneben gebaut und der Ordner getauscht. */
async function schonDa(inhalt, out) {
  try {
    const da = (await readdir(out, { recursive: true, withFileTypes: true })).filter(e => !e.isDirectory()).map(e => relative(out, join(e.parentPath ?? e.path, e.name)).split(sep).join('/'));
    if (da.length !== inhalt.size) return false;
    for (const p of da) { const soll = inhalt.get(p); if (!soll || !soll.equals(await readFile(join(out, p)))) return false; }
    return true;
  } catch { return false; }
}
export async function buendelAblegen(inhalt, out) {
  if (await schonDa(inhalt, out)) return false;
  const marke = randomUUID(), bau = out + '-bau-' + marke, alt = out + '-alt-' + marke;
  try {
    for (const [p, bytes] of inhalt) { await mkdir(dirname(join(bau, p)), { recursive: true }); await writeFile(join(bau, p), bytes); }
    for (let n = 0; ; n++) {   // zwei Bauten zugleich: wer beim Tausch dazwischenkommt, versucht es noch einmal
      await rename(out, alt + n).catch(e => { if (e.code !== 'ENOENT') throw e; });
      try { await rename(bau, out); break; } catch (e) { if (n >= 40) throw e; await new Promise(r => setTimeout(r, 50)); }
    }
  } finally {
    await rm(bau, { recursive: true, force: true });
    for (const e of await readdir(dirname(out))) if (e.startsWith(basename(alt))) await rm(join(dirname(out), e), { recursive: true, force: true });
  }
  return true;
}
export async function prepareWeb(out = join(root, 'www')) {
  out = resolve(out);
  if (out !== join(root, 'www')) throw new Error('Bundle output must be the dedicated www directory.');
  const manifest = JSON.parse(await readFile(join(root, 'docs/portierung/QUELLDATEIEN-SHA256.json'), 'utf8'));
  const selected = manifest.files.filter(file => isRuntime(file.path));
  const contents = new Map();
  // Validate everything before replacing any generated output, including protected modules.
  for (const file of manifest.files) {
    const parts = file.path.split('/');
    if (parts.some(part => !part || part === '.' || part === '..' || part.includes('\\'))) throw new Error('Unsafe manifest path');
    let cursor = join(root, 'upstream/workflow-pdf');
    for (const part of parts) {
      cursor = join(cursor, part);
      if ((await lstat(cursor)).isSymbolicLink()) throw new Error('Symlink in source path: ' + file.path);
    }
    const path = join(root, 'upstream/workflow-pdf', file.path);
    if (!relative(join(root, 'upstream/workflow-pdf'), path).startsWith('..') && !(await lstat(path)).isSymbolicLink()) {
      const bytes = await readFile(path);
      if (bytes.length !== file.bytes || digest(bytes) !== file.sha256) throw new Error('Upstream hash mismatch: ' + file.path);
      if (isRuntime(file.path)) contents.set(file.path, bytes);
    } else throw new Error('Unsafe upstream path: ' + file.path);
  }
  const adapters = new Map();
  for (const name of nativeFiles) {
    const path = join(root, 'native', name);
    if ((await lstat(path)).isSymbolicLink()) throw new Error('Unsafe native adapter: ' + name);
    adapters.set(name, await readFile(path));
  }
  // Schrift für arabische Feldeinträge (native-dokument.js): Prüfsumme wie in native/schriften/HERKUNFT.json
  textkernPruefen();   // gemeinsamer Baustein „Text ändern“ = native/textkern/HERKUNFT.json
  const schriftHerkunft = JSON.parse(await readFile(join(root, 'native/schriften/HERKUNFT.json'), 'utf8'));
  for (const [datei, h] of Object.entries(schriftHerkunft.dateien)) if (digest(await readFile(join(root, 'native/schriften', datei))) !== h.sha256) throw new Error('Schrift weicht von native/schriften/HERKUNFT.json ab: ' + datei);
  // Demo-Modus: erfundene Dokumente (tools/native/demo-erzeugen.mjs), Liste und Prüfsummen in native/demo/demo.json.
  const demoListe = JSON.parse(await readFile(join(root, 'native/demo/demo.json'), 'utf8'));
  adapters.set('demo/demo.json', await readFile(join(root, 'native/demo/demo.json')));
  for (const d of demoListe.dokumente) {
    if (!/^[a-z0-9-]+\.pdf$/.test(d.datei)) throw new Error('Demo-Datei mit unsicherem Namen: ' + d.datei);
    const bytes = await readFile(join(root, 'native/demo', d.datei));
    if (digest(bytes) !== d.sha256) throw new Error('Demo-Datei weicht von native/demo/demo.json ab: ' + d.datei + ' (node tools/native/demo-erzeugen.mjs)');
    adapters.set('demo/' + d.datei, bytes);
  }
  // Pro-App-Verbund (Vorschau): byte-gleiche Kopie aus BookLedgerPro, nie von Hand ändern.
  const verbundPin = JSON.parse(await readFile(join(root, 'native/pro-verbund.herkunft.json'), 'utf8'));
  if (digest(adapters.get('pro-verbund.html')) !== verbundPin.sha256) throw new Error('pro-verbund.html weicht vom Pin native/pro-verbund.herkunft.json ab');
  // Im Paket ohne viewport-fit=cover wie die App-Seite (siehe unten „Handy-Tasten“); die Quelle bleibt byte-gleich.
  adapters.set('pro-verbund.html', Buffer.from(replaceOnce(adapters.get('pro-verbund.html').toString('utf8'), ', viewport-fit=cover">', '">')));
  const lesePin = JSON.parse(await readFile(join(root, 'native/lesekern/HERKUNFT.json'), 'utf8'));
  if (digest(adapters.get('lesekern/seite-putzen.js')) !== lesePin.sha256) throw new Error('Lesekern weicht vom Pin native/lesekern/HERKUNFT.json ab (node tools/native/lesekern-pins.mjs)');
  for (const name of [...lesekernFiles, ...lesekernDaten].filter(n => n.startsWith('lesekern/'))) {
    const pin = lesePin.dateien?.[name.slice('lesekern/'.length)];
    if (!pin || digest(adapters.get(name)) !== pin.sha256) throw new Error('Lesekern-Datei weicht vom Pin ab: ' + name + ' (node tools/native/lesekern-pins.mjs)');
  }
  const kernPin = JSON.parse(await readFile(join(root, 'native/sprachkern/HERKUNFT.json'), 'utf8'));
  const kern = new Map();
  for (const name of sprachkernFiles) {
    const bytes = await readFile(join(root, 'native/sprachkern', name));
    if (digest(bytes) !== kernPin.dateien?.[name]) throw new Error('Sprachkern weicht vom Pin ab: ' + name);
    kern.set(name, bytes);
  }
  const kernOrdner = 'sprachkern-' + digest(Buffer.concat(sprachkernFiles.map(n => kern.get(n)))).slice(0, 12);
  const sprache = (await readFile(join(root, 'native/native-sprache.mjs'), 'utf8'));
  if (sprache.split("from './sprachkern/").length !== 4) throw new Error('native-sprache.mjs: Importe des Sprachkerns geändert');
  adapters.set('native-sprache.mjs', Buffer.from(sprache.replaceAll("from './sprachkern/", "from './" + kernOrdner + "/")));
  for (const [name, bytes] of kern) adapters.set(kernOrdner + '/' + name, bytes);
  // „Stapel prüfen“: Kern aus der Familienakte (nur Typen entfernt, Pin native/stapel-kern/HERKUNFT.json). Wie beim Sprachkern
  // in einem Ordner mit Prüfsumme im Namen, damit der Service Worker nach Updates keine alten Module liefert.
  await stapelKernPruefen();
  const stapelKern = new Map();
  for (const name of stapelKernFiles) stapelKern.set(name, await readFile(join(root, 'native/stapel-kern', name)));
  const stapelOrdner = 'stapel-kern-' + digest(Buffer.concat(stapelKernFiles.map(n => stapelKern.get(n)))).slice(0, 12);
  const stapel = await readFile(join(root, 'native/native-stapel.mjs'), 'utf8');
  if (stapel.split("from './stapel-kern/").length !== 3) throw new Error('native-stapel.mjs: Importe des Stapel-Kerns geändert');
  adapters.set('native-stapel.mjs', Buffer.from(stapel.replaceAll("from './stapel-kern/", "from './" + stapelOrdner + "/")));
  for (const [name, bytes] of stapelKern) adapters.set(stapelOrdner + '/' + name, bytes);
  // Copilot ✦ (WPP-B4): gepinnter KI-Kern (native/ki-kern/, Pin HERKUNFT.json) und die WPP-eigenen Module in EINEM Ordner mit
  // Prüfsumme im Namen (Service Worker des Kerns: Vorrat zuerst). Die relativen Importe bleiben unverändert; pro-copilot.js lädt den
  // Anschluss erst beim ersten Öffnen über <meta name="wpp-copilot-ki">.
  await kiKernPruefen();
  const copilot = new Map();
  for (const name of ['pro-copilot-ki.mjs', 'pro-copilot-maske.mjs', 'pro-copilot-vorbereiten.mjs', 'pro-copilot-lauf.mjs', 'pro-copilot-werkzeuge.mjs', 'pro-copilot-uebersetzen.mjs', 'pro-copilot-fremd.mjs', 'pro-copilot-sprache.mjs', 'pro-copilot-rufnummern.mjs', 'pro-copilot-namen.mjs']) copilot.set(name, await readFile(join(root, 'native', name)));
  for (const name of kiKernZiele) copilot.set('ki-kern/' + name, await readFile(join(root, 'native/ki-kern', name)));
  const copilotOrdner = 'copilot-' + digest(Buffer.concat([...copilot.keys()].sort().map(n => Buffer.concat([Buffer.from(n), copilot.get(n)])))).slice(0, 12);
  for (const [name, bytes] of copilot) adapters.set(copilotOrdner + '/' + name, bytes);
  const adapterUrl = name => 'native/' + name + '?v=' + digest(adapters.get(name));
  let html = contents.get('index.html').toString('utf8');
  html = replaceOnce(html, '<title>Workfloh PDF —', '<title>Workflow PDF Pro —');
  // Handy-Tasten (Klaus' Handy, 1.0.31, 22.12.2026: Unterleiste „Ausfüllen“ lag auf ||| ○ <): verlangt die Seite viewport-fit=cover, reicht
  // Capacitor (SystemBars, ab WebView 140) die Ränder an die Seite durch, und jedes Teil müsste selbst ausweichen – die meisten tun es nicht.
  // Ohne cover hält Android die ganze Seite über Tasten, Wischleiste und Aussparung, bei offener Tastatur ohne doppelten Abzug; das ist
  // genau der Weg, den ältere WebViews heute schon gehen. Im Kern bleibt die Angabe stehen (PWA).
  html = replaceOnce(html, 'content="width=device-width,initial-scale=1,viewport-fit=cover"', 'content="width=device-width,initial-scale=1"');
  html = replaceOnce(html, 'content="Workfloh PDF"', 'content="Workflow PDF Pro"');
  html = replaceOnce(html, 'Workfloh <b>PDF</b>', 'Workflow <b>PDF Pro</b>');
  // The native adapter already owns this opt-in and its stored preference.
  // Loading the newer web controller as well would create two independent
  // switches controlling the same Mycel responder. Keep all source bytes; only
  // the native entry page selects which existing adapter runs.
  html = replaceOnce(html, '<script defer src="assets/netz.js?v=5"></script>', '');
  // Kern 1.2.0 bringt „Stapel prüfen“ (assets/stapel.js) und den Lesekern-Anschluss (assets/lesekern-anschluss.js mit den
  // byte-gleichen assets/lesekern/*) selbst mit. In der App laufen die Pro-Anschlüsse native/native-lesekern.js (Windows-Vorgabe
  // „Genau“, Kasten „Texterkennung“) und native/native-stapel.mjs (Eingang-WorkflowPDF, Pro-Scanner, Android-Dienst):
  // sonst würde Tesseract doppelt umhüllt und es gäbe zwei Werkzeuge. Die Dateien bleiben im Bündel (der Service Worker des
  // Kerns legt sie vorab ab); app.js fragt WFP.Stapel und WFPLesekern nur, wenn vorhanden.
  for (const tag of ['<script defer src="assets/lesekern/seite-putzen.js?v=3"></script>', '<script defer src="assets/lesekern/paddle-leser.js?v=3"></script>',
    '<script defer src="assets/lesekern-anschluss.js?v=1"></script>', '<script defer src="assets/stapel.js?v=6"></script>',
    // PDF ohne Reste: in der App rechnet native/pro-pdf-rein.js (neuere Fassung, vor app.js). Der Anschluss des Kerns (assets/pdf-rein-anschluss.js)
    // bleibt: app.js ruft WFP.PdfRein beim Einlesen, Anhängen und Ausgeben ohne Prüfung auf; er nimmt window.WFPPdfRein, wie es da ist.
    '<script defer src="assets/pro-pdf-rein.js?v=2"></script>']) html = replaceOnce(html, tag, '');
  html = replaceOnce(html, '</head>', '<link rel="stylesheet" href="' + adapterUrl('pro-bedienung.css') + '">\n<link rel="stylesheet" href="' + adapterUrl('pro-ueberall.css') + '">\n<link rel="stylesheet" href="' + adapterUrl('pro-scanner.css') + '">\n<link rel="stylesheet" href="' + adapterUrl('native.css') + '">\n<link rel="stylesheet" href="' + adapterUrl('native-stapel.css') + '">\n<link rel="stylesheet" href="' + adapterUrl('pro-zeichen.css') + '">\n<link rel="stylesheet" href="' + adapterUrl('pro-video-handbuch.css') + '">\n<link rel="stylesheet" href="' + adapterUrl('native-bibliothek.css') + '">\n<link rel="stylesheet" href="' + adapterUrl('native-karten.css') + '">\n<link rel="stylesheet" href="' + adapterUrl('pro-markieren.css') + '">\n<link rel="stylesheet" href="' + adapterUrl('pro-zusammen.css') + '">\n<link rel="stylesheet" href="' + adapterUrl('native-dokument.css') + '">\n<link rel="stylesheet" href="' + adapterUrl('pro-text-aendern.css') + '">\n<link rel="stylesheet" href="' + adapterUrl('native-scan-ansicht.css') + '">\n<link rel="stylesheet" href="' + adapterUrl('native-einstellungen.css') + '">\n<link rel="stylesheet" href="' + adapterUrl('pro-copilot.css') + '">\n<link rel="stylesheet" href="' + adapterUrl('native-fenster.css') + '">\n<meta name="wpp-copilot-ki" content="native/' + copilotOrdner + '/pro-copilot-ki.mjs">\n</head>');
  // Classic deferred scripts preserve source execution order. The source worker stays intact:
  // model caches and share receipt must remain functional in the native host as well.
  // Versionsnummer (Klaus 2026-10-22): die Webversion trägt ihre eigene Nummer im Meta. In der App steht
  // dort zuerst nichts; native-bootstrap.js setzt die App-Nummer (Android-Paket bzw. Tauri) ein.
  // Demo-Modus: native-demo.js steht als ERSTES Skript im Kopf (nicht defer), vor jedem Skript des Kerns – nur so lenkt es
  // die Datenbank des Kerns um, bevor irgendwer sie öffnet.
  html = replaceOnce(html, '<meta charset="utf-8">\n', '<meta charset="utf-8">\n<script src="' + adapterUrl('native-demo.js') + '"></script>\n');
  const versionMeta = html.match(/<meta name="wfp-version" content="[^"]*"/g) || [];
  if (versionMeta.length !== 1) throw new Error('Native injection anchor changed: wfp-version');
  html = html.replace(versionMeta[0], '<meta name="wfp-version" content=""');
  const appTag = html.match(/<script defer src="assets\/app\.js\?v=\d+"><\/script>/g);
  if (appTag?.length !== 1) throw new Error('Native injection anchor changed: app.js');
  // Kern ab 1.2.19: app.js und die Hülle rufen WFP.Stand ohne Prüfung auf (beschädigte Dokumente, S.kaputt)
  const standTag = html.indexOf('src="assets/stand.js?v='); if (standTag < 0 || standTag > html.indexOf(appTag[0])) throw new Error('assets/stand.js muss vor app.js stehen');
  html = replaceOnce(html, appTag[0],
    ['native-texte.js','pro-bedienung.js','pro-hintergrund.js','pro-geraet.js','pro-zeichen.js',...lesekernFiles,'native-ocr-schrift.js','native-ocr.js','pro-markieren.js','pro-ziehen.js','pro-zusammen.js','pro-pdf-rein.js','native-pdf-rein.js','textkern/text-kern.js','textkern/text-bild.js','textkern/text-aendern.js','textkern/text-umgebung.js','pro-text-aendern.js','native-dokument.js','native-scan-gerade.js','native-seiten-gerade.js','native-scan-ansicht.js','native-aufheben.js','native-bootstrap.js','native-files.js','native-import.js','pro-transfer-contract.js','pro-transfer-store.js','native-durable-import.js','native-pro-transfers.js','native-pro-verbund.js','native-incoming.js','native-chrome.js','native-speech.js','native-translate.js',...vaultFiles,'native-updates.js','native-hintergrund.js','native-scan-direkt.js','native-sicherung.js','native-ohne-web.js','pro-scanner.js','pro-ueberall.js','native-ueberall.js','pro-chefcode.js','native-chefcode.js','native-netz.js','native-kopf.js','native-karten.js','native-bibliothek.js','native-sinn.js','pro-video-handbuch.js','native-video-handbuch.js','native-verbund-karte.js','native-angaben.js','native-ki-anschluss.js','native-vorlesen.js','pro-copilot.js','native-einstellungen.js','native-sprache-texte.js','native-fenster.js'].map(name=>'<script defer src="'+adapterUrl(name)+'"></script>').join('\n')+'\n<script type="module" src="'+adapterUrl('native-sprache.mjs')+'"></script>\n<script type="module" src="'+adapterUrl('native-stapel.mjs')+'"></script>\n'+appTag[0]);
  // Impressum & Datenschutz: der Kern beschreibt Basic. Was Pro als App darüber hinaus tut, hängt die Hülle hinten an (native/datenschutz-app.html);
  // der Satz „Mit KI übersetzen“ nur, wenn der Kern die Maske wirklich benutzt (WFP.kiMaske, ab 1.2.14). Die Web-Version setzt ihren eigenen Text ein.
  let impressum = contents.get('impressum.html').toString('utf8');
  impressum = replaceOnce(impressum, '<h3>5. API-Schlüssel</h3>', '<p>Was für Workflow PDF Pro zusätzlich oder anders gilt, steht unten unter <a href="#pro">Workflow PDF Pro</a>.</p>\n<h3>5. API-Schlüssel</h3>');
  impressum = replaceOnce(impressum, '</main>', datenschutzText((await readFile(join(root, 'native/datenschutz-app.html'), 'utf8')), contents) + '</main>\n<script defer src="' + adapterUrl('native-datenschutz.js') + '"></script>');
  const receipt = { sourceCommit: manifest.commit, coreByteIdenticalExcept: ['index.html: native branding, adapter tags, native network controller instead of web network script tag, native Lesekern/Stapel adapters instead of the core tags (lesekern-anschluss.js, stapel.js, pro-pdf-rein.js), empty wfp-version (filled by the app), demo-mode switch (native-demo.js) as first head script', 'impressum.html: additional section for the app (native/datenschutz-app.html) and one script, core text unchanged'], files: [] };
  const inhalt = new Map();
  for (const file of selected) {
    const bytes = file.path === 'index.html' ? Buffer.from(html) : file.path === 'impressum.html' ? Buffer.from(impressum) : contents.get(file.path);
    inhalt.set(file.path, bytes);
    receipt.files.push({ path: file.path, sha256: digest(bytes), sourceSha256: file.sha256 });
  }
  for (const [name, bytes] of adapters) inhalt.set('native/' + name, bytes);
  inhalt.set('CAPACITOR-LICENSE', await readFile(join(root, 'node_modules/@capacitor/core/LICENSE')));
  inhalt.set('native-bundle.json', Buffer.from(JSON.stringify(receipt, null, 2) + '\n'));
  await buendelAblegen(inhalt, out);
  console.log('Local native bundle: ' + selected.length + ' public source files; source ' + manifest.commit);
  return receipt;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await prepareWeb();

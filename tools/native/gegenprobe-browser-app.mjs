// Gegenprobe zu tools/native/test-browser-app.mjs: jede Sabotage muss ROT werden, die Kontrolle grün bleiben. Je Fall ein eigener Bau in einem eigenen Ordner.
// NUR_FALL=… wählt, GLEICHZEITIG=n (Vorgabe 3) Fälle nebeneinander.
// ANKER-ORT: www-browser (node tools/native/prepare-pwa.mjs --alle; anker-pruefen.mjs sieht dort nach)
import { spawn } from 'node:child_process';
import { cp, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root, digest } from './prepare-web.mjs';
import { grundVon } from './gp-grund.mjs';
const R = 'native/web/raum.js', SW = 'sw.js', T = 'index.html', H = 'native/web/uebernahme.js', M = 'manifest.webmanifest';
const FAELLE = [
  { name: 'Kontrolle', teil: 'ALBPR', gruen: true },
  { name: 'Kontrolle gleiche Kennung', teil: 'FGHI', gruen: true },
  { name: 'Weiche schreibt die Seite mitten in „load“ neu: die App läuft nur halb an', teil: 'I', datei: T, alt: 'const danach = () => setTimeout(r, 0);', neu: 'const danach = r;' },
  { name: 'Dokumente der alten App unter eigenem Namen (leere Bibliothek)', teil: 'B', datei: R, alt: 'WorkflohPDF1|WorkflohPDFStapel1|', neu: '' },
  { name: 'Einstellungen der alten App nicht geteilt', teil: 'B', datei: R, alt: '|wfpdf_\\w+|', neu: '|' },
  { name: 'Pro-Einstellungen überschreiben die der alten App', teil: 'P', datei: R, alt: 'if (lesen(ziel) === null) roh.setItem', neu: 'roh.setItem' },
  { name: 'Einstellungen der Pro-Web-Version fehlen', teil: 'P', datei: R, alt: 'if (BISHER) einstellungenHolen(window.localStorage, roh);', neu: 'if (BISHER) alt.lesen = k => roh.getItem.call(window.localStorage, BISHER + k);' },
  { name: 'eigene Feldarten der Pro-Web-Version fehlen', teil: 'P', datei: R, alt: 'if (neu.length) {', neu: 'if (false) {' },
  { name: 'Weiche fehlt: neue Seite unter dem alten Dienst', teil: 'C', datei: T, alt: 'if (!D || !D.controller || marke.content) return;', neu: 'return;' },
  { name: 'umschalten, obwohl ein zweites Fenster offen ist', teil: 'C', datei: SW, alt: "c.frameType !== 'nested').length <= 1", neu: "c.frameType !== 'nested').length <= 9" },
  { name: 'neuer Dienst räumt fremde Vorräte', teil: 'C', datei: SW, alt: '&& /^\\d+$/.test(n.slice(ABLOESEN.length))', neu: '' },
  { name: 'alte Programmdateien bleiben liegen', teil: 'C', datei: SW, alt: '(ABLOESEN && n.startsWith(ABLOESEN)', neu: '(false && n.startsWith(ABLOESEN)' },
  { name: 'unvollständig geladen gilt als fertig', teil: 'C', datei: SW, alt: 'antwort(pfad, bytes || await holen(pfad, soll))', neu: 'antwort(pfad, bytes || await holen(pfad, soll).catch(() => new ArrayBuffer(0)))' },
  { name: 'Übernahme fehlt ganz', teil: 'P', datei: H, alt: "const alt = await A.oeffnen('WorkflohPDF1'); if (!alt) return;", neu: 'const alt = null; if (!alt) return;' },
  { name: "Übernahme überschreibt dieselbe Kennung", teil: 'P', datei: H, alt: "if (!da.docs[0]) {", neu: "if (true) {" },
  { name: "andere Fassung fällt still weg", teil: 'P', datei: H, alt: "else if (u) streit = true;", neu: "" },
  { name: "Übernahme löscht in der Pro-Web-Version", teil: 'P', datei: H, alt: "await schreiben(neu, roh, da); await fertig(); return true;", neu: "await schreiben(neu, roh, da); await fertig(); await zug(alt, ['docs'], 'readwrite', f => { f('docs').delete(id); }); return true;" },
  { name: 'aufgehobene Fassungen fehlen', teil: 'P', datei: H, alt: "f('files').getAll(bereich(id, '~'))", neu: "f('files').getAll(bereich(id, '!'))" },
  { name: 'zuletzt Getipptes fehlt', teil: 'P', datei: H, alt: 'roh.docs[0] = mitNotstand(roh.docs[0]);', neu: '' },
  { name: 'Ordner fehlen', teil: 'P', datei: H, alt: "if (o) await zug(neu, ['folders']", neu: "if (false) await zug(neu, ['folders']" },
  { name: "Gelöschtes kommt wieder", teil: 'P', datei: H, alt: "ab[k] !== merker?.teile?.[k]", neu: "true" },
  { name: 'nicht in einem Zug: halbe Dokumente', teil: 'R', datei: H, alt: "try { aus = tun(n => x.objectStore(n)); } catch (e) { wurf = e; x.abort(); }", neu: 'try { aus = tun(n => x.objectStore(n)); } catch (e) { nein(e); }' },
  { name: 'Speicher voll wird verschwiegen', teil: 'R', datei: H, alt: "if (stand.offen) melde(", neu: 'if (false) melde(' },
  { name: 'offener Stapel fehlt', teil: 'R', datei: H, alt: "await stapel(merk)", neu: 'await Promise.resolve()' },
  { name: "Abweichendes gilt als schon da, nur Name, Felder und PDF zählen (Befund A)", teil: 'G', datei: H, alt: "if (u === 'dazu') dazu[k] = dort[k]; else if (u) streit = true;", neu: "if (u && /^(docs\\.(name|fields)|files)$/.test(k)) streit = true;" },
  { name: "schon Übernommenes kommt nicht nach (Befund B)", teil: 'G', datei: H, alt: "if (!anders.length) return false;", neu: "if (merker || !anders.length) return false;" },
  { name: "geänderter Seitentext fällt nicht auf (Befund C)", teil: 'G', datei: H, alt: "dazu('texte', teile.texte[0]);", neu: "" },
  { name: "aufgehobene Fassung fällt nicht auf", teil: 'G', datei: H, alt: "m['files' + k.slice(id.length)] = s;", neu: "if (k === id) m.files = s;" },
  { name: "Arbeit hier macht eine zweite Fassung", teil: 'G', datei: H, alt: "ab[k] !== merker?.teile?.[k]", neu: "true" },
  { name: "was die App selbst mitschreibt, macht eine andere Fassung", teil: 'G', datei: H, alt: "return vonSelbst(k, dort) ? '' : 'streit';", neu: "return 'streit';" },
  { name: "Gelöschtes kommt wegen eines neuen Zeitstempels wieder", teil: 'G', datei: H, alt: "if (merker && anders.every(", neu: "if (false && anders.every(" },
  { name: "Briefkopf von Hand gilt weniger als der von selbst gelesene", teil: 'G', datei: H, alt: "return !hier[h] ? 'dazu'", neu: "return !hier[h] ? 'streit'" },
  { name: "Rest eines gelöschten Dokuments blockiert", teil: 'G', datei: H, alt: "beiseite[n] = (reste?.[n] || [])", neu: "beiseite[n] = []" },
  { name: "Rest eines gelöschten Dokuments wird gelöscht", teil: 'G', datei: H, alt: "f(n).add({ ...s, id: weg + s.id.slice(id.length) });", neu: "" },
  { name: "offenes Dokument nimmt das Ergänzte wieder weg", teil: 'G', datei: H, alt: "if (ds.length) await window.WPPDocAendern(id, setzen(ds));", neu: "" },
  { name: "eben gesetztes Feld im offenen Dokument: falsches „alles übernommen“", teil: 'F', datei: H, alt: "if (!gleich(off[k], v)) throw", neu: "if (false) throw" },
  { name: "Merkliste alter Bauart hält ein Dokument für immer auf", teil: 'F', datei: H, alt: "merker?.teile?.[k]", neu: "merker?.teile[k]" },
  { name: "Stapel ohne Platz wird verschwiegen", teil: 'H', datei: H, alt: ".catch(e => gescheitert('Stapel ' + id, e));", neu: ".catch(() => {});" },
  { name: "wartende Markierung wird verschwiegen", teil: 'H', datei: H, alt: "if (stand.striche) return t('satzStriche');", neu: "" },
  { name: "gescheitertes Nachsehen sieht aus wie „nichts da“", teil: 'H', datei: H, alt: "if (stand.fehler) return t('satzFehler');", neu: "" },
  { name: '„Pro“ im Kopf', teil: 'N', datei: 'native/native-bibliothek.js', alt: '</span> <small>PDF</small>', neu: '</span> <small>PDF Pro</small>' },
  { name: '„Pro-App“ in einem Hinweis, nur Arabisch', teil: 'N', datei: 'native/pro-chefcode.js', alt: "'التطبيقات في نفس", neu: "'تطبيقات Pro في نفس" },
  { name: 'Manifest nennt „Pro“', teil: 'A', datei: M, alt: '"short_name": "Workflow PDF"', neu: '"short_name": "PDF Pro"' },
  { name: 'Logo der alten App (roter Rahmen)', teil: 'L', bild: 'icons/icon-512.png', von: 'upstream/workflow-pdf/icons/icon-512.png' },
  { name: 'maskable zu groß', teil: 'L', bild: 'icons/icon-512-maskable.png', von: 'native/web/icons-browser/icon-512.png' },
  { name: 'Rückweg: Dokumente nur in der neuen App', teil: 'D', datei: R, alt: 'WorkflohPDF1|WorkflohPDFStapel1|', neu: '' },
  { name: 'Nummer der Datenbank erhöht: die alte App ist ausgesperrt', teil: 'E', datei: 'assets/db.js', alt: 'const DB_VER = 3;', neu: 'const DB_VER = 4;' },
  { name: "Platz wird vorher nicht geprüft", teil: 'R', datei: H, alt: "await platz(roh); await inOrdner(); await schreiben(neu, roh, da);", neu: "await inOrdner(); await schreiben(neu, roh, da);" },
  { name: 'Übersetzen mit KI ohne Maske, obwohl der Datenschutz es verspricht', teil: 'S', datei: 'native/native-ki-anschluss.js', alt: 'W.kiMaske = {', neu: 'W.kiMaskeAus = {' },
  { name: 'früher Wechsel des Dienstes bleibt unbemerkt', teil: 'D', datei: T, alt: "D.addEventListener('controllerchange', halb); ", neu: "" },
  { name: 'halbe App: fehlende Dateien beim Laden bleiben unbemerkt', teil: 'D', datei: T, alt: "addEventListener('error', fehlt, true); ", neu: "" },
  { name: 'Weiterleitung löscht die Dokumente', teil: 'W', weiter: true, datei: 'sw.js', alt: 'await self.clients.claim();', neu: "await self.clients.claim(); indexedDB.deleteDatabase('wpp-web:WorkflohPDF1');" },
  { name: 'Weiterleitung lässt eine halb geladene alte Seite stehen', teil: 'W', weiter: true, datei: 'sw.js', alt: "await c.navigate('../Workflow-PDF/').catch(() => {});", neu: ';' },
  { name: 'Weiterleitung hält jede Seite acht Sekunden an', teil: 'W', weiter: true, datei: 'sw.js', alt: 'setTimeout(nachzuegler, 8000);', neu: 'await new Promise(r => setTimeout(r, 8000)); await nachzuegler();' },
  { name: 'Weiterleitung nicht ohne Netz', teil: 'W', weiter: true, datei: 'sw.js', alt: '.catch(() => caches.match(SEITE))', neu: '' }
];
const wahl = FAELLE.filter(f => f.gruen || !process.env.NUR_FALL || f.name.includes(process.env.NUR_FALL)); let gefangen = 0, durch = 0, tot = 0;
async function fall(f) {
  const dort = await mkdtemp(join(tmpdir(), 'wpdf-gp-')); await cp(join(root, f.weiter ? 'www-weiter' : 'www-browser'), dort, { recursive: true });
  try {
    if (f.bild) await writeFile(join(dort, f.bild), await readFile(join(root, f.von)));
    if (f.datei) {
      const alt = await readFile(join(dort, f.datei), 'utf8'); let neu = alt;
      for (const [a, n] of [[f.alt, f.neu], [f.alt2, f.neu2]]) { if (a === undefined) continue; if (neu.split(a).length !== 2) { console.log('TOT  ', f.name); tot++; return; } neu = neu.replace(a, () => n); }
      await writeFile(join(dort, f.datei), neu);
      if (f.datei !== SW && !f.weiter) { const sw = await readFile(join(dort, 'sw.js'), 'utf8'); await writeFile(join(dort, 'sw.js'), sw.replaceAll(digest(Buffer.from(alt)), digest(Buffer.from(neu)))); }   // sonst fiele nur die Prüfsumme auf
    }
    const t0 = Date.now(), r = await new Promise(ja => { const c = spawn(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-browser-app.mjs')], { env: { ...process.env, [f.weiter ? 'WEITER' : 'BROWSER_APP']: dort, TEIL: f.teil } }); let stdout = '', stderr = ''; c.stdout.on('data', d => { stdout += d; }); c.stderr.on('data', d => { stderr += d; }); const uhr = setTimeout(() => c.kill('SIGKILL'), 240000); c.on('close', status => { clearTimeout(uhr); ja({ status, stdout, stderr }); }); });
    const rot = r.status !== 0, s = Math.round((Date.now() - t0) / 1000) + ' s';
    if (f.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', f.name, s, rot ? r.stdout.slice(-1500) : ''); if (rot) durch++; } else if (rot) { gefangen++; console.log('ROT  ', f.name, '— gefangen', s, '·', grundVon(r)); } else { durch++; console.log('GRÜN ', f.name, '— DURCHGERUTSCHT', s); }
  } finally { await rm(dort, { recursive: true, force: true }); }
}
const offen = [...wahl]; await Promise.all(Array.from({ length: Number(process.env.GLEICHZEITIG || 3) }, async () => { for (let f; (f = offen.shift());) await fall(f); }));
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);

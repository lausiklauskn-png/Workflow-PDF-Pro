// Gegenprobe zu test-kaputt.mjs: jede Sabotage muss die Probe ROT machen, das unveränderte Bündel bleibt grün. Je Fall eine Kopie des Bündels.
// NUR_FALL="…" fährt nur Fälle, deren Name das enthält. Drei Fälle laufen nebeneinander.
import { grundVon } from './gp-grund.mjs';
import { spawn } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = join(root, 'www'), S = 'native/native-stapel.mjs', V = 'native/native-vault.js', P = 'native/native-pdf-rein.js';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: '', gruen: true },
  { name: 'stand.js fehlt im Bündel', teil: 'A', datei: 'index.html', alt: '<script defer src="assets/stand.js?v=2"></script>', neu: '' },
  { name: 'Stapel legt Briefe ohne Felder ab', teil: 'B', datei: S, alt: 'd.name = name; d.briefkopf = kopf;', neu: 'delete d.fields; d.name = name; d.briefkopf = kopf;' },
  { name: 'Briefkopf in falscher Form', teil: 'B', datei: S, alt: "datum: b.datum ? { wert: b.datum, fund:", neu: "datum: b.datum ? b.datum : { wert: b.datum, fund:", auch: [["fund: L('Stapel prüfen', 'stack check') } : null, absender", "fund: L('Stapel prüfen', 'stack check') }, absender"]] },
  { name: 'Kopie nach einem Absturz ohne Felder', teil: 'B', datei: V, alt: 'pages:seitenAus(jetzt.pages,x.record.pages)};d.fields=felderAuf(x.record.fields,d.pages.length);', neu: 'pages:seitenAus(jetzt.pages,x.record.pages)};delete d.fields;' },
  { name: 'Umbauen lässt die Seitenliste weg', teil: 'B', datei: 'native/native-dokument.js', alt: 'x.pages = k(pages); x.thumb = thumb;', neu: 'delete x.pages; x.thumb = thumb;' },
  { name: 'eigene Liste nach dem Ablegen (wie bis 1.0.36)', teil: 'D', datei: S, alt: 'const neuLaden = () => W().ladeBibliothek();', neu: "const neuLaden = async () => { const S = W().S; S.docs = (await DB().all('docs')).sort((x, y) => (y.updatedAt || '').localeCompare(x.updatedAt || '')); W().suche.zeichneBibliothek(); };" },
  { name: 'Sicherung ohne beschädigte', teil: 'E', datei: 'native/native-sicherung.js', alt: "docs = await db.all('docs');", neu: "docs = (await db.all('docs')).filter(d => !welt.WFP.Stand.schaden(d));" },
  { name: 'Frage vor dem Sichern übergeht beschädigte', teil: 'E', datei: 'native/native-sicherung.js', alt: ', ...(welt.__wfpdf?.S?.kaputt || [])]', neu: ']' },
  { name: 'Vermerk an beschädigten wird nicht gefunden', teil: 'E', datei: P, alt: '.concat(S.kaputt || [])', neu: '' },
  { name: 'Name in falscher Form in der Frage', teil: 'E', datei: P, alt: '(St ? St.alsText(n) : n) || id', neu: 'n || id' },
  { name: 'Tresor-Verzeichnis ohne beschädigte', teil: 'F', datei: 'native/native-tresorordner.js', alt: "      let groesse=0,sha256='';", neu: "      if(window.WFP.Stand.schaden(d))continue;let groesse=0,sha256='';" },
  { name: 'Name in falscher Form im Verzeichnis', teil: 'F', datei: 'native/native-tresorordner.js', alt: "window.WFP.Stand.alsText(d.name).trim()||'Dokument'", neu: "String(d.name||'Dokument')" },
  { name: 'Original eines beschädigten gilt als Rest', teil: 'F', datei: 'native/native-aufheben.js', alt: "keys = (await db.keys('files')).map(String), docs = new Set((await db.keys('docs')).map(String))", neu: "keys = (await db.keys('files')).map(String).filter(k => k.includes('~')), docs = new Set(window.__wfpdf.S.docs.map(d => d.id))" },
  { name: 'Einstellungen: nur beschädigte = nichts zu sichern', teil: 'F', datei: 'native/native-einstellungen.js', alt: '...(S?.kaputt || [])]', neu: ']' },
  { name: 'Umzug lässt beschädigte zurück', teil: 'G', datei: 'native/vault-migration.js', alt: "        const info = await bridge.info({ location, store, id });\n", neu: "        if (store === 'docs' && g.WFP.Stand.schaden(record)) continue; const info = await bridge.info({ location, store, id });\n" },
  { name: 'beschädigtes Dokument hält die Ablage nach einem Absturz zu', teil: 'H', datei: V, alt: 'd.fields=felderAuf(x.record.fields,d.pages.length);\n', neu: 'd.fields=(x.record.fields||[]).filter(f=>(f.page||0)<jetzt.pages.length);\n' },
  { name: 'Einträge in falscher Form gehen in der Kopie verloren', teil: 'H', datei: V, alt: ':felder||[];', neu: ':[];' },
  { name: 'Seitenangaben kommen nicht in den Datensatz', teil: 'J', datei: 'native/native-ocr.js', alt: 'if (!id || window.__lueckenBleiben) return Promise.resolve();', neu: 'return Promise.resolve();' },
  { name: 'Textschicht ohne Nachsehen fehlt', teil: 'J', datei: 'native/native-ocr.js', alt: "    await window.WPPLuecken(id);\n    var rec", neu: '    var rec' },
  { name: 'Lücken in Beschädigtem gefüllt', teil: 'J', datei: 'native/native-ocr.js', alt: 'return !!x && !WFP.Stand.schaden(x) && (', neu: 'return !!x && (typeof x.pages === "string" ? !(x.pages = null) : true) && (' },
  { name: 'Anhängen ohne Nachsehen: alte Seiten fallen weg', teil: 'J', datei: 'native/native-dokument.js', alt: "      await window.WPPLuecken(id); var offen = s.doc && s.doc.id === id, d = offen", neu: "      var offen = s.doc && s.doc.id === id, d = offen", auch: [["      if (!d.pages || !d.pages.length) throw new Error('Die Seiten dieses Dokuments lassen sich nicht lesen.');", '']] },
  { name: 'Teilen ohne Seitenangaben: Einträge fehlen still', teil: 'K', datei: 'native/native-dokument.js', alt: "        if ((d.fields || []).length) d = await mitSeiten(d);\n", neu: '', auch: [["if (!await hinweisFrage(liste.map(", "if (false && !await hinweisFrage(liste.map("]] },
  { name: 'PDF nicht zu lesen: trotzdem ohne Einträge geteilt', teil: 'K', datei: 'native/native-dokument.js', alt: "if (!d.pages.length) throw new Error('Die Seiten von", neu: "if (false) throw new Error('Die Seiten von" },
  { name: 'Liste neu geladen: altes Objekt ohne Seiten', teil: 'K', datei: 'native/native-dokument.js', alt: "await window.WPPLuecken(d.id); d = docsZu([d.id])[0] || d;\n    if (!d.pages || !d.pages.length) {", neu: "await window.WPPLuecken(d.id);\n    if (!d.pages) {" },
  { name: 'Teilen aus der Bibliothek: Hinweis fehlt', teil: 'K', datei: 'native/native-dokument.js', alt: "if (!await hinweisFrage(liste.map(", neu: "if (false && !await hinweisFrage(liste.map(" },
  { name: 'Weitergeben im Dokument: Hinweis fehlt', teil: 'K', datei: 'native/native-dokument.js', alt: "if (!await hinweisFrage([{ hinweise: ohneRestSatz(gebaut.hinweise) }])) return;", neu: '' },
  { name: 'Kern und Hülle tragen beide nach', teil: 'K', datei: 'native/native-bibliothek.js', alt: "    bereicheAbgleichen();\n  }\n  const planen", neu: "    bereicheAbgleichen(); if (window.__auf != null) for (const x of window.__wfpdf.S.docs) if (!x.pages.length) void window.WPPLuecken(x.id);\n  }\n  const planen" }
];
async function kopie(f) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-kap-gp-'));
  const echt = new Set(['native', ...(f.datei?.includes('/') ? [f.datei.split('/')[0]] : [])]);   // diese Ordner als echte Ordner, sonst schriebe die Sabotage durch den Verweis ins Bündel
  for (const e of await readdir(WWW)) { if (e === f.datei) continue; if (!echt.has(e)) { await symlink(join(WWW, e), join(ziel, e)); continue; }
    await mkdir(join(ziel, e)); for (const x of await readdir(join(WWW, e))) if (e + '/' + x !== f.datei) await symlink(join(WWW, e, x), join(ziel, e, x)); }
  if (f.datei) { const s = await readFile(join(WWW, f.datei), 'utf8'); if (s.split(f.alt).length !== 2) throw new Error('Anker ' + (s.split(f.alt).length - 1) + '-mal'); await mkdir(dirname(join(ziel, f.datei)), { recursive: true }); let neu = s.replace(f.alt, () => f.neu); for (const [a, n] of f.auch || []) { if (neu.split(a).length !== 2) throw new Error('zweiter Anker ' + (neu.split(a).length - 1) + '-mal'); neu = neu.replace(a, () => n); } await writeFile(join(ziel, f.datei), neu); }
  return ziel;
}
const fahren = (ziel, teil) => new Promise(r => { let stdout = ''; const p = spawn(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-kaputt.mjs')], { env: { ...process.env, WWW: ziel, FOTOS: '', TEIL: teil }, timeout: 300000 }); p.stdout.on('data', d => stdout += d); p.stderr.on('data', d => stdout += d); p.on('close', status => r({ status, stdout, stderr: '' })); });
const nur = process.env.NUR_FALL || '', liste = FAELLE.filter(f => !nur || f.name.includes(nur)); let gefangen = 0, durch = 0, tot = 0;
async function reihe() {
  for (let f; (f = liste.shift());) {
    let ziel; try { ziel = await kopie(f); } catch (e) { tot++; console.log('TOT  ', f.name, '—', e.message); continue; }
    const r = await fahren(ziel, f.teil), rot = r.status !== 0; await rm(ziel, { recursive: true, force: true });
    if (f.gruen) { if (rot) durch++; console.log(rot ? 'ROT  ' : 'GRÜN ', f.name, rot ? '— ' + grundVon(r) : ''); }
    else if (rot) { gefangen++; console.log('ROT  ', f.name, '— gefangen:', String(grundVon(r)).slice(0, 140)); }
    else { durch++; console.log('GRÜN ', f.name, '— DURCHGERUTSCHT'); }
  }
}
await Promise.all([reihe(), reihe(), reihe()]);
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);

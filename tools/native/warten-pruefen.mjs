#!/usr/bin/env node
// Macht Proben rot, die waitForFunction ein Versprechen geben: Playwright wartet dann nicht (Grund und Ersatz: warten.mjs).
// Geprüft wird das ganze erste Argument jedes Aufrufs, auch über mehrere Zeilen: async, await, .then(, Promise und der Speicher WFP.DB
// (liefert immer Versprechen). Eine Funktion mit Namen wird in derselben Datei nachgeschlagen.
// node tools/native/warten-pruefen.mjs            (Exit 1 bei einer Stelle)
// node tools/native/warten-pruefen.mjs --gegenprobe   (falsche Muster müssen gefunden, richtige durchgelassen werden)
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const VERSPRECHEN = /\basync\b|\bawait\b|\.then\s*\(|\bPromise\b|\bDB\s*\.\s*(?:get|getFile|all|keys|put|putFile|aendern|del)\s*\(/;

/* Text und Kommentare durch Leerzeichen ersetzen (gleiche Länge); ${…} in Vorlagen bleibt Code. Eine Regex wird am Zeichen davor erkannt. */
export function nurCode(s) {
  const aus = s.split(''), leer = (a, b) => { for (let i = a; i < b; i++) if (aus[i] !== '\n') aus[i] = ' '; }; let i = 0;
  const lauf = ende => {
    let tief = 0, davor = '';
    while (i < s.length) {
      const c = s[i], a = i;
      if (ende && c === '}' && !tief) return;
      if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; leer(a, i); continue; }
      if (c === '/' && s[i + 1] === '*') { i = s.indexOf('*/', i + 2); i = i < 0 ? s.length : i + 2; leer(a, i); continue; }
      if (c === '"' || c === "'") { i++; while (i < s.length && s[i] !== c && s[i] !== '\n') i += s[i] === '\\' ? 2 : 1; i++; leer(a, i); davor = '"'; continue; }
      if (c === '`') { i++; let von = a; while (i < s.length && s[i] !== '`') { if (s[i] === '\\') { i += 2; continue; } if (s[i] === '$' && s[i + 1] === '{') { leer(von, i + 2); i += 2; lauf(true); von = i; } i++; } i++; leer(von, i); davor = '"'; continue; }
      if (c === '/' && (/[(,=:[!&|?{};+\-*%~^<>]/.test(davor) || !davor || /\b(?:return|typeof|case|of|in)\s*$/.test(s.slice(Math.max(0, i - 12), i)))) {
        i++; let k = false; while (i < s.length && s[i] !== '\n' && (k || s[i] !== '/')) { if (s[i] === '[') k = true; if (s[i] === ']') k = false; i += s[i] === '\\' ? 2 : 1; } i++; leer(a, i); davor = '"'; continue; }
      if (c === '{') tief++; if (c === '}') tief--; if (/\S/.test(c)) davor = c; i++;
    }
  };
  lauf(false); return aus.join('');
}
function erstesArgument(code, i) { const von = i; for (let tief = 0; i < code.length; i++) { const c = code[i]; if ('([{'.includes(c)) tief++; else if (')]}'.includes(c)) { if (!tief) break; tief--; } else if (c === ',' && !tief) break; } return code.slice(von, i).trim(); }
export function stellen(s) {
  const code = nurCode(s), aus = [];
  for (const m of code.matchAll(/\bwaitForFunction\s*\(/g)) {
    let arg = erstesArgument(code, m.index + m[0].length);
    if (/^[A-Za-z_$][\w$]*$/.test(arg)) { const d = new RegExp('(?:\\b(?:const|let|var)\\s+' + arg.replace(/\$/g, '\\$') + '\\s*=\\s*)').exec(code), f = new RegExp('\\basync\\s+function\\s+' + arg.replace(/\$/g, '\\$') + '\\b').test(code); if (f) arg = 'async'; else if (d) arg = erstesArgument(code, d.index + d[0].length).split(';\n')[0]; }
    if (VERSPRECHEN.test(arg)) aus.push({ zeile: code.slice(0, m.index).split('\n').length, text: arg.replace(/\s+/g, ' ').slice(0, 140) });
  }
  return aus;
}
function dateien(ordner, l = []) { for (const e of readdirSync(join(root, ordner), { withFileTypes: true })) { if (e.name === 'node_modules' || e.name.startsWith('.')) continue; const p = join(ordner, e.name); if (e.isDirectory()) dateien(p, l); else if (/\.(mjs|cjs|js)$/.test(e.name)) l.push(p); } return l; }

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--gegenprobe')) {
    const falsch = ["await page.waitForFunction(async id => (await WFP.DB.get('docs', id)).x, A);", "page.waitForFunction(\n  // Hinweis (\n  id => WFP.DB.get('texte', id)\n    .then(r => !!r), id)", 'page.waitForFunction(() => new Promise(r => r(false)))', "const da = async () => false;\nawait page.waitForFunction(da);", 'async function da() { return false; }\npage.waitForFunction(da)', "page.waitForFunction(() => 'a)' && /\\)/.test(x) && WFP.DB.getFile(x))", 'const w = `${page.waitForFunction(async () => 1)}`;', 'page.waitForFunction(async function () { return false; }, null, { timeout: 5 })'];
    const richtig = ["await page.waitForFunction(() => window.a === 1).then(() => true, () => false);", "// page.waitForFunction(async () => false)\nconst t = 'waitForFunction(async';", "await page.waitForFunction(id => window.S.doc?.id === id, await id());", "const da = () => window.x;\nawait page.waitForFunction(da);\nconst b = async () => 1;", "page.waitForFunction(() => document.body.textContent.includes('async Promise .then('))"];
    let rot = 0; falsch.forEach(x => { if (stellen(x).length !== 1) { rot++; console.log('NICHT GEFUNDEN:', x); } }); richtig.forEach(x => { if (stellen(x).length) { rot++; console.log('ZU UNRECHT ROT:', x); } });
    // warteOder: nennt den Fehler nur, wenn derselbe Zustand ununterbrochen steht; sonst zählt die Frist, und gp-grund kennzeichnet sie als ZEIT
    const { warteOder } = await import('./warten.mjs'), { ZEIT } = await import('./gp-grund.mjs'), folge = async (werte) => { let k = 0; const seite = { isClosed: () => false, evaluate: async () => werte[Math.min(k++, werte.length - 1)] }; try { await warteOder(seite, 'was', null, null, { frist: 150, takt: 1, mal: 3 }); return 'gut'; } catch (e) { return e.code === 'ERR_ASSERTION' ? e.message : ZEIT.test(e.message) ? 'ZEIT' : 'ohne Kennzeichen: ' + e.message; } };
    for (const [werte, soll] of [[['steht', 'steht', true], 'gut'], [['steht', 'steht', false, 'steht', 'steht', true], 'gut'], [['a', 'b', 'a', 'b', true], 'gut'], [['a', 'steht'], 'was: steht'], [[false], 'ZEIT']]) { const ist = await folge(werte); if (ist !== soll) { rot++; console.log('warteOder', werte, 'soll', soll, 'ist', ist); } }
    console.log(`Gegenprobe: ${falsch.length} falsche, ${richtig.length} richtige Muster, ${rot} daneben`); process.exit(rot ? 1 : 0);
  }
  let n = 0, aufrufe = 0; const alle = [...dateien('tools'), ...dateien('windows')];
  for (const p of alle) { const s = readFileSync(join(root, p), 'utf8'); if (!s.includes('waitForFunction') || p.endsWith('warten-pruefen.mjs')) continue; aufrufe += (nurCode(s).match(/\bwaitForFunction\s*\(/g) || []).length; for (const x of stellen(s)) { n++; console.log(`${relative('.', p)}:${x.zeile}  waitForFunction bekommt ein Versprechen und wartet nicht → warteBis aus tools/native/warten.mjs\n    ${x.text}`); } }
  console.log(`${aufrufe} Aufrufe von waitForFunction geprüft, ${n} falsch`); process.exit(n ? 1 : 0);
}

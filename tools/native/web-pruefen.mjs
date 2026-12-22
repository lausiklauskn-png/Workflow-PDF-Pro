// Ausgelieferte Web-Version mit dem geprüften Bau vergleichen: jede Datei aus den Listen des Service Workers von außen laden, SHA-256 gleich?
// node tools/native/web-pruefen.mjs <Ordner des Baus> <Adresse mit / am Ende> [höchstens Sekunden warten, bis die Fassung da ist]
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
const [bau, adresse, frist = '0'] = process.argv.slice(2);
if (!bau || !adresse?.endsWith('/')) { console.error('Ordner und Adresse (mit / am Ende) angeben.'); process.exit(2); }
const summe = b => createHash('sha256').update(b).digest('hex'), marke = Date.now().toString(36), ende = Date.now() + Number(frist) * 1000;
const hol = async p => { const r = await fetch(adresse + p + '?pruefung=' + marke + Math.random().toString(36).slice(2, 6), { cache: 'no-store' }); if (!r.ok) throw new Error(r.status + ' ' + p); return Buffer.from(await r.arrayBuffer()); };
const soll = JSON.parse(await readFile(join(bau, 'version.json'), 'utf8')), sw = await readFile(join(bau, 'sw.js'), 'utf8');
for (;;) {
  let da = null; try { da = JSON.parse(await hol('version.json')); } catch (e) { da = { fassung: String(e.message) }; }
  if (da.fassung === soll.fassung) break;
  if (Date.now() >= ende) { console.error(`ROT: ausgeliefert ist „${da.fassung}“, erwartet „${soll.fassung}“.`); process.exit(1); }
  await new Promise(r => setTimeout(r, 10000));
}
const [, a, b] = /SCHALE = (\{.*?\}), MODELLE = (\{.*?\});/.exec(sw), liste = Object.entries({ ...JSON.parse(a), ...JSON.parse(b), 'sw.js': summe(Buffer.from(sw)) });
const offen = [...liste], fehler = [];
await Promise.all(Array.from({ length: 8 }, async () => { for (let e; (e = offen.shift());) { let grund = ''; for (let v = 0; v < 3; v++) { try { grund = summe(await hol(e[0])) === e[1] ? '' : 'Inhalt anders'; } catch (x) { grund = String(x.message); } if (!grund) break; await new Promise(r => setTimeout(r, 1000 * v)); } if (grund) fehler.push(e[0] + ': ' + grund); } }));
if (fehler.length) { console.error('ROT:\n' + fehler.join('\n')); process.exit(1); }
console.log(`Web-Version ${soll.fassung} ausgeliefert: ${liste.length} Dateien von außen byte-gleich.`);

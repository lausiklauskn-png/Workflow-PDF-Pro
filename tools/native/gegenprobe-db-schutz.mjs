// Gegenprobe zu tools/native/test-db-schutz.mjs: ohne die Hülle bzw. ohne einen ihrer Riegel muss die Probe ROT werden, und zwar aus dem
// genannten Grund (soll). Kontrolle: das unveränderte Bündel ist grün. NUR_FALL="…" fährt nur Fälle, deren Name das enthält.
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';

const WWW = join(root, 'www'), H = 'native/native-db-schutz.js', V = 'native/vault-db.js', G = 'native/vault-gate.js', ALLE4 = 'umbenennen, einordnen, feldwert, loeschen';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'ABCDF', gruen: true },
  { name: 'ohne Hülle (Stand 1.0.29): alle vier Änderungen in Browser und Demo verloren', teil: 'BC', datei: 'index.html', alt: /<script defer src="native\/native-db-schutz\.js[^"]*"><\/script>\n?/, neu: '',
    soll: [...['Browser', 'Demo'].map(o => `${o}: verloren gegangen: ${ALLE4}`), 'pruefGefragt nimmt die Umbenennung nicht zurück'] },
  // (Ohne die Hülle ist WFP.DB im Tresor eingefroren, die Probe kann dort niemanden anhalten: der Tresor hat seinen eigenen Fall.)
  { name: 'Tresor ohne Schutz (Tor schreibt ganz)', teil: 'B', datei: G, alt: "typeof target.putDocs !== 'function' ? target.put", neu: 'true ? target.put', soll: [`Tresor: verloren gegangen: ${ALLE4}`] },
  { name: 'Gelöschtes wird wieder angelegt', teil: 'B', datei: H, alt: 'if (!jetzt) return WEG;', neu: 'if (!jetzt) return neu;', soll: ['Browser: verloren gegangen: loeschen', 'Tresor: verloren gegangen: loeschen', 'Demo: verloren gegangen: loeschen'] },
  { name: 'gemerkter Stand = Ergebnis der Zusammenführung (S.doc nimmt Fremdes beim nächsten Speichern zurück)', teil: 'D', datei: H, alt: 'stand.set(obj, neu); return r;', neu: 'stand.set(obj, kopie(await db.get(FACH, neu.id) || neu)); return r;', soll: ['auch beim dritten Speichern nicht zurück'] },
  { name: 'gemerkter Stand wird nach dem Schreiben nicht erneuert (Rückgängig wirkt nicht)', teil: 'DF', datei: H, alt: 'stand.set(obj, neu); return r;', neu: 'if (!basis) stand.set(obj, neu); return r;', soll: ['Browser: Rückgängig setzt Seiten, Felder'] },
  { name: 'Felder als ein Stück (der spätere überschreibt alle)', teil: 'D', datei: H, alt: 'Array.isArray(aus.pages) ? aus.pages.length : 0) || neu.fields;', neu: '0) && neu.fields;', soll: ['Felder – Lage vom Ordnen, Wert vom Eintragen'] },
  { name: 'nur get merkt den Stand, die Liste nicht', teil: 'D', datei: H, alt: 'l.forEach(merken);', neu: '', soll: ['auch aus der Liste gelesene Objekte'] },
  { name: 'Browser: Lesen und Schreiben in zwei Transaktionen', teil: 'D', datei: H, alt: "if (m !== WEG) st.put(m); }", neu: "if (m !== WEG) setTimeout(() => db.transaction(FACH, 'readwrite').objectStore(FACH).put(m), 5); }", soll: ['Browser: '] },
  { name: 'Stand beim Schreiben statt beim Aufruf', teil: 'D', datei: H, alt: 'try { neu = kopie(obj); }', neu: 'try { neu = obj; }', soll: ['Reihenfolge ohne Warten'] },
  { name: 'Lesen wartet nicht auf laufendes Schreiben', teil: 'D', datei: H, alt: 'laufend.size ? Promise.allSettled([...laufend]) : null', neu: 'null', soll: ['Reihenfolge ohne Warten'] },
  { name: 'Tresor: Sichern wartet nicht auf laufendes Eintragen', teil: 'D', datei: V, alt: 'if (wartend) return wartend.then(schreibeJetzt);', neu: '', soll: ['Sichern mitten im Schreiben nimmt die Änderung mit'] },
];
async function kopie(fall) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-db-gp-')), echt = ['index.html', H, V, G];
  for (const e of await readdir(WWW)) if (e !== 'native' && e !== 'index.html') await symlink(join(WWW, e), join(ziel, e));
  await mkdir(join(ziel, 'native'));
  for (const e of await readdir(join(WWW, 'native'))) if (!echt.includes('native/' + e)) await symlink(join(WWW, 'native', e), join(ziel, 'native', e));
  for (const rel of echt) {
    let s = await readFile(join(WWW, rel), 'utf8');
    if (fall.datei === rel) { const vorher = s; s = s.replace(fall.alt, () => fall.neu); if (s === vorher) throw new Error('toter Anker: ' + fall.name); }
    await writeFile(join(ziel, rel), s);
  }
  return ziel;
}
const nur = process.env.NUR_FALL || '';
let gefangen = 0, durch = 0, tot = 0;
for (const fall of FAELLE.filter(f => !nur || f.name.includes(nur))) {
  let ziel;
  try { ziel = await kopie(fall); } catch (e) { console.log('TOT  ', fall.name, '—', e.message); tot++; continue; }
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-db-schutz.mjs')], { env: { ...process.env, WWW: ziel, TEIL: fall.teil }, encoding: 'utf8', timeout: 900000 });
  const aus = (r.stdout || '') + (r.stderr || ''), rot = r.status !== 0, fehlt = (fall.soll || []).filter(x => !aus.includes(x));
  const gruende = [...aus.matchAll(/error: [|'-]*\s*([^\n]*)/g)].map(x => x[1]).filter(x => !/subtests? failed/.test(x)).join(' · ').slice(0, 420) || (rot ? aus.trim().split('\n').slice(-3).join(' | ') : '');
  if (fall.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', fall.name, rot ? '— ' + gruende : ''); if (rot) durch++; }
  else if (rot && !fehlt.length) { gefangen++; console.log('ROT  ', fall.name, '— gefangen:', gruende); }
  else { durch++; console.log(rot ? 'ROT  ' : 'GRÜN ', fall.name, rot ? '— FALSCHER GRUND, erwartet: ' + fehlt.join(' · ') + ' — bekommen: ' + gruende : '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`);
process.exit(durch || tot ? 1 : 0);

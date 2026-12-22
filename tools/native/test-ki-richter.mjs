// KI-Richter im Mycel-Fenster (Kern 1.2.9/1.2.13, Datenschutz): dieselbe Probe wie im Kern, aber am App-Bündel www/ – gesperrt mit genau einem Grund,
// keine Frage und kein Titel geht an eine KI, auch nicht mit Schlüssel; ohne Maske oder ohne Namensliste sperrt schon Modul 04 selbst.
// Gegenprobe: ein Bündel ohne assets/richter-sperre.js muss rot sein.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
const www = join(root, 'www'), lauf = ordner => spawnSync(process.execPath, [join(root, 'upstream/workflow-pdf/tests/ki-richter.mjs')], { env: { ...process.env, WURZEL: ordner }, encoding: 'utf8', timeout: 300000 });
test('KI-Richter ist im App-Bündel gesperrt, genau ein Grund, nichts geht hinaus', () => { const r = lauf(www); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /13 grün · 0 ROT/); });
test('Gegenprobe: ohne die Sperre des Kerns im Bündel wird die Probe rot', async t => {
  const ziel = await realpath(await mkdtemp(join(tmpdir(), 'wpp-ri-'))); t.after(() => rm(ziel, { recursive: true, force: true }));
  for (const e of await readdir(www)) if (e !== 'index.html') await symlink(join(www, e), join(ziel, e));
  const alt = await readFile(join(www, 'index.html'), 'utf8'), neu = alt.replace(/<script defer src="assets\/richter-sperre\.js[^>]*><\/script>\n/, ''); assert.notEqual(neu, alt); await writeFile(join(ziel, 'index.html'), neu);
  const r = lauf(ziel); assert.notEqual(r.status, 0); assert.match(r.stdout, /✗ ROT: A: (im Mycel-Fenster|schon die Quelle)/, r.stdout + r.stderr);
});

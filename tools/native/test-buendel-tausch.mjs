// www/ ist nie halb da, auch wenn mehrere Reihen es nebeneinander bauen (prepare-web.mjs, buendelAblegen). Ohne Browser, in einem Wegwerf-Ordner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buendelAblegen } from './prepare-web.mjs';

const N = 60, bau = marke => new Map(Array.from({ length: N }, (_, i) => [(i % 3 ? 'native/teil/' : '') + 'datei-' + i + '.js', Buffer.from(marke + ' ' + i + ' ' + 'x'.repeat(20000))]));
const ort = async t => { const o = await mkdtemp(join(tmpdir(), 'wpp-buendel-')); t.after(() => rm(o, { recursive: true, force: true })); return join(o, 'www'); };
const ganz = async www => { const m = new Set(); for (const p of bau('').keys()) m.add((await readFile(join(www, p), 'utf8')).split(' ')[0]); return [...m]; };

test('Dasselbe Bündel bleibt unberührt: während zehn Bauten fehlt nie eine Datei', async t => {
  const www = await ort(t); assert.equal(await buendelAblegen(bau('A'), www), true); const vorher = (await stat(www)).ino; let fehlt = 0, gelesen = 0, zu = false;
  const leser = (async () => { while (!zu) for (const p of bau('A').keys()) { gelesen++; try { await readFile(join(www, p)); } catch { fehlt++; } } })();
  for (let i = 0; i < 10; i++) assert.equal(await buendelAblegen(bau('A'), www), false, 'nichts zu tun'); zu = true; await leser;
  assert.ok(gelesen > N); assert.equal(fehlt, 0, 'fehlende Dateien während des Bauens'); assert.equal((await stat(www)).ino, vorher, 'derselbe Ordner');
});

test('Geändert: ganz alt oder ganz neu, Verändertes, Fehlendes und Überzähliges wird berichtigt, kein Rest daneben', async t => {
  const www = await ort(t); await buendelAblegen(bau('A'), www); await writeFile(join(www, 'datei-0.js'), 'kaputt'); assert.equal(await buendelAblegen(bau('A'), www), true); assert.deepEqual(await ganz(www), ['A']);
  await rm(join(www, 'datei-3.js')); assert.equal(await buendelAblegen(bau('A'), www), true); await writeFile(join(www, 'fremd.js'), 'x'); assert.equal(await buendelAblegen(bau('A'), www), true); assert.deepEqual((await readdir(www)).includes('fremd.js'), false);
  await Promise.all(['B', 'C', 'B', 'C', 'B'].map(m => buendelAblegen(bau(m), www))); const da = await ganz(www); assert.equal(da.length, 1, 'aus EINEM Bau: ' + da); assert.ok('BC'.includes(da[0]));
  assert.deepEqual(await readdir(join(www, '..')), ['www'], 'keine Baureste');
});

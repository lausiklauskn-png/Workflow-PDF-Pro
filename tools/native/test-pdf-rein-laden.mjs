// Laden des Bausteins pro-pdf-rein.js: vor pdf-lib, danach, doppelt, neuere Fassung löst ältere ab, CommonJS, ohne window (iframe/Worker); grund-Kennungen.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
const vendor = join(root, 'upstream/workflow-pdf/vendor'), LIB = readFileSync(join(vendor, readdirSync(vendor).find(n => /^pdf-lib.*\.js$/.test(n))), 'utf8'), DATEI = join(root, 'native/pro-pdf-rein.js'), REIN = readFileSync(DATEI, 'utf8');
const welt = (...skripte) => { const w = vm.createContext({ TextDecoder, TextEncoder, setTimeout, console, atob, btoa }); vm.runInContext('var self = globalThis;', w); for (const s of skripte) vm.runInContext(s, w); return w; };
const PROBE = `(async () => { const d = await PDFLib.PDFDocument.create(); d.addPage(); const h = await d.embedFont('Helvetica'), p = d.addPage(); p.drawText('GEHEIM', { font: h }); d.addPage(); d.removePage(1); const b = await d.save({ useObjectStreams: false }), t = new TextDecoder('latin1').decode(b); return [(t.match(/\\/Type\\s*\\/Page(?![a-z])/g) || []).length, PDFLib.PDFDocument.prototype.save.__wfpRein]; })()`;
const lauf = async (...s) => { const w = welt(...s); await new Promise(r => setTimeout(r, 5)); return [...await vm.runInContext(PROBE, w)]; };
test('vor pdf-lib, danach, doppelt', async () => {
  assert.deepEqual(await lauf(LIB, REIN), [2, 3]); assert.deepEqual(await lauf(REIN, LIB), [2, 3]); assert.deepEqual(await lauf(REIN, REIN, LIB, REIN), [2, 3]);
  const w = welt(REIN); assert.equal(vm.runInContext('globalThis.PDFLib', w), undefined, 'bis pdf-lib da ist: undefined'); vm.runInContext(LIB, w); const d = vm.runInContext("Object.getOwnPropertyDescriptor(globalThis, 'PDFLib')", w); assert.ok(d.configurable && d.writable && d.enumerable && d.value, 'danach eine gewöhnliche Eigenschaft');
  const v = welt("var gesetzt = 0, wert; Object.defineProperty(globalThis, 'PDFLib', { configurable: true, get() { return wert; }, set(x) { gesetzt++; wert = x; } });", REIN, LIB); await new Promise(r => setTimeout(r, 5)); assert.equal(vm.runInContext('gesetzt', v), 1, 'vorhandene Definition bleibt in Kraft'); assert.deepEqual([...await vm.runInContext(PROBE, v)], [2, 3]);
});
test('eine ältere Fassung wird abgelöst, nie doppelt umhüllt', async () => {
  const alt = REIN.replace('var FASSUNG = 3,', 'var FASSUNG = 2,'); assert.notEqual(alt, REIN); assert.deepEqual(await lauf(LIB, alt, REIN), [2, 3]); assert.deepEqual(await lauf(LIB, REIN, alt), [2, 3]);
  const w = welt(LIB, alt, REIN); assert.equal(vm.runInContext('typeof PDFLib.PDFDocument.prototype.save.__kern.__kern', w), 'undefined');
});
test('CommonJS und grund-Kennungen', async () => {
  const m = { exports: {} }; new Function('module', 'exports', REIN)(m, m.exports); const R = m.exports, w = welt(LIB), L = vm.runInContext('PDFLib', w); assert.equal(R.speichernUmhuellen(L), true); const enc = s => new TextEncoder().encode(s), kopf = '%PDF-1.7 pdf-lib /Type /Page /Type /Page startxref ';
  assert.equal((await R.bytes(enc(kopf + '/ByteRange [0 1]'), L, { seiten: 1 })).grund, 'unterschrieben'); assert.equal((await R.bytes(enc(kopf + '/Encrypt 5 0 R'), L, { seiten: 1 })).grund, 'verschluesselt'); const k = await R.bytes(enc(kopf), L, { seiten: 1 }); assert.deepEqual([k.grund, k.geaendert, k.verdacht], ['unlesbar', false, true]);
  assert.equal((await R.bytes(enc('%PDF fremd startxref x startxref'), L)).grund, '', 'fremd mit angehängten Änderungen: unberührt, ohne Warnung');
});

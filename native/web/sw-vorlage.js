/* Workflow PDF Pro, Web-Version – Service Worker. Erzeugt von tools/native/prepare-pwa.mjs aus native/web/sw-vorlage.js; nie von Hand ändern.
   Schale: alles für Start und Alltag, vorab geladen und geprüft (SHA-256). Fehlt oder stimmt ein Stück nicht, bleibt die alte Fassung in Betrieb.
   Modelle (Texterkennung, große Schriften, Demo, Handbuch): erst beim ersten Gebrauch, geprüft, nach Prüfsumme abgelegt – eine neue Fassung
   lädt nur, was sich geändert hat. Dokumente liegen nie hier, sondern in IndexedDB.
   Vorräte gehören im Browser der ganzen Adresse (github.io mit allen Nachbar-Apps): angefasst werden nur Namen mit eigenem Vorsatz. */
'use strict';
const VORSATZ = /*VORSATZ*/'', FASSUNG = /*FASSUNG*/'', SCHALE = /*SCHALE*/{}, MODELLE = /*MODELLE*/{};
const VORRAT = VORSATZ + 'schale-' + FASSUNG, EIGENE_SCHALE = VORSATZ + 'schale-', MODELL_VORRAT = VORSATZ + 'modelle-v1';
/* ABLOESEN (nur Browser-App „Workflow PDF“): Anfang der Vorratsnamen der bisherigen einfachen App unter derselben Adresse. Dieser Dienst löst ihren ab;
   Modelle und eben Geteiltes liegen weiter unter ihren Namen. Der Wechsel selbst: tor.js. */
const ABLOESEN = /*ABLOESEN*/'', TEILE = ABLOESEN ? '' : VORSATZ;
const GETEILT = TEILE + 'workfloh-pdf-geteilt', PROGRAMM = TEILE + 'workfloh-pdf-modell-v1';
// Programme der Sprachmodelle von jsDelivr, feste Fassungen (Kern: 2.17.2, Sprachkern: 4.3.2)
const PROGRAMME = ['https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/', 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/'];
const BEREICH = new URL('./', self.location.href);
const adresse = p => new URL(p, BEREICH).href;
const summe = async b => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)), x => x.toString(16).padStart(2, '0')).join('');
const TYP = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', wasm: 'application/wasm', json: 'application/json', webmanifest: 'application/manifest+json', pdf: 'application/pdf', png: 'image/png', webp: 'image/webp', ttf: 'font/ttf' };
const antwort = (pfad, bytes) => new Response(bytes, { headers: { 'Content-Type': TYP[pfad.split('.').pop()] || 'application/octet-stream', 'Content-Length': String(bytes.byteLength) } });
class Falsch extends Error {}

/** Der Browser setzt einer Verbindung, die steht, keine Frist: ohne sie hinge ein Update für immer bei „wird geladen“. Gemessen wird Stille, nicht die Dauer:
    solange etwas ankommt, darf ein großes Modell auf langsamer Leitung so lange laden, wie es braucht. */
const STILLE = 30000;
async function bytesVon(url, opt) {
  const ab = new AbortController(); let uhr; const lebt = () => { clearTimeout(uhr); uhr = setTimeout(() => ab.abort(), STILLE); };
  try {
    lebt(); const r = await fetch(url, { ...opt, signal: ab.signal }); if (!r.ok) return null; if (!r.body) return await r.arrayBuffer();
    const teile = [], l = r.body.getReader(); let n = 0; for (;;) { lebt(); const { done, value } = await l.read(); if (done) break; teile.push(value); n += value.length; }
    const b = new Uint8Array(n); let i = 0; for (const x of teile) { b.set(x, i); i += x.length; } return b.buffer;
  } finally { clearTimeout(uhr); }
}
/** Ein Stück holen und prüfen: erst der gewöhnliche Weg, bei falscher Summe (alter Zwischenspeicher) einmal an ihm vorbei. */
async function holen(pfad, soll) {
  let falsch = false;
  for (const [url, opt] of [[adresse(pfad), {}], [adresse(pfad) + '?h=' + soll.slice(0, 16), { cache: 'no-store' }], [adresse(pfad) + '?h=' + soll.slice(0, 16) + '&n=2', { cache: 'no-store' }]]) {
    try { const b = await bytesVon(url, opt); if (!b) continue; if (await summe(b) === soll) return b; falsch = true; } catch (_) { /* Netz: nächster Versuch */ }
  }
  throw falsch ? new Falsch('Prüfsumme passt nicht: ' + pfad) : new Error('nicht erreichbar: ' + pfad);
}

async function schaleFuellen() {
  const neu = await caches.open(VORRAT), alte = (await caches.keys()).filter(n => n.startsWith(EIGENE_SCHALE) && n !== VORRAT), offen = Object.entries(SCHALE);
  const einer = async () => { for (let e; (e = offen.shift());) {
    const [pfad, soll] = e, da = await neu.match(adresse(pfad));
    if (da && await summe(await da.arrayBuffer()) === soll) continue;
    let bytes = null;
    for (const n of alte) { const m = await (await caches.open(n)).match(adresse(pfad)); if (m) { const b = await m.arrayBuffer(); if (await summe(b) === soll) { bytes = b; break; } } }   // unverändert: aus der alten Fassung
    await neu.put(adresse(pfad), antwort(pfad, bytes || await holen(pfad, soll)));
  } };
  await Promise.all(Array.from({ length: 6 }, einer));
}

self.addEventListener('install', e => e.waitUntil(schaleFuellen()));
// Eine neue Fassung wartet, bis alle Fenster zu sind oder „Update“ getippt wird: nie zwei Fassungen in einem offenen Fenster.
self.addEventListener('message', e => {
  if (e.data === 'wpp-uebernehmen') self.skipWaiting();
  // tor.js: nur umschalten, wenn kein anderes Fenster der App offen ist, dem sonst Dateien der alten Fassung fehlten
  if (e.data === 'wpdf-wenn-allein') e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const ja = l.filter(c => c.url.startsWith(BEREICH.href) && c.frameType !== 'nested').length <= 1; e.ports[0].postMessage(ja); if (ja) return self.skipWaiting(); }));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  const summen = new Set(Object.values(MODELLE));
  for (const n of await caches.keys()) if ((n.startsWith(EIGENE_SCHALE) && n !== VORRAT) || (ABLOESEN && n.startsWith(ABLOESEN) && /^\d+$/.test(n.slice(ABLOESEN.length)))) await caches.delete(n);
  if (await caches.has(MODELL_VORRAT)) { const c = await caches.open(MODELL_VORRAT); for (const k of await c.keys()) if (!summen.has(new URL(k.url).searchParams.get('sha256'))) await c.delete(k); }
  await self.clients.claim();
})()));

/** Fehlt ein Stück der Schale (der Browser oder ein Nachbar hat Vorräte geräumt), kommt es vom Server – samt Nachfüllen im Hintergrund. */
let fuellt = null;
async function ausSchale(pfad, e) {
  const da = await (await caches.open(VORRAT)).match(adresse(pfad)); if (da) return da;
  if (!fuellt) { fuellt = schaleFuellen().catch(() => self.registration.update().catch(() => {})).finally(() => { fuellt = null; }); e.waitUntil(fuellt); }
  try { return antwort(pfad, await holen(pfad, SCHALE[pfad])); }
  catch (f) { if (f instanceof Falsch) return fetch(e.request); throw f; }   // der Server hat schon eine neuere Fassung: dann alles von dort
}
const laeuft = new Map();
async function ausModellen(pfad, e) {
  const soll = MODELLE[pfad], schluessel = adresse(pfad) + '?sha256=' + soll, c = await caches.open(MODELL_VORRAT), da = await c.match(schluessel); if (da) return da;
  if (!laeuft.has(soll)) laeuft.set(soll, holen(pfad, soll).then(async b => { try { await c.put(schluessel, antwort(pfad, b)); } catch (_) { /* Speicher voll: trotzdem benutzen */ } return b; }).finally(() => laeuft.delete(soll)));
  try { return antwort(pfad, await laeuft.get(soll)); }
  catch (f) { if (f instanceof Falsch) { e.waitUntil(self.registration.update().catch(() => {})); return new Response(f.message, { status: 502, statusText: 'Pruefsumme' }); } throw f; }
}

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method === 'GET' && PROGRAMME.some(p => r.url.startsWith(p))) {
    e.respondWith(caches.open(PROGRAMM).then(c => c.match(r).then(m => m || fetch(r).then(a => { if (a.ok) e.waitUntil(c.put(r, a.clone()).catch(() => {})); return a; }))));
    return;
  }
  if (u.origin !== BEREICH.origin || !u.pathname.startsWith(BEREICH.pathname)) return;   // KI, Modelle, Nachbar-Apps: nie anfassen
  let pfad; try { pfad = decodeURIComponent(u.pathname.slice(BEREICH.pathname.length)); } catch (_) { return; }
  if (r.method === 'POST' && pfad === 'teilen-empfang') { e.respondWith(teilenEmpfangen(r)); return; }
  if (r.method !== 'GET' || pfad === 'version.json') return;                              // version.json: immer die ausgelieferte Fassung
  if (pfad === '') pfad = 'index.html';
  if (ABLOESEN && pfad === 'index.html') e.respondWith(ausSchale(pfad, e).then(async a => (a.ok ? antwort(pfad, new TextEncoder().encode((await a.text()).replace('<meta name="wpdf-dienst" content="">', '<meta name="wpdf-dienst" content="' + FASSUNG + '">'))) : a)));
  else if (Object.hasOwn(SCHALE, pfad)) e.respondWith(ausSchale(pfad, e));
  else if (Object.hasOwn(MODELLE, pfad)) e.respondWith(ausModellen(pfad, e));
});

/* Teilen aus einer anderen App (share_target): wie im Kern, nur im eigenen Vorrat; app.js holt die Dateien nach ?geteilt=1 ab. */
async function teilenEmpfangen(r) {
  let n = 0;
  try {
    const fd = await r.formData(), c = await caches.open(GETEILT);
    for (const f of fd.getAll('dateien')) {
      if (!f || typeof f === 'string' || !f.size) continue;
      await c.put(new Request(adresse('geteilt/' + Date.now() + '-' + (n++))), new Response(f, { headers: { 'Content-Type': f.type || 'application/octet-stream', 'X-Name': encodeURIComponent(f.name || 'Datei') } }));
    }
  } catch (_) { return Response.redirect(adresse('?geteilt=fehler'), 303); }
  return Response.redirect(adresse('?geteilt=' + (n ? '1' : '0')), 303);
}

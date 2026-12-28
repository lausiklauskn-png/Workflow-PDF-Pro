/* Eigener Raum der Web-Version (WPP-B7 für Klaus über HS-WPP, 22.12.2026). NUR im Web-Bau (tools/native/prepare-pwa.mjs), nie in Android/Windows.

   Warum: die Web-Version liegt unter lausiklauskn-png.github.io/Workflow-PDF-Pro/, Workflow PDF Basic unter …/Workflow-PDF/ und viele andere Apps
   daneben. Datenbanken, localStorage, Vorräte und Sperren gehören im Browser aber der GANZEN Adresse. Der Kern ist in beiden Fassungen
   derselbe und benutzt dieselben Namen (WorkflohPDF1, wfpdf_…, workfloh-pdf-v…, SBKIM-Schublade „workflowpdf“): ohne Trennung läse und
   schriebe Pro in den Dokumenten von Basic.

   Wie: diese Datei steht als ERSTES Skript im Kopf, noch vor native-demo.js. Jeder Name bekommt einen Vorsatz, jede Liste zeigt nur Eigenes, und
   zwar ohne den Vorsatz – der Kern und die Hülle merken davon nichts. Damit treffen auch Aufräumer, die „alles“ löschen (⟳ des Kerns: alle
   Vorräte, alle Service Worker), nur noch die Web-Version selbst. Lässt sich die Trennung nicht herstellen, startet die App NICHT
   (Hinweis statt App): lieber gar nicht als in fremden Daten.
   Nicht umbenannt: BroadcastChannel (nur das Mycel; Nachrichten gelten dort einer Knoten-Kennung, und die ist hier eine eigene). */
(() => {
  'use strict';
  const VORSATZ = 'wpp-web:';
  // Nur Browser-App „Workflow PDF“ (von prepare-pwa.mjs eingesetzt, sonst null): FREI = Namen, die sie mit der bisherigen einfachen App teilt und darum OHNE
  // Vorsatz benutzt (Dokumente, Einstellungen, geladene Modelle); BISHER = Vorsatz der Pro-Web-Version, deren Bestand sie übernimmt (uebernahme.js).
  const FREI = /*FREI*/null, BISHER = /*BISHER*/null;
  // Vorräte, die eine neue Fassung und das ⟳ überstehen: in caches.keys() nicht genannt, gezielt löschbar bleiben sie.
  const BLEIBT = ['modelle-v1', 'workfloh-pdf-modell-v1', 'transformers-cache', 'workfloh-pdf-geteilt'];
  const dienst = navigator.serviceWorker?.controller || null;   // welcher Dienst diese Seite ausgeliefert hat (web-schicht.js vergleicht)
  const bereich = new URL('./', document.baseURI).href;
  const mit = n => (FREI && FREI.test(String(n)) ? String(n) : VORSATZ + String(n)), eigen = n => typeof n === 'string' && (n.startsWith(VORSATZ) || !!FREI && FREI.test(n)), ohne = n => (n.startsWith(VORSATZ) ? n.slice(VORSATZ.length) : n);
  let alt = null;
  const setzen = (o, k, wert) => { Object.defineProperty(o, k, { value: wert, writable: true, configurable: true, enumerable: true }); if (o[k] !== wert) throw Error(k + ' lässt sich nicht trennen'); };

  function datenbanken() {
    const F = IDBFactory.prototype, { open, deleteDatabase, databases } = F;
    // Bestand der Pro-Web-Version: nur zum Lesen, und nur, wenn es ihn gibt (sonst legte das Öffnen eine leere Datenbank an)
    if (BISHER) alt = { lesen: k => null, oeffnen: name => new Promise((ja, nein) => { const q = open.call(indexedDB, BISHER + name); q.onupgradeneeded = () => q.transaction.abort(); q.onsuccess = () => { q.result.onversionchange = () => q.result.close(); ja(q.result); }; q.onerror = e => { e.preventDefault(); q.error?.name === 'AbortError' ? ja(null) : nein(q.error); }; }) };
    setzen(F, 'open', function (name, ...rest) { return open.call(this, mit(name), ...rest); });
    setzen(F, 'deleteDatabase', function (name) { return deleteDatabase.call(this, mit(name)); });
    if (typeof databases === 'function') setzen(F, 'databases', function () { return databases.call(this).then(l => l.filter(d => eigen(d.name)).map(d => ({ ...d, name: ohne(d.name) }))); });
    const d = Object.getOwnPropertyDescriptor(IDBDatabase.prototype, 'name');
    if (d?.get) Object.defineProperty(IDBDatabase.prototype, 'name', { ...d, get() { const n = d.get.call(this); return eigen(n) ? ohne(n) : n; } });
  }

  function speicher() {
    const S = Storage.prototype, roh = { getItem: S.getItem, setItem: S.setItem, removeItem: S.removeItem, key: S.key, length: Object.getOwnPropertyDescriptor(S, 'length').get };
    const echt = new WeakMap(), ziel = o => echt.get(o) || o;   // Hülle → wirklicher Speicher
    const namen = o => { const s = ziel(o), l = []; for (let i = 0, n = roh.length.call(s); i < n; i++) { const k = roh.key.call(s, i); if (eigen(k)) l.push(ohne(k)); } return l; };
    setzen(S, 'getItem', function (k) { return roh.getItem.call(ziel(this), mit(k)); });
    setzen(S, 'setItem', function (k, v) { return roh.setItem.call(ziel(this), mit(k), v); });
    setzen(S, 'removeItem', function (k) { return roh.removeItem.call(ziel(this), mit(k)); });
    setzen(S, 'clear', function () { for (const k of namen(this)) roh.removeItem.call(ziel(this), mit(k)); });
    setzen(S, 'key', function (i) { return namen(this)[i] ?? null; });
    Object.defineProperty(S, 'length', { configurable: true, enumerable: true, get() { return namen(this).length; } });
    // Aufzählen und direkter Zugriff (Object.keys(localStorage), localStorage.x) gehen nur über eine Hülle um den Speicher.
    if (BISHER) einstellungenHolen(window.localStorage, roh);
    for (const art of ['localStorage', 'sessionStorage']) {
      const wirklich = window[art]; if (!wirklich) continue;
      const huelle = new Proxy(Object.create(S), {
        get: (z, k) => (typeof k === 'symbol' || k in S ? Reflect.get(S, k, huelle) : roh.getItem.call(wirklich, mit(k)) ?? undefined),
        set: (z, k, v) => { roh.setItem.call(wirklich, mit(k), String(v)); return true; },
        has: (z, k) => (typeof k === 'symbol' ? k in S : k in S || roh.getItem.call(wirklich, mit(k)) !== null),
        deleteProperty: (z, k) => { roh.removeItem.call(wirklich, mit(k)); return true; },
        ownKeys: () => namen(wirklich),
        getOwnPropertyDescriptor: (z, k) => { const v = typeof k === 'string' ? roh.getItem.call(wirklich, mit(k)) : null; return v === null ? undefined : { value: v, writable: true, enumerable: true, configurable: true }; }
      });
      echt.set(huelle, wirklich);
      Object.defineProperty(window, art, { configurable: true, enumerable: true, get: () => huelle });
      if (window[art] !== huelle) throw Error(art + ' lässt sich nicht trennen');
    }
  }

  /* Einstellungen der Pro-Web-Version, einmal und nur, wo hier noch nichts steht. Was zu einer laufenden Sitzung, zur Demo oder zum Mycel-Knoten gehört, bleibt dort. */
  function einstellungenHolen(L, roh) {
    const lesen = k => roh.getItem.call(L, k), MERK = VORSATZ + 'umzug_einstellungen_v1', NIE = /^(wfpdf_(notstand|weiter|sicherung)_|wpp_demo_|WPP-Demo-|sbkim|wpp_update_|wpp_sr_weiter_)/, l = [];
    alt.lesen = k => lesen(BISHER + k);
    if (lesen(MERK)) return;
    for (let i = 0, n = roh.length.call(L); i < n; i++) { const k = roh.key.call(L, i); if (k.startsWith(BISHER) && !NIE.test(k.slice(BISHER.length))) l.push(k); }
    if (!l.length) return;
    try {
      for (const k of l) { const ziel = mit(k.slice(BISHER.length)); if (lesen(ziel) === null) roh.setItem.call(L, ziel, lesen(k)); }
      // eigene Feldarten stehen mit den übrigen Einstellungen in einem Eintrag: gibt es ihn hier schon, kommen nur die fehlenden Feldarten dazu
      const E = 'wfpdf_einst_v1', her = JSON.parse(lesen(BISHER + E) || '{}').feldVorlagen, hier = JSON.parse(lesen(E) || '{}');
      if (Array.isArray(her)) { const da = Array.isArray(hier.feldVorlagen) ? hier.feldVorlagen : [], neu = her.filter(v => v && !da.some(x => x.id === v.id || x.name === v.name)); if (neu.length) { hier.feldVorlagen = [...da, ...neu]; roh.setItem.call(L, E, JSON.stringify(hier)); } }
      roh.setItem.call(L, MERK, '1');
    } catch (e) { console.warn('Einstellungen übernehmen', e); }   // Speicher voll oder unlesbar: beim nächsten Start noch einmal
  }

  function vorraete() {
    if (!window.CacheStorage) return;
    const C = CacheStorage.prototype, { open, has, keys } = C, loeschen = C.delete;
    const alle = s => keys.call(s).then(l => l.filter(eigen));
    setzen(C, 'open', function (n) { return open.call(this, mit(n)); });
    setzen(C, 'has', function (n) { return has.call(this, mit(n)); });
    setzen(C, 'delete', function (n) { return loeschen.call(this, mit(n)); });
    setzen(C, 'keys', function () { return alle(this).then(l => l.map(ohne).filter(n => !BLEIBT.includes(n))); });
    setzen(C, 'match', async function (r, o = {}) {
      for (const n of o.cacheName ? [mit(o.cacheName)] : await alle(this)) { if (!(await has.call(this, n))) continue; const { cacheName, ...rest } = o, m = await (await open.call(this, n)).match(r, rest); if (m) return m; }
      return undefined;
    });
  }

  function dienste() {
    if (window.ServiceWorkerContainer) {
      const P = ServiceWorkerContainer.prototype, { getRegistrations } = P;
      setzen(P, 'getRegistrations', function () { return getRegistrations.call(this).then(l => l.filter(r => r.scope.startsWith(bereich))); });
    }
    if (window.LockManager) {
      const L = LockManager.prototype, { request, query } = L;
      setzen(L, 'request', function (n, ...rest) { return request.call(this, mit(n), ...rest); });
      setzen(L, 'query', function () { return query.call(this).then(q => { const f = l => (l || []).filter(x => eigen(x.name)).map(x => ({ name: ohne(x.name), mode: x.mode, clientId: x.clientId })); return { held: f(q.held), pending: f(q.pending) }; }); });
    }
    if (window.StorageManager?.prototype.getDirectory) {
      const M = StorageManager.prototype, { getDirectory } = M;
      setzen(M, 'getDirectory', function () { return getDirectory.call(this).then(o => o.getDirectoryHandle('wpp-web', { create: true })); });
    }
  }

  try { datenbanken(); speicher(); vorraete(); dienste(); }
  catch (e) {
    window.WPPWebFehler = String(e && e.message || e);
    // Nichts Weiteres laden: ohne Trennung würde die App in den Daten von Workflow PDF Basic arbeiten.
    window.stop();
    document.documentElement.innerHTML = '<head><meta charset="utf-8"><title>Workflow PDF Pro</title></head><body style="font:16px/1.5 sans-serif;margin:2rem;max-width:36rem"><h1 style="font-size:1.2rem">Workflow PDF Pro</h1><p>In diesem Browser lässt sich der Speicher der App nicht sicher von anderen Apps trennen. Darum startet sie hier nicht. Deine Dokumente sind unberührt.</p><p>This browser cannot keep the app’s storage apart from other apps, so it does not start here. Your documents are untouched.</p></body>';
    throw e;
  }
  window.WPPWeb = Object.freeze({ vorsatz: VORSATZ, bereich, dienst, ...(alt ? { alt: Object.freeze(alt) } : {}) });
  document.documentElement.dataset.wppWeb = '';
  // Der Worker sofort (Teilen aus anderen Apps braucht ihn), aber erst nach der Trennung. sw.js selbst nie aus dem Zwischenspeicher.
  if (window.top === window && window.isSecureContext && navigator.serviceWorker && !document.documentElement.hasAttribute('data-sprache-schluessel')) navigator.serviceWorker.register(bereich + 'sw.js', { scope: bereich, updateViaCache: 'none' }).catch(() => {});
})();

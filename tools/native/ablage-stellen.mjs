// Gestellter Ort für Proben (Bausitzung WPP-B5, 21.12.2026): Browser, Tresor oder Demo. Läuft mit page.addInitScript(ortStellen, ort) bzw. als erstes
// Skript der Seite (waechter-db.mjs). Tresor: gestellte Ablage in einer eigenen Browser-Datenbank, überlebt Neuladen. Demo: leerer Demo-Bestand.
/* läuft in der Seite vor allen anderen Skripten: gestellte Ablage bzw. leere Demo */
export function ortStellen(ort) {
  if (ort === 'demo') { localStorage.setItem('wpp_demo_v1', '1'); localStorage.setItem('WPP-Demo-v1:wpp_demo_bestand_v1', '1'); return; }
  if (ort !== 'tresor') return;
  localStorage.setItem('wfp_native_preferences_loaded', 'vault-probe');   // sonst lädt die App beim ersten Start mit dieser Ablage einmal neu, mitten in der Probe
  const auf = new Promise((ja, nein) => { const r = indexedDB.open('ProbeTresor', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error); });
  const tx = async (m, f) => { const db = await auf; return new Promise((ja, nein) => { const t = db.transaction('k', m), q = f(t.objectStore('k')); t.oncomplete = () => ja(q.result); t.onerror = () => nein(t.error); }); };
  const key = a => a.store + '|' + a.id, karten = new Map(); let nr = 0;
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const st = { configured: true, internal: false, location: 'probe', id: 'vault-probe', folder: 'Erfundene Ablage', unlocked: true, reachable: true };
  const V = {
    state: async () => st, migration: async () => ({ location: null }), recoveryInfo: async () => ({ exists: false }), tresorZustand: async () => ({ gewaehlt: false, offen: false }),
    list: async a => ({ ids: (await tx('readonly', s => s.getAllKeys())).filter(k => k.startsWith(a.store + '|')).map(k => k.slice(a.store.length + 1)) }),
    info: async a => { const x = await tx('readonly', s => s.get(key(a))); return x ? { exists: true, size: x.data.length, hash: x.hash } : { exists: false }; },
    read: async a => ({ data: b64((await tx('readonly', s => s.get(key(a)))).data.subarray(a.offset, a.offset + 262144)) }),
    begin: async a => { const ticket = 't' + (++nr); karten.set(ticket, { a, teile: [] }); return { ticket }; },
    append: async a => { karten.get(a.ticket).teile.push(Uint8Array.from(atob(a.data), c => c.charCodeAt(0))); return { ok: true }; },
    finish: async a => { const k = karten.get(a.ticket); karten.delete(a.ticket); const data = new Uint8Array(await new Blob(k.teile).arrayBuffer()), hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(x => x.toString(16).padStart(2, '0')).join(''); await tx('readwrite', s => s.put({ data, hash }, key(k.a))); return { saved: true, size: data.length, hash }; },
    abort: async () => ({}), remove: async a => { await tx('readwrite', s => s.delete(key(a))); return { saved: true }; }
  };
  if (!window.Capacitor) { const f = {}; for (const m of ['begin', 'append', 'finish', 'abort', 'save', 'share', 'print', 'openLink']) f[m] = async () => ({}); f.appInfo = async () => ({ version: '1.0.30' }); window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { WorkflowFiles: f } }; }
  // Was die Probe selbst an der Ablage stellt (Tresorordner, Fächer), gilt weiter; nur die Datensätze liegen in der gestellten Ablage
  const eigene = window.Capacitor.Plugins.WorkflowVault || {}, satz = ['state', 'migration', 'recoveryInfo', 'list', 'info', 'read', 'begin', 'append', 'finish', 'abort', 'remove'];
  window.Capacitor.Plugins.WorkflowVault = new Proxy(V, { get: (t, k) => (k === 'then' ? undefined : satz.includes(k) ? t[k] : eigene[k] || t[k]) });
}

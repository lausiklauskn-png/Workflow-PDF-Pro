// Gestellter Ort für Proben (Bausitzung WPP-B5, 21.12.2026): Browser, Tresor oder Demo. Läuft mit page.addInitScript(ortStellen, ort) bzw. als erstes
// Skript der Seite (waechter-db.mjs). Tresor: gestellte Ablage in einer eigenen Browser-Datenbank, überlebt Neuladen. Demo: leerer Demo-Bestand.
/* läuft in der Seite vor allen anderen Skripten: gestellte Ablage bzw. leere Demo */
export function ortStellen(ort) {
  if (ort === 'demo') { localStorage.setItem('wpp_demo_v1', '1'); localStorage.setItem('WPP-Demo-v1:wpp_demo_bestand_v1', '1'); return; }
  if (ort !== 'tresor') return;
  if (!localStorage.getItem('wfp_native_preferences_loaded')) localStorage.setItem('wfp_native_preferences_loaded', 'vault-probe');   // sonst lädt die App beim ersten Start mit dieser Ablage einmal neu, mitten in der Probe
  const auf = new Promise((ja, nein) => { const r = indexedDB.open('ProbeTresor', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error); });
  const tx = async (m, f) => { const db = await auf; return new Promise((ja, nein) => { const t = db.transaction('k', m), q = f(t.objectStore('k')); t.oncomplete = () => ja(q.result); t.onerror = () => nein(t.error); }); };
  const ortVon = a => (a?.location && a.location !== 'probe' ? a.location + '!' : ''), key = a => ortVon(a) + a.store + '|' + a.id, karten = new Map(); let nr = 0;
  const zKey = a => '!zwischen' + (a?.location && a.location !== 'probe' ? '@' + a.location : '');   // wie in der Hülle: je Ablage ein eigener Schlüssel
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const st = { configured: true, internal: false, location: 'probe', id: 'vault-probe', folder: 'Erfundene Ablage', unlocked: true, reachable: true };
  if (sessionStorage.getItem('probeGesperrt')) st.unlocked = false;
  const V = {
    // Umzug: der neue Ort gilt erst nach completeMigration (überlebt Neuladen)
    prepareMigration: async () => ({ saved: true }), cancelMigration: async () => ({ saved: true }), completeMigration: async a => { await tx('readwrite', s => s.put(a.location, '!ort')); return V.state({}); }, beginBatch: async () => ({ started: true }), commitBatch: async () => ({ saved: true }), abortBatch: async () => ({ aborted: true }),
    state: async a => (a?.location && a.location !== 'probe' ? { ...st, location: a.location, id: 'vault-' + a.location, folder: 'Zweite Ablage' } : await (async () => { const o = !a?.location && await tx('readonly', s => s.get('!ort')); return o ? V.state({ location: o }) : st; })()), migration: async () => ({ location: null }), recoveryInfo: async () => ({ exists: false }), tresorZustand: async () => ({ gewaehlt: false, offen: false }),
    list: async a => ({ ids: (await tx('readonly', s => s.getAllKeys())).filter(k => k.startsWith(ortVon(a) + a.store + '|')).map(k => k.slice((ortVon(a) + a.store).length + 1)) }),
    info: async a => { const x = await tx('readonly', s => s.get(key(a))); return x ? { exists: true, size: x.data.length, hash: x.hash } : { exists: false }; },
    // je Datensatz einmal aus der Datenbank geholt, nicht je Stück: sonst kostete eine große Datei quadratisch Zeit, anders als in der Hülle
    read: async a => { const k = key(a); if (!(V.__letzter && V.__letzter.k === k && V.__letzter.hash === a.hash && a.offset)) V.__letzter = { k, hash: a.hash, data: (await tx('readonly', s => s.get(k))).data }; return { data: b64(V.__letzter.data.subarray(a.offset, a.offset + 262144)) }; },
    begin: async a => { const ticket = 't' + (++nr); karten.set(ticket, { a, teile: [] }); return { ticket }; },
    append: async a => { karten.get(a.ticket).teile.push(Uint8Array.from(atob(a.data), c => c.charCodeAt(0))); return { ok: true }; },
    finish: async a => { const k = karten.get(a.ticket); karten.delete(a.ticket); const data = new Uint8Array(await new Blob(k.teile).arrayBuffer()), hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(x => x.toString(16).padStart(2, '0')).join(''); await tx('readwrite', s => s.put({ data, hash }, key(k.a))); return { saved: true, size: data.length, hash }; },
    // Schlüssel des Zwischenplatzes: wie die Hülle nur entsperrt; überlebt Neuladen in der gestellten Ablage (window.__probeGesperrt, __probeSchluesselWeg)
    zwischenSchluessel: async a => { if (st.unlocked !== true) throw { code: 'VAULT_LOCKED', message: 'VAULT_LOCKED' }; if (await tx('readonly', s => s.get('!spaeter'))) throw { code: 'VAULT_ZWISCHEN_SPAETER', message: 'VAULT_ZWISCHEN_SPAETER' };   // Schlüsselspeicher antwortet gerade nicht
      const da = await tx('readonly', s => s.get(zKey(a))); if (da === 'kaputt' && !a.neu) throw { code: 'VAULT_ZWISCHEN_VERLOREN', message: 'VAULT_ZWISCHEN_VERLOREN' }; if (da && da !== 'kaputt' && !a.neu) return { schluessel: da };
      const neu = b64(crypto.getRandomValues(new Uint8Array(32))); await tx('readwrite', s => s.put(neu, zKey(a))); return { schluessel: neu }; },
    zwischenSchluesselWeg: async a => { await tx('readwrite', s => s.delete(zKey(a))); return { weg: true }; },
    lock: async () => { sessionStorage.setItem('probeGesperrt', '1'); st.unlocked = false; return st; }, unlock: async () => { sessionStorage.removeItem('probeGesperrt'); st.unlocked = true; return st; },
    abort: async () => ({}), remove: async a => { await tx('readwrite', s => s.delete(key(a))); return { saved: true }; }
  };
  if (!window.Capacitor) { const f = {}; for (const m of ['begin', 'append', 'finish', 'abort', 'save', 'share', 'print', 'openLink']) f[m] = async () => ({}); f.appInfo = async () => ({ version: '1.0.30' }); window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { WorkflowFiles: f } }; }
  // Haltepunkte und Fehler: window.__ablage = { halt: 'finish:files', fehler: 'finish', ruf: [] } – ein angehaltener Ruf kehrt nie zurück (Absturz an dieser Stelle)
  for (const k of ['info', 'read', 'begin', 'append', 'finish', 'remove']) { const f = V[k]; V[k] = async a => { const P = window.__ablage || {}, wo = k + ':' + (a.store || karten.get(a.ticket)?.a.store || ''); (P.ruf ||= []).push(wo); window.__ablage = P; if (P.haltBei != null && P.haltBei-- === 0) { P.steht = true; await new Promise(() => {}); }
    if (P.halt === wo && !(P.nach > 0 && P.nach--)) { P.steht = true; await new Promise(() => {}); } if (P.fehler && wo.startsWith(P.fehler)) throw { code: 'VAULT_UNAVAILABLE', message: 'VAULT_UNAVAILABLE' }; const x = await f(a); if (P.haltNach === wo && !(P.nach > 0 && P.nach--)) { P.steht = true; await new Promise(() => {}); } return x; }; }
  // Was die Probe selbst an der Ablage stellt (Tresorordner, Fächer), gilt weiter; nur die Datensätze liegen in der gestellten Ablage
  const eigene = window.Capacitor.Plugins.WorkflowVault || {}, satz = ['state', 'migration', 'recoveryInfo', 'list', 'info', 'read', 'begin', 'append', 'finish', 'abort', 'remove', 'zwischenSchluessel', 'zwischenSchluesselWeg', 'prepareMigration', 'cancelMigration', 'completeMigration', 'beginBatch', 'commitBatch', 'abortBatch'];
  window.Capacitor.Plugins.WorkflowVault = new Proxy(V, { get: (t, k) => (k === 'then' ? undefined : satz.includes(k) ? t[k] : eigene[k] || t[k]), set: (t, k, v) => { eigene[k] = t[k] = v; return true; } });
}

/* Notstand der Ablage (HS-WPP, dritte Abnahme 22.12.2026): im Tresor sammelt vault-db.js den Arbeitsstand bis zu 10 s, bevor er verschlüsselt
   geschrieben wird. Endet die App vorher (beendet, abgestürzt, Fenster zu, neu geladen), war das Gesammelte weg. Darum liegt jeder gesammelte
   Datensatz sofort zusätzlich in dieser kleinen Browser-Datenbank – kein Schreiben in den Tresor, nur ein lokaler Eintrag. Er verschwindet, sobald
   er bestätigt im Tresor steht, und wird beim nächsten Öffnen DERSELBEN, entsperrten Ablage eingespielt (native-vault.js) – aber nur auf den Stand,
   auf dem er beruht (basis = Prüfwerte des Tresor-Datensatzes; null = gab es dort noch nicht). Wie der Arbeitsindex des Kerns (Fach „docs“ in
   WorkflohPDF1, bleibt auch bei gesperrter Ablage) liegt er unverschlüsselt im App-Speicher; Passwörter und Schlüssel stehen nie darin. */
((g) => {
  'use strict';
  const NAME = (g.WPPSpeicherNamen || {}).angaben || 'WPPTresorNotstand1';   // einstellbar wie in vault-zwischen.js
  function create(vaultId) {
    let auf = null;
    const oeffnen = () => auf || (auf = new Promise((ja, nein) => {
      const r = g.indexedDB.open(NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('docs', { keyPath: 'key' });
      r.onsuccess = () => { const db = r.result; db.onversionchange = db.onclose = () => { try { db.close(); } catch { /* schon zu */ } auf = null; }; ja(db); };
      r.onerror = () => { auf = null; nein(r.error); };
    }));
    const tx = async (art, tun) => { const db = await oeffnen(); return new Promise((ja, nein) => {
      const t = db.transaction('docs', art); let aus; tun(t.objectStore('docs'), w => { aus = w; });
      t.oncomplete = () => ja(aus); t.onerror = t.onabort = () => nein(t.error); }); };
    const key = id => vaultId + '|' + id;
    return {
      // stempel unterscheidet zwei Stände desselben Dokuments: gelöscht wird nur, was wirklich geschrieben ist
      merken: (record, stempel, basis) => tx('readwrite', s => { s.put({ key: key(record.id), vaultId, id: record.id, stempel, basis, record }); }),
      // paare [Kennung, Stempel]; Stempel null = in jedem Fall (Dokument gelöscht)
      weg: paare => tx('readwrite', s => { for (const [id, stempel] of paare) { const r = s.get(key(id)); r.onsuccess = () => { if (r.result && (stempel === null || r.result.stempel === stempel)) s.delete(key(id)); }; } }),
      lesen: () => tx('readonly', (s, aus) => { const r = s.getAll(); r.onsuccess = () => aus(r.result.filter(x => x.vaultId === vaultId)); }),
    };
  }
  g.WFPVaultNotstand = Object.freeze({ create, NAME });
})(globalThis);

/* Notstand der Ablage (HS-WPP, dritte Abnahme 22.12.2026): im Tresor sammelt vault-db.js den Arbeitsstand bis zu 10 s, bevor er verschlüsselt
   geschrieben wird. Endet die App vorher (beendet, abgestürzt, Fenster zu, neu geladen), war das Gesammelte weg. Darum liegt jeder gesammelte
   Datensatz sofort zusätzlich in dieser kleinen Browser-Datenbank – kein Schreiben in den Tresor, nur ein lokaler Eintrag. Er verschwindet, sobald
   er bestätigt im Tresor steht, und wird beim nächsten Öffnen DERSELBEN, entsperrten Ablage eingespielt (native-vault.js) – aber nur auf den Stand,
   auf dem er beruht (basis = Prüfwerte des Tresor-Datensatzes; null = gab es dort noch nicht).
   Verschlüsselt seit 1.0.37: derselbe Schlüssel wie im Zwischenplatz (vault-zwischen.js, siegel = { siegeln, entsiegeln }); lesbar sind nur Kennung,
   Stempel und Prüfwerte. Lässt sich nicht verschlüsseln, scheitert merken() und vault-db.js schreibt gleich in den Tresor – nie lesbar ablegen. Nur eine
   Hülle ohne diesen Schlüssel (siegel fehlt) legt ihn lesbar ab wie bisher. Lesbare Einträge älterer Fassungen werden weiter eingespielt und gehen dabei weg.
   Versiegeltes liegt in einer eigenen Datenbank (Name + „v“): eine ältere Fassung, zu der jemand zurückgeht, kann es nicht lesen und bliebe sonst beim
   Öffnen der Ablage stehen (Probe test-tresor-fassungen). So geht sie auf, und das Wartende kommt mit der neuen Fassung wieder. */
((g) => {
  'use strict';
  const NAME = (g.WPPSpeicherNamen || {}).angaben || 'WPPTresorNotstand1';   // einstellbar wie in vault-zwischen.js
  function create(vaultId, siegel = null) {
    const lager = name => { let auf = null;
    const oeffnen = () => auf || (auf = new Promise((ja, nein) => {
      const r = g.indexedDB.open(name, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('docs', { keyPath: 'key' });
      r.onsuccess = () => { const db = r.result; db.onversionchange = db.onclose = () => { try { db.close(); } catch { /* schon zu */ } auf = null; }; ja(db); };
      r.onerror = () => { auf = null; nein(r.error); };
    }));
    return async (art, tun) => { const db = await oeffnen(); return new Promise((ja, nein) => {
      const t = db.transaction('docs', art); let aus; tun(t.objectStore('docs'), w => { aus = w; });
      t.oncomplete = () => ja(aus); t.onerror = t.onabort = () => nein(t.error); }); }; };
    const offen = lager(NAME), zu = lager(NAME + 'v');
    const key = id => vaultId + '|' + id, wofuer = (id, stempel) => 'angaben|' + id + '|' + stempel, VERLOREN = 'VAULT_ZWISCHEN_VERLOREN';
    const alle = wo => wo('readonly', (s, aus) => { const r = s.getAll(); r.onsuccess = () => aus(r.result.filter(x => x.vaultId === vaultId)); });
    let gelesen = false;
    return {
      // stempel unterscheidet zwei Stände desselben Dokuments: gelöscht wird nur, was wirklich geschrieben ist
      async merken(record, stempel, basis) {
        // Was vom letzten Mal hier wartet, ließ sich noch nicht lesen (Schlüsselspeicher antwortet nicht): nie überschreiben. Der Aufrufer schreibt dann gleich in den Tresor.
        if (!gelesen && (await alle(zu)).some(x => x.id === record.id)) throw new Error('VAULT_NOTSTAND_WARTET');
        const inhalt = siegel ? { geheim: await siegel.siegeln(record, wofuer(record.id, stempel)), zeit: Date.now() } : { record };
        await (siegel ? zu : offen)('readwrite', s => { s.put({ key: key(record.id), vaultId, id: record.id, stempel, basis, ...inhalt }); });
      },
      // paare [Kennung, Stempel]; Stempel null = in jedem Fall (Dokument gelöscht)
      weg: paare => Promise.all([offen, zu].map(wo => wo('readwrite', s => { for (const [id, stempel] of paare) { const r = s.get(key(id)); r.onsuccess = () => { if (r.result && (stempel === null || r.result.stempel === stempel)) s.delete(key(id)); }; } }))).then(() => {}),
      /* record = null: nicht mehr zu entschlüsseln (Schlüssel verloren) */
      async lesen() {
        const aus = [];
        for (const { geheim, ...x } of [...await alle(zu), ...await alle(offen)]) {
          if (!geheim) { aus.push(x); continue; }
          let record = null; try { if (!siegel) throw new Error(VERLOREN); record = await siegel.entsiegeln(geheim, wofuer(x.id, x.stempel)); } catch (error) { if (!(error?.name === 'OperationError' || String(error?.code || error?.message || error).includes(VERLOREN))) throw error; }
          aus.push({ ...x, record });
        }
        gelesen = true; return aus;
      },
      /** So viele verschlüsselte Einträge warten: solange darf der Schlüssel nicht weg */
      zahl: async () => (await alle(zu)).length,
    };
  }
  g.WFPVaultNotstand = Object.freeze({ create, NAME });
})(globalThis);

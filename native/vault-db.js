/* WFP.DB-compatible methods for a configured vault. Activation/migration is a
   separate operation; this factory never silently switches a user's storage. */
((g) => {
  'use strict';
  // sammeln (nur die App, Klaus 2026-10-29: „Ich muss es ja nicht verschlüsselt speichern, wenn ich innerhalb der App arbeite“):
  // der Arbeitsstand eines Dokuments ('docs', klein, nach jedem Klick vom Kern geschrieben) wird im Arbeitsspeicher gesammelt
  // und als EIN Journal-Eintrag geschrieben — nach ruheMs ohne neue Änderung, vor jedem anderen Schreiben und auf schreibeJetzt()
  // (Speichern, Dokument schließen, App in den Hintergrund). Lesen sieht den gesammelten Stand. Ohne sammeln: wie bisher sofort.
  function create({ journal, local, records, sammeln = null }) {
    const put = (store, record) => ({ kind: 'put', store, id: record.id, record });
    let offen = new Map(), uhr = null;
    // Was gerade in den Tresor geht: ein Lesen, das schon VOR diesem Schreiben anstand, sah sonst weder den gesammelten noch den neuen Stand,
    // sondern noch einmal den alten (Befund Wächter 22.12.2026, seit dem Sammeln in 1.0.9)
    const unterwegs = new Map(), nahe = id => offen.get(id) || unterwegs.get(id);
    // Für aendern: je Kennung ein Zähler für jede Änderung am gesammelten Stand; wartend = ein aendern liest gerade
    const zaehler = new Map(); let wartend = null;
    const zaehlen = id => zaehler.set(id, (zaehler.get(id) || 0) + 1);
    /* Ein Datensatz kommt zum Gesammelten. Aufgelöst wird das Versprechen erst, wenn er sicher liegt: im Notstand (vault-notstand.js), oder – die App
       ist im Hintergrund oder die Seite wird verlassen (sammeln.sofort) – gleich im Tresor, denn dann läuft keine 10-s-Uhr mehr ab. */
    const stempel = new WeakMap(), notstand = sammeln && sammeln.notstand; let nr = 0, sofortLauf = null, kette = Promise.resolve();
    const derReihe = tun => { const r = kette.then(tun); kette = r.catch(() => {}); return r; };   // Notstand: merken und löschen nie überholen
    // Worauf ein gesammelter Stand beruht: Prüfwerte des Datensatzes im Tresor, dazu der, der gerade geschrieben wird
    const basis = new Map(), basisVon = id => { if (!basis.has(id)) basis.set(id, local.get('docs', id).then(async r => [r ? await sammeln.abdruck(r) : null])); return basis.get(id); };
    const sofortSchreiben = () => sofortLauf || (sofortLauf = (async () => { try { while (offen.size) await schreibeJetzt(); } finally { sofortLauf = null; } })());
    const aufnehmen = copy => {
      offen.set(copy.id, copy); zaehlen(copy.id); stempel.set(copy, Date.now() + '-' + (++nr));
      const b = notstand && basisVon(copy.id); if (b) b.catch(() => {});
      const gemerkt = notstand ? derReihe(async () => notstand.merken(copy, stempel.get(copy), await b)).then(() => true, () => false) : Promise.resolve(true);
      if (sammeln.sofort && sammeln.sofort()) return Promise.all([sofortSchreiben(), gemerkt]).then(() => {});
      spaeterSchreiben();
      return gemerkt.then(ja => (ja ? undefined : schreibeJetzt()));   // ohne Notstand lieber gleich in den Tresor
    };
    const spaeterSchreiben = () => { clearTimeout(uhr); uhr = setTimeout(() => { void schreibeJetzt().catch(() => {}); }, sammeln.ruheMs || 10000); };
    const melden = (sammeln && sammeln.fehler) || (() => {});
    /* Löst erst auf, wenn ALLES Gesammelte bestätigt im Tresor steht – auch das, was ein früherer Aufruf gerade schreibt. Vorher hieß „nichts mehr
       gesammelt“ sofort „fertig“, und Eingang, Zurückholen und Sperren glaubten es (Befund 22.12.2026). Schlug das Schreiben fehl, schlägt auch dies fehl. */
    let laufend = null;
    function schreibeJetzt() {
      if (wartend) return wartend.then(schreibeJetzt);   // ein aendern liest noch den jetzigen Stand: erst eintragen, dann schreiben
      clearTimeout(uhr); uhr = null;
      if (!offen.size) return laufend || Promise.resolve();
      const gehen = [...offen.values()], changes = gehen.map(r => put('docs', r)), neu = []; offen = new Map();
      for (const x of gehen) unterwegs.set(x.id, x);
      if (notstand) for (const x of gehen) { const davor = basisVon(x.id), b = davor.then(async w => [...w, await sammeln.abdruck(x)]); b.catch(() => {}); basis.set(x.id, b); neu.push([x.id, b]); }
      const r = journal.mutate(() => changes), da = () => { for (const x of gehen) if (unterwegs.get(x.id) === x) unterwegs.delete(x.id); };
      r.then(da, da);
      r.then(() => { for (const [id, b] of neu) if (basis.get(id) === b) basis.set(id, b.then(w => w.slice(-1))); }, () => {});   // geschrieben: nur noch dieser zählt
      // Gelöscht wird erst nach bestätigtem Schreiben; bleibt er liegen, erkennt der nächste Start denselben Stand
      const fertig = notstand ? r.then(() => derReihe(() => notstand.weg(gehen.map(x => [x.id, stempel.get(x)]))).catch(() => {})) : r;
      laufend = fertig; fertig.then(() => { if (laufend === fertig) laufend = null; }, () => {});
      r.catch(error => { try { melden(error); } catch { /* Fehler bleibt im Journal */ } });
      return fertig;
    }
    const vorher = () => { if (offen.size) void schreibeJetzt().catch(() => {}); };
    const mitOffen = (store, id, record) => store === 'docs' && nahe(id) ? structuredClone(nahe(id)) : record;
    const del = (store, id) => ({ kind: 'delete', store, id });
    async function materialize(record) {
      if (!record?.__wfpVault) return record;
      const ref = record.__wfpVault;
      if (ref.location !== journal.location || ref.vaultId !== journal.vaultId || !/^[a-f0-9]{64}$/.test(ref.hash))
        throw new Error('VAULT_REFERENCE_DAMAGED');
      return (await records.load(ref.location, 'files', record.id, ref.hash)).record;
    }
    async function vectors(id) {
      return (await local.keys('vektoren')).filter(key => key === id || String(key).startsWith(id + '#')).map(key => del('vektoren', key));
    }
    async function derived(id) { return [del('texte', id), ...await vectors(id)]; }
    const db = {
      all: store => journal.read(async () => {
        const list = await local.all(store);
        if (store === 'docs' && (offen.size || unterwegs.size)) {
          const ids = new Set(list.map(r => r.id));
          return [...list.map(r => mitOffen(store, r.id, r)), ...[...new Map([...unterwegs, ...offen]).values()].filter(r => !ids.has(r.id)).map(r => structuredClone(r))];
        }
        return store === 'files' ? Promise.all(list.map(materialize)) : list;
      }),
      keys: store => journal.read(async () => {
        const keys = await local.keys(store);
        return store === 'docs' && (offen.size || unterwegs.size) ? [...new Set([...keys, ...unterwegs.keys(), ...offen.keys()])] : keys;
      }),
      get: (store, id) => journal.read(async () => {
        const record = await local.get(store, id);
        if (store === 'docs' && nahe(id)) return mitOffen(store, id, record);
        return store === 'files' ? materialize(record) : record;
      }),
      put(store, record) {
        const copy = structuredClone(record);
        if (sammeln && store === 'docs' && copy && typeof copy.id === 'string' && copy.id) {
          return aufnehmen(copy).then(() => copy.id);
        }
        vorher();
        return journal.mutate(() => [put(store, copy)]).then(() => copy.id);
      },
      /* Lesen, Ändern und Schreiben in einem Zug (Signatur wie DB.aendern im Kern 1.2.5): fn ändert eine Kopie des jetzigen Datensatzes, gibt sie
         false zurück oder fehlt der Datensatz, wird nichts geschrieben (null). fn darf hier nicht werfen, das Tor fängt es ab (vault-gate.js).
         'docs': der jetzige Stand ist der gesammelte, sonst der im Index (das Journal liest erst nach laufendem Schreiben); kommt während des
         Lesens etwas dazwischen, wird neu gelesen, fn läuft genau einmal. Andere Fächer: im Journal, das alles nacheinander schreibt. */
      aendern(store, id, fn) {
        if (!sammeln || store !== 'docs') {
          vorher(); let aus = null;
          return journal.mutate(async () => {
            const raw = await local.get(store, id); if (!raw) return [];
            const d = structuredClone(store === 'files' ? await materialize(raw) : raw); if (fn(d) === false) return [];
            aus = d; return [put(store, structuredClone(d))];
          }).then(() => aus);
        }
        const eintragen = jetzt => { if (!jetzt) return null; const d = structuredClone(jetzt); if (fn(d) === false) return null; const sicher = aufnehmen(structuredClone(d)); sicher.catch(() => {}); return { d, sicher }; };
        const fertig = e => (e ? e.sicher.then(() => e.d) : null);   // „wartend“ endet mit dem Eintragen, sonst wartete das Schreiben auf sich selbst
        if (!wartend && offen.has(id)) return Promise.resolve(fertig(eintragen(offen.get(id))));
        const lauf = (wartend || Promise.resolve()).then(async () => {
          for (;;) {
            if (offen.has(id)) return eintragen(offen.get(id));
            const n = zaehler.get(id), jetzt = await journal.read(() => local.get('docs', id));
            if (zaehler.get(id) === n) return eintragen(jetzt);
          }
        });
        const ruhig = lauf.catch(() => {}).then(() => { if (wartend === ruhig) wartend = null; }); wartend = ruhig;
        return lauf.then(fertig);
      },
      del: (store, id) => { if (store === 'docs') { zaehlen(id); unterwegs.delete(id); offen.delete(id); if (!offen.size) { clearTimeout(uhr); uhr = null; } basis.delete(id); if (notstand) void derReihe(() => notstand.weg([[id, null]])).catch(() => {}); } vorher(); return journal.mutate(async () => [del(store, id), ...(store === 'files' ? [
        ...(!String(id).endsWith('~original') ? [del('files', id + '~original')] : []), ...await derived(id)
      ] : [])]); },
      vektorenWeg: id => { vorher(); return journal.mutate(() => vectors(id)); },
      putFile(id, bytes) {
        const copy = structuredClone(bytes);
        vorher();
        return journal.mutate(async () => [put('files', { id, bytes: copy }), ...await derived(id)]);
      },
      async getFile(id) { return (await db.get('files', id))?.bytes ?? null; },
      persist: () => journal.read(() => local.persist()),
      schreibeJetzt,
      offen: () => offen.size
    };
    return Object.freeze(db);
  }
  // The original database is opened first, retaining its name, version and stores.
  // A single native-index transaction commits reference changes and invalidation.
  async function localIndex(db) {
    await db.keys('folders');
    const connection = await new Promise((resolve, reject) => {
      const request = indexedDB.open('WorkflohPDF1', 3);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return { ...db, close: () => connection.close(), commit(changes) {
      return new Promise((resolve, reject) => {
        if (!changes.length) { resolve(); return; }
        const tx = connection.transaction([...new Set(changes.map(c => c.store))], 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error('VAULT_INDEX_ABORTED'));
        try {
          for (const change of changes) {
            const store = tx.objectStore(change.store);
            if (change.kind === 'delete') store.delete(change.id); else store.put(change.record);
          }
        } catch (error) { tx.abort(); reject(error); }
      });
    } };
  }
  g.WFPVaultDB = Object.freeze({ create, localIndex });
})(globalThis);

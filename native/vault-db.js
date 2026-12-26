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
    /* Geänderte Dateien (1.0.33): dieselbe Uhr, derselbe Journal-Eintrag wie der Arbeitsstand. Bis dahin liegen sie verschlüsselt im Zwischenplatz
       (vault-zwischen.js, sammeln.zwischen). Ohne ihn, bei großen Dateien oder wenig freiem Speicher geht jede Datei direkt in den Tresor. */
    const platz = sammeln && sammeln.zwischen, GROSS = 50 * 1048576; let dOffen = new Map();
    const dUnterwegs = new Map(), dNahe = id => dOffen.get(id) || dUnterwegs.get(id), dBasis = new Map();
    const refVon = async id => (await local.get('files', id))?.__wfpVault?.hash || null;
    // Läuft für diese Datei gerade ein direktes Schreiben, gilt erst dessen Ergebnis als Grundlage
    const direkt = new Map(), direktLauf = (id, p) => { const q = p.then(() => {}, () => {}); direkt.set(id, q); void q.then(() => { if (direkt.get(id) === q) direkt.delete(id); }); return p; };
    const dBasisVon = id => { if (!dBasis.has(id)) dBasis.set(id, Promise.resolve(direkt.get(id)).then(() => refVon(id)).then(h => [h])); return dBasis.get(id); };
    const marke = (bytes, hash) => { if (bytes && hash && g.__wfpVaultMarken) g.__wfpVaultMarken.set(bytes, hash); return bytes; };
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
    const sofortSchreiben = () => sofortLauf || (sofortLauf = (async () => { try { while (voll()) await schreibeJetzt(); } finally { sofortLauf = null; } })());
    const aufnehmen = copy => {
      offen.set(copy.id, copy); zaehlen(copy.id); stempel.set(copy, Date.now() + '-' + (++nr));
      const b = notstand && basisVon(copy.id); if (b) b.catch(() => {});
      const gemerkt = notstand ? derReihe(async () => notstand.merken(copy, stempel.get(copy), await b)).then(() => true, () => false) : Promise.resolve(true);
      const liegt = p => p.then(() => { if (sammeln.sicher) sammeln.sicher(copy); });
      if (sammeln.sofort && sammeln.sofort()) return liegt(Promise.all([sofortSchreiben(), gemerkt]));
      spaeterSchreiben();
      return liegt(gemerkt.then(ja => (ja ? undefined : schreibeJetzt())));   // ohne Notstand lieber gleich in den Tresor
    };
    // Ruhe 10 s nach der letzten Änderung, bei Dauerbetrieb spätestens 60 s nach der ersten
    let seit = 0; const voll = () => offen.size || dOffen.size;
    const spaeterSchreiben = () => { clearTimeout(uhr); const jetzt = Date.now(); if (!seit) seit = jetzt; uhr = setTimeout(() => { void schreibeJetzt().catch(() => {}); }, Math.max(0, Math.min(sammeln.ruheMs || 10000, seit + (sammeln.hoechstensMs || 60000) - jetzt))); };
    const melden = (sammeln && sammeln.fehler) || (() => {});
    /* Löst erst auf, wenn ALLES Gesammelte bestätigt im Tresor steht – auch das, was ein früherer Aufruf gerade schreibt. Vorher hieß „nichts mehr
       gesammelt“ sofort „fertig“, und Eingang, Zurückholen und Sperren glaubten es (Befund 22.12.2026). Schlug das Schreiben fehl, schlägt auch dies fehl. */
    let laufend = null;
    function schreibeJetzt() {
      if (wartend) return wartend.then(schreibeJetzt);   // ein aendern liest noch den jetzigen Stand: erst eintragen, dann schreiben
      clearTimeout(uhr); uhr = null; seit = 0;
      if (!voll()) return laufend || Promise.resolve();
      const dateien = [...dOffen.values()]; dOffen = new Map();
      for (const x of dateien) { dUnterwegs.set(x.id, x); const b = dBasisVon(x.id).then(async w => [...w, await x.hashP]); b.catch(() => {}); dBasis.set(x.id, b); }
      const gehen = [...offen.values()], changes = gehen.map(r => put('docs', r)), neu = []; offen = new Map();
      for (const x of gehen) unterwegs.set(x.id, x);
      if (notstand) for (const x of gehen) { const davor = basisVon(x.id), b = davor.then(async w => [...w, await sammeln.abdruck(x)]); b.catch(() => {}); basis.set(x.id, b); neu.push([x.id, b]); }
      const r = journal.mutate(async () => [...(await Promise.all(dateien.map(dateiSchritte))).flat(), ...changes]);
      const da = () => { for (const x of gehen) if (unterwegs.get(x.id) === x) unterwegs.delete(x.id); for (const x of dateien) if (dUnterwegs.get(x.id) === x) dUnterwegs.delete(x.id); };
      r.then(da, da);
      r.then(() => { for (const [id, b] of neu) if (basis.get(id) === b) basis.set(id, b.then(w => w.slice(-1))); for (const x of dateien) if (!dNahe(x.id)) dBasis.delete(x.id); }, () => {});   // geschrieben: nur noch dieser zählt
      // Gelöscht wird erst nach bestätigtem Schreiben; bleibt er liegen, erkennt der nächste Start denselben Stand
      const fertig = r.then(() => Promise.all([notstand && gehen.length ? derReihe(() => notstand.weg(gehen.map(x => [x.id, stempel.get(x)]))).catch(() => {}) : 0,
        dateien.length ? derReihe(() => platz.weg(dateien.map(x => [x.id, x.stempel]))).catch(() => {}) : 0])).then(() => {});
      laufend = fertig; fertig.then(() => { if (laufend === fertig) laufend = null; }, () => {});
      r.catch(error => { try { melden(error); } catch { /* Fehler bleibt im Journal */ } });
      return fertig;
    }
    const vorher = () => { if (voll()) void schreibeJetzt().catch(() => {}); };
    const mitOffen = (store, id, record) => store === 'docs' && nahe(id) ? structuredClone(nahe(id)) : record;
    const del = (store, id) => ({ kind: 'delete', store, id });
    async function materialize(record) {
      if (!record?.__wfpVault) return record;
      const ref = record.__wfpVault;
      if (ref.location !== journal.location || ref.vaultId !== journal.vaultId || !/^[a-f0-9]{64}$/.test(ref.hash))
        throw new Error('VAULT_REFERENCE_DAMAGED');
      const geladen = (await records.load(ref.location, 'files', record.id, ref.hash)).record; marke(geladen.bytes, ref.hash); return geladen;
    }
    /* Ohne Warten lesen: geht gerade nur Gesammeltes in den Tresor (fremd = 0), steht der gültige Stand schon hier oder unverändert im Index. Sonst wartete
       ein Strich, bis die ganze Datei des vorigen geschrieben ist. Steht ein anderes Schreiben an (Einlesen, Löschen), liest alles wie bisher nach ihm. */
    let fremd = 0; const schreiben = build => { fremd++; const r = journal.mutate(build), da = () => { fremd--; }; r.then(da, da); return r; };
    const docJetzt = async id => { if (nahe(id)) return structuredClone(nahe(id)); const d = await local.get('docs', id); if (d && sammeln && sammeln.sicher) sammeln.sicher(d); return d; };   // im Index = bestätigt im Tresor
    // Gesammelte Datei und ihr Text, wie sie im Tresor stehen werden
    const dDatei = x => ({ id: x.id, bytes: marke(x.bytes.slice(), x.hash) });
    const dSicht = { files: dDatei, texte: x => (x.texte ? structuredClone(x.texte) : undefined) };
    const vektorVon = key => String(key).split('#')[0];
    async function dateiSchritte(x) { return [put('files', { id: x.id, bytes: x.bytes }), x.texte ? put('texte', x.texte) : del('texte', x.id), ...await vectors(x.id)]; }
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
        if (platz && dOffen.size + dUnterwegs.size) {
          if (store === 'vektoren') return list.filter(r => !dNahe(vektorVon(r.id)));
          if (dSicht[store]) { const da = new Map([...dUnterwegs, ...dOffen]), rest = await Promise.all(list.filter(r => !da.has(r.id)).map(r => (store === 'files' ? materialize(r) : r))); return [...rest, ...[...da.values()].map(dSicht[store]).filter(Boolean)]; }
        }
        return store === 'files' ? Promise.all(list.map(materialize)) : list;
      }),
      keys: store => journal.read(async () => {
        const keys = await local.keys(store);
        if (platz && dOffen.size + dUnterwegs.size) {
          if (store === 'vektoren') return keys.filter(k => !dNahe(vektorVon(k)));
          if (dSicht[store]) { const da = new Map([...dUnterwegs, ...dOffen]); return [...keys.filter(k => !da.has(k)), ...[...da.values()].filter(x => dSicht[store] !== dSicht.texte || x.texte).map(x => x.id)]; }
        }
        return store === 'docs' && (offen.size || unterwegs.size) ? [...new Set([...keys, ...unterwegs.keys(), ...offen.keys()])] : keys;
      }),
      get: (store, id) => !fremd && platz && dSicht[store] && dNahe(id) ? Promise.resolve(dSicht[store](dNahe(id))) : !fremd && sammeln && store === 'docs' ? docJetzt(id) : journal.read(async () => {
        if (platz && dSicht[store] && dNahe(id)) return dSicht[store](dNahe(id));
        if (platz && store === 'vektoren' && dNahe(vektorVon(id))) return undefined;
        const record = await local.get(store, id);
        if (store === 'docs' && nahe(id)) return mitOffen(store, id, record);
        return store === 'files' ? materialize(record) : record;
      }),
      put(store, record) {
        const copy = structuredClone(record);
        if (sammeln && store === 'docs' && copy && typeof copy.id === 'string' && copy.id) {
          return aufnehmen(copy).then(() => copy.id);
        }
        vorher(); const p = schreiben(() => [put(store, copy)]).then(() => copy.id);
        return store === 'files' ? direktLauf(copy.id, p) : p;
      },
      /* Lesen, Ändern und Schreiben in einem Zug (Signatur wie DB.aendern im Kern 1.2.5): fn ändert eine Kopie des jetzigen Datensatzes, gibt sie
         false zurück oder fehlt der Datensatz, wird nichts geschrieben (null). fn darf hier nicht werfen, das Tor fängt es ab (vault-gate.js).
         'docs': der jetzige Stand ist der gesammelte, sonst der im Index (das Journal liest erst nach laufendem Schreiben); kommt während des
         Lesens etwas dazwischen, wird neu gelesen, fn läuft genau einmal. Andere Fächer: im Journal, das alles nacheinander schreibt. */
      aendern(store, id, fn) {
        if (!sammeln || store !== 'docs') {
          vorher(); let aus = null;
          return schreiben(async () => {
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
            const n = zaehler.get(id), jetzt = await (fremd ? journal.read(() => local.get('docs', id)) : docJetzt(id));
            if (zaehler.get(id) === n) return eintragen(jetzt);
          }
        });
        const ruhig = lauf.catch(() => {}).then(() => { if (wartend === ruhig) wartend = null; }); wartend = ruhig;
        return lauf.then(fertig);
      },
      /* Datei und Seitentext eines Dokuments ersetzen (Striche, Textschicht, Seiten): gesammelt und verschlüsselt zwischengelegt, sonst direkt – dann
         als EIN Journal-Eintrag. Aufgelöst wird erst, wenn der Stand sicher liegt. Ergebnis: Prüfwert dieses Stands (vault-gate.js, istStand). */
      async dateiMitText(id, bytes, texte, liegtSchon = false) {
        const x = { id, bytes: bytes.slice(), texte: texte ? { ...structuredClone(texte), id } : null, stempel: Date.now() + '-' + (++nr), hash: '' };
        // Bis zum Eintragen kein await: die Reihenfolge der Aufrufe zählt, nicht, wessen Prüfwert zuerst gerechnet ist (Abnahme 22.12.2026, Fund 5)
        x.hashP = platz ? sammeln.abdruck({ id, bytes: x.bytes }).then(h => (x.hash = h)) : Promise.resolve(''); x.hashP.catch(() => {});
        if (!platz || !(x.bytes instanceof Uint8Array) || x.bytes.length > GROSS || sammeln.knapp()) { vorher(); await direktLauf(id, schreiben(() => dateiSchritte(x))); return x.hashP; }
        dOffen.set(id, x); const b = dBasisVon(id); b.catch(() => {});
        // liegtSchon: beim Einspielen steht dieser Stand noch in seinem alten Eintrag; der geht erst nach bestätigtem Schreiben weg (native-vault.js)
        const gemerkt = liegtSchon ? Promise.resolve(true) : derReihe(async () => platz.merken(id, x.stempel, await b, { bytes: x.bytes, texte: x.texte })).then(() => true, () => false);
        if (sammeln.sofort && sammeln.sofort()) { await Promise.all([sofortSchreiben(), gemerkt]); return x.hashP; }
        spaeterSchreiben();
        if (!await gemerkt) await schreibeJetzt();   // Zwischenplatz voll oder ohne Schlüssel: gleich in den Tresor
        return x.hashP;
      },
      standVon: id => !fremd && dNahe(id) ? dNahe(id).hashP : journal.read(async () => (dNahe(id) ? dNahe(id).hashP : await refVon(id) || '')),
      del: (store, id) => { if (platz && (store === 'docs' || store === 'files')) { dOffen.delete(id); dUnterwegs.delete(id); dBasis.delete(id); void derReihe(() => platz.weg([[id, null]])).catch(() => {}); } if (store === 'docs') { zaehlen(id); unterwegs.delete(id); offen.delete(id); if (!voll()) { clearTimeout(uhr); uhr = null; seit = 0; } basis.delete(id); if (notstand) void derReihe(() => notstand.weg([[id, null]])).catch(() => {}); } vorher(); return schreiben(async () => [del(store, id), ...(store === 'files' ? [
        ...(!String(id).endsWith('~original') ? [del('files', id + '~original')] : []), ...await derived(id)
      ] : [])]); },
      vektorenWeg: id => { vorher(); return schreiben(() => vectors(id)); },
      putFile(id, bytes) {
        const copy = structuredClone(bytes);
        vorher();
        return direktLauf(id, schreiben(async () => [put('files', { id, bytes: copy }), ...await derived(id)]));
      },
      async getFile(id) { return (await db.get('files', id))?.bytes ?? null; },
      persist: () => journal.read(() => local.persist()),
      schreibeJetzt,
      offen: () => offen.size + dOffen.size,
      /* Schlüssel des Zwischenplatzes wegwerfen, wenn nichts mehr mit ihm verschlüsselt ist; in derselben Reihe wie das Ablegen, damit nie ein
         Eintrag mit einem gerade weggeworfenen Schlüssel entsteht. mehr() = Zahl anderer Einträge (Striche). */
      aufraeumen: mehr => (platz ? derReihe(async () => (dOffen.size + dUnterwegs.size ? false : platz.aufraeumen(async () => (notstand && notstand.zahl ? await notstand.zahl() : 0) + (mehr ? await mehr() : 0)))) : Promise.resolve(false)),
      /* Verlorenes nach dem Tipp der Person löschen, in derselben Reihe wie das Ablegen */
      verwerfen: paare => derReihe(() => platz.verwerfen(paare)),
      siegeln: (wert, wofuer, ablegen) => derReihe(async () => ablegen(await platz.siegeln(wert, wofuer))),
      /* Mehrere Stücke [[Wert, wofür], …], die zusammen abgelegt werden (ein Stapel mit Datei und Seiten): ein Platz in der Reihe, sonst könnte der
         Schlüssel zwischen zwei Stücken weggeworfen werden */
      /* tun(versiegeln) in einem Zug: solange bleibt der Schlüssel, auch wenn viele Stücke nacheinander kommen */
      siegelnZug: tun => derReihe(() => tun((wert, wofuer) => platz.siegeln(wert, wofuer))),
      siegelnAlle: (stuecke, ablegen) => derReihe(async () => { const l = []; for (const [wert, wofuer] of stuecke) l.push(await platz.siegeln(wert, wofuer)); return ablegen(l); })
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

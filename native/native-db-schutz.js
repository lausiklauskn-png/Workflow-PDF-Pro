/* Datenbank-Schutz für das Fach „docs“ (Bausitzung WPP-B5 für HS-WPP, 21.12.2026). Pro-Hülle, Kern byte-gleich.

   Befund (test-copilot Teil L, nachgestellt): mehrere Stellen lesen einen Dokument-Datensatz, ändern EIN Feld und schreiben ihn ganz
   zurück (Kern: eingangPruefen, pruefGefragt, briefkopf-ansicht; Hülle: native-ocr). Speichert dazwischen jemand anders – umbenannt,
   einsortiert, ein Feld ausgefüllt –, war diese Änderung weg, ohne Meldung; ein gerade gelöschtes Dokument kam wieder.

   Jetzt merkt sich die Hülle zu jedem Objekt, das WFP.DB.get/all liefert, den gelesenen Stand. WFP.DB.put vergleicht je Schlüssel der
   obersten Ebene dreifach (gelesen · jetzt gewollt · steht in der Datenbank) und übernimmt NUR, was dieser Schreiber selbst geändert
   hat; haben beide denselben Schlüssel geändert, gilt der spätere – außer bei `fields`: Felder werden einzeln nach Kennung und
   Eigenschaft zusammengeführt (Lage von dem, der die Seiten ordnet, Wert von dem, der ausfüllt). Lesen und Schreiben geschehen dabei in EINEM Zug:
     - Browser und Demo: eine readwrite-Transaktion (eigene Verbindung; die Demo lenkt den Datenbanknamen beim Öffnen um),
     - Tresor: vault-db.js putDocs (gesammelter Stand bzw. Journal).
   Ein inzwischen gelöschtes Dokument legt put nicht wieder an. Objekte ohne gelesenen Stand (neu angelegt, kopiert, aus einer
   Sicherung) schreiben wie bisher ganz.
   ⚠ Nach dem Schreiben gilt als gemerkter Stand der EIGENE Inhalt des Schreibers, nicht das Ergebnis der Zusammenführung: S.doc lebt
   über viele Speicherungen und kennt fremde Änderungen nicht; sonst hielte das nächste Speichern sie für seine und nähme sie zurück. */
(() => {
  'use strict';
  const DB_NAME = 'WorkflohPDF1', FACH = 'docs', WEG = null;
  const einfach = v => { const p = Object.getPrototypeOf(v); return p === Object.prototype || p === null; };
  /* Kopie ohne die Zeichenketten zu verdoppeln (Vorschaubilder sind lange Texte): schnell und klein auch bei 500 Dokumenten */
  function kopie(v) {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(kopie);
    if (!einfach(v)) return structuredClone(v);
    const o = {}; for (const k of Object.keys(v)) o[k] = kopie(v[k]); return o;
  }
  function gleich(a, b) {
    if (Object.is(a, b)) return true;
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
    if (Array.isArray(a)) { if (!Array.isArray(b) || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (!gleich(a[i], b[i])) return false; return true; }
    if (Array.isArray(b)) return false;
    if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
    if (ArrayBuffer.isView(a) && ArrayBuffer.isView(b)) { if (a.constructor !== b.constructor || a.byteLength !== b.byteLength) return false;
      const x = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), y = new Uint8Array(b.buffer, b.byteOffset, b.byteLength); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false; return true; }
    if (!einfach(a) || !einfach(b)) return false;   // Unbekanntes gilt als geändert: dann schreibt der spätere, wie bisher
    const ka = Object.keys(a), kb = Object.keys(b); if (ka.length !== kb.length) return false;
    for (const k of ka) if (!Object.hasOwn(b, k) || !gleich(a[k], b[k])) return false;
    return true;
  }
  /* Felder einzeln: `pages` allein verrät ein Umordnen nicht (gleich große Seiten sind wertgleich), aber jedes Feld trägt danach seine neue
     Seite und Lage. Wer die Seiten ändert, bestimmt so die Lage, auch wenn ein anderer gerade einen Wert einträgt – in beiden Reihenfolgen.
     Entfernt einer ein Feld (oder dessen Seite), bleibt es weg. Ein gleichzeitig NEU angelegtes Feld eines anderen bleibt, wenn es seine
     Seite noch gibt. null = nicht nach Kennung möglich, dann gilt der spätere Schreiber ganz. */
  function felderMischen(jetzt, basis, neu, seiten) {
    const nach = l => { if (!Array.isArray(l)) return null; const m = new Map(); for (const f of l) { if (!f || typeof f !== 'object' || f.id == null || m.has(f.id)) return null; m.set(f.id, f); } return m; };
    const j = nach(jetzt), b = nach(basis), n = nach(neu); if (!j || !b || !n) return null;
    const aus = [];
    for (const [id, f] of j) {
      if (!b.has(id)) { aus.push(n.has(id) ? n.get(id) : f); continue; }   // von einem anderen angelegt
      if (n.has(id)) aus.push(schluesselMischen(f, b.get(id), n.get(id)));
    }
    for (const [id, f] of n) if (!b.has(id) && !j.has(id)) aus.push(f);     // von diesem Schreiber angelegt
    return seiten ? aus.filter(f => !(f.page >= seiten)) : aus;
  }
  function schluesselMischen(jetzt, basis, neu) {
    const aus = { ...jetzt };
    for (const k of new Set([...Object.keys(basis), ...Object.keys(neu)])) {
      if (gleich(basis[k], neu[k])) continue;                       // nicht von ihm geändert: es bleibt, was in der Datenbank steht
      if (Object.hasOwn(neu, k)) aus[k] = neu[k]; else delete aus[k];
    }
    return aus;
  }
  /** jetzt = Datenbank, basis = was der Schreiber gelesen hatte (ohne: ganz schreiben), neu = was er schreiben will. null = nicht schreiben (gelöscht). */
  function mischen(jetzt, basis, neu) {
    if (!basis || basis.id !== neu.id) return neu;
    if (!jetzt) return WEG;
    const aus = schluesselMischen(jetzt, basis, neu);
    if (!gleich(basis.fields, neu.fields) && !gleich(basis.fields, jetzt.fields)) aus.fields = felderMischen(jetzt.fields, basis.fields, neu.fields, Array.isArray(aus.pages) ? aus.pages.length : 0) || neu.fields;
    return aus;
  }

  /* Browser und Demo: Lesen, Mischen und Schreiben in einer Transaktion. Der Kern legt die Datenbank an (deshalb zuerst keys). */
  let offen = null;
  function verbindung(kern) {
    if (!offen) {
      offen = kern.keys('folders').then(() => new Promise((ja, nein) => {
        const r = indexedDB.open(DB_NAME);   // ohne Version: nie ein Versionssprung von hier
        r.onsuccess = () => { const db = r.result; db.onversionchange = () => { offen = null; db.close(); }; db.onclose = () => { offen = null; }; ja(db); };
        r.onerror = () => nein(r.error);
      }));
      offen.catch(() => { offen = null; });
    }
    return offen;
  }
  const putDocsBrowser = kern => async (neu, basis) => {
    const db = await verbindung(kern);
    return new Promise((ja, nein) => {
      const tx = db.transaction(FACH, 'readwrite'), st = tx.objectStore(FACH);
      let grund = null;
      tx.oncomplete = () => ja(neu.id);
      tx.onerror = () => nein(tx.error); tx.onabort = () => nein(grund || tx.error || new Error('Speichern abgebrochen'));
      const r = st.get(neu.id);
      r.onsuccess = () => { try { const m = mischen(r.result, basis, neu); if (m !== WEG) st.put(m); } catch (e) { grund = e; tx.abort(); } };
    });
  };

  /** Äußere Hülle um eine Datenbank mit putDocs(neu, basis): was app.js und alle Module als WFP.DB benutzen. */
  function umhuellen(db) {
    const stand = new WeakMap(), jeObjekt = new WeakMap(), laufend = new Set();
    const merken = o => { if (o && typeof o === 'object') stand.set(o, kopie(o)); return o; };
    // Reihenfolge wie in IndexedDB: was nach einem put gelesen oder gelöscht wird, sieht es – auch wenn niemand darauf gewartet hat
    const nachSchreiben = () => (laufend.size ? Promise.allSettled([...laufend]) : null);
    const aus = { ...db };
    aus.get = async (fach, id) => { if (fach !== FACH) return db.get(fach, id); await nachSchreiben(); return merken(await db.get(fach, id)); };
    aus.all = async fach => { if (fach !== FACH) return db.all(fach); await nachSchreiben(); const l = await db.all(fach); l.forEach(merken); return l; };
    aus.keys = async fach => { if (fach === FACH) await nachSchreiben(); return db.keys(fach); };
    aus.del = async (fach, id) => { if (fach === FACH) await nachSchreiben(); return db.del(fach, id); };
    aus.put = (fach, obj) => {
      if (fach !== FACH || !obj || typeof obj !== 'object') return db.put(fach, obj);
      let neu; try { neu = kopie(obj); } catch (e) { return Promise.reject(e); }   // der Stand beim Aufruf, nicht der beim Schreiben
      const schreiben = async () => { const basis = stand.get(obj), r = basis ? await db.putDocs(neu, basis) : await db.put(FACH, neu); stand.set(obj, neu); return r; };
      // Dasselbe Objekt zweimal kurz nacheinander: das zweite wartet, bis der gemerkte Stand des ersten feststeht (auch nach einem Fehler)
      const davor = jeObjekt.get(obj), p = davor ? davor.then(schreiben, schreiben) : schreiben();
      jeObjekt.set(obj, p); laufend.add(p);
      const fertig = () => { laufend.delete(p); if (jeObjekt.get(obj) === p) jeObjekt.delete(obj); };
      p.then(fertig, fertig);
      return p;
    };
    return aus;
  }

  const kern = window.WFP && window.WFP.DB; if (!kern) return;
  const innen = { ...kern, putDocs: putDocsBrowser(kern) };
  window.WFP.DB = umhuellen(innen);
  window.WFPDbSchutz = Object.freeze({ innen, umhuellen, mischen, gleich, kopie });
})();

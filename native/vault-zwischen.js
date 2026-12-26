/* Zwischenplatz der Ablage (1.0.33, Klaus: „ein Strich dauert im Tresor zu lange“; Plan und Entscheidungen docs/TRESORORDNER.md): eine geänderte PDF
   liegt sofort VERSCHLÜSSELT in dieser kleinen Browser-Datenbank und geht gesammelt nach kurzer Ruhe in den Tresor (vault-db.js). Endet die App
   vorher, spielt native-vault.js sie nach dem Entsperren ein – aber nur auf den Stand, auf dem sie beruht (basis = Prüfwerte der Tresor-Datei).
   Schlüssel: zufällig, 32 Byte, liegt nur verpackt in der nativen Hülle (innen Ablage-Schlüssel, außen Androids Schlüsselspeicher bzw. DPAPI) und
   kommt nur bei entsperrter Ablage heraus. Hier wird er nicht auslesbar eingelesen und beim Sperren vergessen. Ist der Zwischenplatz leer, wirft
   die Hülle ihn weg: Reste auf dem Datenträger sind dann nicht mehr zu öffnen. Klartext sind nur Kennung, Zeitpunkt und Prüfwerte.
   Kennt die Hülle zwischenSchluessel nicht (ältere Fassung), gibt es keinen Zwischenplatz und jede Datei geht wie bisher direkt in den Tresor. */
((g) => {
  'use strict';
  // Name einstellbar (window.WPPSpeicherNamen vor dem Laden, docs/UEBERNAHME-ANDERE-APPS.md): Apps am selben Ursprung teilen sich sonst die Datenbank
  const NAME = (g.WPPSpeicherNamen || {}).zwischen || 'WPPTresorZwischen1', VERLOREN = 'VAULT_ZWISCHEN_VERLOREN';
  const utf8 = new TextEncoder(), LAUF = Date.now().toString(36) + Math.random().toString(36).slice(2); let oeffnung = 0;
  function create({ bridge, location, vaultId }) {
    let auf = null, schluessel = null, halten = null;
    /* Je Öffnen der Ablage, nicht je Seite: Was vor dem Sperren liegen blieb (Schreiben gescheitert) und nach dem Entsperren nicht gelesen wurde
       (Schlüssel gerade nicht da, „Ohne diese Eingaben öffnen“), gilt wie das eines anderen Fensters und wird nie ersetzt */
    const SITZUNG = LAUF + '.' + (++oeffnung);
    /* Zwei Fenster, ein Schlüssel: wer ihn im Speicher hat, hält eine gemeinsame Sperre; weggeworfen wird er nur, wenn kein anderes Fenster sie hält */
    const L = g.navigator && g.navigator.locks, SPERRE = NAME + '|' + vaultId;
    const festhalten = () => (!L || halten ? Promise.resolve() : new Promise(ja => { let los; const bis = new Promise(r => { los = r; });
      halten = { los, frei: L.request(SPERRE, { mode: 'shared' }, () => { ja(); return bis; }).catch(() => { ja(); }) }; }));
    const loslassen = async () => { schluessel = null; const h = halten; halten = null; if (h) { h.los(); await h.frei; } };
    const oeffnen = () => auf || (auf = new Promise((ja, nein) => {
      const r = g.indexedDB.open(NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('dateien', { keyPath: 'key' });
      r.onsuccess = () => { const db = r.result; db.onversionchange = db.onclose = () => { try { db.close(); } catch { /* schon zu */ } auf = null; }; ja(db); };
      r.onerror = () => { auf = null; nein(r.error); };
    }));
    const tx = async (art, tun) => { const db = await oeffnen(); return new Promise((ja, nein) => {
      const t = db.transaction('dateien', art, art === 'readwrite' ? { durability: 'strict' } : undefined); let aus, grund = null; tun(t.objectStore('dateien'), w => { aus = w; }, e => { grund = e; t.abort(); });
      t.oncomplete = () => ja(aus); t.onerror = t.onabort = () => nein(grund || t.error || new Error('VAULT_ZWISCHEN_ABBRUCH')); }); };
    const key = id => vaultId + '|' + id;
    async function einlesen(neu) {
      const { schluessel: b64 } = await bridge.zwischenSchluessel({ location, neu });
      const roh = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      try { if (roh.length !== 32) throw new Error('VAULT_ZWISCHEN_SCHLUESSEL'); return await g.crypto.subtle.importKey('raw', roh, 'AES-GCM', false, ['encrypt', 'decrypt']); } finally { roh.fill(0); }
    }
    const holen = () => schluessel || (schluessel = festhalten().then(() => einlesen(false)).catch(error => { void loslassen(); throw error; }));
    // Ein nicht mehr auspackbarer Schlüssel wird nie still ersetzt, solange noch etwas mit ihm verschlüsselt ist (verwerfen() nach Bestätigung)
    const zumSchreiben = () => holen().catch(async error => { if (!unlesbar(error) || (await wartend()).length) throw error; await festhalten(); return schluessel = einlesen(true); });
    const wartend = () => tx('readonly', (s, aus) => { const l = [], r = s.openCursor(); r.onsuccess = () => { const c = r.result; if (!c) { aus(l); return; } if (c.value.vaultId === vaultId) l.push({ id: c.value.id, zeit: c.value.zeit }); c.continue(); }; });
    const zusatz = (id, stempel, basis) => utf8.encode(JSON.stringify([vaultId, id, stempel, basis]));
    async function zu(wert, aad) {
      const iv = g.crypto.getRandomValues(new Uint8Array(12)), s = g.WFPVaultCodec.strom(wert), klar = await s.lesen(0, s.size);
      return { iv, daten: await g.crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, await zumSchreiben(), klar) };
    }
    const aufmachen = async (x, aad) => g.WFPVaultCodec.decode(new Blob([await g.crypto.subtle.decrypt({ name: 'AES-GCM', iv: x.iv, additionalData: aad }, await holen(), x.daten)]));
    const unlesbar = error => error?.name === 'OperationError' || String(error?.code || error?.message || error).includes(VERLOREN);
    return {
      // ein Eintrag je Dokument: der neueste Stand ersetzt den vorigen (gelöschte Seiten überleben hier nicht)
      async merken(id, stempel, basis, inhalt) {
        const x = await zu(inhalt, zusatz(id, stempel, basis));
        const satz = { key: key(id), vaultId, id, stempel, basis, zeit: Date.now(), sitzung: SITZUNG, ...x };
        // Liegt dort der Eintrag eines anderen Fensters oder ein noch nicht eingespielter, bleibt er: der eigene kommt daneben
        // „Voll“ meldet der Browser als Abbruch; wirft put gleich (Arbeitsspeicher knapp beim Kopieren), gilt dasselbe und nicht ein Seitenfehler
        await tx('readwrite', (s, _, ab) => { const r = s.get(key(id)); r.onsuccess = () => { try { const daneben = key(id) + '|' + SITZUNG; if (r.result && r.result.sitzung !== SITZUNG) satz.key = daneben; else s.delete(daneben); s.put(satz); } catch (error) { ab(error); } }; });
      },
      // paare [Kennung, Stempel]; Stempel null = in jedem Fall (Dokument gelöscht)
      weg: paare => tx('readwrite', s => { for (const [id, stempel] of paare) { const r = s.openCursor(g.IDBKeyRange.bound(key(id), key(id) + '\uffff')); r.onsuccess = () => { const c = r.result; if (!c) return; if (c.value.id === id && (stempel === null || c.value.stempel === stempel)) c.delete(); c.continue(); }; } }),
      /* Alles, was von dieser Ablage noch wartet, mit Inhalt; inhalt = null: nicht mehr zu entschlüsseln (Schlüssel verloren oder Daten verdorben) */
      async lesen() {
        const aus = [];
        for (const x of await tx('readonly', (s, r2) => { const r = s.getAll(); r.onsuccess = () => r2(r.result.filter(e => e.vaultId === vaultId)); })) {
          let inhalt = null; try { inhalt = await aufmachen(x, zusatz(x.id, x.stempel, x.basis)); } catch (error) { if (!unlesbar(error)) throw error; }
          aus.push({ id: x.id, stempel: x.stempel, basis: x.basis, zeit: x.zeit, inhalt });
        }
        return aus.sort((a, b) => a.zeit - b.zeit);
      },
      /* Einspielen beim Start: zwei Fenster nacheinander, nie zugleich (sonst nach einem Absturz zwei Kopien). Übersprungen wird es nie: das zweite
         Fenster zeigte sonst einen Stand ohne den wartenden Strich und überschriebe ihn (Nachprüfung 22.12.2026) */
      einspielen: tun => (L ? L.request(SPERRE + '|einspielen', { mode: 'exclusive' }, tun) : tun()),
      /** Was wartet, ohne den Schlüssel: für den Hinweis beim Sperren */
      wartend,
      /** Genanntes Unlesbares nach Bestätigung löschen: nur genau diese Stände [Kennung, Stempel], Neueres bleibt. Einen neuen Schlüssel holt erst das
          nächste Ablegen, und nur, wenn der alte wirklich verloren ist und nichts mehr wartet (zumSchreiben) */
      async verwerfen(paare) { await this.weg(paare); await loslassen(); },
      /** Kleine Datensätze (angenommene, noch nicht gespeicherte Striche) mit demselben Schlüssel */
      siegeln: (wert, wofuer) => zu(wert, utf8.encode(vaultId + '|' + wofuer)),
      entsiegeln: (x, wofuer) => aufmachen(x, utf8.encode(vaultId + '|' + wofuer)),
      vergessen() { void loslassen(); },
      /** Leer? Dann Schlüssel wegwerfen. mehr() = noch anderes, das mit ihm verschlüsselt ist */
      async aufraeumen(mehr = async () => 0) {
        const leer = async () => !(await wartend()).length && !await mehr(), weg = async () => { if (!await leer()) return false; await bridge.zwischenSchluesselWeg({ location }); return true; };
        if (!await leer()) return false;
        await loslassen();
        return L ? L.request(SPERRE, { mode: 'exclusive', ifAvailable: true }, frei => (frei ? weg() : false)) : weg();
      }
    };
  }
  g.WFPVaultZwischen = Object.freeze({ create, NAME, VERLOREN });
})(globalThis);

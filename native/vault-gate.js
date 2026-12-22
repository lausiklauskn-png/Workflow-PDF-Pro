/* Startup/switch boundary for WFP.DB. Waiting for a locked vault is deliberately
   a pending promise, never a fabricated missing record or empty library.
   The UI owns unlock/retry and must call resume only after successful recovery. */
((g) => {
  'use strict';
  const MARKEN = g.__wfpVaultMarken = new WeakMap();   // Bytes → Prüfwert ihres Datensatzes (vault-db.js trägt gelesene ein)
  const METHODS = ['all','keys','get','put','del','vektorenWeg','putFile','getFile','persist'];
  class Gate {
    constructor(onError = () => {}) {
      this.onError = onError; this.active = 0; this.target = null;
      this.fault = false; this.generation = 0;
      this.leases = 0; this.leaseWaiters = []; this.pausing = false;
      this.waiters = []; this.drainers = []; this.blocked = true;
      this.db = Object.freeze(Object.fromEntries(METHODS.map(method => [method, (...args) => {
        // Preserve arguments at invocation, even if unlock takes several minutes.
        const copy = structuredClone(args);
        return this.run(method, copy);
      }]).concat([['aendern', (store, id, fn) => {
        // DB.aendern (Kern 1.2.5): Lesen, Ändern und Schreiben in einem Zug. fn ist eine Funktion und geht NICHT durch structuredClone; sie läuft
        // innen auf einer Kopie. Wirft sie, ist das ein Fehler des Aufrufers: nichts wird geschrieben, und das Tor sperrt deshalb nicht.
        let wurf = null;
        const sicher = d => { try { return fn(d); } catch (error) { wurf = { error }; return false; } };
        return this.run('aendern', [store, id, sicher]).then(r => { if (wurf) throw wurf.error; return r; });
      }], ['dateiMitText', (id, bytes, text) => {
        /* Datei und Seitentext in einem Zug (vault-db.js). Danach ist bekannt, welcher Stand diese Bytes sind: istStand spart das Lesen der ganzen Datei. */
        return this.run('dateiMitText', [id, structuredClone(bytes), structuredClone(text)]).then(stand => { if (stand) MARKEN.set(bytes, stand); });
      }], ['istStand', async (id, bytes) => {
        // true = diese Bytes sind der jetzige Stand; false = unbekannt, dann muss der Aufrufer selbst vergleichen
        if (!bytes || !MARKEN.has(bytes)) return false; const stand = MARKEN.get(bytes); return stand === await this.run('standVon', [id]);
      }]])));
    }
    async run(method, args) {
      if (this.fault) throw new Error('VAULT_RECOVERY_REQUIRED');
      const generation = this.generation;
      while (this.blocked) await new Promise(resolve => this.waiters.push(resolve));
      if (generation !== this.generation && ['put','aendern','del','putFile','vektorenWeg','dateiMitText'].includes(method))
        throw new Error('VAULT_RECOVERY_REQUIRED');
      const target = this.target; this.active++;
      try {
        // Ein Ziel ohne aendern: wie WFP.dbAendern mit get und put
        if (method === 'aendern' && typeof target.aendern !== 'function') { const d = await target.get(args[0], args[1]); if (!d || args[2](d) === false) return null; await target.put(args[0], d); return d; }
        // Ziel ohne Tresor (Browser-Datenbank): Datei, Text und Vektoren nacheinander wie bisher; Stand unbekannt
        if (method === 'standVon' && typeof target.standVon !== 'function') return '';
        if (method === 'dateiMitText' && typeof target.dateiMitText !== 'function') { const [id, bytes, text] = args; if (!text) { await target.putFile(id, bytes); return ''; } await target.put('files', { id, bytes }); await target.put('texte', text); await target.vektorenWeg(id); return ''; }
        return await target[method](...args);
      }
      catch (error) {
        this.blocked = true; this.fault = true; this.generation++;
        // A UI callback must not hide the underlying storage failure.
        try { this.onError(error); } catch { /* Keep the storage error. */ }
        throw error;
      } finally {
        if (--this.active === 0) for (const resolve of this.drainers.splice(0)) resolve();
      }
    }
    async pause() {
      // Imports must finish in the storage in which they started. Let their
      // ordinary DB calls finish before closing the gate (otherwise deadlock).
      this.pausing = true;
      if (this.leases) await new Promise(resolve => this.leaseWaiters.push(resolve));
      this.blocked = true;
      if (this.active) await new Promise(resolve => this.drainers.push(resolve));
    }
    async stable(work) {
      if (this.pausing || this.blocked || this.fault || !this.target) throw new Error('VAULT_RECOVERY_REQUIRED');
      this.leases++;
      try { return await work(); }
      finally { if (--this.leases === 0) for (const resolve of this.leaseWaiters.splice(0)) resolve(); }
    }
    resume(target = this.target) {
      if (this.active || this.leases || !target || METHODS.some(method => typeof target[method] !== 'function'))
        throw new Error('VAULT_GATE_NOT_READY');
      this.target = target; this.blocked = false; this.fault = false; this.pausing = false;
      for (const resolve of this.waiters.splice(0)) resolve();
    }
  }
  g.WFPVaultGate = Gate;
})(globalThis);

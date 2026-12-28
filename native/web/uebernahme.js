/* Browser-App „Workflow PDF“ (28.12.2026): Dokumente aus der bisherigen Pro-Web-Version übernehmen. Sie liegt unter derselben Adresse (github.io) in Datenbanken
   mit dem Vorsatz „wpp-web:“. Die Dokumente der alten einfachen App brauchen das nicht: deren Datenbank benutzt diese App selbst weiter.

   Regeln: kopieren, nachlesen, erst dann melden. In der bisherigen Fassung wird nur gelesen, dort wird nichts gelöscht oder geändert. Ein vorhandenes Dokument wird
   nie überschrieben: steht unter derselben Kennung hier schon etwas anderes, kommt das von dort als eigenes Dokument „… (andere Fassung)“ dazu. Ein Dokument mit
   allem, was dazugehört, wird in EINEM Zug geschrieben, also ganz oder gar nicht; nach einem Abbruch geht es beim nächsten Start weiter. Solange dort weitergearbeitet
   wird, kommt bei jedem Start das Neue dazu. Was hier gelöscht wurde, kommt nicht wieder, außer es wurde dort danach geändert (Merkliste „Umzug1“). */
(() => {
  'use strict';
  const A = window.WPPWeb && window.WPPWeb.alt; if (!A || window.top !== window || (window.WFPDemo && window.WFPDemo.aktiv)) return;
  const T = {
    laeuft: ['Dokumente aus der bisherigen Web-Fassung werden übernommen: {i} von {n}', 'Bringing over documents from the previous web version: {i} of {n}', 'Документы из прежней веб-версии переносятся: {i} из {n}', 'يجري نقل المستندات من إصدار الويب السابق: {i} من {n}'],
    fertig: ['Aus der bisherigen Web-Fassung übernommen: {n}. Dort bleibt alles, wie es ist.', 'Brought over from the previous web version: {n}. Everything stays there as it is.', 'Перенесено из прежней веб-версии: {n}. Там всё остаётся как было.', 'نُقل من إصدار الويب السابق: {n}. يبقى كل شيء هناك كما هو.'],
    platz: ['Der Speicher im Browser reicht nicht. Noch nicht übernommen: {n}. Diese Dokumente liegen unverändert in der bisherigen Web-Fassung.', 'The browser does not have enough storage. Not brought over yet: {n}. These documents are unchanged in the previous web version.', 'В браузере не хватает места. Ещё не перенесено: {n}. Эти документы без изменений лежат в прежней веб-версии.', 'مساحة التخزين في المتصفح لا تكفي. لم يُنقل بعد: {n}. تبقى هذه المستندات دون تغيير في إصدار الويب السابق.'],
    fehler: ['Noch nicht übernommen: {n}. Diese Dokumente liegen unverändert in der bisherigen Web-Fassung. Beim nächsten Start versucht es die App wieder.', 'Not brought over yet: {n}. These documents are unchanged in the previous web version. The app tries again at the next start.', 'Ещё не перенесено: {n}. Эти документы без изменений лежат в прежней веб-версии. При следующем запуске приложение попробует снова.', 'لم يُنقل بعد: {n}. تبقى هذه المستندات دون تغيير في إصدار الويب السابق. يحاول التطبيق مجددًا عند التشغيل التالي.'],
    andere: [' (andere Fassung)', ' (other version)', ' (другая версия)', ' (إصدار آخر)']
  };
  const t = (k, w = {}) => T[k][Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(String(document.documentElement.lang || 'de').slice(0, 2)))].replace(/\{(\w)\}/g, (_, x) => w[x]);
  const melde = s => { try { window.__wfpdf.dlg.toast(s); } catch { /* ohne Meldung */ } }, warte = ms => new Promise(r => setTimeout(r, ms));
  const FAECHER = ['docs', 'files', 'texte', 'vektoren'], STAPEL = ['auftraege', 'dateien', 'seiten'];
  const stand = { fertig: false, neu: 0, offen: 0 };

  const oeffnen = (name, version, bauen) => new Promise((ja, nein) => { const q = indexedDB.open(name, version); q.onupgradeneeded = () => bauen(q.result); q.onsuccess = () => { q.result.onversionchange = () => q.result.close(); ja(q.result); }; q.onerror = () => nein(q.error); });
  /** Ein Zug über mehrere Fächer: tun(fach) stellt die Anfragen, fertig ist er erst, wenn der Browser ihn abgeschlossen hat. */
  const zug = (db, faecher, art, tun) => new Promise((ja, nein) => { const x = db.transaction(faecher, art); let aus, wurf = null; x.oncomplete = () => ja(aus); x.onabort = () => nein(wurf || x.error || new Error('abgebrochen'));
    try { aus = tun(n => x.objectStore(n)); } catch (e) { wurf = e; x.abort(); } });   // wirft eine Anfrage sofort, schriebe der Browser sonst die davor trotzdem
  const lies = async (db, fach, k) => (await zug(db, [fach], 'readonly', f => f(fach).get(k))).result, schluessel = async (db, fach) => (await zug(db, [fach], 'readonly', f => f(fach).getAllKeys())).result;
  const bereich = (id, z) => IDBKeyRange.bound(id + z, id + z + '\uffff');

  const bytes = x => (x instanceof ArrayBuffer ? new Uint8Array(x) : ArrayBuffer.isView(x) ? new Uint8Array(x.buffer, x.byteOffset, x.byteLength) : null);
  function gleich(a, b) {
    if (a === b || (a !== a && b !== b)) return true; if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    const x = bytes(a), y = bytes(b); if (x || y) { if (!x || !y || x.length !== y.length) return false; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false; return true; }
    if (a instanceof Date || b instanceof Date) return +a === +b;
    const k = Object.keys(a), l = Object.keys(b); return Array.isArray(a) === Array.isArray(b) && k.length === l.length && k.every(n => Object.hasOwn(b, n) && gleich(a[n], b[n]));
  }
  const stempel = async d => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(d)))), x => x.toString(16).padStart(2, '0')).join('').slice(0, 24);

  /** Ein Dokument mit allem, was dazugehört: PDF, aufgehobene Fassungen (‹id›~…), Seitentext, Suchwerte (‹id›#…) – aus EINEM Zug, also von einem Stand. */
  async function lesen(db, id) {
    const q = await zug(db, FAECHER, 'readonly', f => ({ docs: [f('docs').get(id)], files: [f('files').get(id), f('files').getAll(bereich(id, '~'))], texte: [f('texte').get(id)], vektoren: [f('vektoren').get(id), f('vektoren').getAll(bereich(id, '#'))] }));
    return Object.fromEntries(FAECHER.map(n => [n, q[n].flatMap(r => r.result ?? [])]));
  }
  /* Die letzten Zeichen vor dem Schließen stehen dort vielleicht nur im Notstand des Kerns (notstandEinspielen in app.js) */
  function mitNotstand(d) {
    try { const n = JSON.parse(A.lesen('wfpdf_notstand_v1') || 'null'); if (n && n.id === d.id && Array.isArray(n.fields) && (d.updatedAt || '') < (n.updatedAt || '')) return { ...d, fields: n.fields, name: n.name || d.name, updatedAt: n.updatedAt }; } catch { /* unlesbar */ }
    return d;
  }
  const umbenannt = (teile, id, neu, name) => Object.fromEntries(FAECHER.map(n => [n, teile[n].map(s => ({ ...s, id: neu + s.id.slice(id.length), ...(n === 'docs' ? { name } : {}) }))]));
  async function schreiben(db, teile) {
    await zug(db, FAECHER, 'readwrite', f => { for (const n of FAECHER) for (const s of teile[n]) f(n).add(s); });   // add: Vorhandenes bricht den ganzen Zug ab
    if (window.__umzugNach) await window.__umzugNach(teile.docs[0].id);   // nur Proben
    if (!gleich(await lesen(db, teile.docs[0].id), teile)) throw new Error('Nachlesen stimmt nicht: ' + teile.docs[0].id);
  }
  const dasselbe = (a, b) => a.docs[0].name === b.docs[0].name && gleich(a.docs[0].fields || [], b.docs[0].fields || []) && gleich(a.files.find(x => x.id === a.docs[0].id)?.bytes, b.files.find(x => x.id === b.docs[0].id)?.bytes);

  async function dokument(alt, neu, merk, id) {
    const roh = await lesen(alt, id); if (!roh.docs[0]) return false;                                    // dort gerade gelöscht
    roh.docs[0] = mitNotstand(roh.docs[0]);
    const s = await stempel(roh.docs[0]); if ((await lies(merk, 'stand', 'dok:' + id))?.stempel === s) return false;
    const fertig = () => zug(merk, ['stand'], 'readwrite', f => f('stand').put({ id: 'dok:' + id, stempel: s, zeit: new Date().toISOString() }));
    if (roh.docs[0].folderId) await ordner(alt, neu, roh.docs[0].folderId);
    let teile = roh;
    if (await lies(neu, 'docs', id) || await lies(neu, 'files', id)) {
      const hier = await lesen(neu, id); if (hier.docs[0] && dasselbe(roh, hier)) { await fertig(); return false; }
      const kennung = id + '-' + s.slice(0, 8); if (await lies(neu, 'docs', kennung)) { await fertig(); return false; }
      teile = umbenannt(roh, id, kennung, roh.docs[0].name + t('andere'));
    }
    await platz(teile); await schreiben(neu, teile); await fertig(); return true;
  }
  /* Vor dem Schreiben nachsehen, ob es passt, mit Luft für die Arbeit danach (20 MB). Nennt der Browser keine Zahlen oder irrt er, bricht der Zug selbst ab: auch dann bleibt nichts Halbes. */
  async function platz(teile) {
    let e = null; try { e = await navigator.storage.estimate(); } catch { return; }
    const n = teile.files.reduce((s, f) => s + (bytes(f.bytes)?.length || 0), 0);
    if (e && e.quota && e.quota - e.usage < n + 20e6) throw new DOMException('kein Platz', 'QuotaExceededError');
  }
  async function ordner(alt, neu, id) { if (await lies(neu, 'folders', id)) return; const o = await lies(alt, 'folders', id); if (o) await zug(neu, ['folders'], 'readwrite', f => { f('folders').add(o); }); }
  const einmal = async (merk, k, tun) => { if (await lies(merk, 'stand', k)) return; await tun(); await zug(merk, ['stand'], 'readwrite', f => f('stand').put({ id: k, zeit: new Date().toISOString() })); };
  /** Noch nicht fertige Stapel („Stapel prüfen“): gewählte Dateien stehen vielleicht nur dort. */
  async function stapel(merk) {
    const alt = await A.oeffnen('WPPStapel1'); if (!alt) return;
    const neu = await oeffnen('WPPStapel1', 1, d => { d.createObjectStore('auftraege', { keyPath: 'id' }); d.createObjectStore('dateien', { keyPath: 'id' }); d.createObjectStore('seiten', { keyPath: 'k' }); });
    try {
      for (const id of await schluessel(alt, 'auftraege')) await einmal(merk, 'stapel:' + id, async () => {
        const q = await zug(alt, STAPEL, 'readonly', f => [f('auftraege').get(id), f('dateien').get(id), f('seiten').getAll(bereich(id, ':'))]); if (!q[0].result || await lies(neu, 'auftraege', id)) return;
        await zug(neu, STAPEL, 'readwrite', f => { f('auftraege').add(q[0].result); if (q[1].result) f('dateien').add(q[1].result); for (const s of q[2].result) f('seiten').add(s); });
      });
    } finally { alt.close(); neu.close(); }
  }

  async function lauf() {
    const alt = await A.oeffnen('WorkflohPDF1'); if (!alt) return;
    const neu = await oeffnen('WorkflohPDF1', 3, () => { throw new Error('Der Kern hat seine Datenbank noch nicht angelegt'); }), merk = await oeffnen('Umzug1', 1, d => d.createObjectStore('stand', { keyPath: 'id' }));
    try {
      for (const id of await schluessel(alt, 'folders')) await einmal(merk, 'ordner:' + id, () => ordner(alt, neu, id));
      const ids = await schluessel(alt, 'docs'), bekannt = new Set((await schluessel(merk, 'stand')).map(String)), frisch = ids.filter(id => !bekannt.has('dok:' + id)).length;
      let i = 0, voll = false, zuletzt = 0;
      for (const id of ids) {
        i++; if (voll) { stand.offen++; continue; }
        if (frisch > 5 && Date.now() - zuletzt > 2500) { zuletzt = Date.now(); melde(t('laeuft', { i, n: ids.length })); }
        try { if (await dokument(alt, neu, merk, id)) stand.neu++; }
        catch (e) { stand.offen++; if (e && e.name === 'QuotaExceededError') voll = true; console.warn('Übernahme', id, e); }
        await warte(0);
      }
      await stapel(merk).catch(e => console.warn('Übernahme der Stapel', e));
      if (stand.neu) { while (window.__wfpdf.S.doc) await warte(1000); await window.__wfpdf.ladeBibliothek(); }   // die Liste erst neu lesen, wenn kein Dokument offen ist
      if (stand.offen) melde(t(voll ? 'platz' : 'fehler', { n: stand.offen })); else if (stand.neu) melde(t('fertig', { n: stand.neu }));
    } finally { alt.close(); neu.close(); merk.close(); }
  }
  addEventListener('load', async () => {
    try {
      while (!window.__wfpdf || !window.WFP || !window.WFP.DB) await warte(200);
      await window.WFP.DB.keys('docs'); await warte(1200);
      // zwei Fenster nehmen nie zugleich dasselbe Dokument
      if (navigator.locks) await navigator.locks.request('umzug', { ifAvailable: true }, l => (l ? lauf() : null)); else await lauf();
    } catch (e) { console.warn('Übernahme', e); }
    finally { stand.fertig = true; }
  }, { once: true });
  window.WPPUebernahme = stand;
})();

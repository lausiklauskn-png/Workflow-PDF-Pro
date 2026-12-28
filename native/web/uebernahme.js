/* Browser-App „Workflow PDF“ (28.12.2026): Dokumente aus der bisherigen Pro-Web-Version übernehmen. Sie liegt unter derselben Adresse (github.io) in Datenbanken
   mit dem Vorsatz „wpp-web:“. Die Dokumente der alten einfachen App brauchen das nicht: deren Datenbank benutzt diese App selbst weiter.

   Regeln: kopieren, nachlesen, erst dann melden. In der bisherigen Fassung wird nur gelesen, dort wird nichts gelöscht oder geändert. Ein vorhandenes Dokument wird
   nie überschrieben: Was dort dazukam und hier fehlt (Termin, Ordner, aufgehobene Fassung …), wird ergänzt; steht hier schon etwas anderes, kommt das von dort als
   eigenes Dokument „… (andere Fassung)“ dazu. Ein Dokument mit allem, was dazugehört, wird in EINEM Zug geschrieben, also ganz oder gar nicht; nach einem Abbruch
   geht es beim nächsten Start weiter. Die Merkliste „Umzug1“ hält je Dokument den Stand JEDER Angabe dort fest: beim nächsten Start zählt nur, was sich dort seitdem
   geändert hat. Darum macht Arbeit hier nie eine zweite Fassung, und hier Gelöschtes kommt nur wieder, wenn dort danach sein Inhalt geändert wurde. */
(() => {
  'use strict';
  const A = window.WPPWeb && window.WPPWeb.alt; if (!A || window.top !== window || (window.WFPDemo && window.WFPDemo.aktiv)) return;
  const T = {
    laeuft: ['Dokumente aus der bisherigen Web-Fassung werden übernommen: {i} von {n}', 'Bringing over documents from the previous web version: {i} of {n}', 'Документы из прежней веб-версии переносятся: {i} из {n}', 'يجري نقل المستندات من إصدار الويب السابق: {i} من {n}'],
    fertig: ['Aus der bisherigen Web-Fassung übernommen: {n}. Dort bleibt alles, wie es ist.', 'Brought over from the previous web version: {n}. Everything stays there as it is.', 'Перенесено из прежней веб-версии: {n}. Там всё остаётся как было.', 'نُقل من إصدار الويب السابق: {n}. يبقى كل شيء هناك كما هو.'],
    platz: ['Der Speicher im Browser reicht nicht. Noch nicht übernommen: {n}. Das liegt unverändert in der bisherigen Web-Fassung.', 'The browser does not have enough storage. Not brought over yet: {n}. This is still unchanged in the previous web version.', 'В браузере не хватает места. Ещё не перенесено: {n}. Всё это без изменений лежит в прежней веб-версии.', 'مساحة التخزين في المتصفح لا تكفي. لم يُنقل بعد: {n}. يبقى ذلك دون تغيير في إصدار الويب السابق.'],
    fehler: ['Noch nicht übernommen: {n}. Das liegt unverändert in der bisherigen Web-Fassung. Beim nächsten Start versucht es die App wieder.', 'Not brought over yet: {n}. This is still unchanged in the previous web version. The app tries again at the next start.', 'Ещё не перенесено: {n}. Всё это без изменений лежит в прежней веб-версии. При следующем запуске приложение попробует снова.', 'لم يُنقل بعد: {n}. يبقى ذلك دون تغيير في إصدار الويب السابق. يحاول التطبيق مجددًا عند التشغيل التالي.'],
    // Ein Satz in den Einstellungen unter „Speicher“: daran ist abzulesen, ob die alte Adresse umgeleitet werden darf (docs/BROWSER-APP.md)
    satzLaeuft: ['Die App sieht gerade nach, ob alles aus der bisherigen Web-Fassung übernommen ist …', 'Checking whether everything from the previous web version was brought over …', 'Приложение проверяет, всё ли перенесено из прежней веб-версии …', 'يتحقق التطبيق الآن من نقل كل شيء من إصدار الويب السابق …'],
    satzWoanders: ['Ein anderes Fenster der App sieht gerade nach, ob alles aus der bisherigen Web-Fassung übernommen ist.', 'Another window of the app is checking whether everything from the previous web version was brought over.', 'Другое окно приложения сейчас проверяет, всё ли перенесено из прежней веб-версии.', 'نافذة أخرى للتطبيق تتحقق الآن من نقل كل شيء من إصدار الويب السابق.'],
    satzFehler: ['⚠ Ob alles aus der bisherigen Web-Fassung übernommen ist, ließ sich nicht prüfen. Schließe die App und öffne sie noch einmal.', '⚠ Could not check whether everything from the previous web version was brought over. Close the app and open it again.', '⚠ Не удалось проверить, всё ли перенесено из прежней веб-версии. Закройте приложение и откройте его снова.', '⚠ تعذّر التحقق من نقل كل شيء من إصدار الويب السابق. أغلق التطبيق وافتحه مرة أخرى.'],
    satzNichts: ['In diesem Browser gibt es keine Dokumente aus der bisherigen Web-Fassung.', 'This browser has no documents from the previous web version.', 'В этом браузере нет документов из прежней веб-версии.', 'لا توجد في هذا المتصفح مستندات من إصدار الويب السابق.'],
    satzOffen: ['⚠ Noch nicht alles übernommen. Es fehlt aus der bisherigen Web-Fassung: {n}.', '⚠ Not everything has been brought over. Missing from the previous web version: {n}.', '⚠ Перенесено ещё не всё. Не хватает из прежней веб-версии: {n}.', '⚠ لم يُنقل كل شيء بعد. الناقص من إصدار الويب السابق: {n}.'],
    satzStriche: ['⚠ Noch nicht alles übernommen. In der bisherigen Web-Fassung wartet eine Markierung aufs Speichern: Öffne diese einmal und danach die App hier.', '⚠ Not everything has been brought over. A highlight in the previous web version is still waiting to be saved: open that version once, then this app.', '⚠ Перенесено ещё не всё. В прежней веб-версии одна пометка ждёт сохранения: откройте её один раз, а затем это приложение.', '⚠ لم يُنقل كل شيء بعد. في إصدار الويب السابق تمييز ينتظر الحفظ: افتحه مرة واحدة ثم افتح هذا التطبيق.'],
    satzAlles: ['✓ Alles übernommen. Dokumente in der bisherigen Web-Fassung: {n}. Nachgesehen: {z}.', '✓ Everything has been brought over. Documents in the previous web version: {n}. Checked: {z}.', '✓ Всё перенесено. Документов в прежней веб-версии: {n}. Проверено: {z}.', '✓ نُقل كل شيء. المستندات في إصدار الويب السابق: {n}. وقت التحقق: {z}.'],
    andere: [' (andere Fassung)', ' (other version)', ' (другая версия)', ' (إصدار آخر)']
  };
  const t = (k, w = {}) => T[k][Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(String(document.documentElement.lang || 'de').slice(0, 2)))].replace(/\{(\w)\}/g, (_, x) => w[x]);
  const melde = s => { try { window.__wfpdf.dlg.toast(s); } catch { /* ohne Meldung */ } }, warte = ms => new Promise(r => setTimeout(r, ms));
  const FAECHER = ['docs', 'files', 'texte', 'vektoren'], STAPEL = ['auftraege', 'dateien', 'seiten'];
  const stand = { fertig: false, geprueft: '', gesamt: 0, stapel: 0, neu: 0, offen: 0, striche: 0, fehler: false, woanders: false };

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
  /** Prüfwert einer Angabe; Dateien und Suchwerte gehen mit ihrem eigenen Prüfwert ein */
  const hex = async b => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)), x => x.toString(16).padStart(2, '0')).join('').slice(0, 24);
  async function stempel(w) { const roh = [], j = JSON.stringify(w, (k, x) => { const b = x && typeof x === 'object' ? bytes(x) : null; return b ? '\u0000' + roh.push(b) : x; }); return hex(new TextEncoder().encode([j, ...await Promise.all(roh.map(hex))].join('\n'))); }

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
  const umbenannt = (teile, id, neu, name) => Object.fromEntries(FAECHER.map(n => [n, teile[n].map(s => ({ ...s, id: neu + s.id.slice(id.length), ...(n === 'docs' && name !== undefined ? { name } : {}) }))]));
  /** Ein ganzes Dokument. reste = was hier unter seiner Kennung liegt, ohne dass es das Dokument gibt (Rest von etwas Gelöschtem): es wird beiseite gelegt, nicht gelöscht. */
  async function schreiben(db, teile, reste) {
    const id = teile.docs[0].id, weg = id + '-rest-' + Date.now().toString(36), schon = new Set(), beiseite = {};
    for (const n of FAECHER) beiseite[n] = (reste?.[n] || []).filter(s => { if (!teile[n].some(x => gleich(x, s))) return true; schon.add(n + s.id); return false; });
    await zug(db, FAECHER, 'readwrite', f => { for (const n of FAECHER) {
      for (const s of beiseite[n]) { f(n).delete(s.id); f(n).add({ ...s, id: weg + s.id.slice(id.length) }); }
      for (const s of teile[n]) if (!schon.has(n + s.id)) f(n).add(s);   // add: Vorhandenes bricht den ganzen Zug ab
    } });
    if (window.__umzugNach) await window.__umzugNach(id);   // nur Proben
    if (!gleich(await lesen(db, id), teile) || !gleich(await lesen(db, weg), umbenannt(beiseite, id, weg))) throw new Error('Nachlesen stimmt nicht: ' + id);
  }

  /* ---------- Was dort anders ist ---------- */
  // Schreibt die App von selbst mit: Dazu kommt es nur, wo es hier fehlt; ein Unterschied allein macht keine andere Fassung. Briefkopf und
  // Bildbeschreibung schreibt sie selbst, bis es jemand von Hand tut (hand, eigen); wie im Kern geht die Angabe von Hand vor.
  const VON_SELBST = new Set(['docs.createdAt', 'docs.updatedAt', 'docs.thumb', 'docs.einSumme', 'docs.pruefung', 'docs.pruefGefragt', 'docs.pdfRest', 'docs.wppOcr', 'texte.v', 'texte.ocr', 'vektoren']);
  const VON_HAND = { 'docs.briefkopf': 'hand', 'docs.bild': 'eigen' };
  // Gilt unabhängig davon, ob die PDF hier noch dieselbe ist; alles andere (Seiten, Felder, Text …) passt nur zu genau dieser Datei
  const OHNE_DATEI = new Set(['docs.name', 'docs.folderId', 'docs.termine', 'docs.briefkopf', 'docs.personen', 'docs.bild']);
  const leer = v => v == null || v === '' || (typeof v === 'object' && !bytes(v) && !(v instanceof Date) && (Array.isArray(v) ? v.every(leer) : !Object.keys(v).length));
  const vonSelbst = (k, w) => VON_SELBST.has(k) || (!!VON_HAND[k] && !w[VON_HAND[k]]), nurHand = w => ({ ...w, am: 0, eigenZeit: 0, modell: 0, modellZeit: 0, sig: 0 });
  /** Alle Angaben eines Dokuments einzeln: docs.…, texte.…, files (die PDF), files~… (aufgehobene Fassungen), vektoren */
  function angaben(teile, id) {
    const m = {}, dazu = (fach, s) => { for (const [k, v] of Object.entries(s || {})) if (k !== 'id' && v !== undefined) m[fach + '.' + k] = v; };
    dazu('docs', teile.docs[0]); dazu('texte', teile.texte[0]); for (const { id: k, ...s } of teile.files) m['files' + k.slice(id.length)] = s; if (teile.vektoren.length) m.vektoren = teile.vektoren;
    return m;
  }
  /** '' = schon da oder ohne Belang · dazu = fehlt hier, ergänzen · streit = hier steht etwas anderes */
  function urteil(k, dort, hier, selbe) {
    if (leer(dort) || gleich(dort, hier)) return '';
    const h = VON_HAND[k]; if (h && dort[h] && !leer(hier)) return !hier[h] ? 'dazu' : gleich(nurHand(dort), nurHand(hier)) ? '' : 'streit';
    if (leer(hier) && (selbe || OHNE_DATEI.has(k))) return 'dazu';
    return vonSelbst(k, dort) ? '' : 'streit';
  }
  /** Fehlendes in ein vorhandenes Dokument, in einem Zug; was inzwischen hier steht, bleibt */
  async function ergaenzen(db, id, teile, dazu) {
    const w = fach => Object.entries(dazu).filter(([k]) => k.startsWith(fach + '.')).map(([k, v]) => [k.slice(fach.length + 1), v]), ds = w('docs'), ts = w('texte'), fs = teile.files.filter(s => dazu['files' + s.id.slice(id.length)]), vs = dazu.vektoren || [];
    const setzen = l => x => { for (const [k, v] of l) { const h = VON_HAND['docs.' + k]; if (leer(x[k]) || (h && v[h] && !x[k][h])) x[k] = structuredClone(v); } };
    await zug(db, FAECHER, 'readwrite', f => {
      f('docs').get(id).onsuccess = e => { const x = e.target.result; if (!x) return e.target.transaction.abort(); setzen(ds)(x); f('docs').put(x); };   // hier gerade gelöscht: nichts anlegen
      if (ts.length) f('texte').get(id).onsuccess = e => { const x = e.target.result || { id }; setzen(ts)(x); f('texte').put(x); };
      for (const s of fs) f('files').add(s); for (const s of vs) f('vektoren').add(s);
    });
    // Offenes Dokument und Liste halten eigene Abbilder: sonst nähme ihr nächstes Speichern das Ergänzte wieder weg
    if (ds.length) await window.WPPDocAendern(id, setzen(ds)); if (ts.length) window.__wfpdf.suche?.TEXTE?.delete(id);
    // Im offenen Dokument wurde dieselbe Angabe gerade gesetzt und ist noch nicht gespeichert: das Abbild des Editors gewinnt, also offen lassen (nächster Start: andere Fassung)
    const off = window.__wfpdf.S.doc; if (off && off.id === id) for (const [k, v] of ds) if (!gleich(off[k], v)) throw new Error('Im offenen Dokument steht schon etwas anderes: ' + id + ' ' + k);
    const da = angaben(await lesen(db, id), id); for (const [k, v] of Object.entries(dazu)) if (!gleich(da[k], v)) throw new Error('Nachlesen stimmt nicht: ' + id + ' ' + k);
  }

  async function dokument(alt, neu, merk, id) {
    const roh = await lesen(alt, id); if (!roh.docs[0]) return false;                                    // dort gerade gelöscht
    roh.docs[0] = mitNotstand(roh.docs[0]);
    const dort = angaben(roh, id), ab = Object.fromEntries(await Promise.all(Object.entries(dort).map(async ([k, v]) => [k, await stempel(v)]))), merker = await lies(merk, 'stand', 'dok:' + id);
    const anders = Object.keys(dort).filter(k => ab[k] !== merker?.teile?.[k]); if (!anders.length) return false;
    const fertig = () => zug(merk, ['stand'], 'readwrite', f => f('stand').put({ id: 'dok:' + id, teile: ab, zeit: new Date().toISOString() })), inOrdner = async () => { if (roh.docs[0].folderId) await ordner(alt, neu, roh.docs[0].folderId); };
    const da = await lesen(neu, id);
    if (!da.docs[0]) {
      if (merker && anders.every(k => vonSelbst(k, dort[k]))) { await fertig(); return false; }          // hier gelöscht, dort nichts Neues von Hand
      await platz(roh); await inOrdner(); await schreiben(neu, roh, da); await fertig(); return true;
    }
    const hier = angaben(da, id), selbe = !dort.files || !hier.files || gleich(dort.files.bytes, hier.files.bytes), dazu = {}; let streit = false;
    for (const k of anders) { const u = urteil(k, dort[k], hier[k], selbe); if (u === 'dazu') dazu[k] = dort[k]; else if (u) streit = true; }
    if (dazu.vektoren && !leer(hier['texte.seiten']) && !gleich(hier['texte.seiten'], dort['texte.seiten'])) delete dazu.vektoren;   // Suchwerte gehören zu ihrem Text
    if (!streit) {
      if (Object.keys(dazu).length) { await platz({ files: roh.files.filter(s => dazu['files' + s.id.slice(id.length)]) }); if (dazu['docs.folderId']) await inOrdner(); await ergaenzen(neu, id, roh, dazu); }
      await fertig(); return Object.keys(dazu).some(k => !vonSelbst(k, dort[k]));
    }
    const kennung = id + '-' + (await stempel(Object.keys(ab).filter(k => !vonSelbst(k, dort[k])).sort().map(k => k + ab[k]))).slice(0, 8);
    if (await lies(neu, 'docs', kennung)) { await fertig(); return false; }
    await platz(roh); await inOrdner(); await schreiben(neu, umbenannt(roh, id, kennung, (roh.docs[0].name || '') + t('andere')), await lesen(neu, kennung)); await fertig(); return true;
  }
  /* Vor dem Schreiben nachsehen, ob es passt, mit Luft für die Arbeit danach (20 MB). Nennt der Browser keine Zahlen oder irrt er, bricht der Zug selbst ab: auch dann bleibt nichts Halbes. */
  async function platz(teile) {
    let e = null; try { e = await navigator.storage.estimate(); } catch { return; }
    const n = teile.files.reduce((s, f) => s + Object.values(f).reduce((m, v) => m + (bytes(v)?.length || 0), 0), 0);
    if (e && e.quota && e.quota - e.usage < n + 20e6) throw new DOMException('kein Platz', 'QuotaExceededError');
  }
  async function ordner(alt, neu, id) { if (await lies(neu, 'folders', id)) return; const o = await lies(alt, 'folders', id); if (o) await zug(neu, ['folders'], 'readwrite', f => { f('folders').add(o); }); }
  const einmal = async (merk, k, tun) => { if (await lies(merk, 'stand', k)) return; await tun(); await zug(merk, ['stand'], 'readwrite', f => f('stand').put({ id: k, zeit: new Date().toISOString() })); };
  /** Noch nicht fertige Stapel („Stapel prüfen“): gewählte Dateien stehen vielleicht nur dort. */
  async function stapel(merk) {
    const alt = await A.oeffnen('WPPStapel1'); if (!alt) return;
    const neu = await oeffnen('WPPStapel1', 1, d => { d.createObjectStore('auftraege', { keyPath: 'id' }); d.createObjectStore('dateien', { keyPath: 'id' }); d.createObjectStore('seiten', { keyPath: 'k' }); });
    try {
      const ids = await schluessel(alt, 'auftraege'); stand.stapel = ids.length;
      for (const id of ids) await einmal(merk, 'stapel:' + id, async () => {
        const holen = async db => (await zug(db, STAPEL, 'readonly', f => [f('auftraege').get(id), f('dateien').get(id), f('seiten').getAll(bereich(id, ':'))])).map(r => r.result), q = await holen(alt); if (!q[0] || await lies(neu, 'auftraege', id)) return;
        await platz({ files: [q[1], ...q[2]].filter(Boolean) });
        await zug(neu, STAPEL, 'readwrite', f => { f('auftraege').add(q[0]); if (q[1]) f('dateien').add(q[1]); for (const s of q[2]) f('seiten').add(s); });
        if (!gleich(await holen(neu), q)) throw new Error('Nachlesen stimmt nicht: Stapel ' + id);
      }).catch(e => gescheitert('Stapel ' + id, e));
    } finally { alt.close(); neu.close(); }
  }

  let voll = false; const gescheitert = (was, e) => { stand.offen++; if (e && e.name === 'QuotaExceededError') voll = true; console.warn('Übernahme', was, e); };
  async function lauf() {
    const alt = await A.oeffnen('WorkflohPDF1'); if (!alt) return;
    const neu = await oeffnen('WorkflohPDF1', 3, () => { throw new Error('Der Kern hat seine Datenbank noch nicht angelegt'); }), merk = await oeffnen('Umzug1', 1, d => d.createObjectStore('stand', { keyPath: 'id' }));
    try {
      for (const id of await schluessel(alt, 'folders')) await einmal(merk, 'ordner:' + id, () => ordner(alt, neu, id));
      const ids = await schluessel(alt, 'docs'), bekannt = new Set((await schluessel(merk, 'stand')).map(String)), frisch = ids.filter(id => !bekannt.has('dok:' + id)).length;
      let i = 0, zuletzt = 0; stand.gesamt = ids.length;
      for (const id of ids) {
        i++; if (voll) { stand.offen++; continue; }
        if (frisch > 5 && Date.now() - zuletzt > 2500) { zuletzt = Date.now(); melde(t('laeuft', { i, n: ids.length })); }
        try { if (await dokument(alt, neu, merk, id)) stand.neu++; }
        catch (e) { gescheitert(id, e); }
        await warte(0);
      }
      await stapel(merk).catch(e => gescheitert('Stapel', e));
      // Markierungen, die dort nach einem Absturz noch nicht in der PDF stehen, trägt nur jene Fassung selbst nach
      const sn = await A.oeffnen('WPPStricheNotstand1'); if (sn) try { if (sn.objectStoreNames.contains('schritte')) stand.striche = (await schluessel(sn, 'schritte')).length; } finally { sn.close(); }
      stand.geprueft = new Date().toISOString(); zeigen();
      if (stand.neu) { while (window.__wfpdf.S.doc) await warte(1000); await window.__wfpdf.ladeBibliothek(); }   // die Liste erst neu lesen, wenn kein Dokument offen ist
      if (stand.offen) melde(t(voll ? 'platz' : 'fehler', { n: stand.offen })); else if (stand.neu) melde(t('fertig', { n: stand.neu }));
    } finally { alt.close(); neu.close(); merk.close(); }
  }
  addEventListener('load', async () => {
    try {
      while (!window.__wfpdf || !window.WFP || !window.WFP.DB) await warte(200);
      await window.WFP.DB.keys('docs'); await warte(1200);
      // zwei Fenster nehmen nie zugleich dasselbe Dokument
      if (navigator.locks) await navigator.locks.request('umzug', { ifAvailable: true }, l => (l ? lauf() : void (stand.woanders = true))); else await lauf();
    } catch (e) { stand.fehler = true; console.warn('Übernahme', e); }
    finally { stand.fertig = true; zeigen(); }
  }, { once: true });

  /* ---------- Der Satz in den Einstellungen ---------- */
  function satz() {
    if (stand.fehler) return t('satzFehler'); if (stand.woanders) return t('satzWoanders'); if (stand.offen) return t('satzOffen', { n: stand.offen });
    if (!stand.geprueft) return t(stand.fertig ? 'satzNichts' : 'satzLaeuft'); if (stand.striche) return t('satzStriche');
    return stand.gesamt || stand.stapel ? t('satzAlles', { n: stand.gesamt, z: new Date(stand.geprueft).toLocaleString(document.documentElement.lang || 'de', { dateStyle: 'short', timeStyle: 'short' }) }) : t('satzNichts');
  }
  function zeigen() {
    const sp = document.getElementById('stSpeicher'); if (!sp) return; let p = document.getElementById('wpdfUmzug');
    if (!p) { p = document.createElement('p'); p.id = 'wpdfUmzug'; p.className = 'hinweis'; p.dataset.keinUe = ''; p.setAttribute('role', 'status'); }
    if (sp.nextElementSibling !== p) sp.after(p); const s = satz(); if (p.textContent !== s) p.textContent = s;
  }
  new MutationObserver(zeigen).observe(document.documentElement, { childList: true, subtree: true });
  window.WPPUebernahme = stand;
})();

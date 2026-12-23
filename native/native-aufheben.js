/* Aufgehobene Fassungen eines Dokuments aufräumen (WPP-B2 für HS-WPP, 23.12.2026; Beschreibung docs/AUFGEHOBENE-FASSUNGEN.md).
 *   „‹id›~vorOcr“  Fassung vor der Textschicht (native-ocr.js): nur für „Weitergeben ohne durchsuchbaren Text“, gilt nur, solange die Datei danach
 *                  unverändert ist. Ist sie überholt, geht sie von selbst – nach dem Schließen, nie solange noch etwas zurückgenommen werden kann.
 *   „‹id›~vorText“ Original vor „Text ändern“: geht NIE von selbst, nur hier auf Tipp und nach einer Rückfrage.
 *   „‹id›~original“ hereingekommene Datei aus dem Eingang (Arbeitsstand immer; PDF, wenn sie nach der Prüfung noch da ist): ebenso nur auf Tipp.
 *                  Das Foto vor der Prüfung zählt nicht, die Prüfung braucht es noch.
 *   Reste          eine aufgehobene Fassung ohne Dokument und ohne Datei: gezählt und gezeigt, entfernt nur auf Tipp.
 * Gegenprobe-Schalter (nur Proben): window.__aufhebenAlt = { … }. */
(function () {
  'use strict';
  if (window.WPPAufheben) return;
  const OCR = '~vorOcr', TEXT = '~vorText', URFASSUNG = '~original', MERK = 'wpp_aufraeumen_v1', REST = /^(.+)~(?:vorOcr|vorText|original)$/;
  const alt = (k) => !!(window.__aufhebenAlt && window.__aufhebenAlt[k]), DB = () => window.WFP.DB, S = () => window.__wfpdf && window.__wfpdf.S;
  const offen = (id) => { const s = S(); return !!(s && s.doc && s.doc.id === id); }, ruhig = () => !(window.ProHintergrund && window.ProHintergrund.aktiv() > 0);
  const warten = (ms) => new Promise((r) => setTimeout(r, ms)), als = (b) => (b instanceof Uint8Array ? b : new Uint8Array(b));
  const abdruck = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');

  /* ---------- Überholte Fassung vor der Textschicht ---------- */
  /* In dieser Sitzung geändert: „Rückgängig“ (Text, Seiten, Markieren) lebt nur im Speicher und stellte die Datei Byte für Byte her. Dann erst beim
     nächsten Start aufräumen; die Kennungen stehen bis dahin im Merkzettel. */
  const geaendert = new Set(); let kette = Promise.resolve();
  const zettel = () => { try { const l = JSON.parse(localStorage.getItem(MERK) || '[]'); return Array.isArray(l) ? l.filter((x) => typeof x === 'string') : []; } catch { return []; } };
  const notieren = (id, dazu) => { try { const l = zettel().filter((x) => x !== id); if (dazu) l.push(id); if (l.length) localStorage.setItem(MERK, JSON.stringify(l.slice(-500))); else localStorage.removeItem(MERK); } catch { /* ohne Merkzettel beim nächsten Schließen */ } };
  /** Lesbar und vollständig? Jede Seite muss sich öffnen lassen. */
  async function heil(b, seiten) {
    let pdf = null; try { pdf = await window.pdfjsLib.getDocument({ data: b.slice(0) }).promise; if (pdf.numPages !== seiten) return false; for (let i = 1; i <= seiten; i++) await pdf.getPage(i); return true; } catch { return false; } finally { try { pdf && pdf.destroy(); } catch { /* egal */ } }
  }
  /** Warum die Fassung bleiben muss – oder '' = überholt, mit dem Abdruck der jetzigen Datei */
  async function pruefen(id, ganz) {
    if (offen(id)) return { grund: 'offen' }; if (geaendert.has(id) && !alt('schritteEgal')) return { grund: 'schritte' }; if (!ruhig()) return { grund: 'laeuft' };
    const d = await DB().get('docs', id), v = d && d.wppOcr; if (!v || !v.vorOcr) return { grund: 'keine' };
    if (!alt('textEgal') && (d.wppText || await DB().get('files', id + TEXT))) return { grund: 'text' };
    const b = await DB().getFile(id); if (!b || !v.nachSha) return { grund: b ? 'alt' : 'fehlt' }; const datei = als(b), da = await abdruck(datei);
    if (da === v.nachSha && !alt('brauchbarWeg')) return { grund: 'brauchbar' }; if (ganz && !alt('heilEgal') && !await heil(datei, (d.pages || []).length)) return { grund: 'unlesbar' };
    return { grund: '', da };
  }
  function raeumen(id) {
    return window.WPPDateiFolge(id, async () => {
      const erst = await pruefen(id, true); if (erst.grund) return erst.grund;
      if (window.__aufhebenVorher) await window.__aufhebenVorher(id);   // nur Proben: hier öffnet oder ändert jemand das Dokument
      if (!alt('einmalGeprueft')) { const noch = await pruefen(id); if (noch.grund) return noch.grund; if (noch.da !== erst.da) return 'geaendert'; }
      await DB().del('files', id + OCR); await window.WPPDocAendern(id, (x) => { if (x.wppOcr) x.wppOcr = Object.assign({}, x.wppOcr, { vorOcr: false }); }); return '';
    });
  }
  /* Einer nach dem anderen, im Hintergrund. Was nur gerade nicht geht, bleibt auf dem Zettel. */
  function anstellen(id) {
    kette = kette.then(async () => { const g = await raeumen(id); stand.letzte.push([id, g]); if (stand.letzte.length > 50) stand.letzte.shift(); notieren(id, ['offen', 'schritte', 'laeuft', 'geaendert'].includes(g)); }).catch((e) => { notieren(id, true); console.warn('Aufgehobene Fassung', e); }); return kette;
  }
  const stand = { letzte: [] };
  function anbinden() {
    const mit = window.WPPDateiMitText; if (mit && !mit.__aufheben) { window.WPPDateiMitText = function (db, id) { geaendert.add(id); return mit.apply(this, arguments); }; Object.assign(window.WPPDateiMitText, mit, { __aufheben: true }); }
    const db = window.WFP && DB(); if (db && db.putFile && !db.putFile.__aufheben) { const put = db.putFile; db.putFile = function (id) { geaendert.add(id); return put.apply(db, arguments); }; Object.assign(db.putFile, put, { __aufheben: true }); }
    let zuletzt = null; setInterval(() => { const s = S(), id = s && s.doc ? s.doc.id : null; if (id === zuletzt) return; const zu = zuletzt; zuletzt = id; if (zu) { notieren(zu, true); setTimeout(() => anstellen(zu), 3000); } }, 1000);
    setTimeout(() => zettel().forEach(anstellen), window.__aufhebenStart || 20000);
  }

  /* ---------- Übersicht ---------- */
  const dieGroesse = (r) => (r && r.bytes ? (r.bytes.byteLength ?? r.bytes.length ?? 0) : 0);
  /** Originale vor „Text ändern“ und Reste; Größen durch Lesen, darum nur, wenn der Abschnitt offen ist */
  async function uebersicht() {
    const db = DB(), keys = (await db.keys('files')).map(String), docs = new Set((await db.keys('docs')).map(String)), originale = [], reste = [];
    for (const k of keys) {
      const m = REST.exec(k); if (!m) continue;
      if (docs.has(m[1])) {
        if (k.endsWith(OCR)) continue; const d = await db.get('docs', m[1]), f = await db.get('files', k), ein = k.endsWith(URFASSUNG); if (!f || (ein && !(d && d.pruefung) && !/\.json$/i.test(f.name || ''))) continue;
        originale.push({ schluessel: k, name: ((d && d.name) || '?') + (ein ? ' · ' + T('eingang') : ''), groesse: dieGroesse(f) });
      }
      else if (!keys.includes(m[1])) reste.push({ schluessel: k, groesse: dieGroesse(await db.get('files', k)) });
    }
    const frei = reste.length ? await window.WFPProTransferStore.run((ctx) => ohneUebernahme(ctx, reste)) : reste;
    return { originale, reste: frei };
  }
  /** Eine angefangene Übernahme aus dem Eingang hält ihre Kennung schon, bevor das Dokument da ist */
  async function ohneUebernahme(ctx, reste) { if (alt('uebernahmeEgal')) return reste; const belegt = new Set((await ctx.repo.all()).filter((r) => r && r.kind === 'eingang' && r.stand !== 'gespeichert').map((r) => r.docId)); return reste.filter((r) => !belegt.has(REST.exec(r.schluessel)[1])); }
  /** Nur nach der Rückfrage: das Original vor „Text ändern“ (samt Vermerk) oder die hereingekommene Datei. Die Datei des Dokuments bleibt unberührt. */
  async function originaleEntfernen(schluessel) {
    const ids = [...new Set(schluessel.map((k) => REST.exec(k)[1]))]; let n = 0;
    for (const k of schluessel) { const id = REST.exec(k)[1]; if (k.endsWith(OCR)) continue; await window.WPPDateiFolge(id, async () => { await DB().del('files', k); if (k.endsWith(TEXT)) await window.WPPDocAendern(id, (x) => { delete x.wppText; }); n++; }); }
    document.dispatchEvent(new CustomEvent('wpp:original-weg', { detail: { ids } })); ids.forEach((id) => { if (!offen(id)) anstellen(id); }); return n;
  }
  /** Reste weg – direkt davor noch einmal gezählt, während keine Übernahme läuft; bei Sicherung oder Zurückholen gar nicht */
  async function resteEntfernen(schluessel) {
    if (!ruhig() && !alt('laufEgal')) return -1;
    return window.WFPProTransferStore.run(async (ctx) => {
      const db = ctx.db, keys = new Set((await db.keys('files')).map(String)), docs = new Set((await db.keys('docs')).map(String));
      const jetzt = await ohneUebernahme(ctx, schluessel.filter((k) => { const m = REST.exec(k); return m && keys.has(k) && !docs.has(m[1]) && !keys.has(m[1]); }).map((k) => ({ schluessel: k }))); if (!ruhig() && !alt('laufEgal')) return -1;
      for (const r of jetzt) await db.del('files', r.schluessel); return jetzt.length;
    });
  }

  /* ---------- Zeile in Einstellungen → Tresor & Ablage ---------- */
  const TXT = {
    originale: ['Aufgehobene Originale: {n} · {g}', 'Kept originals: {n} · {g}', 'Сохранённые оригиналы: {n} · {g}', 'النسخ الأصلية المحفوظة: {n} · {g}'],
    reste: ['Reste ohne Dokument: {n} · {g}', 'Leftovers without a document: {n} · {g}', 'Остатки без документа: {n} · {g}', 'بقايا بلا مستند: {n} · {g}'],
    eingang: ['Eingang', 'incoming', 'входящий', 'وارد'],
    entfernen: ['Entfernen …', 'Remove …', 'Удалить …', 'إزالة …'],
    info: ['Vor dem ersten „Text ändern“ hebt die App die Datei auf, damit „Original zurück“ geht. In dieser Fassung steht auch der Text, den du ersetzt hast. Ebenso bleiben Arbeitsstände und geänderte PDFs aus dem Eingang so liegen, wie sie hereinkamen. Entfernt wird nur hier auf Tipp.', 'Before the first “Edit text” the app keeps the file so that “Restore original” works. That version still contains the text you replaced. Working files and changed PDFs from the inbox are also kept as they arrived. They are only removed here, when you tap.', 'Перед первым «Изменить текст» приложение сохраняет файл, чтобы работало «Вернуть оригинал». В этой версии есть и текст, который вы заменили. Рабочие файлы и изменённые PDF из входящих тоже хранятся такими, какими пришли. Удаляются они только здесь, по нажатию.', 'قبل أول «تغيير النص» يحتفظ التطبيق بالملف حتى يعمل «استعادة الأصل». وفي هذه النسخة أيضًا النص الذي استبدلته. وتبقى أيضًا ملفات العمل وملفات PDF المعدّلة الواردة كما وصلت. ولا تُزال إلا من هنا عند النقر.'],
    restInfo: ['Reste sind aufgehobene Fassungen, deren Dokument es nicht mehr gibt.', 'Leftovers are kept versions whose document no longer exists.', 'Остатки — это сохранённые версии, документа которых больше нет.', 'البقايا نسخ محفوظة لم يعد مستندها موجودًا.'],
    titel: ['Aufgehobene Originale entfernen?', 'Remove kept originals?', 'Удалить сохранённые оригиналы?', 'إزالة النسخ الأصلية المحفوظة؟'],
    text: ['Danach geht „Original zurück“ für diese Dokumente nicht mehr, und Dateien aus dem Eingang gibt es hier nicht mehr so, wie sie hereinkamen. In den Originalen steckt auch der Text, den du ersetzt hast; er ist dann hier weg, in älteren Sicherungen aber noch enthalten. Die Dokumente selbst bleiben, wie sie sind.', 'After that, “Restore original” no longer works for these documents, and incoming files are no longer kept as they arrived. The originals also contain the text you replaced; it is then gone here but still in older backups. The documents themselves stay as they are.', 'После этого «Вернуть оригинал» для этих документов не работает, а входящие файлы больше не хранятся такими, какими пришли. В оригиналах есть и текст, который вы заменили; здесь его больше не будет, но в старых резервных копиях он останется. Сами документы не изменятся.', 'بعد ذلك لن يعمل «استعادة الأصل» لهذه المستندات، ولن تبقى الملفات الواردة كما وصلت. تحتوي النسخ الأصلية أيضًا على النص الذي استبدلته؛ سيزول من هنا لكنه يبقى في النسخ الاحتياطية الأقدم. أما المستندات نفسها فتبقى كما هي.'],
    restTitel: ['Reste entfernen?', 'Remove leftovers?', 'Удалить остатки?', 'إزالة البقايا؟'],
    restText: ['{n} aufgehobene Fassungen ({g}) gehören zu keinem Dokument mehr. Entfernen lässt sich nicht rückgängig machen.', '{n} kept versions ({g}) no longer belong to any document. Removing cannot be undone.', 'Сохранённых версий: {n} ({g}), документов к ним больше нет. Удаление нельзя отменить.', '{n} من النسخ المحفوظة ({g}) لم تعد تخص أي مستند. لا يمكن التراجع عن الإزالة.'],
    alle: ['Alle auswählen', 'Select all', 'Выбрать все', 'تحديد الكل'], ja: ['{n} entfernen', 'Remove {n}', 'Удалить: {n}', 'إزالة {n}'], nein: ['Abbrechen', 'Cancel', 'Отмена', 'إلغاء'],
    weg: ['Entfernt.', 'Removed.', 'Удалено.', 'تمت الإزالة.'], laeuft: ['Gerade läuft noch etwas im Hintergrund. Bitte danach noch einmal.', 'Something is still running in the background. Please try again afterwards.', 'В фоне ещё что-то выполняется. Попробуйте позже.', 'ما زال شيء يعمل في الخلفية. حاول مرة أخرى بعد ذلك.'],
    fehler: ['Das ging nicht. Es wurde vielleicht nicht alles entfernt.', 'That did not work. Perhaps not everything was removed.', 'Не получилось. Возможно, удалено не всё.', 'لم ينجح ذلك. ربما لم يُحذف كل شيء.']
  };
  const spr = () => Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf((document.documentElement.lang || 'de').slice(0, 2))), T = (k, w = {}) => TXT[k][spr()].replace(/\{(\w)\}/g, (_, x) => w[x]);
  const groesse = (b) => (b < 1e6 ? Math.max(1, Math.round(b / 1e3)).toLocaleString(['de-DE', 'en-GB', 'ru-RU', 'ar'][spr()]) + '\u00a0' + ['KB', 'KB', 'КБ', 'كيلوبايت'][spr()] : (b / 1e6).toLocaleString(['de-DE', 'en-GB', 'ru-RU', 'ar'][spr()], { maximumFractionDigits: 1 }) + '\u00a0' + ['MB', 'MB', 'МБ', 'ميغابايت'][spr()]);
  const summe = (l) => l.reduce((n, x) => n + x.groesse, 0), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  /** Eine Rückfrage. Liste mit Häkchen (alle an); liefert die gewählten Kennungen oder null */
  function frage(titel, text, liste, zahl) {
    return new Promise((fertig) => {
      const d = el('dialog', 'wpp-ta-frage wpp-aufheben-frage'), k = el('div', 'wpp-ta-frage-k'), nein = el('button', 'wpp-pille28', T('nein')), ja = el('button', 'wpp-pille28 wpp-aufheben-weg'), felder = []; d.dataset.keinUe = ''; d.dir = spr() === 3 ? 'rtl' : 'ltr';
      d.append(el('h2', '', titel), el('p', '', text)); d.setAttribute('aria-label', titel); nein.type = ja.type = 'button'; nein.dataset.nein = ''; ja.dataset.ja = ''; let alle = null;
      const zaehlen = () => { const n = felder.length ? felder.filter((f) => f.checked).length : zahl; ja.textContent = T('ja', { n }); ja.disabled = !n; if (alle) alle.checked = felder.every((f) => f.checked); };
      if (liste.length) {
        const ul = el('ul', 'wpp-aufheben-liste'), zeile = (name, g, id) => { const li = el('li'), l = el('label'), f = el('input'), s = el('span', '', name); f.type = 'checkbox'; f.checked = true; if (id) f.value = id; s.title = name; s.dir = 'auto'; l.append(f, s); if (g) l.append(el('small', '', g)); li.append(l); ul.append(li); return f; };
        if (liste.length > 1) { alle = zeile(T('alle')); alle.dataset.alle = ''; alle.onchange = () => { felder.forEach((f) => { f.checked = alle.checked; }); zaehlen(); }; }
        liste.forEach((x) => { const f = zeile(x.name, groesse(x.groesse), x.schluessel); f.onchange = zaehlen; felder.push(f); }); d.append(ul);
      }
      zaehlen(); k.append(nein, ja); d.append(k); document.body.append(d); const zu = (w) => { d.close(); d.remove(); fertig(w); };
      nein.onclick = () => zu(null); ja.onclick = () => zu(felder.filter((f) => f.checked).map((f) => f.value)); d.addEventListener('cancel', (e) => { e.preventDefault(); zu(null); }); d.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.stopPropagation(); }); d.showModal(); nein.focus();
    });
  }
  /** Von native-einstellungen.js gerufen, solange der Abschnitt offen ist: einmal rechnen, dann zeigen. Ohne Fund keine Zeile. */
  function zeile(rumpf) {
    let k = rumpf.querySelector('#wppAufgehoben'); if (k && k.dataset.sprache === String(spr())) return;
    if (!k) { k = el('div', 'wpp-aufheben'); k.id = 'wppAufgehoben'; k.dataset.keinUe = ''; rumpf.append(k); } k.dataset.sprache = String(spr()); void fuellen(k);
  }
  async function fuellen(k, satz) {
    let u; try { u = await uebersicht(); } catch (e) { console.warn('Aufgehobene Fassungen', e); return; } const teile = [];
    const eine = (art, liste, tun) => { if (!liste.length) return; const z = el('div', 'wpp-aufheben-zeile'), b = el('button', 'knopf', T('entfernen')), t = T(art, { n: liste.length, g: groesse(summe(liste)) }); z.dataset.aufheben = art; b.type = 'button'; b.setAttribute('aria-label', T('entfernen') + ' ' + t); z.append(el('span', '', t));
      const P = window.ProBedienung, i = P && P.info ? P.info('wpp-aufheben-' + art, T(art === 'reste' ? 'restInfo' : 'info')) : null; if (i) z.append(i.knopf); z.append(b); teile.push(z); if (i) teile.push(i.inhalt);
      b.onclick = async () => { b.disabled = true; let s = ''; try { s = await tun(); } catch (e) { console.warn('Entfernen', e); s = T('fehler'); } b.disabled = false; if (s) await fuellen(k, s); }; };
    eine('originale', u.originale, async () => { const w = await frage(T('titel'), T('text'), u.originale, 0); if (!w || !w.length) return ''; await originaleEntfernen(w); return T('weg'); });
    eine('reste', u.reste, async () => { const w = await frage(T('restTitel'), T('restText', { n: u.reste.length, g: groesse(summe(u.reste)) }), [], u.reste.length); if (!w) return ''; return T(await resteEntfernen(u.reste.map((r) => r.schluessel)) < 0 ? 'laeuft' : 'weg'); });
    if (satz) { const p = el('p', 'hinweis', satz); p.setAttribute('role', 'status'); teile.push(p); } k.replaceChildren(...teile); k.dataset.fertig = '1';
  }
  window.WPPAufheben = Object.freeze({ uebersicht, originaleEntfernen, resteEntfernen, zeile, raeumen, stand, zettel, ruhe: () => kette });
  if (document.readyState === 'complete') anbinden(); else window.addEventListener('load', anbinden);
})();

/* Sicherung gestreamt (Leitfaden § 3, Klaus 2026-10-28: „Workflow PDF Pro stürzte bei ~50 MB ab“).
   Der Kern (upstream/…/sicherung.js) baut die GANZE Bibliothek als Text (base64 je PDF, JSON, dann ein Paket) — bei großen
   PDFs liegt sie mehrfach im Speicher, und die App stirbt. Hier dieselbe Sicherung Stück für Stück:
   - Dokument für Dokument, jede Datei in Stücken zu 192 KB, jedes Stück einzeln verschlüsselt und sofort in die Datei
     geschrieben (WorkflowFiles begin/append/finish, Android und Windows). Im Speicher liegt höchstens EIN Dokument.
   - Schloss wie im Kern: PBKDF2-SHA256 600 000 Runden → AES-256-GCM, Passwort nur im Arbeitsspeicher.
   - Jedes Stück trägt seine Nummer und den Kopf als Zusatzdaten (AAD): Umstellen, Weglassen oder Anhängen fällt beim
     Öffnen auf; ein Schluss-Stück mit den Zahlen zeigt, dass die Datei vollständig ist.
   - Inhalt wie im Kern: Ordner, Dokumente (Felder, Einträge), PDF-Datei, Originalfoto ungeprüfter Dokumente.
   - Zurückholen fügt hinzu und überschreibt nie — über die Rechnung des Kerns (WFP.Sicherung.zusammenfuehren), je Dokument.
   - Offene Pro-Ausgaben liegen als eigene Dateistücke bei; ihre Quittungen gelten erst nach dem geprüften Schluss.
   - Alte Sicherungen (eine JSON-Datei, Fassung 1) holt weiter der Kern zurück; gestreamte Fassung 2 bleibt lesbar.
   Format „Fassung 2“: Zeile `WFPDF-SICHERUNG-2\n`, Kopfzeile (JSON) `\n`, dann Stücke [u32 Länge][12 B IV][Geheimtext].
   Klartext je Stück: 1 Byte Art + Inhalt (1 Kopf · 2 Dokument · 3 Datei-Anfang · 4 Datei-Bytes · 5 Schluss).
   Fassung 3 verwendet `WFPDF-SICHERUNG-3\n` und zusätzlich Art 6 (ausstehende Pro-Ausgabe). */
(function (welt) {
  'use strict';
  const MAGIE = 'WFPDF-SICHERUNG-2\n', ART = 'workfloh-pdf-sicherung', FASSUNG = 2, RUNDEN = 600000, STUECK = 196608, ORIGINAL = '~original';
  const MAGIE3 = 'WFPDF-SICHERUNG-3\n';
  // Fassung 4 (Dokumentansicht 1.0.30): zusätzlich die Fassung vor der Textschicht („‹id›~vorOcr“, native-ocr.js) je Dokument.
  // Nur wenn es eine gibt – ältere Apps kennen das Stück nicht und würden es sonst als PDF einlesen; so lehnen sie sauber ab.
  const MAGIE4 = 'WFPDF-SICHERUNG-4\n', VOR_OCR = '~vorOcr';
  // Fassung 5 (Text ändern, 1.0.31): zusätzlich die Fassung vor der ersten Textänderung („‹id›~vorText“, pro-text-aendern.js) – nur, wenn es eine gibt.
  // Eigene Marke: 1.0.30 kennt das Stück nicht und hielte es für das PDF selbst.
  const MAGIE5 = 'WFPDF-SICHERUNG-5\n', VOR_TEXT = '~vorText';
  const A = { KOPF: 1, DOK: 2, DATEI: 3, BYTES: 4, SCHLUSS: 5, AUSGANG: 6 };
  const enc = new TextEncoder(), dec = new TextDecoder();
  const subtle = () => welt.crypto.subtle;
  function b64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); }
  function vonB64(s) { const bin = atob(s), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }
  async function alsBytes(b) {
    if (b == null) return null;
    if (b instanceof Uint8Array) return b;
    if (b instanceof ArrayBuffer) return new Uint8Array(b);
    if (ArrayBuffer.isView(b)) return new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
    if (typeof Blob !== 'undefined' && b instanceof Blob) return new Uint8Array(await b.arrayBuffer());
    return null;
  }
  async function schluessel(pw, salz) {
    const basis = await subtle().importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveKey']);
    return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salz, iterations: RUNDEN }, basis, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function zusatz(kopfHash, n) { const a = new Uint8Array(kopfHash.length + 8); a.set(kopfHash); new DataView(a.buffer).setUint32(kopfHash.length + 4, n); return a; }
  const stopp = signal => { if (signal && signal.aborted) throw new Error('abgebrochen'); };
  const sha = async bytes => Array.from(new Uint8Array(await subtle().digest('SHA-256', bytes)), n => n.toString(16).padStart(2,'0')).join('');
  function ausgangMeta(value) {
    if(!value||!/^[a-f0-9]{64}$/.test(value.sha256||'')||value.payloadId!=='pro-export-'+value.sha256||
      !Number.isSafeInteger(value.groesse)||value.groesse<=0||value.groesse>20*1024*1024)throw Error('beschaedigt');
    return {payloadId:value.payloadId,sha256:value.sha256,groesse:value.groesse};
  }

  /* Schreiben: `schreib(bytes)` hängt Bytes an die Datei (await). `fort(fertig, gesamt, name)` meldet den Stand. */
  async function verschliessen(pw, db, schreib, { fort = () => {}, signal = null, jetzt = new Date(), quittungen = [], ausgaenge = [], angaben = null } = {}) {
    if (String(pw || '').length < 8) throw new Error('passwort-kurz');
    const salz = welt.crypto.getRandomValues(new Uint8Array(16));
    const payloads=ausgaenge.map(ausgangMeta);
    if(new Set(payloads.map(p=>p.payloadId)).size!==payloads.length)throw Error('beschaedigt');
    // Older readers do not know outgoing receipts or the return reference.
    // A distinct format makes that limitation explicit before partial import.
    const ordner = await db.all('folders'), docs = await db.all('docs');
    const mitVorOcr = !welt.__sicherungOhneVorOcr && docs.some(d => d && d.wppOcr && d.wppOcr.vorOcr);
    const mitVorText = !welt.__sicherungOhneVorText && docs.some(d => d && d.wppText);
    const fassung=mitVorText?5:mitVorOcr?4:payloads.length||quittungen.some(r=>r.kind==='ausgang'||r.vertrag)?3:FASSUNG;
    const kopf = JSON.stringify({ art: ART, fassung, erstellt: jetzt.toISOString(), kdf: 'PBKDF2-SHA256', runden: RUNDEN, salz: b64(salz) });
    const kopfBytes = enc.encode((fassung===5?MAGIE5:fassung===4?MAGIE4:fassung===3?MAGIE3:MAGIE) + kopf + '\n'), kopfHash = new Uint8Array(await subtle().digest('SHA-256', kopfBytes));
    const key = await schluessel(pw, salz);
    let n = 0;
    async function stueck(art, inhalt) {
      stopp(signal);
      const klar = new Uint8Array(1 + inhalt.length); klar[0] = art; klar.set(inhalt, 1);
      const iv = welt.crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: await zusatz(kopfHash, n++) }, key, klar));
      const rahmen = new Uint8Array(4 + 12 + ct.length); new DataView(rahmen.buffer).setUint32(0, 12 + ct.length); rahmen.set(iv, 4); rahmen.set(ct, 16);
      await schreib(rahmen);
    }
    const json = (art, o) => stueck(art, enc.encode(JSON.stringify(o)));
    async function datei(id, art, name, bytes) {
      await json(A.DATEI, { id, art, name: name || '', groesse: bytes.length });
      for (let i = 0; i < bytes.length; i += STUECK) await stueck(A.BYTES, bytes.subarray(i, i + STUECK));
    }
    await schreib(kopfBytes);
    // „Meine Angaben“ (native-angaben.js) im verschlüsselten Kopfstück – Passwort der Sicherung, nicht das Gerätegeheimnis (sonst auf
    // einem neuen Gerät nicht lesbar). Ältere Leser übergehen das Feld.
    await json(A.KOPF, { ordner, docs: docs.length, ...(angaben && Array.isArray(angaben.personen) && angaben.personen.length ? { angaben } : {}), ...(quittungen.length ? { proQuittungen: { version: 1, rows: quittungen } } : {}) });
    const mitRest = []; let mitDatei = 0, ohne = 0, originale = 0;
    for (let i = 0; i < docs.length; i++) {
      const d = docs[i]; fort(i, docs.length, d.name);
      let b = await alsBytes(await db.getFile(d.id));
      if (!b) { ohne++; continue; }
      // Gelöschte Seiten sollen auch nicht in der Sicherung stecken (native-pdf-rein.js); hier liest das Tor der Ablage, nicht WFP.DB.getFile
      const rein = welt.WPPPdfRein, aus = rein ? await rein.ausgabe(d, b) : null; if (aus) b = await alsBytes(aus.bytes);
      let vb = null; if (mitVorOcr && d.wppOcr && d.wppOcr.vorOcr) { const v = db.get ? await db.get('files', d.id + VOR_OCR) : null; vb = v && await alsBytes(v.bytes); if (vb && rein) { if (aus.bereinigt || !await rein.vorOcrPasst(d, vb)) vb = null; else { const v2 = await rein.ausgabe({ ...d, pdfRest: undefined }, vb, true); vb = v2.grund ? null : await alsBytes(v2.bytes); } } }   // die Fassung vor der Texterkennung nur, wenn sie selbst sauber ist
      // Original vor „Text ändern“ wie ~vorOcr: nie mit herausgenommenen Seiten, nur wenn es selbst sauber ist. Ohne passendes Original geht auch der Vermerk nicht mit.
      let vt = null; if (mitVorText && d.wppText) { const v = db.get ? await db.get('files', d.id + VOR_TEXT) : null; vt = v && await alsBytes(v.bytes); if (vt && rein) { if (aus.bereinigt || !await rein.vorOcrPasst(d, vt)) vt = null; else { const v3 = await rein.ausgabe({ ...d, pdfRest: undefined }, vt, true); vt = v3.grund ? null : await alsBytes(v3.bytes); } } }
      // Der Vermerk „hier kann noch etwas stecken“ reist mit (d.pdfRest)
      const raus = d.wppOcr && d.wppOcr.vorOcr && !vb && rein ? { ...d, wppOcr: { ...d.wppOcr, vorOcr: false } } : { ...d }; if (aus && aus.grund && !(raus.pdfRest && raus.pdfRest.grund === aus.grund)) raus.pdfRest = { grund: aus.grund, zeit: jetzt.toISOString() }; if (!vt) delete raus.wppText;
      if (aus && aus.grund) mitRest.push(d.name || ''); await json(A.DOK, raus); await datei(d.id, 'datei', '', b); b = null; mitDatei++;
      const o = db.get ? await db.get('files', d.id + ORIGINAL) : null, ob = o && await alsBytes(o.bytes);
      // Eine Datei aus dem Eingang trägt alle Seiten: fehlt inzwischen eine, bleibt sie draußen (ein Foto gehört zu einer Seite, native-dokument.js)
      const altes = ob && rein && d.quelle !== 'foto' && (aus.bereinigt || await rein.mehrSeiten(d, ob));
      if (ob && !altes) { await datei(d.id, 'original', welt.WFP?.Sicherung?.originalName ? welt.WFP.Sicherung.originalName(o.name) : o.name, ob); originale++; }
      if (vb) await datei(d.id, 'vorOcr', '', vb);
      if (vt) await datei(d.id, 'vorText', '', vt);
      await new Promise(r => setTimeout(r, 0));   // Atempause: die Oberfläche bleibt bedienbar
    }
    for(const meta of payloads) {
      stopp(signal);
      const record=await db.get('files',meta.payloadId),bytes=await alsBytes(record?.bytes);
      if(!bytes||bytes.length!==meta.groesse||await sha(bytes)!==meta.sha256)throw Error('beschaedigt');
      await json(A.AUSGANG,meta);
      for(let i=0;i<bytes.length;i+=STUECK)await stueck(A.BYTES,bytes.subarray(i,i+STUECK));
    }
    fort(docs.length, docs.length, '');
    await json(A.SCHLUSS, { docs: mitDatei, ordner: ordner.length, ohneDatei: ohne, originale, stuecke: n + 1, ...(fassung>=3?{ausgaenge:payloads.length}:{}) });
    return { erstellt: jetzt.toISOString(), docs: mitDatei, ordner: ordner.length, ohneDatei: ohne, originale, mitRest: mitRest.length };
  }

  /* Lesen: `lies(von, bis)` gibt Bytes der Datei (await). Je fertigem Dokument `beiDok({doc, bytes, original})`. */
  async function istFassung2(lies) { const a = await lies(0, MAGIE.length); return dec.decode(a) === MAGIE; }
  async function istGestreamt(lies) { const text=dec.decode(await lies(0,MAGIE.length));return text===MAGIE||text===MAGIE3||text===MAGIE4||text===MAGIE5; }
  async function oeffnen(pw, lies, groesse, beiDok, { beiKopf = () => {}, beiAusgang = null, fort = () => {}, signal = null } = {}) {
    const magie=dec.decode(await lies(0,MAGIE.length)),fassung=magie===MAGIE?2:magie===MAGIE3?3:magie===MAGIE4?4:magie===MAGIE5?5:0;
    if(!fassung)throw new Error('keine-sicherung');
    let pos = MAGIE.length, kopfText = '';
    { // Kopfzeile bis \n (höchstens 4 KB)
      const teil = dec.decode(await lies(pos, Math.min(groesse, pos + 4096)));
      const nl = teil.indexOf('\n'); if (nl < 0) throw new Error('keine-sicherung');
      kopfText = teil.slice(0, nl); pos += enc.encode(kopfText).length + 1;
    }
    let kopf; try { kopf = JSON.parse(kopfText); } catch (_) { throw new Error('keine-sicherung'); }
    if (kopf.art !== ART) throw new Error('keine-sicherung');
    if (kopf.fassung !== fassung || kopf.runden !== RUNDEN || fassung>=3&&typeof beiAusgang!=='function') throw new Error('fassung');
    const kopfHash = new Uint8Array(await subtle().digest('SHA-256', enc.encode(magie + kopfText + '\n')));
    const key = await schluessel(pw, vonB64(kopf.salz));
    let n = 0, ordner = null, dok = null, datei = null, offen = null, schluss = null, gesamt = 0, fertig = 0, proQuittungen = null, angaben = null;
    const ausgaenge=new Set();
    const abschliessen = async () => {
      if(offen?.ausgang){if(await sha(offen.bytes)!==offen.ausgang.sha256)throw Error('beschaedigt');await beiAusgang({...offen.ausgang,bytes:offen.bytes});}
      else if (offen && offen.doc) { await beiDok(offen); fertig++; fort(fertig, gesamt); }
      offen = null;
    };
    while (pos < groesse) {
      stopp(signal);
      if (schluss) throw new Error('beschaedigt');
      const len = new DataView((await lies(pos, pos + 4)).buffer.slice(0)).getUint32(0);
      if (len < 29 || pos + 4 + len > groesse) throw new Error('beschaedigt');
      const r = await lies(pos + 4, pos + 4 + len); pos += 4 + len;
      let klar;
      try { klar = new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: r.subarray(0, 12), additionalData: await zusatz(kopfHash, n) }, key, r.subarray(12))); }
      catch (_) { throw new Error(n === 0 ? 'passwort' : 'beschaedigt'); }
      n++;
      const art = klar[0], inhalt = klar.subarray(1), j = () => JSON.parse(dec.decode(inhalt));
      if (n === 1) { if (art !== A.KOPF) throw new Error('beschaedigt'); const k = j(); ordner = k.ordner || []; gesamt = k.docs || 0; angaben = k.angaben && Array.isArray(k.angaben.personen) ? k.angaben : null;
        if(k.proQuittungen!==undefined){if(k.proQuittungen?.version!==1||!Array.isArray(k.proQuittungen.rows))throw Error('beschaedigt');proQuittungen=k.proQuittungen.rows;}
        await beiKopf({ ordner, erstellt: kopf.erstellt }); continue; }
      if (art !== A.BYTES && datei && datei.pos !== datei.bytes.length) throw new Error('beschaedigt');   // Datei unvollständig
      if (art === A.DOK) { await abschliessen(); offen = { doc: j(), bytes: null, original: null }; datei = null; }
      else if(art===A.AUSGANG) {
        if(fassung<3)throw Error('beschaedigt');await abschliessen();
        const meta=ausgangMeta(j());if(ausgaenge.has(meta.payloadId))throw Error('beschaedigt');ausgaenge.add(meta.payloadId);
        const bytes=new Uint8Array(meta.groesse);offen={ausgang:meta,bytes};datei={bytes,pos:0};
      }
      else if (art === A.DATEI) {
        const d = j(); if (!offen?.doc || d.id !== offen.doc.id) throw new Error('beschaedigt');
        datei = { art: d.art, name: d.name, bytes: new Uint8Array(d.groesse), pos: 0 };
        if (d.art === 'vorOcr') { if (fassung < 4) throw new Error('beschaedigt'); offen.vorOcr = datei.bytes; }
        else if (d.art === 'vorText') { if (fassung < 5) throw new Error('beschaedigt'); offen.vorText = datei.bytes; }
        else if (d.art === 'original') offen.original = { name: welt.WFP?.Sicherung?.originalName ? welt.WFP.Sicherung.originalName(d.name) : d.name, bytes: datei.bytes }; else offen.bytes = datei.bytes;
      } else if (art === A.BYTES) {
        if (!datei || datei.pos + inhalt.length > datei.bytes.length) throw new Error('beschaedigt');
        datei.bytes.set(inhalt, datei.pos); datei.pos += inhalt.length;
      } else if (art === A.SCHLUSS) {
        await abschliessen(); schluss = j();
        if (schluss.stuecke !== n || fassung>=3&&schluss.ausgaenge!==ausgaenge.size) throw new Error('beschaedigt');
      } else throw new Error('beschaedigt');
    }
    if (!schluss) throw new Error('unvollstaendig');
    return { erstellt: kopf.erstellt, ordner, schluss, proQuittungen, angaben };
  }

  const API = { MAGIE, MAGIE3, MAGIE4, MAGIE5, ART, FASSUNG, RUNDEN, STUECK, verschliessen, oeffnen, istFassung2, istGestreamt };
  welt.WFPSicherung2 = API;
  if (typeof document === 'undefined' || !welt.Capacitor?.isNativePlatform?.()) return;
  if (welt.WFPDemo?.aktiv) return; // Demo-Modus: keine Sicherung (native/native-demo.js)
  const files = welt.Capacitor.Plugins?.WorkflowFiles; if (typeof files?.begin !== 'function') return;

  // ---------- Oberfläche: der Kern-Dialog bleibt, seine beiden Knöpfe gehen hier durch ----------
  const W = {
    laeuft: ['Sichere Dokument {i} von {n} …', 'Backing up document {i} of {n} …', 'Сохранение документа {i} из {n} …', 'نسخ المستند {i} من {n} …'],
    holt: ['Hole Dokument {i} von {n} zurück …', 'Restoring document {i} of {n} …', 'Восстановление документа {i} из {n} …', 'استعادة المستند {i} من {n} …'],
    schluessel: ['Schlüssel wird berechnet …', 'Deriving key …', 'Вычисление ключа …', 'جارٍ حساب المفتاح …'],
    gesichert: ['Gesichert: {d} Dokument(e) in {o} Ordner(n), Datei „{name}“.', 'Backed up: {d} document(s) in {o} folder(s), file “{name}”.', 'Сохранено: документов {d}, папок {o}, файл «{name}».', 'تم النسخ: {d} مستند في {o} مجلد، الملف «{name}».'],
    mitRest: [' In {n} PDF(s) kann noch etwas Gelöschtes stecken – Datei nicht weitergeben.', ' {n} PDF(s) may still contain deleted content – do not share the file.', ' В PDF ({n}) могло остаться удалённое – не передавайте файл.', ' قد يبقى محتوى محذوف في {n} من ملفات PDF – لا تشارك الملف.'],
    ohneDatei: [' {n} Dokument(e) hatten keine Datei und fehlen darin.', ' {n} document(s) had no file and are missing.', ' У {n} документов нет файла, они не включены.', ' {n} مستند بلا ملف ولم يُضمَّن.'],
    nichtGespeichert: ['Die Datei wurde nicht gespeichert (Speichern abgebrochen).', 'The file was not saved (saving cancelled).', 'Файл не сохранён (сохранение отменено).', 'لم يُحفظ الملف (أُلغي الحفظ).'],
    zurueck: ['{d} Dokument(e) dazu, {s} schon da{o}.', '{d} document(s) added, {s} already present{o}.', 'Добавлено документов: {d}, уже было: {s}{o}.', 'أُضيف {d} مستند، موجود مسبقاً {s}{o}.'],
    ordnerDazu: [', {n} Ordner dazu', ', {n} folder(s) added', ', добавлено папок: {n}', '، أُضيف {n} مجلد'],
    neuLaden: [' Die Bibliothek wird neu geladen …', ' Reloading the library …', ' Библиотека перезагружается …', ' جارٍ إعادة تحميل المكتبة …'],
    abbrechen: ['Abbrechen', 'Cancel', 'Отмена', 'إلغاء'],
    hgSichern: ['Sicherung läuft', 'Backup running', 'Идёт резервное копирование', 'النسخ قيد التشغيل'],
    hgZurueck: ['Zurückholen läuft', 'Restore running', 'Идёт восстановление', 'الاستعادة قيد التشغيل'],
    abgebrochen: ['Abgebrochen. Es wurde keine Sicherungsdatei gespeichert.', 'Cancelled. No backup file was saved.', 'Отменено. Файл резервной копии не сохранён.', 'أُلغي. لم يُحفظ ملف النسخ.'],
    abgebrochenZ: ['Abgebrochen. Was schon zurückgeholt war, bleibt.', 'Cancelled. What was already restored stays.', 'Отменено. Уже восстановленное остаётся.', 'أُلغي. ما استُعيد يبقى.'],
    passwort: ['Das Passwort passt nicht zu dieser Sicherung.', 'The password does not match this backup.', 'Пароль не подходит к этой копии.', 'كلمة المرور لا تطابق هذه النسخة.'],
    beschaedigt: ['Die Sicherungsdatei ist beschädigt oder verändert. Was davor lag, ist zurückgeholt.', 'The backup file is damaged or altered. Everything before that point was restored.', 'Файл копии повреждён или изменён. Всё до этого места восстановлено.', 'ملف النسخ تالف أو معدَّل. استُعيد ما قبله.'],
    unvollstaendig: ['Die Sicherungsdatei ist unvollständig (abgeschnitten). Was darin war, ist zurückgeholt.', 'The backup file is incomplete (truncated). What it contained was restored.', 'Файл копии неполный (обрезан). Его содержимое восстановлено.', 'ملف النسخ ناقص. استُعيد ما فيه.'],
    fassung: ['Diese Sicherung stammt aus einer anderen Fassung der App und lässt sich hier nicht öffnen.', 'This backup comes from another version of the app and cannot be opened here.', 'Эта копия из другой версии приложения.', 'هذه النسخة من إصدار آخر للتطبيق.'],
    fehler: ['Die Sicherung ließ sich nicht erstellen: ', 'The backup could not be created: ', 'Не удалось создать копию: ', 'تعذّر إنشاء النسخة: '],
    fehlerZ: ['Zurückholen ging nicht: ', 'Restore failed: ', 'Восстановление не удалось: ', 'فشلت الاستعادة: '],
    // „Wohin sicherst du?“ (Klaus 2026-12-03, Plan „Ein Arbeitsplatz, zwei Fragen“)
    ortTitel: ['Wohin sicherst du?', 'Where do you back up?', 'Куда сохранять копию?', 'أين تحفظ النسخة؟'],
    ortKeiner: ['Noch kein Speicher gewählt.', 'No storage chosen yet.', 'Хранилище ещё не выбрано.', 'لم يُختر تخزين بعد.'],
    ortIst: ['Sicherung nach: {pfad}', 'Backup to: {pfad}', 'Копия в: {pfad}', 'النسخ إلى: {pfad}'],
    ortWaehlen: ['Speicher wählen …', 'Choose storage …', 'Выбрать хранилище …', 'اختر التخزين …'],
    ortAendern: ['Anderen Speicher wählen …', 'Choose other storage …', 'Другое хранилище …', 'تخزين آخر …'],
    ortGleich: ['Derselbe Datenträger wie dein Arbeitsplatz. Fällt er aus, ist die Sicherung mit weg – besser SSD, Festplatte oder eine andere Karte.', 'Same drive as your workplace. If it fails, the backup is gone too – better an SSD, hard drive or another card.', 'Тот же носитель, что и рабочее место. Лучше SSD, диск или другая карта.', 'نفس وسيط مكان العمل. الأفضل SSD أو قرص أو بطاقة أخرى.'],
    ortFern: ['Der Speicher ist gerade nicht erreichbar (eingesteckt?).', 'The storage is not reachable right now (plugged in?).', 'Хранилище сейчас недоступно (подключено?).', 'التخزين غير متاح الآن (موصول؟).'],
    ortInfo: ['Du wählst nur den Speicher (SSD, Festplatte, andere Karte). Workflow PDF Pro legt darin den Ordner „{ordner}“ an und legt jede Sicherung dort ab – nie überschrieben, nach dem Schreiben nachgelesen. Eine Kopie gehört auf einen anderen Datenträger als der Arbeitsplatz. Von Gerät zu Gerät: am anderen Gerät „Sicherung zurückholen“ – das ergänzt nur; was schon da ist, kommt nicht doppelt.',
      'You only choose the storage (SSD, hard drive, another card). Workflow PDF Pro creates the folder “{ordner}” there and puts every backup in it – never overwritten, read back after writing. A copy belongs on a different drive than the workplace. Device to device: “Restore backup” on the other device – it only adds; what is already there is not duplicated.',
      'Вы выбираете только хранилище. Приложение создаёт там папку «{ordner}» и кладёт туда каждую копию — без перезаписи, с проверкой. Копия должна быть на другом носителе. Восстановление только добавляет, без дублей.',
      'تختار التخزين فقط. ينشئ التطبيق المجلد «{ordner}» ويضع فيه كل نسخة — دون استبدال ومع التحقق. النسخة تكون على وسيط آخر. الاستعادة تضيف فقط دون تكرار.'],
    SICHERUNG_IM_TRESOR: ['Das ist der Pro-Tresor selbst. Eine Sicherung gehört auf einen anderen Datenträger. Nichts wurde gespeichert.', 'That is the Pro vault itself. A backup belongs on a different drive. Nothing was saved.', 'Это сам Pro-сейф. Копия должна быть на другом носителе. Ничего не сохранено.', 'هذه خزنة Pro نفسها. النسخة تكون على وسيط آخر. لم يُحفظ شيء.'],
    SICHERUNG_ORT_NICHT_ERREICHBAR: ['Der Speicher für die Sicherung ist nicht erreichbar. Nichts wurde gespeichert.', 'The backup storage is not reachable. Nothing was saved.', 'Хранилище копии недоступно. Ничего не сохранено.', 'تخزين النسخ غير متاح. لم يُحفظ شيء.'],
    SICHERUNG_UNBESTAETIGT: ['Die Sicherung ließ sich nach dem Schreiben nicht bestätigen. Bitte anderen Speicher wählen.', 'The backup could not be confirmed after writing. Please choose another storage.', 'Копию не удалось подтвердить. Выберите другое хранилище.', 'تعذّر تأكيد النسخة. اختر تخزيناً آخر.']
  };
  const t = (k, v = {}) => String(W[k][Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(document.documentElement.lang))] || W[k][0]).replace(/\{(\w+)\}/g, (_, x) => String(v[x] ?? ''));
  let laeuft = false, durchlassen = false;
  const zweistellig = z => String(z).padStart(2, '0');
  const dateiname = d => 'Workflow-PDF-Pro-Sicherung-' + d.getFullYear() + '-' + zweistellig(d.getMonth() + 1) + '-' + zweistellig(d.getDate()) + '-' + zweistellig(d.getHours()) + zweistellig(d.getMinutes()) + '.wfps';

  function lauf(dlg, vor, art = 'sichern') {
    const P = welt.ProBedienung, ctl = new AbortController();
    // Pro-Umbau 4: in Android hält die gemeinsame Hintergrundaufgabe die App am Leben (Mitteilung mit Stand und „Abbrechen“).
    let hg = null, vorbei = false;
    if (welt.ProHintergrund) welt.ProHintergrund.beginnen({ art, titel: t(art === 'sichern' ? 'hgSichern' : 'hgZurueck'), text: t('schluessel') }).then(a => {
      hg = a; if (vorbei) { a.ende(); return; }
      a.signal.addEventListener('abort', () => ctl.abort(), { once: true });
    }).catch(() => {});
    const host = document.createElement('div'); host.dataset.wfpSicherungLauf = ''; host.dataset.keinUe = '';
    vor.after(host);
    const f = P ? P.fortschritt(host, { schliessbar: false }) : null;
    const zeile = f ? null : host.appendChild(document.createElement('p'));
    const k = P ? P.knopf(t('abbrechen'), { name: 'sicherung-abbrechen', beiTipp: () => ctl.abort() }) : Object.assign(document.createElement('button'), { className: 'knopf', textContent: t('abbrechen'), onclick: () => ctl.abort() });
    k.dataset.wfpSicherungAbbrechen = ''; host.append(k);
    for (const b of dlg.querySelectorAll('button:not([data-wfp-sicherung-abbrechen])')) { b.dataset.wfpWarAn = b.disabled ? '0' : '1'; b.disabled = true; }
    return {
      signal: ctl.signal,
      text(s, i, n) { if (f) f.schritt(i, n, s); else zeile.textContent = s; if (hg) hg.stand(s, i, n); },
      ende(stand, s) {
        vorbei = true; if (hg) hg.ende();
        k.remove(); for (const b of dlg.querySelectorAll('[data-wfp-war-an]')) { b.disabled = b.dataset.wfpWarAn === '0'; delete b.dataset.wfpWarAn; }
        if (f) f[stand](s); else zeile.textContent = s;
      }
    };
  }

  // Datum der letzten Sicherung: im localStorage (so liest es der Kern) und in einer kleinen Datenbank, die ein hartes Ende übersteht (Grund und Rechnung: pro-zeichen.js)
  const stand = welt.ProZeichen.gesichert({ datenbank: 'WPPSicherungStand1', schluessel: 'wfpdf_sicherung_zuletzt' });
  void stand.nachsehen().then(ja => { if (ja) welt.__wfpdf?.dlg?.sicherungErinnerung?.(); });

  async function erstellen(dlg) {
    const SI = welt.WFP?.Sicherung, e = dlg.querySelector('#siErg'), p1 = dlg.querySelector('#siPw1').value, p2 = dlg.querySelector('#siPw2').value;
    e.dataset.keinUe = '';
    if (p1.length < (SI ? SI.MIN_PW : 8)) { e.textContent = 'Das Passwort braucht mindestens ' + (SI ? SI.MIN_PW : 8) + ' Zeichen.'; delete e.dataset.keinUe; return; }
    if (p1 !== p2) { e.textContent = 'Die beiden Passwörter sind nicht gleich.'; delete e.dataset.keinUe; return; }
    e.textContent = '';
    // „Wohin sicherst du?“: ohne gewählten Speicher erst wählen (nur der Speicher, der Ordner ist fest). Windows: wie bisher „Speichern unter“.
    if (ortDa()) {
      let ort = await files.sicherungsOrt().catch(() => null);
      if (!ort?.gewaehlt) { ort = await ortWaehlen(dlg).catch(err => { e.textContent = meldung(err); return null; }); if (!ort?.gewaehlt) { if (!e.textContent) e.textContent = t('nichtGespeichert'); return; } }
    }
    // Nennt der Dialog des Kerns die Betroffenen schon (ab 1.2.9), wird nicht noch einmal gefragt
    if (welt.WPPPdfRein && !dlg.querySelector('[data-rest-hinweis]') && !await welt.WPPPdfRein.fragen([...(welt.__wfpdf?.S?.docs || []), ...(welt.__wfpdf?.S?.kaputt || [])].map(d => d.id), 'sichern')) return;
    const jetzt = new Date(), name = dateiname(jetzt), l = lauf(dlg, e);
    l.text(t('schluessel'));
    let id = null, offset = 0, gespeichert = false;
    try {
      ({ id } = await files.begin({ name, mime: 'application/octet-stream' }));
      const store=welt.WFPProTransferStore;
      const r = await store.run(async ctx=>{
        const quittungen=await store.snapshotIn(ctx),ausgaenge=store.pendingPayloads(quittungen);
        const angaben=welt.WPPAngaben?await welt.WPPAngaben.fuerSicherung():null;
        return verschliessen(p1, ctx.db, async bytes => {
          for (let i = 0; i < bytes.length; i += 196608) { const s = bytes.subarray(i, i + 196608); await files.append({ id, offset, data: b64(s) }); offset += s.length; }
        }, { signal: l.signal, jetzt, quittungen, ausgaenge, angaben, fort: (i, n) => l.text(t('laeuft', { i: Math.min(i + 1, n), n }), i, n) });
      });
      await files.finish({ id, size: offset });
      dlg.querySelector('#siPw1').value = dlg.querySelector('#siPw2').value = '';
      const s = ortDa() ? await files.sicherungSpeichern({ id }) : await files.save({ id }); gespeichert = s && s.saved !== false;
      const gespeichertAls = s?.name || name;
      if (gespeichert) {
        await stand.merken(r.erstellt);   // erst jetzt: geschrieben und nachgelesen (SicherungsOrt.speichern wirft sonst)
        const z = dlg.querySelector('[data-sich-zuletzt]'); if (z) z.textContent = 'Letzte Sicherung: ' + jetzt.toLocaleDateString('de-DE') + '.';
        l.ende('fertig', t('gesichert', { d: r.docs, o: r.ordner, name: s?.pfad ? s.pfad + '/' + gespeichertAls : gespeichertAls }) + (r.ohneDatei ? t('ohneDatei', { n: r.ohneDatei }) : '') + (r.mitRest ? t('mitRest', { n: r.mitRest }) : ''));
        void ortZeile(dlg);
        welt.__wfpdf?.dlg?.sicherungErinnerung?.();
      } else l.ende('abgebrochen', t('nichtGespeichert'));
    } catch (err) {
      const m = err && err.message;
      if (m === 'abgebrochen') l.ende('abgebrochen', t('abgebrochen')); else if (W[err?.code || m]) l.ende('fehler', t(err?.code || m)); else l.ende('fehler', t('fehler') + (m || err));
    } finally { if (id) await files.abort({ id }).catch(() => {}); }
  }

  async function zurueckholen(dlg, f) {
    const SI = welt.WFP?.Sicherung, e = dlg.querySelector('#siZErg'), pw = dlg.querySelector('#siPwZ').value;
    if (!pw) { durchlassen = true; try { dlg.querySelector('#siZurueck').click(); } finally { durchlassen = false; } return; }
    e.textContent = ''; e.dataset.keinUe = '';
    const l = lauf(dlg, e, 'zurueckholen'); l.text(t('schluessel'));
    const lies = async (von, bis) => new Uint8Array(await f.slice(von, bis).arrayBuffer());
    let ordner = [], erst = true, dazu = 0, schonDa = 0, ordnerDazu = 0;
    try {
      const store=welt.WFPProTransferStore;
      await store.run(async ctx=>{
        const added=[];
        try {
          const restored=await oeffnen(pw, lies, f.size, async ({ doc, bytes, original, vorOcr, vorText }) => {
            if (!bytes) return;
            if (!vorText) delete doc.wppText;   // Vermerk ohne Original (ältere Sicherung): „Original zurück“ gibt es dann nicht
            const r = await SI.zusammenfuehren(ctx.db, { ordner: erst ? ordner : [], docs: [doc], dateien: new Map([[doc.id, bytes]]), originale: new Map(original ? [[doc.id, original]] : []) });
            // Fassung vor der Textschicht nur zu einem neu dazugekommenen Dokument (gleiche Kennung = derselbe Eintrag, nichts überschreiben)
            if (vorOcr && r.dazu) await ctx.db.put('files', { id: doc.id + VOR_OCR, bytes: vorOcr });
            if (vorText && r.dazu) await ctx.db.put('files', { id: doc.id + VOR_TEXT, bytes: vorText, texte: null, seiten: (doc.pages || []).length });
            erst = false; dazu += r.dazu; schonDa += r.schonDa; ordnerDazu += r.ordnerDazu;
          }, { signal: l.signal, beiKopf: k => { ordner = k.ordner; }, fort: (i, n) => l.text(t('holt', { i, n }), i, n),
            beiAusgang:async value=>{if(await store.writePayload(ctx,value,value.bytes))added.push(value.payloadId);}
          });
          if (erst && ordner.length) { const r = await SI.zusammenfuehren(ctx.db, { ordner, docs: [], dateien: new Map(), originale: new Map() }); ordnerDazu += r.ordnerDazu; }
          await ctx.flush();
          // Only the authenticated end can commit receipts. No nested storage
          // lease: a library change waits for the entire restore operation.
          if(restored.proQuittungen)await store.restoreIn(restored.proQuittungen,ctx);
          if(restored.angaben&&welt.WPPAngaben){try{await welt.WPPAngaben.ergaenzen(restored.angaben);}catch(_){/* Angaben ließen sich nicht ablegen – Dokumente bleiben zurückgeholt */}}
        } finally {
          // A cancelled/truncated backup may have staged output bytes already.
          // Remove only newly staged files that no durable receipt references.
          const used=new Set((await ctx.repo.all()).filter(r=>r.kind==='ausgang').map(r=>r.payloadId));
          for(const id of added)if(!used.has(id))await ctx.db.del('files',id);
          await ctx.flush();
        }
      });
      dlg.querySelector('#siPwZ').value = '';
      l.ende('fertig', t('zurueck', { d: dazu, s: schonDa, o: ordnerDazu ? t('ordnerDazu', { n: ordnerDazu }) : '' }) + (dazu || ordnerDazu ? t('neuLaden') : ''));
      if (dazu || ordnerDazu) setTimeout(() => location.reload(), 1500);
    } catch (err) {
      const m = err && err.message, teil = dazu ? ' ' + t('zurueck', { d: dazu, s: schonDa, o: '' }) : '';
      if (m === 'abgebrochen') l.ende('abgebrochen', t('abgebrochenZ') + teil);
      else if (W[m]) l.ende('fehler', t(m) + teil);
      else l.ende('fehler', t('fehlerZ') + (m || err));
      if (dazu) setTimeout(() => location.reload(), 4000);
    }
  }

  /* ---------- „Wohin sicherst du?“ – eine Zeile im Kern-Dialog, Erklärung hinter ⓘ ---------- */
  const ortDa = () => typeof files.sicherungSpeichern === 'function' && typeof files.sicherungsOrt === 'function' && typeof files.sicherungsOrtWaehlen === 'function';
  const meldung = err => { const c = String(err?.code || err?.message || ''); return W[c] ? t(c) : t('fehler') + c; };
  const sprache = () => document.documentElement.lang || 'de';
  async function ortWaehlen(dlg, volume) {
    const r = await files.sicherungsOrtWaehlen({ language: sprache(), ...(volume ? { volume } : {}) });
    if (dlg) await ortZeile(dlg);
    return r?.abgebrochen ? null : r;
  }
  async function ortZeile(dlg) {
    if (!ortDa()) return;
    let box = dlg.querySelector('[data-wpp-sicherungsort]');
    if (!box) {
      const vor = dlg.querySelector('#siPw1')?.previousElementSibling; if (!vor) return;
      box = document.createElement('div'); box.dataset.wppSicherungsort = ''; box.dataset.keinUe = '';
      vor.before(box);
    }
    const P = welt.ProBedienung;
    const kopf = document.createElement('div'); kopf.className = 'pro-kasten-kopf';
    const h = document.createElement('h4'); h.textContent = t('ortTitel'); h.style.margin = '8px 0 0'; kopf.append(h);
    const info = P ? P.info('wpp-sicherungsort', t('ortInfo', { ordner: 'Workflow PDF Pro Backup' })) : null; if (info) kopf.append(info.knopf);
    const zeile = document.createElement('p'), warn = document.createElement('p'), knoepfe = document.createElement('div');
    zeile.dataset.sicherungsortZeile = ''; warn.dataset.sicherungsortWarnung = ''; warn.setAttribute('role', 'status'); knoepfe.className = 'pro-knoepfe';
    box.replaceChildren(kopf, ...(info ? [info.inhalt] : []), zeile, warn, knoepfe);
    let ort = null; try { ort = await files.sicherungsOrt(); } catch (err) { warn.textContent = meldung(err); }
    if (info && ort) info.inhalt.textContent = t('ortInfo', { ordner: ort.ordnerName || 'Workflow PDF Pro Backup' });
    zeile.style.overflowWrap = 'anywhere';
    warn.textContent = ort?.gewaehlt && ort.erreichbar === false ? t('ortFern') : ort?.gleicherDatentraeger ? t('ortGleich') : '';
    const knopf = (text, tipp) => { const b = P ? P.knopf(text, { beiTipp: tipp }) : Object.assign(document.createElement('button'), { type: 'button', className: 'knopf', textContent: text, onclick: tipp }); b.dataset.sicherungsortWahl = ''; knoepfe.append(b); return b; };
    const los = volume => async () => { warn.textContent = ''; try { await ortWaehlen(dlg, volume); } catch (err) { await ortZeile(dlg); dlg.querySelector('[data-sicherungsort-warnung]').textContent = meldung(err); } };
    // Nur den Speicher wählen: je eingehängter Speicher ein Knopf (Gerät, SD-Karte, USB-SSD …), dazu immer die Auswahl von Android.
    // Klaus' Gerätetest 1.0.23 (09.12.2026): die angeschlossene USB-SSD fehlte als Knopf, obwohl die Sicherung schon auf ihr lag.
    let speicher = [];
    try { const V = welt.Capacitor.Plugins.WorkflowVault; if (typeof V?.volumes === 'function') speicher = (await V.volumes({})).items || []; } catch { /* ohne Liste */ }
    const gleich = (a, b) => String(a || '').toUpperCase() === String(b || '').toUpperCase();
    const dt = ort?.gewaehlt ? String(ort.datentraeger || '') : '', weg = !!ort?.gewaehlt && ort.erreichbar === false;
    // Der gewählte Datenträger fehlt in Androids Liste (USB ohne Eintrag): solange er erreichbar ist, trotzdem als Knopf.
    if (dt && !weg && !speicher.some(v => gleich(v.id, dt))) speicher.push({ id: dt, primary: dt === 'primary', usb: dt !== 'primary', label: ort.datentraegerName });
    // Abgezogen: kein Knopf für ihn, nur der ruhige Hinweis oben.
    if (weg && dt) speicher = speicher.filter(v => !gleich(v.id, dt));
    const name = v => v.label || (v.primary ? t('geraet') : v.usb ? t('usb') : t('extern'));
    if (ort?.gewaehlt) {
      const v = dt ? speicher.find(x => gleich(x.id, dt)) : null;
      let n = (v && v.label) || ort.datentraegerName || (dt === 'primary' || (!dt && ort.speicher === 'geraet') ? t('geraet') : dt ? t('usb') : t('extern'));
      if (dt && dt !== 'primary' && !n.toUpperCase().includes(dt.toUpperCase())) n += ' (' + dt + ')';
      const rest = String(ort.pfad || '').split('/').filter(x => x && !gleich(x, dt)).join(' › ');
      zeile.textContent = t('ortIst', { pfad: n + (rest ? ' › ' + rest : '') });
    } else zeile.textContent = t('ortKeiner');
    for (const v of speicher) {
      const gewaehlt = !!dt && gleich(v.id, dt), b = knopf((gewaehlt ? '✓ ' : '') + name(v), los(v.id));
      b.setAttribute('aria-pressed', String(gewaehlt)); if (gewaehlt) b.dataset.sicherungsortGewaehlt = '';
    }
    knopf(t(speicher.length || ort?.gewaehlt ? 'ortAendern' : 'ortWaehlen'), los(null)).dataset.sicherungsortAndere = '';
  }
  W.geraet = ['Gerät', 'Device', 'Устройство', 'الجهاز']; W.extern = ['Speicher', 'Storage', 'Хранилище', 'التخزين'];
  W.usb = ['USB-Speicher', 'USB storage', 'USB-накопитель', 'وحدة تخزين USB'];
  new MutationObserver(() => {
    const d = document.getElementById('siErstellen')?.closest('.dlg');
    if (d && !d.dataset.wppOrt) { d.dataset.wppOrt = '1'; void ortZeile(d); }
  }).observe(document.body || document.documentElement, { childList: true, subtree: true });

  // Der Kern-Dialog bleibt; seine beiden Knöpfe gehen hier durch (Fangen vor dem onclick des Kerns).
  document.addEventListener('click', ev => {
    const b = ev.target.closest?.('#siErstellen,#siZurueck'); if (!b || durchlassen) return;
    const dlg = b.closest('.dlg'); if (!dlg) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    if (laeuft) return;
    if (b.id === 'siErstellen') { laeuft = true; void erstellen(dlg).finally(() => { laeuft = false; }); return; }
    const f = dlg.querySelector('#siDatei')?.files?.[0];
    if (!f) { durchlassen = true; try { b.click(); } finally { durchlassen = false; } return; }
    laeuft = true;
    void (async () => {
      if (await istGestreamt(async (von, bis) => new Uint8Array(await f.slice(von, bis).arrayBuffer()))) await zurueckholen(dlg, f);
      else { durchlassen = true; try { b.click(); } finally { durchlassen = false; } }   // alte JSON-Sicherung: der Kern
    })().finally(() => { laeuft = false; });
  }, true);
  // Die Dateiwahl nimmt auch die neue Sicherung (.wfps) an.
  new MutationObserver(() => {
    const i = document.getElementById('siDatei');
    if (i && !i.dataset.wfps) { i.dataset.wfps = '1'; i.setAttribute('accept', '.wfps,.json,application/json,application/octet-stream'); }
  }).observe(document.body || document.documentElement, { childList: true, subtree: true });
  welt.WFPNativeSicherung = Object.freeze({ dateiname });
})(typeof window !== 'undefined' ? window : globalThis);

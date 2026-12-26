/* Demo-Modus (Klaus 2026-12-21, Vorbild Familienakte docs/DEMO-ARBEITSBEREICH.md): ein getrennter lokaler Bestand mit erfundenen
   Dokumenten, jederzeit ein- und ausschaltbar, ohne die eigenen Dokumente anzufassen.

   Wie getrennt wird: der Kern (byte-gleich) öffnet seine Datenbank fest als indexedDB.open('WorkflohPDF1', 3). Diese Datei steht
   als ERSTES Skript im Kopf, vor jedem Kern-Skript. Ist die Demo an, lenkt sie das Öffnen, Löschen und Auflisten der Datenbanken
   der App auf „WPP-Demo-v1:<Name>“ um (Dokumente, Dateien, Seitentext, Vektoren, Stapel, Übergaben) und ebenso ein paar
   Daten-Schlüssel in localStorage/sessionStorage. Einstellungen (Sprache, Schrift, Leser …) bleiben gemeinsam.
   Die Ebene steht in localStorage „wpp_demo_v1“ = "1"; Neuladen behält sie. Umschalten = merken + Seite neu laden.

   In der Demo werden Pro-Tresor/Ablage, Sicherung, Netz-Antworten/Chefcode, Pro-Verbund, Überall suchen und die externen
   Eingänge (Android Teilen, Scanner-Direktstart, Eingang-WorkflowPDF) NICHT angeschlossen (die Mycel-Blase ist ausgeblendet): diese Dateien fragen
   window.WFPDemo.aktiv und steigen aus. Externe Eingänge bleiben im nativen Vorrat, bis die Demo verlassen ist. */
/* Start ohne Aufblitzen (B6 am Emulator, 22.12.2026): der Kern malt zuerst seinen alten Kopf, erst danach baut native-bibliothek.js um. Bis dahin
   steht nur die Grundfarbe da (native-bibliothek.css). Diese Datei läuft als erste im Kopf, darum hier. Kommt der Umbau nicht, zeigt sich die
   Seite trotzdem: kurz nachdem alles geladen ist, spätestens nach 8 s. */
(() => {
  const h = document.documentElement, zeigen = () => h.removeAttribute('data-wpp-start');
  h.setAttribute('data-wpp-start', '');
  addEventListener('load', () => setTimeout(zeigen, 300)); setTimeout(zeigen, 8000);
})();
(() => {
  'use strict';
  const SCHALTER = 'wpp_demo_v1', ZURUECK = 'wpp_demo_zuruecksetzen_v1', PREFIX = 'WPP-Demo-v1:', BESTAND = 'wpp_demo_bestand_v1';
  // Datenbanken der App (Kern, Kern-Stapel, Pro-Stapel, Pro-Übergaben). Modell-Vorräte (Cache, OPFS) bleiben gemeinsam.
  const DATENBANKEN = ['WorkflohPDF1', 'WorkflohPDFStapel1', 'WPPStapel1', 'WPPStapelStuecke1', 'WorkflowProTransfers1', (window.WPPSpeicherNamen || {}).striche || 'WPPStricheNotstand1'];
  // Daten-Schlüssel, die zu einem Bestand gehören (Notstand der Felder, zuletzt offenes Dokument, Sicherungs-Erinnerung, Netz).
  const SCHLUESSEL = ['wfpdf_notstand_v1', 'wfpdf_weiter_v1', 'wfpdf_sicherung_zuletzt', 'wfpdf_sicherung_spaeter', 'wfpdf_netz_v1', 'wpp_netz_v1', 'wpp_sr_weiter_v1', BESTAND];
  // Container „Zusammenführen“ der Dokumentansicht (native-dokument.js): Liste mit Dokument-Kennungen dieses Bestands
  SCHLUESSEL.push('wpp_zusammen_v1');
  // Merkzettel „nach dem nächsten Start aufräumen“ (native-aufheben.js): Dokument-Kennungen dieses Bestands
  SCHLUESSEL.push('wpp_aufraeumen_v1');

  let aktiv = false;
  try { aktiv = localStorage.getItem(SCHALTER) === '1'; } catch (_) { aktiv = false; }

  const F = window.IDBFactory && IDBFactory.prototype;
  const roh = F ? { open: F.open, deleteDatabase: F.deleteDatabase, databases: F.databases } : null;
  const rohEntfernen = Storage.prototype.removeItem;
  const umlenken = name => (aktiv && DATENBANKEN.includes(String(name)) ? PREFIX + name : name);

  if (aktiv && F) {
    F.open = function (name, ...rest) { return roh.open.call(this, umlenken(name), ...rest); };
    F.deleteDatabase = function (name) { return roh.deleteDatabase.call(this, umlenken(name)); };
    // Auflisten: die eigenen Datenbanken sind in der Demo unsichtbar, die Demo-Datenbanken tragen ihren gewöhnlichen Namen.
    if (typeof roh.databases === 'function') F.databases = function () {
      return roh.databases.call(this).then(liste => liste.filter(d => !DATENBANKEN.includes(d.name))
        .map(d => (String(d.name).startsWith(PREFIX) && DATENBANKEN.includes(d.name.slice(PREFIX.length)) ? { ...d, name: d.name.slice(PREFIX.length) } : d)));
    };
    const S = Storage.prototype, g = S.getItem, s = S.setItem, r = S.removeItem;
    const k = key => (SCHLUESSEL.includes(String(key)) ? PREFIX + key : key);
    S.getItem = function (key) { return g.call(this, k(key)); };
    S.setItem = function (key, value) { return s.call(this, k(key), value); };
    S.removeItem = function (key) { return r.call(this, k(key)); };
  }

  // „Demo zurücksetzen“ läuft auf einer frischen Seite, bevor irgendwer eine Demo-Datenbank geöffnet hat. Spätere open()
  // warten in IndexedDB hinter dem Löschen (eine Warteschlange je Name), der Kern sieht danach einen leeren Bestand.
  const loeschen = [];
  if (aktiv && F) {
    let zuruecksetzen = false;
    try { zuruecksetzen = sessionStorage.getItem(ZURUECK) === '1'; sessionStorage.removeItem(ZURUECK); } catch (_) {}
    if (zuruecksetzen) {
      for (const name of DATENBANKEN) loeschen.push(new Promise(res => {
        const q = roh.deleteDatabase.call(indexedDB, PREFIX + name); q.onsuccess = q.onerror = () => res(); q.onblocked = () => {};
      }));
      for (const speicher of [localStorage, sessionStorage]) {
        try { for (const key of Object.keys(speicher)) if (key.startsWith(PREFIX)) rohEntfernen.call(speicher, key); } catch (_) {}
      }
    }
  }
  if (aktiv) document.documentElement.classList.add('wpp-demo');

  // ---------- Umschalten ----------
  async function vorherSpeichern() {
    // Der Kern speichert bei pagehide (Felder sofort, Notstand synchron); die Ablage hat ihren gesammelten Stand.
    try { window.dispatchEvent(new Event('pagehide')); } catch (_) {}
    const frist = new Promise(res => setTimeout(res, 1500));
    try { await Promise.race([window.WFPNativeVault?.withStorage?.(s => s.flush()), frist]); } catch (_) {}
    await new Promise(res => setTimeout(res, 300));
  }
  function neuLaden() {
    try { history.replaceState(null, '', location.pathname); } catch (_) {}
    location.reload();
  }
  /* Das stille Einordnen neuer Dokumente zählt nicht: es ist je Block gespeichert und geht nach dem Neuladen dort weiter.
     Läuft noch etwas, das schreibt (Hintergrundaufgabe, Stapel, Texterkennung/Textschicht, Prüfen, Einordnen), wird nicht
     umgeschaltet: ein Neuladen mitten darin bräche die Arbeit ab, und sie gehört zur Ebene, in der sie begann. */
  function beschaeftigt() {
    const w = window.__wfpdf, was = [];
    try { if (window.ProHintergrund?.aktiv?.() > 0) was.push('hintergrund'); } catch (_) {}
    try { if (window.WPPStapel?.laeuft?.()) was.push('stapel'); } catch (_) {}
    try { const z = document.getElementById('wppOcrZeile'); if (z && !z.hidden) was.push('ocr'); } catch (_) {}
    try { if (w?.eingang?.PRUEF?.laufend?.size || w?.eingang?.ALLE?.an) was.push('pruefen'); } catch (_) {}
    try { const b = w?.bedeutung?.BED; if (b?.zustand === 'ordnet' && !b.still) was.push('einordnen'); } catch (_) {}
    return was;
  }
  let gesperrt = false;
  function sperreMelden() {
    gesperrt = true; zeichnen();
    try { window.__wfpdf?.dlg?.toast?.(t('laeuft')); } catch (_) {}
  }
  async function schalten(an) {
    if (beschaeftigt().length) { sperreMelden(); return false; }
    gesperrt = false;
    await vorherSpeichern();
    try { if (an) localStorage.setItem(SCHALTER, '1'); else localStorage.removeItem(SCHALTER); } catch (_) { return false; }
    neuLaden(); return true;
  }
  async function zuruecksetzen() {
    if (!aktiv) return false;
    if (beschaeftigt().length) { sperreMelden(); return false; }
    try { sessionStorage.setItem(ZURUECK, '1'); } catch (_) { return false; }
    neuLaden(); return true;
  }

  // ---------- Texte (DE/EN/RU/AR) ----------
  const W = {
    titel: ['Demo', 'Demo', 'Демо', 'العرض التجريبي'],
    info: ['Die Demo ist ein eigener Bestand mit erfundenen Dokumenten zum Ausprobieren: Briefe, ein gescannter Brief für die Texterkennung, Formulare, ein mehrseitiges PDF, ein Stapel mit drei Briefen und ein Kontoauszug mit Markierungen. Deine eigenen Dokumente bleiben unberührt und sind in der Demo nicht zu sehen. Was du in der Demo einliest oder änderst, bleibt in der Demo. Tresor, Ablage, Sicherung, Netz und Teilen aus anderen Apps sind in der Demo nicht angeschlossen; geteilte Dateien warten, bis du die Demo verlässt.',
      'The demo is a separate collection of made-up documents to try things out: letters, a scanned letter for text recognition, forms, a multi-page PDF, a stack of three letters and a bank statement with highlights. Your own documents stay untouched and are not visible in the demo. Whatever you import or change in the demo stays in the demo. Vault, storage, backup, network and sharing from other apps are not connected in the demo; shared files wait until you leave the demo.',
      'Демо — отдельный набор выдуманных документов для пробы: письма, отсканированное письмо для распознавания текста, формы, многостраничный PDF, пачка из трёх писем и выписка с выделениями. Ваши документы не затрагиваются и в демо не видны. Всё, что вы импортируете или меняете в демо, остаётся в демо. Сейф, хранилище, резервная копия, сеть и «Поделиться» из других приложений в демо не подключены; полученные файлы ждут, пока вы не выйдете из демо.',
      'العرض التجريبي مجموعة منفصلة من مستندات مختلَقة للتجربة: رسائل، رسالة ممسوحة للتعرف على النص، نماذج، ملف PDF متعدد الصفحات، رزمة من ثلاث رسائل وكشف حساب مع تظليل. تبقى مستنداتك دون مساس ولا تظهر في العرض. ما تستورده أو تغيّره في العرض يبقى فيه. الخزنة والتخزين والنسخ الاحتياطي والشبكة والمشاركة من تطبيقات أخرى غير متصلة في العرض؛ تنتظر الملفات المشاركة حتى تغادر العرض.'],
    // Web-Version (window.WPPWeb): dort gibt es keinen Tresor, und Geteiltes geht in den Bestand, der gerade offen ist
    info_web: ['Die Demo ist ein eigener Bestand mit erfundenen Dokumenten zum Ausprobieren: Briefe, ein gescannter Brief für die Texterkennung, Formulare, ein mehrseitiges PDF, ein Stapel mit drei Briefen und ein Kontoauszug mit Markierungen. Deine eigenen Dokumente bleiben unberührt und sind in der Demo nicht zu sehen. Was du in der Demo einliest oder änderst, bleibt in der Demo, auch Dateien, die du währenddessen aus anderen Apps teilst. Sicherung und Netz sind in der Demo nicht angeschlossen.',
      'The demo is a separate collection of made-up documents to try things out: letters, a scanned letter for text recognition, forms, a multi-page PDF, a stack of three letters and a bank statement with highlights. Your own documents stay untouched and are not visible in the demo. Whatever you import or change in the demo stays in the demo, including files you share from other apps meanwhile. Backup and network are not connected in the demo.',
      'Демо — отдельный набор выдуманных документов для пробы: письма, отсканированное письмо для распознавания текста, формы, многостраничный PDF, пачка из трёх писем и выписка с выделениями. Ваши документы не затрагиваются и в демо не видны. Всё, что вы импортируете или меняете в демо, остаётся в демо, в том числе файлы, которыми вы в это время делитесь из других приложений. Резервная копия и сеть в демо не подключены.',
      'العرض التجريبي مجموعة منفصلة من مستندات مختلَقة للتجربة: رسائل، رسالة ممسوحة للتعرف على النص، نماذج، ملف PDF متعدد الصفحات، رزمة من ثلاث رسائل وكشف حساب مع تظليل. تبقى مستنداتك دون مساس ولا تظهر في العرض. ما تستورده أو تغيّره في العرض يبقى فيه، بما في ذلك الملفات التي تشاركها أثناء ذلك من تطبيقات أخرى. النسخ الاحتياطي والشبكة غير متصلين في العرض.'],
    aus: ['Du arbeitest mit deinen eigenen Dokumenten.', 'You are working with your own documents.', 'Вы работаете со своими документами.', 'أنت تعمل على مستنداتك الخاصة.'],
    an: ['Demo ist an – du siehst nur erfundene Dokumente.', 'Demo is on – you only see made-up documents.', 'Демо включено — видны только выдуманные документы.', 'العرض التجريبي مفعّل — ترى مستندات مختلَقة فقط.'],
    oeffnen: ['Demo öffnen', 'Open demo', 'Открыть демо', 'فتح العرض التجريبي'],
    verlassen: ['Demo verlassen', 'Leave demo', 'Выйти из демо', 'مغادرة العرض التجريبي'],
    zurueck: ['Demo zurücksetzen …', 'Reset demo …', 'Сбросить демо …', 'إعادة ضبط العرض …'],
    frage: ['Alle Änderungen und Einlesungen in der Demo gehen verloren; die erfundenen Dokumente kommen neu. Deine eigenen Dokumente bleiben.', 'All changes and imports in the demo are lost; the made-up documents are restored. Your own documents stay.', 'Все изменения и импорты в демо будут потеряны; выдуманные документы появятся заново. Ваши документы останутся.', 'تضيع كل التغييرات والاستيرادات في العرض؛ تعود المستندات المختلَقة. تبقى مستنداتك.'],
    ja: ['Ja, zurücksetzen', 'Yes, reset', 'Да, сбросить', 'نعم، أعد الضبط'],
    nein: ['Abbrechen', 'Cancel', 'Отмена', 'إلغاء'],
    bleibt: ['Die Demo bleibt gespeichert, bis du sie zurücksetzt.', 'The demo stays saved until you reset it.', 'Демо сохраняется, пока вы его не сбросите.', 'يبقى العرض محفوظاً حتى تعيد ضبطه.'],
    warten: ['Aus anderen Apps geteilte Dateien warten, bis du die Demo verlässt.', 'Files shared from other apps wait until you leave the demo.', 'Файлы из других приложений ждут, пока вы не выйдете из демо.', 'تنتظر الملفات المشاركة من تطبيقات أخرى حتى تغادر العرض.'],
    ladefehler: ['Die Demo-Dokumente ließen sich nicht laden.', 'The demo documents could not be loaded.', 'Не удалось загрузить демо-документы.', 'تعذّر تحميل مستندات العرض.'],
    laeuft: ['Gerade läuft noch etwas (Texterkennung, Stapel, Prüfen oder Einordnen). Umschalten geht, sobald es fertig oder abgebrochen ist.', 'Something is still running (text recognition, stack, checking or sorting). You can switch once it has finished or been cancelled.', 'Ещё идёт работа (распознавание, стопка, проверка или упорядочивание). Переключить можно после её завершения или отмены.', 'لا يزال شيء قيد التشغيل (التعرف على النص أو الرزمة أو الفحص أو الترتيب). يمكنك التبديل بعد انتهائه أو إلغائه.'],
    bereit: ['Demo bereit: {d} erfundene Dokumente in {o} Ordnern.', 'Demo ready: {d} made-up documents in {o} folders.', 'Демо готово: документов {d}, папок {o} (выдуманные).', 'العرض جاهز: {d} مستندات مختلَقة في {o} مجلدات.'],
    marke: ['Demo – tippen zum Verlassen oder Zurücksetzen', 'Demo – tap to leave or reset', 'Демо — нажмите, чтобы выйти или сбросить', 'العرض التجريبي — اضغط للمغادرة أو إعادة الضبط']
  };
  const t = key => W[key][Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(String(document.documentElement.lang || 'de').slice(0, 2)))];

  // ---------- Demo-Bestand einspielen (beim ersten Öffnen und nach dem Zurücksetzen) ----------
  const stand = { eingespielt: 0, fehler: null, laeuft: false };
  function ruhigEnde() {
    if (!document.documentElement.classList.contains('wpp-demo-fuellt')) return;
    // Der Kern blendet mit .25s über – ohne „transition:none“ und den erzwungenen Zwischenstand blitzte sie noch auf (Fund B1).
    document.getElementById('toast')?.classList.remove('an');   // die letzte Meldung des Kerns nicht nachträglich zeigen
    const zu = document.getElementById('toast'); if (zu) void getComputedStyle(zu).opacity;
    document.documentElement.classList.remove('wpp-demo-fuellt');
  }
  async function einspielen() {
    if (!aktiv || stand.laeuft) return;
    try { if (localStorage.getItem(BESTAND) === '1') return; } catch (_) { return; }
    stand.laeuft = true;
    try {
      await Promise.all(loeschen);
      await new Promise(res => { const p = () => (window.__wfpdf?.importDateien && window.WFP?.DB ? res() : setTimeout(p, 100)); p(); });
      if ((await WFP.DB.keys('docs')).length) { localStorage.setItem(BESTAND, '1'); return; }
      const liste = await (await fetch('native/demo/demo.json', { cache: 'no-store' })).json();
      // Ruhig befüllen (HS-WPP 21.12.2026): der Kern meldet je Ordner „n Dokumente eingelesen“ (4×). Solange die Demo befüllt
      // wird, bleibt seine Meldung unsichtbar; danach genau EIN Hinweis „Demo bereit“. Der Kern bleibt byte-gleich.
      document.documentElement.classList.add('wpp-demo-fuellt');
      for (const ordner of liste.ordner) {
        const dateien = [];
        for (const d of liste.dokumente.filter(x => x.ordner === ordner)) {
          const r = await fetch('native/demo/' + d.datei); if (!r.ok) throw Error(d.datei + ': ' + r.status);
          dateien.push(new File([await r.arrayBuffer()], d.name + '.pdf', { type: 'application/pdf' }));
        }
        await window.__wfpdf.importDateien(dateien, ordner, { still: true });
        stand.eingespielt += dateien.length;
      }
      localStorage.setItem(BESTAND, '1');
      const S = window.__wfpdf.S; if (S) { S.aktOrdner = 'alle'; window.__wfpdf.suche?.zeichneBibliothek?.(); }
      ruhigEnde();
      try { window.__wfpdf?.dlg?.toast?.(t('bereit').replace('{d}', stand.eingespielt).replace('{o}', liste.ordner.length)); } catch (_) {}
    } catch (e) { stand.fehler = String(e && e.message || e); zeichnen(); }
    finally { ruhigEnde(); stand.laeuft = false; }
  }

  // ---------- Oberfläche: Marke im Kopf und Kasten in den Einstellungen ----------
  let kasten = null, fragen = false, wartend = 0;
  function zeichnen() {
    if (!kasten) return;
    const B = window.ProBedienung, r = kasten.rumpf; r.textContent = '';
    const p = document.createElement('p'); p.className = 'wpp-demo-satz'; p.textContent = t(aktiv ? 'an' : 'aus'); r.append(p);
    const zeile = document.createElement('div'); zeile.className = 'wpp-demo-knoepfe';
    if (!aktiv) zeile.append(B.knopf(t('oeffnen'), { haupt: true, name: 'demo-oeffnen', beiTipp: () => void schalten(true) }));
    else if (!fragen) {
      zeile.append(B.knopf(t('verlassen'), { haupt: true, name: 'demo-verlassen', beiTipp: () => void schalten(false) }),
        B.knopf(t('zurueck'), { name: 'demo-zuruecksetzen', beiTipp: () => { fragen = true; zeichnen(); } }));
    } else {
      const f = document.createElement('p'); f.className = 'wpp-demo-frage'; f.setAttribute('role', 'alert'); f.textContent = t('frage'); r.append(f);
      zeile.append(B.knopf(t('ja'), { haupt: true, name: 'demo-ja', beiTipp: () => void zuruecksetzen() }),
        B.knopf(t('nein'), { name: 'demo-nein', beiTipp: () => { fragen = false; zeichnen(); } }));
    }
    r.append(zeile);
    if (aktiv && !fragen) { const b = document.createElement('p'); b.className = 'wpp-demo-leise'; b.textContent = t('bleibt'); r.append(b); }
    if (aktiv && wartend) { const w = document.createElement('p'); w.className = 'wpp-demo-leise'; w.dataset.demoWartet = String(wartend); w.textContent = t('warten'); r.append(w); }
    if (gesperrt) { const g = document.createElement('p'); g.className = 'wpp-demo-frage'; g.dataset.demoGesperrt = ''; g.setAttribute('role', 'alert'); g.textContent = t('laeuft'); r.append(g); }
    if (stand.fehler) { const e = document.createElement('p'); e.className = 'wpp-demo-frage'; e.textContent = t('ladefehler') + ' ' + stand.fehler; r.append(e); }
  }
  function kastenEinsetzen() {
    const anker = document.getElementById('stSicherung');
    if (!anker || !window.ProBedienung) return;
    const sprache = document.documentElement.lang;   // nach einem Sprachwechsel neu
    if (!kasten || (kasten.lang !== sprache && !kasten.element.isConnected)) {
      kasten = { ...window.ProBedienung.kasten('demo', t('titel'), { erklaerung: t(window.WPPWeb ? 'info_web' : 'info') }), lang: sprache };
      kasten.element.id = 'wppDemo'; kasten.element.dataset.keinUe = '';
    }
    if (!document.getElementById('wppDemo')) { anker.parentElement.before(kasten.element); fragen = false; zeichnen(); }
  }
  // Neuer Einzeilen-Kopf (native-bibliothek.js): Chip in der Zeile unter dem Namen, neben „Version“; sonst neben dem alten Namen.
  let chip = null;
  function markeEinsetzen() {
    if (!aktiv) return;
    if (!chip) {
      chip = document.createElement('button'); chip.type = 'button'; chip.id = 'wppDemoMarke'; chip.dataset.keinUe = '';
      chip.textContent = 'DEMO'; chip.title = t('marke'); chip.setAttribute('aria-label', t('marke'));
      chip.addEventListener('click', ev => { ev.stopPropagation(); document.getElementById('btnEinst')?.click();
        requestAnimationFrame(() => document.getElementById('wppDemo')?.scrollIntoView({ block: 'center' })); });
    }
    const ort = document.getElementById('wppMarkeZeile') || document.querySelector('header.kopf .marke') || document.querySelector('header.kopf');
    if (ort && (chip.parentElement !== ort || ort.lastElementChild !== chip)) ort.append(chip);
  }
  async function eingaengeZaehlen() {
    if (!aktiv) return;
    try {
      const api = window.Capacitor?.Plugins?.WorkflowIncoming; if (typeof api?.pending !== 'function') return;
      const b = await api.pending(); wartend = b && !b.empty ? ((b.files || []).length || 1) : 0; zeichnen();
    } catch (_) {}
  }
  const stil = document.createElement('style');
  stil.textContent = 'html.wpp-demo-fuellt #toast{visibility:hidden!important;transition:none!important}html.wpp-demo header.kopf{box-shadow:inset 0 0 0 3px #c62828}'
    + '#wppDemoMarke{display:inline-flex;align-items:center;flex:0 0 auto;box-sizing:border-box;height:22px;min-width:24px;padding:0 .55rem;margin-inline-start:.4rem;border:0;border-radius:11px;background:#c62828;color:#fff;font:700 .75rem/1 system-ui,sans-serif;letter-spacing:.06em;vertical-align:middle;cursor:pointer}'
    + '#wppDemoMarke:focus-visible{outline:2px solid #c62828;outline-offset:2px}'
    + 'html.wpp-demo #sicherungErinnerung,html.wpp-demo #stSicherung,html.wpp-demo #stIncomingHistory,html.wpp-demo .mycel-platz{display:none!important}'
    + '#wppDemo .wpp-demo-knoepfe{display:flex;flex-wrap:wrap;gap:.5rem}#wppDemo .wpp-demo-satz{margin:0 0 .5rem}'
    + '#wppDemo .wpp-demo-leise{margin:.5rem 0 0;color:var(--pro-leise);font-size:.86em}#wppDemo .wpp-demo-frage{margin:0 0 .5rem;color:#b71c1c}';
  function start() {
    document.head.append(stil);
    markeEinsetzen(); kastenEinsetzen();
    new MutationObserver(() => { markeEinsetzen(); kastenEinsetzen(); }).observe(document.body, { childList: true, subtree: true });
    if (aktiv) {
      void einspielen(); void eingaengeZaehlen();
      try { window.Capacitor?.Plugins?.WorkflowIncoming?.addListener?.('available', () => void eingaengeZaehlen()); } catch (_) {}
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();

  window.WFPDemo = Object.freeze({ aktiv, PREFIX, DATENBANKEN, SCHLUESSEL, name: umlenken, oeffnen: () => schalten(true), verlassen: () => schalten(false), zuruecksetzen, beschaeftigt, stand });
})();

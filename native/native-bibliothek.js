/* Neue Bibliotheksansicht (Klaus' freigegebener Entwurf 21.12.2026, Stufen 1–4; Bausitzung WPP-B1).
 *
 * Grundregel (Klaus): nichts neu erfinden, was es in unseren Apps schon gibt – übernehmen.
 *  1 Kopfleiste: links „Workflow Pro“ und „Version X“ darunter; rechts Kacheln (Zeichen + Wort, Handy ≤ 600 px höchstens drei,
 *    ohne Wort), daneben ˄ → Feld „Lange drücken und nach oben ziehen“ mit allen weiteren Funktionen. Kacheln lange drücken und
 *    hinein-/herausziehen, Reihenfolge je Gerät gemerkt (wpp_leiste_v1), „Leiste zurücksetzen“ nur nach eigener Änderung.
 *    Übernommen aus Private-Akte app.js (leisteReihe/leisteSetzen/leisteAnheften/leisteLoesen, fMehr, Ordnen durch Ziehen;
 *    Vorbild Familienakte app/kopfleiste.tsx + app/ordnen.ts). Der Knopf „OCR“ (native-ocr.js) steht als Kachel in der Leiste,
 *    sein Verhalten bleibt unverändert.
 *  2 Arbeitsfläche: Ordner-Pillen mit Anzahl + „+ Ordner“, rechts „Sortieren ▾“ (die Wahl des Kerns, SORTIERUNG, mit Thema und
 *    Zeitraum; Richtungspfeil wie Private-Akte pa_sort_ab), dann die Suche, dann die Dokumente. Import-Kästen, Bildbeschreibung,
 *    Sortier-Kasten, „Übersetzen/Felder erkennen – Dokumente wählen“ und die ruhende Prüfen-Leiste stehen im Feld.
 *  3 Bedeutungssuche ohne Schalter (Private-Akte bedZeile/bedSuchen, Mein Rezeptbuch „Auch nach Bedeutung suchen“, derselbe
 *    sbkim-Kern): erst die Wortsuche; ist die Bedeutung aus, nach der Suche einmal „Auch nach Bedeutung suchen?“
 *    Einschalten/Später (kommt bei der nächsten Suche wieder, bis eingeschaltet). Danach unsichtbar; der Kern sucht bei jeder Suche
 *    mit und zeigt unter den Wort-Treffern, was die Wörter nicht fanden.
 *  4 Quellen von „Überall suchen“: die eigene Bibliothek immer, Tresorordner/Netz in den Einstellungen („Suchen auch in“);
 *    in der Suchzeile nur ein kleiner Hinweis-Chip, wenn mehr als eine Quelle aktiv ist.
 * Der Kern (upstream/) bleibt byte-gleich: alles hier ist Hülle – Knöpfe des Kerns werden angetippt, nicht nachgebaut.
 * Gemeinsame Bausteine (pro-ueberall.*, pro-bedienung.*) bleiben unverändert. */
(() => {
  'use strict';
  if (window.WPPBibliothek) return;
  const MERK = 'wpp_leiste_v1', SORT_AB = 'wpp_sort_ab_v1';
  const W = () => window.__wfpdf || null;
  const D = () => window.__wfpdf?.dlg || {};   // Dialoge des Kerns (exportDialog, sicherungDialog, toast …)
  const $ = id => document.getElementById(id);
  const idx = () => Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(String(document.documentElement.lang || 'de').slice(0, 2).toLowerCase()));
  const T = {
    demoAus: ['Demo verlassen: zurück zu den eigenen Dokumenten', 'Leave demo: back to your own documents', 'Выйти из демо: к своим документам', 'مغادرة العرض: العودة إلى مستنداتك'],
    feldTitel: ['Lange drücken und nach oben ziehen', 'Press and hold, then drag up', 'Нажмите, удерживайте и перетащите вверх', 'اضغط مطولًا ثم اسحب للأعلى'],
    schliessen: ['Schließen', 'Close', 'Закрыть', 'إغلاق'],
    mehrAuf: ['Weitere Funktionen', 'More functions', 'Другие функции', 'وظائف أخرى'],
    mehrZu: ['Weitere Funktionen zuklappen', 'Close more functions', 'Свернуть другие функции', 'إغلاق الوظائف الأخرى'],
    reset: ['Leiste zurücksetzen', 'Reset bar', 'Сбросить панель', 'إعادة ضبط الشريط'],
    inLeiste: ['„{t}“ liegt jetzt oben in der Leiste.', '“{t}” is now in the bar.', '«{t}» теперь на панели.', '«{t}» الآن في الشريط.'],
    imFeld: ['„{t}“ ist wieder im Feld.', '“{t}” is back in the panel.', '«{t}» снова в списке.', '«{t}» عاد إلى اللوحة.'],
    ueber: ['In der Leiste, passt gerade nicht hinein', 'In the bar, does not fit right now', 'На панели, сейчас не помещается', 'في الشريط، لا يتسع الآن'],
    zurBib: ['Zur Bibliothek', 'To the library', 'В библиотеку', 'إلى المكتبة'],
    sortieren: ['Sortieren', 'Sort', 'Сортировка', 'ترتيب'],
    richtung: ['Reihenfolge umdrehen', 'Reverse order', 'Обратный порядок', 'عكس الترتيب'],
    bedKurz: ['Auch nach Bedeutung?', 'By meaning too?', 'И по смыслу?', 'بالمعنى أيضًا؟'],
    sichKeine: ['Keine Sicherung', 'No backup yet', 'Нет копии', 'لا نسخة بعد'],
    sichAlt: ['Sicherung: {n} Tage alt', 'Backup {n} days old', 'Копии {n} дн.', 'عمر النسخة {n} يومًا'],
    bedZu: ['Deine Ablage „KI-Modelle“ ist gerade nicht erreichbar. Dort liegt vielleicht schon das Modell für die Suche nach Bedeutung.', 'Your storage place “KI-Modelle” cannot be reached right now. The model for searching by meaning may already be there.', 'Ваша папка «KI-Modelle» сейчас недоступна. Возможно, модель для поиска по смыслу уже лежит там.', 'لا يمكن الوصول إلى مجلدك «KI-Modelle» الآن. ربما يوجد فيه نموذج البحث بالمعنى بالفعل.'],
    bedZuNoch: ['Immer noch nicht erreichbar.', 'Still not reachable.', 'Всё ещё недоступна.', 'ما زال الوصول إليه غير ممكن.'],
    bedNachsehen: ['Nachsehen', 'Check again', 'Проверить', 'تحقّق'],
    bedNeu: ['Neu laden (135 MB)', 'Download again (135 MB)', 'Загрузить заново (135 МБ)', 'تنزيل من جديد (135 ميغابايت)'],
    bedFrage: ['Auch nach Bedeutung suchen?', 'Also search by meaning?', 'Искать и по смыслу?', 'البحث بالمعنى أيضًا؟'],
    bedBeispiel: ['Findet „Kündigung“, wenn du „Vertrag beenden“ eingibst.', 'Finds “termination” when you type “end contract”.', 'Найдёт «расторжение», если ввести «закончить договор».', 'يجد «إنهاء» عندما تكتب «إنهاء العقد».'],
    bedInfo: ['Dafür wird einmal ein Sprachmodell auf dieses Gerät geladen (rund 135 MB, vom Server family-projekt.de, sonst von Hugging Face). Deine Dokumente verlassen das Gerät nicht. Danach bleibt die Suche nach Bedeutung an, sucht bei jeder Suche mit und bezieht neue Dokumente von selbst ein.',
      'A language model is loaded onto this device once (about 135 MB, from the family-projekt.de server, otherwise from Hugging Face). Your documents never leave the device. After that, search by meaning stays on, joins every search and takes in new documents by itself.',
      'Для этого один раз загружается языковая модель (около 135 МБ, с сервера family-projekt.de, иначе с Hugging Face). Документы не покидают устройство. Потом поиск по смыслу остаётся включённым, работает при каждом поиске и сам учитывает новые документы.',
      'يُحمَّل نموذج لغوي مرة واحدة على هذا الجهاز (نحو 135 ميغابايت، من خادم family-projekt.de وإلا من Hugging Face). مستنداتك لا تغادر الجهاز. بعد ذلك يبقى البحث بالمعنى مفعّلًا ويشارك في كل بحث ويضم المستندات الجديدة تلقائيًا.'],
    einschaltenMb: ['Einschalten · 135 MB', 'Turn on · 135 MB', 'Включить · 135 МБ', 'تشغيل · 135 ميغابايت'],
    einschalten: ['Einschalten', 'Turn on', 'Включить', 'تشغيل'],
    spaeter: ['Später', 'Later', 'Позже', 'لاحقًا'],
    auch: ['auch {q}', 'also {q}', 'также {q}', 'أيضًا {q}'],
    tresorKurz: ['Tresor', 'vault', 'сейф', 'الخزنة'], netzKurz: ['Netz', 'network', 'сеть', 'الشبكة'],
    quellenTitel: ['Suchen auch in', 'Also search in', 'Искать также в', 'البحث أيضًا في'],
    quellenInfoWeb: ['Die eigene Bibliothek wird immer durchsucht. Netz: andere Arbeitsplätze im Mycel – nur, wenn du es hier einschaltest.',
      'Your own library is always searched. Network: other workplaces in the Mycel – only if you turn it on here.',
      'Своя библиотека просматривается всегда. Сеть: другие рабочие места в Мицелии – только если включить здесь.',
      'يُبحث دائمًا في مكتبتك. الشبكة: أماكن عمل أخرى في ميسيل – فقط إذا شغّلتها هنا.'],   // Web-Version (window.WPPWeb): kein Tresorordner
    quellenInfo: ['Die eigene Bibliothek wird immer durchsucht. Tresorordner: die Fächer der anderen Pro-Apps (nur bei offenem Tresor). Netz: andere Arbeitsplätze im Mycel – nur, wenn du es hier einschaltest.',
      'Your own library is always searched. Shared vault: the compartments of the other Pro apps (only while the vault is open). Network: other workplaces in the Mycel – only if you turn it on here.',
      'Собственная библиотека ищется всегда. Общий сейф: отделения других Pro-приложений (только при открытом сейфе). Сеть: другие рабочие места в Мицелии – только если включить здесь.',
      'تُبحث مكتبتك دائمًا. الخزنة المشتركة: أقسام تطبيقات Pro الأخرى (فقط عندما تكون الخزنة مفتوحة). الشبكة: أماكن عمل أخرى في ميسيل – فقط إذا شغّلتها هنا.'],
    quellenTresor: ['Tresorordner (alle Pro-Apps)', 'Shared vault (all Pro apps)', 'Общий сейф (все Pro-приложения)', 'الخزنة المشتركة (كل تطبيقات Pro)'],
    quellenNetz: ['Netz (andere Arbeitsplätze)', 'Network (other workplaces)', 'Сеть (другие рабочие места)', 'الشبكة (أماكن عمل أخرى)'],
    druckenWahl: ['Tippe auf das Dokument, das du drucken willst.', 'Tap the document you want to print.', 'Нажмите на документ, который хотите напечатать.', 'اضغط على المستند الذي تريد طباعته.'],
    kiBald: ['„Mit KI“ kommt in einer eigenen Stufe.', '“With AI” comes in a later step.', '«С ИИ» появится на следующем этапе.', '«مع الذكاء الاصطناعي» يأتي في مرحلة لاحقة.'],
    nichtsOffen: ['Alle Dokumente sind geprüft.', 'All documents are checked.', 'Все документы проверены.', 'تم فحص كل المستندات.'],
    keineDoks: ['Noch keine Dokumente.', 'No documents yet.', 'Документов пока нет.', 'لا توجد مستندات بعد.'],
    beschreibung: ['Mit Beschreibung', 'With description', 'С описанием', 'مع الوصف'],
    ordnerWahl: ['Ordner: {o} · {n} – Ordner wählen', 'Folder: {o} · {n} – choose folder', 'Папка: {o} · {n} – выбрать папку', 'المجلد: {o} · {n} – اختيار مجلد'],
    ordnerSuchen: ['Ordner suchen', 'Search folders', 'Искать папку', 'بحث في المجلدات'],
    ordnerMehr: ['Ordner „{o}“: umbenennen, löschen', 'Folder “{o}”: rename, delete', 'Папка «{o}»: переименовать, удалить', 'المجلد «{o}»: إعادة تسمية، حذف'],
    ordnerUmbenennen: ['Umbenennen', 'Rename', 'Переименовать', 'إعادة التسمية'],
    ordnerAusgeben: ['Ordner ausgeben', 'Export folder', 'Выгрузить папку', 'تصدير المجلد'],
    ordnerLoeschen: ['Löschen', 'Delete', 'Удалить', 'حذف'],
    ordnerZu: ['Ordnerliste schließen', 'Close folder list', 'Закрыть список папок', 'إغلاق قائمة المجلدات'],
  };
  const t = (k, o = {}) => String((T[k] || [k])[idx()] ?? T[k][0]).replace(/\{(\w+)\}/g, (_, n) => o[n] ?? '');
  /* Zeichen (Strichgrafiken aus Klaus' Entwurf, 24er Raster). */
  const P = {
    pdf: 'M14 3H6v18h12V7zM14 3v4h4M12 11v6M9 14h6', scan: 'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M4 12h16',
    foto: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', stapel: 'M5 9l7-4 7 4-7 4zM5 13l7 4 7-4M5 17l7 4 7-4',
    ocr: 'M4 7V4h3M17 4h3v3M20 17v3h-3M7 20H4v-3M8 9h8M8 12h8M8 15h5', ordner: 'M3 6h6l2 2h10v11H3zM12 11v5M9.5 13.5h5',
    ueb: 'M4 5h8M8 3v2M6 5c0 4 3 7 6 8M10 5c0 3-3 7-6 8M13 21l4-9 4 9M14.5 18h5', ueimport: 'M4 5h8M8 3v2M6 5c0 4 3 7 6 8M10 5c0 3-3 7-6 8M17 11v8M14 16l3 3 3-3',
    netz: 'M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M5 5l5 5M19 5l-5 5M5 19l5-5M19 19l-5-5', pruefen: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4',
    siegel: 'M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM8.5 14l-1.5 7 5-3 5 3-1.5-7', aktiv: 'M3 12h4l2-6 4 12 2-6h6', ki: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
    bilder: 'M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M15 9h.01', felder: 'M4 6h7v5H4zM13 6h7v5h-7zM4 13h16v5H4z', drucken: 'M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z', zusammen: 'M4 4h7v7H4zM13 13h7v7h-7zM11 7h4a2 2 0 0 1 2 2v4',
    tresor: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3', sichern: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 14h8v6H8z',
    sprache: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', schrift: 'M4 19l5-14 5 14M6 14h6M15 19l3-8 3 8M16 16h4',
    hilfe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01', video: 'M4 6h12v12H4zM16 10l5-3v10l-5-3',
    neu: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7', install: 'M12 3v12M7 10l5 5 5-5M5 21h14',
    demo: 'M9 3h6M10 3v6l-5.5 9.2A1.9 1.9 0 0 0 6.1 21h11.8a1.9 1.9 0 0 0 1.6-2.8L14 9V3M7.2 15h9.6',
    einst: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-1-3-2 .5-1.5-1.5.5-2-3-1-1 2h-2l-1-2-3 1 .5 2L6 8.5 4 8l-1 3 2 1v2l-2 1 1 3 2-.5 1.5 1.5-.5 2 3 1 1-2h2l1 2 3-1-.5-2 1.5-1.5 2 .5 1-3-2-1z',
    hoch: 'M6 15l6-6 6 6', sort: 'M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4', ab: 'M12 5v14M6 13l6 6 6-6', auf: 'M12 19V5M6 11l6-6 6 6'
  };
  const SVG = 'http://www.w3.org/2000/svg';
  function zeichen(d, breite = 1.7) {
    const s = document.createElementNS(SVG, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', String(breite)); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', d); s.append(p); return s;
  }
  /* Nur ändern, was sich ändert: jede Änderung weckt die Beobachter (auch die des OCR-Knopfs) – sonst liefen sie im Kreis. */
  const attr = (e, a, v) => { if (e && e.getAttribute(a) !== String(v)) e.setAttribute(a, String(v)); };
  const neuWenn = (e, schluessel, bauen) => { if (e && e.dataset.wppStand !== schluessel) { e.dataset.wppStand = schluessel; bauen(); } };
  const el = (tag, klasse, text) => { const n = document.createElement(tag); if (klasse) n.className = klasse; if (text != null) n.textContent = text; return n; };
  const klick = e => { if (e) { e.click(); return true; } return false; };
  const toast = text => { try { (D().toast || W()?.toast)?.(text); } catch { /* still */ } };
  const sichtbar = e => !!e && !e.hidden && getComputedStyle(e).display !== 'none';
  const nativ = () => !!window.Capacitor?.isNativePlatform?.();
  const imEditor = () => !!$('sc-ed')?.classList.contains('on');
  /* Warten, bis ein Element auftaucht (Fenster des Kerns, Scanner), höchstens frist ms. */
  function warten(sel, frist = 3000) {
    return new Promise(r => { const ende = Date.now() + frist; const blick = () => { const e = document.querySelector(sel); if (e || Date.now() > ende) r(e || null); else setTimeout(blick, 60); }; blick(); });
  }

  /* ---------- Bereiche, die eine Kachel in der Bibliothek sichtbar macht (statt sie nachzubauen) ---------- */
  const zeig = { bilder: false, pruefen: false, aktiv: false, schrift: false };
  function zeigSetzen(was, an) {
    zeig[was] = !!an;
    document.documentElement.classList.toggle('wpp-zeig-' + was, !!an);
    zeichneFeld(); bereicheAbgleichen();
  }

  /* ---------- Alle Kacheln: Wort unter dem Zeichen, Name sagt, was passiert ---------- */
  const NAME = {
    pdf: [['PDF/Bild', 'PDF/Image', 'PDF/фото', 'PDF/صورة'], ['PDF oder Bild einlesen', 'Import PDF or image', 'Загрузить PDF или изображение', 'استيراد PDF أو صورة']],
    scan: [['Scannen', 'Scan', 'Скан', 'مسح'], ['Scannen: Foto zu PDF', 'Scan: photo to PDF', 'Сканировать: фото в PDF', 'مسح: صورة إلى PDF']],
    foto: [['Foto', 'Photo', 'Фото', 'صورة'], ['Mit der Kamera fotografieren', 'Take a photo with the camera', 'Сфотографировать камерой', 'التقاط صورة بالكاميرا']],
    stapel: [['Stapel', 'Stack', 'Стопка', 'رزمة'], ['Stapel prüfen', 'Check stacks', 'Проверить стопку', 'فحص الرزمة']],
    ocr: [['OCR', 'OCR', 'OCR', 'OCR'], ['Texterkennung ein- oder ausschalten', 'Turn text recognition on or off', 'Включить или выключить распознавание', 'تشغيل أو إيقاف التعرف على النص']],
    ordner: [['Ordner', 'Folder', 'Папка', 'مجلد'], ['Ganzen Ordner einlesen', 'Import a whole folder', 'Загрузить всю папку', 'استيراد مجلد كامل']],
    ueimport: [['Neu übersetzen', 'Translate new', 'Перевести новое', 'ترجمة جديد'], ['Importieren zum Übersetzen', 'Import to translate', 'Загрузить для перевода', 'استيراد للترجمة']],
    ueb: [['Übersetzen', 'Translate', 'Перевести', 'ترجمة'], ['Dokumente zum Übersetzen wählen', 'Choose documents to translate', 'Выбрать документы для перевода', 'اختيار مستندات للترجمة']],
    netz: [['Mycel', 'Mycel', 'Мицелий', 'ميسيل'], ['Mycel öffnen: andere Arbeitsplätze', 'Open Mycel: other workplaces', 'Открыть Мицелий: другие рабочие места', 'فتح ميسيل: أماكن عمل أخرى']],
    pruefen: [['Prüfen', 'Check', 'Проверка', 'فحص'], ['Prüfen und Einordnen zeigen', 'Show checking and sorting', 'Показать проверку и упорядочивание', 'إظهار الفحص والترتيب']],
    siegel: [['Siegel', 'Seal', 'Печать', 'ختم'], ['Siegel öffnen', 'Open seal', 'Открыть печать', 'فتح الختم']],
    aktiv: [['Aktivität', 'Activity', 'Активность', 'النشاط'], ['Aktivität des Knotens zeigen', 'Show node activity', 'Показать активность узла', 'إظهار نشاط العقدة']],
    ki: [['Mit KI ✦', 'With AI ✦', 'С ИИ ✦', 'مع الذكاء ✦'], ['Copilot ✦: fragen, zusammenfassen, Antwort entwerfen, einordnen', 'Copilot ✦: ask, summarise, draft a reply, sort', 'Копилот ✦: спросить, кратко изложить, составить ответ, разложить', 'المساعد ✦: اسأل، لخّص، اكتب ردًا، رتّب']],
    bilder: [['Bilder', 'Images', 'Фото', 'صور'], ['Bildbeschreibung und Fotos beschreiben lassen zeigen', 'Show image description and describe photos', 'Показать описание изображений', 'إظهار وصف الصور']],
    felder: [['Felder', 'Fields', 'Поля', 'حقول'], ['Felder erkennen: Dokumente wählen', 'Detect fields: choose documents', 'Распознать поля: выбрать документы', 'التعرف على الحقول: اختيار المستندات']],
    drucken: [['Drucken', 'Print', 'Печать', 'طباعة'], ['Dokument drucken', 'Print a document', 'Напечатать документ', 'طباعة مستند']],
    zusammen: [['Zusammen', 'Merge', 'Объединить', 'دمج'], ['Dokumente zu einem PDF zusammenführen', 'Merge documents into one PDF', 'Объединить документы в один PDF', 'دمج المستندات في PDF واحد']],
    tresor: [['Tresor', 'Vault', 'Сейф', 'الخزنة'], ['Tresor und Ablage öffnen', 'Open vault and storage', 'Открыть сейф и хранилище', 'فتح الخزنة والتخزين']],
    sichern: [['Sichern', 'Back up', 'Резерв', 'نسخ'], ['Bibliothek sichern und zurückholen', 'Back up and restore the library', 'Резервная копия библиотеки', 'نسخ المكتبة واستعادتها']],
    sprache: [['Sprache', 'Language', 'Язык', 'اللغة'], ['Sprache der App wählen', 'Choose the app language', 'Выбрать язык приложения', 'اختيار لغة التطبيق']],
    schrift: [['A··A', 'A··A', 'A··A', 'A··A'], ['Schriftgröße ändern', 'Change text size', 'Изменить размер шрифта', 'تغيير حجم الخط']],
    hilfe: [['Hilfe', 'Help', 'Помощь', 'مساعدة'], ['Hilfe öffnen', 'Open help', 'Открыть помощь', 'فتح المساعدة']],
    video: [['Video', 'Video', 'Видео', 'فيديو'], ['Erklärvideo abspielen', 'Play the explainer video', 'Показать видео', 'تشغيل فيديو الشرح']],
    neu: [['Neu laden', 'Reload', 'Обновить', 'تحديث'], ['Neueste Fassung laden – deine Dokumente bleiben', 'Load the newest version – your documents stay', 'Загрузить новую версию – документы останутся', 'تحميل أحدث إصدار – تبقى مستنداتك']],
    install: [['Installieren', 'Install', 'Установить', 'تثبيت'], ['Als App auf dieses Gerät legen', 'Install as an app on this device', 'Установить как приложение', 'تثبيت كتطبيق على هذا الجهاز']],
    demo: [['Demo', 'Demo', 'Демо', 'عرض'], ['Demo öffnen: erfundene Dokumente ausprobieren', 'Open demo: try made-up documents', 'Открыть демо: выдуманные документы', 'فتح العرض: مستندات مختلَقة']],
    einst: [['Einstellungen', 'Settings', 'Настройки', 'الإعدادات'], ['Einstellungen öffnen', 'Open settings', 'Открыть настройки', 'فتح الإعدادات']]
  };
  /* Kurze Beschreibung je Funktion (Klaus 21.12.2026: „wo möglich eine kurze Beschreibung“), höchstens 30 Zeichen.
     Steht als title/aria-description an jeder Kachel und im Feld in der Form „Mit Beschreibung“ als zweite Zeile. */
  const BESCHR = {
    pdf: ['Datei aus dem Ordner einlesen', 'Import a file from a folder', 'Загрузить файл из папки', 'استيراد ملف من مجلد'],
    scan: ['Blatt fotografieren → PDF', 'Photograph a page → PDF', 'Сфотографировать лист → PDF', 'تصوير ورقة ← PDF'],
    foto: ['Kamera direkt öffnen', 'Open the camera directly', 'Сразу открыть камеру', 'فتح الكاميرا مباشرة'],
    stapel: ['Scan-Stapel trennen, ablegen', 'Split and file scan stacks', 'Разделить и разложить скан', 'فصل رزم المسح وحفظها'],
    ocr: ['Text in Scans erkennen', 'Recognise text in scans', 'Распознать текст в сканах', 'التعرف على النص في المسح'],
    ordner: ['Alle Dateien eines Ordners', 'All files of a folder', 'Все файлы папки', 'كل ملفات مجلد'],
    ueimport: ['Neue Datei übersetzen', 'Translate a new file', 'Перевести новый файл', 'ترجمة ملف جديد'],
    ueb: ['Dokumente übersetzen', 'Translate documents', 'Перевести документы', 'ترجمة المستندات'],
    netz: ['Mycel – andere Arbeitsplätze', 'Mycel – other workplaces', 'Мицелий – другие места', 'ميسيل – أماكن عمل أخرى'],
    pruefen: ['Dokumente prüfen, einordnen', 'Check and sort documents', 'Проверить, упорядочить', 'فحص المستندات وترتيبها'],
    siegel: ['Siegel – Echtheit des Knotens', 'Seal – this node’s identity', 'Печать – подлинность узла', 'الختم – هوية العقدة'],
    aktiv: ['Lampen: lebt, Verkehr, fremd', 'Lamps: alive, traffic, foreign', 'Лампы: жив, трафик, чужое', 'المصابيح: حي، حركة، غريب'],
    ki: ['Kommt in einer eigenen Stufe', 'Comes in a later step', 'Появится позже', 'يأتي لاحقًا'],
    bilder: ['Bilder – Fotos beschreiben', 'Images – describe photos', 'Описать фотографии', 'وصف الصور'],
    felder: ['Formularfelder erkennen', 'Detect form fields', 'Распознать поля формы', 'التعرف على حقول النموذج'],
    drucken: ['Dokument wählen, drucken', 'Choose a document, print', 'Выбрать документ, печать', 'اختيار مستند وطباعته'],
    zusammen: ['Mehrere PDFs zu einem', 'Several PDFs into one', 'Несколько PDF в один', 'عدة ملفات PDF في واحد'],
    tresor: ['Tresor und Ablage', 'Vault and storage', 'Сейф и хранилище', 'الخزنة والتخزين'],
    sichern: ['Sichern und zurückholen', 'Back up and restore', 'Сохранить и восстановить', 'نسخ واستعادة'],
    sprache: ['Sprache der App', 'App language', 'Язык приложения', 'لغة التطبيق'],
    schrift: ['Schrift größer oder kleiner', 'Larger or smaller text', 'Крупнее или мельче', 'خط أكبر أو أصغر'],
    hilfe: ['So geht es', 'How it works', 'Как это работает', 'طريقة الاستخدام'],
    video: ['Erklärvideo ansehen', 'Watch the explainer video', 'Посмотреть видео', 'مشاهدة فيديو الشرح'],
    neu: ['Neueste Fassung laden', 'Load the newest version', 'Загрузить новую версию', 'تحميل أحدث إصدار'],
    install: ['Als App installieren', 'Install as an app', 'Установить как приложение', 'التثبيت كتطبيق'],
    demo: ['Erfundene Dokumente, getrennt', 'Made-up documents, separate', 'Выдуманные документы, отдельно', 'مستندات مختلَقة، منفصلة'],
    einst: ['Alle Einstellungen', 'All settings', 'Все настройки', 'كل الإعدادات']
  };
  const beschr = a => (BESCHR[a] || [''])[idx()] || BESCHR[a]?.[0] || '';
  const MIT_BESCHR = 'wpp_feld_beschreibung_v1';
  const mitBeschr = () => { try { return localStorage.getItem(MIT_BESCHR) === '1'; } catch { return false; } };
  const WERK = ['pdf', 'scan', 'foto', 'stapel', 'ocr'];
  const MEHR = ['ordner', 'ueimport', 'netz', 'pruefen', 'siegel', 'aktiv', 'ki', 'bilder', 'felder', 'ueb', 'zusammen', 'drucken', 'tresor', 'sichern', 'sprache', 'schrift', 'hilfe', 'video', 'neu', 'install', 'demo', 'einst'];
  const ALLE = [...WERK, ...MEHR];
  const wort = a => a === 'sprache' ? t('spracheW') : NAME[a][0][idx()];
  T.spracheW = ['Sprache {l}', 'Language {l}', 'Язык {l}', 'اللغة {l}'].map(s => s); // {l} = Kürzel der App-Sprache
  const name = a => NAME[a][1][idx()];
  const spracheKurz = () => ($('btnSprache')?.textContent || '').trim().slice(0, 3);
  /* Zählerpunkte: offene Prüfungen/Einordnungen, Lampen des Knotens. */
  function offenZahl() {
    const w = W(); if (!w) return 0;
    try { const p = (w.S.docs || []).filter(d => !d.pruefung || d.pruefung.art === 'text' || d.pruefung.ueberholt).length; const e = ['bereit', 'ordnet'].includes(w.bedeutung.BED.zustand) && w.EINST.bedAngehalten ? w.bedeutung.offeneEinordnen().length : 0;   // nur wenn es angehalten ist, muss jemand etwas tun; sonst ordnet es sich von selbst ein
      return p + e; } catch { return 0; }
  }
  const lampe = id => { const l = $(id); return !l ? '' : l.classList.contains('bad') ? 'bad' : l.classList.contains('warn') ? 'warn' : l.classList.contains('on') ? 'on' : ''; };
  const KNOPF = {
    pdf: { tun: () => klick($('inDatei')), farbe: 'rot' },
    scan: { tun: () => klick($('btnScan')) },
    foto: { tun: async () => { if (!klick($('btnScan'))) return; const k = await warten('[data-in-kamera]', 4000); if (k) k.click(); } },
    stapel: { tun: () => klick($('btnStapel')), da: () => !!$('btnStapel') },
    ocr: { tun: () => klick($('wppOcrKnopf')), da: () => !!$('wppOcrKnopf') },
    ordner: { tun: () => klick($('inOrdner')) },
    ueimport: { tun: () => klick($('btnUebersetzen')) },
    ueb: { tun: () => { if (!klick(document.querySelector('#ordnerAktionen [data-ueb]'))) toast(t('keineDoks')); } },
    felder: { tun: () => { if (!klick(document.querySelector('#ordnerAktionen [data-erk]'))) toast(t('keineDoks')); } },
    netz: { tun: () => { try { if (window.SbkimRendezvousUI?.show) { window.SbkimRendezvousUI.show(); return; } } catch { /* fail-soft */ } klick(document.querySelector('[data-sbkim-mycel-platz] button, [data-sbkim-mycel-platz] [role=button]')); },
      da: () => !window.WFPDemo?.aktiv && !!(window.SbkimRendezvousUI?.show || document.querySelector('[data-sbkim-mycel-platz] button')), punkt: () => lampe('lamp-traffic') === 'on' ? 'gruen' : '' },
    pruefen: { tun: () => { if (!zeig.pruefen && !offenZahl() && !sichtbar($('pruefAlle'))) { toast(t('nichtsOffen')); return; } zeigSetzen('pruefen', !zeig.pruefen); }, bereich: 'pruefen',
      punkt: () => offenZahl() ? 'orange' : '', zahl: () => offenZahl() },
    siegel: { tun: () => klick(document.querySelector('#siegel-platz button, #siegel-platz [role=button], #siegel-platz img, #siegel-platz > *')), da: () => !!$('siegel-platz')?.firstElementChild, punkt: () => lampe('lamp-alive') === 'on' ? 'gruen' : '' },
    aktiv: { tun: () => zeigSetzen('aktiv', !zeig.aktiv), bereich: 'aktiv', bleibt: true, lampen: true },
    // „Mit KI ✦“ öffnet den Copilot (WPP-B4, native/pro-copilot.js); gewählte Dokumente der Bibliothek sind dann der Umfang („Mehrere“).
    ki: { tun: () => { const w = window.__wfpdf, sel = w && w.dlg && w.dlg.WAHL; if (!window.WPPCopilot) { toast(t('kiBald')); return; } window.WPPCopilot.auf(sel && sel.size ? { docIds: [...sel] } : {}); },
      get aus() { return !window.WPPCopilot; } },
    bilder: { tun: () => zeigSetzen('bilder', !zeig.bilder), bereich: 'bilder', da: () => !!$('bildZeilen') },
    drucken: { tun: () => drucken() },
    // Zusammenführen (Dokumentansicht, native-dokument.js): gewählte Karten → Container; sonst Auswahl aus der Bibliothek
    zusammen: { tun: () => window.WPPDokument?.zusammenWaehlen?.(), da: () => typeof window.WPPDokument?.zusammenWaehlen === 'function' },
    tresor: { tun: async () => { if (!klick($('btnEinst'))) return; const k = await warten('#stNativeVault'); if (k) k.click(); }, da: () => nativ() && !!window.Capacitor?.Plugins?.WorkflowVault && !window.WFPDemo?.aktiv },
    sichern: { tun: () => { D().sicherungDialog?.(); }, da: () => typeof D().sicherungDialog === 'function' && !window.WFPDemo?.aktiv },
    sprache: { tun: () => klick($('btnSprache')), da: () => !!$('btnSprache') },
    schrift: { tun: () => { zeigSetzen('schrift', !zeig.schrift); if (zeig.schrift) setTimeout(() => { const k = document.querySelector('#wppFeldSchrift [data-pro-schrift-knopf]'); if (k && k.getAttribute('aria-expanded') !== 'true') k.click(); }, 0); },
      bereich: 'schrift', bleibt: true, da: () => !!document.querySelector('.pro-schrift') },
    hilfe: { tun: () => klick($('btnHilfe')), da: () => !!$('btnHilfe') },
    video: { tun: () => klick($('btnVideo')), da: () => !!$('btnVideo') },
    neu: { tun: () => klick($('btnNeu')), da: () => !!$('btnNeu') && !$('btnNeu').hidden && !nativ() },
    install: { tun: () => klick($('btnInstall')), da: () => { const b = $('btnInstall'); return !!b && !b.hidden && b.style.display !== 'none' && !nativ(); } },
    // Demo-Modus (native-demo.js): ein Tipp schaltet sofort um (Neuladen); Zurücksetzen steht in den Einstellungen.
    demo: { tun: () => { const d = window.WFPDemo; if (d) void (d.aktiv ? d.verlassen() : d.oeffnen()); }, da: () => !!window.WFPDemo },
    einst: { tun: () => klick($('btnEinst')), da: () => !!$('btnEinst') }
  };
  const da = a => { const k = KNOPF[a]; try { return !k.da || k.da(); } catch { return false; } };

  /* ---------- Leiste (Private-Akte leisteReihe/leisteSetzen/leisteAnheften/leisteLoesen, Schlüssel je Gerät) ---------- */
  const lesen = () => { try { const v = JSON.parse(localStorage.getItem(MERK) || 'null'); return v && Array.isArray(v.reihe) ? v : null; } catch { return null; } };
  function reihe() { const v = lesen(); return v ? [...new Set(v.reihe.filter(a => ALLE.includes(a)))] : WERK.slice(); }
  const eigen = () => !!lesen();
  function leisteSetzen(r) { r = [...new Set(r.filter(a => ALLE.includes(a)))]; try { localStorage.setItem(MERK, JSON.stringify({ reihe: r })); } catch { /* gilt dann nur jetzt */ } neuZeichnen(); }
  function leisteAnheften(a, vor, nachher) {
    if (!ALLE.includes(a)) return; const r = reihe().filter(x => x !== a); let i = vor ? r.indexOf(vor) : -1; if (i >= 0 && nachher) i++;
    const neu = !reihe().includes(a); if (i >= 0) r.splice(i, 0, a); else r.push(a); leisteSetzen(r); if (neu) toast(t('inLeiste', { t: name(a) }));
  }
  function leisteLoesen(a) { if (!reihe().includes(a)) return; leisteSetzen(reihe().filter(x => x !== a)); toast(t('imFeld', { t: name(a) })); }
  function leisteZurueck() { try { localStorage.removeItem(MERK); } catch { /* still */ } neuZeichnen(); }
  const schmal = () => window.matchMedia('(max-width: 600px)').matches;
  const ueber = new Set();   // in der Leiste, aber gerade nicht zu sehen – steht vorn im Feld

  /* ---------- Kopf ---------- */
  let marke = null, leiste = null, mehr = null, feld = null;
  function kachel(a, ort) {
    const k = KNOPF[a], b = el('button', 'wpp-k' + (k.farbe ? ' wpp-k-' + k.farbe : '') + (k.aus ? ' wpp-k-aus' : ''));
    b.type = 'button'; b.dataset.wppK = a; b.dataset.zieh = a; b.dataset.keinUe = '';
    b.setAttribute('aria-label', name(a)); b.title = name(a) + ' – ' + beschr(a); b.setAttribute('aria-description', beschr(a));
    if (k.aus) b.setAttribute('aria-disabled', 'true');
    if (k.bereich) b.setAttribute('aria-pressed', String(!!zeig[k.bereich]));
    if (a === 'demo' && window.WFPDemo?.aktiv) { b.setAttribute('aria-pressed', 'true'); b.setAttribute('aria-label', t('demoAus')); b.title = t('demoAus'); }
    if (ort === 'feld' && reihe().includes(a)) b.dataset.inLeiste = '1';
    if (a === 'ocr') { const o = $('wppOcrKnopf'); b.setAttribute('aria-pressed', o?.getAttribute('aria-pressed') || 'true'); if (o) { b.setAttribute('aria-label', o.getAttribute('aria-label') || name(a)); b.title = o.title || name(a); } }
    b.append(zeichen(P[a]));
    if (k.lampen) { const l = el('span', 'wpp-k-lampen'); l.setAttribute('aria-hidden', 'true'); for (const id of ['lamp-alive', 'lamp-traffic', 'lamp-fremd']) { const i = el('i'); i.dataset.lampe = lampe(id); l.append(i); } b.append(l); }
    b.append(el('span', 'wpp-k-wort', a === 'sprache' ? t('spracheW', { l: spracheKurz() }).trim() : wort(a)));
    if (ort === 'feld') b.append(el('span', 'wpp-k-beschr', beschr(a)));
    if (a === 'ocr') { const l = el('span', 'wpp-k-lampe'); l.setAttribute('aria-hidden', 'true'); b.append(l); }
    if (k.punkt) { const p = k.punkt(); if (p) { const s = el('span', 'wpp-k-punkt', k.zahl ? String(Math.min(99, k.zahl())) : ''); s.dataset.farbe = p; s.setAttribute('aria-hidden', 'true'); b.append(s); } }
    b.addEventListener('click', ev => { if (k.aus) { ev.preventDefault(); toast(t('kiBald')); return; } tun(a); });
    return b;
  }
  function tun(a) {
    const k = KNOPF[a]; if (!k || k.aus) return;
    if (!k.bleibt && a !== 'ocr') feldZu();
    try { const r = k.tun(); if (r && r.catch) r.catch(() => {}); } catch { /* fail-soft */ }
  }
  /* Der OCR-Knopf selbst steht als Kachel in der Leiste (native-ocr.js setzt ihn in #wppOcrPlatz, Verhalten unverändert). */
  function ocrKachel() {
    const h = el('span', 'wpp-k wpp-k-ocr'); h.dataset.wppK = 'ocr'; h.dataset.zieh = 'ocr';
    h.addEventListener('click', ev => { if (ev.target === h || ev.target.id === 'wppOcrPlatz') klick($('wppOcrKnopf')); });   // der Rand der Tippfläche
    const p = el('span'); p.id = 'wppOcrPlatz'; h.append(p);
    ocrAnpassen(p);
    return h;
  }
  function ocrAnpassen(p = $('wppOcrPlatz')) {
    const slot = $('wppOcr'); if (p && slot && slot.parentElement !== p) p.append(slot);
    const knopf = $('wppOcrKnopf'); if (knopf && !knopf.querySelector('.wpp-ocr-zeichen')) { const z = zeichen(P.ocr); z.classList.add('wpp-ocr-zeichen'); knopf.prepend(z); }
  }
  function kopfBauen() {
    const kopf = document.querySelector('header.kopf'); if (!kopf) return false;
    if (!marke) {
      marke = el('div', 'wpp-marke'); marke.id = 'wppMarke'; marke.dataset.keinUe = '';
      const n = el('button', 'wpp-marke-name'); n.type = 'button'; n.id = 'wppMarkeName';
      n.innerHTML = 'Work<span class="wpp-rot">flow</span> <small>Pro</small>';
      n.addEventListener('click', () => { feldZu(); klick($('flohKnopf')); });
      const z = el('div', 'wpp-marke-zeile'); z.id = 'wppMarkeZeile';
      marke.append(n, z); kopf.prepend(marke);
      leiste = el('div', 'wpp-leiste'); leiste.id = 'wppLeiste'; leiste.dataset.ziehGruppe = 'leiste'; leiste.dataset.keinUe = '';
      leiste.setAttribute('role', 'toolbar');
      mehr = el('button', 'wpp-mehr'); mehr.type = 'button'; mehr.id = 'wppMehr'; mehr.dataset.keinUe = ''; mehr.setAttribute('aria-haspopup', 'dialog'); mehr.setAttribute('aria-expanded', 'false');
      mehr.append(zeichen(P.hoch, 2.2));
      mehr.addEventListener('click', ev => { ev.stopPropagation(); feld && !feld.hidden ? feldZu() : feldAuf(); });
      kopf.append(leiste, mehr);
      document.documentElement.classList.add('wpp-neu');
    }
    // Version (native-kopf.js) und Update-Fähnchen (native-updates.js) wandern unter den Namen.
    const v = $('wppKopfVersion'), z = $('wppMarkeZeile');
    if (v && v.parentElement !== z) { z.append(v); const f = $('wppUpdateFahne'); if (f) v.after(f); }
    const f = $('wppUpdateFahne'); if (f && v && v.nextElementSibling !== f) v.after(f);
    return true;
  }
  /* Was die Kacheln zeigen (Punkte, Lampen, Zustand von OCR, Sprache): ändert es sich, wird neu gezeichnet. */
  const stand = () => JSON.stringify([offenZahl(), lampe('lamp-alive'), lampe('lamp-traffic'), lampe('lamp-fremd'), $('wppOcrKnopf')?.getAttribute('aria-pressed'), $('wppOcrKnopf')?.getAttribute('aria-label'), zeig, spracheKurz(), schmal()]);
  function leisteZeichnen() {
    if (!leiste) return;
    leiste.dataset.stand = stand();
    const r = reihe().filter(da);
    leiste.replaceChildren(...r.map(a => a === 'ocr' ? ocrKachel() : kachel(a, 'leiste')));
    mehr.setAttribute('aria-label', feld && !feld.hidden ? t('mehrZu') : t('mehrAuf')); mehr.title = mehr.getAttribute('aria-label');
    passen();
  }
  /* Passt die Leiste nicht, stehen die hinteren Kacheln wieder im Feld (nichts geht verloren). Handy: höchstens drei; „OCR“
     bleibt dabei zu sehen (seine Lampe zeigt den Zustand – Klaus' Entwurf „Handy 360“). */
  function passen() {
    if (!leiste) return;
    ueber.clear();
    const kids = [...leiste.children]; kids.forEach(k => { k.hidden = false; });
    const nimm = liste => { for (const k of kids) { const weg = !liste.includes(k); k.hidden = weg; if (weg) ueber.add(k.dataset.wppK); } };
    const ids = kids.map(k => k.dataset.wppK);
    if (schmal() && ids.length > 3) {
      let s = ids.slice(0, 3); if (ids.includes('ocr') && !s.includes('ocr')) s = [...ids.filter(a => a !== 'ocr').slice(0, 2), 'ocr'].sort((x, y) => ids.indexOf(x) - ids.indexOf(y));
      nimm(kids.filter(k => s.includes(k.dataset.wppK)));
    }
    const kopf = document.querySelector('header.kopf');
    // Sehr schmal (Klapphandy außen, 280 px): auch der Name „Workflow“ darf nicht unter der ersten Kachel liegen – dann tritt eine Kachel ins Feld zurück
    const nameUnter = () => { const n = $('wppMarkeName'); if (!n || !n.offsetWidth) return false; const g = document.createRange(); g.selectNodeContents(n); const a = g.getBoundingClientRect(), b = leiste.getBoundingClientRect(); return a.right > b.left + 1 && a.left < b.right - 1; };
    const zuBreit = () => (nameUnter() && kids.filter(k => !k.hidden).length > 2) || kopf.scrollWidth > kopf.clientWidth + 1 || (mehr.getBoundingClientRect().right > innerWidth + 1);
    for (const k of [...kids].reverse()) {
      if (!zuBreit()) break;
      if (k.hidden || (k.dataset.wppK === 'ocr' && kids.filter(x => !x.hidden).length > 1)) continue;
      k.hidden = true; ueber.add(k.dataset.wppK);
    }
    mehr.classList.toggle('wpp-hat-ueber', ueber.size > 0);
    if (feld && !feld.hidden) zeichneFeld();
  }

  /* ---------- Feld „Lange drücken und nach oben ziehen“ (Private-Akte fMehr) ---------- */
  let feldBereiche = null;
  function feldBauen() {
    if (feld) return;
    feld = el('div', 'wpp-feld'); feld.id = 'wppFeld'; feld.hidden = true; feld.dataset.keinUe = ''; feld.setAttribute('role', 'dialog');
    document.body.append(feld);
    document.addEventListener('pointerdown', ev => { if (!feld.hidden && !feld.contains(ev.target) && !mehr.contains(ev.target) && !leiste.contains(ev.target) && !zug) feldZuSpaeter = true; }, true);
    document.addEventListener('click', ev => { if (feldZuSpaeter) { feldZuSpaeter = false; if (!feld.contains(ev.target) && !leiste.contains(ev.target) && !mehr.contains(ev.target)) feldZu(); } }, true);
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !feld.hidden) { feldZu(); mehr.focus(); } });
    const nav = window.WFPNativeNavigation;
    if (nav && typeof nav.back === 'function' && !nav.__wppFeld) { const alt = nav.back.bind(nav); nav.back = () => { if (feld && !feld.hidden) { feldZu(); return true; } return alt(); }; nav.__wppFeld = true; }
  }
  let feldZuSpaeter = false;
  function zeichneFeld() {
    if (!feld || feld.hidden) return;
    retten();
    feld.setAttribute('aria-label', t('mehrAuf'));
    const kopf = el('div', 'wpp-feld-kopf'), titel = el('span', 'wpp-feld-titel', t('feldTitel'));
    const zu = el('button', 'wpp-feld-zu', '×'); zu.type = 'button'; zu.setAttribute('aria-label', t('schliessen')); zu.title = t('schliessen'); zu.addEventListener('click', () => { feldZu(); mehr.focus(); });
    // „Mit Beschreibung“ (Klaus 21.12.2026): Kacheln werden Zeilen (Zeichen, Wort, kurze Zeile); gemerkt je Gerät.
    const sw = el('label', 'wpp-feld-schalter'), cb = el('input'); cb.type = 'checkbox'; cb.id = 'wppFeldBeschreibung'; cb.checked = mitBeschr();
    cb.addEventListener('change', () => { try { localStorage.setItem(MIT_BESCHR, cb.checked ? '1' : '0'); } catch { /* gilt nur jetzt */ } zeichneFeld(); document.getElementById('wppFeldBeschreibung')?.focus(); });
    sw.append(cb, el('span', null, t('beschreibung')));
    kopf.append(titel, sw, zu);
    feld.classList.toggle('wpp-mit-beschreibung', mitBeschr());
    const r = reihe(), uberListe = r.filter(a => ueber.has(a) && da(a)), rest = ALLE.filter(a => !r.includes(a) && da(a));
    const teile = [kopf];
    if (uberListe.length) { const g = el('div', 'wpp-feld-raster wpp-feld-ueber'); g.dataset.ziehGruppe = 'feld'; g.title = t('ueber'); g.append(...uberListe.map(a => kachel(a, 'feld'))); teile.push(g); }
    const g = el('div', 'wpp-feld-raster'); g.dataset.ziehGruppe = 'feld'; g.append(...rest.map(a => kachel(a, 'feld'))); teile.push(g);
    feldBereiche = el('div', 'wpp-feld-bereiche'); teile.push(feldBereiche);
    if (eigen()) { const z = el('button', 'wpp-feld-reset', t('reset')); z.type = 'button'; z.id = 'wppLeisteZurueck'; z.addEventListener('click', () => { leisteZurueck(); }); teile.push(z); }
    feld.replaceChildren(...teile);
    // Wörter nie mitten im Wort umbrechen (Private-Akte lmPassen): passt eines nicht, eine Stufe kleiner.
    for (const w of feld.querySelectorAll('.wpp-feld-raster .wpp-k-wort')) if (w.scrollWidth > w.clientWidth + 0.5) w.classList.add('wpp-eng');
    bereicheAbgleichen();
    lage();
  }
  function lage() {
    if (!feld || feld.hidden) return;
    const k = document.querySelector('header.kopf'); const unten = k ? k.getBoundingClientRect().bottom : 60;
    feld.style.top = Math.round(unten + 8) + 'px'; feld.style.maxHeight = Math.max(160, innerHeight - unten - 16) + 'px';
  }
  function feldAuf() { feldBauen(); feld.hidden = false; mehr.setAttribute('aria-expanded', 'true'); mehr.setAttribute('aria-label', t('mehrZu')); mehr.title = t('mehrZu'); zeichneFeld(); }
  function feldZu() {
    if (!feld || feld.hidden) return;
    feld.hidden = true; mehr.setAttribute('aria-expanded', 'false'); mehr.setAttribute('aria-label', t('mehrAuf')); mehr.title = t('mehrAuf');
    if (zeig.aktiv || zeig.schrift) { zeig.aktiv = zeig.schrift = false; document.documentElement.classList.remove('wpp-zeig-aktiv', 'wpp-zeig-schrift'); }
    bereicheAbgleichen();
  }
  /* Aktivität: die Lampen des Knotens (Leiste #netzleiste des Kerns, mit Siegel und Mycel) im Feld; A··A: der gemeinsame
     Schriftknopf (ProBedienung.schriftKnopf) im Feld. Beide sonst in einem verborgenen Halter, nie doppelt. */
  let halter = null;
  /* Vor dem Neuzeichnen des Feldes: Lampen und Schriftknopf in den Halter (sonst gingen sie mit dem alten Feld verloren). */
  function retten() {
    if (!halter) { halter = el('div'); halter.id = 'wppHalter'; halter.hidden = true; document.body.append(halter); }
    for (const e of [$('netzleiste'), document.querySelector('.pro-schrift')]) if (e && feld && feld.contains(e)) halter.append(e);
  }
  function bereicheAbgleichen() {
    if (!halter) { halter = el('div'); halter.id = 'wppHalter'; halter.hidden = true; document.body.append(halter); }
    const netz = $('netzleiste'), schrift = document.querySelector('.pro-schrift');
    const ziel = (an, id) => { if (!an || !feldBereiche || feld.hidden) return halter; let z = $(id); if (!z) { z = el('div', 'wpp-feld-bereich'); z.id = id; feldBereiche.append(z); } return z; };
    if (netz) { const z = ziel(zeig.aktiv, 'wppFeldAktiv'); if (netz.parentElement !== z) z.append(netz); }
    if (schrift) { const z = ziel(zeig.schrift, 'wppFeldSchrift'); if (schrift.parentElement !== z) z.append(schrift); }
    for (const id of ['wppFeldAktiv', 'wppFeldSchrift']) { const z = $(id); if (z && !z.children.length) z.remove(); }
  }

  /* ---------- Drucken: erst das Dokument wählen, dann die Ausgabe des Kerns („Ansehen / Drucken“) ---------- */
  let druckWahl = false;
  function drucken() {
    const w = W(); if (!w) return;
    if (imEditor() && w.S?.doc) { D().exportDialog?.(); return; }
    druckWahl = true; toast(t('druckenWahl'));
  }
  document.addEventListener('click', ev => {
    if (!druckWahl) return; const auf = ev.target.closest?.('#dokGitter .dok [data-auf], #dokGitter .dok');
    if (!auf) { if (!ev.target.closest?.('#wppFeld, #wppLeiste, #toast')) druckWahl = false; return; }
    druckWahl = false;
    void (async () => { for (let i = 0; i < 100 && !(imEditor() && W()?.S?.doc); i++) await new Promise(r => setTimeout(r, 80)); if (imEditor() && W()?.S?.doc) D().exportDialog?.(); })();
  }, true);

  /* ---------- Ordnen durch Ziehen (Private-Akte, P16a/P19b/P20b; Familienakte app/ordnen.ts) ---------- */
  let warte = null, zug = null, schluck = false, x0 = 0, y0 = 0, warteT = null, kopie = null;
  const teil = z => { const g = z && z.closest && z.closest('[data-zieh-gruppe]'); if (!g || !['leiste', 'feld'].includes(g.dataset.ziehGruppe)) return null; const e = z.closest('[data-zieh]'); return e && g.contains(e) ? { art: g.dataset.ziehGruppe, key: e.dataset.zieh } : null; };
  const elVon = (art, key) => document.querySelector(`[data-zieh-gruppe="${art}"] [data-zieh="${CSS.escape(key)}"]`);
  const markieren = () => {
    document.querySelectorAll('.wpp-gezogen,.wpp-ziel-vor,.wpp-ziel-nach').forEach(e => e.classList.remove('wpp-gezogen', 'wpp-ziel-vor', 'wpp-ziel-nach')); if (!zug) return;
    const e = elVon(zug.art, zug.key); if (e) e.classList.add('wpp-gezogen');
    if (zug.ziel) { const z = elVon(zug.ziel.art, zug.ziel.key); if (z) z.classList.add(zug.ziel.nachher ? 'wpp-ziel-nach' : 'wpp-ziel-vor'); }
  };
  const kopieZeigen = (x, y) => {
    if (!zug) return;
    if (!kopie) { const e = elVon(zug.art, zug.key); if (!e) return; const r = e.getBoundingClientRect(); kopie = e.cloneNode(true); kopie.removeAttribute('id'); kopie.querySelectorAll('[id]').forEach(n => n.removeAttribute('id')); kopie.classList.add('wpp-zieh-kopie');
      Object.assign(kopie.style, { position: 'fixed', left: '0', top: '0', width: r.width + 'px', height: r.height + 'px', margin: '0', zIndex: '20000', pointerEvents: 'none' }); document.body.append(kopie); }
    kopie.style.transform = `translate(${x - kopie.offsetWidth / 2}px, ${y - kopie.offsetHeight / 2}px) scale(1.1)`;
  };
  const ende = () => { clearTimeout(warte); warte = null; warteT = null; zug = null; markieren(); document.documentElement.classList.remove('wpp-ordnet'); if (kopie) { kopie.remove(); kopie = null; } };
  const starten = (t0, x, y) => { zug = { ...t0, ziel: null, x, y, weit: false }; markieren(); kopieZeigen(x, y); document.documentElement.classList.add('wpp-ordnet'); try { navigator.vibrate?.(20); } catch { /* ohne */ } };
  const bewegen = (x, y) => {
    if (!zug) return; zug.x = x; zug.y = y; kopieZeigen(x, y); zug.weit = zug.weit || Math.hypot(x - x0, y - y0) > 12;
    const z = teil(document.elementFromPoint(x, y));
    if (!z || z.key === zug.key || (z.art === 'feld' && !reihe().includes(z.key))) { zug.ziel = null; markieren(); return; }
    const r = elVon(z.art, z.key).getBoundingClientRect(); zug.ziel = { art: z.art, key: z.key, nachher: x > r.left + r.width / 2 }; markieren();
  };
  document.addEventListener('pointerdown', ev => {
    if (ev.button > 0) return; const z = teil(ev.target); if (!z) return; x0 = ev.clientX; y0 = ev.clientY; warteT = z;
    clearTimeout(warte); warte = setTimeout(() => { warte = null; starten(z, x0, y0); }, 450);
  }, true);
  document.addEventListener('pointermove', ev => {
    if (warte && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 8) {
      clearTimeout(warte); warte = null;
      // In der Leiste: antippen und schieben ordnet gleich (Private-Akte, Klaus 03.12.2026); im Feld bleibt es beim langen Drücken.
      if (warteT && warteT.art === 'leiste') { starten(warteT, x0, y0); bewegen(ev.clientX, ev.clientY); ev.preventDefault(); }
      return;
    }
    if (zug) { ev.preventDefault(); bewegen(ev.clientX, ev.clientY); }
  }, { passive: false, capture: true });
  document.addEventListener('touchmove', ev => { if (!zug) return; ev.preventDefault(); const p = ev.touches[0]; if (p) bewegen(p.clientX, p.clientY); }, { passive: false });
  const loslassen = () => {
    if (!zug) return ende();
    const { art, key, ziel, y, weit } = zug; schluck = true; setTimeout(() => { schluck = false; }, 400); ende();
    const lr = leiste.getBoundingClientRect();
    if (art === 'leiste') {
      if (ziel && ziel.art === 'leiste') return leisteAnheften(key, ziel.key, ziel.nachher);
      if (ziel && ziel.art === 'feld') return leisteAnheften(key, ziel.key, ziel.nachher);
      if (weit && y > lr.bottom + 24) return leisteLoesen(key);
      return;
    }
    // Kachel aus dem Feld: auf eine Kachel der Leiste = dort hinein; über die Kopfleiste = hinten an; zurück ins Feld = heraus.
    if (ziel && ziel.art === 'leiste') return leisteAnheften(key, ziel.key, ziel.nachher);
    const kopf = document.querySelector('header.kopf').getBoundingClientRect();
    if (y <= kopf.bottom + 8) return leisteAnheften(key);
    if (weit && reihe().includes(key) && feld && !feld.hidden) { const fr = feld.getBoundingClientRect(); if (y >= fr.top && y <= fr.bottom) return leisteLoesen(key); }
  };
  document.addEventListener('pointerup', () => { if (warte) { clearTimeout(warte); warte = null; } loslassen(); }, true);
  document.addEventListener('pointercancel', () => { if (warte) ende(); }, true);
  document.addEventListener('contextmenu', ev => { if (zug || warte) ev.preventDefault(); });
  // Nur den Klick schlucken, der zum Ziehen gehört.
  document.addEventListener('click', ev => { if (!schluck) return; if (ev.target.closest?.('[data-zieh-gruppe="leiste"], [data-zieh-gruppe="feld"], header.kopf, #wppFeld')) { schluck = false; ev.stopPropagation(); ev.preventDefault(); } }, true);

  /* ---------- Arbeitsfläche: Ordner-Zeile mit „Sortieren ▾“ ---------- */
  let sortChip = null, sortPfeil = null;
  const sortBox = () => document.querySelector('#ordnerAktionen .sortier-box');
  const sucheAn = () => !!String($('bibSuche')?.value || '').trim();
  const sortAb = () => { try { return localStorage.getItem(SORT_AB) === '1'; } catch { return false; } };
  /* ---------- Ordnerzeile (Klaus 21.12.2026: viele Ordner, auch 50+, füllen nie mehrere Zeilen) ----------
     EINE Zeile: Auswahl-Chip „📁 Alle · 10 ▾“ (gewählter Ordner + Anzahl), am Tablet bis zu 5 zuletzt benutzte Ordner als kleine Chips
     (nur solange sie in die Zeile passen), rechts ⇅ und Richtung. Ein Tipp auf den Auswahl-Chip klappt das Ordner-Blatt auf: die Ordner-
     Knöpfe des Kerns (#ordnerLeiste, unverändert) als Liste mit Anzahl, Zeilen 36 px, Ableger („Name · EN“) eingerückt, ab 8 Ordnern ein
     Suchfeld oben, „+ Ordner“ unten. Ein Tipp wählt (der Kern) und schließt. Ziehen von Dokumenten in Ordner (Kernweg: Ziel ist der
     Ordner-Knopf unter dem Finger) klappt das Blatt beim Ziehen als Ablageziel auf. */
  const ZULETZT = 'wpp_ordner_zuletzt_v1';
  let wahlChip = null, blatt = null, blattSuche = null, zuletztOrt = null, blattAuf = false, blattMehr = null, blattMenue = null;
  const kernAkt = s => document.querySelector('#ordnerAktionen ' + s);
  const zuletzt = () => { try { const v = JSON.parse(localStorage.getItem(ZULETZT) || '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; } catch { return []; } };
  function zuletztMerken(o) { if (!o || o === 'alle') return; try { localStorage.setItem(ZULETZT, JSON.stringify([o, ...zuletzt().filter(x => x !== o)].slice(0, 5))); } catch { /* nur Komfort */ } }
  const chips = () => [...($('ordnerLeiste')?.querySelectorAll('.ordner-chip[data-o]') || [])];
  const chipText = c => { const k = c.cloneNode(true); k.querySelectorAll('.anz, .treffer-zahl').forEach(e => e.remove()); return k.textContent.replace(/^[^\p{L}\p{N}]+/u, '').trim(); };
  function blattSetzen(auf) {
    blattAuf = !!auf; if (!blatt) return;
    blatt.hidden = !blattAuf; attr(wahlChip, 'aria-expanded', blattAuf); if (!blattAuf) menueSetzen(false);
    if (blattAuf) { blattLage(); if (blattSuche && !document.body.classList.contains('zieht')) { blattSuche.value = ''; filtern(); } }
  }
  function blattLage() {
    if (!blatt || blatt.hidden || !wahlChip) return;
    const r = wahlChip.getBoundingClientRect(), b = Math.min(schmal() ? innerWidth - 16 : 352, innerWidth - 16);
    blatt.style.setProperty('--wpp-blatt-top', Math.round(r.bottom + 6) + 'px');
    blatt.style.setProperty('--wpp-blatt-left', Math.round(Math.max(8, Math.min(r.left, innerWidth - b - 8))) + 'px');
    blatt.style.setProperty('--wpp-blatt-breite', b + 'px');
  }
  // „⋯“ unten rechts im Blatt (neben „+ Ordner“): Umbenennen, Ausgeben, Löschen – es tippt die Knöpfe des Kerns (#ordnerAktionen,
  // in der Bibliothek ausgeblendet); Rückfrage beim Löschen wie bisher (der Kern fragt).
  function menueSetzen(auf) {
    if (!blattMenue) return;
    const an = !!auf && !!kernAkt('[data-ren]');
    if (blattMenue.hidden !== !an) blattMenue.hidden = !an; attr(blattMehr, 'aria-expanded', an);
    if (!an) return;
    blattMenue.replaceChildren(...[['[data-ren]', 'ordnerUmbenennen', '✎'], ['[data-ausgabe]', 'ordnerAusgeben', '📤'], ['[data-del]', 'ordnerLoeschen', '🗑']].filter(([sel]) => kernAkt(sel)).map(([sel, k, z]) => {
      const b = el('button', 'wpp-om-k' + (sel === '[data-del]' ? ' gefahr' : ''), z + ' ' + t(k)); b.type = 'button'; b.dataset.wppOm = k; b.setAttribute('role', 'menuitem');
      b.addEventListener('click', ev => { ev.stopPropagation(); const ziel = kernAkt(sel); blattSetzen(false); ziel?.click(); }); return b; }));
  }
  function filtern() {
    const q = String(blattSuche?.value || '').trim().toLowerCase();
    for (const c of chips()) { const zeigen = !q || c.dataset.o === 'alle' || chipText(c).toLowerCase().includes(q); if (c.hidden !== !zeigen) c.hidden = !zeigen; }
  }
  function ordnerZeichnen() {
    if (!wahlChip) return;
    const alle = chips(), an = alle.find(c => c.classList.contains('on')) || alle[0];
    const name = an ? chipText(an) : '', anz = an?.querySelector('.anz')?.textContent?.trim() || '0';
    const text = name + ' · ' + anz;
    neuWenn(wahlChip, text, () => wahlChip.replaceChildren(el('span', 'wpp-ow-zeichen', '📁'), el('span', 'wpp-ow-t', text), el('span', 'wpp-ow-pfeil', '▾')));
    attr(wahlChip, 'aria-label', t('ordnerWahl', { o: name, n: anz })); attr(wahlChip, 'title', t('ordnerWahl', { o: name, n: anz }));
    // Ableger („Name · EN“) unter ihrem Ordner eingerückt
    const namen = alle.map(chipText);
    for (const c of alle) { const n = chipText(c), ab = namen.some(m => m !== n && n.startsWith(m + ' · ')); if (c.classList.contains('wpp-ab') !== ab) c.classList.toggle('wpp-ab', ab); }
    if (blattMehr) { const zeig = !!kernAkt('[data-ren]'); if (blattMehr.hidden !== !zeig) blattMehr.hidden = !zeig; if (zeig) { attr(blattMehr, 'aria-label', t('ordnerMehr', { o: name })); attr(blattMehr, 'title', t('ordnerMehr', { o: name })); } else menueSetzen(false); }
    if (blattSuche) { const viele = alle.filter(c => c.dataset.o !== 'alle' && c.dataset.o !== 'ohne').length > 8; if (blattSuche.hidden !== !viele) blattSuche.hidden = !viele; }
    // Tablet: bis zu 5 zuletzt benutzte Ordner als kleine Chips, nur solange sie in die Zeile passen
    if (an && an.dataset.o) zuletztMerken(an.dataset.o);
    const ids = schmal() ? [] : zuletzt().filter(o => o !== an?.dataset.o && alle.some(c => c.dataset.o === o)).slice(0, 5);
    const schluessel = ids.join('|') + '#' + ids.map(o => chipText(alle.find(c => c.dataset.o === o))).join('|');
    neuWenn(zuletztOrt, schluessel, () => zuletztOrt.replaceChildren(...ids.map(o => { const c = alle.find(x => x.dataset.o === o), b = el('button', 'wpp-ow-zuletzt', chipText(c));
      b.type = 'button'; b.dataset.o = o; b.addEventListener('click', () => { chips().find(x => x.dataset.o === o)?.click(); }); return b; })));
    for (const b of zuletztOrt.children) if (b.hidden) b.hidden = false;
    for (const b of [...zuletztOrt.children].reverse()) { if (zuletztOrt.scrollWidth <= zuletztOrt.clientWidth + 1) break; b.hidden = true; }
  }
  function arbeitsflaecheBauen() {
    const ol = $('ordnerLeiste'); if (!ol) return false;
    let z = $('wppOrdnerZeile');
    if (!z) {
      z = el('div', 'wpp-ordner-zeile'); z.id = 'wppOrdnerZeile'; ol.before(z);
      wahlChip = el('button', 'wpp-ordner-wahl'); wahlChip.type = 'button'; wahlChip.id = 'wppOrdnerWahl'; wahlChip.dataset.keinUe = '';
      wahlChip.setAttribute('aria-haspopup', 'listbox'); wahlChip.setAttribute('aria-expanded', 'false'); wahlChip.setAttribute('aria-controls', 'wppOrdnerBlatt');
      wahlChip.addEventListener('click', ev => { ev.stopPropagation(); blattSetzen(!blattAuf); });
      zuletztOrt = el('div', 'wpp-ow-zuletzt-ort'); zuletztOrt.dataset.keinUe = '';
      blatt = el('div', 'wpp-ordner-blatt'); blatt.id = 'wppOrdnerBlatt'; blatt.hidden = true; blatt.setAttribute('role', 'dialog');
      blattSuche = el('input', 'wpp-ordner-suche'); blattSuche.type = 'search'; blattSuche.hidden = true; blattSuche.dataset.keinUe = '';
      blattSuche.addEventListener('input', filtern);
      blattMehr = el('button', 'wpp-ordner-mehr', '⋯'); blattMehr.type = 'button'; blattMehr.id = 'wppOrdnerMehr'; blattMehr.hidden = true; blattMehr.dataset.keinUe = '';
      blattMehr.setAttribute('aria-haspopup', 'menu'); blattMehr.setAttribute('aria-expanded', 'false');
      blattMehr.addEventListener('click', ev => { ev.stopPropagation(); menueSetzen(blattMenue.hidden); });
      blattMenue = el('div', 'wpp-ordner-menue'); blattMenue.hidden = true; blattMenue.setAttribute('role', 'menu'); blattMenue.dataset.keinUe = '';
      blatt.append(blattSuche, ol, blattMehr, blattMenue); document.body.append(blatt);
      // Tipp auf einen Ordner (oder „+ Ordner“): der Kern wählt bzw. fragt – das Blatt schließt
      ol.addEventListener('click', ev => { if (ev.target.closest?.('.ordner-chip')) setTimeout(() => blattSetzen(false), 0); });
      // composedPath: der Kern zeichnet die Ordner-Knöpfe beim Tipp neu, das Ziel hängt dann schon nicht mehr im Blatt
      document.addEventListener('click', ev => { const weg = ev.composedPath(); if (blattAuf && !weg.includes(blatt) && !weg.includes(wahlChip)) blattSetzen(false); });
      document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && blattAuf) { blattSetzen(false); wahlChip.focus(); } });
      addEventListener('resize', () => { ordnerZeichnen(); blattLage(); }); addEventListener('scroll', blattLage, { passive: true });
      // Ziehen eines Dokuments (Kern: body.zieht): das Blatt ist das Ablageziel
      new MutationObserver(() => { const zieht = document.body.classList.contains('zieht'); if (zieht && !blattAuf) blattSetzen(true); else if (!zieht && blattAuf && blatt.dataset.vomZiehen) blattSetzen(false); blatt.dataset.vomZiehen = zieht ? '1' : ''; })
        .observe(document.body, { attributes: true, attributeFilter: ['class'] });
      // Viele Ordner: hält der Finger beim Ziehen am oberen oder unteren Rand des Blatts, rollt es (wie der Kern die Seite am Bildrand)
      let blattRollen = null;
      const rollenAus = () => { clearInterval(blattRollen); blattRollen = null; };
      document.addEventListener('pointermove', ev => {
        rollenAus(); if (!blattAuf || !document.body.classList.contains('zieht')) return;
        // Ränder der rollenden Liste; „+ Ordner“ steht fest darunter und bleibt ein ruhiges Ziel (neuer Ordner)
        const r = ol.getBoundingClientRect(), unten = ol.querySelector('[data-neu]')?.getBoundingClientRect().top ?? r.bottom, rand = 32;
        if (ev.clientX < r.left || ev.clientX > r.right) return;
        const v = ev.clientY >= r.top - 8 && ev.clientY < r.top + rand ? -12 : ev.clientY >= unten - rand && ev.clientY < unten ? 12 : 0;
        if (v) blattRollen = setInterval(() => { if (!document.body.classList.contains('zieht')) return rollenAus(); ol.scrollTop += v; }, 30);
      }, { passive: true });
      document.addEventListener('pointerup', rollenAus); document.addEventListener('pointercancel', rollenAus);
      const s = el('div', 'wpp-sort'); s.dataset.keinUe = '';
      sortChip = el('button', 'wpp-sort-chip'); sortChip.type = 'button'; sortChip.id = 'wppSort'; sortChip.setAttribute('aria-haspopup', 'menu'); sortChip.setAttribute('aria-expanded', 'false');
      sortChip.addEventListener('click', ev => { ev.stopPropagation(); if (!sortBox()) return; if (menue && !menue.hidden) sortZu(); else sortAuf(); sortBeschriften(); });
      sortPfeil = el('button', 'wpp-sort-pfeil'); sortPfeil.type = 'button'; sortPfeil.id = 'wppSortRichtung';
      sortPfeil.addEventListener('click', () => { try { localStorage.setItem(SORT_AB, sortAb() ? '0' : '1'); } catch { /* gilt nicht */ } neuSortiert(); sortBeschriften(); });
      s.append(sortPfeil, sortChip); z.append(wahlChip, zuletztOrt, s);
      document.addEventListener('click', ev => { if (menue && !menue.hidden && ev.target.isConnected && !menue.contains(ev.target) && !sortChip.contains(ev.target)) sortZu(); });
      addEventListener('resize', sortLage); addEventListener('scroll', sortLage, { passive: true });
    }
    if (blattSuche) { attr(blattSuche, 'placeholder', t('ordnerSuchen')); attr(blattSuche, 'aria-label', t('ordnerSuchen')); }
    if (blatt) attr(blatt, 'aria-label', t('ordnerSuchen'));
    ordnerZeichnen(); blattLage();
    sortBeschriften();
    return true;
  }
  function sortBeschriften() {
    if (!sortChip) return;
    const b = sortBox(), sel = b?.querySelector('[data-sort]');
    const art = sel ? (SORT_WORT[sel.value]?.[idx()] || (sel.selectedOptions[0]?.textContent || '').trim()) : '';
    // Am Handy nur das Zeichen „⇅“ (der Name nennt die Sortierung, der Text steht im aufgeklappten Kasten).
    const text = schmal() ? '' : t('sortieren') + ': ' + art;
    neuWenn(sortChip, text, () => sortChip.replaceChildren(zeichen(P.sort, 2), ...(text ? [el('span', 'wpp-sort-t', text)] : []), el('span', 'wpp-sort-pfeilchen', '▾')));
    const filter = gefiltert(); sortChip.classList.toggle('wpp-gefiltert', filter); attr(sortChip, 'aria-label', t('sortieren') + ': ' + art + (filter ? ' – ' + mt('gefiltert') : '')); attr(sortChip, 'aria-expanded', !!menue && !menue.hidden);
    neuWenn(sortPfeil, String(sortAb()), () => sortPfeil.replaceChildren(zeichen(sortAb() ? P.auf : P.ab, 2)));
    attr(sortPfeil, 'aria-label', t('richtung')); attr(sortPfeil, 'title', t('richtung'));
    attr(sortPfeil, 'aria-pressed', sortAb()); if (sortPfeil.hidden !== sucheAn()) sortPfeil.hidden = sucheAn();
    if (sortChip.parentElement.hidden !== !b) sortChip.parentElement.hidden = !b;
  }
  /* Das Sortier-Menü (Klaus 22.12.2026: „wie übliche Sortier-Menüs“): kurze Liste mit Haken, Linie, „von“/„bis“, „Thema“ nur mit Themen.
     Gewählt wird über den Zustand des Kerns (EINST.sortierung, S.von/S.bis/S.thema); sein eigener Kasten bleibt unsichtbar. */
  const SORT_WORT = { erstellt: ['Datum', 'Date', 'Дата', 'التاريخ'], brief: ['Brief', 'Letter', 'Письмо', 'الرسالة'], name: ['Name', 'Name', 'Имя', 'الاسم'], groesse: ['Größe', 'Size', 'Размер', 'الحجم'],
    neu: ['Geändert', 'Changed', 'Изменено', 'التعديل'], seiten: ['Seiten', 'Pages', 'Страницы', 'الصفحات'] };
  const MT = { thema: ['Thema', 'Topic', 'Тема', 'الموضوع'], von: ['von', 'from', 'с', 'من'], bis: ['bis', 'to', 'по', 'إلى'], vonLang: ['Erstellt von', 'Created from', 'Создано с', 'أُنشئ من'], bisLang: ['Erstellt bis', 'Created until', 'Создано по', 'أُنشئ حتى'],
    leer: ['TT.MM.JJ', 'DD/MM/YY', 'ДД.ММ.ГГ', 'يوم/شهر/سنة'], leeren: ['leeren', 'clear', 'очистить', 'مسح'], alle: ['alle', 'all', 'все', 'الكل'], ohne: ['ohne Thema', 'no topic', 'без темы', 'بلا موضوع'], gefiltert: ['Filter gesetzt', 'filter set', 'фильтр включён', 'عامل تصفية مفعّل'] };
  const mt = k => MT[k][idx()];
  let menue = null;
  const kernS = () => window.__wfpdf?.S || {}, themen = () => { try { return window.WFP?.BriefkopfAnsicht?.themen?.(kernS().docs) || []; } catch { return []; } };
  const gefiltert = () => { const S = kernS(); return !!(S.von || S.bis || S.thema); };
  const neuSortiert = () => window.__wfpdf?.suche?.zeichneBibliothek?.();
  const sortZu = fokus => { if (!menue || menue.hidden) return; menue.hidden = true; menueStand(); sortBeschriften(); if (fokus) sortChip?.focus(); };
  const menueStand = () => document.documentElement.classList.toggle('wpp-menue-offen', !!menue && !menue.hidden);
  function sortAuf() {
    if (!menue) {
      menue = el('div', 'wpp-sort-menue'); menue.id = 'wppSortMenue'; menue.dataset.keinUe = ''; menue.hidden = true; document.body.append(menue);
      menue.addEventListener('keydown', ev => {
        const l = [...menue.querySelectorAll('[role="menuitemradio"]')], i = l.indexOf(document.activeElement);
        if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); sortZu(true); return; }
        const z = i < 0 ? -1 : ev.key === 'ArrowDown' ? (i + 1) % l.length : ev.key === 'ArrowUp' ? (i + l.length - 1) % l.length : ev.key === 'Home' ? 0 : ev.key === 'End' ? l.length - 1 : -1; if (z >= 0) { ev.preventDefault(); l[z].focus(); }
      });
      menue.addEventListener('focusout', ev => { if (ev.relatedTarget && !menue.contains(ev.relatedTarget) && ev.relatedTarget !== sortChip) sortZu(); });
    }
    menue.hidden = false; menueZeichnen(); menueStand(); sortLage(); (menue.querySelector('[aria-checked="true"]') || menue.querySelector('button'))?.focus({ preventScroll: true });
  }
  function menueZeichnen() {
    const sel = sortBox()?.querySelector('[data-sort]'), S = kernS(); if (!sel || !menue) return;
    const liste = el('div', 'wpp-sm-liste'); liste.setAttribute('role', 'menu'); liste.setAttribute('aria-label', t('sortieren'));
    const arten = [...sel.options].map(o => o.value), folge = [...Object.keys(SORT_WORT).filter(k => arten.includes(k)), ...arten.filter(k => !SORT_WORT[k])];
    for (const k of folge) {
      const b = el('button', 'wpp-sm-art'), an = sel.value === k; b.type = 'button'; b.dataset.wppSort = k; b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', String(an)); b.tabIndex = an ? 0 : -1;
      b.append(el('span', null, SORT_WORT[k]?.[idx()] || [...sel.options].find(o => o.value === k).textContent), el('span', 'wpp-sm-haken', an ? '✓' : '')); b.lastChild.setAttribute('aria-hidden', 'true');
      // nicht über das Feld des Kerns: bei „Datum“ öffnete er dort gleich den Kalender von „von“, und die nächste Eingabetaste setzte still einen Zeitraum
      b.addEventListener('click', () => { const w = window.__wfpdf; sortZu(true); if (w && w.EINST.sortierung !== k) { w.EINST.sortierung = k; w.einstSpeichern(); neuSortiert(); } }); liste.append(b);
    }
    const zeilen = [];
    for (const k of ['von', 'bis']) {
      const z = el('div', 'wpp-sm-zeile'), id = 'wppSort-' + k, l = el('label', null, mt(k)), f = el('span', 'wpp-sm-datum'), e = el('input'), text = el('span', 'wpp-sm-text'), w = S[k] || ''; l.htmlFor = id; e.type = 'date'; e.id = id; e.dataset.wppZr = k; e.value = w; e.setAttribute('aria-label', mt(k + 'Lang'));
      const [j, m, d] = w.split('-'), eng = idx() === 1 || idx() === 3; text.textContent = w ? [d, m, j.slice(2)].join(eng ? '/' : '.') : mt('leer'); text.setAttribute('aria-hidden', 'true'); f.classList.toggle('leer-datum', !w);
      e.addEventListener('keydown', ev => { if (/^[0-9]$|^Arrow(Up|Down)$/.test(ev.key)) f.classList.add('tippt'); }); e.addEventListener('blur', () => { f.classList.remove('tippt'); if (e.value !== (kernS()[k] || '')) setzen(e.value); });
      const setzen = wert => { const S2 = kernS(), a = k === 'von' ? 'bis' : 'von'; S2[k] = wert; if (wert && S2[a] && (k === 'von' ? wert > S2[a] : wert < S2[a])) S2[a] = wert; neuSortiert(); menueZeichnen(); sortBeschriften(); };
      e.addEventListener('change', () => { if (f.classList.contains('tippt')) return; setzen(e.value); });   // getippt: erst beim Verlassen (sonst spränge das Feld nach der ersten Jahresziffer)
      f.append(e, text); z.append(l, f);
      if (w) { const x = el('button', 'wpp-sm-leeren', '×'); x.type = 'button'; x.title = mt(k + 'Lang') + ': ' + mt('leeren'); x.setAttribute('aria-label', x.title); x.addEventListener('click', ev => { ev.stopPropagation(); setzen(''); menue.querySelector('#' + id)?.focus(); }); z.append(x); }
      zeilen.push(z);
    }
    const th = themen(); if (th.length || S.thema) {
      const z = el('div', 'wpp-sm-zeile'), l = el('label', null, mt('thema')), e = el('select'); l.htmlFor = e.id = 'wppSort-thema'; e.dataset.wppThema = ''; e.append(new Option(mt('alle'), ''), ...th.map(x => new Option(x, x)), new Option(mt('ohne'), '-')); e.value = S.thema || '';
      e.addEventListener('change', () => { kernS().thema = e.value; neuSortiert(); sortBeschriften(); }); z.append(l, e); zeilen.push(z);
    }
    menue.replaceChildren(liste, ...zeilen); zeilen[0].classList.add('wpp-sm-linie');
  }
  function sortLage() {
    if (!menue || menue.hidden || !sortChip) return;
    const r = sortChip.parentElement.getBoundingClientRect(), w = Math.min(r.width >= 184 ? r.width : 192, innerWidth - 16), rtl = document.documentElement.dir === 'rtl' || document.body.dir === 'rtl';
    menue.style.width = Math.round(w) + 'px'; menue.style.top = Math.round(r.bottom + 4) + 'px'; menue.style.left = Math.round(Math.max(8, Math.min(rtl ? r.left : r.right - w, innerWidth - w - 8))) + 'px';
  }
  // „älteste zuerst“: der Kern (ab 1.2.18) fragt vor dem Zeichnen und dreht selbst um; bei einer Suche nie, dort zählt die Trefferfolge
  window.WFPListeUmgedreht = sortAb;

  /* ---------- Karten: native-karten.js (Kacheln, „⋯“, Vorschau, Auswahl-Leiste) ---------- */
  const kartenAnpassen = () => window.WPPKarten?.anpassen();

  /* ---------- Suche: Hinweis-Chip der Quellen, Angebot „Auch nach Bedeutung suchen?“ ---------- */
  let chip = null, angebot = null, spaeter = '', gesucht = false, uhr = null;   // spaeter: die Suche, zu der „Später“ getippt wurde
  const quelleAn = q => !!document.querySelector(`#wppUeberall [data-pro-ue-quelle="${q}"]`)?.checked;
  function sucheBauen() {
    const form = $('bibForm'), feldS = $('bibSuche'); if (!form || !feldS) return false;
    if (!form.dataset.wppNeu) {
      form.dataset.wppNeu = '1';
      chip = el('button', 'wpp-quellen-chip'); chip.type = 'button'; chip.id = 'wppQuellenChip'; chip.dataset.keinUe = ''; chip.hidden = true;
      chip.addEventListener('click', () => klick($('btnEinst')));
      const mic = $('bibMic'); (mic || form.lastElementChild).before(chip);
      form.addEventListener('pointerdown', ev => { if (ev.target === form) { ev.preventDefault(); feldS.focus(); } });
      angebot = el('div', 'wpp-bed-angebot'); angebot.id = 'wppBedAngebot'; angebot.hidden = true; angebot.dataset.keinUe = ''; angebot.setAttribute('role', 'group');
      ($('wppUeberall') || form).after(angebot);
      feldS.addEventListener('input', () => { clearTimeout(uhr); if (!feldS.value.trim()) { spaeter = ''; gesucht = false; angebotZeigen(); return; } if (!stillFuer()) spaeter = ''; uhr = setTimeout(() => { gesucht = true; angebotZeigen(); }, 1200); });
      form.addEventListener('submit', () => { if (feldS.value.trim()) { gesucht = true; angebotZeigen(); void tresorPruefen(); } sortBeschriften(); });
      feldS.addEventListener('search', () => { if (!feldS.value.trim()) { spaeter = ''; gesucht = false; angebotZeigen(); } });
    }
    // „Überall suchen“: die eigene Bibliothek zeigt der Kern als gefilterte Karten (immer, ohne Haken); die Liste darunter bringt nur
    // Tresor/Netz (aus den Einstellungen), als kleine Gruppe unter den Karten – kein Treffer erscheint doppelt.
    const app = document.querySelector('#wppUeberall [data-pro-ue-quelle="app"]');
    if (app && app.checked) { app.checked = false; app.dispatchEvent(new Event('change')); }
    const ue = $('wppUeberall'), g = $('dokGitter'); if (ue && g && g.nextElementSibling !== ue) g.after(ue);
    // „Suche nach Bedeutung“ des Kerns gleich unter die Suche (nicht mehr in der Zeile der Bildbeschreibung)
    const bed = $('bedeutungLeiste'); if (bed && angebot && bed.previousElementSibling !== angebot) angebot.after(bed);
    chipZeigen();
    return true;
  }
  /* Tresor zählt als Quelle, wenn er verbunden ist (gewählt); sonst sucht „Überall suchen“ dort ohnehin nichts. Gefragt wird erst
     bei einer Suche (die fragt den Tresor ohnehin) und nach einer Änderung in den Einstellungen – nie von selbst beim Start. */
  let tresorDa = false;
  async function tresorPruefen() {
    const a = window.Capacitor?.Plugins?.WorkflowVault; if (!a || typeof a.tresorZustand !== 'function') { tresorDa = false; return; }
    try { const z = await a.tresorZustand({ location: window.WFPNativeVault?.aktiv?.()?.location || null }); tresorDa = !!(z && z.gewaehlt); } catch { tresorDa = false; }
    chipZeigen();
  }
  function chipZeigen() {
    if (!chip) return;
    const q = [quelleAn('tresor') && tresorDa ? t('tresorKurz') : '', quelleAn('netz') ? t('netzKurz') : ''].filter(Boolean);
    const text = q.length ? t('auch', { q: q.join(' · ') }) : '';
    if (chip.hidden !== !q.length) chip.hidden = !q.length; if (chip.textContent !== text) chip.textContent = text;
    attr(chip, 'aria-label', t('quellenTitel') + ': ' + q.join(', ')); attr(chip, 'title', t('quellenTitel') + ': ' + q.join(', '));
    // Das Suchfeld lässt rechts Platz für Mikrofon, Lupe und den Chip (die Knöpfe des Kerns liegen über dem Feld).
    const f = $('bibSuche'), rand = chip.hidden ? '' : (96 + chip.offsetWidth + 6) + 'px'; if (f && f.style.paddingRight !== rand) f.style.paddingRight = rand;
  }
  // Eingeschaltet, aber das Modell ist nicht mehr auf dem Gerät: der Kern bleibt bei „aus“ und lädt nichts ungefragt – dann gehört das Angebot hin
  function bedAn() { const w = W(); if (!w) return true; try { return w.bedeutung.BED.zustand !== 'aus'; } catch { return true; } }
  // „Später“ gilt für diese Suche, auch wenn sie nur weitergetippt oder gekürzt wird; eine andere Suche bietet es wieder an, solange es aus ist.
  const frageJetzt = () => String($('bibSuche')?.value || '').trim().toLowerCase();
  const stillFuer = () => { const f = frageJetzt(); return !!spaeter && !!f && (f.startsWith(spaeter) || spaeter.startsWith(f)); };
  /* Der Tipp auf „Einschalten“ lädt das Sprachmodell: die Größe steht darum auf dem Knopf (HS-WPP 28.12.2026: nie ohne Größenangabe).
     Liegt es schon ganz auf dem Gerät, gibt es nichts zu laden: der ganze Kasten bleibt weg (Klaus 28.12.2026), und die Suche nach Bedeutung geht bei der ersten Suche
     von selbst an – nur mit dem Modell vom Gerät, nie aus dem Netz. Ausnahme: Wer sie selbst ausgeschaltet hat (EINST.bedeutung === false), dem schaltet die App sie
     nicht wieder ein; dort bleibt die Zeile als einziger Weg zurück. Nur nachsehen, keine Anfrage. */
  async function modellLiegtDa() {
    if (window.WPPSprache?.bedeutungWo?.() === 'ja') return true;
    try { const da = new Set((await (await caches.open('transformers-cache')).keys()).map(r => r.url)), M = 'Xenova/multilingual-e5-small/';
      return ['https://family-projekt.de/models/' + M, 'https://huggingface.co/' + M + 'resolve/main/'].some(o => ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx'].every(f => da.has(o + f)));
    } catch { return false; }
  }
  const ablageZu = () => window.WPPSprache?.bedeutungWo?.() === 'zu';   // Modell in der Ablage „KI-Modelle“, die gerade nicht zu sehen ist
  let angebotNr = 0;   // ein älteres Nachsehen darf nichts mehr zeigen
  function angebotZeigen() {
    if (!angebot) return;
    const zeigen = gesucht && !stillFuer() && !bedAn() && !!String($('bibSuche')?.value || '').trim() && !imEditor();
    const nr = ++angebotNr; if (!zeigen) { angebot.hidden = true; angebot.replaceChildren(); return; }
    if (ablageZu() || W().EINST.bedeutung === false) { angebotBauen(); return; }
    void modellLiegtDa().then(da => { if (nr !== angebotNr || bedAn()) return; if (!da) { angebotBauen(); return; }
      angebot.hidden = true; angebot.replaceChildren(); const w = W(); if (!w.EINST.bedeutung) { w.EINST.bedeutung = true; w.einstSpeichern(); } void w.bedeutung.bedeutungStarten({ einordnen: false }); });   // ohne Zustimmung: nur vom Gerät; Neues ordnet der Kern danach still ein
  }
  function angebotBauen() {
    // Modell in der Ablage, die gerade nicht zu sehen ist (Karte abgezogen): nicht „einschalten“ anbieten, das lüde alles noch einmal
    const zu = ablageZu(), stand = idx() + (zu ? ' zu' : '');
    if (!angebot.hidden && angebot.dataset.lang === stand) return;
    angebot.dataset.lang = stand;
    const satz = el('p', 'wpp-bed-satz'); if (zu) satz.append(t('bedZu')); else satz.append(el('b', 'wpp-bed-lang', t('bedFrage') + ' '), el('b', 'wpp-bed-kurz', t('bedKurz')), el('span', 'wpp-bed-beispiel', t('bedBeispiel')));
    const info = !zu && window.ProBedienung?.info ? window.ProBedienung.info('wpp-bed-angebot', t('bedInfo')) : null;
    if (info) satz.append(' ', info.knopf);
    const zeile = el('div', 'wpp-bed-knoepfe');
    const ja = el('button', zu ? 'wpp-bed-nein' : 'wpp-bed-ja', t(zu ? 'bedNeu' : 'einschaltenMb')); ja.type = 'button'; ja.dataset.wppBedJa = '';
    if (!zu) void modellLiegtDa().then(da => { if (da) ja.textContent = t('einschalten'); });
    ja.addEventListener('click', () => { const w = W(); if (!w) return; angebot.hidden = true; w.EINST.bedeutung = true; w.einstSpeichern(); w.bedeutung.bedeutungStarten(); });
    const nein = el('button', 'wpp-bed-nein', t('spaeter')); nein.type = 'button'; nein.dataset.wppBedSpaeter = '';
    nein.addEventListener('click', () => { spaeter = frageJetzt(); angebotZeigen(); });
    if (zu) {
      const sehen = el('button', 'wpp-bed-ja', t('bedNachsehen')); sehen.type = 'button'; sehen.dataset.wppBedNachsehen = '';
      sehen.addEventListener('click', async () => {
        sehen.disabled = true; const w = W(); if (w && !w.EINST.bedeutung) { w.EINST.bedeutung = true; w.einstSpeichern(); }   // der Tipp will die Suche; geladen wird nichts
        const wo = await window.WPPSprache.bedeutungNachsehen(); sehen.disabled = false; if (wo === 'zu') satz.textContent = t('bedZu') + ' ' + t('bedZuNoch'); else angebotZeigen();
      });
      zeile.append(sehen);
    }
    zeile.append(ja, nein);
    angebot.replaceChildren(satz, ...(info ? [info.inhalt] : []), zeile);
    angebot.hidden = false; angebotLage();
  }
  // Bei Treffern nur eine schmale Zeile (≤ 32 px) unter den Treffern; groß nur bei null Treffern (Abnahme 21.12.2026)
  function angebotLage() {
    if (!angebot || angebot.hidden) return;
    const g = $('dokGitter'), ue = $('wppUeberall'); if (!g) return;
    const ziel = g.nextElementSibling === ue && ue ? ue : g;
    if (angebot.previousElementSibling !== ziel) ziel.after(angebot);
    const treffer = g.querySelectorAll(':scope > .dok').length > 0 && !angebot.querySelector('[data-wpp-bed-nachsehen]');
    if (angebot.classList.contains('wpp-schmal') !== treffer) angebot.classList.toggle('wpp-schmal', treffer);
  }
  // „Überall suchen“ meldet nur „Nichts gefunden.“ (Tresor/Netz leer): unter den Treffern der eigenen Bibliothek irreführend – dann
  // ausgeblendet. Andere Hinweise (gesperrt, Fehler, Netz) bleiben sichtbar.
  const NICHTS = /^(Nichts gefunden\.|Nothing found\.|Ничего не найдено\.|لم يُعثر على شيء\.)$/;
  function ueberallNichts() {
    const ue = $('wppUeberall'); if (!ue) return;
    const st = ue.querySelector('[data-pro-ue-status]'), leer = !ue.querySelector('[data-pro-ue-liste] > *');
    const nichts = leer && !!st && NICHTS.test(st.textContent.trim());
    if (ue.classList.contains('wpp-ue-nichts') !== nichts) ue.classList.toggle('wpp-ue-nichts', nichts);
  }
  // Handy: die Erinnerung des Kerns an die Sicherung in EINER Zeile (Klaus 22.12.2026); der ganze Satz bleibt für Vorleser und im title
  function sichKurz() {
    const e = $('sicherungErinnerung'), lang = e && !e.hidden && e.querySelector(':scope > span:not(.wpp-sich-kurz)'); if (!lang) return;
    let k = e.querySelector(':scope > .wpp-sich-kurz'); if (!k) { k = el('span', 'wpp-sich-kurz'); k.dataset.keinUe = ''; k.setAttribute('aria-hidden', 'true'); lang.after(k); }
    const n = (lang.textContent.match(/\d+/) || [])[0], text = n ? t('sichAlt', { n }) : t('sichKeine'); if (k.textContent !== text) k.textContent = text;
    attr(k, 'title', lang.textContent.trim());
  }
  // Hinweis (#toast) im Dokument über dem Fuß (#edFuss), damit er Werkzeuge wie „Notizfeld“ oder „Feld setzen“ nicht verdeckt
  function toastLage() {
    const tt = $('toast'); if (!tt) return;
    const f = $('edFuss'), r = f && f.offsetParent !== null ? f.getBoundingClientRect() : null;
    // … und über der Fehlerzeile des Eingangs („Einlesen nicht vollständig … Erneut versuchen“), die unten stehen bleibt
    const e = document.querySelector('#nativeIncoming[role="alert"]'), z = e ? e.getBoundingClientRect() : null;
    const oben = Math.min(...[r, z].map(x => x && x.height > 0 ? x.top : innerHeight));
    const unten = oben < innerHeight ? Math.round(innerHeight - oben + 6) + 'px' : '';
    if (tt.style.getPropertyValue('--wpp-toast-unten') !== unten) { if (unten) tt.style.setProperty('--wpp-toast-unten', unten); else tt.style.removeProperty('--wpp-toast-unten'); }
  }

  /* ---------- Einstellungen: „Suchen auch in“ (Tresorordner, Netz) ---------- */
  function einstellungen() {
    const backup = $('stSicherung'); if (!backup || $('wppSuchQuellen') || !window.ProBedienung?.kasten) return;
    const ue = $('wppUeberall'); if (!ue) return;
    const k = window.ProBedienung.kasten('wpp-suchquellen', t('quellenTitel'), { erklaerung: t(window.WPPWeb ? 'quellenInfoWeb' : 'quellenInfo') });
    k.element.id = 'wppSuchQuellen'; k.element.dataset.keinUe = '';
    for (const [q, text] of [['tresor', t('quellenTresor')], ['netz', t('quellenNetz')]]) {
      const quelle = ue.querySelector(`[data-pro-ue-quelle="${q}"]`); if (!quelle) continue;
      const l = el('label', 'wpp-quelle'), cb = el('input'); cb.type = 'checkbox'; cb.checked = quelle.checked; cb.dataset.wppQuelle = q;
      cb.addEventListener('change', () => { quelle.checked = cb.checked; quelle.dispatchEvent(new Event('change')); void tresorPruefen(); });
      l.append(cb, el('span', null, text)); k.rumpf.append(l);
    }
    if (!k.rumpf.children.length) return;
    (backup.closest('.zeile') || backup.parentElement).after(k.element);
  }

  /* ---------- Bereiche der Bibliothek abgleichen (nach jedem Zeichnen des Kerns) ---------- */
  function lageDerBibliothek() {
    const h = document.documentElement;
    let bild = zeig.bilder;   // ist nur der Foto-Filter an, steht statt der ganzen Zeile „Nur beschriebene Fotos ✕“ über den Karten (native-karten.js)
    const bl = $('bildLeiste'); if (bl && /laeuft|laedt|beschreibt/.test(bl.dataset.bildZustand || '')) bild = true;
    h.classList.toggle('wpp-zeig-bilder', bild);
    const pa = $('pruefAlle');
    if (pa && zeig.pruefen && pa.hidden && !offenZahl()) { zeig.pruefen = false; h.classList.remove('wpp-zeig-pruefen'); }
    h.classList.toggle('wpp-zeig-pruefen', zeig.pruefen);
    const bed = $('bedeutungLeiste'); if (bed) h.classList.toggle('wpp-bed-sichtbar', ['laedt', 'ordnet', 'fehler'].includes(bed.dataset.bedZustand) && !bed.hasAttribute('data-bed-still'));   // stilles Einordnen: kein Balken
  }
  let geplant = false;
  function neuZeichnen() { leisteZeichnen(); if (feld && !feld.hidden) zeichneFeld(); }
  function abgleichen() {
    geplant = false;
    if (!kopfBauen()) return;
    if (!leiste.children.length || leiste.dataset.lang !== String(idx())) { leiste.dataset.lang = String(idx()); leisteZeichnen(); }
    else {
      // Kacheln, die erst später erscheinen (Stapel, OCR, Siegel …), nachziehen
      const soll = reihe().filter(da).join(','), ist = [...leiste.children].map(k => k.dataset.wppK).join(',');
      if (soll !== ist) leisteZeichnen();
      else if (stand() !== leiste.dataset.stand) { leisteZeichnen(); if (feld && !feld.hidden) zeichneFeld(); }
      ocrAnpassen();
    }
    arbeitsflaecheBauen(); sucheBauen(); einstellungen(); lageDerBibliothek(); kartenAnpassen(); sortBeschriften(); sortLage();
    ueberallNichts(); angebotLage(); toastLage(); sichKurz();
    if (angebot && !angebot.hidden && bedAn()) angebotZeigen();
    bereicheAbgleichen();
  }
  const planen = () => { if (geplant || zug) return; geplant = true; requestAnimationFrame(abgleichen); };
  function los() {
    try { abgleichen(); } finally { document.documentElement.removeAttribute('data-wpp-start'); }   // ab hier sichtbar (native-demo.js)
    const eigen = m => (feld && feld.contains(m.target)) || (kopie && kopie.contains(m.target)) || (leiste && leiste.contains(m.target) && m.target.id !== 'wppOcrKnopf')
      || m.target === sortChip || m.target === sortPfeil || m.target === chip || sortChip?.contains(m.target) || sortPfeil?.contains(m.target)
      || (menue && menue.contains(m.target)) || (wahlChip && wahlChip.contains(m.target)) || (zuletztOrt && zuletztOrt.contains(m.target))
      || (m.type === 'attributes' && m.target.getAttribute(m.attributeName) === m.oldValue)
      || !!window.WPPKarten?.still?.(m)   // Karten, die der Kern gerade nachlegt
      || (window.WPPKarten?.zieht?.() && !!m.target.closest?.('#dokGitter > .dok'))   // Nachzug der Karten außerhalb des Bildes
      || (m.type === 'childList' && !!m.target.closest?.('#bedeutungLeiste[data-bed-still]'));   // stilles Einordnen: unsichtbar, mehrmals je Sekunde neu
    new MutationObserver(muts => { if (window.WPPKarten && muts.some(WPPKarten.nachgelegt)) WPPKarten.nachziehen(); if (muts.every(eigen)) return; planen(); })
      .observe(document.body, { childList: true, subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['class', 'hidden', 'data-bed-zustand', 'data-bed-still', 'data-bild-zustand', 'aria-pressed', 'open'] });
    new MutationObserver(() => { if (leiste) leiste.dataset.lang = ''; planen(); if (feld && !feld.hidden) zeichneFeld(); angebot && (angebot.dataset.lang = ''); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    document.fonts?.ready?.then(() => passen());   // mit der endgültigen Schrift noch einmal messen
    let rz = null; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { passen(); lage(); sortBeschriften(); }, 120); });
    document.addEventListener('change', ev => { if (ev.target.matches?.('#wppUeberall [data-pro-ue-quelle]')) chipZeigen(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', los, { once: true }); else los();

  window.WPPBibliothek = Object.freeze({
    reihe, leisteSetzen, leisteZurueck, eigen, ueber: () => [...ueber], feldAuf, feldZu, offen: () => !!feld && !feld.hidden,
    WERK: WERK.slice(), MEHR: MEHR.slice(), MERK, symbol: n => P[n] || '', zeig: () => ({ ...zeig }), angebot: () => !!angebot && !angebot.hidden
  });
})();

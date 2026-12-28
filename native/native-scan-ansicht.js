/* Scan-Ansicht im neuen Design (Klaus nach dem Gerätetest 1.0.30, HS-WPP 22.12.2026, Bausitzung WPP-B3, 1.0.31).
 *   • Das Bild bekommt die Fläche. Alle Bedienelemente stehen in DERSELBEN schwebenden Werkzeugleiste wie im Dokument
 *     (native-dokument.js, WPPDokument.leisteGast): Aufnahme · Seite · Bild · Text · Ausgabe · KI ✦. Lage, Einklappen, Merken wie dort.
 *   • Der Scanner des Kerns (upstream/…/scanner.js) bleibt byte-gleich und rechnet weiter: Blatt finden, entzerren, Filter, Texterkennung.
 *     Seine Tafeln stehen unsichtbar daneben; die Leiste ruft seine Knöpfe und Regler (so merkt er sich Filter, Format, Sprache wie bisher).
 *   • Ausgabe: 300 dpi („Scharf“), 200 oder 150 – nie mehr, als das Foto hergibt. Der Kern verkleinert jedes Foto auf 2400 Punkte
 *     (≈ 200 dpi bei A4); die Hülle merkt sich die Originaldatei und rechnet beim Ausgeben Seite für Seite aus ihr, danach frei.
 *   • Zoom − 100 % +, Spreizen, Doppeltipp; vergrößert zeigt die Ansicht genau das Bild, das ins PDF kommt.
 * Gegenprobe-Schalter (nur Proben): window.__scanAlt = { … }. */
(function () {
  'use strict';
  if (window.WPPScanAnsicht) return;
  var alt = function (k) { return !!(window.__scanAlt && window.__scanAlt[k]); };
  var idx = function () { return Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(String(document.documentElement.lang || 'de').slice(0, 2))); };
  var TX = {
    kamera: ['Kamera', 'Camera', 'Камера', 'الكاميرا'], galerie: ['Galerie', 'Gallery', 'Галерея', 'المعرض'], geraet: ['Scanner …', 'Scanner …', 'Сканер …', 'ماسح ضوئي …'],
    links: ['Links drehen', 'Rotate left', 'Повернуть влево', 'تدوير لليسار'], rechts: ['Rechts drehen', 'Rotate right', 'Повернуть вправо', 'تدوير لليمين'],
    ecken: ['Ecken', 'Corners', 'Углы', 'الزوايا'], eckenAuto: ['Automatisch', 'Automatic', 'Автоматически', 'تلقائي'], ganz: ['Ganzes Foto', 'Whole photo', 'Всё фото', 'الصورة كاملة'],
    folge: ['Reihenfolge', 'Order', 'Порядок', 'الترتيب'], neufoto: ['Neu aufnehmen', 'Retake', 'Переснять', 'إعادة التصوير'], weg: ['Seite entfernen', 'Remove page', 'Удалить страницу', 'إزالة الصفحة'],
    original: ['Original', 'Original', 'Оригинал', 'الأصل'], farbe: ['Farbe', 'Colour', 'Цвет', 'ألوان'], grau: ['Graustufen', 'Greyscale', 'Серый', 'رمادي'], dokument: ['Dokument', 'Document', 'Документ', 'مستند'], sw: ['Schwarzweiß', 'Black & white', 'Ч/б', 'أبيض وأسود'],
    hell: ['Helligkeit', 'Brightness', 'Яркость', 'السطوع'], kontrast: ['Kontrast', 'Contrast', 'Контраст', 'التباين'], schaerfe: ['Schärfe', 'Sharpness', 'Резкость', 'الحدة'], alle: ['Für alle Seiten', 'For all pages', 'Для всех страниц', 'لكل الصفحات'],
    name: ['Name', 'Name', 'Имя', 'الاسم'], format: ['Seitengröße', 'Page size', 'Размер', 'حجم الصفحة'], quali: ['Qualität', 'Quality', 'Качество', 'الجودة'],
    q300: ['Scharf', 'Sharp', 'Чётко', 'حاد'], q200: ['Mittel', 'Medium', 'Средне', 'متوسط'], q150: ['Klein', 'Small', 'Мало', 'صغير'],
    durch: ['Durchsuchbar (OCR)', 'Searchable (OCR)', 'С поиском (OCR)', 'قابل للبحث (OCR)'],
    laden: ['Herunterladen', 'Download', 'Скачать', 'تنزيل'], teilen: ['Teilen', 'Share', 'Поделиться', 'مشاركة'], zip: ['Bilder (ZIP)', 'Images (ZIP)', 'Картинки (ZIP)', 'صور (ZIP)'],
    fertig: ['PDF erstellen', 'Create PDF', 'Создать PDF', 'إنشاء PDF'], anhaengen: ['Seiten anhängen', 'Add pages', 'Добавить страницы', 'إضافة الصفحات'], uebernehmen: ['Übernehmen', 'Apply', 'Применить', 'تطبيق'], uebersetzen: ['Weiter zum Übersetzen', 'Continue to translate', 'К переводу', 'متابعة إلى الترجمة'],
    passt: ['Passt', 'Looks right', 'Верно', 'مناسب'], pruefen: ['Ecken prüfen', 'Check corners', 'Проверьте углы', 'تحقق من الزوايا'], erkannt: ['Blatt erkannt', 'Page found', 'Лист найден', 'تم العثور على الورقة'], hand: ['Von Hand', 'By hand', 'Вручную', 'يدويًا'], sucht: ['Blatt wird gesucht …', 'Looking for the page …', 'Поиск листа …', 'جارٍ البحث عن الورقة …'],
    seite: ['Seite {i} von {n}', 'Page {i} of {n}', 'Страница {i} из {n}', 'الصفحة {i} من {n}'], vor: ['Vorige Seite', 'Previous page', 'Предыдущая страница', 'الصفحة السابقة'], nach: ['Nächste Seite', 'Next page', 'Следующая страница', 'الصفحة التالية'],
    kleiner: ['Kleiner', 'Smaller', 'Меньше', 'أصغر'], groesser: ['Größer', 'Larger', 'Больше', 'أكبر'], ganzeSeite: ['Ganze Seite zeigen', 'Show whole page', 'Вся страница', 'عرض الصفحة كاملة'], scharf: ['wird scharf …', 'sharpening …', 'уточняется …', 'جارٍ التوضيح …'],
    ohne: ['Erst eine Seite aufnehmen', 'Capture a page first', 'Сначала снимите страницу', 'التقط صفحة أولًا'], grenze: ['Das Foto gibt {d} dpi her', 'The photo provides {d} dpi', 'Фото даёт {d} dpi', 'الصورة تعطي {d} dpi'],
    zu: ['Schließen', 'Close', 'Закрыть', 'إغلاق'], offenT: ['Nicht alle Seiten geprüft', 'Not all pages checked', 'Не все страницы проверены', 'لم يتم التحقق من كل الصفحات'], offenS: ['Bei {n} Seite(n) sind Ecken oder Winkel unsicher. Trotzdem übernehmen?', 'The corners or angle of {n} page(s) are uncertain. Use them anyway?', 'Углы на страницах ({n}) определены неуверенно. Всё равно продолжить?', 'زوايا {n} صفحة غير مؤكدة. المتابعة رغم ذلك؟'], trotzdem: ['Trotzdem übernehmen', 'Use anyway', 'Продолжить', 'متابعة'], zurueck: ['Zurück und prüfen', 'Back and check', 'Назад и проверить', 'رجوع وتحقق'],
    verwerfen: ['Scan verwerfen?', 'Discard scan?', 'Удалить скан?', 'هل تريد تجاهل المسح؟'], verwerfenS: ['Diese Seiten sind noch nicht gespeichert.', 'These pages are not saved yet.', 'Эти страницы ещё не сохранены.', 'هذه الصفحات غير محفوظة بعد.'], verwerfenJa: ['Verwerfen', 'Discard', 'Удалить', 'تجاهل'], weiter: ['Weiter scannen', 'Keep scanning', 'Продолжить', 'متابعة المسح'],
    gerade: ['Gerade ziehen', 'Straighten', 'Выровнять', 'تعديل الاستقامة'], winkel: ['Winkel', 'Angle', 'Угол', 'الزاوية'], schief: ['Schräg?', 'Tilted?', 'Наклон?', 'مائلة؟'],
    unsicher: ['Nächste unsichere Seite ({n})', 'Next uncertain page ({n})', 'Следующая неуверенная ({n})', 'الصفحة غير المؤكدة التالية ({n})'], knapp: ['Damit der Speicher reicht: {n} Seite(n) mit {d} dpi', 'To save memory: {n} page(s) at {d} dpi', 'Для экономии памяти: страниц {n} с {d} dpi', 'لتوفير الذاكرة: {n} صفحة بدقة {d} dpi'],
    a5a6: ['bei A5 oder A6 bitte wählen', 'for A5 or A6 please choose', 'для A5 или A6 выберите', 'اختر إن كانت A5 أو A6'],
    baut: ['PDF wird gebaut', 'Building PDF', 'Создаётся PDF', 'جارٍ إنشاء PDF'], liest: ['Text erkennen · Seite {i} von {n}', 'Recognising text · page {i} of {n}', 'Распознавание · страница {i} из {n}', 'التعرّف على النص · الصفحة {i} من {n}'], rechnet: ['Seite {i} von {n}', 'Page {i} of {n}', 'Страница {i} из {n}', 'الصفحة {i} من {n}'],
    abgelegt: ['{f} · auch in der Bibliothek', '{f} · also in the library', '{f} · также в библиотеке', '{f} · أيضًا في المكتبة'], bilder: ['{n} Bilder als ZIP', '{n} images as ZIP', 'Картинок в ZIP: {n}', '{n} صور في ZIP'],
    istFertig: ['Das PDF ist fertig ({g}).', 'The PDF is ready ({g}).', 'PDF готов ({g}).', 'ملف PDF جاهز ({g}).'], jetztTeilen: ['Jetzt teilen …', 'Share now …', 'Поделиться …', 'مشاركة الآن …']
  };
  function t(k, w) { return String(TX[k][idx()]).replace(/\{(\w+)\}/g, function (_, x) { return w && w[x] != null ? w[x] : ''; }); }
  var WORTE = {
    aufnahme: [['Aufnahme', 'Kamera oder Galerie'], ['Capture', 'Camera or gallery'], ['Съёмка', 'Камера или галерея'], ['التقاط', 'الكاميرا أو المعرض']],
    seite: [['Seite', 'drehen, Ecken, Reihenfolge'], ['Page', 'Rotate, corners, order'], ['Страница', 'Поворот, углы, порядок'], ['الصفحة', 'تدوير وزوايا وترتيب']],
    bild: [['Bild', 'Farbe, Helligkeit, Schärfe'], ['Image', 'Colour, brightness, sharpness'], ['Картинка', 'Цвет, яркость, резкость'], ['الصورة', 'اللون والسطوع والحدة']],
    text: [['Text', 'erkennen und ändern'], ['Text', 'Recognise and edit'], ['Текст', 'Распознать и изменить'], ['النص', 'التعرّف والتعديل']],
    ausgabe: [['Ausgabe', 'PDF erstellen, teilen'], ['Output', 'Create PDF, share'], ['Вывод', 'Создать PDF, поделиться'], ['إخراج', 'إنشاء PDF ومشاركة']],
    ki: [['KI ✦', 'Copilot fragen'], ['AI ✦', 'Ask Copilot'], ['ИИ ✦', 'Спросить Copilot'], ['ذكاء ✦', 'اسأل Copilot']]
  };
  var P = { kamera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z', galerie: 'M4 5h16v14H4zM8.5 10.5h.01M4 17l5-5 4 4 3-3 4 4', geraet: 'M4 15h16v4H4zM6 15l12-9M7 19v2M17 19v2',
    links: 'M4 11a8 8 0 1 1 3 6.3M4 4v7h7', rechts: 'M20 11a8 8 0 1 0-3 6.3M20 4v7h-7', ecken: 'M6 3v15h15M3 6h15v15', eckenAuto: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', ganz: 'M4 4h16v16H4z', folge: 'M4 5h6v8H4zM14 11h6v8h-6zM14 6h4l-2-2M10 18H6l2 2', neufoto: 'M4 8h3l2-3h6l2 3h3v11H4zM9 13a3 3 0 1 0 3-3M12 8v4', weg: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
    bild: 'M12 4v16M12 4a8 8 0 0 1 0 16M12 20a8 8 0 0 1 0-16', text: 'M5 6V4h14v2M12 4v16M9 20h6', teilen: 'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8', laden: 'M12 3v12M7 10l5 5 5-5M5 21h14', zip: 'M6 3h9l4 4v14H6zM10 3v2h2v2h-2v2h2v2h-2v3h2v-3', seite: 'M7 3h8l4 4v10H7zM5 7v14h10M11 10a3 3 0 1 1 3 3', ki: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', haken: 'M5 12l5 5 9-10', vor: 'M15 6l-6 6 6 6', nach: 'M9 6l6 6-6 6' };
  function svg(d, c, g) { return '<svg width="' + (g || 16) + '" height="' + (g || 16) + '" viewBox="0 0 24 24" fill="none" stroke="' + (c || 'currentColor') + '" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-kein-strich><path d="' + d + '"></path></svg>'; }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; e.dataset.keinUe = ''; return e; }
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var GRUPPEN = [{ id: 'aufnahme', d: P.kamera, c: '#E0231B' }, { id: 'seite', d: P.ecken, c: '#555b66' }, { id: 'bild', d: P.bild, c: '#d4a000' }, { id: 'text', d: P.text, c: '#1d4ed8' }, { id: 'ausgabe', d: P.teilen, c: '#0f766e' }, { id: 'ki', d: P.ki, c: '#e8870b' }];

  var SC = function () { return window.WFP && window.WFP.Scanner; };
  var ST = function () { var s = SC(); return s && s.zustand(); };
  var akt = function () { var s = ST(); return s && s.seiten[s.akt]; };
  var SB = function () { return window.WFP.ScanBild; };

  /* ---------- Gemerkt: Qualität, „Durchsuchbar“ ---------- */
  var MERK = 'wpp_scan_v1', STUFEN = { 300: 0.8, 200: 0.85, 150: 0.85 };
  function gemerkt() { try { return JSON.parse(localStorage.getItem(MERK) || '{}') || {}; } catch (_) { return {}; } }
  function merken(x) { try { localStorage.setItem(MERK, JSON.stringify(Object.assign(gemerkt(), x))); } catch (_) {} }
  function dpiWahl() { var d = gemerkt().dpi; return STUFEN[d] ? +d : 300; }   // ab Werk „Scharf“ (gemessen, siehe docs/SCAN-ANSICHT.md)
  function durchAbWerk() { var m = gemerkt().durch; if (typeof m === 'boolean') return m; return !window.WPPOcr || window.WPPOcr.an(); }

  /* ---------- Gerade ziehen (Rechnung: native-scan-gerade.js) ----------
     Je Seite s.wppGerade: nichts = von selbst · { an: false } = aus · { grad: n } = von Hand (Grad der Zeilen, die Korrektur ist −n). */
  var G = function () { return window.WPPScanGerade; }, bildDaten = function (c) { return c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height); };
  function geradeAuto(s) {
    var k = JSON.stringify([s.ecken, ST().format]), a = s.wppAuto; if (a && a.k === k) return a;
    var t0 = performance.now(), sb = SB(), m = sb.seitenMass(s.ecken, ST().format, 72), f = G().BREIT / Math.min(m.W, m.H), img = sb.__wppKernEntzerren(bildDaten(s.foto), s.ecken, Math.round(m.W * f), Math.round(m.H * f));
    a = G().schaetzen(img); a.k = k; a.ms = Math.round(performance.now() - t0); return s.wppAuto = a;
  }
  /* Füllt das Blatt das ganze Bild (Einzugscanner), gibt es keinen Rand. Das Modell des Kerns hält dann gern den Textblock für das Blatt und verzerrt
     die Seite. Ist der Bildrand ringsum so hell wie das Papier, ist das ganze Bild die Seite. */
  function fuelltBild(c) {
    var W = 160, H = Math.max(1, Math.round(W * c.height / c.width)), k = document.createElement('canvas'); k.width = W; k.height = H; var x = k.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, W, H);
    var img = x.getImageData(0, 0, W, H), d = img.data, p = G().papier(img), hell = function (a, b) { var o = (a * W + b) * 4; return d[o] > p[0] * 0.88 && d[o + 1] > p[1] * 0.88 && d[o + 2] > p[2] * 0.88 ? 1 : 0; }, n = [0, 0, 0, 0], q;
    for (q = 0; q < W; q++) { n[0] += hell(1, q) / W; n[1] += hell(H - 2, q) / W; } for (q = 0; q < H; q++) { n[2] += hell(q, 1) / H; n[3] += hell(q, W - 2) / H; }
    return p[1] > 90 && Math.min.apply(null, n) > 0.85;   // jede Seite für sich: ein Streifen Tisch an einer Kante genügt, um dem Kern zu glauben
  }
  function winkelVon(s) { if (!s || !s.ecken || s.kiBild || !G() || alt('schief')) return 0; var w = s.wppGerade; if (w && w.an === false) return 0; return w && w.grad != null ? w.grad : geradeAuto(s).grad; }
  function winkelNeu(s, w) { s.wppGerade = w; s._vk = null; s.ocr = null; s.aenderungen = {}; s.stil = {}; }   // wie der Kern beim Ziehen der Ecken: erkannter Text gilt nicht mehr
  function eckenUnsicher(s) { return !!(s.erkennung && !s.erkennung.sicher && !s.manuell && !s.wppPasst); }
  function winkelUnsicher(s) { return !!(s.ecken && !s.kiBild && !s.wppGerade && !s.wppPasst && G() && geradeAuto(s).stand === 'unklar'); }
  function unsicher(s) { return eckenUnsicher(s) || winkelUnsicher(s); }
  function geradeAnbinden() {
    var sb = SB(); if (!sb || sb.__wppKernEntzerren) return; var kern = sb.__wppKernEntzerren = sb.entzerren;
    var entscheiden = sb.entscheiden; sb.entscheiden = function (ein, w, h) {
      var r = entscheiden.call(sb, ein, w, h), st = ST(), l = st ? st.seiten.filter(function (x) { return !x.ecken; }) : [], s = l.length === 1 ? l[0] : akt();
      return r.sicher || !s || !s.foto || s.foto.width !== w || s.foto.height !== h || alt('randRaten') || !fuelltBild(s.foto) ? r : { ecken: sb.ganz(w, h), quelle: 'ganz', sicher: true, grund: 'Das Blatt füllt das ganze Bild' };
    };
    // Der Kern reicht s.ecken durch: daran ist die Seite zu erkennen (Kopien aus seiteFuer tragen den Winkel selbst)
    sb.entzerren = function (src, e, W, H) { var st = ST(), s = st && st.seiten.find(function (x) { return x.ecken === e; }), w = e.wppGrad != null ? e.wppGrad : s ? winkelVon(s) : 0; return w ? G().raender(kern.call(sb, src, G().ecken(e, W, H, w), W, H), w) : kern.call(sb, src, e, W, H); };
  }

  /* ---------- Originalfoto in voller Auflösung ---------- */
  var DATEI = new WeakMap(), wartend = [];
  function dateienMerken(liste) { for (var f of Array.from(liste || [])) if (f && f.size) wartend.push(f); if (wartend.length > 400) wartend.splice(0, wartend.length - 400); }
  function dateienZuordnen() { var s = ST(); if (!s) return; s.seiten.forEach(function (x) { if (DATEI.has(x)) return; var i = wartend.findIndex(function (f) { return f.name === x.name; }); DATEI.set(x, i >= 0 ? wartend.splice(i, 1)[0] : null); }); }
  /* Wie viele Punkte je Zoll trägt das Blatt im Foto (bei einer langen Fotokante von `kante` Punkten)? */
  function dpiImFoto(s, kante) {
    var m = SB().seitenMass(s.ecken, ST().format, 72), e = s.ecken, l = function (a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    var breit = Math.max(l(e[0], e[1]), l(e[3], e[2])), hoch = Math.max(l(e[0], e[3]), l(e[1], e[2]));
    return Math.max(breit / (m.W / 72), hoch / (m.H / 72)) * (kante || Math.max(s.foto.width, s.foto.height)) / Math.max(s.foto.width, s.foto.height);
  }
  /* Maße der Originaldatei ohne sie zu behalten: einmal dekodieren, gleich freigeben (nur die Zahl bleibt) */
  async function kanteMessen(s) { var f = DATEI.get(s); if (!f || KANTE.has(s)) return; KANTE.set(s, 0); var m = await masse(f); if (m) { KANTE.set(s, Math.max(m[0], m[1])); return; } try { var b = await lesen(f); KANTE.set(s, Math.max(b.width, b.height)); b.close && b.close(); } catch (_) {} }
  /* [breit, hoch] aus dem Kopf von JPEG oder PNG, ohne das Bild zu entpacken (50 MP = 200 MB) */
  async function masse(f) {
    try { var v = new DataView(await f.slice(0, 262144).arrayBuffer()), n = v.byteLength, i = 2, m;
      if (v.getUint32(0) === 0x89504e47) return [v.getUint32(16), v.getUint32(20)]; if (v.getUint16(0) !== 0xffd8) return null;
      while (i + 9 < n && v.getUint8(i) === 0xff) { m = v.getUint8(i + 1); if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [v.getUint16(i + 7), v.getUint16(i + 5)]; i += 2 + v.getUint16(i + 2); }
    } catch (_) {} return null;
  }
  /* Reicht der Arbeitsspeicher für diese Originaldatei? Gemessen (tools/native/scan-speicher.mjs): App ~200 MB, der Kern hält jedes Foto mit 2400 Punkten
     offen (~17 MB je Seite), das Rechnen einer Seite mit 300 dpi samt noch nicht weggeräumter Zwischenbilder ~400 MB, dazu das entpackte Original
     (4 Byte je Punkt). Grenze nach dem, was das Gerät angibt: 2 GB 600, 4 GB (auch Geräte mit 6) 1000, sonst 1600 MB. */
  async function passtInSpeicher(datei) {
    var m = await masse(datei), mp = m ? m[0] * m[1] / 1e6 : datei.size / 3e5, foto = ST().seiten.reduce(function (n, x) { return n + (x.foto ? x.foto.width * x.foto.height * 4 / 1048576 : 0); }, 0);
    var g = navigator.deviceMemory || 8; return alt('ohneGrenze') || foto + mp * 4 + 600 <= (g <= 2 ? 600 : g <= 4 ? 1000 : 1600);
  }
  async function lesen(datei) {
    var b = await createImageBitmap(datei, { imageOrientation: 'from-image' }); return b;
  }
  var KANTE = new WeakMap(), hoechstens = function (dpi, da) { return alt('hochrechnen') ? dpi : Math.max(72, Math.floor(Math.min(dpi, da))); };   // nie hochrechnen
  /* Seite zum Ausgeben: { s, dpi } – s ist eine Kopie mit dem Foto in der nötigen Auflösung (nie größer als das Original), dpi die wirkliche. */
  async function seiteFuer(s, dpi) {
    var da = dpiImFoto(s), klein = Math.max(s.foto.width, s.foto.height), datei = DATEI.get(s);
    if (dpi <= da || !datei || s.kiBild || alt('ohneOriginal')) return { s: s, dpi: hoechstens(dpi, da) };
    if (!await passtInSpeicher(datei)) return { s: s, dpi: hoechstens(dpi, da), knapp: true };   // lieber etwas gröber als ein Absturz; wird gesagt
    var b; try { b = await lesen(datei); } catch (_) { return { s: s, dpi: hoechstens(dpi, da) }; }
    var gross = Math.max(b.width, b.height); KANTE.set(s, gross);
    // gleiche Lage wie das kleine Foto? sonst passen die Ecken nicht
    if (gross <= klein || Math.abs(b.width / b.height - s.foto.width / s.foto.height) > 0.01) { b.close && b.close(); return { s: s, dpi: hoechstens(dpi, da) }; }
    var ziel = Math.min(gross, Math.ceil(klein * dpi / da)), f = ziel / gross, c = document.createElement('canvas');
    c.width = Math.round(b.width * f); c.height = Math.round(b.height * f);
    var x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); b.close && b.close();
    // Der Kern braucht nur die Bildpunkte: einmal holen, Leinwand gleich frei (sonst läge das große Bild doppelt da)
    var fx = c.width / s.foto.width, fy = c.height / s.foto.height, daten = bildDaten(c), blatt = { width: c.width, height: c.height, getContext: function () { return { getImageData: function () { var d = daten; daten = null; return d; } }; } }; c.width = c.height = 0;
    var neu = Object.assign({}, s, { foto: blatt, ecken: s.ecken.map(function (p) { return [p[0] * fx, p[1] * fy]; }) }); neu.ecken.wppGrad = winkelVon(s);
    return { s: neu, dpi: Math.floor(Math.min(dpi, da * ziel / klein) + 0.01), frei: function () { daten = null; } };
  }
  async function jpeg(c, q) { return new Uint8Array(await (await new Promise(function (r) { c.toBlob(r, 'image/jpeg', q); })).arrayBuffer()); }

  /* ---------- Gleichmäßiger Untergrund ----------
     Der Filter des Kerns schätzt das Papier auf dem GESCHÄRFTEN Bild: neben Schrift und Linien überschwingt die Schärfe, das Papier gilt dort
     als heller, und beim Teilen bleiben graue Wolken stehen (Befund HS-WPP an den Fotos des Aufbaus). Hier: Papier am ungeschärften Bild
     schätzen (Kacheln wie „Seiten putzen“, dunkle Flächen aus der Nachbarschaft), ausgleichen, fast Weißes weiß – Farben bleiben –, dann
     schärft und rechnet der Kern wie bisher. Kern byte-gleich: nur WFP.ScanBild.filtern bekommt eine Hülle. */
  function ebnen(img, grau) {
    var d = img.data, w = img.width, h = img.height, k = Math.max(8, Math.round(w / 52)), nw = Math.ceil(w / k), nh = Math.ceil(h / k), n = nw * nh, i, j, x, y;
    var m = new Float32Array(n), farbe = [new Float32Array(n), new Float32Array(n), new Float32Array(n)], hist = new Uint32Array(256), schritt = Math.max(1, Math.floor(k / 16));
    for (j = 0; j < nh; j++) for (i = 0; i < nw; i++) {
      hist.fill(0); var z = 0, x1 = Math.min(w, (i + 1) * k), y1 = Math.min(h, (j + 1) * k), p, l;
      for (y = j * k; y < y1; y += schritt) for (x = i * k; x < x1; x += schritt) { p = (y * w + x) * 4; l = (d[p] * 77 + d[p + 1] * 150 + d[p + 2] * 29) >> 8; hist[l]++; z++; }
      var oben = 255, s = 0; while (oben > 0 && (s += hist[oben]) < z * 0.1) oben--;
      var unten = oben * 0.93, sum = [0, 0, 0], za = 0;
      for (y = j * k; y < y1; y += schritt) for (x = i * k; x < x1; x += schritt) { p = (y * w + x) * 4; l = (d[p] * 77 + d[p + 1] * 150 + d[p + 2] * 29) >> 8; if (l >= unten) { sum[0] += d[p]; sum[1] += d[p + 1]; sum[2] += d[p + 2]; za++; } }
      for (p = 0; p < 3; p++) farbe[p][j * nw + i] = sum[p] / za; m[j * nw + i] = (sum[0] * 77 + sum[1] * 150 + sum[2] * 29) / 256 / za;
    }
    // Kacheln ohne Papier (Stempelfläche, Bild, dicke Schrift): deutlich dunkler als die hellste in der Nachbarschaft → aus dem Papier ringsum
    var gut = new Uint8Array(n), R = 4;
    for (j = 0; j < nh; j++) for (i = 0; i < nw; i++) { var mx = 0; for (y = Math.max(0, j - R); y <= Math.min(nh - 1, j + R); y++) for (x = Math.max(0, i - R); x <= Math.min(nw - 1, i + R); x++) mx = Math.max(mx, m[y * nw + x]); gut[j * nw + i] = m[j * nw + i] >= mx * 0.86 ? 1 : 0; }
    var glatt = function (a, nur) { var b = new Float32Array(n); for (j = 0; j < nh; j++) for (i = 0; i < nw; i++) { var s = 0, c = 0, r = nur && !gut[j * nw + i] ? R : 1; for (y = Math.max(0, j - r); y <= Math.min(nh - 1, j + r); y++) for (x = Math.max(0, i - r); x <= Math.min(nw - 1, i + r); x++) if (!nur || gut[y * nw + x]) { s += a[y * nw + x]; c++; } b[j * nw + i] = c ? s / c : a[j * nw + i]; } return b; };
    farbe = farbe.map(function (a) { return glatt(glatt(a, true), false); });
    // Farbiges Papier (rosa Formular) behält seinen Ton, fast weißes wird neutral
    var mit = farbe.map(function (a) { var s = 0; for (i = 0; i < n; i++) s += a[i]; return s / n; }), max = Math.max.apply(null, mit), min = Math.min.apply(null, mit), bunt = max > 0 && (max - min) / max > 0.16;
    for (y = 0; y < h; y++) {
      var fy = Math.min(nh - 1, Math.max(0, (y + 0.5) / k - 0.5)), y0 = fy | 0, yb = Math.min(nh - 1, y0 + 1), ty = fy - y0;
      for (x = 0; x < w; x++) {
        var fx = Math.min(nw - 1, Math.max(0, (x + 0.5) / k - 0.5)), x0 = fx | 0, xb = Math.min(nw - 1, x0 + 1), tx = fx - x0, a = y0 * nw + x0, b = y0 * nw + xb, c = yb * nw + x0, e = yb * nw + xb, q = (y * w + x) * 4;
        var g0 = (farbe[0][a] * (1 - tx) + farbe[0][b] * tx) * (1 - ty) + (farbe[0][c] * (1 - tx) + farbe[0][e] * tx) * ty, g1 = (farbe[1][a] * (1 - tx) + farbe[1][b] * tx) * (1 - ty) + (farbe[1][c] * (1 - tx) + farbe[1][e] * tx) * ty, g2 = (farbe[2][a] * (1 - tx) + farbe[2][b] * tx) * (1 - ty) + (farbe[2][c] * (1 - tx) + farbe[2][e] * tx) * ty;
        if (bunt) { var gm = Math.max(g0, g1, g2); g0 = g1 = g2 = gm; }
        var v0 = d[q] * 255 / Math.max(30, g0), v1 = d[q + 1] * 255 / Math.max(30, g1), v2 = d[q + 2] * 255 / Math.max(30, g2), hoch = Math.max(v0, v1, v2), tief = Math.min(v0, v1, v2), L = (v0 * 77 + v1 * 150 + v2 * 29) / 256 / 255;
        if (L < 0.9) { var t2 = Math.pow(L / 0.9, 0.3); v0 *= t2; v1 *= t2; v2 *= t2; }   // Schrift etwas kräftiger, wie im Kern
        else if (!bunt) { var u = Math.min(1, (L - 0.9) / 0.06) * Math.max(0, 1 - Math.max(0, hoch - tief - 16) / 24); v0 += (255 - v0) * u; v1 += (255 - v1) * u; v2 += (255 - v2) * u; }
        if (grau) v0 = v1 = v2 = (v0 * 77 + v1 * 150 + v2 * 29) / 256;
        d[q] = v0; d[q + 1] = v1; d[q + 2] = v2;   // Uint8ClampedArray begrenzt selbst
      }
    }
    return img;
  }
  function filterAnbinden() {
    var sb = window.WFP && window.WFP.ScanBild; if (!sb || sb.__wppEben) return; var kern = sb.filtern; sb.__wppEben = true;
    sb.filtern = function (img, modus, opt) { if (alt('kernFilter')) return kern.call(sb, img, modus, opt); if (modus && modus !== 'original') ebnen(img, modus === 'grau');
      return modus === 'dokument' || modus === 'sw' ? kern.call(sb, img, modus, opt) : streifen(img, function (teil) { kern.call(sb, teil, 'original', opt); }); };
  }
  /* Schärfe, Helligkeit und Kontrast sehen nur die nächsten Punkte: in Streifen gerechnet braucht der Kern statt fünf Zwischenbildern der ganzen Seite
     (~170 MB bei 300 dpi) nur die eines Streifens. Drei Zeilen Überstand auf jeder Seite, darum Punkt für Punkt dasselbe Bild. */
  function streifen(img, tun) {
    var w = img.width, h = img.height, d = img.data, hoch = 400, rand = 3, z = w * 4; if (h <= hoch * 1.5 || alt('ohneStreifen')) { tun(img); return img; }
    var davor = null; for (var y = 0; y < h; y += hoch) { // die letzten Zeilen des vorigen Streifens sind schon fertig gerechnet – ihr Ausgangsstand liegt in `davor`
      var a = Math.max(0, y - rand), b = Math.min(h, y + hoch + rand), ende = Math.min(h, y + hoch), t = new Uint8ClampedArray((b - a) * z); t.set(d.subarray(a * z, b * z)); if (davor) t.set(davor, 0);
      davor = d.slice((ende - rand) * z, ende * z); tun({ data: t, width: w, height: b - a }); d.set(t.subarray((y - a) * z, (ende - a) * z), y * z); }
    return img;
  }

  /* ---------- PDF bauen (Seite für Seite, Zwischenbilder gleich frei) ---------- */
  var ocrPasst = function (s) { return s.ocr && s.ocr.schluessel === JSON.stringify([s.ecken, s.drehung, ST().format]); };
  var zeilenText = function (s, i) { return s.aenderungen && Object.prototype.hasOwnProperty.call(s.aenderungen, i) ? s.aenderungen[i] : s.ocr.zeilen[i].text; };
  async function schriftFuer(pdf, texte) {
    var L = window.PDFLib, helv = await pdf.embedFont(L.StandardFonts.Helvetica); try { texte.forEach(function (x) { helv.encodeText(x); }); return helv; } catch (_) { /* nicht-lateinisch: Noto Sans, ganz eingebettet */ }
    if (!window.fontkit) await new Promise(function (res, rej) { var sc = document.createElement('script'); sc.src = 'vendor/fontkit.umd.min.js'; sc.onload = res; sc.onerror = function () { rej(new Error('Schrift lädt nicht')); }; document.head.appendChild(sc); });
    pdf.registerFontkit(window.fontkit); return pdf.embedFont(new Uint8Array(await (await fetch('vendor/fonts/NotoSans-Regular.ttf')).arrayBuffer()), { subset: false });
  }
  async function pdfBauen(melde) {
    var st = ST(), L = window.PDFLib, seiten = st.seiten.filter(function (s) { return s.ecken; }), n = seiten.length, dpi = dpiWahl(), schritte = [], i, s;
    for (i = 0; i < n; i++) { s = seiten[i]; if ((st.durchsuchbar || s.ausgabe === 'kopie') && !ocrPasst(s)) { melde(i / n / 2, t('liest', { i: i + 1, n: n })); await SC().ocrSeite(s); } }   // 200 dpi: 300 brachte gemessen kaum weniger Zeichenfehler, aber 40 % mehr Zeit
    var pdf = await L.PDFDocument.create(), texte = [];
    seiten.forEach(function (x) { if (st.durchsuchbar && x.ocr && x.ausgabe !== 'kopie') x.ocr.zeilen.forEach(function (_, k) { texte.push(zeilenText(x, k)); }); });
    var font = texte.length ? await schriftFuer(pdf, texte) : null;
    for (i = 0; i < n; i++) {
      s = seiten[i]; melde(0.5 + i / n / 2, t('rechnet', { i: i + 1, n: n })); await new Promise(function (r) { setTimeout(r, 0); });
      if (s.ausgabe === 'kopie' && s.ocr) {   // „Kopie (sauberer Text)“: der Kern setzt sie selbst
        var alle = st.seiten, b; st.seiten = [s]; try { b = await SC().pdfBauen(); } finally { st.seiten = alle; }
        var q = await L.PDFDocument.load(b); (await pdf.copyPages(q, q.getPageIndices())).forEach(function (p) { pdf.addPage(p); }); continue;
      }
      var g = await seiteFuer(s, dpi), r = SC().seiteRechnen(g.s, g.dpi, true), img = await pdf.embedJpg(await jpeg(r.canvas, STUFEN[dpi]));
      schritte.push({ knapp: !!g.knapp, grad: winkelVon(s), dpi: g.dpi, px: [r.canvas.width, r.canvas.height] }); r.canvas.width = r.canvas.height = 0; if (g.frei) g.frei();
      var pw = r.seite[0], ph = r.seite[1], p = pdf.addPage([pw, ph]); p.drawImage(img, { x: 0, y: 0, width: pw, height: ph });
      if (st.durchsuchbar && s.ocr) s.ocr.zeilen.forEach(function (z, k) {   // unsichtbare Textebene an der Grundlinie, wie im Kern
        var x = zeilenText(s, k); if (!x) return; var l = SB().zeilenLage(z, pw, ph), w1 = font.widthOfTextAtSize(x, 1) || 1;
        try { p.drawText(x, { x: l.x, y: ph - l.y, size: Math.max(1, Math.min(l.fs, l.laenge / w1)), font: font, opacity: 0, rotate: L.degrees(-l.winkel * 180 / Math.PI) }); } catch (_) {}
      });
    }
    pdf.setProducer('Workfloh PDF'); pdf.setCreator('Workfloh PDF · Scannen');   // Kennzeichen für BookLedgerPro – nicht ändern
    API.letzte = { seiten: schritte }; return pdf.save();
  }
  /* ---------- Ausgeben ---------- */
  var groesse = function (n) { return n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', idx() === 1 ? '.' : ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; };
  var groesseRund = function (n) { return n >= 943718 ? groesse(n) : Math.max(10, Math.round(n / 10240) * 10) + ' KB'; };
  var dateiName = function () { return String(ST().name).replace(/[\\/:*?"<>|]+/g, '_').trim() || 'Scan'; };
  var laeuft = false;
  async function bauen() {
    if (laeuft) return null; laeuft = true; var o = ST().opt, fb = o.fortschritt(t('baut'));
    try { return await pdfBauen(function (a, x) { fb.setze(a, x); }); } catch (e) { console.error(e); o.toast('⚠️ ' + (e.message || e)); return null; } finally { fb.zu(); laeuft = false; }
  }
  /* Wurde wegen des Speichers gröber gerechnet, steht das in der letzten Meldung (die Meldung „abgelegt“ käme sonst darüber) */
  function knappText() { var k = API.letzte ? API.letzte.seiten.filter(function (x) { return x.knapp; }) : []; return k.length ? t('knapp', { n: k.length, d: Math.min.apply(null, k.map(function (x) { return x.dpi; })) }) : ''; }
  function standJetzt() { var s = ST(); return JSON.stringify([s.name, s.format, s.seiten.map(function (p) { return [p.id, p.ecken, p.drehung, p.filter, p.hell, p.kontrast, p.schaerfe, p.aenderungen, p.ausgabe, p.wppGerade]; })]); }
  async function ablegen(b) { var s = ST(); if (!s.opt.ablegen) return false; try { s.abgelegt = await s.opt.ablegen(b, { name: s.name, id: s.abgelegt || null }); s.wppStand = standJetzt(); return true; } catch (e) { s.opt.toast('⚠️ ' + (e.message || e)); return false; } }
  async function ausgeben(art) {
    var s = ST(); if (!s || !s.seiten.length || !s.seiten.every(function (x) { return x.ecken; })) return; var o = s.opt;
    if (art === 'zip') {
      var fz = o.fortschritt(t('zip')), l = []; try {
        for (var i = 0; i < s.seiten.length; i++) { fz.setze(i / s.seiten.length, t('rechnet', { i: i + 1, n: s.seiten.length })); await new Promise(function (r) { setTimeout(r, 0); }); var x = s.seiten[i], c, g = null; if (x.ausgabe === 'kopie' && x.ocr) c = SC().kopieRechnen(x, dpiWahl()).canvas; else { g = await seiteFuer(x, dpiWahl()); c = SC().seiteRechnen(g.s, g.dpi, true).canvas; } l.push({ name: dateiName() + ' - Seite ' + String(i + 1).padStart(2, '0') + '.jpg', bytes: await jpeg(c, STUFEN[dpiWahl()]) }); if (g && g.frei) g.frei(); }
        o.laden(dateiName() + '.zip', window.WFP.Zip.zip(l), 'application/zip'); o.toast(t('bilder', { n: l.length }));
      } catch (e) { o.toast('⚠️ ' + (e.message || e)); } finally { fz.zu(); } return;
    }
    if (art === 'fertig') { var offen = s.seiten.filter(unsicher).length; if (offen && !await o.frage(t('offenT'), '<p>' + esc(t('offenS', { n: offen })) + '</p>', t('trotzdem'), t('zurueck'))) return; }
    var b = await bauen(); if (!b || !ST()) return;
    if (art === 'laden') { o.laden(dateiName() + '.pdf', b, 'application/pdf'); var ab = await ablegen(b); o.toast([ab ? t('abgelegt', { f: dateiName() + '.pdf' }) : dateiName() + '.pdf', knappText()].filter(Boolean).join(' · ')); return; }
    if (art === 'teilen') {
      await ablegen(b); var file = new File([b], dateiName() + '.pdf', { type: 'application/pdf' }), kann = navigator.canShare && navigator.canShare({ files: [file] }), titel = s.name;
      o.dialog('<h2 data-kein-ue>' + esc(t('teilen')) + '</h2><p data-kein-ue>' + esc(t('istFertig', { g: groesse(b.length) }) + ' ' + knappText()) + '</p><div class="zeile" data-kein-ue><button class="knopf" data-x>' + esc(t('zu')) + '</button><button class="knopf" data-dl>' + esc(t('laden')) + '</button>' + (kann ? '<button class="knopf rot" data-jetzt>' + esc(t('jetztTeilen')) + '</button>' : '') + '</div>', function (d, zu) {
        d.querySelector('[data-x]').onclick = zu; d.querySelector('[data-dl]').onclick = function () { o.laden(file.name, b, 'application/pdf'); zu(); };
        var j = d.querySelector('[data-jetzt]'); if (j) j.onclick = function () { navigator.share({ files: [file], title: titel }).catch(function () {}); zu(); };
      }); return;
    }
    // Fertig: erst übergeben, dann schließen – scheitert es, bleibt der Scan offen und nichts ist verloren
    s.el.hidden = true; window.WPPDokument.leisteGast(null);
    // Mehrere Seiten: über opt.ablegen, damit „Stapel prüfen“ den Scan nach dem Schließen kennt (native-stapel.mjs); fertig() ersetzt dann dasselbe Dokument
    try { if (s.seiten.length > 1 && !s.abgelegt) await ablegen(b); await o.fertig(b, { name: s.name, id: s.abgelegt || null }); SC().schliessen(); if (knappText()) o.toast(knappText()); }
    catch (e) { console.error(e); if (ST() === s) { s.el.hidden = false; gastSetzen(); } o.toast('⚠️ ' + (e.message || e)); }
  }

  /* ---------- Tafeln der Unterleiste ---------- */
  function knopf(id, tun, x) { x = x || {}; var b = el('button', 'wpp-uk wpp-sa-k' + (x.haupt ? ' haupt' : ''), svg(P[id] || P.haken) + '<span>' + esc(x.wort || t(id)) + '</span>'); b.type = 'button'; b.dataset.scan = id; b.setAttribute('aria-label', x.wort || t(id)); b.title = x.wort || t(id); if (x.an != null) b.setAttribute('aria-pressed', String(!!x.an)); if (x.aus) { b.disabled = true; b.title = t('ohne'); } b.onclick = tun; return b; }
  function reihe() { var r = el('div', 'wpp-sa-reihe'); Array.from(arguments).forEach(function (k) { if (k) r.append(k); }); return r; }
  var kern = function (sel) { var s = ST(); return s && s.el.querySelector(sel); };
  function ansicht(a) { var s = ST(); if (!s || s.ansicht === a) return; s.ansicht = a; s.textModus = false; s.vergleich = 'original'; SC().zeichne(); }
  function kernTun(a, sel) { ansicht(a); var b = kern(sel); if (b) b.click(); }
  function tafel(id) {
    var s = ST(), p = akt(), aus = !p || !p.ecken, w = el('div', 'wpp-sa-tafel'); w.dataset.tafel = id;
    if (id === 'aufnahme') { w.append(reihe(knopf('kamera', function () { zuTafel(); kern('[data-in-kamera]').click(); }), knopf('galerie', function () { zuTafel(); kern('[data-in-galerie]').click(); }), window.ProScanner && window.ProScanner.verfuegbar() ? knopf('geraet', async function () { zuTafel(); var f = await window.ProScanner.waehlen(); if (f.length) SC().hinzu(f); }) : null)); return w; }
    if (id === 'seite') {
      var zuschnitt = s.ansicht === 'zuschnitt';
      w.append(reihe(knopf('links', function () { kernTun('ergebnis', '[data-dreh="-1"]'); }, { aus: aus }), knopf('rechts', function () { kernTun('ergebnis', '[data-dreh="1"]'); }, { aus: aus }), knopf('ecken', function () { ansicht(zuschnitt ? 'ergebnis' : 'zuschnitt'); neuTafel(); }, { aus: aus, an: !aus && zuschnitt }),
        !aus && zuschnitt ? knopf('eckenAuto', function () { kernTun('zuschnitt', '[data-auto]'); }) : null, !aus && zuschnitt ? knopf('ganz', function () { kernTun('zuschnitt', '[data-ganz]'); }) : null,
        knopf('folge', function () { s.el.classList.toggle('wpp-sa-folge'); neuTafel(); }, { aus: aus, an: s.el.classList.contains('wpp-sa-folge') }),
        knopf('neufoto', function () { if (!p) return; zuTafel(); s.ersetze = p.id; kern('[data-in-kamera]').click(); }, { aus: aus }), knopf('weg', function () { kernTun('ergebnis', '[data-weg]'); neuTafel(); }, { aus: aus })));
      geradeTafel(w, s, p, aus); return w;
    }
    if (id === 'bild') {
      var chips = reihe(); chips.setAttribute('role', 'radiogroup'); ['original', 'farbe', 'grau', 'dokument', 'sw'].forEach(function (f) { var b = el('button', 'wpp-sa-chip', esc(t(f))); b.type = 'button'; b.dataset.scanFilter = f; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(!aus && p.filter === f)); b.disabled = aus; if (aus) b.title = t('ohne'); b.onclick = function () { kernTun('ergebnis', '[data-filter="' + f + '"]'); neuTafel(); }; chips.append(b); });
      w.append(chips);
      [['hell', -100], ['kontrast', -100], ['schaerfe', 0]].forEach(function (r) {
        var v = aus ? (r[0] === 'schaerfe' ? 40 : 0) : r[0] === 'schaerfe' && p.schaerfe == null ? 40 : p[r[0]], z = el('label', 'wpp-sa-regler', '<span>' + esc(t(r[0])) + '</span><input type="range" min="' + r[1] + '" max="100" step="5" value="' + v + '" data-scan-regler="' + r[0] + '"' + (aus ? ' disabled' : '') + '><output>' + v + '</output>'), i = z.querySelector('input'), o = z.querySelector('output');
        i.oninput = function () { o.textContent = i.value; };
        i.onchange = function () { ansicht('ergebnis'); var k = kern('[data-' + r[0] + ']'); if (!k) return; k.value = i.value; k.dispatchEvent(new Event('input')); k.dispatchEvent(new Event('change')); };
        w.append(z);
      });
      if (s.seiten.length > 1) w.append(reihe(knopf('alle', function () { kernTun('ergebnis', '[data-alle]'); }, { aus: aus })));
      return w;
    }
    if (id === 'ausgabe') {
      var fertig = s.seiten.length && s.seiten.every(function (x) { return x.ecken; }), name = el('label', 'wpp-sa-feld', '<span>' + esc(t('name')) + '</span><input data-scan-name value="' + esc(s.name) + '">');
      name.querySelector('input').oninput = function () { var v = this.value.trim(); if (v) { s.name = v; var k = kern('[data-name]'); if (k) k.value = v; } };
      var kf = kern('[data-format]'), form = el('label', 'wpp-sa-feld', '<span>' + esc(t('format')) + '</span><select data-scan-format>' + (kf ? kf.innerHTML : '') + '</select>'), fs = form.querySelector('select'); fs.value = s.format; delete form.dataset.keinUe;
      fs.onchange = function () { var k = kern('[data-format]'); k.value = fs.value; k.dispatchEvent(new Event('change')); neuTafel(); };
      var q = reihe(); q.classList.add('wpp-sa-stufen'); q.setAttribute('aria-label', t('quali')); q.setAttribute('role', 'radiogroup');
      [300, 200, 150].forEach(function (d) { var b = el('button', 'wpp-sa-chip', '<b>' + esc(t('q' + d)) + '</b><small>' + d + ' dpi</small><small data-scan-groesse="' + d + '">&nbsp;</small>'); b.type = 'button'; b.dataset.scanDpi = d; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(dpiWahl() === d)); b.onclick = function () { merken({ dpi: d }); scharfWeg(); neuTafel(); nachZeichnen(); }; q.append(b); });
      var h = el('label', 'wpp-sa-haken', '<input type="checkbox" data-scan-durch' + (s.durchsuchbar ? ' checked' : '') + '><span>' + esc(t('durch')) + '</span>'); h.querySelector('input').onchange = function () { s.durchsuchbar = this.checked; merken({ durch: this.checked }); var k = kern('[data-durch]'); if (k) k.checked = this.checked; };
      // „Automatisch“ sagt, was es genommen hat (wie der Kern) – eigene Zeile, nicht neben das Feld gequetscht
      var ist = s.format === 'auto' && p && p.ecken ? SB().seitenMass(p.ecken, 'auto', 72).format : '', wahl = ist && kf && kf.querySelector('option[value="' + ist + '"]'), hinweis = el('small', 'wpp-sa-ist', ist ? '→ ' + esc(wahl ? wahl.textContent : ist.toUpperCase()) + (ist === 'a4' ? ' · ' + esc(t('a5a6')) : '') : ''); hinweis.dataset.scanFormatIst = ist; hinweis.hidden = !ist;
      w.append(name, form, hinweis, q, h, reihe(knopf('fertig', function () { void ausgeben('fertig'); }, { haupt: true, aus: !fertig, wort: fertigWort() }), knopf('teilen', function () { void ausgeben('teilen'); }, { aus: !fertig }), knopf('laden', function () { void ausgeben('laden'); }, { aus: !fertig }), knopf('zip', function () { void ausgeben('zip'); }, { aus: !fertig })));
      w.insertBefore(el('small', 'wpp-sa-grenze'), h); w.querySelector('.wpp-sa-grenze').dataset.scanGrenze = ''; w.querySelector('.wpp-sa-grenze').hidden = true; grenzeZeigen(w, p); void groessenZeigen(w); return w;
    }
    return null;
  }
  /* „Gerade ziehen“: Haken (ab Werk an), Feinregler (die Korrektur in Grad, im Uhrzeigersinn), für alle */
  function geradeTafel(w, s, p, aus) {
    var weit = !aus && (p.wppAuto && p.wppAuto.stand === 'unklar' || Math.abs(winkelVon(p)) > 5) ? 15 : 5, an = aus || !(p.wppGerade && p.wppGerade.an === false), grad = aus ? 0 : -winkelVon(p), zahl = function (v) { return (Math.abs(v) < 0.05 ? 0 : v).toLocaleString(document.documentElement.lang || 'de', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '°'; };
    var h = el('label', 'wpp-sa-haken', '<input type="checkbox" data-scan-gerade' + (an ? ' checked' : '') + (aus ? ' disabled' : '') + '><span>' + esc(t('gerade')) + '</span>'), z = el('label', 'wpp-sa-regler', '<span>' + esc(t('winkel')) + '</span><input type="range" min="' + -weit + '" max="' + weit + '" step="0.1" value="' + grad.toFixed(1) + '" data-scan-winkel' + (aus || !an ? ' disabled' : '') + '><output>' + zahl(grad) + '</output>'), i = z.querySelector('input'), o = z.querySelector('output');
    h.querySelector('input').onchange = function () { winkelNeu(p, this.checked ? undefined : { an: false }); ansicht('ergebnis'); SC().zeichne(); neuTafel(); };
    // Beim Ziehen dreht sich nur die Anzeige, darüber ein Hilfsraster; gerechnet wird beim Loslassen
    i.oninput = function () { ansicht('ergebnis'); o.textContent = zahl(+i.value); var r = kern('[data-tafel="original"] [data-rahmen]'), b = r && r.querySelector('img[data-ergebnis]'); if (!b) return; r.style.overflow = 'hidden'; b.style.transform = 'rotate(' + (+i.value - grad) + 'deg)'; if (!r.querySelector('.wpp-sa-raster')) r.append(el('i', 'wpp-sa-raster')); };
    i.onchange = function () { var r = kern('.wpp-sa-raster'); if (r) r.remove(); winkelNeu(p, { grad: Math.round(-i.value * 100) / 100 }); i.blur(); SC().zeichne(); neuTafel(); };
    w.append(h, z); if (s.seiten.length > 1) w.append(reihe(knopf('alle', function () { var g = p.wppGerade; s.seiten.forEach(function (x) { if (x !== p && x.ecken && !x.kiBild) winkelNeu(x, g && Object.assign({}, g)); }); SC().zeichne(); neuTafel(); }, { aus: aus })));
  }
  function fertigWort() { var f = ST().opt.fertigText || ''; return f === 'Seiten anhängen' ? t('anhaengen') : f === 'Übernehmen' ? t('uebernehmen') : /bersetzen/.test(f) ? t('uebersetzen') : t('fertig'); }
/* „≈ 0,9 MB“ je Stufe: diese Seite klein (100 dpi) wirklich als JPEG gerechnet, mal gemessene Faktoren, mal Seitenzahl. Grob (± ein Sechstel; „Original“ mit Papierkorn etwas mehr). */
  var FAKTOR = { 150: 1.85, 200: 2.75, 300: 4.3 }, schaetzung = {};
  async function groessenZeigen(w) {
    var s = ST(), p = akt(); if (!p || !p.ecken) return; await kanteMessen(p); await new Promise(function (r) { setTimeout(r, 60); }); if (!w.isConnected || akt() !== p) return;
    var k = JSON.stringify([p.id, p.ecken, p.drehung, p.filter, p.hell, p.kontrast, p.schaerfe, s.format]);
    if (schaetzung.k !== k) { var c = SC().seiteRechnen(p, 100, true).canvas; schaetzung = { k: k, n: (await jpeg(c, 0.85)).length }; }
    [300, 200, 150].forEach(function (d) { var e = w.querySelector('[data-scan-groesse="' + d + '"]'); if (e) e.textContent = '≈ ' + groesseRund(schaetzung.n * FAKTOR[d] * (p.filter === 'original' ? 1.25 : 1) * s.seiten.length); });
    grenzeZeigen(w, p); // eine Zeile mehr: die Tafel rückt selbst nach oben (ResizeObserver in native-dokument.js)
  }
  /* „Das Foto gibt n dpi her“ – beim Neubauen der Tafel sofort (schon gemessen), damit sie nicht springt */
  function grenzeZeigen(w, p) {
    var g = w.querySelector('[data-scan-grenze]'), k = p && KANTE.get(p); if (!g || !k) return;
    var da = Math.max(72, dpiImFoto(p, k)), zeigen = da < 290 && dpiWahl() > da; g.hidden = !zeigen; g.textContent = zeigen ? t('grenze', { d: Math.floor(da) }) : '';
  }
  function zuTafel() { window.WPPDokument.unterZu(); }
  function neuTafel() { var u = document.getElementById('wppUnter'), id = u && u.dataset.gruppe; if (!u || !u.classList.contains('gast')) return; var n = tafel(id); if (n) { u.replaceChildren(n); window.WPPDokument.leisteNeu(); } }

  /* ---------- Kopf, Zoom ---------- */
  var kopf = null, zoom = 1;
  function kopfBauen(s) {
    var k = s.el.querySelector('.scan-kopf'), zu = k.querySelector('[data-schliessen]');
    kopf = el('div', 'wpp-sa-kopf', '<div class="wpp-sa-blaettern"><button type="button" class="wpp-rund" data-scan-vor aria-label="' + esc(t('vor')) + '">' + svg(P.vor) + '</button><span data-scan-seite></span><button type="button" class="wpp-rund" data-scan-nach aria-label="' + esc(t('nach')) + '">' + svg(P.nach) + '</button></div>'
      + '<span class="wpp-sa-befund" data-scan-befund></span><span class="wpp-sa-luecke"></span><button type="button" class="wpp-sa-chip" data-scan-unsicher></button><button type="button" class="wpp-uk wpp-sa-k haupt" data-scan-passt>' + svg(P.haken) + '<span>' + esc(t('passt')) + '</span></button>'
      + '<div class="wpp-dok-zoom" data-scan-zoom role="group" aria-label="Zoom"><button type="button" class="wpp-k28" data-scan-kleiner aria-label="' + esc(t('kleiner')) + '">−</button><button type="button" class="wpp-dok-prozent" data-scan-prozent title="' + esc(t('ganzeSeite')) + '">100 %</button><button type="button" class="wpp-k28" data-scan-groesser aria-label="' + esc(t('groesser')) + '">+</button></div>');
    k.insertBefore(kopf, zu); k.insertBefore(zu, k.firstChild);
    var q = function (x) { return kopf.querySelector(x); }, blatt = function (d) { var z = ST(); if (!z || !z.seiten[z.akt + d]) return; z.akt += d; z.textModus = false; zoom = 1; SC().zeichne(); };
    q('[data-scan-vor]').onclick = function () { blatt(-1); }; q('[data-scan-nach]').onclick = function () { blatt(1); };
    q('[data-scan-passt]').onclick = function () { var p = akt(); if (p) p.wppPasst = true; ansicht('ergebnis'); nachZeichnen(); };
    q('[data-scan-unsicher]').onclick = function () { var z = ST(), n = z.seiten.length; for (var i = 1; i <= n; i++) { var x = z.seiten[(z.akt + i) % n]; if (!unsicher(x)) continue; z.akt = z.seiten.indexOf(x); z.textModus = false; z.ansicht = eckenUnsicher(x) ? 'zuschnitt' : 'ergebnis'; zoom = 1; SC().zeichne(); return; } };
    q('[data-scan-kleiner]').onclick = function () { zoomSetzen(zoom / 1.25); }; q('[data-scan-groesser]').onclick = function () { zoomSetzen(zoom * 1.25); }; q('[data-scan-prozent]').onclick = function () { zoomSetzen(1); };
  }
  function kopfZeigen() {
    var s = ST(), p = akt(); if (!s || !kopf) return; var q = function (x) { return kopf.querySelector(x); }, n = s.seiten.length;
    q('.wpp-sa-blaettern').hidden = !n; q('[data-scan-seite]').textContent = n ? (s.akt + 1) + ' / ' + n : ''; q('[data-scan-seite]').title = n ? t('seite', { i: s.akt + 1, n: n }) : '';
    q('[data-scan-vor]').disabled = s.akt <= 0; q('[data-scan-nach]').disabled = s.akt >= n - 1;
    var z = p && p.ecken && s.ansicht === 'zuschnitt', b = q('[data-scan-befund]'), krumm = p && !z && winkelUnsicher(p), art = !p || p.kiBild ? '' : !p.ecken ? 'sucht' : krumm ? 'schief' : p.manuell ? 'hand' : eckenUnsicher(p) ? 'pruefen' : 'erkannt';
    b.dataset.scanBefund = art; b.textContent = art && (z || art === 'sucht' || krumm) ? t(art) : ''; q('[data-scan-passt]').hidden = !z && !krumm; q('[data-scan-zoom]').hidden = !(p && p.ecken && s.ansicht === 'ergebnis' && !krumm);
    var un = s.seiten.filter(function (x) { return x !== p && x.ecken && unsicher(x); }).length, ub = q('[data-scan-unsicher]'); ub.hidden = !un; ub.innerHTML = '? ' + un + ' ' + svg(P.nach, null, 12); ub.title = t('unsicher', { n: un }); ub.setAttribute('aria-label', ub.title);
    q('[data-scan-prozent]').textContent = Math.round(zoom * 100) + ' %';
  }
  function zoomSetzen(v, wo) {
    v = Math.max(1, Math.min(8, Math.round(v * 100) / 100)); var s = ST(), b = s && s.el.querySelector('[data-buehne]'); if (!b || s.ansicht !== 'ergebnis') return;
    var r = b.getBoundingClientRect(), x = wo ? wo.x - r.left : r.width / 2, y = wo ? wo.y - r.top : r.height / 2, fx = (b.scrollLeft + x) / b.scrollWidth, fy = (b.scrollTop + y) / b.scrollHeight;
    zoom = v; zoomAnwenden(); b.scrollLeft = fx * b.scrollWidth - x; b.scrollTop = fy * b.scrollHeight - y; kopfZeigen(); scharfBald();
  }
  function zoomAnwenden() {
    var s = ST(), b = s && s.el.querySelector('[data-buehne]'); if (!b) return; b.classList.toggle('wpp-sa-gross', zoom > 1 && s.ansicht === 'ergebnis');
    if (s.ansicht === 'ergebnis') b.querySelectorAll('[data-rahmen]').forEach(function (r) { if (!r.dataset.basis) { var rb = parseFloat(r.style.width), rh = parseFloat(r.style.height), f = b.clientHeight > 60 ? Math.min(1, (b.clientHeight - 8) / rh) : 1; /* der Kern zeichnet nie niedriger als 200 px – im niedrigen Fenster wäre das Blatt angeschnitten */ r.dataset.basis = rb * f + 'x' + rh * f; } var m = r.dataset.basis.split('x'); r.style.width = Math.round(m[0] * zoom) + 'px'; r.style.height = Math.round(m[1] * zoom) + 'px'; });
  }
  function gesten(b) {
    var sp = null, tipp = 0, ab = function (e) { return Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); };
    b.addEventListener('touchstart', function (e) { if (e.touches.length === 2 && ST() && ST().ansicht === 'ergebnis') { sp = { d: ab(e), z: zoom }; e.preventDefault(); } }, { passive: false });
    b.addEventListener('touchmove', function (e) { if (!sp || e.touches.length < 2) return; e.preventDefault(); zoomSetzen(sp.z * ab(e) / sp.d, { x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2 }); }, { passive: false });
    b.addEventListener('touchend', function (e) { if (sp) { if (e.touches.length < 2) sp = null; tipp = 0; return; } if (e.target.closest('button')) return; var j = Date.now(), p = e.changedTouches[0]; if (j - tipp < 320) { tipp = 0; e.preventDefault(); zoomSetzen(zoom > 1.2 ? 1 : 2.5, { x: p.clientX, y: p.clientY }); } else tipp = j; }, { passive: false });
    b.addEventListener('dblclick', function (e) { if (!e.target.closest('button')) zoomSetzen(zoom > 1.2 ? 1 : 2.5, { x: e.clientX, y: e.clientY }); });
    b.addEventListener('wheel', function (e) { if (e.ctrlKey) { e.preventDefault(); zoomSetzen(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), { x: e.clientX, y: e.clientY }); } }, { passive: false });
  }
  /* Vergrößert: genau das Bild, das ins PDF kommt (gleiche Auflösung, gleiche JPEG-Stufe) */
  var scharf = null, scharfUhr = 0, scharfNr = 0;
  function scharfWeg() { if (scharf) URL.revokeObjectURL(scharf.url); scharf = null; }
  function schluessel(p) { return JSON.stringify([p.id, p.ecken, p.drehung, p.filter, p.hell, p.kontrast, p.schaerfe, winkelVon(p), ST().format, dpiWahl(), p.aenderungen, p.stil]); }
  function scharfBald() { clearTimeout(scharfUhr); if (zoom > 1) scharfUhr = setTimeout(function () { void scharfRechnen(); }, 250); }
  async function scharfRechnen() {
    var s = ST(), p = akt(); if (!p || !p.ecken || s.ansicht !== 'ergebnis' || alt('vorschauGrob')) return; var k = schluessel(p), nr = ++scharfNr;
    if (!scharf || scharf.k !== k) {
      kopf.querySelector('[data-scan-befund]').textContent = t('scharf'); await new Promise(function (r) { setTimeout(r, 30); });
      var g = await seiteFuer(p, dpiWahl()), c = SC().seiteRechnen(g.s, g.dpi, true).canvas, b = new Blob([await jpeg(c, STUFEN[dpiWahl()])], { type: 'image/jpeg' }); if (g.frei) g.frei();
      if (nr !== scharfNr || !ST() || akt() !== p || schluessel(p) !== k) return; scharfWeg(); scharf = { k: k, url: URL.createObjectURL(b), dpi: g.dpi, px: c.width, bytes: b.size };
    }
    var im = s.el.querySelector('[data-buehne] img[data-ergebnis]'); if (im && im.src !== scharf.url) { im.src = scharf.url; im.dataset.scharf = scharf.dpi; } kopfZeigen();
  }

  /* ---------- Nach jedem Zeichnen des Kerns ---------- */
  var letzteSeite = null;
  function nachZeichnen() {
    var s = ST(), p = akt(); if (!s || !s.el.isConnected) return; dateienZuordnen();
    if (letzteSeite !== p) { letzteSeite = p; zoom = 1; }
    s.seiten.forEach(function (x, i) { var d = s.el.querySelector('.scan-daumen[data-i="' + i + '"]'); if (d && x.ecken) d.classList.toggle('pruefen', unsicher(x)); });
    s.el.classList.toggle('wpp-sa-leer', !p); s.el.dataset.ansicht = s.ansicht; zoomAnwenden(); kopfZeigen(); if (zoom > 1) scharfBald();
    window.WPPDokument.leisteNeu(); if (document.querySelector('#wppUnter.gast') && !document.querySelector('#wppUnter.gast :focus') && !kern('.wpp-sa-raster')) neuTafel();   // nie einen Regler austauschen, der gerade gezogen wird
  }
  /* Der Kern behält von jeder Seite die ganze Vorschau (~9 MB). Für die Leiste reicht ein kleines Bild; wird die Seite wieder gezeigt, rechnet er neu. */
  function vorschauenKlein() {
    var s = ST(), p = akt(); if (!s || alt('grosseVorschau')) return;
    s.seiten.forEach(function (x) { if (x === p || !x._v || x._v.wppKlein) return; var c = document.createElement('canvas'), f = Math.min(1, 200 / x._v.height); c.width = Math.max(1, Math.round(x._v.width * f)); c.height = Math.max(1, Math.round(x._v.height * f)); var g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(x._v, 0, 0, c.width, c.height); c.wppKlein = true; x._v.width = x._v.height = 0; x._v = c; });
  }
  /* Zieht jemand an einer Ecke: Hilfsraster im Viereck, perspektivisch wie die Seite – liegen die Zeilen an den Linien, stimmen die Ecken. Nur Anzeige. */
  function eckenRaster(b) {
    var an = false, malen = function () {
      var svgE = b.querySelector('[data-svg]'), p = akt(); if (!svgE || !p || !p.ecken) return; var alt0 = svgE.querySelector('.wpp-sa-linien'), W = 12, H = 16, f = svgE.viewBox.baseVal.width / p.foto.width, M = SB().homographie([[0, 0], [W, 0], [W, H], [0, H]], p.ecken), d = '', i;
      var pt = function (x, y) { var n = M[6] * x + M[7] * y + M[8]; return ((M[0] * x + M[1] * y + M[2]) / n * f).toFixed(1) + ' ' + ((M[3] * x + M[4] * y + M[5]) / n * f).toFixed(1); };
      for (i = 1; i < W; i++) d += 'M' + pt(i, 0) + 'L' + pt(i, H); for (i = 1; i < H; i++) d += 'M' + pt(0, i) + 'L' + pt(W, i);
      if (!alt0) { alt0 = document.createElementNS('http://www.w3.org/2000/svg', 'path'); alt0.setAttribute('class', 'wpp-sa-linien'); } alt0.setAttribute('d', d); svgE.append(alt0);
    };
    b.addEventListener('pointerdown', function (e) { if (e.target.closest('.scan-griff')) { an = true; malen(); } });
    b.addEventListener('pointermove', function () { if (an) malen(); });
    ['pointerup', 'pointercancel'].forEach(function (x) { b.addEventListener(x, function () { an = false; var l = b.querySelector('.wpp-sa-linien'); if (l) l.remove(); }); });
  }
  function gastSetzen() {
    var s = ST(); if (!s) return;
    window.WPPDokument.leisteGast({ el: s.el, flaeche: s.el.querySelector('[data-buehne]'), gruppen: GRUPPEN, worte: WORTE,
      tipp: function (id) { var st = ST(); st.el.classList.toggle('wpp-sa-text', id === 'text' && !!akt() && !st.el.classList.contains('wpp-sa-text')); if (id === 'text' && akt() && akt().ecken) ansicht('ergebnis'); if (id === 'ki') { if (window.WPPCopilot) window.WPPCopilot.auf({}); } },
      unter: function (id) { return id === 'text' || id === 'ki' ? null : tafel(id); },
      zustand: function (id) { var st = ST(), p = st && akt(); if (id === 'text') return { an: st && st.el.classList.contains('wpp-sa-text'), aus: p ? '' : t('ohne') }; if (id === 'ki') return window.WPPCopilot ? {} : { aus: 'Copilot' }; return {}; } });
  }
  function aufbauen() {
    var s = ST(); if (!s || !window.WPPDokument || !window.WPPDokument.leisteGast || alt('altesFenster')) return;
    s.el.classList.add('wpp-scan'); zoom = 1; letzteSeite = null; scharfWeg(); kopfBauen(s);
    s.el.addEventListener('change', function (e) { if (e.target.matches('[data-in-kamera], [data-in-galerie]')) dateienMerken(e.target.files); }, true);
    // ×: fragen nur, wenn wirklich etwas verloren ginge (nicht nach Teilen/Herunterladen – das PDF liegt dann in der Bibliothek)
    s.el.querySelector('[data-schliessen]').onclick = async function () { if (s.seiten.length && s.wppStand !== standJetzt() && !await s.opt.frage(t('verwerfen'), '<p>' + esc(t('verwerfenS')) + '</p>', t('verwerfenJa'), t('weiter'))) return; if (ST() === s) SC().schliessen(); };
    s.durchsuchbar = durchAbWerk(); var k = kern('[data-durch]'); if (k) k.checked = s.durchsuchbar;
    var b = s.el.querySelector('[data-buehne]'); gesten(b); eckenRaster(b); var geplant = 0;
    new MutationObserver(function () {
      var p = akt(); if (p && p._v && p._v.wppKlein) { p._vk = null; if (ST().ansicht === 'ergebnis') { SC().zeichne(); return; } } vorschauenKlein();   // vor dem Anzeigen: die gezeigte Seite nie aus dem kleinen Bild
      if (!geplant) geplant = requestAnimationFrame(function () { geplant = 0; nachZeichnen(); }); }).observe(b, { childList: true, subtree: true });
    var weg = new MutationObserver(function () { if (s.el.isConnected) return; weg.disconnect(); if (!ST()) { scharfWeg(); wartend = []; window.WPPDokument.leisteGast(null); if (s.wppZurueck) s.wppZurueck(); } }); weg.observe(document.body, { childList: true });
    gastSetzen(); nachZeichnen();
  }
  /* Unter dem Scanner ist das Dokument unsichtbar (CSS), dabei verliert ein offenes Feld den Fokus. Danach steht die Schreibmarke wieder dort. */
  function stelleMerken() {
    var a = document.activeElement, st = null; if (!a || !a.closest || !a.closest('#sc-ed, #sc-bib')) return null;
    try { if (a.selectionStart != null) st = [a.selectionStart, a.selectionEnd, a.selectionDirection || 'none']; } catch (_) {}
    return function () { var j = document.activeElement; if (!a.isConnected || j && j !== document.body && j !== a) return; a.focus({ preventScroll: true }); if (st) try { a.setSelectionRange(st[0], st[1], st[2]); } catch (_) {} };
  }
  function anbinden() {
    var sc = SC(); if (!sc) { setTimeout(anbinden, 50); return; } if (sc.__wppAnsicht) return; sc.__wppAnsicht = true;
    filterAnbinden(); geradeAnbinden(); var oeffnen = sc.oeffnen, hinzu = sc.hinzu;
    sc.oeffnen = function (opt) { wartend = []; if (opt && opt.dateien) dateienMerken(opt.dateien); var zurueck = stelleMerken(), r = oeffnen.call(this, opt); aufbauen(); if (ST()) ST().wppZurueck = zurueck; return r; };
    sc.hinzu = function (d) { dateienMerken(d); return hinzu.apply(this, arguments); };
  }
  var API = window.WPPScanAnsicht = { letzte: null, dpi: dpiWahl, dpiImFoto: dpiImFoto, seiteFuer: seiteFuer, winkelVon: winkelVon, unsicher: unsicher, pdfBauen: pdfBauen, ausgeben: ausgeben, get zoom() { return zoom; }, zoomSetzen: zoomSetzen, get scharf() { return scharf; }, tafel: tafel };
  anbinden();
  /* Androids Zurück im Scanner: erst die offene Tafel, dann wie × (mit Frage) – vorher ging es am Scan vorbei. Dialoge zuerst (native-files.js). */
  window.addEventListener('load', function () {
    var nav = window.WFPNativeNavigation; if (!nav || nav.__wppScan) return; nav.__wppScan = true; var davor = nav.back.bind(nav);
    nav.back = function () {
      var s = ST(); if (!s || s.el.hidden || !s.el.classList.contains('wpp-scan') || document.querySelector('dialog[open], .native-pdf-view, #modals .dlg-grund')) return davor();
      if (window.WPPDokument.leisteOffen()) { zuTafel(); return true; } if (s.el.classList.contains('wpp-sa-text')) { s.el.classList.remove('wpp-sa-text'); window.WPPDokument.leisteNeu(); return true; }
      s.el.querySelector('[data-schliessen]').click(); return true;
    };
  });
})();

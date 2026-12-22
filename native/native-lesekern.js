/* „Seiten putzen“ vor jeder Texterkennung der App (Klaus 09.12.2026: „Ja, Seite putzen bauen lassen.“).
 *
 * Der Kern (upstream/workflow-pdf) bleibt byte-gleich. Er lädt Tesseract erst bei Bedarf
 * (scanner.js, uebersetzung.js, pruefer-anhang.js) und setzt dabei self.Tesseract. Der gemeinsame
 * Lesekern (native/lesekern/seite-putzen.js, Pin native/lesekern/HERKUNFT.json) fängt diese Zuweisung
 * ab: jede Leinwand wird vor dem Lesen geputzt (Farbmuster, Papier, Schräglage) und automatisch
 * aufgeteilt (PSM 3); die Kästen werden auf die ungeputzte Seite zurückgerechnet.
 * Das gespeicherte Bild/PDF wird nie verändert – geputzt wird eine Kopie nur für die Erkennung.
 *
 * Ausgenommen: der Prüfkern (pruefer-anhang.js). Er sucht versteckte Anweisungen, auch blasse;
 * Schutzfunktionen bleiben unverändert (AGENTS.md Regel 5).
 * Ab Werk an. Aus nur für Proben/Gegenproben: localStorage „wfp_seite_putzen_v1“ = „aus“.
 */
(function () {
  'use strict';
  var Kern = window.WFPSeitePutzen;
  if (!Kern) return;
  var SCHLUESSEL = 'wfp_seite_putzen_v1', LESER = 'wfp_texterkennung_v1';
  // Ab Werk „Genau“ (PaddleOCR) nur, wenn die Seite isoliert ist (mehrere Rechenfäden; Chromium gemessen 1,7× Tesseract-Zeit);
  // sonst „Schnell“ (Tesseract): mit einem Faden 4,2× (Chromium) bzw. 4,5× (Android-Emulator, WebView nicht isoliert) –
  // Grenze war ~2×. Heute ist weder die Android- noch die Windows-Hülle isoliert, dort also „Schnell“ ab Werk. Siehe CLAUDE.md.
  var mehr = window.WFPPaddleLeser && window.WFPPaddleLeser.mehrfaden ? window.WFPPaddleLeser.mehrfaden() : !!self.crossOriginIsolated;
  // Regel der Hauptsitzung: „Genau“ ab Werk nur, wenn es höchstens ~2× so lange braucht wie „Schnell“. Gemessen (100 Seiten):
  // Windows-WebView2 isoliert, 3 Fäden: 1,5 s gegen 3,8 s = 2,5× · Android-WebView (kann keine Isolation): 1,9 s gegen 8,4 s = 4,4×.
  // Beides über der Grenze → gemeldet. Klaus' Entscheidung 09.12.2026 (über die Hauptsitzung): unter Windows „Genau“ ab Werk = ja,
  // Android bleibt „Schnell“ (dort ohnehin nur 1 Faden).
  var WINDOWS = !!(window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'windows');
  var GENAU_AB_WERK = WINDOWS;
  var VORGABE = GENAU_AB_WERK && mehr && (navigator.hardwareConcurrency || 1) >= 2 ? 'genau' : 'schnell';
  function wahl() { try { var w = localStorage.getItem(LESER); return w === 'schnell' || w === 'genau' ? w : VORGABE; } catch (_) { return VORGABE; } }
  var stand = { fassung: Kern.FASSUNG, geputzt: 0, ausgelassen: 0, letzte: null };
  function an() { try { return localStorage.getItem(SCHLUESSEL) !== 'aus'; } catch (_) { return true; } }
  function vomPruefkern() { try { return /pruefer-anhang\.js/.test(String(new Error().stack || '')); } catch (_) { return false; } }
  // Kern 1.2.0 fragt WFPLesekern.abschnittHtml()/binden() für seinen eigenen Abschnitt in den Einstellungen. In der App steht der
  // Kasten „Texterkennung“ (unten) an seiner Stelle – dort also nichts zusätzlich (sonst zwei Wahlen für dieselbe Einstellung).
  window.WFPLesekern = { stand: stand, an: an, wahl: wahl, vorgabe: VORGABE, abschnittHtml: function () { return ''; }, binden: function () {}, waehlen: function (w) { if (w === 'genau') ausfall = null; try { localStorage.setItem(LESER, w === 'schnell' ? 'schnell' : 'genau'); } catch (_) {} } };
  /* „Genau“ scheitert oder kommt nicht zurück (Frist 120 s): für diese Sitzung liest „Schnell“ weiter, sonst wartete jede Seite eines Stapels
     noch einmal so lange. Neuer Versuch nach einem Neustart oder wenn „Genau“ neu gewählt wird.
     abbrechen(nach): die Seite, die „Genau“ gerade liest, sofort aufgeben (oder erst, wenn sie schon „nach“ ms dauert). Das ist kein Scheitern. */
  var ausfall = null, seit = null, laeuft = 0, halt = 0, genau = null, genauVon = null;
  function schneiden() { halt++; try { window.WFPPaddleLeser.beenden('Abgebrochen'); } catch (_) {} }
  function abbrechen(nach) {
    if (seit === null || !window.WFPPaddleLeser || typeof window.WFPPaddleLeser.beenden !== 'function') return false;
    var rest = (nach || 0) - (performance.now() - seit), s = seit;
    if (rest > 0) { setTimeout(function () { if (seit === s) schneiden(); }, rest); return false; }
    schneiden(); return true;
  }
  function genauLeser() {
    var P = window.WFPPaddleLeser; if (!P || ausfall) return null;
    if (genauVon === P) return genau;
    genauVon = P; genau = Object.assign({}, P, { lesen: function (quelle, opt) {
      var h = halt; laeuft++; if (seit === null) seit = performance.now();
      var fertig = function () { if (!--laeuft) seit = null; };
      return Promise.resolve().then(function () { return window.WFPPaddleLeser.lesen(quelle, opt); }).then(function (r) { fertig(); return r; }, function (err) {
        fertig();
        if (h === halt) { ausfall = String((err && err.message) || err) || 'Fehler'; stand.ausfall = ausfall; console.warn('„Genau“ geht nicht, diese Sitzung liest „Schnell“:', ausfall); malen(); }
        throw err;
      });
    } });
    return genau;
  }
  window.WFPLesekern.ausfall = function () { return ausfall; };
  window.WFPLesekern.abbrechen = abbrechen;
  window.WFPLesekern.abgebrochen = function () { return halt; };
  Kern.fensterAnbinden(window, {
    an: an,
    // Knopf „OCR“ (native-ocr.js) liest hybrid: er bestimmt den Leser einer Seite selbst (erzwungen), sonst gilt die Wahl.
    leser: function () { var e = window.WFPLesekern && window.WFPLesekern.erzwungen; if (e === 'paddle' || e === 'tesseract') return e; return wahl() === 'genau' ? 'paddle' : 'tesseract'; },
    paddle: genauLeser,
    auslassen: function () { var j = vomPruefkern(); if (j) stand.ausgelassen++; return j; },
    melde: function (m) { stand.geputzt++; stand.letzte = m; if (m.leser === 'paddle') stand.paddle = (stand.paddle || 0) + 1; if (m.ersatz) { stand.ersatz = (stand.ersatz || 0) + 1; stand.ersatzGrund = m.ersatz; } }
  });

  /* Einstellungen: Kasten „Texterkennung“ (nach „Spracherkennung“, sonst nach Sicherung). Erklärung nur hinter ⓘ. */
  var spr = function () { return String(document.documentElement.lang || 'de').slice(0, 2).toLowerCase(); };
  var L = function (de, en, ru, ar) { return { de: de, ru: ru, ar: ar }[spr()] || en; };
  var kasten = null;
  function malen() {
    if (!kasten) return;
    var w = wahl();
    kasten.rumpf.innerHTML = '<div class="wpp-ocr-wahl" role="radiogroup" aria-label="' + L('Texterkennung', 'Text recognition', 'Распознавание текста', 'التعرّف على النص') + '">'
      + [['genau', L('Genau (PaddleOCR)', 'Accurate (PaddleOCR)', 'Точно (PaddleOCR)', 'دقيق (PaddleOCR)')], ['schnell', L('Schnell (Tesseract)', 'Fast (Tesseract)', 'Быстро (Tesseract)', 'سريع (Tesseract)')]].map(function (o) {
        return '<label><input type="radio" name="wppOcr" value="' + o[0] + '"' + (w === o[0] ? ' checked' : '') + ' data-ocr-wahl> ' + o[1] + (o[0] === VORGABE ? ' <em>· ' + L('ab Werk', 'default', 'по умолчанию', 'افتراضي') + '</em>' : '') + '</label>';
      }).join('') + '</div>' + (ausfall && w === 'genau' ? '<p class="wpp-ocr-ausfall" role="status">' + L('„Genau“ hat vorhin nicht geklappt. Bis zum nächsten Start liest „Schnell“.', '“Accurate” did not work earlier. “Fast” reads until the next start.', '«Точно» в этот раз не сработало. До следующего запуска читает «Быстро».', 'لم ينجح «دقيق» هذه المرة. يقرأ «سريع» حتى التشغيل التالي.') + '</p>' : '')
      + '<p class="wpp-ocr-lizenz">' + L('Auf dem Gerät, ohne Netz. Lizenzen: PaddleOCR-Modelle (Apache-2.0), ONNX Runtime Web (MIT), Tesseract (Apache-2.0) – Texte liegen in der App unter native/lesekern/ und vendor/tesseract/.', 'On the device, no network. Licences: PaddleOCR models (Apache-2.0), ONNX Runtime Web (MIT), Tesseract (Apache-2.0) – texts are in the app under native/lesekern/ and vendor/tesseract/.', 'На устройстве, без сети. Лицензии: модели PaddleOCR (Apache-2.0), ONNX Runtime Web (MIT), Tesseract (Apache-2.0) – тексты лежат в приложении в native/lesekern/ и vendor/tesseract/.', 'على الجهاز، من دون شبكة. التراخيص: نماذج PaddleOCR (Apache-2.0)، وONNX Runtime Web (MIT)، وTesseract (Apache-2.0) – النصوص موجودة في التطبيق ضمن native/lesekern/ وvendor/tesseract/.') + '</p>';
  }
  function einsetzen() {
    var nach = document.getElementById('wppSprache') || (document.getElementById('stSicherung') || {}).parentElement;
    if (!nach || document.getElementById('wppTexterkennung') || !window.ProBedienung) return;
    if (!kasten || kasten.lang !== spr()) {   // nach einem Sprachwechsel neu
      kasten = window.ProBedienung.kasten('texterkennung', L('Texterkennung', 'Text recognition', 'Распознавание текста', 'التعرّف على النص'), { erklaerung: L(
        'Wie die App Text in Scans und Fotos liest, auf diesem Gerät, ohne Netz. Vorher werden die Seiten geputzt (Farbmuster weg, Papier ausgeglichen, gerade gezogen); dein gespeichertes Bild bleibt unverändert. Genau (PaddleOCR): deutlich weniger Lesefehler, braucht etwas länger und mehr Speicher. Schnell (Tesseract): der bisherige Leser. Kyrillische Schrift liest immer Tesseract. Klappt PaddleOCR einmal nicht, liest Tesseract dieselbe Seite.',
        'How the app reads text in scans and photos, on this device, without a network. Pages are cleaned first (colour patterns removed, paper evened out, straightened); your saved image stays unchanged. Accurate (PaddleOCR): far fewer reading errors, takes a little longer and more memory. Fast (Tesseract): the previous reader. Cyrillic is always read by Tesseract. If PaddleOCR fails, Tesseract reads the same page.',
        'Как приложение читает текст на сканах и фото: на этом устройстве, без сети. Сначала страницы очищаются (убирается цветной узор, выравнивается фон, исправляется наклон); сохранённое изображение не меняется. Точно (PaddleOCR): намного меньше ошибок, немного дольше и больше памяти. Быстро (Tesseract): прежний способ. Кириллицу всегда читает Tesseract. Если PaddleOCR не справится, ту же страницу прочитает Tesseract.',
        'كيف يقرأ التطبيق النص في المسح الضوئي والصور، على هذا الجهاز ومن دون شبكة. تُنظَّف الصفحات أولًا (إزالة النقوش الملوّنة، وتسوية لون الورق، وتعديل الميل)؛ وتبقى صورتك المحفوظة كما هي. دقيق (PaddleOCR): أخطاء أقل بكثير، ويحتاج وقتًا وذاكرة أكثر قليلًا. سريع (Tesseract): القارئ السابق. الكتابة السيريلية يقرؤها Tesseract دائمًا. إذا فشل PaddleOCR مرة، يقرأ Tesseract الصفحة نفسها.') });
      kasten = { element: kasten.element, rumpf: kasten.rumpf, lang: spr() };
      kasten.element.id = 'wppTexterkennung'; kasten.element.dataset.keinUe = '';
      kasten.element.addEventListener('change', function (ev) { if (ev.target.matches('[data-ocr-wahl]')) { window.WFPLesekern.waehlen(ev.target.value); malen(); } });
    }
    nach.after(kasten.element);
    malen();
  }
  var stil = document.createElement('style');
  stil.textContent = '#wppTexterkennung .wpp-ocr-wahl{display:flex;flex-wrap:wrap;gap:6px 16px}#wppTexterkennung .wpp-ocr-wahl label{display:inline-flex;align-items:center;gap:6px;min-height:44px;overflow-wrap:anywhere}#wppTexterkennung em{color:var(--pro-leise);font-style:normal;font-size:.86em}#wppTexterkennung .wpp-ocr-ausfall{margin:6px 0 0;font-size:.9em;overflow-wrap:anywhere}#wppTexterkennung .wpp-ocr-lizenz{margin:6px 0 0;color:var(--pro-leise);font-size:.82em;overflow-wrap:anywhere}';
  document.head.append(stil);
  new MutationObserver(einsetzen).observe(document.documentElement, { childList: true, subtree: true });
})();

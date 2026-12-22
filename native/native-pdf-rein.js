/* Schon betroffene Dateien bereinigen (Datenschutz-Befund WPP-B3, HS-WPP 22.12.2026). Neue Dateien schreibt pro-pdf-rein.js ohne Reste; was vorher
 * abgelegt wurde (bis 1.0.30 blieben gelöschte Seiten in der Datei), wird beim ersten Lesen geprüft: jeder Weg nach draußen –
 * Teilen, Herunterladen, Arbeitsstand, Sicherung, Zusammenführen – liest über WFP.DB.getFile und bekommt schon die saubere Fassung. Zurückgeschrieben
 * wird in der Dateifolge des Dokuments, und nur, wenn dort noch dieselben Bytes liegen. Unveränderte Originale und unterschriebene PDFs bleiben.
 *   Anschluss in einer anderen App: vorher window.WPPPdfRein = { zurueckschreiben, hinweis, melden } setzen oder später WPPPdfRein.einstellen({ … }):
 *     zurueckschreiben (ab Werk an): bereinigte Datei in der Dateifolge ablegen; aus oder ohne WPPDateiFolge wird nur gelesen, nie geschrieben
 *     hinweis (ab Werk an): eigener Hinweis, einmal je Dokument und Grund, DE/EN/RU/AR · melden(grund, id): immer, id null, wenn unbekannt */
(function () {
  'use strict';
  var KEY = 'wpp_rein_v5', merk = null, gewarnt = {};
  function lesen() { if (merk) return merk; try { merk = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { merk = {}; } return merk; }
  function zeichen(b) { var h = 2166136261, n = b.length, schritt = Math.max(1, Math.floor(n / 4096)); for (var i = 0; i < n; i += schritt) h = Math.imul(h ^ b[i], 16777619); return n + ':' + (h >>> 0).toString(36); }
  function merken(id, z) { var m = lesen(); m[id] = z; var k = Object.keys(m); if (k.length > 5000) delete m[k[0]]; try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (_) {} }
  /* Aufräumen gescheitert: gespeichert ist trotzdem alles, aber beim Weitergeben könnte noch etwas darin stecken – das wird gesagt */
  var WARNUNG = ['Diese PDF ließ sich nicht aufräumen. Gelöschte Seiten könnten noch darin stecken – bitte nicht weitergeben.', 'This PDF could not be cleaned. Deleted pages may still be inside – please do not share it.', 'Не удалось очистить этот PDF. В нём могли остаться удалённые страницы – не передавайте его.', 'تعذّر تنظيف ملف PDF هذا. قد تكون الصفحات المحذوفة لا تزال بداخله – يُرجى عدم مشاركته.'];
  var GEMEINSAM = ['Achtung beim Weitergeben: Ein Bild einer gelöschten Seite kann noch in dieser PDF stecken.', 'Careful when sharing: an image from a deleted page may still be inside this PDF.', 'Осторожно при передаче: в этом PDF могло остаться изображение с удалённой страницы.', 'انتبه عند المشاركة: قد تبقى صورة من صفحة محذوفة داخل ملف PDF هذا.'];
  var ANGEHAENGT = ['Achtung beim Weitergeben: In dieser PDF stecken noch frühere Fassungen aus einem anderen Programm.', 'Careful when sharing: this PDF still contains earlier versions from another program.', 'Осторожно при передаче: в этом PDF остались прежние версии из другой программы.', 'انتبه عند المشاركة: لا يزال ملف PDF هذا يحتوي على نسخ سابقة من برنامج آخر.'];
  function sprache() { return Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(String(document.documentElement.lang || 'de').slice(0, 2))); }
  /* Jeder Grund geht an melden; der Hinweis kommt einmal je Dokument und Grund */
  function sagen(grund, id, fehler) {
    if (fehler) console.error('PDF aufräumen', fehler); try { if (API.melden) API.melden(grund, id || null); } catch (e) { console.error('PDF aufräumen', e); }
    var s = (id || '') + '|' + grund; if (!API.hinweis || gewarnt[s]) return; gewarnt[s] = true;
    setTimeout(function () { var k = window.__wfpdf; if (k && k.dlg && k.dlg.toast) k.dlg.toast('⚠️ ' + (grund === 'gemeinsam' ? GEMEINSAM : grund === 'angehaengt' ? ANGEHAENGT : WARNUNG)[sprache()]); }, 0);
  }
  function offen() { var k = window.__wfpdf; return k && k.S && k.S.doc ? k.S.doc.id : null; }
  function pruefen(d, roh) { return window.WFPPdfRein.bytes(roh, window.PDFLib, { geaendert: !!(d && (d.wppOcr || d.teilVon || d.stapelVon)), herausgenommen: !!(d && (d.teilVon || d.stapelVon)), seiten: d && d.pages && d.pages.length }); }
  /* Für die Sicherung: sie liest im Tor der Ablage, nicht über DB.getFile. Gibt nur Kopien zurück, schreibt nichts. */
  var API = window.WPPPdfRein = Object.assign({ zurueckschreiben: true, hinweis: true, melden: null }, window.WPPPdfRein, { einstellen: function (o) { return Object.assign(API, o); }, fuerAusgabe: async function (d, b) { if (!b || b[0] !== 37 || !window.PDFLib) return b; try { var r = await pruefen(d, b); if (r.grund && r.verdacht) sagen(r.grund, d && d.id); return r.bytes; } catch (e) { sagen('unlesbar', d && d.id, e); return b; } },
    /* Die aufgehobene Fassung vor der Texterkennung: hat sie mehr Seiten als das Dokument, trägt sie gelöschte und bleibt draußen */
    vorOcrPasst: async function (d, b) { try { return (await window.PDFLib.PDFDocument.load(b, { ignoreEncryption: true, updateMetadata: false })).getPageCount() === d.pages.length; } catch (_) { return false; } } });
  function anbinden() {
    if (!window.WFPPdfRein) return; window.WFPPdfRein.melden = function (g, i) { sagen(g, offen(), i.fehler); }; window.WFPPdfRein.speichernUmhuellen(); var W = window.WFP, DB = W && W.DB; if (!DB || DB.__wppRein) return; DB.__wppRein = true; var kern = DB.getFile;
    var gleich = function (a, b) { if (!a || !b || a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }, als = function (b) { return b instanceof Uint8Array ? b : new Uint8Array(b); };
    var neuLesen = async function (id) {
      var b = await kern.call(DB, id); if (!b || !b.length || b[0] !== 37 || String(id).indexOf('~') >= 0) return b;
      var roh = als(b), z = zeichen(roh), m = String(lesen()[id] || ''); if (m === z) return b; if (m.indexOf(z + '|') === 0) { sagen(m.slice(z.length + 1), id); return b; }   // schon geprüft, der Grund gilt weiter
      try {
        var d = await DB.get('docs', id), r = await pruefen(d, roh);
        var bleibt = r.grund && r.verdacht ? '|' + r.grund : ''; if (bleibt) sagen(r.grund, id);
        if (!r.geaendert) { merken(id, z + bleibt); return b; } if (!API.zurueckschreiben || typeof window.WPPDateiFolge !== 'function') return r.bytes;
        var neu = r.bytes, seiteWeg = r.bericht && r.bericht.seiten > 0;
        void window.WPPDateiFolge(id, async function () {
          var jetzt = await kern.call(DB, id); if (!gleich(jetzt && als(jetzt), roh)) return; await DB.put('files', { id: id, bytes: neu }); merken(id, zeichen(neu) + bleibt);
          // Die aufgehobene Fassung vor der Texterkennung trägt die gelöschten Seiten noch – und ginge in die Sicherung
          if (seiteWeg && d && d.wppOcr && d.wppOcr.vorOcr && window.WPPDocAendern) { await DB.del('files', id + '~vorOcr'); await window.WPPDocAendern(id, function (x) { if (x.wppOcr) x.wppOcr = Object.assign({}, x.wppOcr, { vorOcr: false }); }); }
          // Ebenso das Original vor „Text ändern“: aufräumen, geht das nicht, weg damit
          var vt = await DB.get('files', id + '~vorText'); if (vt && vt.bytes) try { var rv = await pruefen(Object.assign({}, d, { wppOcr: (d && d.wppOcr) || {} }), als(vt.bytes)); if (rv.geaendert) await DB.put('files', Object.assign({}, vt, { bytes: rv.bytes })); } catch (_) { await DB.del('files', id + '~vorText'); }
        }).catch(function (e) { console.error('PDF bereinigen', e); });
        return neu;
      } catch (e) { sagen('unlesbar', id, e); return b; }
    };
    // Was die App gerade selbst sauber gespeichert hat, nicht beim nächsten Lesen noch einmal prüfen (große Dateien: 1–2 s je Änderung)
    var mitText = API.zurueckschreiben && window.WPPDateiMitText; if (mitText) window.WPPDateiMitText = async function (db, id, bytes) { var e = await mitText.apply(this, arguments); if (window.WFPPdfRein.istSauber(bytes)) merken(id, zeichen(bytes)); return e; };
    if (DB.putFile) { var ablegen = DB.putFile; DB.putFile = async function (id, bytes) { var e = await ablegen.apply(DB, arguments); if (window.WFPPdfRein.istSauber(bytes)) merken(id, zeichen(bytes)); return e; }; }
    neuLesen.__kern = kern; DB.getFile = neuLesen;
  }
  document.addEventListener('DOMContentLoaded', anbinden);
})();

/* Schon betroffene Dateien bereinigen (Datenschutz-Befund WPP-B3, HS-WPP 22.12.2026). Neue Dateien schreibt pro-pdf-rein.js ohne Reste; was vorher
 * abgelegt wurde (bis 1.0.30 blieben gelöschte Seiten in der Datei), wird beim ersten Lesen geprüft: jeder Weg nach draußen –
 * Teilen, Herunterladen, Arbeitsstand, Sicherung, Zusammenführen – liest über WFP.DB.getFile und bekommt schon die saubere Fassung. Zurückgeschrieben
 * wird in der Dateifolge des Dokuments, und nur, wenn dort noch dieselben Bytes liegen. Unveränderte Originale und unterschriebene PDFs bleiben. */
(function () {
  'use strict';
  var KEY = 'wpp_rein_v4', merk = null, gewarnt = {};
  function lesen() { if (merk) return merk; try { merk = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { merk = {}; } return merk; }
  function zeichen(b) { var h = 2166136261, n = b.length, schritt = Math.max(1, Math.floor(n / 4096)); for (var i = 0; i < n; i += schritt) h = Math.imul(h ^ b[i], 16777619); return n + ':' + (h >>> 0).toString(36); }
  function merken(id, z) { var m = lesen(); m[id] = z; var k = Object.keys(m); if (k.length > 5000) delete m[k[0]]; try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (_) {} }
  /* Aufräumen gescheitert: gespeichert ist trotzdem alles, aber beim Weitergeben könnte noch etwas darin stecken – das wird gesagt */
  var WARNUNG = ['Diese PDF ließ sich nicht aufräumen. Gelöschte Seiten könnten noch darin stecken – bitte nicht weitergeben.', 'This PDF could not be cleaned. Deleted pages may still be inside – please do not share it.', 'Не удалось очистить этот PDF. В нём могли остаться удалённые страницы – не передавайте его.', 'تعذّر تنظيف ملف PDF هذا. قد تكون الصفحات المحذوفة لا تزال بداخله – يُرجى عدم مشاركته.'];
  function warnen(e) { console.error('PDF aufräumen', e); var k = window.__wfpdf; if (k && k.dlg && k.dlg.toast) setTimeout(function () { k.dlg.toast('⚠️ ' + WARNUNG[Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(String(document.documentElement.lang || 'de').slice(0, 2)))]); }, 0); }
  function anbinden() {
    if (!window.WFPPdfRein) return; window.WFPPdfRein.beiFehler = warnen; window.WFPPdfRein.speichernUmhuellen(); var W = window.WFP, DB = W && W.DB; if (!DB || DB.__wppRein) return; DB.__wppRein = true; var kern = DB.getFile;
    var gleich = function (a, b) { if (!a || !b || a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }, als = function (b) { return b instanceof Uint8Array ? b : new Uint8Array(b); };
    var neuLesen = async function (id) {
      var b = await kern.call(DB, id); if (!b || !b.length || b[0] !== 37 || String(id).indexOf('~') >= 0) return b;
      var roh = als(b), z = zeichen(roh); if (lesen()[id] === z) return b;
      try {
        var d = await DB.get('docs', id), unser = !!(d && (d.wppOcr || d.teilVon || d.stapelVon)), r = await window.WFPPdfRein.bytes(roh, window.PDFLib, { geaendert: unser, seiten: d && d.pages && d.pages.length });
        if (r.grund && r.verdacht) { if (!gewarnt[id]) { gewarnt[id] = true; warnen(new Error(r.grund)); } return b; }   // nicht bereinigt: sagen, nicht merken
        if (!r.geaendert) { merken(id, z); return b; }
        var neu = r.bytes, seiteWeg = r.bericht && r.bericht.seiten > 0;
        void window.WPPDateiFolge(id, async function () {
          var jetzt = await kern.call(DB, id); if (!gleich(jetzt && als(jetzt), roh)) return; await DB.put('files', { id: id, bytes: neu }); merken(id, zeichen(neu));
          // Die aufgehobene Fassung vor der Texterkennung trägt die gelöschten Seiten noch – und ginge in die Sicherung
          if (seiteWeg && d && d.wppOcr && d.wppOcr.vorOcr) { await DB.del('files', id + '~vorOcr'); await window.WPPDocAendern(id, function (x) { if (x.wppOcr) x.wppOcr = Object.assign({}, x.wppOcr, { vorOcr: false }); }); }
        }).catch(function (e) { console.error('PDF bereinigen', e); });
        return neu;
      } catch (e) { warnen(e); return b; }
    };
    // Was die App gerade selbst sauber gespeichert hat, nicht beim nächsten Lesen noch einmal prüfen (große Dateien: 1–2 s je Änderung)
    var mitText = window.WPPDateiMitText; if (mitText) window.WPPDateiMitText = async function (db, id, bytes) { var e = await mitText.apply(this, arguments); if (window.WFPPdfRein.istSauber(bytes)) merken(id, zeichen(bytes)); return e; };
    neuLesen.__kern = kern; DB.getFile = neuLesen;
  }
  document.addEventListener('DOMContentLoaded', anbinden);
})();

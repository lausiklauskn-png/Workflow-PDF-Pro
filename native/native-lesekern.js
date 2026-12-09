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
  var SCHLUESSEL = 'wfp_seite_putzen_v1';
  var stand = { fassung: Kern.FASSUNG, geputzt: 0, ausgelassen: 0, letzte: null };
  function an() { try { return localStorage.getItem(SCHLUESSEL) !== 'aus'; } catch (_) { return true; } }
  function vomPruefkern() { try { return /pruefer-anhang\.js/.test(String(new Error().stack || '')); } catch (_) { return false; } }
  window.WFPLesekern = { stand: stand, an: an };
  Kern.fensterAnbinden(window, {
    an: an,
    auslassen: function () { var j = vomPruefkern(); if (j) stand.ausgelassen++; return j; },
    melde: function (m) { stand.geputzt++; stand.letzte = m; }
  });
})();

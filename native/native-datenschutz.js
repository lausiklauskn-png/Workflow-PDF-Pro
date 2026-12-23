/* Seite „Impressum & Datenschutz“ in der App: nur die Absätze der eigenen Plattform zeigen (native/datenschutz-app.html). Lässt sie sich nicht
   erkennen, bleiben beide stehen – lieber zu viel gesagt als etwas verschwiegen. Eigene Datei, weil Windows keine Skripte im Text zulässt. */
(() => {
  'use strict';
  let p = ''; try { p = window.Capacitor?.getPlatform?.() || ''; } catch { /* ohne Brücke */ }
  if (p !== 'android' && p !== 'windows') p = /Android/i.test(navigator.userAgent) ? 'android' : /Windows/i.test(navigator.userAgent) ? 'windows' : '';
  if (p) for (const e of document.querySelectorAll('[data-plattform]')) e.hidden = e.dataset.plattform !== p;
})();

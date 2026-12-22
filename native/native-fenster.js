/* Fenster ändert sich im Betrieb: Klappen, Drehen, DeX-Fenster ziehen, geteilter Bildschirm (Klaus: „soll sich von selbst anpassen“).
   1. Lesestelle: Der Kern zeichnet die Seiten bei neuer Breite neu (zeichneSeiten: #seiten leeren, neu füllen) – dabei sprang das
      Dokument auf Seite 1. Hier wird die Stelle (Seite + Anteil) gemerkt und nach jedem Neuzeichnen derselben Umstellung gesetzt.
      Rollt die Person selbst, gilt ihre Stelle. Zoom und Dokumentwechsel bleiben beim Kern bzw. bei native-dokument.js.
   2. Falz: meldet das Gerät zwei Bildschirmteile (Android: Falz.java, sonst viewport.segments; z. B. halb aufgeklappt), stehen sie als data-wpp-falz am <html>
      und als CSS-Maße bereit (native-fenster.css). Ohne diese Meldung ändert sich nichts.
   Nichts hier fragt nach Gerätenamen. Kern byte-gleich. */
(function () {
  'use strict';
  if (window.WPPFenster) return;
  var ALT = window.__fensterAlt = window.__fensterAlt || {};   // nur für die Gegenprobe
  var stelle = null, umbauBis = 0, breite = innerWidth, platz = 0, wache = null;
  // streng: das Fenster selbst wird umgebaut, die alte Stelle gilt. Nicht streng: nur der Platz des Dokuments ändert sich (Leiste erscheint
  // kurz nach dem Öffnen, Container auf/zu) – dann zählt immer die letzte Stelle, auch ein Sprung über Suche oder Seitenzahl.
  var streng = false;
  var flaeche = function () { return document.getElementById('edFlaeche'); };
  var dok = function () { var w = window.__wfpdf; return (w && w.S && w.S.doc && w.S.doc.id) || null; };
  var jetzt = function () { return performance.now(); };

  function merken() {
    var fl = flaeche(), d = dok(); if (!fl || !d || !fl.clientHeight) return;
    var o = fl.getBoundingClientRect(), y = o.top + Math.min(120, o.height / 3), beste = null;
    fl.querySelectorAll('#seiten > .seite').forEach(function (s) { var r = s.getBoundingClientRect(); if (r.top <= y || !beste) beste = { i: +s.dataset.i, r: r }; });
    if (beste && beste.r.height) stelle = { d: d, i: beste.i, anteil: (y - beste.r.top) / beste.r.height };
  }
  function setzen() {
    if (ALT.ohneStelle) return;
    var fl = flaeche(); if (!fl || !stelle || stelle.d !== dok()) return;
    var s = fl.querySelector('#seiten > .seite[data-i="' + stelle.i + '"]'); if (!s) return;
    var o = fl.getBoundingClientRect(), r = s.getBoundingClientRect(); if (!r.height) return;
    var ziel = fl.scrollTop + r.top + stelle.anteil * r.height - (o.top + Math.min(120, o.height / 3));
    if (Math.abs(ziel - fl.scrollTop) > 1) fl.scrollTop = ziel;
    feldZeigen();
  }
  /* Wird gerade in ein Feld der Seite getippt, bleibt genau dieses Feld im Bild (auch wenn das Fenster nur niedriger wird). */
  function feldZeigen() {
    var fl = flaeche(), a = document.activeElement; if (ALT.ohneFeld || !fl || !a || !a.closest || !a.closest('#seiten') || !a.matches('input,textarea,select')) return;
    var o = fl.getBoundingClientRect(), f = a.getBoundingClientRect(), unten = Math.min(o.bottom, innerHeight);
    if (f.top < o.top || f.bottom > unten) fl.scrollTop += f.top - o.top - (unten - o.top) / 3;
  }
  var imUmbau = function () { return jetzt() < umbauBis; };
  function anbinden() {
    var fl = flaeche(), sn = document.getElementById('seiten'); if (!fl || !sn) return false;
    fl.addEventListener('scroll', function () { if (!imUmbau() || !streng) merken(); }, { passive: true });
    ['wheel', 'touchmove', 'keydown'].forEach(function (n) { fl.addEventListener(n, function (e) { if (n !== 'keydown' || /^(Page|Arrow|Home|End)/.test(e.key) && !e.target.matches('input,textarea,select')) streng = false; }, { passive: true }); });
    new MutationObserver(function () { if (imUmbau()) { setzen(); if (streng) requestAnimationFrame(setzen); } else requestAnimationFrame(merken); }).observe(sn, { childList: true });
    return true;
  }
  // Als Erste gerufen (capture), bevor Kern und Leisten auf „resize“ hin umbauen.
  window.addEventListener('resize', function () {
    if (innerWidth !== breite) {
      breite = innerWidth; umbauBis = jetzt() + 1500; streng = true;   // Kern wartet 250 ms, danach rücken die Leisten nach und er zeichnet noch einmal
      clearInterval(wache); var n = 0; wache = setInterval(function () { if (!imUmbau() || ++n > 10) { clearInterval(wache); merken(); } else if (streng) setzen(); }, 150);
    } else {
      var fl = flaeche(), p = fl ? fl.clientWidth : 0; if (p && p !== platz && !imUmbau() && !ALT.ohnePlatz) { umbauBis = jetzt() + 700; streng = false; }
      if (p) platz = p; requestAnimationFrame(feldZeigen);
    }
    falz();
  }, true);

  var falzJetzt = '', android = null;   // android: {art, von, bis} in CSS-Pixeln aus Falz.java
  function teile() {
    if (android) { var a = android, B = innerWidth, H = innerHeight, r = function (l, t, re, u) { return { left: l, top: t, right: re, bottom: u }; };
      if (a.von > 0 && a.bis < (a.art === 'senkrecht' ? B : H)) return a.art === 'senkrecht' ? [r(0, 0, a.von, H), r(a.bis, 0, B, H)] : [r(0, 0, B, a.von), r(0, a.bis, B, H)]; }
    try { var v = window.viewport && window.viewport.segments || window.visualViewport && window.visualViewport.segments; return v && v.length === 2 ? [v[0], v[1]] : null; } catch (_) { return null; } }
  function falz() {
    var t = ALT.ohneFalz ? null : teile(), h = document.documentElement, art = !t ? '' : t[1].left >= t[0].right - 1 ? 'senkrecht' : 'waagerecht';
    var neu = art + (t ? [t[0].right, t[1].left, t[0].bottom, t[1].top].join() : ''); if (neu === falzJetzt) return; falzJetzt = neu;
    if (!art) { h.removeAttribute('data-wpp-falz'); return; }
    h.setAttribute('data-wpp-falz', art);
    h.style.setProperty('--wpp-falz-links', t[0].right + 'px'); h.style.setProperty('--wpp-falz-rechts', t[1].left + 'px');
    h.style.setProperty('--wpp-falz-oben', t[0].bottom + 'px'); h.style.setProperty('--wpp-falz-unten', t[1].top + 'px');
  }
  // Halb zuklappen ändert die Fenstergröße nicht: dann melden nur die CSS-Abfragen den Wechsel.
  ['(horizontal-viewport-segments: 2)', '(vertical-viewport-segments: 2)'].forEach(function (q) { try { matchMedia(q).addEventListener('change', falz); } catch (_) { /* ohne */ } });
  function los() { falz(); if (!anbinden()) { var m = new MutationObserver(function () { if (anbinden()) m.disconnect(); }); m.observe(document.documentElement, { childList: true, subtree: true }); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', los, { once: true }); else los();
  window.WPPFenster = { get stelle() { return stelle; }, get falz() { return falzJetzt; }, teile: teile, vonAndroid: function (f) { android = f || null; falz(); } };
})();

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
  var stelle = null, gezeichnet = null, umbau = 0, breite = innerWidth, platz = 0, wache = null;
  // streng: das Fenster selbst wird umgebaut, die alte Stelle gilt. Nicht streng: nur der Platz des Dokuments ändert sich (Leiste erscheint
  // kurz nach dem Öffnen, Container auf/zu) – dann zählt immer die letzte Stelle, auch ein Sprung über Suche oder Seitenzahl.
  var streng = false;
  var flaeche = function () { return document.getElementById('edFlaeche'); };
  var dok = function () { var w = window.__wfpdf; return (w && w.S && w.S.doc && w.S.doc.id) || null; };
  
  function merken() {
    var fl = flaeche(), d = dok(); if (!fl || !d || !fl.clientHeight || gezeichnet !== d) return;   // beim Wechsel stehen noch die Seiten des alten Dokuments da
    var o = fl.getBoundingClientRect(), y = o.top + Math.min(120, o.height / 3), beste = null;
    fl.querySelectorAll('#seiten > .seite').forEach(function (s) { var r = s.getBoundingClientRect(); if (r.top <= y || !beste) beste = { i: +s.dataset.i, r: r }; });
    if (beste && beste.r.height) stelle = { d: d, i: beste.i, anteil: (y - beste.r.top) / beste.r.height, oben: fl.scrollTop };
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
  /* Wie lange ein Umbau dauert, sagt keine Uhr: ein langsames Gerät zeichnet erst Sekunden später neu (gemessen: 1,8 s bei 10-facher
     Drosselung). Der Kern stellt nach jedem „resize“ seinen Wecker auf 250 ms, dieser hier steht bei jedem „resize“ und jedem Neuzeichnen
     neu auf 700 ms – auf demselben Faden klingelt er damit immer NACH dem Kern, egal wie langsam das Gerät ist. */
  var imUmbau = function () { return umbau !== 0; };
  function umbauLaeuft() {
    clearTimeout(umbau); umbau = setTimeout(function () { umbau = 0; clearInterval(wache); wache = null; if (streng) setzen(); streng = false; merken(); }, ALT.kurzeFrist ? 1 : 700);
  }
  /* Der Kern leert #seiten und misst gleich danach die Breite: davor nimmt die Werkzeugleiste ihren Platz (native-dokument.js), damit die Seiten beim
     Öffnen sofort richtig stehen. Ein Fehler darin darf das Zeichnen nie aufhalten. */
  function vorab() { var D = window.WPPDokument; if (ALT.ohneVorab || !D || !D.platzVorab) return; try { D.platzVorab(); } catch (e) { console.warn('Platz vorab', e); } }
  function anbinden() {
    var fl = flaeche(), sn = document.getElementById('seiten'); if (!fl || !sn) return false;
    fl.addEventListener('scroll', function () { if (!imUmbau() || !streng) merken(); }, { passive: true });
    ['wheel', 'touchmove', 'keydown'].forEach(function (n) { fl.addEventListener(n, function (e) { if (n !== 'keydown' || /^(Page|Arrow|Home|End)/.test(e.key) && !e.target.matches('input,textarea,select')) streng = false; }, { passive: true }); });
    /* Direkt vor dem Leeren (Kern: #seiten.innerHTML = '') steht die letzte wahre Stelle da, auch wenn „scroll“ noch nicht gemeldet ist. */
    var inhalt = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    if (!ALT.ohneNachsehen) Object.defineProperty(sn, 'innerHTML', { configurable: true, get: function () { return inhalt.get.call(this); }, set: function (v) { if (!streng) merken(); vorab(); inhalt.set.call(this, v); } });
    gezeichnet = sn.children.length ? dok() : null;
    new MutationObserver(function () { gezeichnet = dok(); if (imUmbau()) { umbauLaeuft(); setzen(); if (streng) requestAnimationFrame(setzen); } else requestAnimationFrame(merken); }).observe(sn, { childList: true });
    return true;
  }
  // Als Erste gerufen (capture), bevor Kern und Leisten auf „resize“ hin umbauen.
  window.addEventListener('resize', function () {
    if (innerWidth !== breite) {
      // „resize“ kommt vor „scroll“: gerade erst Gerolltes ist noch nicht gemerkt. Die Seiten haben hier noch ihre alte Größe.
      var f = flaeche(); if (!ALT.ohneNachsehen && !imUmbau() && f && (!stelle || stelle.d !== dok() || Math.abs(f.scrollTop - stelle.oben) > 2)) merken();
      breite = innerWidth; streng = true; umbauLaeuft();
      if (!wache) wache = setInterval(function () { if (streng) setzen(); }, 150);   // Leisten rücken nach
    } else {
      var fl = flaeche(), p = fl ? fl.clientWidth : 0; if (p && p !== platz && !ALT.ohnePlatz) umbauLaeuft(); else if (imUmbau()) umbauLaeuft();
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
  window.WPPFenster = { get stelle() { return stelle; }, get imUmbau() { return imUmbau(); }, get falz() { return falzJetzt; }, teile: teile, vonAndroid: function (f) { android = f || null; falz(); (window.__falzLog = window.__falzLog || []).push(Math.round(performance.now()) + " vonAndroid " + JSON.stringify(f) + " breite " + innerWidth + " -> " + falzJetzt); } };
})();

/* Ziehen mit Maus und Finger – aus der Familienakte übernommen (stapel-werkzeug/ziehen.ts, Fassung der Klone in Private-Akte @ ca64f0d,
 * Familienakte 2.28.132), ohne Typen und ohne Bibliothek. Gleiches Verhalten:
 *  • Maus/Stift: Ziehen beginnt nach 5 px Bewegung.
 *  • Finger: lange drücken (0,45 s, still halten) – dann hebt sich ein kleines Schild ab und folgt dem Finger. Bewegt sich der Finger
 *    vorher (> 10 px), ist es kein Ziehen (Rollen bleibt möglich).
 * Ziele tragen `data-zf-ziel`; über einem Ziel steht `data-zf-drueber`. Einträge tragen `data-zf-id` (zum Einordnen davor/danach).
 * Ergänzt für Workflow PDF Pro (Klaus über HS-WPP: „Einfügemarke zeigt den Platz“): der Eintrag unter dem Zeiger trägt
 * `data-zf-einfuegen="vor"|"nach"`; `zielVor(unter, y, x, quer)` kennt waagerechte Reihen (Raster). Quelle bleibt die FA – dort ändern.
 */
(function () {
  'use strict';
  if (window.WFPZiehen) return;
  var gerade = false;
  function ziehtGerade() { return gerade; }
  function eintragVon(unter) { return unter && unter.closest ? unter.closest('[data-zf-id]') : null; }
  /* Wohin: vor dem Eintrag unter dem Zeiger (erste Hälfte) oder danach; außerhalb der Einträge ans Ende (null).
     quer = Raster/Reihe: die Hälfte zählt waagerecht. */
  function zielVor(unter, y, x, quer) {
    var e = eintragVon(unter); if (!e) return null;
    var r = e.getBoundingClientRect(), vor = quer ? x < r.left + r.width / 2 : y < r.top + r.height / 2;
    if (vor) return e.dataset.zfId || null;
    var n = e.nextElementSibling; while (n && !(n.dataset && n.dataset.zfId)) n = n.nextElementSibling;
    return n ? n.dataset.zfId : null;
  }
  function anfangen(e, schild, ende, opt) {
    opt = opt || {};
    if ((e.button || 0) > 0) return;
    var finger = e.pointerType === 'touch', x0 = e.clientX, y0 = e.clientY;
    var an = false, timer = 0, geist = null, letzt = null, marke = null;
    var unter = function (x, y) { return document.elementFromPoint(x, y); };
    var ziel = function (x, y) { var u = unter(x, y); return u && u.closest ? u.closest('[data-zf-ziel]') : null; };
    var markieren = function (z) { if (letzt === z) return; if (letzt) letzt.removeAttribute('data-zf-drueber'); if (z) z.setAttribute('data-zf-drueber', ''); letzt = z; };
    var einfuegen = function (x, y) {
      var u = unter(x, y), e2 = eintragVon(u);
      if (marke && marke !== e2) marke.removeAttribute('data-zf-einfuegen');
      marke = e2;
      if (e2) { var r = e2.getBoundingClientRect(); e2.setAttribute('data-zf-einfuegen', (opt.quer ? x < r.left + r.width / 2 : y < r.top + r.height / 2) ? 'vor' : 'nach'); }
    };
    var setzen = function (x, y) { if (geist) { geist.style.left = (x + 10) + 'px'; geist.style.top = (y + 10) + 'px'; } };
    var starten = function () {
      an = true; gerade = true;
      geist = document.createElement('div'); geist.className = 'zf-geist'; geist.setAttribute('aria-hidden', 'true'); geist.textContent = schild;
      document.body.appendChild(geist); setzen(x0, y0);
      document.body.setAttribute('data-zf-zieht', '');
      try { if (navigator.vibrate) navigator.vibrate(15); } catch (_) {}
    };
    var aufraeumen = function () {
      clearTimeout(timer);
      window.removeEventListener('pointermove', bewegt); window.removeEventListener('pointerup', los); window.removeEventListener('pointercancel', abbruch);
      if (geist) geist.remove(); geist = null; markieren(null); if (marke) marke.removeAttribute('data-zf-einfuegen'); marke = null;
      document.body.removeAttribute('data-zf-zieht');
    };
    var bewegt = function (m) {
      var weit = Math.hypot(m.clientX - x0, m.clientY - y0);
      if (!an) { if (finger) { if (weit > 10) aufraeumen(); return; } if (weit <= 5) return; starten(); }
      m.preventDefault(); setzen(m.clientX, m.clientY); markieren(ziel(m.clientX, m.clientY)); einfuegen(m.clientX, m.clientY);
    };
    var los = function (u) {
      var war = an, z = war ? ziel(u.clientX, u.clientY) : null, el = war ? unter(u.clientX, u.clientY) : null;
      aufraeumen();
      if (war) { ende(z, el, u.clientX, u.clientY); setTimeout(function () { gerade = false; }, 0); }
    };
    var abbruch = function () { aufraeumen(); gerade = false; };
    window.addEventListener('pointermove', bewegt, { passive: false });
    window.addEventListener('pointerup', los);
    window.addEventListener('pointercancel', abbruch);
    if (finger) timer = setTimeout(starten, 450);
  }
  /* Finger: die Einträge dürfen rollen (touch-action: pan-y); erst wenn das lange Drücken gegriffen hat, gehört die Bewegung dem Ziehen.
     Der Zuhörer steht dauerhaft da – einer, der erst beim Drücken dazukommt, kommt für den laufenden Finger zu spät. */
  document.addEventListener('touchmove', function (e) { if (gerade && e.cancelable && !window.__ziehenOhneHalt) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', function (e) { if (gerade) e.preventDefault(); });
  window.WFPZiehen = Object.freeze({ anfangen: anfangen, ziehtGerade: ziehtGerade, zielVor: zielVor });
})();

/* Zusammenführen-Container – übernommen aus der Familienakte (Klone in Private-Akte @ ca64f0d = Familienakte 2.28.132):
 *   stapel-werkzeug/kern/zusammen.ts  → Rechnung (zfDazu, zfVerschieben, zfEntfernen, zfQuellen, seitenZusammenfuegen), ohne Typen
 *   stapel-werkzeug/zusammen-container.tsx → Oberfläche, ohne React (gleiche Teile, gleiche data-zf-*-Kennungen, gleiche Texte)
 *   stapel-werkzeug/zusammen.css → native/pro-zusammen.css
 * Seiten oder ganze PDFs hineinziehen (Maus; Finger: lange drücken – native/pro-ziehen.js = ziehen.ts) oder mit ＋ dazulegen, umsortieren
 * (ziehen oder ↑/↓), entfernen, ansehen, „Zusammenführen“, teilen. Die Liste gehört der App; der Container zeichnet sie nur.
 * Ergänzt für Workflow PDF Pro: Einklappen (am Handy ein Unterteil), Knopf „＋ PDF“ (die App bietet ihre Bibliothek an).
 * Quelle der Rechnung bleibt die Familienakte – dort ändern, hier nachziehen.
 */
(function () {
  'use strict';
  if (window.WFPZusammen) return;
  var schluessel = function (e) { return e.qKey + '#' + e.seite; };
  var zaehler = 0;
  var neueId = function () { return 'zf-' + Date.now().toString(36) + '-' + (zaehler++).toString(36); };

  /* ---------- Rechnung (kern/zusammen.ts) ---------- */
  /** Seiten dazulegen (vor `vorId`, sonst ans Ende). Eine Seite liegt höchstens einmal im Container. */
  function zfDazu(liste, neu, vorId) {
    var da = new Set(liste.map(schluessel));
    var dazu = neu.filter(function (e) { var k = schluessel(e); if (da.has(k)) return false; da.add(k); return true; }).map(function (e) { return Object.assign({}, e, { id: neueId() }); });
    if (!dazu.length) return liste;
    var i = vorId ? liste.findIndex(function (e) { return e.id === vorId; }) : -1;
    return i < 0 ? liste.concat(dazu) : liste.slice(0, i).concat(dazu, liste.slice(i));
  }
  /** Eintrag `id` vor `vorId` setzen (null = ans Ende). */
  function zfVerschieben(liste, id, vorId) {
    var e = liste.find(function (x) { return x.id === id; }); if (!e || id === vorId) return liste;
    var ohne = liste.filter(function (x) { return x.id !== id; });
    var i = vorId ? ohne.findIndex(function (x) { return x.id === vorId; }) : -1;
    return i < 0 ? ohne.concat([e]) : ohne.slice(0, i).concat([e], ohne.slice(i));
  }
  function zfEntfernen(liste, id) { return liste.filter(function (x) { return x.id !== id; }); }
  /** Welche Quellen ganz im Container liegen und welche Seiten aus den übrigen entnommen sind. */
  function zfQuellen(liste, seitenzahl) {
    var je = {}; liste.forEach(function (e) { (je[e.qKey] = je[e.qKey] || new Set()).add(e.seite); });
    var ganz = [], entnommen = {};
    Object.keys(je).forEach(function (q) {
      var s = je[q], n = seitenzahl[q] || 0, alle = true; for (var i = 0; i < n; i++) if (!s.has(i)) alle = false;
      if (n > 0 && s.size >= n && alle) ganz.push(q); else entnommen[q] = Array.from(s).sort(function (a, b) { return a - b; });
    });
    return { ganz: ganz, entnommen: entnommen };
  }
  /** Ein PDF aus den Seiten des Containers, genau in dieser Reihenfolge (Originale unverändert). */
  async function seitenZusammenfuegen(quellen, liste, pdfLib, programm) {
    if (!liste.length) throw new Error('Keine Seiten zum Zusammenführen.');
    var P = pdfLib.PDFDocument, geladen = new Map(), ziel = await P.create();
    if (programm) { ziel.setProducer(programm); ziel.setCreator(programm + ' · zusammengeführt'); }
    for (var k = 0; k < liste.length; k++) {
      var e = liste[k], b = quellen[e.qKey]; if (!b) throw new Error('„' + e.name + '“ ist nicht mehr da.');
      var q = geladen.get(e.qKey); if (!q) { q = await P.load(b, { ignoreEncryption: true }); geladen.set(e.qKey, q); }
      var s = (await ziel.copyPages(q, [e.seite]))[0];
      var d = (((e.drehung || 0) % 360) + 360) % 360;
      if (d && pdfLib.degrees) s.setRotation(pdfLib.degrees((s.getRotation().angle + d) % 360));
      ziel.addPage(s);
    }
    return ziel.save();
  }

  /* ---------- Oberfläche (zusammen-container.tsx) ---------- */
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var I = {
    griff: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-kein-strich><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>',
    plus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" data-kein-strich><path d="M12 5v14M5 12h14"/></svg>',
    hoch: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" data-kein-strich><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
    runter: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" data-kein-strich><path d="M12 5v14M19 12l-7 7-7-7"/></svg>',
    weg: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" data-kein-strich><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
    auge: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" data-kein-strich><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    zu: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" data-kein-strich><path d="M18 6L6 18M6 6l12 12"/></svg>',
    teilen: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" data-kein-strich><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>'
  };
  /** Zeichnet den Container in `el`. o = { eintraege, bild(e), quellen [{qKey,name,seiten}], onAblegen(zug, vorId), onVerschieben(id, vorId),
   *  onEntfernen(id), onAnsehen(e), onZusammenfuehren(), onSchliessen(), onTeilen?(), onOeffnen?(), onPdfWaehlen?(), arbeit, ergebnis, zu, onKlappen?() } */
  function zeichnen(el, o) {
    var Z = window.WFPZiehen, ez = o.eintraege, n = ez.length;
    el.className = 'zf-container' + (o.zu ? ' zf-zu-geklappt' : ''); el.setAttribute('data-zf-ziel', 'container'); el.setAttribute('aria-label', 'Zusammenführen'); el.dataset.zfContainer = n;
    var h = '<div class="zf-kopf">' + (o.onKlappen ? '<button type="button" class="zf-klapp" data-zf-klapp aria-expanded="' + !o.zu + '" aria-label="' + (o.zu ? 'Zusammenführen aufklappen' : 'Zusammenführen einklappen') + '">' + (o.zu ? '▴' : '▾') + '</button>' : '') +
      '<b>Zusammenführen</b><span class="zf-zahl">' + n + ' ' + (n === 1 ? 'Seite' : 'Seiten') + '</span>' +
      '<button type="button" class="icon-button zf-zu" data-zf-schliessen aria-label="Zusammenführen schließen">' + I.zu + '</button></div>';
    if (!o.zu) {
      h += '<ul class="zf-quellen" aria-label="Ganze PDFs">' + (o.quellen || []).map(function (q) {
        return '<li><span class="zf-griff" data-zf-pdf-griff="' + esc(q.qKey) + '" title="Ziehen: ganzes PDF hinein (Finger: lange drücken)">' + I.griff + '</span><span class="zf-name" title="' + esc(q.name) + '">' + esc(q.name) + '</span>' +
          '<button type="button" class="zf-klein" data-zf-pdf-dazu="' + esc(q.qKey) + '" aria-label="' + esc(q.name) + ' ganz dazulegen">' + I.plus + 'PDF</button></li>';
      }).join('') + (o.onPdfWaehlen ? '<li class="zf-pdf-wahl"><button type="button" class="zf-klein" data-zf-pdf-waehlen>' + I.plus + 'PDF aus der Bibliothek …</button></li>' : '') + '</ul>';
      h += !n ? '<p class="zf-leer" data-zf-leer>Seiten hierher ziehen oder an der Seite ＋ tippen.</p>' : '<ol class="zf-liste">' + ez.map(function (z, i) {
        var b = o.bild && o.bild(z);
        return '<li data-zf-id="' + z.id + '" data-zf-eintrag="' + esc(z.qKey + '#' + z.seite) + '"><span class="zf-griff" data-zf-griff="' + (i + 1) + '" title="Ziehen: umsortieren (Finger: lange drücken)">' + I.griff + '</span>' +
          '<button type="button" class="zf-bild" data-zf-ansehen="' + (i + 1) + '" aria-label="Seite ' + (z.seite + 1) + ' aus ' + esc(z.name) + ' ansehen">' + (b ? '<img src="' + b + '" alt="">' : I.auge) + '</button>' +
          '<span class="zf-name" title="' + esc(z.name) + ' · Seite ' + (z.seite + 1) + '"><b>' + (i + 1) + '.</b> S. ' + (z.seite + 1) + ' · ' + esc(z.name) + '</span>' +
          '<span class="zf-knoepfe"><button type="button" class="zf-klein" data-zf-hoch="' + (i + 1) + '" aria-label="nach oben"' + (i === 0 ? ' disabled' : '') + '>' + I.hoch + '</button>' +
          '<button type="button" class="zf-klein" data-zf-runter="' + (i + 1) + '" aria-label="nach unten"' + (i === n - 1 ? ' disabled' : '') + '>' + I.runter + '</button>' +
          '<button type="button" class="zf-klein" data-zf-weg="' + (i + 1) + '" aria-label="aus dem Container nehmen">' + I.weg + '</button></span></li>';
      }).join('') + '</ol>';
      h += '<div class="zf-fuss"><button type="button" class="wpp-pille32 wpp-haupt" data-zf-los title="Als ein PDF zusammenführen"' + (!n || o.arbeit ? ' disabled' : '') + '>' + (o.arbeit ? 'Wird zusammengeführt …' : 'Zusammenführen') + '</button>' +
        (o.ergebnis ? '<p class="zf-ergebnis" data-zf-ergebnis="' + esc(o.ergebnis) + '"><span class="zf-name" title="' + esc(o.ergebnis) + '">✓ ' + esc(o.ergebnis) + '</span>' +
          (o.onOeffnen ? '<button type="button" class="text-link" data-zf-oeffnen>Öffnen</button>' : '') + (o.onTeilen ? '<button type="button" class="text-link" data-zf-teilen>' + I.teilen + 'Teilen</button>' : '') + '</p>' : '') + '</div>';
    }
    el.innerHTML = h;
    var an = function (sel, f) { el.querySelectorAll(sel).forEach(f); };
    var klick = function (f) { return function () { if (Z && Z.ziehtGerade()) return; f.apply(this, arguments); }; };
    an('[data-zf-schliessen]', function (b) { b.onclick = o.onSchliessen; });
    an('[data-zf-klapp]', function (b) { b.onclick = o.onKlappen; });
    an('[data-zf-pdf-waehlen]', function (b) { b.onclick = o.onPdfWaehlen; });
    an('[data-zf-los]', function (b) { b.onclick = o.onZusammenfuehren; });
    an('[data-zf-teilen]', function (b) { b.onclick = o.onTeilen; });
    an('[data-zf-oeffnen]', function (b) { b.onclick = o.onOeffnen; });
    an('[data-zf-pdf-dazu]', function (b) { b.onclick = klick(function () { o.onAblegen({ art: 'pdf', qKey: b.dataset.zfPdfDazu }, null); }); });
    an('[data-zf-pdf-griff]', function (g) {
      var q = (o.quellen || []).find(function (x) { return x.qKey === g.dataset.zfPdfGriff; });
      g.addEventListener('pointerdown', function (e) { if (!Z) return; Z.anfangen(e, q.name + ' (' + q.seiten + ' S.)', function (ziel, unter, x, y) { if (ziel && ziel.dataset.zfZiel === 'container') o.onAblegen({ art: 'pdf', qKey: q.qKey }, Z.zielVor(unter, y)); }); });
    });
    var nach = function (i, um) { var z = ez[i], j = i + um; if (!z || j < 0 || j >= n) return; o.onVerschieben(z.id, um < 0 ? ez[j].id : (ez[j + 1] ? ez[j + 1].id : null)); };
    an('[data-zf-hoch]', function (b) { b.onclick = function () { nach(+b.dataset.zfHoch - 1, -1); }; });
    an('[data-zf-runter]', function (b) { b.onclick = function () { nach(+b.dataset.zfRunter - 1, 1); }; });
    an('[data-zf-weg]', function (b) { b.onclick = function () { o.onEntfernen(ez[+b.dataset.zfWeg - 1].id); }; });
    an('[data-zf-ansehen]', function (b) { b.onclick = klick(function () { o.onAnsehen(ez[+b.dataset.zfAnsehen - 1]); }); });
    an('[data-zf-griff]', function (g) {
      var z = ez[+g.dataset.zfGriff - 1];
      g.addEventListener('pointerdown', function (e) { if (!Z) return; Z.anfangen(e, 'Seite ' + (z.seite + 1) + ' · ' + z.name, function (ziel, unter, x, y) { if (ziel && ziel.dataset.zfZiel === 'container') o.onVerschieben(z.id, Z.zielVor(unter, y)); }); });
    });
  }

  window.WFPZusammen = Object.freeze({ zfDazu: zfDazu, zfVerschieben: zfVerschieben, zfEntfernen: zfEntfernen, zfQuellen: zfQuellen, seitenZusammenfuegen: seitenZusammenfuegen, zeichnen: zeichnen });
})();

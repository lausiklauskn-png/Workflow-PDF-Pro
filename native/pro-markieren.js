/* Markieren und Radieren als echte PDF-Anmerkungen (Bausitzung WPP-B2, 21.12.2026; Klaus' Entwurf „Dokument mit Werkzeugen“).
 *
 * In keiner App von Klaus gab es das – darum neu, als eigener Baustein, damit andere Apps ihn später byte-gleich übernehmen können.
 * Quelle ist dieses Repo (native/pro-markieren.js + .css). Keine Abhängigkeit vom Kern; die App reicht hinein, was sie hat.
 *
 *   • Textmarker in 5 Farben (Gelb, Grün, Blau, Rosa, Orange) und Unterstreichen – über erkanntem Text: Wort-Rahmen aus der
 *     Textschicht oder der Texterkennung, Stücke der Form [text, x%, y%, w%, h%] (wie der Seitentext der Workflow-PDF-Bibliothek).
 *   • Gespeichert als /Highlight bzw. /Underline-Anmerkung mit QuadPoints, Farbe, eigenem Erscheinungsbild (Multiplizieren) und
 *     Kennung /NM „wpp-mark-…“ – andere PDF-Programme zeigen sie. Der Inhalt der Seite (Content-Stream) bleibt Byte für Byte.
 *   • Radieren: eine Markierung antippen → weg; „Rückgängig“ setzt genau dieselbe Anmerkung wieder ein.
 *   • Lage über die Matrix der Anzeige je Seite (pdf.js-Viewport bei Maßstab 1: [a b c d e f]) – gedrehte Seiten stimmen.
 *
 * Reine Rechnung (ohne DOM) oben, Oberfläche (Ziehen über Wörter, Antippen zum Radieren) unten.
 * Gegenprobe-Schalter (nur Proben): window.__markOhneAp (kein Erscheinungsbild), window.__markInhalt (verändert den Seiteninhalt),
 *   window.__markRadierenTot (Radieren entfernt nichts), window.__markRueckTot (Rückgängig setzt nichts zurück).
 */
(function () {
  'use strict';
  if (window.WFPMarkieren) return;
  var FASSUNG = 1;
  var FARBEN = [
    { name: 'Gelb', css: '#ffe066', rgb: [1, 0.878, 0.4] },
    { name: 'Grün', css: '#8ce99a', rgb: [0.549, 0.914, 0.604] },
    { name: 'Blau', css: '#74c0fc', rgb: [0.455, 0.753, 0.988] },
    { name: 'Rosa', css: '#f783ac', rgb: [0.969, 0.514, 0.675] },
    { name: 'Orange', css: '#ffa94d', rgb: [1, 0.663, 0.302] }
  ];
  var r2 = function (v) { return Math.round(v * 100) / 100; };

  /* ---------- Rechnung ---------- */
  /* Stücke → Wörter: ein Stück der Textschicht ist oft eine ganze Zeile; die Wörter bekommen ihren Anteil nach Zeichen
     (wie trefferRahmen im PDF-Leser der Familienakte). */
  function woerter(stuecke) {
    var out = [];
    (stuecke || []).forEach(function (s) {
      if (!s || typeof s[0] !== 'string') return;
      var t = s[0], x = +s[1], y = +s[2], w = +s[3], h = +s[4], n = Math.max(1, t.length);
      if (!(w > 0 && h > 0)) return;
      var re = /\S+/g, m;
      while ((m = re.exec(t))) out.push({ text: m[0], x: x + w * m.index / n, y: y, w: Math.max(0.3, w * m[0].length / n), h: h });
    });
    return out;
  }
  function schneidet(a, b) { return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; }
  /* Auswahl wie in einem Lesegerät: vom Wort am Anfang des Zugs bis zum Wort am Ende, in Lesereihenfolge; gezeichnet je Zeile ein Rahmen. */
  function zeilen(ws) {
    var sortiert = ws.slice().sort(function (a, b) { return a.y - b.y || a.x - b.x; }), z = [];
    sortiert.forEach(function (w) {
      var letzte = z[z.length - 1];
      if (letzte && Math.abs((letzte.y + letzte.h / 2) - (w.y + w.h / 2)) < Math.max(letzte.h, w.h) * 0.5) letzte.ws.push(w);
      else z.push({ y: w.y, h: w.h, ws: [w] });
    });
    z.forEach(function (l) { l.ws.sort(function (a, b) { return a.x - b.x; }); });
    return z;
  }
  function naechstes(ws, p) {
    var best = null, bd = Infinity;
    ws.forEach(function (w, i) { var dx = Math.max(w.x - p.x, 0, p.x - (w.x + w.w)), dy = Math.max(w.y - p.y, 0, p.y - (w.y + w.h)), d = dx * dx + dy * dy * 4; if (d < bd) { bd = d; best = i; } });
    return bd < 9 ? best : null; // höchstens ~3 % daneben
  }
  function auswahl(ws, von, bis) {
    if (!ws.length) return [];
    var z = zeilen(ws), folge = []; z.forEach(function (l) { l.ws.forEach(function (w) { folge.push(w); }); });
    var a = naechstes(folge, von), b = naechstes(folge, bis || von);
    if (a == null && b == null) return [];
    if (a == null) a = b; if (b == null) b = a;
    var lo = Math.min(a, b), hi = Math.max(a, b), gewaehlt = folge.slice(lo, hi + 1);
    return zeilen(gewaehlt).map(function (l) {
      var x0 = Math.min.apply(null, l.ws.map(function (w) { return w.x; })), x1 = Math.max.apply(null, l.ws.map(function (w) { return w.x + w.w; }));
      var y0 = Math.min.apply(null, l.ws.map(function (w) { return w.y; })), y1 = Math.max.apply(null, l.ws.map(function (w) { return w.y + w.h; }));
      return { x: r2(x0), y: r2(y0), w: r2(x1 - x0), h: r2(y1 - y0), text: l.ws.map(function (w) { return w.text; }).join(' ') };
    });
  }
  /* Anzeige (Prozent) ↔ PDF-Raum über die Viewport-Matrix t der Seite bei Maßstab 1 (Breite w, Höhe h der Anzeige). */
  function zuPdf(t, X, Y) { var a = t[0], b = t[1], c = t[2], d = t[3], e = t[4], f = t[5], det = a * d - b * c; return [(d * (X - e) - c * (Y - f)) / det, (-b * (X - e) + a * (Y - f)) / det]; }
  function zuAnzeige(t, x, y) { return [t[0] * x + t[2] * y + t[4], t[1] * x + t[3] * y + t[5]]; }
  function quad(seite, r) {
    var X = r.x / 100 * seite.w, Y = r.y / 100 * seite.h, W = r.w / 100 * seite.w, H = r.h / 100 * seite.h;
    var ol = zuPdf(seite.t, X, Y), or = zuPdf(seite.t, X + W, Y), ul = zuPdf(seite.t, X, Y + H), ur = zuPdf(seite.t, X + W, Y + H);
    return ol.concat(or, ul, ur); // QuadPoints: oben links, oben rechts, unten links, unten rechts (wie Acrobat)
  }
  function quadZuRahmen(seite, q) {
    var xs = [], ys = [];
    for (var i = 0; i < 8; i += 2) { var p = zuAnzeige(seite.t, q[i], q[i + 1]); xs.push(p[0]); ys.push(p[1]); }
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    return { x: r2(x0 / seite.w * 100), y: r2(y0 / seite.h * 100), w: r2((x1 - x0) / seite.w * 100), h: r2((y1 - y0) / seite.h * 100) };
  }
  function farbeVon(rgb) {
    if (!rgb || rgb.length < 3) return FARBEN[0];
    var best = FARBEN[0], bd = Infinity;
    FARBEN.forEach(function (f) { var d = 0; for (var i = 0; i < 3; i++) d += Math.pow(f.rgb[i] - rgb[i], 2); if (d < bd) { bd = d; best = f; } });
    return best;
  }
  var neueKennung = function () { return 'wpp-mark-' + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)); };
  var zahl = function (v) { return (Math.round(v * 1000) / 1000).toString(); };

  /* Erscheinungsbild: Highlight = gefüllte Vierecke (Multiplizieren, damit die Schrift lesbar bleibt), Underline = Linie unten. */
  function erscheinung(art, quads, rgb) {
    var s = '/GS0 gs ' + rgb.map(zahl).join(' ') + (art === 'Highlight' ? ' rg\n' : ' RG\n');
    for (var i = 0; i < quads.length; i += 8) {
      var q = quads.slice(i, i + 8);
      if (art === 'Highlight') s += zahl(q[0]) + ' ' + zahl(q[1]) + ' m ' + zahl(q[2]) + ' ' + zahl(q[3]) + ' l ' + zahl(q[6]) + ' ' + zahl(q[7]) + ' l ' + zahl(q[4]) + ' ' + zahl(q[5]) + ' l h f\n';
      else {
        var dx = q[0] - q[4], dy = q[1] - q[5], hoehe = Math.hypot(dx, dy) || 10, d = Math.max(0.6, hoehe * 0.07), k = 0.08;
        var ax = q[4] + dx * k, ay = q[5] + dy * k, bx = q[6] + dx * k, by = q[7] + dy * k;
        s += zahl(d) + ' w ' + zahl(ax) + ' ' + zahl(ay) + ' m ' + zahl(bx) + ' ' + zahl(by) + ' l S\n';
      }
    }
    return s;
  }
  function huelle(quads) {
    var xs = [], ys = []; for (var i = 0; i < quads.length; i += 2) { xs.push(quads[i]); ys.push(quads[i + 1]); }
    return [Math.min.apply(null, xs) - 1, Math.min.apply(null, ys) - 1, Math.max.apply(null, xs) + 1, Math.max.apply(null, ys) + 1];
  }
  function pdfDatum(d) { var p = function (n) { return String(n).padStart(2, '0'); }; return 'D:' + d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds()) + 'Z'; }

  /* Fügt eine Anmerkung ein. m = { seite: Index, art: 'Highlight'|'Underline', farbe: Name, rahmen: [{x,y,w,h} in %] }, seiten = [{w,h,t}] der Anzeige. */
  async function einfuegen(bytes, seiten, m) {
    var L = window.PDFLib, doc = await L.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
    var page = doc.getPage(m.seite), info = seiten[m.seite], ctx = doc.context;
    var f = FARBEN.find(function (x) { return x.name === m.farbe; }) || FARBEN[0], art = m.art === 'Underline' ? 'Underline' : 'Highlight';
    var quads = []; m.rahmen.forEach(function (r) { quads = quads.concat(quad(info, r)); });
    var rect = huelle(quads), id = m.id || neueKennung();
    var dict = {
      Type: 'Annot', Subtype: art, Rect: rect, QuadPoints: quads, C: f.rgb, F: 4,
      NM: L.PDFString.of(id), T: L.PDFString.of('Workflow PDF Pro'), M: L.PDFString.of(pdfDatum(new Date())),
      Contents: L.PDFHexString.fromText(m.rahmen.map(function (r) { return r.text || ''; }).join(' ').slice(0, 500)), P: page.ref
    };
    if (art === 'Highlight') dict.CA = 1;
    if (!window.__markOhneAp) {
      var gs = ctx.obj({ Type: 'ExtGState', BM: art === 'Highlight' ? 'Multiply' : 'Normal', CA: 1, ca: 1 });
      var ap = ctx.stream(erscheinung(art, quads, f.rgb), { Type: 'XObject', Subtype: 'Form', BBox: rect, Resources: { ExtGState: { GS0: gs } } });
      dict.AP = { N: ctx.register(ap) };
    }
    page.node.addAnnot(ctx.register(ctx.obj(dict)));
    if (window.__markInhalt) page.drawRectangle({ x: rect[0], y: rect[1], width: 4, height: 4 }); // nur Gegenprobe
    return { bytes: await doc.save({ useObjectStreams: false }), id: id };
  }
  function nmVon(L, d) { var v = d.lookup(L.PDFName.of('NM')); try { return v ? v.decodeText() : ''; } catch (_) { return ''; } }
  function zahlen(arr) { var out = []; if (!arr) return out; for (var i = 0; i < arr.size(); i++) { var n = arr.lookup(i); out.push(n && typeof n.asNumber === 'function' ? n.asNumber() : NaN); } return out; }
  /* Alle Highlight-/Underline-Anmerkungen lesen (auch fremde). Ohne /NM bekommen sie eine Kennung aus Seite und Stelle. */
  async function lesen(bytes, seiten) {
    var L = window.PDFLib, doc = await L.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false }), out = [];
    doc.getPages().forEach(function (page, s) {
      var annots = page.node.Annots(); if (!annots || !seiten[s]) return;
      for (var i = 0; i < annots.size(); i++) {
        var d = annots.lookup(i); if (!d || typeof d.lookup !== 'function') continue;
        var st = d.lookup(L.PDFName.of('Subtype')); st = st && st.asString ? st.asString().replace('/', '') : '';
        if (st !== 'Highlight' && st !== 'Underline') continue;
        var q = zahlen(d.lookup(L.PDFName.of('QuadPoints'))), rahmen = [];
        if (q.length >= 8 && q.every(isFinite)) for (var k = 0; k + 7 < q.length; k += 8) rahmen.push(quadZuRahmen(seiten[s], q.slice(k, k + 8)));
        else { var r = zahlen(d.lookup(L.PDFName.of('Rect'))); if (r.length === 4) rahmen.push(quadZuRahmen(seiten[s], [r[0], r[3], r[2], r[3], r[0], r[1], r[2], r[1]])); }
        out.push({ id: nmVon(L, d) || ('p' + s + '-' + i), seite: s, art: st, farbe: farbeVon(zahlen(d.lookup(L.PDFName.of('C')))).name, rahmen: rahmen });
      }
    });
    return out;
  }
  /* Entfernt die Anmerkung mit dieser Kennung. Liefert die Bytes und die Anmerkung (für „Rückgängig“). */
  async function entfernen(bytes, seiten, id) {
    var vorher = await lesen(bytes, seiten), m = vorher.find(function (x) { return x.id === id; });
    if (window.__markRadierenTot) return { bytes: bytes, entfernt: null }; // nur Gegenprobe
    if (!m) return { bytes: bytes, entfernt: null };
    var L = window.PDFLib, doc = await L.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
    var page = doc.getPage(m.seite), annots = page.node.Annots(), zaehl = 0;
    for (var i = 0; i < annots.size(); i++) {
      var d = annots.lookup(i); if (!d || typeof d.lookup !== 'function') continue;
      var st = d.lookup(L.PDFName.of('Subtype')); st = st && st.asString ? st.asString().replace('/', '') : '';
      if (st !== 'Highlight' && st !== 'Underline') continue;
      if ((nmVon(L, d) || ('p' + m.seite + '-' + i)) === id) { annots.remove(i); zaehl++; break; }
    }
    if (!zaehl) return { bytes: bytes, entfernt: null };
    return { bytes: await doc.save({ useObjectStreams: false }), entfernt: m };
  }

  /* ---------- Oberfläche ----------
     binden({
       seitenElemente: () => [HTMLElement je Seite, data-i = Index],   // die gezeichneten Seiten der App
       seitenInfo: () => [{w,h,t}],                                     // Anzeige-Maße und Matrix je Seite
       bytes: () => Uint8Array,                                         // aktuelle PDF
       stuecke: async (i) => [[text,x,y,w,h], …],                       // Text der Seite i in Prozent
       speichern: async (bytes, grund) => void,                         // dauerhaft ablegen und neu zeichnen
       meldung: (text, rueckgaengig?) => void
     }) → { modus(art|null), farbe(name), unterstreichen(bool), zeichnen(), stand }
  */
  function binden(o) {
    var S = { modus: null, farbe: 'Gelb', unter: false, marken: [], zuletzt: null, beschaeftigt: false };
    var stueckCache = new Map();
    async function marken() { try { S.marken = await lesen(o.bytes(), o.seitenInfo()); } catch (e) { console.warn('Markierungen lesen', e); S.marken = []; } zeichnen(); }
    function lage(el) { var l = el.querySelector(':scope > .pm-lage'); if (!l) { l = document.createElement('div'); l.className = 'pm-lage'; el.appendChild(l); } return l; }
    function zeichnen() {
      var els = o.seitenElemente();
      els.forEach(function (el) {
        var i = +el.dataset.i, l = lage(el); l.dataset.modus = S.modus || '';
        l.innerHTML = '';
        S.marken.filter(function (m) { return m.seite === i; }).forEach(function (m) {
          m.rahmen.forEach(function (r) {
            var b = document.createElement('button'); b.type = 'button'; b.className = 'pm-marke'; b.dataset.markId = m.id; b.dataset.art = m.art; b.dataset.farbe = m.farbe;
            b.setAttribute('aria-label', (m.art === 'Underline' ? 'Unterstreichung' : 'Markierung ' + m.farbe) + ' entfernen');
            b.tabIndex = S.modus === 'radieren' ? 0 : -1;
            b.style.cssText = 'left:' + r.x + '%;top:' + r.y + '%;width:' + r.w + '%;height:' + r.h + '%';
            l.appendChild(b);
          });
        });
      });
    }
    async function stuecke(i) { if (!stueckCache.has(i)) stueckCache.set(i, Promise.resolve(o.stuecke(i)).then(function (s) { return s || []; }, function () { return []; })); return stueckCache.get(i); }
    function punkt(el, e) { var r = el.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.height * 100 }; }
    var zug = null;
    function los(e) {
      if (!S.modus) return;
      var l = e.target.closest && e.target.closest('.pm-lage'); if (!l) return;
      var el = l.parentElement, i = +el.dataset.i;
      if (S.modus === 'radieren') {
        var b = e.target.closest('.pm-marke'); if (!b) return;
        e.preventDefault(); e.stopPropagation(); radieren(b.dataset.markId); return;
      }
      e.preventDefault();
      try { l.setPointerCapture(e.pointerId); } catch (_) {}
      var z = zug = { id: e.pointerId, el: el, l: l, i: i, von: punkt(el, e), bis: punkt(el, e), ws: null };
      z.wsP = stuecke(i).then(function (s) { z.ws = woerter(s); vorschau(); return z.ws; });
    }
    function vorschau() {
      if (!zug || !zug.ws) return;
      var alt = zug.l.querySelectorAll('.pm-vorschau'); alt.forEach(function (x) { x.remove(); });
      auswahl(zug.ws, zug.von, zug.bis).forEach(function (r) {
        var v = document.createElement('i'); v.className = 'pm-vorschau'; v.dataset.art = S.unter ? 'Underline' : 'Highlight'; v.dataset.farbe = S.farbe;
        v.style.cssText = 'left:' + r.x + '%;top:' + r.y + '%;width:' + r.w + '%;height:' + r.h + '%'; zug.l.appendChild(v);
      });
    }
    function zieh(e) { if (!zug || zug.id !== e.pointerId) return; zug.bis = punkt(zug.el, e); vorschau(); }
    async function ende(e) {
      if (!zug || zug.id !== e.pointerId) return;
      var z = zug; zug = null; z.l.querySelectorAll('.pm-vorschau').forEach(function (x) { x.remove(); });
      await z.wsP;
      if (!z.ws.length) { o.meldung('Auf dieser Seite ist noch kein Text erkannt. Erst „OCR“ einschalten, dann markieren.'); return; }
      var rahmen = auswahl(z.ws, z.von, z.bis); if (!rahmen.length) return;
      await markieren(z.i, rahmen);
    }
    async function arbeit(f) {
      if (S.beschaeftigt) return; S.beschaeftigt = true;
      try { return await f(); } catch (e) { console.error(e); o.meldung('⚠️ ' + (e.message || e)); } finally { S.beschaeftigt = false; }
    }
    function markieren(i, rahmen, art, farbe) {
      return arbeit(async function () {
        var r = await einfuegen(o.bytes(), o.seitenInfo(), { seite: i, art: art || (S.unter ? 'Underline' : 'Highlight'), farbe: farbe || S.farbe, rahmen: rahmen });
        await o.speichern(r.bytes, 'markieren'); await marken(); S.stand.markiert++;
        return r.id;
      });
    }
    function radieren(id) {
      return arbeit(async function () {
        var r = await entfernen(o.bytes(), o.seitenInfo(), id); if (!r.entfernt) return;
        await o.speichern(r.bytes, 'radieren'); S.zuletzt = r.entfernt; await marken(); S.stand.radiert++;
        o.meldung('Markierung entfernt.', rueckgaengig);
      });
    }
    function rueckgaengig() {
      var m = S.zuletzt; if (!m || window.__markRueckTot) return; S.zuletzt = null;
      return arbeit(async function () {
        var r = await einfuegen(o.bytes(), o.seitenInfo(), { id: m.id, seite: m.seite, art: m.art, farbe: m.farbe, rahmen: m.rahmen });
        await o.speichern(r.bytes, 'rueckgaengig'); await marken();
      });
    }
    document.addEventListener('pointerdown', los, true);
    document.addEventListener('pointermove', zieh, true);
    document.addEventListener('pointerup', ende, true);
    document.addEventListener('pointercancel', function (e) { if (zug && zug.id === e.pointerId) { zug.l.querySelectorAll('.pm-vorschau').forEach(function (x) { x.remove(); }); zug = null; } }, true);
    S.stand = { markiert: 0, radiert: 0 };
    return {
      modus: function (m) { S.modus = m || null; document.documentElement.dataset.pmModus = S.modus || ''; zeichnen(); },
      farbe: function (f) { if (f) S.farbe = f; return S.farbe; },
      unterstreichen: function (j) { if (typeof j === 'boolean') S.unter = j; return S.unter; },
      neu: function () { stueckCache.clear(); return marken(); },
      zeichnen: zeichnen, markieren: markieren, radieren: radieren, rueckgaengig: rueckgaengig,
      get marken() { return S.marken; }, get aktiv() { return S.modus; }, stand: S.stand
    };
  }

  window.WFPMarkieren = Object.freeze({ FASSUNG: FASSUNG, FARBEN: FARBEN, woerter: woerter, auswahl: auswahl, quad: quad, quadZuRahmen: quadZuRahmen, einfuegen: einfuegen, lesen: lesen, entfernen: entfernen, binden: binden });
})();

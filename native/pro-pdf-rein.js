/* PDFs ohne Reste schreiben (Datenschutz-Befund WPP-B3, HS-WPP 22.12.2026). Baustein, QUELLE IST DIESES REPO (Workflow PDF Pro); andere Apps übernehmen
 * die Datei byte-gleich (Prüfsumme: native/pro-pdf-rein-herkunft.json, Beschreibung docs/PDF-REIN.md). Reines Skript ohne DOM und ohne App-Bezug, läuft
 * in Seite, iframe und Worker (globalThis.WFPPdfRein) und als CommonJS-Modul.
 *   Befund: pdf-lib schreibt beim Speichern ALLES, was im Speicher liegt, auch was niemand mehr benutzt – gelöschte Seiten samt Text und Bild, Texte
 *   entfernter Notizen, alte Feldinhalte. Und copyPages (Zusammenführen, Aufteilen) zieht über Links, Formularfelder, Antworten auf Notizen und
 *   gemeinsame Ressourcen Teile weggelassener Seiten unsichtbar mit.
 *   Anschluss: Datei laden, fertig – vor ODER nach pdf-lib, auch doppelt. Danach schreibt jedes PDFDocument.save()/saveAsBase64() ohne Reste.
 *     Als Modul: speichernUmhuellen(pdfLib). Scheitert das Aufräumen, wird trotzdem gespeichert (nie Arbeit verlieren) und beiFehler(e) gerufen.
 *   reinigen(doc, pdfLib?) → bericht      ein geladenes Dokument aufräumen (macht save schon selbst)
 *   bytes(b, pdfLib?, { seiten, geaendert, gepackt }?) → { bytes, geaendert, grund, verdacht, bericht }
 *     prüft eine schon gespeicherte Datei; `b` selbst bleibt unverändert, ohne Befund kommt dasselbe Objekt zurück. geaendert: die App hat dieses
 *     Dokument verändert (dann wird immer geprüft); seiten: Seitenzahl, falls bekannt. grund: '' | 'unterschrieben' | 'verschluesselt' | 'unlesbar' |
 *     'gegenpruefung' – dann ist NICHT bereinigt worden, die App sagt es vor dem Weitergeben (verdacht: es gibt Anzeichen für Reste). Fremde, nie von
 *     einer unserer Apps geschriebene Dateien bleiben Byte für Byte. */
(function (welt, fabrik) {
  if (typeof module === 'object' && module.exports) { module.exports = fabrik(welt); return; }
  var da = welt.WFPPdfRein, neu = fabrik(welt); if (da && da.FASSUNG >= neu.FASSUNG) return;   // doppelt geladen: die neuere Fassung gilt
  if (da) neu.beiFehler = da.beiFehler; welt.WFPPdfRein = neu; neu.einhaengen();
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this, function (welt) {
  'use strict';
  var FASSUNG = 3, EIGEN = /pdf-lib|wpp-mark-|Workfl|Familienakte|Familienb|Datei-Organizer|Private Akte|Private Brain|BookLedger/i, API;
  var bibliothek = function (L) { return L || welt.PDFLib; };

  /* Alles, was von den Wurzeln aus erreichbar ist (Verweise als Menge); tun(behaelter) sieht jedes Wörterbuch und jede Liste einmal */
  function erreichbar(ctx, L, wurzeln, tun) {
    var gesehen = new Set(), innen = new Set(), offen = wurzeln.slice(); while (offen.length) { var o = offen.pop(); if (!o) continue;
      if (o instanceof L.PDFRef) { if (!gesehen.has(o)) { gesehen.add(o); offen.push(ctx.lookup(o)); } continue; }
      var behaelter = o instanceof L.PDFArray || o instanceof L.PDFDict ? o : o.dict instanceof L.PDFDict ? o.dict : null; if (!behaelter || innen.has(behaelter)) continue; innen.add(behaelter); if (tun) tun(behaelter);
      var liste = behaelter instanceof L.PDFArray ? behaelter.asArray() : behaelter.values();
      for (var i = 0; i < liste.length; i++) offen.push(liste[i]); }
    return gesehen;
  }
  function werkzeug(doc, L) {
    var ctx = doc.context, N = L.PDFName.of, holen = function (o) { return o instanceof L.PDFRef ? ctx.lookup(o) : o; }, dict = function (o) { o = holen(o); return o instanceof L.PDFDict ? o : o && o.dict instanceof L.PDFDict ? o.dict : null; };
    var feld = function (o, k) { o = dict(o); return o ? holen(o.get(N(k))) : undefined; }; return { ctx: ctx, N: N, holen: holen, dict: dict, feld: feld, art: function (o, k) { return String(feld(o, k)); } };
  }

  /* Verweise kappen, die auf nicht (mehr) enthaltene Seiten führen: Links, Lesezeichen (samt Titel), benannte Ziele, Startseite, Felder, Antworten */
  function verweiseKappen(doc, L, bericht) {
    var w = werkzeug(doc, L), ctx = w.ctx, N = w.N, holen = w.holen, feld = w.feld, art = w.art, D = L.PDFDict, A = L.PDFArray, R = L.PDFRef, kat = doc.catalog, seiten = doc.getPages(), da = new Set(seiten.map(function (p) { return p.ref; }));
    var fehlt = function (r) { return r instanceof R && !da.has(r) && holen(r) instanceof D && art(r, 'Type') === '/Page'; };
    var wort = function (x) { x = holen(x); return x && x.decodeText ? x.decodeText() : x && x.asString ? x.asString() : null; };
    var ziele = null, zieleLesen = function () {   // Namensbaum (PDF 1.2) und die alte Liste im Verzeichnis
      ziele = new Map(); var gesehen = new Set(), baum = function (k) { k = holen(k); if (!(k instanceof D) || gesehen.has(k)) return; gesehen.add(k); var n = feld(k, 'Names'), kids = feld(k, 'Kids'); if (n instanceof A) for (var i = 0; i + 1 < n.size(); i += 2) ziele.set(wort(n.get(i)), n.get(i + 1)); if (kids instanceof A) kids.asArray().forEach(baum); };
      baum(feld(feld(kat, 'Names'), 'Dests')); var liste = feld(kat, 'Dests'); if (liste instanceof D) liste.entries().forEach(function (e) { ziele.set(wort(e[0]), e[1]); });
    };
    var insLeere = function (z, tiefe) { z = holen(z); if (z instanceof D) z = feld(z, 'D'); if (z instanceof A) return z.size() > 0 && fehlt(z.get(0)); var n = z ? wort(z) : null; if (n == null || tiefe > 3) return false; if (!ziele) zieleLesen(); return ziele.has(n) && insLeere(ziele.get(n), (tiefe || 0) + 1); };
    var tot = function (d) { var a = feld(d, 'A'); return insLeere(d.get(N('Dest'))) || a instanceof D && art(a, 'S') === '/GoTo' && insLeere(a.get(N('D'))); };

    var lebendig = new Set(), wurzeln = new Set(), anmerkungen = new Set();   // Formularfelder, die auf einer Seite liegen, mit ihren Eltern
    seiten.forEach(function (p) {
      var an = p.node.Annots(); if (!an) return;
      for (var i = an.size() - 1; i >= 0; i--) { var r = an.get(i), d = holen(r); if (!(d instanceof D)) continue;
        if (art(d, 'Subtype') === '/Link' && tot(d)) { an.remove(i); bericht.verweise++; continue; } anmerkungen.add(d);
        if (art(d, 'Subtype') === '/Widget') for (var o = r, k = 0; k < 50; k++) { lebendig.add(holen(o)); var v = holen(o).get(N('Parent')); if (!(holen(v) instanceof D)) { wurzeln.add(o); break; } o = v; } }
    });
    // Antworten und Notizfenster, die zu einer Anmerkung gehören, die auf keiner Seite steht: sonst käme deren Text mit
    anmerkungen.forEach(function (d) { ['IRT', 'Popup', 'Parent'].forEach(function (k) { var z = feld(d, k); if (!(z instanceof D) || anmerkungen.has(z) || !z.get(N('Rect')) || k === 'Parent' && art(d, 'Subtype') === '/Widget' || k === 'Popup' && feld(z, 'Parent') === d) return; d.delete(N(k)); if (k === 'IRT') d.delete(N('RT')); bericht.notizen++; }); });
    // Lesezeichen: ein Eintrag ohne Seite geht samt Titel; seine noch gültigen Unterpunkte rücken an seine Stelle
    var gl = feld(kat, 'Outlines'), glRef = kat.get(N('Outlines')), besucht = new Set(), weg = 0;
    var binden = function (d, r, l) { ['First', 'Last'].forEach(function (k) { d.delete(N(k)); }); if (!l.length) { d.delete(N('Count')); return; } d.set(N('First'), l[0]); d.set(N('Last'), l[l.length - 1]); var c = feld(d, 'Count'); if (c && c.asNumber) d.set(N('Count'), ctx.obj((c.asNumber() < 0 ? -1 : 1) * l.length)); l.forEach(function (x, i) { var e = holen(x); e.set(N('Parent'), r); if (i) e.set(N('Prev'), l[i - 1]); else e.delete(N('Prev')); if (i < l.length - 1) e.set(N('Next'), l[i + 1]); else e.delete(N('Next')); }); };
    var kette = function (vater) { var l = [], r = vater.get(N('First')); while (holen(r) instanceof D && !besucht.has(holen(r))) { var d = holen(r), vorher = weg; besucht.add(d); var unter = kette(d), weiter = d.get(N('Next')); if (tot(d)) { weg++; l = l.concat(unter); } else { if (weg > vorher) binden(d, r, unter); l.push(r); } r = weiter; } return l; };
    if (gl instanceof D && glRef instanceof R) { var erste = kette(gl); if (weg) { bericht.verweise += weg; if (erste.length) binden(gl, glRef, erste); else kat.delete(N('Outlines')); } }
    // Benannte Ziele ins Leere: auch der Name kann etwas verraten
    var saeubern = function (k, tiefe) { k = holen(k); if (!(k instanceof D) || tiefe > 20) return; var n = feld(k, 'Names'), kids = feld(k, 'Kids'); if (n instanceof A) for (var i = n.size() - 2; i >= 0; i -= 2) if (insLeere(n.get(i + 1))) { n.remove(i + 1); n.remove(i); bericht.verweise++; } if (kids instanceof A) kids.asArray().forEach(function (x) { saeubern(x, tiefe + 1); }); };
    saeubern(feld(feld(kat, 'Names'), 'Dests'), 0); var alteListe = feld(kat, 'Dests'); if (alteListe instanceof D) alteListe.entries().forEach(function (e) { if (insLeere(e[1])) { alteListe.delete(e[0]); bericht.verweise++; } });
    // Eltern der Felder behalten nur Kinder, die auf Seiten liegen – sonst kämen die Werte der anderen Seiten mit
    lebendig.forEach(function (d) { var k = feld(d, 'Kids'); if (k instanceof A) for (var i = k.size() - 1; i >= 0; i--) if (!lebendig.has(holen(k.get(i)))) { k.remove(i); bericht.verweise++; } });
    // Alles übrige Erreichbare (Startseite, Artikelketten, /P …)
    var t = ctx.trailerInfo; erreichbar(ctx, L, [t.Root, t.Info], function (o) {
      if (o instanceof A) { for (var i = 0; i < o.size(); i++) if (fehlt(o.get(i))) { o.set(i, L.PDFNull); bericht.verweise++; } }
      else o.entries().forEach(function (e) { if (fehlt(e[1])) { o.delete(e[0]); bericht.verweise++; } });
    });
    if (!bericht.verweise) return;   // nur wenn wirklich Seiten fehlen: Vorlese-Struktur (trägt ihren Text noch einmal) und Feldverzeichnis
    ['StructTreeRoot', 'MarkInfo'].forEach(function (k) { kat.delete(N(k)); });
    var f = feld(feld(kat, 'AcroForm'), 'Fields'); if (f instanceof A) { while (f.size()) f.remove(f.size() - 1); wurzeln.forEach(function (r) { f.push(r); }); }
  }

  /* Gemeinsame Ressourcen: teilen sich Seiten ein /Resources, steckt das Bild der weggelassenen Seite noch darin. Jede Seite (und jedes Formular darin)
     behält nur, was ihr Inhalt nennt. Gesucht wird jeder /Name in den entpackten Strömen, auch in Texten – lieber einer zu viel als ein sichtbares
     Bild zu wenig. Lässt sich ein Strom nicht entpacken, bleibt dort alles, und bericht.unklar zählt es. */
  function ressourcenKuerzen(doc, L, bericht) {
    var w = werkzeug(doc, L), ctx = w.ctx, N = w.N, holen = w.holen, dict = w.dict, feld = w.feld, art = w.art, D = L.PDFDict, A = L.PDFArray, dek = new TextDecoder('latin1'), fertig = new Set(), FACH = ['XObject', 'Font', 'Pattern', 'Shading', 'ExtGState', 'ColorSpace', 'Properties'];
    var UNKLAR = {}, strom = function (s) { s = holen(s); if (!s) return ''; if (typeof s.getUnencodedContents === 'function') return dek.decode(s.getUnencodedContents()); if (!s.dict || !s.contents) throw UNKLAR; return dek.decode(feld(s, 'Filter') ? L.decodePDFRawStream(s).decode() : s.contents); };
    var nennt = function (text, menge) { var m, re = /\/([^\x00-\x20()<>\[\]{}\/%]+)/g; while ((m = re.exec(text))) menge.add(N(m[1])); };
    var inhalt = function (c, menge) { c = holen(c); if (c instanceof A) { var t = c.asArray().map(strom).join('\n'); nennt(t, menge); } else if (c) nennt(strom(c), menge); };
    // Ströme eines Eintrags, die ohne eigenes /Resources die der Seite benutzen
    var stroeme = function (x) { x = holen(x); var d = dict(x); if (!d) return []; if (art(d, 'Subtype') === '/Form' || art(d, 'PatternType') === '1') return [{ d: d, s: [x] }]; if (art(d, 'Subtype') === '/Type3') { var cp = feld(d, 'CharProcs'); return [{ d: d, s: cp instanceof D ? cp.values() : [] }]; } var sm = feld(d, 'SMask'); if (sm instanceof D && feld(sm, 'G')) return stroeme(sm.get(N('G'))); return []; };
    var kuerzen = function (res, namen) { // → neues Wörterbuch; res bleibt, wie es ist (andere Seiten können es benutzen)
      var kinder = [], neu = ctx.obj({}), offen = true;
      while (offen) { offen = false; FACH.forEach(function (f) { var d = feld(res, f); if (!(d instanceof D)) return; d.entries().forEach(function (e) { if (!namen.has(e[0])) return; stroeme(e[1]).forEach(function (k) { if (kinder.some(function (q) { return q.d === k.d; })) return; kinder.push(k); if (feld(k.d, 'Resources') instanceof D) return; var v = namen.size; k.s.forEach(function (s) { nennt(strom(s), namen); }); if (namen.size > v) offen = true; }); }); }); }
      res.entries().forEach(function (e) { var fach = e[0].decodeText(), d = holen(e[1]); if (FACH.indexOf(fach) < 0 || !(d instanceof D)) { neu.set(e[0], e[1]); return; } var n = ctx.obj({}), zahl = 0; d.entries().forEach(function (x) { if (namen.has(x[0]) || fach === 'ColorSpace' && /^Default/.test(x[0].decodeText())) n.set(x[0], x[1]); else zahl++; }); bericht.ressourcen += zahl; neu.set(e[0], n); });
      kinder.forEach(function (k) { eigene(k.d, k.s); }); return neu;
    };
    var eigene = function (d, liste) { var res = feld(d, 'Resources'); if (!(res instanceof D) || fertig.has(d)) return; fertig.add(d); try { var n = new Set(); liste.forEach(function (s) { nennt(strom(s), n); }); d.set(N('Resources'), kuerzen(res, n)); } catch (_) { bericht.unklar++; } };
    doc.getPages().forEach(function (p) {
      var res = holen(p.node.getInheritableAttribute(N('Resources'))), n = new Set(); if (!(res instanceof D)) return;
      try {
        inhalt(p.node.get(N('Contents')), n); var an = p.node.Annots(), formen = [];
        if (an) an.asArray().forEach(function (r) { var ap = feld(r, 'AP'); if (!(ap instanceof D)) return; ap.values().forEach(function (v) { v = holen(v); (v instanceof D ? v.values() : [v]).forEach(function (x) { formen = formen.concat(stroeme(x)); }); }); });
        formen.forEach(function (k) { if (!(feld(k.d, 'Resources') instanceof D)) k.s.forEach(function (s) { nennt(strom(s), n); }); });
        var neu = kuerzen(res, n); p.node.set(N('Resources'), neu); formen.forEach(function (k) { eigene(k.d, k.s); });
      } catch (_) { bericht.unklar++; p.node.set(N('Resources'), res); }
    });
    // Geerbtes hat jetzt jede Seite selbst; am Ast des Seitenbaums hielte es alles fest
    var ast = function (k, tiefe) { k = holen(k); if (!(k instanceof D) || art(k, 'Type') === '/Page' || tiefe > 60) return; k.delete(N('Resources')); var kids = feld(k, 'Kids'); if (kids instanceof A) kids.asArray().forEach(function (x) { ast(x, tiefe + 1); }); }; ast(doc.catalog.get(N('Pages')), 0);
  }

  function reinigen(doc, L, o) {
    L = bibliothek(L); var w = werkzeug(doc, L), ctx = w.ctx, t = ctx.trailerInfo, bericht = { objekte: 0, seiten: 0, verweise: 0, notizen: 0, felder: 0, stroeme: 0, ressourcen: 0, unklar: 0 };
    // Schriften und Bilder, die pdf-lib beim Speichern noch einsetzt (z. B. die Formularschrift), sind schon geschrieben, aber noch nicht verwiesen
    var wurzeln = function () { return [t.Root, t.Info, t.Encrypt].concat([].concat(doc.fonts || [], doc.images || [], doc.embeddedPages || []).map(function (x) { return x.ref; })); };
    var reste = function () { var da = erreichbar(ctx, L, wurzeln()); return ctx.enumerateIndirectObjects().filter(function (x) { return !da.has(x[0]); }); };
    verweiseKappen(doc, L, bericht);
    var ab = reste(), seiteWeg = bericht.verweise || ab.some(function (x) { return x[1] instanceof L.PDFDict && w.art(x[1], 'Type') === '/Page'; });
    if (seiteWeg || doc.__wfpKopiert || o && o.gruendlich) { ressourcenKuerzen(doc, L, bericht); ab = reste(); }
    ab.forEach(function (x) { var d = x[1]; ctx.delete(x[0]); bericht.objekte++; if (!(d instanceof L.PDFDict)) { if (d && d.dict) bericht.stroeme++; return; } if (w.art(d, 'Type') === '/Page') bericht.seiten++; else if (d.get(w.N('Rect')) && d.get(w.N('Contents'))) bericht.notizen++; else if (d.get(w.N('V')) || d.get(w.N('T'))) bericht.felder++; });
    return bericht;
  }

  function melden(e) { try { if (API.beiFehler) API.beiFehler(e); else console.error('PDF aufräumen', e); } catch (_) {} }
  function speichernUmhuellen(L) {
    L = bibliothek(L); var P = L && L.PDFDocument; if (!P || !P.prototype) return false; var jetzt = P.prototype.save; if (jetzt.__wfpRein >= FASSUNG) return true;
    var speichern = jetzt.__kern || jetzt, kopieren = P.prototype.copyPages.__kern || P.prototype.copyPages;   // eine ältere Fassung wird abgelöst, nie doppelt umhüllt
    P.prototype.save = async function () { try { await this.flush(); API.letzter = reinigen(this, L); } catch (e) { melden(e); } return speichern.apply(this, arguments); };
    P.prototype.save.__wfpRein = FASSUNG; P.prototype.save.__kern = speichern;
    P.prototype.copyPages = function () { this.__wfpKopiert = true; return kopieren.apply(this, arguments); }; P.prototype.copyPages.__kern = kopieren;
    return true;
  }
  /* Einhängen, sobald pdf-lib da ist – auch wenn dieser Baustein zuerst geladen wird. Bis dahin ist PDFLib undefined; danach eine gewöhnliche
     Eigenschaft. pdf-lib setzt zuerst ein leeres Objekt und füllt es im selben Skript, darum erst nach dessen Ende umhüllen. */
  function einhaengen() {
    if (welt.PDFLib) { if (!speichernUmhuellen(welt.PDFLib)) Promise.resolve().then(function () { speichernUmhuellen(welt.PDFLib); }); return; }
    var alt = Object.getOwnPropertyDescriptor(welt, 'PDFLib'); if (alt && !alt.configurable) return;
    Object.defineProperty(welt, 'PDFLib', { configurable: true, enumerable: true, get: function () { return alt && alt.get ? alt.get.call(welt) : undefined; }, set: function (v) {
      if (alt && (alt.get || alt.set)) { Object.defineProperty(welt, 'PDFLib', alt); welt.PDFLib = v; } else Object.defineProperty(welt, 'PDFLib', { configurable: true, enumerable: true, writable: true, value: v });
      if (!v) { einhaengen(); return; } if (!speichernUmhuellen(v)) { Promise.resolve().then(function () { speichernUmhuellen(v); }); setTimeout(function () { speichernUmhuellen(v); }, 0); }
    } });
  }

  /* Anzeichen für Reste, nur an den Bytes, ohne zu entpacken: mehr Seitenobjekte als Seiten, Notiztexte, von uns geschrieben, gepacktes Verzeichnis.
     Mehrere startxref: angehängte Änderungen eines anderen Programms – pdf-lib schreibt immer genau eines, also nie von uns gespeichert. */
  function anzeichen(b, seiten) {
    var dek = new TextDecoder('latin1'), n = 0, c = seiten || 0, r = { unterschrieben: false, verschluesselt: false, gepackt: false, notiz: false, eigen: false, enden: 0 }, teil = 1 << 20, re = /\/Type\s*\/Page(?![a-zA-Z])/g, rc = /\/Count\s+(\d+)/g, m, hex = '007000640066002D006C00690062';
    for (var i = 0; i < b.length; i += teil) { var ab = i ? 64 : 0, t = dek.decode(b.subarray(i - ab, Math.min(b.length, i + teil))); re.lastIndex = rc.lastIndex = 0;
      while ((m = re.exec(t))) if (m.index + m[0].length > ab) n++; while (!seiten && (m = rc.exec(t))) c = Math.max(c, +m[1]);
      if (t.indexOf('/ByteRange') >= 0) r.unterschrieben = true; if (/\/Encrypt\s/.test(t)) r.verschluesselt = true; if (t.indexOf('/ObjStm') >= 0) r.gepackt = true; if (/\/Contents\s*[(<](?!<)/.test(t)) r.notiz = true; if (EIGEN.test(t) || t.indexOf(hex) >= 0) r.eigen = true;
      for (var e = t.indexOf('startxref'); e >= 0; e = t.indexOf('startxref', e + 9)) if (e + 9 > ab) r.enden++; }
    r.seiten = n > c; return r;
  }
  /* Was zu sehen ist, darf sich nicht ändern: Seitenzahl, Maße, Inhalt Byte für Byte, jede benutzte Ressource, Anmerkungen (außer toten Links), Felder */
  function abdruck(doc, L) {
    var w = werkzeug(doc, L), roh = function (s) { s = w.holen(s); if (!s) return ''; var c = typeof s.getContents === 'function' ? s.getContents() : s.contents || [], h = 2166136261; for (var i = 0; i < c.length; i++) h = Math.imul(h ^ c[i], 16777619); return c.length + ':' + (h >>> 0); };
    var felder = 0; return { seiten: doc.getPages().map(function (p) {
      var c = w.holen(p.node.get(w.N('Contents'))), res = w.holen(p.node.getInheritableAttribute(w.N('Resources'))), an = p.node.Annots(), x = w.feld(res, 'XObject'), bilder = {}; if (x) x.entries().forEach(function (e) { bilder[e[0].decodeText()] = roh(e[1]); });
      var liste = an ? an.asArray().map(function (r) { return w.art(r, 'Subtype'); }) : []; felder += liste.filter(function (s) { return s === '/Widget'; }).length;
      return { mass: [p.getWidth(), p.getHeight(), p.getRotation().angle].join(), inhalt: (c instanceof L.PDFArray ? c.asArray() : [c]).map(roh).join('|'), bilder: bilder, anm: liste.filter(function (s) { return s !== '/Link'; }).join(), }; }), felder: felder };
  }
  function gleichGeblieben(a, b) {
    return a.seiten.length === b.seiten.length && a.felder === b.felder && a.seiten.every(function (s, i) { var n = b.seiten[i]; return s.mass === n.mass && s.inhalt === n.inhalt && s.anm === n.anm && Object.keys(n.bilder).every(function (k) { return n.bilder[k] === s.bilder[k]; }); });
  }
  async function bytes(b, L, o) {
    L = bibliothek(L); o = o || {}; var a = anzeichen(b, o.seiten), r = { bytes: b, geaendert: false, grund: '', verdacht: !!(a.seiten || o.geaendert && a.eigen) }, nichts = function (g) { r.grund = g; return r; };
    if (a.enden > 1) { r.verdacht = false; return r; } if (!(a.seiten || a.notiz || a.eigen || a.gepackt || o.geaendert)) return r;
    if (a.unterschrieben) return nichts('unterschrieben'); if (a.verschluesselt) return nichts('verschluesselt');
    var doc, vor, bericht, neu; try { doc = await L.PDFDocument.load(b, { ignoreEncryption: true, updateMetadata: false }); if (doc.isEncrypted) return nichts('verschluesselt'); vor = abdruck(doc, L); } catch (_) { return nichts('unlesbar'); }
    if (!a.eigen && !a.seiten && !o.geaendert) { try { if (!EIGEN.test([doc.getProducer(), doc.getCreator()].join(' '))) return r; } catch (_) { return r; } }   // nie von uns geschrieben: Byte für Byte lassen
    try {
      bericht = reinigen(doc, L, { gruendlich: true }); r.bericht = bericht; if (!(bericht.seiten || bericht.verweise || bericht.notizen || bericht.felder || bericht.stroeme)) return r; r.verdacht = true;
      neu = await doc.save({ useObjectStreams: false, updateFieldAppearances: false }); if (!gleichGeblieben(vor, abdruck(await L.PDFDocument.load(neu, { ignoreEncryption: true, updateMetadata: false }), L))) return nichts('gegenpruefung');
    } catch (e) { return nichts('gegenpruefung'); }
    r.bytes = neu; r.geaendert = true; return r;
  }
  return API = { FASSUNG: FASSUNG, reinigen: reinigen, speichernUmhuellen: speichernUmhuellen, einhaengen: einhaengen, anzeichen: anzeichen, bytes: bytes, letzter: null, beiFehler: null };
});

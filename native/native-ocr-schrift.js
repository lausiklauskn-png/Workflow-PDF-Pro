/* Schrift der Seite: lateinisch oder kyrillisch (HS-WPP für Klaus, 22.12.2026).
 *
 * Der Kern, „Stapel prüfen“, der Copilot und der Scanner lesen immer mit Deutsch; ein russischer Brief wurde Buchstabensalat, und „Genau“
 * (PaddleOCR, nur lateinisch) lässt kyrillische Wörter ganz weg. Hier wird je Seite nachgesehen – Kern und Lesekern bleiben byte-gleich:
 *   1. Anzeichen: nach „Schnell“ Zeilen, die Tesseract sich selbst nicht glaubt (gemessen: richtige Schrift ~0,95, falsche ~0,5);
 *      nach „Genau“ Schrift auf der Seite, zu der kein Wort gehört. Eine sauber gelesene deutsche oder englische Seite kostet nichts.
 *   2. Versuch: NUR ein Streifen mit bis zu vier dieser Zeilen, gelesen mit rus+deu. Kommt sicheres Kyrillisch heraus, liest rus+deu die ganze Seite
 *      (liest gemischte Seiten richtig); sonst bleibt alles, wie es war – auch der Hybrid „Schnell → Genau“.
 *   3. War die letzte Seite kyrillisch, beginnt die nächste gleich mit rus+deu; ist darauf nichts Kyrillisches, liest Deutsch sie wie immer.
 * Nach „Genau“ mit nur wenigen kyrillischen Zeilen bleibt „Genau“, dazu kommen genau diese Zeilen.
 * Englisch braucht nichts Eigenes: gemessen deu 0,4 %, deu+eng 0,3 % Zeichenfehler. Der Prüfkern (versteckte Anweisungen) bleibt außen vor.
 * window.__schriftAlt nur Gegenprobe. */
(function () {
  'use strict';
  var SPRACHEN = 'rus+deu', ZEILE_SCHLECHT = 0.75, SICHER_AB = 0.75, VORSPRUNG = 0.15, ZEILEN_MAX = 4, KYR_MIN = 6, ANTEIL_GANZ = 0.4, BUCHST_MIN = 7, ECHT_MAX = 0.8, START_FRIST = 20000, LESE_FRIST = 120000;
  var stand = { versuche: 0, kyrillisch: 0, gleich: 0, ergaenzt: 0, letzte: null };
  var alt = function (k) { return !!(window.__schriftAlt && window.__schriftAlt[k]); };
  var kyr = function (t) { return (String(t).match(/\p{Script=Cyrillic}/gu) || []).length; }, buchst = function (t) { return (String(t).match(/\p{L}/gu) || []).length; };
  function zeilenVon(data) {
    var aus = []; ((data && data.blocks) || []).forEach(function (b) { (b.paragraphs || []).forEach(function (p) { (p.lines || []).forEach(function (l) {
      var w = (l.words || []).filter(function (x) { return buchst(x.text) > 0; }), n = w.reduce(function (s, x) { return s + buchst(x.text); }, 0); if (!n || !l.bbox) return;
      // nach Buchstaben gewichtet: Zahlen, Punkte und einzelne Krümel sagen über die Schrift nichts
      aus.push({ l: l, p: p, bbox: l.bbox, n: n, kyr: w.reduce(function (s, x) { return s + kyr(x.text); }, 0), sicher: w.reduce(function (s, x) { return s + (x.confidence || 0) / 100 * buchst(x.text); }, 0) / n }); }); }); });
    return aus;
  }
  /* Wie viele der Buchstaben stehen in Wörtern, die wie lateinische gebaut sind (Groß nur am Anfang oder ganz, Selbstlaut, keine fünf Mitlaute am
     Stück)? Gemessen: blasse deutsche Zeilen, denen Tesseract nicht traut, ~1,0; kyrillische Seiten („HoBbIf e®KeMecAyHbIN“) 0,1–0,7. */
  function echt(z) {
    var n = 0, g = 0; z.forEach(function (a) { n += a.n; (a.l.words || []).forEach(function (w) { var t = (String(w.text).match(/[\p{L}\p{M}]+/gu) || []); if (t.length === 1 && /^(\p{Lu}?\p{Ll}{3,}|\p{Lu}{4,})$/u.test(t[0]) && /[aeiouyäöüéèàáíóú]/i.test(t[0]) && !/[^aeiouyäöüéèàáíóú]{5}/i.test(t[0])) g += t[0].length; }); });
    return n ? g / n : 1;
  }
  var mittel = function (z) { var n = z.reduce(function (s, x) { return s + x.n; }, 0); return n ? z.reduce(function (s, x) { return s + x.sicher * x.n; }, 0) / n : 0; };
  /* „Genau“ sagt nicht, was es ausgelassen hat: Schrift suchen, zu der kein Wort gehört. Zeilenhohe Bänder dunkler Punkte neben den gelesenen Zeilen. */
  function luecken(c, zeilen) {
    var b = 400, f = b / c.width, h = Math.max(1, Math.round(c.height * f)), k = document.createElement('canvas'); k.width = b; k.height = h;
    var x = k.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, b, h); x.drawImage(c, 0, 0, b, h);
    var d = x.getImageData(0, 0, b, h).data, g = new Uint8Array(b * h), hist = new Uint32Array(256), i, y; k.width = k.height = 0;
    for (i = 0; i < g.length; i++) { g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11; hist[g[i]]++; }
    var papier = 255, s = 0; for (i = 255; i >= 0; i--) { s += hist[i]; if (s >= g.length / 2) { papier = i; break; } }
    zeilen.forEach(function (z) { var o = z.bbox, r = 4, x0 = Math.max(0, Math.floor(o.x0 * f) - r), x1 = Math.min(b, Math.ceil(o.x1 * f) + r), y0 = Math.max(0, Math.floor(o.y0 * f) - 3), y1 = Math.min(h, Math.ceil(o.y1 * f) + 3); for (var yy = y0; yy < y1; yy++) g.fill(255, yy * b + x0, yy * b + x1); });
    var aus = [], an = -1; for (y = 0; y <= h; y++) { var n = 0; if (y < h) for (i = 0; i < b; i++) if (g[y * b + i] < papier - 45) n++;
      if (n >= 5) { if (an < 0) an = y; } else if (an >= 0) { if (y - an >= 3 && y - an <= 24) aus.push({ bbox: { x0: 0, y0: an / f, x1: c.width, y1: y / f } }); an = -1; } }
    return aus;
  }
  /* Streifen: aufeinander folgende verdächtige Zeilen, höchstens vier, die mit den meisten Buchstaben */
  function streifen(c, l) {
    var s = l.slice().sort(function (a, b) { return a.bbox.y0 - b.bbox.y0; }), best = null;
    for (var i = 0; i < s.length; i++) { var g = [s[i]]; for (var j = i + 1; j < s.length && g.length < ZEILEN_MAX; j++) { var v = g[g.length - 1].bbox, hh = Math.max(20, v.y1 - v.y0); if (s[j].bbox.y0 - v.y1 > hh * 3) break; g.push(s[j]); }
      var w = g.reduce(function (n, z) { return n + (z.n || 1); }, 0); if (!best || w > best.w) best = { g: g, w: w }; }
    var y0 = Math.min.apply(null, best.g.map(function (z) { return z.bbox.y0; })), y1 = Math.max.apply(null, best.g.map(function (z) { return z.bbox.y1; })), rand = 24;
    y0 = Math.max(0, Math.floor(y0 - rand)); y1 = Math.min(c.height, Math.ceil(y1 + rand));
    var k = document.createElement('canvas'); k.width = c.width; k.height = Math.max(1, y1 - y0); var x = k.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, k.width, k.height); x.drawImage(c, 0, -y0); return { c: k, zeilen: best.g };
  }
  var kyrillischeZeilen = function (z) { return z.filter(function (a) { return a.kyr >= 3 && a.kyr >= a.n * 0.5 && a.sicher >= SICHER_AB; }); };
  var summe = function (z) { return z.reduce(function (n, a) { return n + a.kyr; }, 0); };
  /* Begleiter einer Arbeitskraft: hält bei Bedarf eine zweite für rus+deu (erst beim ersten Anzeichen geladen).
     erzeugen(sprachen, beiFehler) → neue Arbeitskraft; beiFehler gehört in deren errorHandler, sonst wirft tesseract.js in die Seite */
  function begleiter(erzeugen) {
    var zwei = null, param = null, warKyr = false, kaputt = false;
    // Lädt das Sprachmodell nicht, meldet tesseract.js das nicht immer: mit Frist, sonst bliebe die ganze Texterkennung stehen. Danach ist hier Schluss.
    var frist = function (p, ms) { var uhr; return Promise.race([p, new Promise(function (_, nein) { uhr = setTimeout(function () { kaputt = true; warKyr = false; nein(new Error('Frist')); }, alt('ohneFrist') ? 1e9 : ms); })]).finally(function () { clearTimeout(uhr); }); };
    function zweite() { return frist(zweiteHolen(), START_FRIST); }
    function zweiteHolen() { return zwei || (zwei = new Promise(function (ok, nein) { Promise.resolve(erzeugen(SPRACHEN, function (e) { nein(new Error(String((e && e.message) || e))); })).then(ok, nein); }).then(function (w) { return param && w.setParameters ? w.setParameters(param).then(function () { return w; }) : w; }), zwei.catch(function () { zwei = null; }), zwei); }
    function lies(c) { return zweite().then(function (w) { return frist(w.recognize(c, {}, { blocks: true, text: true }), LESE_FRIST); }); }
    /* r = Ergebnis von „Schnell“ oder „Genau“ → { r, kyrillisch } */
    function nachsehen(c, r) {
      var data = r && r.data, gleich = { r: r, kyrillisch: false }; if (!data || !c || !c.width || kaputt || alt('aus')) return Promise.resolve(gleich);
      var z = zeilenVon(data), genau = data.leser === 'paddle', l = genau ? (alt('genauOhne') ? [] : luecken(c, z)) : z.filter(function (a) { return a.sicher < ZEILE_SCHLECHT && a.n >= 4; });
      if (!genau && (l.reduce(function (n, a) { return n + a.n; }, 0) < BUCHST_MIN || (echt(l) > ECHT_MAX && !alt('ohneWortbau')))) return Promise.resolve(gleich);
      if (!l.length) return Promise.resolve(gleich);
      var s = streifen(c, l); stand.versuche++;
      return lies(s.c).then(function (p) {
        s.c.width = s.c.height = 0; var pz = kyrillischeZeilen(zeilenVon(p.data));
        if (summe(pz) < KYR_MIN || (!genau && mittel(pz) < mittel(s.zeilen) + VORSPRUNG)) return gleich;
        return lies(c).then(function (g) {
          var gz = zeilenVon(g.data), kz = kyrillischeZeilen(gz); if (!kz.length) return gleich;
          stand.kyrillisch++; stand.letzte = { zeilen: gz.length, kyrillisch: kz.length };
          if (genau && kz.length < gz.length * ANTEIL_GANZ) { ergaenzen(data, kz); stand.ergaenzt++; return { r: r, kyrillisch: true }; }
          warKyr = true; return { r: g, kyrillisch: true };
        });
      }).catch(function (e) { console.warn('Schrift der Seite', e); return gleich; });   // eine Zugabe: geht sie schief, bleibt die erste Lesung
    }
    /* „Genau“ behalten und die kyrillischen Zeilen dazulegen; was „Genau“ an derselben Stelle las, weicht. */
    function ergaenzen(data, kz) {
      var in_ = function (w) { var b = w.bbox, mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2; return kz.some(function (z) { var o = z.bbox; return mx >= o.x0 && mx <= o.x1 && my >= o.y0 && my <= o.y1; }); };
      data.blocks.forEach(function (b) { b.paragraphs.forEach(function (p) { p.lines = p.lines.filter(function (l) { if (!l.words.some(in_)) return true; l.words = l.words.filter(function (w) { return !in_(w); }); return l.words.length > 0; }); }); });
      // an ihre Stelle in der Lesereihenfolge: vor die erste Zeile, die tiefer liegt (sonst stünde sie im Text am Ende)
      var tiefer = function (l, z) { return l.bbox && (l.bbox.y0 + l.bbox.y1) > (z.bbox.y0 + z.bbox.y1); };
      kz.forEach(function (z) {
        for (var i = 0; i < data.blocks.length; i++) for (var j = 0; j < data.blocks[i].paragraphs.length; j++) { var li = data.blocks[i].paragraphs[j].lines, k = li.findIndex(function (l) { return tiefer(l, z); }); if (k >= 0) { li.splice(k, 0, z.l); return; } }
        data.blocks.push({ bbox: z.bbox, text: z.l.text, confidence: z.l.confidence, paragraphs: [{ bbox: z.bbox, text: z.l.text, confidence: z.l.confidence, lines: [z.l] }] });
      });
      var w = data.winkel, text = []; if (window.WFPSeitePutzen) window.WFPSeitePutzen.woerterAus(data, 'paddle'); data.winkel = w;
      zeilenVon(data).forEach(function (q) { text.push(q.l.words.map(function (x) { return x.text; }).join(' ')); }); if (data.text != null) data.text = text.join('\n');
    }
    return {
      /* Nach einer kyrillischen Seite gleich rus+deu: null = nichts Kyrillisches darauf, also liest Deutsch wie immer */
      zuerst: function (c) { if (!warKyr || alt('aus') || alt('nieGleich') || !c || !c.width) return Promise.resolve(null); return lies(c).then(function (g) { var z = zeilenVon(g.data); if (summe(kyrillischeZeilen(z)) >= KYR_MIN) { stand.gleich++; stand.kyrillisch++; return g; } warKyr = false; return null; }, function () { warKyr = false; return null; }); },
      nachsehen: nachsehen,
      parameter: function (p) { param = Object.assign({}, param, p); return zwei && !kaputt ? zwei.then(function (w) { return w.setParameters(p); }, function () {}) : Promise.resolve(); },
      // wartet nicht: hängt das Laden, darf es das Ende der Texterkennung nicht aufhalten
      ende: function () { var z = zwei; zwei = null; if (z) z.then(function (w) { return w.terminate(); }).catch(function () {}); return Promise.resolve(); }
    };
  }
  /* Arbeitskraft ohne Hybrid (Stapel prüfen, Copilot, Scanner): umhüllen */
  function umhuellen(w, erzeugen) {
    if (!w || w.__wppSchrift) return w; var b = begleiter(erzeugen), lesen = w.recognize.bind(w), ende = w.terminate && w.terminate.bind(w), setzen = w.setParameters && w.setParameters.bind(w);
    w.recognize = function (c, o, aus) { var a = Array.prototype.slice.call(arguments); if (!c || !c.width || typeof c.getContext !== 'function') return lesen.apply(null, a);
      a[1] = a[1] || {}; a[2] = Object.assign({ text: true }, aus, { blocks: true });
      return b.zuerst(c).then(function (g) { return g || lesen.apply(null, a).then(function (r) { return b.nachsehen(c, r); }).then(function (e) { return e.r; }); }); };
    if (setzen) w.setParameters = function (p) { var a = arguments; return b.parameter(p).then(function () { return setzen.apply(null, a); }); };
    if (ende) w.terminate = function () { var a = arguments; return b.ende().then(function () { return ende.apply(null, a); }); };
    w.__wppSchrift = true; return w;
  }
  window.WPPOcrSchrift = { begleiter: begleiter, umhuellen: umhuellen, stand: stand, SPRACHEN: SPRACHEN, zeilenVon: zeilenVon, luecken: luecken };
})();

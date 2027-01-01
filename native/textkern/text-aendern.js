/* „Text ändern“ – gemeinsamer Baustein, Schnittstelle (WPP-B4 für Klaus über HS-WPP, 22.12.2026; Quelle: Workflow PDF Pro, native/textkern/).
 * Eingabe: Bytes einer PDF + eine Zeile + neuer Text. Ausgabe: NEUE Bytes; geschrieben, gemerkt oder abgelegt wird hier nichts, die Eingabe
 * bleibt unverändert. Keine App, keine Datenbank, kein Netz. Beschreibung: SCHNITTSTELLE.md.
 *   text-kern.js      Textoperatoren einer Seite lesen und ersetzen (kein DOM)
 *   text-bild.js      Schriftpunkte im Scan ersetzen, JPEG ohne Neukomprimierung (kein DOM)
 *   text-aendern.js   diese Datei: Zeilen, Ändern, Textschicht berichtigen, Prüfen (kein DOM; Zeichnen kommt über `umgebung`)
 *   text-umgebung.js  die Umgebung für Browser und WebView (Leinwand, pdf.js, Schriften)
 * Zwei getrennte Arten: aendern() ändert den SICHTBAREN Text, berichtigen() nur die unsichtbare Textschicht (Verleser; das Bild bleibt).
 */
(function (W) {
  'use strict';
  const K = () => W.WFPTextKern, B = () => W.WFPTextBild, alt = (k) => !!(W.__textAlt && W.__textAlt[k]); // __textAlt: nur Gegenprobe
  const DIAG = { letztePruefung: null, letzterScan: null, neigung: 0, grund: null };

  const inv = (t) => { const d = t[0] * t[3] - t[1] * t[2]; return [t[3] / d, -t[1] / d, -t[2] / d, t[0] / d, (t[2] * t[5] - t[3] * t[4]) / d, (t[1] * t[4] - t[0] * t[5]) / d]; };
  const laden = (b) => W.PDFLib.PDFDocument.load(b, { updateMetadata: false });
  async function seiteVon(i, bytes) { const dok = await laden(bytes), A = K().seiteLesen(dok, i); if (!alt('verdecktSichtbar')) weisserText(A); return A; }
  /* Weiße Schrift auf dem hellen Papier eines Seitenbilds: auch das ist nur eine Textschicht für die Suche. Weiße Schrift auf dunklem Bild bleibt sichtbarer Text. */
  const weiss = (f) => { const m = /([\d. -]+)\s+(rg|g|k)\s*$/.exec(String(f || '')), v = m ? m[1].trim().split(/\s+/).map(Number) : []; return m && (m[2] === 'k' ? v.every((x) => x <= 0.06) : v.every((x) => x >= 0.94)); };
  /* Im Zweifel sichtbar: liegt zwischen dem Seitenbild und der Schrift etwas Gemaltes (Kasten, Verlauf, zweites Bild, auch aus einem Formular), oder hat die Schrift
     einen Rand, dann ist sie zu sehen (Tabellenkopf). */
  const dazwischen = (A, b, l, x, y) => A.flaechen.some((f) => { const d = f.strich && f.strich < 1.5 ? -1e9 : f.strich || 0; return f.folge > b.folge && f.folge < l.folge && x >= f.r[0] - d && y >= f.r[1] - d && x <= f.r[2] + d && y <= f.r[3] + d; }) || A.bilder.some((q) => { if (q.folge <= b.folge || q.folge > l.folge) return false; const u = K().punkt(inv(q.ctm), x, y); return !(u[0] < 0 || u[0] > 1 || u[1] < 0 || u[1] > 1); });
  function weisserText(A) {
    const offen = new Map(); for (let i = 0; i < A.laeufe.length; i++) { const l = A.laeufe[i]; if (!weiss(l.z.farbe.fuell) || (![0, 4].includes(l.z.tr) && !alt('randEgal'))) continue;
      for (const g of l.glyphen) { if (!K().sichtbar(g)) continue; const x = (g.x + g.x2) / 2 + g.trm[2] * 0.3, y = (g.y + g.y2) / 2 + g.trm[3] * 0.3, b = A.bilder.filter((q) => { if (!q.deckt || !q.obj || q.nr > i) return false; const u = K().punkt(inv(q.ctm), x, y); return u[0] >= 0 && u[0] <= 1 && u[1] >= 0 && u[1] <= 1; }).pop(); if (!b || (!alt('kastenEgal') && dazwischen(A, b, l, x, y))) continue;
        if (!offen.has(b)) offen.set(b, B().oeffnen(A.dok, b.obj)); const bild = offen.get(b); if (!bild) continue;
        const m = K().mal(inv(b.ctm), [bild.b, 0, 0, -bild.h, 0, bild.h]), q = K().punkt(m, x, y), r = Math.max(3, Math.round(Math.hypot(m[2], m[3]) * Math.hypot(g.trm[2], g.trm[3]) * 0.6)), x0 = Math.max(0, Math.round(q[0] - r)), y0 = Math.max(0, Math.round(q[1] - r)), w = Math.min(bild.b, x0 + 2 * r) - x0, h = Math.min(bild.h, y0 + 2 * r) - y0; if (w < 2 || h < 2) continue;
        const d = bild.lesen(x0, y0, w, h), hell = []; for (let k = 0; k < d.length; k += 3) hell.push(d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11); hell.sort((p, s) => p - s); if (hell[Math.floor(hell.length * 0.7)] > 200) g.verdeckt = g.weiss = true; } }
  }
  const datei = (st) => (st.familie === 'calibri' ? 'Carlito' : st.familie === 'verdana' ? 'DejaVuSans' : 'Liberation' + ({ serif: 'Serif', mono: 'Mono' }[st.familie] || 'Sans')) + '-' + (st.fett && st.kursiv ? 'BoldItalic' : st.fett ? 'Bold' : st.kursiv ? 'Italic' : 'Regular');
  function enthaelt(b, t) { const c = [...t].map((x) => x.charCodeAt(0)); for (let i = b.indexOf(c[0]); i >= 0; i = b.indexOf(c[0], i + 1)) { let k = 1; while (k < c.length && b[i + k] === c[k]) k++; if (k === c.length) return true; } return false; }
  const eng = (t) => String(t).normalize('NFKC').replace(/\s+/g, '');
  const zaehl = (t, w) => (w ? t.split(w).length - 1 : 0);
  const runden = (v) => Math.round(v * 100) / 100;

  /* ---------- Zeilen einer Seite ---------- */
  /* Wörter der Texterkennung ([text, x %, y %, b %, h %] der angezeigten Seite) zu Zeilen in PDF-Koordinaten. */
  /* Steigung schief eingelegter Seiten (bis 4°) aus den Unterkanten der Wörter: bei der richtigen liegen die meisten auf wenigen Höhen. Ohne sie
     zerfallen lange Zeilen am Rand in Stücke („Freitag | von | acht“). 0, wenn die Seite gerade ist oder zu wenig Wörter hat. */
  function steigung(w) {
    if (w.length < 8 || alt('ohneSteigung')) return 0; const h = w.map((a) => a.h).sort((a, b) => a - b)[w.length >> 1], f = Math.max(1, h * 0.3); let best = 0, wert = -1, null0 = 0;
    for (let k = -80; k <= 80; k++) { const t = Math.tan(k * 0.05 * Math.PI / 180), m = new Map(); for (const a of w) { const q = Math.round((a.y + a.h / 2 - t * (a.x + a.b / 2)) / f); m.set(q, (m.get(q) || 0) + a.b); } let s = 0; for (const [q, v] of m) { const d = v + (m.get(q + 1) || 0); s += d * d; } if (!k) null0 = s; if (s > wert * 1.0001 || (s >= wert * 0.9999 && Math.abs(t) < Math.abs(best))) { wert = Math.max(s, wert); best = t; } }
    return wert > null0 * 1.15 ? best : 0;
  }
  function ocrZeilen(items, seite) {
    const W = seite.w, H = seite.h, w = items.filter((a) => String(a[0] || '').trim()).map((a) => ({ text: String(a[0]).trim(), x: a[1] / 100 * W, y: a[2] / 100 * H, b: a[3] / 100 * W, h: a[4] / 100 * H, roh: a })), reihen = [], st = steigung(w); for (const a of w) a.m = a.y + a.h / 2 - st * (a.x + a.b / 2);
    for (const a of w.slice().sort((p, q) => p.m - q.m)) { const m = a.m; let r = null, best = 1e9; for (const x of reihen) { const d = Math.abs(x.m - m); if (d < Math.min(x.h, a.h) * 0.55 && d < best) { best = d; r = x; } } if (!r) { r = { m, h: a.h, w: [] }; reihen.push(r); } r.w.push(a); r.m = r.w.reduce((s, x) => s + x.m, 0) / r.w.length; r.h = Math.max(r.h, a.h * 0.8); }
    const M = inv(seite.t), aus = []; const pt = (x, y) => K().punkt(M, x, y);
    for (const r of reihen) { r.w.sort((a, b) => a.x - b.x); let akt = null; for (const a of r.w) { if (!akt || a.x - (akt[akt.length - 1].x + akt[akt.length - 1].b) > r.h * 2) { akt = []; aus.push(akt); } akt.push(a); } }
    return aus.map((ws) => { const h = Math.max(...ws.map((a) => a.h)), x1 = ws[0].x, x2 = Math.max(...ws.map((a) => a.x + a.b)), unten = ws.map((a) => a.y + a.h).sort((a, b) => a - b)[ws.length >> 1], gl = unten - h * 0.18, a = pt(x1, gl), e = pt(x2, gl), o = pt(x1, gl - h), l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, ux = (e[0] - a[0]) / l, uy = (e[1] - a[1]) / l, hoehe = Math.hypot(o[0] - a[0], o[1] - a[1]), p = (q) => q[0] * ux + q[1] * uy;
      const woerter = ws.map((q) => ({ text: q.text, p1: p(pt(q.x, gl)), p2: p(pt(q.x + q.b, gl)), roh: q.roh, m: pt(q.x + q.b / 2, q.y + q.h / 2) }));
      return { text: ws.map((q) => q.text).join(' '), woerter, ux, uy, p1: p(a), p2: p(e), q: -a[0] * uy + a[1] * ux, hoehe }; });
  }
  const eckenVon = (z) => { const pk = (p, r) => [p * z.ux - r * z.uy, p * z.uy + r * z.ux]; return [pk(z.p1, z.q - z.hoehe * 0.24), pk(z.p2, z.q - z.hoehe * 0.24), pk(z.p2, z.q + z.hoehe * 0.86), pk(z.p1, z.q + z.hoehe * 0.86)]; };
  const deckt = (a, b) => { const am = [(a.p1 + a.p2) / 2, a.q + a.hoehe * 0.3], x = am[0] * a.ux - am[1] * a.uy, y = am[0] * a.uy + am[1] * a.ux, p = x * b.ux + y * b.uy, q = -x * b.uy + y * b.ux; return p > b.p1 - 1 && p < b.p2 + 1 && q > b.q - b.hoehe * 0.3 && q < b.q + b.hoehe; };
  const punktAuf = (z, p, q) => [p * z.ux - q * z.uy, p * z.uy + q * z.ux], aufZeile = (z, m) => [m[0] * z.ux + m[1] * z.uy, -m[0] * z.uy + m[1] * z.ux];
  /* Nach einer Änderung im Scan steht eine Zeile halb im Bild (alte Wörter) und halb als echter Text (neue Wörter). Sie bleibt EINE Zeile: art 'scan',
     ihre eingesetzten Wörter tragen `echt`, `fest` ist Schrift und Größe des Eingesetzten; Richtung und Grundlinie sind die beim ersten Mal gemessenen.
     Über fremdem echten Text (nicht von diesem Baustein) fallen nur die überdeckten Wörter weg, der Rest bleibt in Stücken antippbar. */
  function mischen(sicht, dazu, gelesen) {
    const stuecke = []; // Stück = ein eingesetzter Satz; erschlossene Leerzeichen (ohne Zeichen in der Datei) trennen
    for (const z of sicht) { const eigen = z.art === 'text' && z.zeichen.every((c) => !c.g || K().eigen(c.g.lauf)); let s = null; for (const c of z.zeichen) { if (!c.g) { s = null; continue; } if (!s) stuecke.push(s = { z, eigen, c: [], p1: c.g.p, p2: c.g.p2 }); s.c.push(c); s.p2 = Math.max(s.p2, c.g.p2); } }
    for (const s of stuecke) { s.woerter = []; let w = null; for (const c of s.c) { if (!c.u.trim()) { w = null; continue; } if (!w) s.woerter.push(w = { text: '', p1: c.g.p, p2: c.g.p2, echt: true }); w.text += c.u; w.p2 = Math.max(w.p2, c.g.p2); } }
    const hoehe = (s, w) => { const q = aufZeile(s.z, w.m)[1]; return q > s.z.q - s.z.hoehe * 0.3 && q < s.z.q + s.z.hoehe; }, drin = (s, w) => { const p = aufZeile(s.z, w.m)[0]; return p > s.p1 - 1 && p < s.p2 + 1 && hoehe(s, w); };
    const gruppen = dazu.map((z) => { const g = { zeilen: [z], w: [], s: new Set() }; let bruch = false; g.w = z.woerter.filter((w) => { const s = stuecke.find((q) => (gelesen || !q.eigen) && drin(q, w)); if (!s) { w.bruch = bruch; bruch = false; return true; } if (s.eigen) g.s.add(s); else bruch = true; return false; }); return g; });
    // Textschicht der Datei: das Ersetzte ist dort schon heraus, das Eingesetzte liegt in der Lücke oder am Ende
    if (!gelesen) for (const s of stuecke) if (s.eigen) for (const g of gruppen) { const z = g.zeilen[0], l = g.w.length ? g.w.map((w) => aufZeile(s.z, w.m)[0]) : null; if (!l || !g.w.some((w) => hoehe(s, w))) continue; const a = Math.min(...l), e = Math.max(...l), luft = z.hoehe * 3 + (z.p2 - z.p1) * 0.06; if (s.p1 < e + luft + rand(g.w, 1) && s.p2 > a - luft - rand(g.w, 0)) g.s.add(s); }
    for (let k = 0; k < gruppen.length; k++) for (let j = gruppen.length - 1; j > k; j--) if ([...gruppen[j].s].some((s) => gruppen[k].s.has(s))) { const [b] = gruppen.splice(j, 1), a = gruppen[k]; a.zeilen.push(...b.zeilen); a.w.push(...b.w); b.s.forEach((s) => a.s.add(s)); j = gruppen.length; }
    const aus = [], weg = new Set();
    for (const g of gruppen) { if (!g.w.length) continue; // alles ersetzt: der echte Text allein genügt
      if (!g.s.size) { let t = []; const fertig = () => { if (t.length) aus.push(t.length === g.zeilen[0].woerter.length ? g.zeilen[0] : Object.assign({}, g.zeilen[0], { woerter: t, text: t.map((w) => w.text).join(' '), p1: t[0].p1, p2: Math.max(...t.map((w) => w.p2)), ecken: undefined })); t = []; }; for (const w of g.w) { if (w.bruch) fertig(); t.push(w); } fertig(); continue; }
      const st = [...g.s].sort((a, b) => b.p2 - b.p1 - a.p2 + a.p1), f = st[0].z, h = g.zeilen[0].hoehe, w = g.w.map((q) => { const m = aufZeile(f, q.m)[0], b = (q.p2 - q.p1) / 2; return Object.assign({}, q, { p1: m - b, p2: m + b }); }).sort((a, b) => a.p1 - b.p1);
      for (const s of st.slice().sort((a, b) => a.p1 - b.p1)) { const m = (s.p1 + s.p2) / 2, d = (s.p2 - s.p1) / 2; let wo = 0, best = 1e9; for (let k = 0; k <= w.length; k++) { const l = k ? w[k - 1].p2 : null, r = k < w.length ? w[k].p1 : null; if (!gelesen && l !== null && r !== null && r - l < Math.max(h * 0.6, d * 0.6)) continue; const ab = Math.abs((l === null ? r - d : r === null ? l + d : (l + r) / 2) - m); if (ab < best) { best = ab; wo = k; } } w.splice(wo, 0, ...s.woerter.map((q) => Object.assign({}, q))); weg.add(s.z); }
      const sch = f.schrift || {}; aus.push({ text: w.map((q) => q.text).join(' '), woerter: w, ux: f.ux, uy: f.uy, q: f.q, hoehe: h, p1: Math.min(...w.map((q) => q.p1)), p2: Math.max(...w.map((q) => q.p2)), art: 'scan', fest: { familie: sch.familie, fett: sch.fett, kursiv: sch.kursiv, groesse: f.hoehe, th: breitGesetzt(f) } }); }
    return { sicht: sicht.filter((z) => !weg.has(z)), dazu: aus };
  }
  const breitGesetzt = (z) => { const g = (z.zeichen.find((c) => c.g) || {}).g; return g && !alt('nurBreite') ? Math.hypot(g.trm[0], g.trm[1]) / g.hoehe || 1 : 1; };
  const rand = (w, ende) => { const q = ende ? w[w.length - 1] : w[0]; return (q.p2 - q.p1) / 2; };
  /** Zeilen einer Seite: art 'text' (echter Text), 'scan' (Bild + gelesener Text), 'bild' (nur mit dem Notweg änderbar). woerter: Wörter der
   *  Texterkennung dieser Seite [[text, x %, y %, breite %, höhe %] …] der angezeigten Seite; gelesen: sie stammen aus der Texterkennung. */
  async function zeilenVon(bytes, i, seite, items, gelesen) {
    let sicht = [], versteckt = [], grund = null;
    try { const A = await seiteVon(i, bytes); sicht = K().zeilen(A).map((z) => Object.assign(z, { art: z.unklar ? 'bild' : 'text' })); versteckt = K().zeilen(A, alt('ganzeZeileWeg') ? { auchUnsichtbar: true } : { nurUnsichtbar: true }).filter((z) => z.unsichtbar && !z.unklar); }
    catch (e) { if (/encrypt/i.test(e.message)) return { zu: true, zeilen: [], grund: 'verschlüsselt' }; grund = e.unsicher || e.message; }
    let dazu = [];
    if (grund) dazu = ocrZeilen(items, seite).map((z) => Object.assign(z, { art: 'bild' }));
    else if (gelesen) dazu = ocrZeilen(items, seite).map((z) => Object.assign(z, { art: 'scan' }));
    else dazu = versteckt.map((z) => { const ws = []; let w = null; for (const c of z.zeichen) { if (!c.u.trim() || !c.g) { w = null; continue; } if (!w) { w = { text: '', p1: c.g.p, p2: c.g.p2 }; ws.push(w); } w.text += c.u; w.p2 = Math.max(w.p2, c.g.p2); } for (const q of ws) q.m = punktAuf(z, (q.p1 + q.p2) / 2, z.q + z.hoehe * 0.3); return Object.assign({}, z, { zeichen: undefined, woerter: ws, art: 'scan' }); });
    if (grund || alt('ganzeZeileWeg')) dazu = dazu.filter((z) => !sicht.some((q) => deckt(z, q) || deckt(q, z))); else ({ sicht, dazu } = mischen(sicht, dazu, gelesen));
    return { zeilen: sicht.concat(dazu).filter((z) => z.p2 - z.p1 > 1 && z.hoehe > 2), grund, zu: false };
  }

  /* ---------- echter Text ---------- */
  /* Geänderte Wörter der Zeile (ohne gleichen Anfang und gleiches Ende) in Titel, XMP und Lesezeichen mitziehen, siehe nebenstellen() im Kern. */
  function neben(dok, a, n) { const x = a.trim().split(/\s+/), y = n.trim().split(/\s+/).filter(Boolean); while (x.length && y.length && x[0] === y[0]) { x.shift(); y.shift(); } while (x.length && y.length && x[x.length - 1] === y[y.length - 1]) { x.pop(); y.pop(); } const rein = (l) => l.join(' ').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); return alt('nebenLassen') ? [] : K().nebenstellen(dok, rein(x), rein(y)); }
  const gleicheZeile = (z) => (q) => Math.abs(q.q - z.q) < 0.05 && Math.abs(q.p1 - z.p1) < 0.05 && q.text === z.text;
  async function rechnenText(a, neu, U) {
    const A = await seiteVon(a.i, a.bytes), alle = K().zeilen(A), z = alle.find(gleicheZeile(a.z)); if (!z) throw K().unsicher('Zeile nicht wiedergefunden');
    const info = await K().aendern(A, z, neu, U.schrift, { alle, eng: a.eng, stil: a.stil }); if (info.gleich) return { bytes: a.bytes, info };
    if (alt('nurDecken')) return nurDecken(a, neu, info); // Gegenprobe: alter Weg, Kasten darüber
    info.hinweise = neben(A.dok, z.text, neu); const bytes = await A.dok.save(); await pruefen(U, a, bytes, neu, z, info.lage === 'links' ? info.p0 + info.breite : z.p2, info.lage === 'links' ? z.p1 : Math.min(z.p1, z.p2 - info.breite)); return { bytes, info, art: 'text' };
  }
  async function nurDecken(a, neu, info) { const P = W.PDFLib, dok = await laden(a.bytes), p = dok.getPage(a.i), f = await dok.embedFont(P.StandardFonts.Helvetica), z = a.z; p.drawRectangle({ x: z.p1, y: z.q - 3, width: z.p2 - z.p1, height: z.hoehe * 1.1, color: P.rgb(1, 1, 1) }); p.drawText(neu.replace(/[^\x20-\xff]/g, '?'), { x: z.p1, y: z.q, size: z.hoehe, font: f }); return { bytes: await dok.save(), info, art: 'text' }; }

  /* ---------- Prüfen, bevor etwas herausgeht ---------- */
  async function pruefen(U, a, bytes, neu, z, p2, p1, luft = 0) {
    if (alt('ohnePruefung')) return; if (!U.zeichnen) { DIAG.letztePruefung = { ausserhalb: null, text: await textPruefen(a, bytes, neu, z) }; return; } const seite = a.seite, m = Math.min(2, 1400 / Math.max(seite.w, seite.h)), v = await U.zeichnen(a.bytes, a.i, m), n = await U.zeichnen(bytes, a.i, m); if (v.b !== n.b || v.h !== n.h) throw K().unsicher('Seite hat sich verändert');
    const e = a.ganz ? [[-9e9, -9e9]] : eckenVon(Object.assign({}, z, { p1: Math.min(p1, z.p1), p2: Math.max(p2, z.p2) })).map((q) => K().punkt(seite.t, q[0], q[1])), r = z.hoehe * 0.3 + 2 + luft, x0 = (Math.min(...e.map((q) => q[0])) - r) * m, x1 = (Math.max(...e.map((q) => q[0])) + r) * m, y0 = (Math.min(...e.map((q) => q[1])) - r) * m, y1 = (Math.max(...e.map((q) => q[1])) + r) * m; let ab = 0, innen = 0; const grob = a.schicht ? 2 : 12;
    for (let y = 0, o = 0; y < v.h; y++) for (let x = 0; x < v.b; x++, o += 4) { const drin = x >= x0 && x <= x1 && y >= y0 && y <= y1; if (drin && innen) continue; if (Math.abs(v.d[o] - n.d[o]) > grob || Math.abs(v.d[o + 1] - n.d[o + 1]) > grob || Math.abs(v.d[o + 2] - n.d[o + 2]) > grob) { if (drin) innen++; else ab++; } }
    DIAG.letztePruefung = { ausserhalb: ab, innen }; if (ab > 0 && a.schicht && !alt('schichtEgal')) throw Object.assign(K().unsicher('die Seite sähe danach anders aus (' + ab + ')'), { sichtbar: true }); if (ab > 0 && !a.schicht) throw K().unsicher('Bild außerhalb der Stelle verändert (' + ab + ')');
    // Letzter Riegel: am sichtbaren Bild hat sich nichts getan – dann war es nur Text im Hintergrund
    if (!a.ganz && !a.schicht && innen === 0 && eng(neu) !== eng(a.z.text) && !a.stil && !alt('verdecktSichtbar')) throw K().unsicher('der Text liegt verdeckt, zu sehen ist etwas anderes');
    const tv = eng(v.items.map((q) => q.str).join('')), tn = eng(n.items.map((q) => q.str).join('')), w = eng(neu), o = eng(z.text);
    /* Liegt ein Bild über der Mitte der Zeile, steht in der Datei hinter dem neuen Wort noch das verdeckte: dann zählt, was als sichtbare Zeile dasteht */
    if (w && zaehl(tn, w) < 1 && (alt('halbVerdeckt') || !K().zeilen(await seiteVon(a.i, bytes)).some((q) => eng(q.text) === w && Math.abs(q.q - z.q) < z.hoehe * 0.2))) throw K().unsicher('neuer Text nicht lesbar'); if (o && !w.includes(o) && zaehl(tv, o) && zaehl(tn, o) >= zaehl(tv, o)) throw K().unsicher('alter Text noch da');
    DIAG.letztePruefung.text = true;
  }

  /* ---------- Scans ---------- */
  /* Welche Schrift? Der alte Text wird in den Kandidaten gesetzt und mit den Schriftpunkten verglichen. Größe aus der Höhe der Buchstaben, Breite aus der
     Zeile: passt beides nicht zusammen, wird der Kandidat schmaler oder breiter gesetzt (`th`) statt größer oder kleiner. Fett oder nicht entscheidet die
     gemessene Strichstärke (Fläche der Schriftpunkte gegen die des Kandidaten), nicht die Deckung: Unschärfe und eine fremde Schrift sahen sonst fett aus. */
  const KAND = [['sans'], ['sans', 1], ['serif'], ['serif', 1], ['mono'], ['calibri'], ['calibri', 1], ['serif', 0, 1], ['sans', 0, 1], ['mono', 1], ['verdana'], ['verdana', 1]].map(([familie, f, k]) => ({ familie, fett: !!f, kursiv: !!k }));
  async function schriftRaten(U, kern, b, h, lage, text, p1, p2, q0, H, nur, nah, streng) {
    const vorzug = /^[\d.,\s€%+–-]+$/.test(text) && !alt('zahlWieText') ? 0.25 : 0.1; /* Ziffern sehen in allen Schriften ähnlich aus: bei Beträgen zählt die Schrift der Seite mehr */
    let a = 1e9, e = -1e9; const punkte = [], hoch = []; for (let o = 0; o < kern.length; o++) if (kern[o]) { const x = o % b, y = (o - x) / b, [p, q] = lage(x, y); if (p < p1 - (streng ? 0.5 : H * 0.4) || p > p2 + (streng ? 0.5 : H * 0.4)) continue; punkte.push(p, q); a = Math.min(a, p); e = Math.max(e, p); }
    DIAG.wahl = {}; if (punkte.length < 20 || e - a < 3) return null; const M = Math.min(3, Math.max(0.4, 26 / H)), W = Math.ceil((e - a) * M) + 4, Q = Math.ceil(H * 2.4 * M), ist = new Float32Array(W * Q), qo = q0 + H * 1.5;
    for (let k = 1; k < punkte.length; k += 2) { const q = Math.round(punkte[k] - q0 + H); hoch[q] = (hoch[q] || 0) + 1; } /* Höhe: von der Mitte der Buchstaben aus, bis eine Lücke kommt – Reste einer Tabellenlinie darüber oder darunter zählen nicht */ const rand = (r) => { let q = Math.round(H * 1.25), l = q, leer = 0; while (leer <= H * 0.12 + 1 && q >= 0 && q < hoch.length) { if (hoch[q] >= 2) { l = q; leer = 0; } else leer++; q += r; } return l; }, hoehe = rand(1) - rand(-1) + 1, flaeche = punkte.length / 2;
    for (let k = 0; k < punkte.length; k += 2) { const x = Math.round((punkte[k] - a) * M) + 2, y = Math.round((qo - punkte[k + 1]) * M); if (y >= 0 && y < Q && x < W) ist[y * W + x] += 1; } let mx = 0; for (const v of ist) mx = Math.max(mx, v); for (let k = 0; k < ist.length; k++) ist[k] = Math.min(1, ist[k] / Math.max(1, mx * 0.6)); const weich = (d) => { const n = new Float32Array(d.length); for (let y = 1; y < Q - 1; y++) for (let x = 1; x < W - 1; x++) { const o = y * W + x; n[o] = (d[o] * 4 + (d[o - 1] + d[o + 1] + d[o - W] + d[o + W]) * 2 + d[o - W - 1] + d[o - W + 1] + d[o + W - 1] + d[o + W + 1]) / 16; } return n; }, I = weich(ist);
    // Kandidaten groß zeichnen und verkleinern: in kleiner Größe rückt das Gerät Buchstaben ins Pixelraster (je nach Einstellung), dann gewinnt die falsche Schrift
    const viel = alt('kleinSetzen') ? 1 : Math.max(1, Math.min(8, Math.floor(8000 / Math.max(W, Q)))), c = U.leinwand(W, Q), x = c.getContext('2d', { willReadFrequently: true }), cg = U.leinwand(W * viel, Q * viel), xg = cg.getContext('2d', { willReadFrequently: true }), mass = alt('kleinSetzen') ? 100 : 1000; if (!alt('kleinSetzen')) { xg.textRendering = 'geometricPrecision'; x.imageSmoothingQuality = 'high'; } xg.fontKerning = 'none'; let best = null; const alle = [], sumI = Math.sqrt(I.reduce((s, v) => s + v * v, 0)) || 1;
    const pruefe = async (st, starr) => { const n = await Promise.resolve(U.gesicht(st)).catch(() => null); if (!n) return null; xg.font = `${mass}px "${n}"`; const m = xg.measureText(text), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, hh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent; if (!w) return null; const gb = (e - a + 1) / w * mass, gh = hoehe && hh ? hoehe / hh * mass : gb; let th = starr || alt('nurBreite') ? 1 : gb / gh; if (Math.abs(th - 1) < 0.035 + 1.2 / Math.max(1, hoehe)) th = 1; th = Math.max(0.72, Math.min(1.35, th)); const g = gb / th * M, li = m.actualBoundingBoxLeft * g / mass * th; if (g < 4 || g > Q) return null;
      xg.setTransform(1, 0, 0, 1, 0, 0); xg.clearRect(0, 0, W * viel, Q * viel); xg.font = `${g * viel}px "${n}"`; const gl = Math.round((qo - q0) * M); xg.setTransform(th, 0, 0, 1, (2 + li) * viel, gl * viel); xg.fillText(text, 0, 0); x.clearRect(0, 0, W, Q); x.drawImage(cg, 0, 0, W, Q); const d = x.getImageData(0, 0, W, Q).data, s = new Float32Array(W * Q); let deckt = 0; for (let k = 0; k < s.length; k++) deckt += s[k] = d[k * 4 + 3] / 255; const J = weich(s), sumJ = Math.sqrt(J.reduce((z, v) => z + v * v, 0)) || 1; const spiel = Math.round(H * 0.45 * M), strich = Math.log(flaeche * M * M / Math.max(1, deckt)), schwer = Math.abs(strich - (st.fett ? 0 : 2.2 / Math.max(12, H))), malus = alt('fettRaten') ? 0 : schwer * 0.4 + Math.abs(Math.log(th)) * 0.25; /* dünne Striche wirken im Scan etwas fetter */
      let mein = null; for (let dy = -spiel; dy <= spiel; dy++) { let sm = 0; for (let y = Math.max(0, dy); y < Math.min(Q, Q + dy); y++) { const p = y * W, q = (y - dy) * W; for (let k = 0; k < W; k++) sm += I[p + k] * J[q + k]; } const w2 = sm / sumI / sumJ; if (!mein || w2 > mein.w) mein = { w: w2, dy }; }
      const v2 = mein.w - malus + (nah && st.familie === nah && !st.kursiv ? vorzug : 0) - (alt('ohneVorrang') ? 0 : (st.kursiv ? 0.08 : 0) + (st.familie === 'mono' ? 0.02 : 0)); DIAG.wahl[datei(st)] = [mein.w, strich, th].map((v) => Math.round(v * 1000) / 1000); /* schräg und Schreibmaschine nur, wenn klar besser */ return { w: mein.w, v: v2, st, th, schwer, groesse: g / M, q: qo - (gl + mein.dy) / M, p: a - 0, links: li / M }; };
    for (const st of nur ? [nur] : KAND) { const k = await pruefe(st); if (k) alle.push(k); }
    const andere = (k) => alle.find((q) => q !== k && q.st.familie === k.st.familie && q.st.kursiv === k.st.kursiv); for (const k of alle) { const q = !alt('fettRaten') && andere(k); if (q && (Math.abs(q.schwer - k.schwer) > 0.06 ? q.schwer < k.schwer : q.w > k.w)) continue; /* fast gleich weit weg (sehr kleine Schrift): die Form entscheidet */ if (!best || k.v > best.v) best = k; }
    if (best && best.th !== 1 && Math.abs(Math.log(best.th)) < 0.16) { const k = await pruefe(best.st, true); if (k && k.w > best.w - 0.01) best = k; } // die Höhe misst sich ungenau (dünnes Komma, Akzent): gedehnt wird nur, wenn es wirklich besser deckt
    return best;
  }
  function neigung(kern, b, lage, p1, p2, q0, H) {
    if (p2 - p1 < H * 4) return 0; const P = [], c0 = lage(0, 0)[1], dx = lage(1, 0)[1] - c0, dy = lage(0, 1)[1] - c0, unter = Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? b : -b) : dx < 0 ? 1 : -1; // nur Unterkanten der Buchstaben
    for (let o = 0; o < kern.length; o += 1) if (kern[o] && !kern[o + unter]) { const x = o % b, l = lage(x, (o - x) / b); if (l[0] > p1 && l[0] < p2) P.push(l[0] - (p1 + p2) / 2, l[1] - q0); } if (P.length < 60) return 0; const st = Math.max(1, Math.floor(P.length / 12000)) * 2; let best = 0, wert = -1, null0 = 0;
    for (let k = -60; k <= 60; k++) { const w = k * 0.05 * Math.PI / 180, t = Math.tan(w), h = new Map(); for (let i = 0; i < P.length; i += st) { const q = Math.round((P[i + 1] - P[i] * t) * 1.0); h.set(q, (h.get(q) || 0) + 1); } let s = 0; for (const [q, v] of h) { const d = v + (h.get(q + 1) || 0); s += d * d; } if (!k) null0 = s; if (s > wert) { wert = s; best = w; } } return wert > null0 * 1.06 ? best : 0;
  }
  /* Umgebung einer Zeile aus dem Bild holen und ihre Schriftpunkte messen (ohne etwas zu ändern) */
  function ausschnitt(bild, zuBild, z) {
    const m = K().punkt, a = m(zuBild, 0, 0), ux = m(zuBild, z.ux, z.uy), nx = m(zuBild, -z.uy, z.ux), sx = Math.hypot(ux[0] - a[0], ux[1] - a[1]), sy = Math.hypot(nx[0] - a[0], nx[1] - a[1]); if (!sx || Math.abs(sx / sy - 1) > 0.08) throw K().unsicher('verzerrtes Bild');
    const H = z.hoehe * sy * (z.zeichen ? 1 : 1.2), /* Erkennung liefert die Buchstabenhöhe, nicht die Schriftgröße */ pk = (p, q) => m(zuBild, p * z.ux - q * z.uy, p * z.uy + q * z.ux), rand = 1.3 * z.hoehe, e = [[z.p1 - rand, z.q - rand], [z.p2 + rand, z.q - rand], [z.p2 + rand, z.q + rand * 1.8], [z.p1 - rand, z.q + rand * 1.8]].map((q) => pk(...q)), x0 = Math.max(0, Math.floor(Math.min(...e.map((q) => q[0])))), y0 = Math.max(0, Math.floor(Math.min(...e.map((q) => q[1])))), x1 = Math.min(bild.b, Math.ceil(Math.max(...e.map((q) => q[0])))), y1 = Math.min(bild.h, Math.ceil(Math.max(...e.map((q) => q[1])))), b = x1 - x0, h = y1 - y0; if (b < 4 || h < 4) throw K().unsicher('Zeile liegt nicht im Bild');
    const zurueck = inv(zuBild); const lage = (x, y) => { const q = m(zurueck, x + x0 + 0.5, y + y0 + 0.5); return [(q[0] * z.ux + q[1] * z.uy) * sx, (-q[0] * z.uy + q[1] * z.ux) * sy]; };
    const px = { b, h, d: bild.lesen(x0, y0, b, h) }, probe = B().zeileLeeren(px, lage, z.p1 * sx - H * 0.2, z.p2 * sx + H * 0.2, z.q * sy, H, { nurMessen: true }); 
    return { m, sx, sy, H, x0, y0, b, h, zurueck, lage, px, probe };
  }
  /* Fremde Textschicht: ihre Wörter liegen oft nicht genau über der Schrift (andere Breite, etwa bei fettem Druck). Anfang, Ende und Wortgrenzen
     aus den Schriftpunkten nehmen: gleich viele Lücken wie Wörter → genau, sonst gleichmäßig gestreckt und an die nächste Lücke gerückt. */
  function anSchrift(z, kern, b, lage, sx, H, von = -Infinity, bis = Infinity) {
    const p1 = Math.max(von, z.p1 * sx - H * (von > -Infinity ? 3 : 0.3)), sp = []; for (let o = 0; o < kern.length; o++) if (kern[o]) { const x = o % b, l = lage(x, (o - x) / b); if (l[0] < p1 || l[0] > bis || l[1] < z.qm - H * 0.3 || l[1] > z.qm + H * 0.95) continue; sp[Math.round(l[0] - p1)] = 1; }
    const lauf = []; for (let k = 0, a = -1; k <= sp.length; k++) { if (sp[k]) { if (a < 0) a = k; } else if (a >= 0) { lauf.push([a + p1, k + p1]); a = -1; } } if (!lauf.length) return z;
    const zeile = [lauf[0]]; for (let k = 1; k < lauf.length; k++) { const g = lauf[k][0] - lauf[k - 1][1]; if (lauf[k][0] > z.p2 * sx && g > H * 0.75) break; zeile.push(lauf[k]); }
    const a = zeile[0][0], e = zeile[zeile.length - 1][1], f = (e - a) / ((z.p2 - z.p1) * sx); if (f < 0.6 || f > 1.45) return z;
    const woerter = z.woerter.map((q) => Object.assign({}, q, { p1: (a + (q.p1 - z.p1) * sx * f) / sx, p2: (a + (q.p2 - z.p1) * sx * f) / sx })), lk = []; for (let k = 1; k < zeile.length; k++) { const g = zeile[k][0] - zeile[k - 1][1]; if (g > H * 0.14) lk.push([zeile[k - 1][1], zeile[k][0], g]); }
    const gross = lk.slice().sort((x, y) => y[2] - x[2]).slice(0, woerter.length - 1).sort((x, y) => x[0] - y[0]), klar = gross.length === woerter.length - 1 && gross.every((g, k) => Math.abs((g[0] + g[1]) / 2 - (woerter[k].p2 + woerter[k + 1].p1) / 2 * sx) < H * 1.2);
    for (let k = 0; k + 1 < woerter.length; k++) { const m = (woerter[k].p2 + woerter[k + 1].p1) / 2 * sx, g = klar ? gross[k] : lk.filter((x) => Math.abs((x[0] + x[1]) / 2 - m) < H * 0.6).sort((x, y) => Math.abs((x[0] + x[1]) / 2 - m) - Math.abs((y[0] + y[1]) / 2 - m))[0]; if (g) { woerter[k].p2 = g[0] / sx; woerter[k + 1].p1 = g[1] / sx; } }
    woerter[0].p1 = a / sx; woerter[woerter.length - 1].p2 = e / sx; return Object.assign({}, z, { p1: a / sx, p2: e / sx, woerter });
  }
  /* Wortgrenzen der Texterkennung auf die gedruckten Lücken rücken: „Genau“ rät sie nur auf einige Punkt, dann säße ein geändertes Wort zu nah oder zu weit */
  function einrasten(z, kern, b, lage, sx, r) {
    const sp = [], von = z.p1 * sx - r.groesse * 0.3; for (let o = 0; o < kern.length; o++) if (kern[o]) { const x = o % b, l = lage(x, (o - x) / b); if (l[1] > r.q - r.groesse * 0.25 && l[1] < r.q + r.groesse * 0.95 && l[0] >= von) sp[Math.round(l[0] - von)] = 1; }
    const lk = []; for (let k = 0, e = -1; k < sp.length; k++) if (sp[k]) { if (e >= 0 && k - e > r.groesse * r.th * 0.15) lk.push([e + 1 + von, k + von]); e = k; } if (!lk.length) return z; const w = z.woerter.map((q) => Object.assign({}, q));
    for (let k = 0, ab = -1; k + 1 < w.length; k++) { const m = (w[k].p2 + w[k + 1].p1) / 2 * sx; let best = -1, wert = -1e9; lk.forEach((g, j) => { const e = Math.abs((g[0] + g[1]) / 2 - m), v = Math.min(g[1] - g[0], r.groesse * 0.5) - e * 0.3; /* breite Lücke vor naher: zwischen Buchstaben sind sie schmaler */ if (j > ab && e < r.groesse * 0.8 && v > wert) { wert = v; best = j; } }); if (best < 0) continue; ab = best; w[k].p2 = lk[best][0] / sx; w[k + 1].p1 = lk[best][1] / sx; }
    return w.every((q) => q.p2 > q.p1) ? Object.assign({}, z, { woerter: w }) : z;
  }
  /* Fehlt der Texterkennung am Rand ein Zeichen („88,1“ statt „88,10“)? Dann bliebe es neben der neuen Zahl stehen und ergäbe einen anderen Betrag. Verglichen wird
     das Wort am Rand mit der Schrift: einmal bis zum Ende des Gedruckten, einmal ohne die letzten Zeichen; was besser deckt, gilt. Nebenbei steht das Ende genau. */
  async function ungelesen(U, z, bild, x0, y0, b, h, lage, px, sx, sy, H, r) {
    const g = B().zeileLeeren(px, lage, z.p1 * sx - H * 1.6, z.p2 * sx + H * 1.6, r.q, r.groesse, { nurMessen: true }), em = r.groesse, von = z.p1 * sx - H * 1.6, n = Math.ceil((z.p2 - z.p1) * sx + H * 3.2), sp = new Uint16Array(n + 2), top = new Float32Array(n + 2).fill(-1e9), aus = { p1: z.p1, p2: z.p2 };
    for (let o = 0; o < g.fest.length; o++) if (g.fest[o]) { const x = o % b, [p, q] = lage(x, (o - x) / b), k = Math.round(p - von); if (k < 0 || k > n || q < r.q - em * 0.28 || q > r.q + em * 0.95) continue; sp[k]++; top[k] = Math.max(top[k], q - r.q); }
    for (const seite of [1, -1]) { const w = z.woerter[seite > 0 ? z.woerter.length - 1 : 0], innen = (seite > 0 ? w.p1 : w.p2) * sx - von, rand = (seite > 0 ? w.p2 : w.p1) * sx - von; // Lauf der Tinte ab der inneren Wortgrenze, bis eine Lücke wie zwischen Wörtern kommt
      const enden = []; let k = Math.round(innen + seite), letzt = -1, leer = 0, ab = false; while (k >= 0 && k <= n) { if (sp[k]) { ab = true; if (leer && letzt >= 0) enden.push(letzt); letzt = k; leer = 0; } else if (ab && ++leer > em * r.th * 0.17 && seite * (letzt - rand) > -em * 0.3) break; k += seite; } if (letzt < 0) continue;
      const nah = enden.filter((e) => Math.abs(e - rand) < em * 0.9 && seite * (letzt - e) > em * 0.12), alle = [letzt, ...nah]; let best = letzt; if (nah.length) { let wert = -1e9; for (const e of alle) { const a = Math.min(innen, e), c = Math.max(innen, e), t = await schriftRaten(U, g.fest, b, h, lage, w.text, a + von, c + von, r.q, H, r.st, null, true); if (!t) continue; const v = t.w - Math.abs(Math.log(t.th)) * 0.6 - Math.abs(Math.log(t.groesse / em)) * 0.2; if (v > wert) { wert = v; best = e; } } }
      const ende = (best + von + (seite > 0 ? 1 : 0)) / sx; if (seite > 0) aus.p2 = Math.max(w.p1 + 0.5, ende); else aus.p1 = Math.min(w.p2 - 0.5, ende); let hoch = -1e9; for (let j = best + seite; seite * (letzt - j) >= 0; j += seite) hoch = Math.max(hoch, top[j]); if (best !== letzt && hoch > em * 0.3) aus[seite > 0 ? 'rechts' : 'links'] = true; }
    return aus;
  }
  /* Zahlen: neben einem ersetzten Wort, das mit einer Ziffer beginnt oder endet, darf bis eine Schriftgröße weit nichts Gedrucktes stehen, das zu keinem gelesenen
     Wort gehört – auch kein schmaler Strich („1“) und kein Minus. Sonst ergäbe es mit der neuen Zahl einen anderen Betrag. Gezählt wird auch: stehen im Wort mehr
     Zeichen als gelesen? Ausnahmen: „€“ und Tabellenlinien (deutlich höher als die Zeile). Im Zweifel wird abgelehnt. */
  async function zifferFrei(U, z, v, hi, bild, x0, y0, b0, h0, lage0, sx, H, r) {
    const gefunden = {}; if (alt('zifferEgal')) return gefunden; const aw = z.woerter, letzt = aw.length - hi - 1; if (v > letzt) return gefunden; const em = r.groesse, zahl = (w, s) => !w.echt && (s < 0 ? /^[.,\-+(]*\d/ : /\d[.,\-)]*$/).test(w.text);
    const m = Math.ceil(em * 2), X = Math.max(0, x0 - m), Y = Math.max(0, y0 - m), b = Math.min(bild.b, x0 + b0 + m) - X, h = Math.min(bild.h, y0 + h0 + m) - Y, px = { b, h, d: bild.lesen(X, Y, b, h) }, lage = (x, y) => lage0(x + X - x0, y + Y - y0); // weiter als der Ausschnitt der Zeile, damit ein „€“ ganz zu sehen ist
    for (const k of new Set([v, letzt])) { const w = aw[k], links = k === v && zahl(w, -1), rechts = k === letzt && zahl(w, 1); if (!links && !rechts) continue;
      const p1 = w.p1 * sx, p2 = w.p2 * sx, von = Math.floor(Math.max(p1 - em * 2.2, k ? aw[k - 1].p2 * sx + em * 0.14 : -Infinity)), bis = Math.ceil(Math.min(p2 + em * 2.2, k + 1 < aw.length ? aw[k + 1].p1 * sx - em * 0.14 : Infinity)), W = bis - von + 1, unten = Math.round(em * 0.75), Q = Math.round(em * 2.2), hell = new Float32Array(W * Q).fill(-1);
      for (let o = 0; o < b * h; o++) { const x = o % b, [p, q] = lage(x, (o - x) / b), i = Math.round(p - von), j = Math.round(q - r.q + unten); if (i >= 0 && i < W && j >= 0 && j < Q) hell[j * W + i] = 0.299 * px.d[o * 3] + 0.587 * px.d[o * 3 + 1] + 0.114 * px.d[o * 3 + 2]; }
      { const roh = hell.slice(); for (let j = 0; j < Q; j++) for (let i = 0; i < W; i++) if (roh[j * W + i] < 0) { const n = [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]].filter(([c, d]) => c >= 0 && c < W && d >= 0 && d < Q && roh[d * W + c] >= 0).map(([c, d]) => roh[d * W + c]); if (n.length) hell[j * W + i] = n.reduce((s, x) => s + x, 0) / n.length; } } // beim Umrechnen auf die Zeile bleiben Löcher
      const da = hell.filter((x) => x >= 0).sort(), papier = da[Math.floor(da.length * 0.5)], band = [Math.round(unten + em * 0.1), Math.round(unten + em * 0.72)], kraft = []; for (let j = band[0]; j <= band[1]; j++) for (let i = Math.max(0, Math.round(p1 - von)); i < p2 - von; i++) { const x = hell[j * W + i]; if (x >= 0) kraft.push(Math.abs(x - papier)); } kraft.sort((x, y) => y - x); const grenze = Math.max(14, (kraft[Math.floor(kraft.length * 0.08)] || 0) * 0.35), an = (i, j) => { const x = i >= 0 && i < W && j >= 0 && j < Q ? hell[j * W + i] : -1; return x >= 0 && Math.abs(x - papier) > grenze; };
      // Tabellenlinie: die Tinte läuft ohne Lücke deutlich höher als die Zeile
      const strich = []; for (let i = 0; i < W; i++) { let n = 0, m = 0; for (let j = 0; j < Q; j++) { n = an(i - 1, j) || an(i, j) || an(i + 1, j) ? n + 1 : 0; m = Math.max(m, n); } strich[i] = m >= em * 1.3; }
      const quer = []; for (let j = 0; j < Q; j++) { let n = 0; for (let i = 0; i < W; i++) if (an(i, j)) n++; quer[j] = n > W * 0.85; } // waagerechte Linie
      const laeufe = []; let l = null; for (let i = 0; i <= W; i++) { let o = -1, u = -1; if (i < W && !strich[i]) for (let j = Math.round(unten - em * 0.04); j <= unten + em * 0.95; j++) if (!quer[j] && an(i, j)) { if (u < 0) u = j; o = j; } if (u >= 0) { if (!l) laeufe.push(l = { a: i, e: i, u, o }); l.e = i; l.u = Math.min(l.u, u); l.o = Math.max(l.o, o); } else l = null; }
      const hoch = (q) => q.o - q.u + 1 >= em * 0.34, gross = laeufe.filter((q) => hoch(q) || (q.u > unten + em * 0.16 && q.e - q.a + 1 >= em * 0.18)), mitte = (q) => (q.a + q.e) / 2 + von, breiten = gross.filter(hoch).map((q) => q.e - q.a + 1).sort((x, y) => x - y), ziffer = Math.min(em * 0.7, Math.max(em * 0.36, breiten[breiten.length >> 1] || 0));
      const innen = gross.filter((q) => mitte(q) > p1 - em * 0.2 && mitte(q) < p2 + em * 0.2), zuviel = /^[\d.,]+$/.test(w.text) && innen.reduce((s, q) => s + Math.max(1, Math.round((q.e - q.a + 1) / (ziffer * 1.12))), 0) > w.text.replace(/\D/g, '').length;
      const daneben = gross.filter((q) => (links && mitte(q) <= p1 - em * 0.2 && mitte(q) >= p1 - em * 1.1) || (rechts && mitte(q) >= p2 + em * 0.2 && mitte(q) <= p2 + em * 1.1)); let euro = null, weit = null;
      for (const q of daneben) { if (euro && mitte(q) > mitte(euro)) continue; weit = weit || B().zeileLeeren(px, lage, p1 - em * 2.3, p2 + em * 2.3, r.q, em, { nurMessen: true }).fest; if (await istEuro(U, weit, b, h, lage, q.a + von, q.e + von, H, r)) { euro = q; if (mitte(q) > p2) gefunden.rechts = q.a + von; else gefunden.links = q.e + von; continue; } nein(w.text); }
      if (zuviel) nein(w.text); }
    return gefunden;
  }
  const nein = (wort) => { throw Object.assign(new Error('Neben der Zeile steht ein nicht gelesenes Zeichen'), { ungelesen: true, wort }); };
  /* „€“ oder doch eine Ziffer? Nur wenn das Zeichen dem „€“ klar ähnlicher ist als jeder Ziffer. */
  async function istEuro(U, fest, b, h, lage, a, e, H, r) {
    if (e - a < r.groesse * 0.35 || e - a > r.groesse * 1.05) return false; const wert = async (t) => { let w = -1; for (const st of [r.st, ...['sans', 'serif', 'mono', 'verdana'].map((familie) => ({ familie, fett: !!r.st.fett }))]) { const k = await schriftRaten(U, fest, b, h, lage, t, a, e, r.q, H, st, null, true); if (k) w = Math.max(w, k.w - Math.abs(Math.log(k.th)) * 0.2); } return w; };
    const euro = await wert('€'); if (euro < 0.6) return false; for (const t of '0123456789') if (await wert(t) > euro - 0.015) return false; return true;
  }
  /* Letzter Riegel: steht nach dem Herausnehmen direkt neben der Stelle (enger als eine Wortlücke) noch ein Zeichen, gehörte es zum alten Wort */
  function uebrig(px, lage, g, b, r, H, links, rechts, euro) {
    let a = Infinity, e = -Infinity; for (let o = 0; o < g.kern.length; o++) if (g.kern[o]) { const x = o % b, [p, q] = lage(x, (o - x) / b); if (q > r.q - r.groesse * 0.1 && q < r.q + r.groesse * 0.8) { a = Math.min(a, p); e = Math.max(e, p); } } if (!(e > a)) return; const em = r.groesse * r.th;
    for (const [wort, rand, s] of [[links, a, -1], [rechts, e, 1]]) { if (!wort) continue; const n = B().zeileLeeren(px, lage, s > 0 ? rand + 0.5 : rand - em * 1.1, s > 0 ? rand + em * 1.1 : rand - 0.5, r.q, r.groesse, { nurMessen: true }); if (n.voll < g.voll * 0.5) continue; let nah = 1e9; const tief = []; for (let o = 0; o < n.fest.length; o++) if (n.fest[o]) { const x = o % b, [p, q] = lage(x, (o - x) / b), d = (p - rand) * s; if (d <= 0 || (s > 0 ? p > euro.rechts - 1.5 : p < euro.links + 1.5) || q < r.q + r.groesse * 0.22 || q > r.q + r.groesse * 0.85) continue; tief.push(d); } if (tief.length < r.groesse * 0.2) continue; nah = tief.sort((x, y) => x - y)[2]; if (nah < em * 0.27) throw Object.assign(new Error('Neben der Zeile steht ein nicht gelesenes Zeichen'), { ungelesen: true, wort }); }
  }
  /* Zusammengesetzte Zeile: die Wörter aus dem Scan in Läufen zwischen den eingesetzten */
  function laeufe(z) { const aus = []; z.woerter.forEach((w, k) => { if (w.echt) return; const l = aus[aus.length - 1]; if (l && l.k + l.w.length === k) l.w.push(w); else aus.push({ k, w: [w] }); }); return aus; }
  function anSchriftGemischt(z, kern, b, lage, sx, H) {
    const woerter = z.woerter.slice(); for (const l of laeufe(z)) { const vor = z.woerter[l.k - 1], nach = z.woerter[l.k + l.w.length], t = anSchrift(Object.assign({}, z, { woerter: l.w, p1: l.w[0].p1, p2: l.w[l.w.length - 1].p2 }), kern, b, lage, sx, H, vor ? vor.p2 * sx + H * 0.05 : undefined, nach ? nach.p1 * sx - H * 0.05 : undefined); t.woerter.forEach((w, k) => { woerter[l.k + k] = w; }); }
    return Object.assign({}, z, { woerter, p1: Math.min(...woerter.map((w) => w.p1)), p2: Math.max(...woerter.map((w) => w.p2)) });
  }
  /* Schrift einer zusammengesetzten Zeile: am längsten Stück aus dem Scan gemessen; ist es kurz (zwei Wörter raten leicht falsch), die des Eingesetzten. Grundlinie steht fest. */
  async function schriftGemischt(U, probe, b, h, lage, z, sx, sy, H, stil) {
    const l = laeufe(z).sort((p, q) => q.w[q.w.length - 1].p2 - q.w[0].p1 - p.w[p.w.length - 1].p2 + p.w[0].p1)[0], text = l ? l.w.map((w) => w.text).join(' ') : ''; let r = null;
    if (text.length >= 20) r = await schriftRaten(U, probe.fest, b, h, lage, text, l.w[0].p1 * sx, l.w[l.w.length - 1].p2 * sx, z.q * sy, H, stil);
    if (!r) { const st = stil || { familie: z.fest.familie || 'sans', fett: !!z.fest.fett, kursiv: !!z.fest.kursiv }; r = { st, groesse: z.fest.groesse * sy, th: z.fest.th || 1, p: null, links: 0, w: 1 }; } else if (l.k) r.p = null;
    return Object.assign(r, { q: z.q * sy, start: r.p === null ? z.woerter[0].p1 * sx : r.p + r.links });
  }
  /* Spalten mit kleinem Abstand liest die Texterkennung als eine Zeile („Pos. Leistung“): gemessen wird am längsten Stück ohne große Lücke. */
  function stueck(z) { const t = []; z.woerter.forEach((w, k) => { const l = t[t.length - 1]; if (l && w.p1 - l.p2 < z.hoehe * 0.8) { l.text += ' ' + w.text; l.p2 = w.p2; } else t.push({ text: w.text, p1: w.p1, p2: w.p2, nr: k }); }); if (t.length < 2 || alt('ohneStueck')) return { text: z.text, p1: z.p1, p2: z.p2, nr: 0 }; return t.sort((a, b) => b.text.length - a.text.length)[0]; }
  /* Kurze Zeilen (Beträge, einzelne Wörter) geben zu wenig her, um die Schriftart sicher zu nennen: dann zählt die der längsten Zeile der Seite mit, bei
     ein bis drei Zeichen („1“, „14“) gilt Schrift und Stärke des Texts in derselben Reihe. */
  const gemerkt = new WeakMap();
  async function nachbarSchrift(U, bild, zuBild, z, umfeld) {
    const n = z.text.replace(/\s/g, '').length, l = (n < 4 && umfeld.reihe) || umfeld.muster; if (!l || n >= 14 || alt('ohneNachbar')) return null; const m = gemerkt.get(umfeld.bytes) || {}, k = l.text + '|' + l.q; gemerkt.set(umfeld.bytes, m); if (k in m) return m[k];
    try { const f = ausschnitt(bild, zuBild, l), w = DIAG.wahl, r = await schriftRaten(U, f.probe.fest, f.b, f.h, f.lage, l.text, l.p1 * f.sx, l.p2 * f.sx, l.q * f.sy, f.H); DIAG.wahl = w; m[k] = r && r.w > 0.6 ? { st: r.st, ganz: umfeld.reihe === l } : null; } catch { m[k] = null; } return m[k];
  }
  /* Bilddaten einer Zeile öffnen: aus dem Bild der Seite oder (Notweg) aus der gezeichneten Seite. bild: {b,h,lesen,schreiben}, zuBild: Seite → Bildpunkt */
  async function zeileImBild(U, bild, zuBild, z, neu, umfeld) {
    let { m, sx, sy, H, x0, y0, b, h, zurueck, lage, px, probe } = ausschnitt(bild, zuBild, umfeld.fremd && !(z.fest && z.woerter[z.woerter.length - 1].echt) ? Object.assign({}, z, { p2: Math.max(z.p2, Math.min(umfeld.rechts, z.p2 + (z.p2 - z.p1) * 0.35)) }) : z); const woAlt = z.woerter; if (!probe.anzahl) throw K().unsicher('keine Schrift im Bild gefunden');
    // Schiefer Scan: Neigung der Zeile aus den Schriftpunkten (schärfste Grundlinie), dann alle Lagen auf die geneigte Zeile umrechnen
    const winkel = z.fest ? () => 0 : (q, f) => neigung(f.probe.fest, f.b, f.lage, q.p1 * f.sx, q.p2 * f.sx, q.q * f.sy, f.H), lang = umfeld.lang && z.p2 - z.p1 < z.hoehe * 32 ? umfeld.lang : null; let w0 = 0; try { w0 = lang ? winkel(lang, ausschnitt(bild, zuBild, lang)) : winkel(z, { probe, b, lage, sx, sy, H }); } catch { /* waagerecht */ } if (w0 && !alt('ohneNeigung')) { const co = Math.cos(w0), si = Math.sin(w0), ux = z.ux * co - z.uy * si, uy = z.ux * si + z.uy * co, pc = (z.p1 + z.p2) / 2, qc = z.q + z.hoehe * 0.3, cx = pc * z.ux - qc * z.uy, cy = pc * z.uy + qc * z.ux, dp = cx * ux + cy * uy - pc, dq = -cx * uy + cy * ux - qc; z = Object.assign({}, z, { ux, uy, p1: z.p1 + dp, p2: z.p2 + dp, q: z.q + dq, ecken: null, woerter: z.woerter.map((q) => Object.assign({}, q, { p1: q.p1 + dp, p2: q.p2 + dp })) }); umfeld = Object.assign({}, umfeld, { rechts: umfeld.rechts + dp, links: umfeld.links + dp }); const zz = z; lage = (x, y) => { const q = m(zurueck, x + x0 + 0.5, y + y0 + 0.5); return [(q[0] * zz.ux + q[1] * zz.uy) * sx, (-q[0] * zz.uy + q[1] * zz.ux) * sy]; }; }
    if (umfeld.fremd && !alt('ohneSchriftbreite')) z = (z.fest ? anSchriftGemischt : anSchrift)(Object.assign({}, z, { qm: z.q * sy }), probe.fest, b, lage, sx, H);
    const stk = z.fest ? null : stueck(z), nb = umfeld.stil || z.fest ? null : await nachbarSchrift(U, bild, zuBild, z, umfeld), r = z.fest ? await schriftGemischt(U, probe, b, h, lage, z, sx, sy, H, umfeld.stil) : await schriftRaten(U, probe.fest, b, h, lage, stk.text, stk.p1 * sx, stk.p2 * sx, z.q * sy, H, umfeld.stil || (nb && nb.ganz ? nb.st : null), nb && nb.st.familie) || { st: umfeld.stil || { familie: 'sans' }, groesse: H, th: 1, q: z.q * sy, p: z.p1 * sx, links: 0, w: 0 };
    if (!z.fest && !umfeld.fremd && !alt('ohneRaster')) z = einrasten(z, probe.fest, b, lage, sx, r);
    const rest = z.fest || umfeld.fremd || umfeld.nurSchrift || alt('restEgal') ? {} : await ungelesen(U, z, bild, x0, y0, b, h, lage, px, sx, sy, H, umfeld.stil ? await schriftRaten(U, probe.fest, b, h, lage, stk.text, stk.p1 * sx, stk.p2 * sx, z.q * sy, H) || r : r); // von Hand gewählt: verglichen wird mit der gedruckten Schrift, nicht mit der gewählten
     if (rest.p1 !== undefined) z = Object.assign({}, z, { p1: rest.p1, p2: rest.p2, woerter: z.woerter.map((w, k, l) => Object.assign({}, w, k ? {} : { p1: rest.p1 }, k === l.length - 1 ? { p2: rest.p2 } : {})) });
    /* Direkt hinter der Zeile steht Gedrucktes, das die Texterkennung nicht gelesen hat (oft das „€“): es bleibt stehen und wird weder angeschnitten noch
       überdeckt. Schreibt die Person das Zeichen selbst dazu, ersetzt es das gedruckte. */
    let fremdes = null; if (!umfeld.fremd && !umfeld.nurSchrift && !alt('fremdesEgal')) { const ab = z.p2 * sx + H * 0.03, g = B().zeileLeeren(px, lage, ab, ab + H * 1.6, z.q * sy, H, { nurMessen: true }); let von = Infinity, bis = -Infinity, oben = -Infinity; if (g.voll > probe.voll * 0.5 && g.anzahl > H * H * 0.03) /* so kräftig wie die Zeile, kein Bildrauschen */ for (let o = 0; o < g.fest.length; o++) if (g.fest[o]) { const x = o % b, [p, q] = lage(x, (o - x) / b); if (p < ab || q < r.q - H * 0.1 || q > r.q + H * 0.8) continue; von = Math.min(von, p); bis = Math.max(bis, p); oben = Math.max(oben, q - r.q); } if (von < Infinity && von < umfeld.rechts * sx + H * 0.15) fremdes = { von, bis, dran: von - z.p2 * sx < r.groesse * r.th * 0.27 && oben > r.groesse * 0.3 }; }
    if (stk && stk.nr) { r.p = z.woerter[0].p1 * sx; r.links = 0; }
    if (umfeld.nurSchrift) return Object.assign(r, { z, sx, sy, buendig: umfeld.buendig, farbe: probe.farbe, geteilt: stk && stk.text !== z.text });
    // Nur die geänderten Wörter ersetzen; was davor steht, bleibt der Scan – dahinter auch, wenn das Neue in die Lücke passt
    const F = K().ttfLesen(await U.schrift(r.st)), breite = (t) => [...t].reduce((s, u) => s + F.breite(F.gid(u.codePointAt(0))), 0) * r.groesse * r.th, nw = neu.split(/ +/).filter(Boolean), aw = z.woerter, alles = !!umfeld.stil && nw.join(' ') === aw.map((q) => q.text).join(' '); let v = 0, hi = 0; while (!alles && v < nw.length && v < aw.length && nw[v] === aw[v].text) v++; while (!alles && hi < nw.length - v && hi < aw.length - v && nw[nw.length - 1 - hi] === aw[aw.length - 1 - hi].text) hi++;
    let euro = {}; const nichtGelesen = () => { if ((rest.links && v === 0) || (rest.rechts && hi === 0)) throw Object.assign(new Error('Neben der Zeile steht ein nicht gelesenes Zeichen'), { ungelesen: true, wort: rest.rechts && hi === 0 ? aw[aw.length - 1].text : aw[0].text }); }; if (nw.join(' ') !== aw.map((q) => q.text).join(' ')) { nichtGelesen(); euro = await zifferFrei(U, z, v, hi, bild, x0, y0, b, h, lage, sx, H, r); }
    if (fremdes && fremdes.bis - fremdes.von < H * 1.3 && /^(€|EUR|Euro|%|°|\$|£|CHF)$/i.test(nw[nw.length - 1] || '') && !/(€|EUR|Euro|%|°|\$|£|CHF)$/i.test(z.text)) { z = Object.assign({}, z, { p2: fremdes.bis / sx, mitZeichen: true }); fremdes = null; hi = 0; }
    const lueck = r.groesse * r.th * 0.27, vorn = (u) => (u && F.gid(u.codePointAt(0)) && !alt('ohneVorn') ? F.vorn(F.gid(u.codePointAt(0))) * r.groesse * r.th : 0); let start, p1, p2, text; const bau = () => { text = nw.slice(v, nw.length - hi).join(' '); start = v < aw.length ? aw[v].p1 * sx - (v && !aw[v].echt ? vorn(text[0]) : 0) : aw[aw.length - 1].p2 * sx + lueck; p1 = v < aw.length ? (v ? (aw[v - 1].p2 + aw[v].p1) / 2 * sx : z.p1 * sx - H * 0.25) : start; p2 = hi ? (aw[aw.length - hi - 1].p2 + aw[aw.length - hi].p1) / 2 * sx : Math.min(z.p2 * sx + H * 0.3, fremdes ? Math.max(z.p2 * sx + 1, (z.p2 * sx + fremdes.von) / 2) : Infinity); }; bau();
    // Rechtsbündige Spalte (Beträge): der neue Text endet, wo der alte endete, und wächst nach links
    const rechtsB = umfeld.buendig === 'rechts' && v === 0 && !z.fest && aw.length > hi, altBis = rechtsB ? (z.mitZeichen ? z.p2 : aw[aw.length - hi - 1].p2) * sx : 0, nachLinks = () => { if (!rechtsB) return false; const s = altBis - breite(text) + (text ? hintenFrei(text) : 0); if (s < umfeld.links * sx) return false; start = s; return true; }, hintenFrei = (t) => { const u = t[t.length - 1], g = F.gid(u.codePointAt(0)); return g ? Math.max(0, F.breite(g) - F.vorn(g) - F.weit(g)) * r.groesse * r.th : 0; };
    if (!nachLinks() && hi) { const raum = (aw[aw.length - hi].p1 * sx - lueck * 0.7) - start, w = breite(text), altEnde = aw.length - hi - 1 >= v ? aw[aw.length - hi - 1].p2 * sx - start : 0; if (w > raum * 1.04 || (altEnde && w < altEnde - r.groesse * 0.45)) { hi = 0; nichtGelesen(); euro = await zifferFrei(U, z, v, hi, bild, x0, y0, b, h, lage, sx, H, r); bau(); nachLinks(); } }
    const grenze = hi ? aw[aw.length - hi].p1 * sx - lueck * 0.6 : Math.min(umfeld.rechts * sx, fremdes ? fremdes.von - lueck * 0.6 : Infinity), w = breite(text); let th = 1, gr = r.groesse; const raum = grenze - start; if (text && w > raum) { if (!hi && fremdes && fremdes.dran && euro.rechts === undefined && !alt('restEgal')) throw Object.assign(new Error('Neben der Zeile steht ein nicht gelesenes Zeichen'), { ungelesen: true, wort: aw[aw.length - 1].text }); const f = raum / w; th = Math.max(0.8, f); gr *= f / th; if (f / th < 0.75 || (f < 0.97 && !umfeld.eng)) throw K().zuLang(th, f / th); }
    const fehlt = [...text].filter((u) => u !== ' ' && !F.gid(u.codePointAt(0))); if (fehlt.length) throw Object.assign(new Error('Zeichen'), { zeichen: [...new Set(fehlt)] });
    let farbe = probe.farbe; if (v < aw.length || !aw.length) { const g = B().zeileLeeren(px, lage, p1, p2, r.q, alt('scanZuFlach') ? H * 0.7 : r.w ? r.groesse : H); if (g.anzahl) farbe = g.farbe; if (!z.fest && !umfeld.fremd && !alt('restEgal') && g.anzahl) uebrig(px, lage, g, b, r, H, v === 0 && aw[0].text, hi === 0 && aw[aw.length - 1].text, euro); if (alt('scanNurDecken')) { /* Gegenprobe: Bild bleibt */ } else bild.schreiben(x0, y0, b, h, px.d, g.maske); }
    const erst = v < aw.length && !v && start === aw[0].p1 * sx ? (z.fest ? r.start : r.p + r.links) : start, ort = [erst / sx, r.q / sy], satz = { text, x: ort[0] * z.ux - ort[1] * z.uy, y: ort[0] * z.uy + ort[1] * z.ux, ux: z.ux, uy: z.uy, groesse: gr / sy, th: th * r.th, farbe, stil: r.st };
    DIAG.neigung = w0 * 180 / Math.PI;
    const mitteAlt = (k) => (woAlt[k - 1].p2 + woAlt[k].p1) / 2, bAlt = v < woAlt.length ? { p1: v ? mitteAlt(v) : woAlt[0].p1 - z.hoehe * 0.25, p2: hi ? mitteAlt(woAlt.length - hi) : woAlt[woAlt.length - 1].p2 + z.hoehe * 0.3 } : { p1: woAlt[woAlt.length - 1].p2 + z.hoehe * 0.27, p2: woAlt[woAlt.length - 1].p2 + z.hoehe * 0.3 };
    // Fremde Textschicht einer zusammengesetzten Zeile: nur ihre eigenen, geänderten Wörter gehen heraus (die eingesetzten liegen dort nicht)
    if (z.fest && umfeld.fremd) { const g = woAlt.slice(v, woAlt.length - hi).filter((q) => !q.echt); if (g.length) Object.assign(bAlt, { p1: g[0].p1 + z.hoehe * 0.05, p2: g[g.length - 1].p2 - z.hoehe * 0.05 }); else Object.assign(bAlt, { p1: 1, p2: -1 }); }
    return { z, satz, bereichAlt: bAlt, bereich: { p1: p1 / sx, p2: p2 / sx }, ende: (start + w * th) / sx, anfang: Math.min(z.p1, start / sx), schrift: r, v, hi, luft: 18 / sx };
  }
  /* Bereich der geneigten Zeile zurück auf die Achse der Erkennung (dort liegen ihre unsichtbaren Wörter) */
  const bereichAlt = (z, r) => r.bereichAlt;
  function umfeldVon(a) { const r = a, z = a.z, lang = r.zeilen.filter((q) => q.art === z.art && q !== z && !q.fest && Math.abs(q.ux - z.ux) < 0.03 && q.p2 - q.p1 > z.p2 - z.p1).sort((q, w) => w.p2 - w.p1 - q.p2 + q.p1)[0] || null, // kurze Zeile: Neigung an der längsten der Seite messen
       muster = r.zeilen.filter((q) => q.art === z.art && q !== z && !q.fest && q.text.length >= 20 && q.text.length <= 90 && Math.abs(q.ux - z.ux) < 0.03).sort((q, w) => w.text.length - q.text.length)[0] || null, reihe = r.zeilen.filter((q) => q.art === z.art && q !== z && !q.fest && q.text.length >= 6 && Math.abs(q.ux - z.ux) < 0.03 && Math.abs(q.q - z.q) < z.hoehe * 0.5).sort((q, w) => w.text.length - q.text.length)[0] || null,
       seite = a.seite; let rechts = Infinity, linksFrei = -Infinity, li = 0, re = 0, rand = z.p2; for (const q of r.zeilen) { if (q === z || Math.abs(q.ux - z.ux) > 0.03) continue; rand = Math.max(rand, q.p2); if (Math.abs(q.q - z.q) < z.hoehe * 0.7 && q.p1 > z.p2) rechts = Math.min(rechts, q.p1 - z.hoehe * 0.4); if (Math.abs(q.q - z.q) < z.hoehe * 0.7 && q.p2 < z.p1) linksFrei = Math.max(linksFrei, q.p2 + z.hoehe * 0.4); if (Math.abs(q.q - z.q) > z.hoehe * 0.7) { const l = Math.abs(q.p1 - z.p1) < z.hoehe * 0.25, r = Math.abs(q.p2 - z.p2) < z.hoehe * 0.3; if (l && !r) li++; else if (r && !l) re++; } } const e = [[0, 0], [seite.w, 0], [0, seite.h], [seite.w, seite.h]].map((q) => K().punkt(inv(seite.t), ...q)).map((q) => q[0] * z.ux + q[1] * z.uy); const buendig = re && re >= li && z.p1 > (Math.min(...e) + Math.max(...e)) / 2 && !alt('immerLinks') ? 'rechts' : 'links'; linksFrei = Math.max(linksFrei, Math.min(...e) + 14); return { rechts: Math.min(rechts, Math.max(rand, Math.max(...e) - 28)), lang, muster, reihe, bytes: a.bytes, links: linksFrei, buendig, eng: a.eng, stil: a.stil, nurSchrift: a.nurSchrift, fremd: !a.gelesen && z.art === 'scan' }; }
  function bildUnter(A, z) {
    const mx = (z.p1 + z.p2) / 2, my = z.q + z.hoehe * 0.3, x = mx * z.ux - my * z.uy, y = mx * z.uy + my * z.ux, treffer = A.bilder.filter((b) => { const d = b.ctm[0] * b.ctm[3] - b.ctm[1] * b.ctm[2]; if (!d) return false; const q = K().punkt(inv(b.ctm), x, y); return q[0] >= 0 && q[0] <= 1 && q[1] >= 0 && q[1] <= 1; });
    if (!treffer.length) throw K().unsicher('kein Bild unter der Zeile'); const b = treffer[treffer.length - 1], bild = b.obj && B().oeffnen(A.dok, b.obj);
    // Scan in Streifen: reicht die Zeile in ein zweites Bild, bliebe dort die Hälfte der alten Schrift stehen
    if ([z.q - z.hoehe * 0.15, z.q + z.hoehe * 0.7].some((q) => [z.p1, z.p2].some((p) => { const e = [p * z.ux - q * z.uy, p * z.uy + q * z.ux], in_ = (c) => { const u = K().punkt(inv(c.ctm), ...e); return u[0] >= -1e-3 && u[0] <= 1.001 && u[1] >= -1e-3 && u[1] <= 1.001; }; return !in_(b) && A.bilder.some((c) => c !== b && in_(c)); }))) throw K().unsicher('Zeile liegt auf zwei Bildern'); if (!bild) throw K().unsicher('Bildart nicht einzeln änderbar');
    return { b, bild, zuBild: K().mal(inv(b.ctm), [bild.b, 0, 0, -bild.h, 0, bild.h]) };
  }
  async function rechnenScan(a, neu, U) {
    const A = await seiteVon(a.i, a.bytes), z = a.z, { b, bild, zuBild } = bildUnter(A, z), r = await zeileImBild(U, bild, zuBild, z, neu, umfeldVon(a));
    await K().aufScan(A, Object.assign({}, z, bereichAlt(z, r), z.fest && !alt('eigenesBleibt') ? { eigenWeg: [r.bereich.p1, r.bereich.p2] } : {}), new Map([[b, bild.objekt()]]), r.satz, U.schrift);
    const hinweise = neben(A.dok, a.z.text, neu), bytes = await A.dok.save(); await pruefen(U, a, bytes, r.satz.text, Object.assign({}, r.z, { text: '' }), r.ende, r.anfang, r.luft); DIAG.letzterScan = { schrift: datei(r.schrift.st), guete: r.schrift.w, v: r.v, hi: r.hi, groesse: r.satz.groesse, farbe: r.satz.farbe };
    return { bytes, art: 'scan', scan: r, hinweise };
  }
  /* Notweg: Seite zeichnen, Zeile im Bild ersetzen, Seiteninhalt durch das Bild ersetzen; der übrige Text bleibt unsichtbar darüber. */
  async function rechnenBild(a, neu, U) {
    const seite = a.seite, mass = Math.min(200 / 72, 3400 / Math.max(seite.w, seite.h)), g = await U.zeichnen(a.bytes, a.i, mass), c = g.c, x = c.getContext('2d'), z = a.z.woerter ? a.z : Object.assign({}, a.z, { woerter: a.z.text.split(/ +/).map((t, k, l) => { const n = a.z.text.length, v = l.slice(0, k).join(' ').length + (k ? 1 : 0); return { text: t, p1: a.z.p1 + (a.z.p2 - a.z.p1) * v / n, p2: a.z.p1 + (a.z.p2 - a.z.p1) * (v + t.length) / n }; }) });
    const bild = { b: c.width, h: c.height, lesen(px, py, b, h) { const d = x.getImageData(px, py, b, h).data, r = new Float32Array(b * h * 3); for (let i = 0; i < b * h; i++) for (let k = 0; k < 3; k++) r[i * 3 + k] = d[i * 4 + k]; return r; }, schreiben(px, py, b, h, rgb, m) { const d = x.getImageData(px, py, b, h); for (let i = 0; i < b * h; i++) if (m[i]) for (let k = 0; k < 3; k++) d.data[i * 4 + k] = rgb[i * 3 + k]; x.putImageData(d, px, py); } };
    const t = seite.t.map((v) => v * mass), r = await zeileImBild(U, bild, t, z, neu, umfeldVon(a)); const jpg = await U.jpeg(c, 0.92);
    /* Der Suchtext der Seite bleibt vollständig: Stücke aus mehreren Wörtern erst zerlegen, von dieser Zeile fällt nur das Ersetzte weg */
    const zerlegt = alt('stueckWeg') ? a.woerter : a.woerter.flatMap((it) => { const t = String(it[0]), ws = [...t.matchAll(/\S+/g)]; return ws.length < 2 ? [it] : ws.map((w) => [w[0], it[1] + it[3] * w.index / t.length, it[2], it[3] * w[0].length / t.length, it[4]]); });
    const M = inv(seite.t), items = zerlegt.filter((it) => !imBereich(it, seite, z, alt('stueckWeg') ? bereichAlt(z, r) : { p1: z.p1 - 0.5, p2: z.p2 + 0.5 })), rest = alt('stueckWeg') ? [] : z.woerter.filter((w, k) => k < r.v || k >= z.woerter.length - r.hi).map((w) => ({ text: w.text, x: w.p1 * z.ux - z.q * z.uy, y: w.p1 * z.uy + z.q * z.ux, ux: z.ux, uy: z.uy, breite: Math.max(1, w.p2 - w.p1), groesse: z.hoehe * 0.9 })), dok = await laden(a.bytes), dreh = ((dok.getPage(a.i).getRotation().angle % 360) + 360) % 360;
    const uns = items.map((it) => { const p = K().punkt(M, it[1] / 100 * seite.w, (it[2] + it[4] * 0.8) / 100 * seite.h), q = K().punkt(M, (it[1] + it[3]) / 100 * seite.w, (it[2] + it[4] * 0.8) / 100 * seite.h), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return { text: String(it[0]), x: p[0], y: p[1], ux: (q[0] - p[0]) / l, uy: (q[1] - p[1]) / l, breite: l, groesse: it[4] / 100 * seite.h * 0.9 }; });
    await K().alsBild(dok, a.i, dreh ? await gedreht(U, c, dreh) : jpg, uns.concat(rest), r.satz, U.schrift); const hinweise = neben(dok, a.z.text, neu); return { bytes: await dok.save(), art: 'bild', scan: r, hinweise };
  }
  async function gedreht(U, c, w) { const quer = w % 180, n = U.leinwand(quer ? c.height : c.width, quer ? c.width : c.height); const x = n.getContext('2d'); x.translate(n.width / 2, n.height / 2); x.rotate(-w * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2); return U.jpeg(n, 0.92); }
  function imBereich(it, seite, z, b) { const p = K().punkt(inv(seite.t), (it[1] + it[3] / 2) / 100 * seite.w, (it[2] + it[4] * 0.55) / 100 * seite.h), u = p[0] * z.ux + p[1] * z.uy, q = -p[0] * z.uy + p[1] * z.ux; return u > b.p1 - 0.5 && u < b.p2 + 0.5 && q > z.q - z.hoehe * 0.35 && q < z.q + z.hoehe; }
  const textStuecke = (g) => g.items.filter((t) => t.str && t.str.trim()).map((t) => { const vp = g.vp, a = vp.transform, b = t.transform, tr = [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]], fh = Math.hypot(tr[2], tr[3]) || Math.abs(t.height) || 8; return [t.str, runden(tr[4] / vp.width * 100), runden((tr[5] - fh) / vp.height * 100), runden(Math.max(0.3, t.width * vp.scale / vp.width * 100)), runden(fh * 1.2 / vp.height * 100)]; });

  /* ---------- Schnittstelle ---------- */
  async function sha(bytes) { const s = W.crypto && W.crypto.subtle; if (!s) return ''; return [...new Uint8Array(await s.digest('SHA-256', bytes))].map((x) => x.toString(16).padStart(2, '0')).join(''); }
  /** Maße der angezeigten Seite wie pdf.js (scale 1): { w, h, t } – t rechnet PDF-Punkte in Punkte der angezeigten Seite um. */
  async function seiteMass(bytes, i) {
    const p = (await laden(bytes)).getPage(i), c = p.getCropBox(), m = p.getMediaBox(), x0 = Math.max(c.x, m.x), y0 = Math.max(c.y, m.y), x1 = Math.min(c.x + c.width, m.x + m.width), y1 = Math.min(c.y + c.height, m.y + m.height), r = ((p.getRotation().angle % 360) + 360) % 360, b = x1 - x0, h = y1 - y0;
    return r === 90 ? { w: h, h: b, t: [0, 1, 1, 0, -y0, -x0] } : r === 180 ? { w: b, h, t: [-1, 0, 0, 1, x1, -y0] } : r === 270 ? { w: h, h: b, t: [0, -1, -1, 0, y1, x1] } : { w: b, h, t: [1, 0, 0, -1, -x0, y1] };
  }
  /** Wörter einer Seite aus ihrer Textschicht, in derselben Form wie die der Texterkennung. */
  const woerterVon = async (bytes, i, U) => textStuecke(await U.zeichnen(bytes, i, 0));
  const unterschrieben = (bytes) => enthaelt(bytes, '/ByteRange');
  /** Lage einer Zeile in % der angezeigten Seite und Drehwinkel – zum Umranden. */
  function lage(z, seite) { const e = (z.ecken || eckenVon(z)).map((p) => K().punkt(seite.t, p[0], p[1])), l = Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]), h = Math.hypot(e[3][0] - e[0][0], e[3][1] - e[0][1]);
    return { x: e[3][0] / seite.w * 100, y: e[3][1] / seite.h * 100, b: l / seite.w * 100, h: h / seite.h * 100, winkel: Math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]) * 180 / Math.PI }; }
  async function zeilen({ bytes, seite: i, mass, woerter = [], gelesen = false }) { const seite = mass || await seiteMass(bytes, i), r = await zeilenVon(bytes, i, seite, woerter, gelesen); for (const z of r.zeilen) z.lage = lage(z, seite); r.mass = seite; return r; }
  const stilVon = (s) => (s ? { familie: ['serif', 'mono', 'calibri', 'verdana'].includes(s.familie) ? s.familie : 'sans', fett: !!s.fett, kursiv: !!s.kursiv } : null);
  const auftrag = async (o) => { const seite = o.mass || await seiteMass(o.bytes, o.seite), r = o.zeilen ? { zeilen: o.zeilen } : await zeilenVon(o.bytes, o.seite, seite, o.woerter || [], o.gelesen); return { bytes: o.bytes, i: o.seite, z: o.zeile, seite, woerter: o.woerter || [], gelesen: !!o.gelesen, zeilen: r.zeilen, eng: !!o.eng, stil: stilVon(o.stil) }; };
  const sauber = (t) => String(t).normalize('NFC').replace(/[\r\n\t]+/g, ' ').replace(/\s+$/, '');
  async function ergebnis(a, bytes, art, mehr) { return Object.assign({ bytes, seite: a.i, art, vorher: await sha(a.bytes), nachher: await sha(bytes) }, mehr); }
  /** Sichtbaren Text ändern. o: { bytes, seite (ab 0), zeile (aus zeilen()), neu, mass?, woerter?, gelesen?, zeilen?, eng?, alsBild?, stil? } · U: Umgebung.
   *  stil: { familie, fett, kursiv } von Hand gewählt, für das Geänderte; bei gleichem Text für die ganze Zeile.
   *  eng: enger/kleiner setzen erlaubt (sonst Fehler { zuLang, moeglich }). alsBild: Notweg, nur nach Rückfrage bei der Person.
   *  → { bytes, vorher, nachher (SHA-256), seite, art: 'text'|'scan'|'bild', woerter (neue Wörter dieser Seite), info, verloren: [] }
   *  Fehler tragen: .zuLang, .zeichen (fehlen in jeder Schrift), .unsicher (Grund: dann den Notweg anbieten), oder „encrypt“ (geschützt). */
  async function aendern(o, U) {
    const a = await auftrag(o), neu = sauber(o.neu); if (neu === a.z.text && !a.stil) return ergebnis(a, a.bytes, a.z.art, { gleich: true, woerter: a.woerter, verloren: [] });
    if (!o.alsBild && a.z.art === 'bild') throw K().unsicher(o.grund || 'Seite nicht lesbar');
    const e = o.alsBild ? await rechnenBild(a, neu, U) : a.z.art === 'scan' ? await rechnenScan(a, neu, U) : await rechnenText(a, neu, U);
    let woerter = a.woerter; if (e.art === 'text' || !a.gelesen) woerter = U.zeichnen ? textStuecke(await U.zeichnen(e.bytes, a.i, 0)) : null; else woerter = woerterNeu(a, e);
    return ergebnis(a, e.bytes, e.art, { woerter, info: e.info || null, scan: e.scan || null, verloren: e.art === 'bild' ? ['schaerfe', 'groesse'] : [], hinweise: e.hinweise || (e.info && e.info.hinweise) || [] });
  }
  /** Schrift einer Zeile: { familie: 'sans'|'serif'|'mono'|'calibri', fett, kursiv, groesse (PDF-Punkt), geraten }. Bei echtem Text aus der Datei, am Scan
   *  aus den Schriftpunkten geraten (braucht `leinwand` und `gesicht`). null, wenn es sich nicht sagen lässt. */
  async function schriftErkennen(o, U) {
    const a = await auftrag(o), z = a.z; /* setzen: so steht die Zeile auf der Seite – Anfang der Grundlinie (x, y in % der angezeigten Seite), `laenge` (Vorschub der ganzen Zeile) und davon
       `buchstaben` (ohne Leerzeichen) in Punkt, Winkel, `buendig` (woran sie beim Ändern hängt). Damit zeigt die App beim Schreiben, was danach dasteht. */
    const setzen = (y, p, q, laenge, buchstaben, buendig) => { const m = (d) => K().punkt(a.seite.t, (p + d) * y.ux - q * y.uy, (p + d) * y.uy + q * y.ux), o = m(0), r = m(1); return { x: o[0] / a.seite.w * 100, y: o[1] / a.seite.h * 100, laenge, buchstaben, winkel: Math.atan2(r[1] - o[1], r[0] - o[0]) * 180 / Math.PI, buendig }; };
    if (z.art === 'text') { let buendig = 'links'; try { const A = await seiteVon(a.i, a.bytes), alle = K().zeilen(A), y = alle.find(gleicheZeile(z)); if (y) buendig = K().grenzen(A, y, alle).lage; } catch { /* links */ }
      return Object.assign(stilVon(z.schrift || {}), { groesse: z.hoehe, geraten: false, setzen: setzen(z, z.p1, z.q, z.p2 - z.p1, z.zeichen.reduce((s, c) => s + (c.g && c.u.trim() ? c.g.p2 - c.g.p : 0), 0), buendig) }); } if (z.art !== 'scan' || !U || !U.gesicht) return null;
    try { const A = await seiteVon(a.i, a.bytes), { bild, zuBild } = bildUnter(A, z), r = await zeileImBild(U, bild, zuBild, z, z.text, umfeldVon(Object.assign(a, { nurSchrift: true, stil: null }))); if (!r.w) return null; const F = K().ttfLesen(await U.schrift(r.st)), vor = (t) => [...t].reduce((s, u) => s + F.breite(F.gid(u.codePointAt(0))), 0) * r.groesse * r.th / r.sx, start = (z.fest ? r.start : r.p + r.links) / r.sx, lang = z.fest || r.geteilt ? Math.max(...r.z.woerter.map((w) => w.p2)) - start : vor(z.text), leer = r.geteilt ? lang - vor(z.text.replace(/\s/g, '')) : z.fest ? lang * vor(z.text.replace(/\S/g, '')) / vor(z.text) : vor(z.text.replace(/\S/g, ''));
      return Object.assign(stilVon(r.st), { groesse: r.groesse / r.sy, geraten: true, farbe: r.farbe, setzen: setzen(r.z, start, r.q / r.sy, lang, lang - leer, r.buendig) }); } catch (e) { if (/encrypt/i.test(e.message)) throw e; return null; }
  }
  /** Wörter der Texterkennung nach einer Änderung im Scan. */
  function woerterNeu(a, e) {
    const seite = a.seite, weg = a.woerter.map((it) => imBereich(it, seite, a.z, bereichAlt(a.z, e.scan))), items = a.woerter.filter((it, k) => !weg[k]), t = e.scan.satz, neu = [];
    if (t.text) { const q = K().punkt(seite.t, t.x, t.y), h = t.groesse / seite.h * 100, lang = e.scan.ende - (t.x * t.ux + t.y * t.uy), b = lang / seite.w * 100, q2 = K().punkt(seite.t, t.x + lang * t.ux, t.y + lang * t.uy), steig = alt('woerterFlach') ? 0 : (q2[1] - q[1]) / seite.h * 100; let x = q[0] / seite.w * 100, n = 0; for (const w of t.text.split(' ')) { const an = t.text.length + 0.3, bw = b * (w.length + 0.3) / an; neu.push([w, runden(x), runden(q[1] / seite.h * 100 - h * 0.8 + steig * (n + w.length / 2) / an), runden(bw), runden(h)]); x += b * (w.length + 1) / an; n += w.length + 1; } }
    // an die Stelle der alten Wörter, nicht ans Ende der Seite: Suche und Vorlesen lesen der Reihe nach
    const erst = weg.indexOf(true), letzt = a.z.woerter[a.z.woerter.length - 1], nach = letzt && letzt.roh ? items.indexOf(letzt.roh) + 1 : 0; items.splice(erst >= 0 && !alt('woerterHinten') ? erst : nach && !alt('woerterHinten') ? nach : items.length, 0, ...neu);
    return items;
  }
  /** Nur die Textschicht berichtigen (Verleser der Texterkennung): das Bild bleibt, der unsichtbare Text und die Wörter ändern sich. Steckt in der
   *  Datei keine Textschicht (nur `woerter`), bleiben die Bytes gleich. Für echten, sichtbaren Text: Fehler .unsicher. */
  async function berichtigen(o, U) {
    const a = await auftrag(o), z = a.z, neu = sauber(o.neu); if (z.art === 'text') throw K().unsicher('sichtbarer Text, keine Textschicht');
    const nw = neu.split(/ +/).filter(Boolean), aw = z.woerter || []; let v = 0, hi = 0; while (v < nw.length && v < aw.length && nw[v] === aw[v].text) v++; while (hi < nw.length - v && hi < aw.length - v && nw[nw.length - 1 - hi] === aw[aw.length - 1 - hi].text) hi++;
    const weg = aw.slice(v, aw.length - hi), text = nw.slice(v, nw.length - hi).join(' '); if (!weg.length && !text) return ergebnis(a, a.bytes, 'textschicht', { gleich: true, woerter: a.woerter }); if (weg.some((q) => q.echt)) throw K().unsicher('sichtbarer Text, keine Textschicht');
    const p1 = weg.length ? weg[0].p1 : v ? aw[v - 1].p2 + z.hoehe * 0.25 : z.p1, p2 = weg.length ? weg[weg.length - 1].p2 : Math.max(p1 + z.hoehe * 0.4 * text.length, hi ? aw[aw.length - hi].p1 - z.hoehe * 0.1 : 0), bereich = weg.length ? { p1: p1 - 0.2, p2: p2 + 0.2 } : { p1, p2: p1 };
    let bytes = a.bytes, geschichtet = false; const A = await seiteVon(a.i, a.bytes).catch((e) => { if (/encrypt/i.test(e.message)) throw e; return null; });
    if (A && A.laeufe.some((l) => l.glyphen.some((g) => !K().sichtbar(g)))) {
      const F = K().ttfLesen(await U.schrift({ familie: 'sans' })), groesse = z.hoehe * 0.9, w = [...text].reduce((s, u) => s + F.breite(F.gid(u.codePointAt(0))), 0) * groesse || 1; geschichtet = true;
      await K().aufScan(A, Object.assign({}, z, bereich), new Map(), { text, x: p1 * z.ux - z.q * z.uy, y: p1 * z.uy + z.q * z.ux, ux: z.ux, uy: z.uy, groesse, th: Math.max(0.1, Math.min(3, (p2 - p1) / w)), farbe: [0, 0, 0], stil: { familie: 'sans' }, unsichtbar: true }, U.schrift);
      bytes = await A.dok.save(); if (U.zeichnen && !alt('ohnePruefung')) await pruefen(U, Object.assign({}, a, { ganz: true, schicht: true }), bytes, '', Object.assign({}, z, { text: '' }), p1, p1);
    }
    const s = a.seite, items = a.gelesen ? a.woerter.filter((it) => !weg.some((x) => x.roh && String(x.roh) === String(it))) : a.woerter.slice();
    if (a.gelesen && text) { const q = K().punkt(s.t, p1 * z.ux - z.q * z.uy, p1 * z.uy + z.q * z.ux), h = z.hoehe / s.h * 100, b = (p2 - p1) / s.w * 100; let x = q[0] / s.w * 100; for (const wort of text.split(' ')) { items.push([wort, runden(x), runden(q[1] / s.h * 100 - h * 0.82), runden(b * wort.length / text.length), runden(h)]); x += b * (wort.length + 1) / text.length; } }
    return ergebnis(a, bytes, 'textschicht', { woerter: a.gelesen ? items : U.zeichnen && geschichtet ? textStuecke(await U.zeichnen(bytes, a.i, 0)) : a.woerter, geschichtet });
  }
  /* Ohne Zeichnen (Node, Worker ohne Leinwand) prüft der Kern nur den Text: alter weg, neuer da. */
  async function textPruefen(a, bytes, neu, z) { const t = eng(K().zeilen(await seiteVon(a.i, bytes), { auchUnsichtbar: true }).map((q) => q.text).join('')), v = eng(K().zeilen(await seiteVon(a.i, a.bytes), { auchUnsichtbar: true }).map((q) => q.text).join('')), w = eng(neu), o = eng(z.text); if (w && !t.includes(w)) throw K().unsicher('neuer Text nicht lesbar'); if (o && !w.includes(o) && zaehl(v, o) && zaehl(t, o) >= zaehl(v, o)) throw K().unsicher('alter Text noch da'); return true; }

  W.WFPTextAendern = { FASSUNG: 3, zeilen, aendern, berichtigen, schriftErkennen, unterschrieben, woerterVon, seiteMass, lage, sha, schriftDatei: datei, diag: DIAG };
})(typeof window !== 'undefined' ? window : globalThis);

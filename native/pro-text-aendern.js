/* „Text ändern“ in der Dokumentansicht (WPP-B4 für Klaus über HS-WPP, 22.12.2026; Klaus: Zeile antippen, wird zu bearbeitbarem Text in
 * möglichst gleicher Schrift, der alte Text verschwindet). Rechnung: pro-text-kern.js (Textoperatoren) und pro-text-bild.js (Scans).
 *
 *   • Werkzeug an: jede Zeile ist zart umrandet. Tipp → schreiben an Ort und Stelle, ✓ / ×, Enter / Esc. Leer = Zeile löschen.
 *   • Geändert wird die Datei selbst (Bytes), abgelegt über WPPDokument.bytesAblegen (Dateifolge, nur das Dokument vom Anfang). Vor dem
 *     Ablegen wird geprüft: alter Text weg, neuer da, außerhalb der Stelle kein Bildpunkt anders – sonst wird nichts abgelegt.
 *   • Die Datei vor der ersten Textänderung bleibt als „‹id›~vorText“ liegen („Original zurück“); jeder Schritt hat „Rückgängig“.
 *   • Geht eine Zeile so nicht, fragt die App und baut NUR diese Seite als Bild neu auf (und sagt, was dabei verloren geht).
 */
(function () {
  'use strict';
  if (window.WPPText) return;
  const VOR = '~vorText', $ = (id) => document.getElementById(id), K = () => window.WFPTextKern, B = () => window.WFPTextBild, S = () => window.__wfpdf && window.__wfpdf.S, DB = () => window.WFP.DB, D = () => window.WPPDokument;
  const alt = (k) => !!(window.__textAlt && window.__textAlt[k]); // nur Gegenprobe
  const TX = {
    hinweis: ['Zeile antippen und schreiben.', 'Tap a line and type.', 'Нажмите на строку и пишите.', 'انقر على سطر واكتب.'],
    fertig: ['Fertig', 'Done', 'Готово', 'تم'], original: ['Original zurück …', 'Restore original …', 'Вернуть оригинал …', 'استعادة الأصل …'], rueck: ['Rückgängig', 'Undo', 'Отменить', 'تراجع'],
    ok: ['Übernehmen', 'Apply', 'Применить', 'تطبيق'], weg: ['Verwerfen', 'Discard', 'Отбросить', 'تجاهل'], zeile: ['Zeile ändern: ', 'Edit line: ', 'Изменить строку: ', 'تعديل السطر: '], feld: ['Neuer Text', 'New text', 'Новый текст', 'النص الجديد'],
    geaendert: ['Text geändert', 'Text changed', 'Текст изменён', 'تم تغيير النص'], geloescht: ['Zeile gelöscht', 'Line deleted', 'Строка удалена', 'تم حذف السطر'], zurueck: ['Textänderung zurückgenommen.', 'Text change undone.', 'Изменение текста отменено.', 'تم التراجع عن تغيير النص.'],
    seitdem: ['Seitdem wurde etwas anderes geändert.', 'Something else has changed since.', 'С тех пор изменилось что-то ещё.', 'تغيّر شيء آخر منذ ذلك الحين.'],
    laeuft: ['Text wird geändert …', 'Changing text …', 'Изменяю текст …', 'جارٍ تغيير النص …'], keine: ['Auf dieser Seite ist kein lesbarer Text.', 'There is no readable text on this page.', 'На этой странице нет читаемого текста.', 'لا يوجد نص مقروء في هذه الصفحة.'],
    zuLang: ['Der Text ist zu lang für diese Stelle. Bitte kürzen.', 'The text is too long for this spot. Please shorten it.', 'Текст слишком длинный для этого места. Сократите его.', 'النص طويل جدًا لهذا الموضع. يرجى تقصيره.'], zeichen: ['Diese Zeichen gibt es in den Schriften der App nicht: ', 'The app’s fonts do not contain: ', 'В шрифтах приложения нет: ', 'خطوط التطبيق لا تحتوي على: '],
    verschluesselt: ['Diese PDF ist geschützt, ihr Text lässt sich nicht ändern.', 'This PDF is protected; its text cannot be changed.', 'Этот PDF защищён, текст изменить нельзя.', 'ملف PDF محمي ولا يمكن تغيير نصه.'], fehler: ['Der Text ließ sich nicht ändern. Es wurde nichts geändert.', 'The text could not be changed. Nothing was changed.', 'Не удалось изменить текст. Ничего не изменено.', 'تعذّر تغيير النص. لم يتغيّر شيء.'],
    bildTitel: ['Seite als Bild ändern?', 'Change page as an image?', 'Изменить страницу как изображение?', 'تعديل الصفحة كصورة؟'],
    bildText: ['Der Text dieser Seite lässt sich nicht einzeln herausnehmen. Die App kann Seite {0} als Bild neu aufbauen und den Text dort ersetzen. Die Seite bleibt durchsuchbar, wird aber beim Vergrößern unschärfer, und die Datei wird größer. Die anderen Seiten bleiben, wie sie sind. Das Original bleibt aufgehoben.', 'The text on this page cannot be removed on its own. The app can rebuild page {0} as an image and replace the text there. The page stays searchable but gets less sharp when zoomed, and the file gets larger. Other pages stay as they are. The original is kept.', 'Текст этой страницы нельзя удалить отдельно. Приложение может пересобрать страницу {0} как изображение и заменить текст там. Поиск останется, но при увеличении страница будет менее чёткой, а файл – больше. Остальные страницы не изменятся. Оригинал сохраняется.', 'لا يمكن إزالة نص هذه الصفحة منفردًا. يمكن للتطبيق إعادة بناء الصفحة {0} كصورة واستبدال النص فيها. تبقى قابلة للبحث لكنها تصبح أقل حدة عند التكبير ويكبر الملف. تبقى الصفحات الأخرى كما هي ويُحفظ الأصل.'],
    bildJa: ['Seite als Bild ändern', 'Change as image', 'Как изображение', 'تعديل كصورة'], abbrechen: ['Abbrechen', 'Cancel', 'Отмена', 'إلغاء'],
    sigTitel: ['Digital unterschrieben', 'Digitally signed', 'Подписано электронно', 'موقّع رقميًا'], sigText: ['Diese PDF trägt eine digitale Unterschrift. Wird der Text geändert, ist sie nicht mehr gültig.', 'This PDF carries a digital signature. Changing the text makes it invalid.', 'В этом PDF есть электронная подпись. После изменения текста она станет недействительной.', 'يحمل هذا الملف توقيعًا رقميًا، وسيصبح غير صالح عند تغيير النص.'], sigJa: ['Trotzdem ändern', 'Change anyway', 'Всё равно изменить', 'التغيير رغم ذلك'],
    origTitel: ['Original zurückholen?', 'Restore the original?', 'Вернуть оригинал?', 'استعادة الأصل؟'], origText: ['Alle Textänderungen in diesem Dokument werden zurückgenommen.', 'All text changes in this document will be undone.', 'Все изменения текста в этом документе будут отменены.', 'سيتم التراجع عن كل تغييرات النص في هذا المستند.'], origMehr: [' Auch Markierungen und Seitenänderungen von danach gehen dabei verloren.', ' Highlights and page changes made since then will be lost too.', ' Сделанные после этого выделения и изменения страниц тоже пропадут.', ' ستضيع أيضًا التمييزات وتغييرات الصفحات اللاحقة.'], origJa: ['Original zurückholen', 'Restore original', 'Вернуть оригинал', 'استعادة الأصل'], origDa: ['Das Original ist wieder da.', 'The original is back.', 'Оригинал восстановлен.', 'تمت استعادة الأصل.'], origFeld: ['Seiten haben sich seitdem geändert (Anzahl oder Reihenfolge). Das Original lässt sich hier nicht mehr zurückholen.', 'Pages have changed since (number or order). The original can no longer be restored here.', 'С тех пор изменились страницы (число или порядок). Оригинал здесь уже не вернуть.', 'تغيّرت الصفحات منذ ذلك الحين (العدد أو الترتيب). لا يمكن استعادة الأصل هنا.'],
  };
  const spr = () => { const i = { de: 0, en: 1, ru: 2, ar: 3 }[String(document.documentElement.lang || 'de').slice(0, 2)]; return i == null ? 1 : i; };
  const T = (k, ...w) => TX[k][spr()].replace(/\{(\d)\}/g, (m, n) => w[n]);
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const meldung = (t, r) => D().meldung(t, r), offen = (id) => { const s = S(); return !!s && !!s.doc && s.doc.id === id && $('sc-ed').classList.contains('on'); };

  /* ---------- Schriften ---------- */
  const basis = (() => { const s = document.currentScript && document.currentScript.src; return s ? new URL('schriften/', s).href : new URL('native/schriften/', location.href).href; })(), geladen = new Map(), gesichter = new Map();
  const datei = (st) => (st.familie === 'calibri' ? 'Carlito' : 'Liberation' + ({ serif: 'Serif', mono: 'Mono' }[st.familie] || 'Sans')) + '-' + (st.fett && st.kursiv ? 'BoldItalic' : st.fett ? 'Bold' : st.kursiv ? 'Italic' : 'Regular');
  function schriftBytes(st) { const n = datei(st); if (!geladen.has(n)) { const p = fetch(basis + n + '.ttf').then((r) => { if (!r.ok) throw new Error('Schrift ' + n); return r.arrayBuffer(); }).then((b) => new Uint8Array(b)); p.catch(() => geladen.delete(n)); geladen.set(n, p); } return geladen.get(n); }
  async function gesicht(st) { const n = datei(st), f = 'WPPT ' + n; if (!gesichter.has(n)) gesichter.set(n, schriftBytes(st).then((b) => new FontFace(f, b).load()).then((x) => { document.fonts.add(x); return f; })); return gesichter.get(n); }

  /* ---------- Zeilen einer Seite ---------- */
  let speicher = { bytes: null, seiten: new Map() };
  const inv = (t) => { const d = t[0] * t[3] - t[1] * t[2]; return [t[3] / d, -t[1] / d, -t[2] / d, t[0] / d, (t[2] * t[5] - t[3] * t[4]) / d, (t[1] * t[4] - t[0] * t[5]) / d]; };
  const laden = (b) => window.PDFLib.PDFDocument.load(b, { updateMetadata: false });
  async function seiteVon(i, bytes) { const dok = await laden(bytes); return K().seiteLesen(dok, i); }
  const recVon = async (id) => { try { return await DB().get('texte', id); } catch { return null; } };
  /* Wörter der Texterkennung ([text, x %, y %, b %, h %] der angezeigten Seite) zu Zeilen in PDF-Koordinaten. */
  function ocrZeilen(items, seite) {
    const W = seite.w, H = seite.h, w = items.filter((a) => String(a[0] || '').trim()).map((a) => ({ text: String(a[0]).trim(), x: a[1] / 100 * W, y: a[2] / 100 * H, b: a[3] / 100 * W, h: a[4] / 100 * H, roh: a })), reihen = [];
    for (const a of w.slice().sort((p, q) => p.y + p.h / 2 - q.y - q.h / 2)) { const m = a.y + a.h / 2; let r = null, best = 1e9; for (const x of reihen) { const d = Math.abs(x.m - m); if (d < Math.min(x.h, a.h) * 0.55 && d < best) { best = d; r = x; } } if (!r) { r = { m, h: a.h, w: [] }; reihen.push(r); } r.w.push(a); r.m = r.w.reduce((s, x) => s + x.y + x.h / 2, 0) / r.w.length; r.h = Math.max(r.h, a.h * 0.8); }
    const M = inv(seite.t), aus = []; const pt = (x, y) => K().punkt(M, x, y);
    for (const r of reihen) { r.w.sort((a, b) => a.x - b.x); let akt = null; for (const a of r.w) { if (!akt || a.x - (akt[akt.length - 1].x + akt[akt.length - 1].b) > r.h * 2) { akt = []; aus.push(akt); } akt.push(a); } }
    return aus.map((ws) => { const h = Math.max(...ws.map((a) => a.h)), x1 = ws[0].x, x2 = Math.max(...ws.map((a) => a.x + a.b)), unten = ws.map((a) => a.y + a.h).sort((a, b) => a - b)[ws.length >> 1], gl = unten - h * 0.18, a = pt(x1, gl), e = pt(x2, gl), o = pt(x1, gl - h), l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, ux = (e[0] - a[0]) / l, uy = (e[1] - a[1]) / l, hoehe = Math.hypot(o[0] - a[0], o[1] - a[1]), p = (q) => q[0] * ux + q[1] * uy;
      const woerter = ws.map((q) => ({ text: q.text, p1: p(pt(q.x, gl)), p2: p(pt(q.x + q.b, gl)), roh: q.roh }));
      return { text: ws.map((q) => q.text).join(' '), woerter, ux, uy, p1: p(a), p2: p(e), q: -a[0] * uy + a[1] * ux, hoehe }; });
  }
  const eckenVon = (z) => { const pk = (p, r) => [p * z.ux - r * z.uy, p * z.uy + r * z.ux]; return [pk(z.p1, z.q - z.hoehe * 0.24), pk(z.p2, z.q - z.hoehe * 0.24), pk(z.p2, z.q + z.hoehe * 0.86), pk(z.p1, z.q + z.hoehe * 0.86)]; };
  const deckt = (a, b) => { const am = [(a.p1 + a.p2) / 2, a.q + a.hoehe * 0.3], x = am[0] * a.ux - am[1] * a.uy, y = am[0] * a.uy + am[1] * a.ux, p = x * b.ux + y * b.uy, q = -x * b.uy + y * b.ux; return p > b.p1 - 1 && p < b.p2 + 1 && q > b.q - b.hoehe * 0.3 && q < b.q + b.hoehe; };
  async function zeilenVon(i) {
    const s = S(), id = s.doc.id, bytes = s.bytes, seite = s.doc.pages[i]; if (speicher.bytes !== bytes) speicher = { bytes, seiten: new Map() };
    const rec = await recVon(id), key = i + ':' + (rec && rec.seiten && rec.seiten[i] ? rec.seiten[i].length : -1); if (speicher.seiten.has(key)) return speicher.seiten.get(key);
    const arbeit = (async () => {
      let sicht = [], versteckt = [], grund = null;
      try { const A = await seiteVon(i, bytes); sicht = K().zeilen(A).map((z) => Object.assign(z, { art: z.unklar ? 'bild' : 'text' })); versteckt = K().zeilen(A, { auchUnsichtbar: true }).filter((z) => z.unsichtbar && !z.unklar); }
      catch (e) { if (/encrypt/i.test(e.message)) return { zu: true, zeilen: [] }; grund = e.unsicher || e.message; }
      const items = (rec && rec.seiten && rec.seiten[i]) || [], gelesen = !!(rec && rec.ocr && (rec.ocr.erkannt || []).includes(i)); let dazu = [];
      if (grund) dazu = ocrZeilen(items, seite).map((z) => Object.assign(z, { art: 'bild' }));
      else if (gelesen) dazu = ocrZeilen(items, seite).map((z) => Object.assign(z, { art: 'scan' }));
      else dazu = versteckt.map((z) => { const ws = []; let w = null; for (const c of z.zeichen) { if (!c.u.trim() || !c.g) { w = null; continue; } if (!w) { w = { text: '', p1: c.g.p, p2: c.g.p2 }; ws.push(w); } w.text += c.u; w.p2 = Math.max(w.p2, c.g.p2); } return Object.assign({}, z, { zeichen: undefined, woerter: ws, art: 'scan' }); });
      dazu = dazu.filter((z) => !sicht.some((q) => deckt(z, q) || deckt(q, z)));
      return { zeilen: sicht.concat(dazu).filter((z) => z.p2 - z.p1 > 1 && z.hoehe > 2), grund };
    })();
    speicher.seiten.set(key, arbeit); arbeit.catch(() => speicher.seiten.delete(key)); return arbeit;
  }

  /* ---------- Schicht über den Seiten ---------- */
  let an = false, akt = null, laeuft = false, beob = null, leiste = null; const schritte = [];
  function lageIn(z, seite) { // Lage der Zeile in % der angezeigten Seite und Winkel
    const e = (z.ecken || eckenVon(z)).map((p) => K().punkt(seite.t, p[0], p[1])), l = Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]), h = Math.hypot(e[3][0] - e[0][0], e[3][1] - e[0][1]);
    return { x: e[3][0] / seite.w * 100, y: e[3][1] / seite.h * 100, b: l / seite.w * 100, h: h / seite.h * 100, winkel: Math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]) * 180 / Math.PI };
  }
  async function schichtMalen(el) {
    const i = +el.dataset.i, s = S(); if (!an || !s.doc || !el.isConnected) return; const id = s.doc.id, bytes = s.bytes; let r; try { r = await zeilenVon(i); } catch (e) { console.warn('Text ändern', e); return; }
    if (!an || !el.isConnected || !offen(id) || s.bytes !== bytes) return; const da = el.querySelector(':scope > .wpp-ta-lage'); if (da && (da.dataset.offen || da.zeilen === r)) return; if (da) da.remove();
    const lage = document.createElement('div'); lage.className = 'wpp-ta-lage'; lage.zeilen = r; lage.dataset.keinUe = ''; const seite = s.doc.pages[i];
    r.zeilen.forEach((z, k) => { const g = lageIn(z, seite), b = document.createElement('button'); b.type = 'button'; b.className = 'wpp-ta-z'; b.dataset.k = k; b.dataset.art = z.art; b.setAttribute('aria-label', T('zeile') + z.text); b.style.cssText = `left:${g.x}%;top:${g.y}%;width:${g.b}%;height:${g.h}%;` + (Math.abs(g.winkel) > 0.05 ? `transform:rotate(${g.winkel}deg)` : ''); b.addEventListener('click', (e) => { e.stopPropagation(); const n = e.clientX || e.clientY ? naechste(lage, e.clientX, e.clientY) || b : b; oeffnen(el, i, r.zeilen[+n.dataset.k], n); }); lage.append(b); });
    el.append(lage); if (i === D().jetzt && leiste) leiste.querySelector('.wpp-ta-hin').textContent = r.zeilen.length ? T('hinweis') : T('keine'); if (r.zu && !schichtMalen.zu) { schichtMalen.zu = true; meldung(T('verschluesselt')); }
  }
  /* Kleine Zeilen am Handy: die Tippflächen (24 px) überlappen – es gilt die Zeile, deren Mitte dem Finger am nächsten liegt. */
  function naechste(lage, x, y) { let best = null, wert = 1e9; lage.querySelectorAll('.wpp-ta-z').forEach((b) => { const r = b.getBoundingClientRect(), dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom), d = Math.hypot(dx, dy) + Math.abs(y - (r.top + r.bottom) / 2) * 0.01; if (d < wert) { wert = d; best = b; } }); return best; }
  const sicht = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) schichtMalen(e.target); }), { rootMargin: '300px' });
  function seitenBeobachten() { sicht.disconnect(); document.querySelectorAll('#seiten > .seite').forEach((el) => sicht.observe(el)); }

  function setzen(w) {
    if (w === an) return; if (!w && akt) { const a = akt; if (geaendert(a)) { uebernehmen().then(() => setzen(false)); return; } schliessen(); }
    an = w; schichtMalen.zu = false; document.body.classList.toggle('wpp-ta-an', an);
    if (an) { if (D().marker && D().marker.aktiv) D().markierenAus(); leisteBauen(); seitenBeobachten(); beob = new MutationObserver((m) => { if (m.some((x) => x.target.id === 'seiten')) seitenBeobachten(); }); beob.observe($('seiten'), { childList: true }); gesicht({ familie: 'sans' }).catch(() => {}); }
    else { sicht.disconnect(); if (beob) beob.disconnect(); document.querySelectorAll('.wpp-ta-lage').forEach((x) => x.remove()); if (leiste) leiste.remove(); leiste = null; }
    platz(); if (D().werkzeugeZeigen) D().werkzeugeZeigen();
  }
  const platz = () => { const ed = $('sc-ed'); if (ed) ed.style.setProperty('--wpp-ta-u', leiste ? leiste.offsetHeight + 8 + 'px' : '0px'); document.body.style.setProperty('--wpp-ta-u2', leiste ? leiste.offsetHeight + 12 + 'px' : '0px'); };
  async function leisteBauen() {
    if (!leiste) { leiste = document.createElement('div'); leiste.id = 'wppTextLeiste'; leiste.className = 'wpp-ta-leiste'; leiste.setAttribute('role', 'toolbar'); leiste.setAttribute('aria-label', T('feld')); leiste.dataset.keinUe = ''; leiste.dataset.fusszeile = ''; document.body.append(leiste); }
    const s = S(), id = s.doc && s.doc.id, l = schritte[schritte.length - 1], hat = id ? await DB().get('files', id + VOR).catch(() => null) : null; if (!leiste) return; leiste.dir = spr() === 3 ? 'rtl' : 'ltr';
    leiste.innerHTML = `<span class="wpp-ta-hin">${esc(T('hinweis'))}</span>` + (l && l.id === id && s.bytes === l.nach ? `<button type="button" class="wpp-pille28" data-ta="rueck">${esc(T('rueck'))}</button>` : '') + (hat ? `<button type="button" class="wpp-pille28" data-ta="original">${esc(T('original'))}</button>` : '') + `<button type="button" class="wpp-pille28 wpp-ta-fertig" data-ta="fertig">${esc(T('fertig'))}</button>`;
    leiste.onclick = (e) => { const b = e.target.closest('[data-ta]'); if (!b || laeuft) return; ({ rueck: rueckgaengig, original: originalZurueck, fertig: () => setzen(false) })[b.dataset.ta](); }; platz();
  }

  /* ---------- Schreiben an Ort und Stelle ---------- */
  const geaendert = (a) => !!a && a.eingabe.value.replace(/\s+$/, '') !== a.z.text;
  function farbeCss(z) { const m = /([\d. -]+)\s+(rg|g|k|sc|scn)\s*$/.exec(String(z.farbe || '')), v = m ? m[1].trim().split(/\s+/).map(Number) : []; const c = (x) => Math.round(Math.max(0, Math.min(1, x)) * 255); if (v.length === 1) return `rgb(${c(v[0])},${c(v[0])},${c(v[0])})`; if (v.length === 3) return `rgb(${v.map(c)})`; if (v.length === 4) return `rgb(${[0, 1, 2].map((k) => c((1 - v[k]) * (1 - v[3])))})`; return '#111'; }
  /* Grund neben der Zeile, nur für die Dauer des Schreibens (die Datei wird nicht übermalt). */
  function grundFarbe(el, g) { try { const c = el.querySelector('canvas'), x = c.getContext('2d'), px = Math.max(0, Math.round(g.x / 100 * c.width) - 3), py = Math.max(0, Math.round(g.y / 100 * c.height) - 2), w = Math.min(c.width - px, Math.round(g.b / 100 * c.width) + 6), h = Math.min(c.height - py, Math.round(g.h / 100 * c.height) + 4), d = x.getImageData(px, py, w, h).data, r = [[], [], []]; for (let y = 0; y < h; y++) for (let q = 0; q < w; q += y === 0 || y === h - 1 ? 1 : w - 1 || 1) for (let k = 0; k < 3; k++) r[k].push(d[(y * w + q) * 4 + k]); return `rgb(${r.map((a) => a.sort((m, n) => m - n)[a.length >> 1])})`; } catch { return '#fff'; } }
  async function oeffnen(el, i, z, knopf) {
    if (laeuft) return; if (akt) { if (akt.z === z) return; if (geaendert(akt)) { const t = z.text, ok = await uebernehmen(); if (!ok) return; const neu = await bisSchicht(i, t); if (neu) neu.click(); return; } schliessen(); }
    const s = S(), g = lageIn(z, s.doc.pages[i]), px = el.clientHeight * g.h / 100, lage = el.querySelector('.wpp-ta-lage'), klein = px / 1.1 < 13;
    const box = document.createElement('div'); box.className = 'wpp-ta-box'; box.style.cssText = `left:${g.x}%;top:${g.y}%;min-width:${g.b}%;height:${g.h}%;font-size:${px / 1.1}px;color:${farbeCss(z)};background:${grundFarbe(el, g)};` + (Math.abs(g.winkel) > 0.05 ? `transform:rotate(${g.winkel}deg)` : '');
    const pille = document.createElement('div'); pille.className = 'wpp-ta-pille'; pille.dataset.keinUe = ''; pille.dir = 'ltr'; const eingabe = document.createElement('input'); eingabe.type = 'text'; eingabe.value = z.text; eingabe.className = 'wpp-ta-feld'; eingabe.setAttribute('aria-label', T('feld')); eingabe.autocomplete = 'off'; eingabe.spellcheck = false; eingabe.setAttribute('enterkeyhint', 'done');
    const spiegel = document.createElement('span'); spiegel.className = 'wpp-ta-spiegel'; spiegel.textContent = z.text; box.append(spiegel); if (!klein) box.append(eingabe);
    pille.innerHTML = `<button type="button" class="wpp-ta-k ok" data-ta-ok aria-label="${esc(T('ok'))}" title="${esc(T('ok'))}">✓</button><button type="button" class="wpp-ta-k" data-ta-weg aria-label="${esc(T('weg'))}" title="${esc(T('weg'))}">×</button>`; if (klein) { pille.prepend(eingabe); pille.classList.add('gross'); }
    lage.dataset.offen = '1'; lage.classList.add('schreibt'); knopf.classList.add('auf'); lage.append(box); document.body.append(pille); akt = { el, i, z, box, pille, eingabe, spiegel, knopf, lage, id: s.doc.id, bytes: s.bytes };
    const f = z.schrift || { familie: 'sans' }; gesicht(f).then((n) => { box.style.fontFamily = `"${n}", sans-serif`; }).catch(() => {});
    eingabe.addEventListener('input', () => { spiegel.textContent = eingabe.value || ' '; pilleLage(); });
    eingabe.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); uebernehmen(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); schliessen(); } });
    pille.querySelector('[data-ta-ok]').onclick = () => uebernehmen(); pille.querySelector('[data-ta-weg]').onclick = () => schliessen(); box.addEventListener('click', (e) => { e.stopPropagation(); eingabe.focus(); });
    pilleLage(); eingabe.focus({ preventScroll: false }); eingabe.setSelectionRange(eingabe.value.length, eingabe.value.length);
  }
  function pilleLage() { if (!akt) return; const r = akt.box.getBoundingClientRect(), p = akt.pille, vv = window.visualViewport, unten = vv ? vv.offsetTop + vv.height : innerHeight, w = p.offsetWidth, h = p.offsetHeight; let y = r.bottom + 6, x = r.left; if (y + h > unten - 4) y = r.top - h - 6;
    // Kleine Fassung (nur ✓ ×): rechts neben dem Text, damit die nächste Zeile frei bleibt
    const wz = $('wppWzLeiste'), wr = wz && !wz.hidden ? wz.getBoundingClientRect() : null, rand = wr && wr.left > innerWidth / 2 ? wr.left : innerWidth; if (!p.classList.contains('gross') && r.right + 10 + w < rand - 4) { x = r.right + 10; y = r.top + (r.height - h) / 2; }
    p.style.top = Math.round(Math.max(4, Math.min(unten - h - 4, y))) + 'px'; p.style.left = Math.round(Math.max(4, Math.min(innerWidth - w - 4, x))) + 'px'; }
  ['resize', 'scroll'].forEach((e) => window.addEventListener(e, () => pilleLage(), true)); if (window.visualViewport) window.visualViewport.addEventListener('resize', () => pilleLage());
  function schliessen() { if (!akt) return; const a = akt; akt = null; a.box.remove(); a.pille.remove(); a.knopf.classList.remove('auf'); a.lage.classList.remove('schreibt'); delete a.lage.dataset.offen; }
  async function bisSchicht(i, text) { for (let n = 0; n < 60; n++) { await new Promise((r) => setTimeout(r, 50)); const b = [...document.querySelectorAll(`#seiten > .seite[data-i="${i}"] .wpp-ta-z`)].find((x) => x.getAttribute('aria-label') === T('zeile') + text); if (b) return b; } return null; }
  function frage(titel, text, ja) { return new Promise((fertig) => { const d = document.createElement('dialog'); d.className = 'wpp-ta-frage'; d.dataset.keinUe = ''; d.dir = spr() === 3 ? 'rtl' : 'ltr'; d.innerHTML = `<h2>${esc(titel)}</h2><p>${esc(text)}</p><div class="wpp-ta-frage-k"><button type="button" class="wpp-pille28" data-nein>${esc(T('abbrechen'))}</button><button type="button" class="wpp-pille28 wpp-ta-fertig" data-ja>${esc(ja)}</button></div>`; document.body.append(d); const zu = (w) => { d.close(); d.remove(); fertig(w); }; d.querySelector('[data-ja]').onclick = () => zu(true); d.querySelector('[data-nein]').onclick = () => zu(false); d.addEventListener('cancel', (e) => { e.preventDefault(); zu(false); }); d.showModal(); }); }

  /* ---------- Übernehmen ---------- */
  async function uebernehmen() {
    if (!akt || laeuft) return false; const a = akt, neu = a.eingabe.value.normalize('NFC').replace(/\s+$/, ''); if (!geaendert(a)) { schliessen(); return true; }
    laeuft = true; a.pille.classList.add('rechnet'); a.eingabe.readOnly = true;
    try {
      if (!offen(a.id) || S().bytes !== a.bytes) throw new Error('gewechselt');
      if (!sigGefragt.has(a.id) && enthaelt(a.bytes, '/ByteRange')) { if (!await frage(T('sigTitel'), T('sigText'), T('sigJa'))) return false; sigGefragt.add(a.id); }
      const e = await rechnen(a, neu); if (!e) return false;
      await ablegen(a, e, neu); return true;
    } catch (e) {
      console.warn('Text ändern', e); meldung(e.zuLang ? T('zuLang') : e.zeichen ? T('zeichen') + e.zeichen.join(' ') : /encrypt/i.test(e.message) ? T('verschluesselt') : T('fehler')); return false;
    } finally { laeuft = false; if (akt === a) { a.pille.classList.remove('rechnet'); a.eingabe.readOnly = false; } }
  }
  const sigGefragt = new Set();
  function enthaelt(b, t) { const c = [...t].map((x) => x.charCodeAt(0)); for (let i = b.indexOf(c[0]); i >= 0; i = b.indexOf(c[0], i + 1)) { let k = 1; while (k < c.length && b[i + k] === c[k]) k++; if (k === c.length) return true; } return false; }
  async function rechnen(a, neu) {
    if (a.z.art !== 'bild') try { return a.z.art === 'scan' ? await rechnenScan(a, neu) : await rechnenText(a, neu); } catch (e) { if (e.zuLang || e.zeichen || /encrypt/i.test(e.message)) throw e; console.warn('Text ändern: Notweg', e); window.WPPText.grund = e.unsicher || e.message; }
    if (!await frage(T('bildTitel'), T('bildText', a.i + 1), T('bildJa'))) return null;
    return rechnenBild(a, neu);
  }
  const gleicheZeile = (z) => (q) => Math.abs(q.q - z.q) < 0.05 && Math.abs(q.p1 - z.p1) < 0.05 && q.text === z.text;
  async function rechnenText(a, neu) {
    const A = await seiteVon(a.i, a.bytes), alle = K().zeilen(A), z = alle.find(gleicheZeile(a.z)); if (!z) throw K().unsicher('Zeile nicht wiedergefunden');
    const info = await K().aendern(A, z, neu, schriftBytes, { alle }); if (info.gleich) return { bytes: a.bytes, info };
    if (alt('nurDecken')) return nurDecken(a, neu, info); // Gegenprobe: alter Weg, Kasten darüber
    const bytes = await A.dok.save(); await pruefen(a, bytes, neu, z, info.lage === 'links' ? info.p0 + info.breite : z.p2, info.lage === 'links' ? z.p1 : Math.min(z.p1, z.p2 - info.breite)); return { bytes, info, art: 'text' };
  }
  async function nurDecken(a, neu, info) { const P = window.PDFLib, dok = await laden(a.bytes), p = dok.getPage(a.i), f = await dok.embedFont(P.StandardFonts.Helvetica), z = a.z; p.drawRectangle({ x: z.p1, y: z.q - 3, width: z.p2 - z.p1, height: z.hoehe * 1.1, color: P.rgb(1, 1, 1) }); p.drawText(neu.replace(/[^\x20-\xff]/g, '?'), { x: z.p1, y: z.q, size: z.hoehe, font: f }); return { bytes: await dok.save(), info, art: 'text' }; }

  /* ---------- Prüfen vor dem Ablegen ---------- */
  async function seiteBild(bytes, i, mass) { const pdf = await window.pdfjsLib.getDocument({ data: bytes.slice(0) }).promise; try { const p = await pdf.getPage(i + 1), vp = p.getViewport({ scale: mass }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); await p.render({ canvasContext: x, viewport: vp }).promise; const tc = await p.getTextContent(); return { d: x.getImageData(0, 0, c.width, c.height).data, b: c.width, h: c.height, c, items: tc.items, vp }; } finally { pdf.destroy(); } }
  const eng = (t) => String(t).normalize('NFKC').replace(/\s+/g, '');
  const zaehl = (t, w) => (w ? t.split(w).length - 1 : 0);
  async function pruefen(a, bytes, neu, z, p2, p1, luft = 0) {
    if (alt('ohnePruefung')) return; const seite = S().doc.pages[a.i], m = Math.min(2, 1400 / Math.max(seite.w, seite.h)), v = await seiteBild(a.bytes, a.i, m), n = await seiteBild(bytes, a.i, m); if (v.b !== n.b || v.h !== n.h) throw K().unsicher('Seite hat sich verändert');
    const e = eckenVon(Object.assign({}, z, { p1: Math.min(p1, z.p1), p2: Math.max(p2, z.p2) })).map((q) => K().punkt(seite.t, q[0], q[1])), r = z.hoehe * 0.3 + 2 + luft, x0 = (Math.min(...e.map((q) => q[0])) - r) * m, x1 = (Math.max(...e.map((q) => q[0])) + r) * m, y0 = (Math.min(...e.map((q) => q[1])) - r) * m, y1 = (Math.max(...e.map((q) => q[1])) + r) * m; let ab = 0;
    for (let y = 0, o = 0; y < v.h; y++) for (let x = 0; x < v.b; x++, o += 4) { if (x >= x0 && x <= x1 && y >= y0 && y <= y1) continue; if (Math.abs(v.d[o] - n.d[o]) > 12 || Math.abs(v.d[o + 1] - n.d[o + 1]) > 12 || Math.abs(v.d[o + 2] - n.d[o + 2]) > 12) ab++; }
    window.WPPText.letztePruefung = { ausserhalb: ab }; if (ab > 0) throw K().unsicher('Bild außerhalb der Stelle verändert (' + ab + ')');
    const tv = eng(v.items.map((q) => q.str).join('')), tn = eng(n.items.map((q) => q.str).join('')), w = eng(neu), o = eng(z.text);
    if (w && zaehl(tn, w) < 1) throw K().unsicher('neuer Text nicht lesbar'); if (o && !w.includes(o) && zaehl(tv, o) && zaehl(tn, o) >= zaehl(tv, o)) throw K().unsicher('alter Text noch da');
    window.WPPText.letztePruefung.text = true;
  }

  /* ---------- Scans ---------- */
  /* Welche Schrift? Der alte Text wird in den Kandidaten gesetzt und mit den Schriftpunkten verglichen (Breite gleich, Höhenlage gesucht). */
  const KAND = [['sans'], ['sans', 1], ['serif'], ['serif', 1], ['mono'], ['calibri'], ['calibri', 1], ['serif', 0, 1], ['sans', 0, 1], ['mono', 1]].map(([familie, f, k]) => ({ familie, fett: !!f, kursiv: !!k }));
  async function schriftRaten(kern, b, h, lage, text, p1, p2, q0, H) {
    let a = 1e9, e = -1e9; const punkte = []; for (let o = 0; o < kern.length; o++) if (kern[o]) { const x = o % b, y = (o - x) / b, [p, q] = lage(x, y); if (p < p1 - H * 0.4 || p > p2 + H * 0.4) continue; punkte.push(p, q); a = Math.min(a, p); e = Math.max(e, p); }
    if (punkte.length < 20 || e - a < 3) return null; const M = Math.min(3, Math.max(0.4, 26 / H)), W = Math.ceil((e - a) * M) + 4, Q = Math.ceil(H * 2.4 * M), ist = new Float32Array(W * Q), qo = q0 + H * 1.5;
    for (let k = 0; k < punkte.length; k += 2) { const x = Math.round((punkte[k] - a) * M) + 2, y = Math.round((qo - punkte[k + 1]) * M); if (y >= 0 && y < Q && x < W) ist[y * W + x] += 1; } let mx = 0; for (const v of ist) mx = Math.max(mx, v); for (let k = 0; k < ist.length; k++) ist[k] = Math.min(1, ist[k] / Math.max(1, mx * 0.6)); const weich = (d) => { const n = new Float32Array(d.length); for (let y = 1; y < Q - 1; y++) for (let x = 1; x < W - 1; x++) { const o = y * W + x; n[o] = (d[o] * 4 + (d[o - 1] + d[o + 1] + d[o - W] + d[o + W]) * 2 + d[o - W - 1] + d[o - W + 1] + d[o + W - 1] + d[o + W + 1]) / 16; } return n; }, I = weich(ist);
    const c = document.createElement('canvas'); c.width = W; c.height = Q; const x = c.getContext('2d', { willReadFrequently: true }); let best = null; const sumI = Math.sqrt(I.reduce((s, v) => s + v * v, 0)) || 1;
    for (const st of KAND) { const n = await gesicht(st); x.font = `100px "${n}"`; const m = x.measureText(text), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight; if (!w) continue; const g = (e - a) * M / w * 100; if (g < 4 || g > Q) continue;
      x.clearRect(0, 0, W, Q); x.font = `${g}px "${n}"`; const gl = Math.round((qo - q0) * M); x.fillText(text, 2 + m.actualBoundingBoxLeft * g / 100, gl); const d = x.getImageData(0, 0, W, Q).data, s = new Float32Array(W * Q); for (let k = 0; k < s.length; k++) s[k] = d[k * 4 + 3] / 255; const J = weich(s), sumJ = Math.sqrt(J.reduce((z, v) => z + v * v, 0)) || 1; const spiel = Math.round(H * 0.45 * M);
      for (let dy = -spiel; dy <= spiel; dy++) { let sm = 0; for (let y = Math.max(0, dy); y < Math.min(Q, Q + dy); y++) { const p = y * W, q = (y - dy) * W; for (let k = 0; k < W; k++) sm += I[p + k] * J[q + k]; } const w2 = sm / sumI / sumJ; if (!best || w2 > best.w) best = { w: w2, st, groesse: g / M, q: qo - (gl + dy) / M, p: a - 0, links: m.actualBoundingBoxLeft * g / 100 / M }; } }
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
  /* Bilddaten einer Zeile öffnen: aus dem Bild der Seite oder (Notweg) aus der gezeichneten Seite. bild: {b,h,lesen,schreiben}, zuBild: Seite → Bildpunkt */
  async function zeileImBild(bild, zuBild, z, neu, umfeld) {
    let { m, sx, sy, H, x0, y0, b, h, zurueck, lage, px, probe } = ausschnitt(bild, zuBild, z); if (!probe.anzahl) throw K().unsicher('keine Schrift im Bild gefunden');
    // Schiefer Scan: Neigung der Zeile aus den Schriftpunkten (schärfste Grundlinie), dann alle Lagen auf die geneigte Zeile umrechnen
    const winkel = (q, f) => neigung(f.probe.fest, f.b, f.lage, q.p1 * f.sx, q.p2 * f.sx, q.q * f.sy, f.H), lang = umfeld.lang && z.p2 - z.p1 < z.hoehe * 14 ? umfeld.lang : null; let w0 = 0; try { w0 = lang ? winkel(lang, ausschnitt(bild, zuBild, lang)) : winkel(z, { probe, b, lage, sx, sy, H }); } catch { /* waagerecht */ } if (w0 && !alt('ohneNeigung')) { const co = Math.cos(w0), si = Math.sin(w0), ux = z.ux * co - z.uy * si, uy = z.ux * si + z.uy * co, pc = (z.p1 + z.p2) / 2, qc = z.q + z.hoehe * 0.3, cx = pc * z.ux - qc * z.uy, cy = pc * z.uy + qc * z.ux, dp = cx * ux + cy * uy - pc, dq = -cx * uy + cy * ux - qc; z = Object.assign({}, z, { ux, uy, p1: z.p1 + dp, p2: z.p2 + dp, q: z.q + dq, ecken: null, woerter: z.woerter.map((q) => Object.assign({}, q, { p1: q.p1 + dp, p2: q.p2 + dp })) }); umfeld = Object.assign({}, umfeld, { rechts: umfeld.rechts + dp }); const zz = z; lage = (x, y) => { const q = m(zurueck, x + x0 + 0.5, y + y0 + 0.5); return [(q[0] * zz.ux + q[1] * zz.uy) * sx, (-q[0] * zz.uy + q[1] * zz.ux) * sy]; }; }
    const r = await schriftRaten(probe.fest, b, h, lage, z.text, z.p1 * sx, z.p2 * sx, z.q * sy, H) || { st: { familie: 'sans' }, groesse: H, q: z.q * sy, p: z.p1 * sx, links: 0, w: 0 };
    // Nur die geänderten Wörter ersetzen; was davor steht, bleibt der Scan – dahinter auch, wenn das Neue in die Lücke passt
    const F = K().ttfLesen(await schriftBytes(r.st)), breite = (t) => [...t].reduce((s, u) => s + F.breite(F.gid(u.codePointAt(0))), 0) * r.groesse, nw = neu.split(/ +/).filter(Boolean), aw = z.woerter; let v = 0, hi = 0; while (v < nw.length && v < aw.length && nw[v] === aw[v].text) v++; while (hi < nw.length - v && hi < aw.length - v && nw[nw.length - 1 - hi] === aw[aw.length - 1 - hi].text) hi++;
    const lueck = r.groesse * 0.27; let start, p1, p2, text; const bau = () => { text = nw.slice(v, nw.length - hi).join(' '); start = v < aw.length ? aw[v].p1 * sx : aw[aw.length - 1].p2 * sx + lueck; p1 = v < aw.length ? (v ? (aw[v - 1].p2 + aw[v].p1) / 2 * sx : z.p1 * sx - H * 0.25) : start; p2 = hi ? (aw[aw.length - hi - 1].p2 + aw[aw.length - hi].p1) / 2 * sx : z.p2 * sx + H * 0.3; }; bau();
    if (hi) { const raum = (aw[aw.length - hi].p1 * sx - lueck * 0.7) - start, w = breite(text), altEnde = aw.length - hi - 1 >= v ? aw[aw.length - hi - 1].p2 * sx - start : 0; if (w > raum * 1.04 || (altEnde && w < altEnde - r.groesse * 0.45)) { hi = 0; bau(); } }
    const grenze = hi ? aw[aw.length - hi].p1 * sx - lueck * 0.6 : umfeld.rechts * sx, w = breite(text); let th = 1, gr = r.groesse; const raum = grenze - start; if (text && w > raum) { const f = raum / w; th = Math.max(0.8, f); gr *= f / th; if (f / th < 0.75) throw Object.assign(new Error('zu lang'), { zuLang: true }); }
    const fehlt = [...text].filter((u) => u !== ' ' && !F.gid(u.codePointAt(0))); if (fehlt.length) throw Object.assign(new Error('Zeichen'), { zeichen: [...new Set(fehlt)] });
    let farbe = probe.farbe; if (v < aw.length || !aw.length) { const g = B().zeileLeeren(px, lage, p1, p2, r.q, alt('scanZuFlach') ? H * 0.7 : r.w ? r.groesse : H); if (g.anzahl) farbe = g.farbe; if (alt('scanNurDecken')) { /* Gegenprobe: Bild bleibt */ } else bild.schreiben(x0, y0, b, h, px.d, g.maske); }
    const erst = v < aw.length && !v ? r.p + r.links - 0 : start, ort = [erst / sx, r.q / sy], satz = { text, x: ort[0] * z.ux - ort[1] * z.uy, y: ort[0] * z.uy + ort[1] * z.ux, ux: z.ux, uy: z.uy, groesse: gr / sy, th, farbe, stil: r.st };
    window.WPPText.neigung = w0 * 180 / Math.PI;
    return { z, satz, bereich: { p1: p1 / sx, p2: p2 / sx }, ende: (start + w * th) / sx, schrift: r, v, hi, luft: 18 / sx };
  }
  /* Bereich der geneigten Zeile zurück auf die Achse der Erkennung (dort liegen ihre unsichtbaren Wörter) */
  const bereichAlt = (z, r) => ({ p1: r.bereich.p1 - (r.z.p1 - z.p1), p2: r.bereich.p2 - (r.z.p1 - z.p1) });
  async function umfeldVon(a) { const r = await zeilenVon(a.i), z = a.z, lang = r.zeilen.filter((q) => q.art === z.art && q !== z && Math.abs(q.ux - z.ux) < 0.03 && q.p2 - q.p1 > z.p2 - z.p1).sort((q, w) => w.p2 - w.p1 - q.p2 + q.p1)[0] || null, // kurze Zeile: Neigung an der längsten der Seite messen
       seite = S().doc.pages[a.i]; let rechts = Infinity, rand = z.p2; for (const q of r.zeilen) { if (q === z || Math.abs(q.ux - z.ux) > 0.03) continue; rand = Math.max(rand, q.p2); if (Math.abs(q.q - z.q) < z.hoehe * 0.7 && q.p1 > z.p2) rechts = Math.min(rechts, q.p1 - z.hoehe * 0.4); } const e = [[0, 0], [seite.w, 0], [0, seite.h], [seite.w, seite.h]].map((q) => K().punkt(inv(seite.t), ...q)).map((q) => q[0] * z.ux + q[1] * z.uy); return { rechts: Math.min(rechts, Math.max(rand, Math.max(...e) - 28)), lang }; }
  async function rechnenScan(a, neu) {
    const A = await seiteVon(a.i, a.bytes), z = a.z, mx = (z.p1 + z.p2) / 2, my = z.q + z.hoehe * 0.3, x = mx * z.ux - my * z.uy, y = mx * z.uy + my * z.ux, treffer = A.bilder.filter((b) => { const d = b.ctm[0] * b.ctm[3] - b.ctm[1] * b.ctm[2]; if (!d) return false; const q = K().punkt(inv(b.ctm), x, y); return q[0] >= 0 && q[0] <= 1 && q[1] >= 0 && q[1] <= 1; });
    if (!treffer.length) throw K().unsicher('kein Bild unter der Zeile'); const b = treffer[treffer.length - 1], bild = B().oeffnen(A.dok, b.obj); if (!bild) throw K().unsicher('Bildart nicht einzeln änderbar');
    const zuBild = K().mal(inv(b.ctm), [bild.b, 0, 0, -bild.h, 0, bild.h]), r = await zeileImBild(bild, zuBild, z, neu, await umfeldVon(a));
    await K().aufScan(A, Object.assign({}, z, bereichAlt(z, r)), new Map([[b, bild.objekt()]]), r.satz, schriftBytes);
    const bytes = await A.dok.save(); await pruefen(a, bytes, r.satz.text, Object.assign({}, r.z, { text: '' }), r.ende, r.z.p1, r.luft); window.WPPText.letzterScan = { schrift: datei(r.schrift.st), guete: r.schrift.w, v: r.v, hi: r.hi, groesse: r.satz.groesse, farbe: r.satz.farbe };
    return { bytes, art: 'scan', scan: r };
  }
  /* Notweg: Seite zeichnen, Zeile im Bild ersetzen, Seiteninhalt durch das Bild ersetzen; der übrige Text bleibt unsichtbar darüber. */
  async function rechnenBild(a, neu) {
    const seite = S().doc.pages[a.i], mass = Math.min(200 / 72, 3400 / Math.max(seite.w, seite.h)), g = await seiteBild(a.bytes, a.i, mass), c = g.c, x = c.getContext('2d'), z = a.z.woerter ? a.z : Object.assign({}, a.z, { woerter: a.z.text.split(/ +/).map((t, k, l) => { const n = a.z.text.length, v = l.slice(0, k).join(' ').length + (k ? 1 : 0); return { text: t, p1: a.z.p1 + (a.z.p2 - a.z.p1) * v / n, p2: a.z.p1 + (a.z.p2 - a.z.p1) * (v + t.length) / n }; }) });
    const bild = { b: c.width, h: c.height, lesen(px, py, b, h) { const d = x.getImageData(px, py, b, h).data, r = new Float32Array(b * h * 3); for (let i = 0; i < b * h; i++) for (let k = 0; k < 3; k++) r[i * 3 + k] = d[i * 4 + k]; return r; }, schreiben(px, py, b, h, rgb, m) { const d = x.getImageData(px, py, b, h); for (let i = 0; i < b * h; i++) if (m[i]) for (let k = 0; k < 3; k++) d.data[i * 4 + k] = rgb[i * 3 + k]; x.putImageData(d, px, py); } };
    const t = seite.t.map((v) => v * mass), r = await zeileImBild(bild, t, z, neu, await umfeldVon(a)); const jpg = new Uint8Array(await (await new Promise((f) => c.toBlob(f, 'image/jpeg', 0.92))).arrayBuffer());
    const M = inv(seite.t), rec = await recVon(a.id), items = ((rec && rec.seiten && rec.seiten[a.i]) || []).filter((it) => !imBereich(it, seite, z, bereichAlt(z, r))), dok = await laden(a.bytes), dreh = ((dok.getPage(a.i).getRotation().angle % 360) + 360) % 360;
    const uns = items.map((it) => { const p = K().punkt(M, it[1] / 100 * seite.w, (it[2] + it[4] * 0.8) / 100 * seite.h), q = K().punkt(M, (it[1] + it[3]) / 100 * seite.w, (it[2] + it[4] * 0.8) / 100 * seite.h), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return { text: String(it[0]), x: p[0], y: p[1], ux: (q[0] - p[0]) / l, uy: (q[1] - p[1]) / l, breite: l, groesse: it[4] / 100 * seite.h * 0.9 }; });
    await K().alsBild(dok, a.i, dreh ? await gedreht(c, dreh) : jpg, uns, r.satz, schriftBytes); return { bytes: await dok.save(), art: 'bild', scan: r };
  }
  async function gedreht(c, w) { const n = document.createElement('canvas'), quer = w % 180; n.width = quer ? c.height : c.width; n.height = quer ? c.width : c.height; const x = n.getContext('2d'); x.translate(n.width / 2, n.height / 2); x.rotate(-w * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2); return new Uint8Array(await (await new Promise((f) => n.toBlob(f, 'image/jpeg', 0.92))).arrayBuffer()); }
  function imBereich(it, seite, z, b) { const p = K().punkt(inv(seite.t), (it[1] + it[3] / 2) / 100 * seite.w, (it[2] + it[4] * 0.55) / 100 * seite.h), u = p[0] * z.ux + p[1] * z.uy, q = -p[0] * z.uy + p[1] * z.ux; return u > b.p1 - 0.5 && u < b.p2 + 0.5 && q > z.q - z.hoehe * 0.35 && q < z.q + z.hoehe; }

  /* ---------- Ablegen, Rückgängig, Original ---------- */
  const runden = (v) => Math.round(v * 100) / 100;
  async function textStuecke(bytes, i) { const pdf = await window.pdfjsLib.getDocument({ data: bytes.slice(0) }).promise; try { const p = await pdf.getPage(i + 1), vp = p.getViewport({ scale: 1 }), tc = await p.getTextContent(); return tc.items.filter((t) => t.str && t.str.trim()).map((t) => { const tr = window.pdfjsLib.Util.transform(vp.transform, t.transform), fh = Math.hypot(tr[2], tr[3]) || Math.abs(t.height) || 8; return [t.str, runden(tr[4] / vp.width * 100), runden((tr[5] - fh) / vp.height * 100), runden(Math.max(0.3, t.width * vp.scale / vp.width * 100)), runden(fh * 1.2 / vp.height * 100)]; }); } finally { pdf.destroy(); } }
  async function vorschau(bytes) { try { const s = S().doc.pages[0], g = await seiteBild(bytes, 0, 260 / s.w); return g.c.toDataURL('image/jpeg', 0.7); } catch { return null; } }
  async function ablegen(a, e, neu) {
    if (e.bytes === a.bytes) { schliessen(); return; }
    const s = S(), rec = await recVon(a.id), seite = s.doc.pages[a.i], recNeu = rec && Array.isArray(rec.seiten) ? Object.assign({}, rec, { seiten: rec.seiten.slice() }) : null;
    if (recNeu) { if (e.art === 'text' || !(rec.ocr && (rec.ocr.erkannt || []).includes(a.i))) recNeu.seiten[a.i] = await textStuecke(e.bytes, a.i); else { const items = (rec.seiten[a.i] || []).filter((it) => !imBereich(it, seite, a.z, bereichAlt(a.z, e.scan))), t = e.scan.satz; if (t.text) { const q = K().punkt(seite.t, t.x, t.y), h = t.groesse / seite.h * 100, b = (e.scan.ende - (t.x * t.ux + t.y * t.uy)) / seite.w * 100; let x = q[0] / seite.w * 100; for (const w of t.text.split(' ')) { const bw = b * (w.length + 0.3) / (t.text.length + 0.3); items.push([w, runden(x), runden(q[1] / seite.h * 100 - h * 0.8), runden(bw), runden(h)]); x += b * (w.length + 1) / (t.text.length + 0.3); } } recNeu.seiten[a.i] = items; } }
    if (!offen(a.id) || s.bytes !== a.bytes) throw new Error('gewechselt');
    const vorher = await DB().get('files', a.id + VOR).catch(() => null); if (!vorher && !alt('ohneOriginal')) { window.WPPOcr.loeschenMit(DB()); await DB().put('files', { id: a.id + VOR, bytes: a.bytes, texte: rec && rec.seiten ? rec.seiten : null, seiten: s.doc.pages.length }); }
    const thumb = a.i === 0 ? await vorschau(e.bytes) : null, altThumb = s.doc.thumb; // die Eingabe bleibt stehen, bis abgelegt und neu gezeichnet ist – sonst blitzt der alte Text auf
    await D().bytesAblegen(e.bytes, 'Text', a.bytes, recNeu); await window.WPPDocAendern(a.id, (x) => { x.wppText = { am: new Date().toISOString() }; if (thumb) x.thumb = thumb; });
    schritte.push({ id: a.id, vor: a.bytes, nach: e.bytes, rec, thumb: thumb ? altThumb : null, erst: !vorher }); while (schritte.length > 20) schritte.shift(); if (akt === a) schliessen(); speicher = { bytes: null, seiten: new Map() };
    window.WPPText.letzte = { art: e.art, info: e.info || null }; if (offen(a.id)) { meldung(neu ? T('geaendert') : T('geloescht'), rueckgaengig); if (an) { seitenBeobachten(); leisteBauen(); } }
  }
  async function rueckgaengig() {
    const l = schritte[schritte.length - 1], s = S(); if (!l || !offen(l.id)) return; if (s.bytes !== l.nach) { meldung(T('seitdem')); return; } if (laeuft) return; laeuft = true;
    try { if (akt) schliessen(); await D().bytesAblegen(l.vor, 'Text', l.nach, l.rec); schritte.pop(); await window.WPPDocAendern(l.id, (x) => { if (l.thumb) x.thumb = l.thumb; if (l.erst) delete x.wppText; }); if (l.erst) await DB().del('files', l.id + VOR); speicher = { bytes: null, seiten: new Map() }; meldung(T('zurueck')); if (an) { seitenBeobachten(); leisteBauen(); } } catch (e) { console.warn(e); meldung(T('seitdem')); } finally { laeuft = false; }
  }
  async function originalZurueck() {
    const s = S(), id = s.doc.id, v = await DB().get('files', id + VOR).catch(() => null); if (!v || laeuft) return; if (v.seiten !== s.doc.pages.length) { meldung(T('origFeld')); return; } const l = schritte[schritte.length - 1], nurText = l && l.id === id && l.nach === s.bytes && schritte.filter((x) => x.id === id).every((x, k, r) => !k || r[k - 1].nach === x.vor) && schritte.find((x) => x.id === id).erst;
    if (!await frage(T('origTitel'), T('origText') + (nurText ? '' : T('origMehr')), T('origJa')) || !offen(id)) return; laeuft = true;
    try { if (akt) schliessen(); const rec = await recVon(id), bytes = new Uint8Array(v.bytes); let texte = v.texte; if (rec && !texte) { texte = []; for (let k = 0; k < v.seiten; k++) texte.push(await textStuecke(bytes, k)); } // aus einer Sicherung: Seitentext neu lesen
      await D().bytesAblegen(bytes, 'Text', s.bytes, rec ? Object.assign({}, rec, { seiten: texte }) : null); const thumb = await vorschau(bytes); await window.WPPDocAendern(id, (x) => { delete x.wppText; if (thumb) x.thumb = thumb; }); await DB().del('files', id + VOR); for (let k = schritte.length - 1; k >= 0; k--) if (schritte[k].id === id) schritte.splice(k, 1); speicher = { bytes: null, seiten: new Map() }; meldung(T('origDa')); if (an) { seitenBeobachten(); leisteBauen(); } } catch (e) { console.warn(e); meldung(T('fehler')); } finally { laeuft = false; }
  }
  // Texterkennung fertig, während das Werkzeug an ist: die Zeilen kommen dazu
  document.addEventListener('wpp:textstand', (e) => { if (an && offen(e.detail.id)) seitenBeobachten(); });
  document.addEventListener('keydown', (e) => { if (!an) return; if (e.key === 'Escape' && !akt && !document.querySelector('dialog[open]')) setzen(false); if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) { e.preventDefault(); rueckgaengig(); } });
  // Dokument gewechselt oder verlassen: Werkzeug aus, eine offene Zeile wird nicht ins nächste Dokument getragen
  function wache() { const ed = $('sc-ed'); if (!ed) return; let id = null; setInterval(() => { const s = S(), j = s && s.doc && ed.classList.contains('on') ? s.doc.id : null; if (j !== id) { id = j; if (an) { if (akt) schliessen(); an && setzen(false); } } }, 200); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wache, { once: true }); else wache();
  window.WPPText = { get an() { return an; }, setzen, umschalten: () => setzen(!an), zeilen: zeilenVon, rueckgaengig, originalZurueck, get schritte() { return schritte.length; }, get offen() { return !!akt; }, get laeuft() { return laeuft; }, schriftBytes, VOR };
})();

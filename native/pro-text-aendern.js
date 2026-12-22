/* „Text ändern“ in der Dokumentansicht (WPP-B4 für Klaus über HS-WPP, 22.12.2026; Klaus: Zeile antippen, wird zu bearbeitbarem Text in
 * möglichst gleicher Schrift, der alte Text verschwindet). Rechnung: gemeinsamer Baustein native/textkern/ (WFPTextAendern) – hier nur Bedienung und Ablage.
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
  const VOR = '~vorText', $ = (id) => document.getElementById(id), TA = () => window.WFPTextAendern, S = () => window.__wfpdf && window.__wfpdf.S, DB = () => window.WFP.DB, D = () => window.WPPDokument;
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
    weiter: ['Die Seite wurde neu gezeichnet. Noch nicht übernommen:', 'The page was redrawn. Not applied yet:', 'Страница перерисована. Ещё не применено:', 'أُعيد رسم الصفحة. لم يُطبَّق بعد:'],
    engTitel: ['Text ist zu lang', 'Text is too long', 'Текст слишком длинный', 'النص طويل جدًا'], engText: ['Für diese Stelle passt er nur auf {0} % verkleinert (enger, dann kleiner). So setzen oder weiter kürzen?', 'It only fits here at {0} % (narrower, then smaller). Set it like this, or shorten it?', 'Он поместится только в масштабе {0} % (уже, затем мельче). Так и оставить или сократить?', 'لا يتسع هنا إلا بنسبة {0} % (أضيق ثم أصغر). هل نضعه هكذا أم تختصره؟'], engJa: ['Enger setzen', 'Set narrower', 'Сделать уже', 'تضييق'],
    nur: ['Bild bleibt', 'Keep image', 'Не менять картинку', 'إبقاء الصورة'], nurInfo: ['Nur den erkannten Text berichtigen (für Suche und Kopieren) – das Bild der Seite bleibt, wie es ist', 'Only correct the recognised text (for search and copying) – the page image stays as it is', 'Исправить только распознанный текст (для поиска и копирования) – изображение страницы не меняется', 'تصحيح النص المقروء فقط (للبحث والنسخ) – تبقى صورة الصفحة كما هي'],
    berichtigt: ['Erkannter Text berichtigt, das Bild ist unverändert', 'Recognised text corrected, image unchanged', 'Распознанный текст исправлен, изображение прежнее', 'تم تصحيح النص المقروء دون تغيير الصورة'],
    h_anhang: ['Ein Anhang der PDF enthält den alten Text noch.', 'An attachment of the PDF still contains the old text.', 'Во вложении PDF ещё есть старый текст.', 'لا يزال مرفق في PDF يحتوي على النص القديم.'], h_notiz: ['Eine Notiz oder ein Feld enthält den alten Text noch.', 'A note or field still contains the old text.', 'В заметке или поле ещё есть старый текст.', 'لا تزال ملاحظة أو خانة تحتوي على النص القديم.'],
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

  /* ---------- Umgebung des Bausteins (Leinwand, pdf.js, mitgelieferte Schriften) ---------- */
  const basis = (() => { const q = document.currentScript && document.currentScript.src; return q ? new URL('textkern/schriften/', q).href : new URL('native/textkern/schriften/', location.href).href; })(); let umg = null; const U = () => umg || (umg = window.WFPTextUmgebung.browser({ schriften: basis }));

  /* ---------- Zeilen einer Seite ---------- */
  let speicher = { bytes: null, seiten: new Map() };
  const recVon = async (id) => { try { return await DB().get('texte', id); } catch { return null; } };

  /** Was der Baustein über eine Seite wissen muss: Maße, Wörter aus dem Fach „texte“, ob sie aus der Texterkennung stammen. */
  async function lageDaten(i) { const s = S(), id = s.doc.id, rec = await recVon(id); return { id, rec, mass: s.doc.pages[i], woerter: (rec && rec.seiten && rec.seiten[i]) || [], gelesen: !!(rec && rec.ocr && (rec.ocr.erkannt || []).includes(i)) }; }
  async function zeilenVon(i) {
    const bytes = S().bytes; if (speicher.bytes !== bytes) speicher = { bytes, seiten: new Map() }; const d = await lageDaten(i), key = i + ':' + d.woerter.length + d.gelesen; if (speicher.seiten.has(key)) return speicher.seiten.get(key);
    const arbeit = TA().zeilen({ bytes, seite: i, mass: d.mass, woerter: d.woerter, gelesen: d.gelesen }); speicher.seiten.set(key, arbeit); arbeit.catch(() => speicher.seiten.delete(key)); return arbeit;
  }

  /* ---------- Schicht über den Seiten ---------- */
  let an = false, akt = null, laeuft = false, beob = null, leiste = null; const schritte = [];
  const lageIn = (z, seite) => z.lage || TA().lage(z, seite);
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
    if (an) { if (D().marker && D().marker.aktiv) D().markierenAus(); leisteBauen(); seitenBeobachten(); beob = new MutationObserver((m) => { if (m.some((x) => x.target.id === 'seiten')) { seitenBeobachten(); wiederAuf(); } }); beob.observe($('seiten'), { childList: true }); U().gesicht({ familie: 'sans' }).catch(() => {}); }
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
    if (laeuft || wechsel()) return; if (akt) { if (akt.z === z) return; if (geaendert(akt)) { const t = z.text, ok = await uebernehmen(); if (!ok) return; const neu = await bisSchicht(i, t); if (neu) neu.click(); return; } schliessen(); }
    if (!sigGefragt.has(S().doc.id) && TA().unterschrieben(S().bytes)) { const id = S().doc.id; if (!await frage(T('sigTitel'), T('sigText'), T('sigJa')) || !offen(id) || !knopf.isConnected || akt) return; sigGefragt.add(id); }   // vor dem ersten Schreiben, nicht erst danach
    const s = S(), g = lageIn(z, s.doc.pages[i]), px = el.clientHeight * g.h / 100, lage = el.querySelector('.wpp-ta-lage'), klein = px / 1.1 < 13;
    const box = document.createElement('div'); box.className = 'wpp-ta-box'; box.style.cssText = `left:${g.x}%;top:${g.y}%;min-width:${g.b}%;height:${g.h}%;font-size:${px / 1.1}px;color:${farbeCss(z)};background:${grundFarbe(el, g)};` + (Math.abs(g.winkel) > 0.05 ? `transform:rotate(${g.winkel}deg)` : '');
    const pille = document.createElement('div'); pille.className = 'wpp-ta-pille'; pille.dataset.keinUe = ''; pille.dir = 'ltr'; const eingabe = document.createElement('input'); eingabe.type = 'text'; eingabe.value = z.text; eingabe.className = 'wpp-ta-feld'; eingabe.setAttribute('aria-label', T('feld')); eingabe.autocomplete = 'off'; eingabe.spellcheck = false; eingabe.setAttribute('enterkeyhint', 'done');
    const spiegel = document.createElement('span'); spiegel.className = 'wpp-ta-spiegel'; spiegel.textContent = z.text; box.append(spiegel); if (!klein) box.append(eingabe);
    pille.innerHTML = `<button type="button" class="wpp-ta-k ok" data-ta-ok aria-label="${esc(T('ok'))}" title="${esc(T('ok'))}">✓</button><button type="button" class="wpp-ta-k" data-ta-weg aria-label="${esc(T('weg'))}" title="${esc(T('weg'))}">×</button>` + (z.art === 'scan' ? `<button type="button" class="wpp-ta-nur" data-ta-nur aria-pressed="false" title="${esc(T('nurInfo'))}">${esc(T('nur'))}</button>` : ''); if (klein) { pille.prepend(eingabe); pille.classList.add('gross'); }
    lage.dataset.offen = '1'; lage.classList.add('schreibt'); knopf.classList.add('auf'); lage.append(box); document.body.append(pille); akt = { el, i, z, box, pille, eingabe, spiegel, knopf, lage, id: s.doc.id, bytes: s.bytes };
    const f = z.schrift || { familie: 'sans' }; U().gesicht(f).then((n) => { box.style.fontFamily = `"${n}", sans-serif`; }).catch(() => {});
    eingabe.addEventListener('input', () => { spiegel.textContent = eingabe.value || ' '; pilleLage(); });
    eingabe.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); uebernehmen(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); schliessen(); } });
    pille.querySelector('[data-ta-ok]').onclick = () => uebernehmen(); pille.querySelector('[data-ta-weg]').onclick = () => schliessen(); const nur = pille.querySelector('[data-ta-nur]'); if (nur) nur.onclick = () => { akt.nurSchicht = !akt.nurSchicht; nur.setAttribute('aria-pressed', String(!!akt.nurSchicht)); eingabe.focus(); }; box.addEventListener('click', (e) => { e.stopPropagation(); eingabe.focus(); });
    pilleLage(); eingabe.focus({ preventScroll: false }); eingabe.setSelectionRange(eingabe.value.length, eingabe.value.length);
  }
  function pilleLage() { if (!akt) return; const r = akt.box.getBoundingClientRect(), p = akt.pille, vv = window.visualViewport, unten = vv ? vv.offsetTop + vv.height : innerHeight, w = p.offsetWidth, h = p.offsetHeight; let y = r.bottom + 6, x = r.left; if (y + h > unten - 4) y = r.top - h - 6;
    // Kleine Fassung (nur ✓ ×): rechts neben dem Text, damit die nächste Zeile frei bleibt
    const wz = $('wppWzLeiste'), wr = wz && !wz.hidden ? wz.getBoundingClientRect() : null, rand = wr && wr.left > innerWidth / 2 ? wr.left : innerWidth; if (!p.classList.contains('gross') && r.right + 10 + w < rand - 4) { x = r.right + 10; y = r.top + (r.height - h) / 2; }
    p.style.top = Math.round(Math.max(4, Math.min(unten - h - 4, y))) + 'px'; p.style.left = Math.round(Math.max(4, Math.min(innerWidth - w - 4, x))) + 'px'; }
  ['resize', 'scroll'].forEach((e) => window.addEventListener(e, () => pilleLage(), true)); if (window.visualViewport) window.visualViewport.addEventListener('resize', () => pilleLage());
  function schliessen() { if (!akt) return; const a = akt; akt = null; a.box.remove(); a.pille.remove(); a.knopf.classList.remove('auf'); a.lage.classList.remove('schreibt'); delete a.lage.dataset.offen; }
  /* Zeichnet der Kern dasselbe Dokument neu (Texterkennung fertig, Datei nachgesehen), verschwindet die Seite samt Eingabe: dieselbe Zeile wieder öffnen,
     mit dem, was schon geschrieben ist. */
  async function wiederAuf() {
    const a = akt; if (!a || a.el.isConnected || laeuft || !offen(a.id)) return; const wert = a.eingabe.value, von = a.eingabe.selectionStart, bis = a.eingabe.selectionEnd, nur = a.nurSchicht; schliessen();
    const b = await bisSchicht(a.i, a.z.text); if (!b || akt || !an || !offen(a.id)) { if (wert !== a.z.text) meldung(T('weiter') + ' ' + wert); return; }
    b.click(); if (!akt) return; akt.eingabe.value = wert; akt.eingabe.dispatchEvent(new Event('input')); akt.eingabe.setSelectionRange(von, bis); if (nur) { const k = akt.pille.querySelector('[data-ta-nur]'); if (k) k.click(); }
  }
  async function bisSchicht(i, text) { for (let n = 0; n < 60; n++) { await new Promise((r) => setTimeout(r, 50)); const b = [...document.querySelectorAll(`#seiten > .seite[data-i="${i}"] .wpp-ta-z`)].find((x) => x.getAttribute('aria-label') === T('zeile') + text); if (b) return b; } return null; }
  function frage(titel, text, ja) { return new Promise((fertig) => { const d = document.createElement('dialog'); d.className = 'wpp-ta-frage'; d.dataset.keinUe = ''; d.dir = spr() === 3 ? 'rtl' : 'ltr'; d.innerHTML = `<h2>${esc(titel)}</h2><p>${esc(text)}</p><div class="wpp-ta-frage-k"><button type="button" class="wpp-pille28" data-nein>${esc(T('abbrechen'))}</button><button type="button" class="wpp-pille28 wpp-ta-fertig" data-ja>${esc(ja)}</button></div>`; document.body.append(d); const zu = (w) => { d.close(); d.remove(); fertig(w); }; d.querySelector('[data-ja]').onclick = () => zu(true); d.querySelector('[data-nein]').onclick = () => zu(false); d.addEventListener('cancel', (e) => { e.preventDefault(); zu(false); }); d.showModal(); }); }

  /* ---------- Übernehmen ---------- */
  async function uebernehmen() {
    if (!akt || laeuft) return false; const a = akt, neu = a.eingabe.value.normalize('NFC').replace(/\s+$/, ''); if (!geaendert(a)) { schliessen(); return true; }
    laeuft = true; a.pille.classList.add('rechnet'); a.eingabe.readOnly = true;
    try {
      if (!offen(a.id) || S().bytes !== a.bytes) throw new Error('gewechselt');
      const e = await rechnen(a, neu); if (!e) return false;
      await ablegen(a, e, neu); return true;
    } catch (e) {
      console.warn('Text ändern', e); meldung(e.zuLang ? T('zuLang') : e.zeichen ? T('zeichen') + e.zeichen.join(' ') : /encrypt/i.test(e.message) ? T('verschluesselt') : T('fehler')); return false;
    } finally { laeuft = false; if (akt === a) { a.pille.classList.remove('rechnet'); a.eingabe.readOnly = false; } }
  }
  const sigGefragt = new Set();
  async function rechnen(a, neu) {
    const d = await lageDaten(a.i), auftrag = { bytes: a.bytes, seite: a.i, zeile: a.z, neu, mass: d.mass, woerter: d.woerter, gelesen: d.gelesen, zeilen: (await zeilenVon(a.i)).zeilen };
    if (a.nurSchicht) return TA().berichtigen(auftrag, U());
    const versuch = async (mehr) => { try { return await TA().aendern(Object.assign({}, auftrag, mehr), U()); } catch (e) {
      if (!e.zuLang || !e.moeglich || !await frage(T('engTitel'), T('engText', Math.round(e.moeglich.eng * e.moeglich.klein * 100)), T('engJa'))) { if (e.zuLang && e.moeglich) return null; throw e; } return TA().aendern(Object.assign({}, auftrag, mehr, { eng: true }), U()); } };
    if (a.z.art !== 'bild') try { return await versuch({}); } catch (e) { if (e.zuLang || e.zeichen || /encrypt/i.test(e.message)) throw e; console.warn('Text ändern: Notweg', e); TA().diag.grund = e.unsicher || e.message; }
    if (!await frage(T('bildTitel'), T('bildText', a.i + 1), T('bildJa'))) return null;
    return versuch({ alsBild: true });
  }

  /* ---------- Ablegen, Rückgängig, Original ---------- */
  async function vorschau(bytes) { try { const s = S().doc.pages[0], g = await U().zeichnen(bytes, 0, 260 / s.w); return g.c.toDataURL('image/jpeg', 0.7); } catch { return null; } }
  async function ablegen(a, e, neu) {
    if (e.gleich) { schliessen(); return; }
    const s = S(), rec = await recVon(a.id), recNeu = rec && Array.isArray(rec.seiten) ? Object.assign({}, rec, { seiten: rec.seiten.slice() }) : null;
    if (recNeu && e.woerter) recNeu.seiten[a.i] = e.woerter;
    if (!offen(a.id) || s.bytes !== a.bytes) throw new Error('gewechselt');
    const vorher = await DB().get('files', a.id + VOR).catch(() => null); if (!vorher && !alt('ohneOriginal')) { window.WPPOcr.loeschenMit(DB()); await DB().put('files', { id: a.id + VOR, bytes: a.bytes, texte: rec && rec.seiten ? rec.seiten : null, seiten: s.doc.pages.length }); }
    const thumb = a.i === 0 ? await vorschau(e.bytes) : null, altThumb = s.doc.thumb; // die Eingabe bleibt stehen, bis abgelegt und neu gezeichnet ist – sonst blitzt der alte Text auf
    try { await D().bytesAblegen(e.bytes, 'Text', a.bytes, recNeu); } catch (x) { if (!vorher) await DB().del('files', a.id + VOR); throw x; } await window.WPPDocAendern(a.id, (x) => { x.wppText = { am: new Date().toISOString() }; if (thumb) x.thumb = thumb; });
    schritte.push({ id: a.id, vor: a.bytes, nach: e.bytes, rec, thumb: thumb ? altThumb : null, erst: !vorher }); while (schritte.length > 20) schritte.shift(); if (akt === a) schliessen(); speicher = { bytes: null, seiten: new Map() };
    window.WPPText.letzte = { art: e.art, info: e.info || null }; if (offen(a.id)) { meldung((e.art === 'textschicht' ? T('berichtigt') : neu ? T('geaendert') : T('geloescht')) + (e.hinweise && e.hinweise.length ? ' ' + e.hinweise.map((h) => T('h_' + h)).join(' ') : ''), rueckgaengig); if (an) { seitenBeobachten(); leisteBauen(); } }
  }
  async function rueckgaengig() {
    const l = schritte[schritte.length - 1], s = S(); if (!l || !offen(l.id)) return; if (s.bytes !== l.nach) { meldung(T('seitdem')); return; } if (laeuft) return; laeuft = true;
    try { if (akt) schliessen(); await D().bytesAblegen(l.vor, 'Text', l.nach, l.rec); schritte.pop(); await window.WPPDocAendern(l.id, (x) => { if (l.thumb) x.thumb = l.thumb; if (l.erst) delete x.wppText; }); if (l.erst) await DB().del('files', l.id + VOR); speicher = { bytes: null, seiten: new Map() }; meldung(T('zurueck')); if (an) { seitenBeobachten(); leisteBauen(); } } catch (e) { console.warn(e); meldung(T('seitdem')); } finally { laeuft = false; }
  }
  async function originalZurueck() {
    const s = S(), id = s.doc.id, v = await DB().get('files', id + VOR).catch(() => null); if (!v || laeuft) return; if (v.seiten !== s.doc.pages.length) { meldung(T('origFeld')); return; } const l = schritte[schritte.length - 1], nurText = l && l.id === id && l.nach === s.bytes && schritte.filter((x) => x.id === id).every((x, k, r) => !k || r[k - 1].nach === x.vor) && schritte.find((x) => x.id === id).erst;
    if (!await frage(T('origTitel'), T('origText') + (nurText ? '' : T('origMehr')), T('origJa')) || !offen(id)) return; laeuft = true;
    try { if (akt) schliessen(); const rec = await recVon(id), bytes = new Uint8Array(v.bytes); let texte = v.texte; if (rec && !texte) { texte = []; for (let k = 0; k < v.seiten; k++) texte.push(await TA().woerterVon(bytes, k, U())); } // aus einer Sicherung: Seitentext neu lesen
      await D().bytesAblegen(bytes, 'Text', s.bytes, rec ? Object.assign({}, rec, { seiten: texte }) : null); const thumb = await vorschau(bytes); await window.WPPDocAendern(id, (x) => { delete x.wppText; if (thumb) x.thumb = thumb; }); await DB().del('files', id + VOR); for (let k = schritte.length - 1; k >= 0; k--) if (schritte[k].id === id) schritte.splice(k, 1); speicher = { bytes: null, seiten: new Map() }; meldung(T('origDa')); if (an) { seitenBeobachten(); leisteBauen(); } } catch (e) { console.warn(e); meldung(T('fehler')); } finally { laeuft = false; }
  }
  // Texterkennung fertig, während das Werkzeug an ist: die Zeilen kommen dazu
  document.addEventListener('wpp:textstand', (e) => { if (an && offen(e.detail.id)) seitenBeobachten(); });
  document.addEventListener('keydown', (e) => { if (!an) return; if (e.key === 'Escape' && !akt && !document.querySelector('dialog[open]')) setzen(false); if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) { e.preventDefault(); rueckgaengig(); } });
  // Dokument gewechselt oder verlassen: Werkzeug aus, eine offene Zeile wird nicht ins nächste Dokument getragen
  let zuletzt = null; function wechsel() { const ed = $('sc-ed'), s = S(), j = s && s.doc && ed && ed.classList.contains('on') ? s.doc.id : null; if (j === zuletzt) return false; zuletzt = j; if (!an) return false; if (akt) schliessen(); an && setzen(false); return true; }
  function wache() { if ($('sc-ed')) setInterval(wechsel, 200); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wache, { once: true }); else wache();
  window.WPPText = { get an() { wechsel(); return an; }, setzen, umschalten: () => { wechsel(); setzen(!an); }, zeilen: zeilenVon, rueckgaengig, originalZurueck, get schritte() { return schritte.length; }, get offen() { return !!akt; }, get laeuft() { return laeuft; }, get letzterScan() { return TA().diag.letzterScan; }, get letztePruefung() { return TA().diag.letztePruefung; }, get neigung() { return TA().diag.neigung; }, get grund() { return TA().diag.grund; }, VOR };
})();

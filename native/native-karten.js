/* Bibliothek 1.0.31 (Klaus' Gerätetest 1.0.30 am Tablet, 22.12.2026): „50 Dokumente überblicken“.
 *  1 KACHELN: so breit wie das Seitenbild, darunter Name (gekürzt) und EINE kleine Zeile „5 S. · 15.12.“; bei Sortierung nach Brief noch
 *    Absender · Frist. Alles Weitere (voller Name, Seiten, Felder, Ordner, Brief, Prüfstand, Bildbeschreibung, Werkzeuge) im „⋯“:
 *    am Tablet ein Blatt über den Nachbarn (die Reihen springen nicht), am Handy wie bisher unter der Zeile.
 *  2 „Verdächtiger Inhalt“ ist ein Zeichen ⚠ auf dem Bild; ein Tipp öffnet den Prüfbericht des Kerns.
 *  3 VORSCHAU: Maus über der Kachel zeigt die erste Seite groß und scharf neben der Kachel (nie unter dem Zeiger); Touch: „⋯“ → „Vorschau“.
 *  4 AUSWAHL-LEISTE: einzeilig, bleibt unter dem Kopf stehen; Erklärsatz hinter ⓘ, „Prüfen (n)“ nur, wenn es etwas zu prüfen gibt.
 * Der Kern bleibt byte-gleich: seine Knöpfe werden verschoben oder angetippt, nicht nachgebaut. Aufgerufen aus native-bibliothek.js. */
(() => {
  'use strict';
  if (window.WPPKarten) return;
  const W = () => window.__wfpdf || null, $ = id => document.getElementById(id);
  const spr = () => String(document.documentElement.lang || 'de').slice(0, 2).toLowerCase();
  const idx = () => Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(spr()));
  const T = {
    mehr: ['Mehr zu „{t}“: Angaben, Vorschau, Ordner, Kopie, Teilen, Löschen, Prüfung', 'More for “{t}”: details, preview, folder, copy, share, delete, check', 'Ещё для «{t}»: сведения, просмотр, папка, копия, отправить, удалить, проверка', 'المزيد لـ «{t}»: التفاصيل، معاينة، مجلد، نسخة، مشاركة، حذف، فحص'],
    weniger: ['Weniger zu „{t}“', 'Less for “{t}”', 'Меньше для «{t}»', 'أقل لـ «{t}»'],
    offen: ['noch nicht geprüft', 'not checked yet', 'ещё не проверено', 'لم يُفحص بعد'],
    warnung: ['Verdächtiger Inhalt – Prüfbericht ansehen', 'Suspicious content – view check report', 'Подозрительное содержимое – открыть отчёт', 'محتوى مشبوه – عرض تقرير الفحص'],
    laeuft: ['Wird gelesen und geprüft', 'Being read and checked', 'Читается и проверяется', 'تجري القراءة والفحص'],
    vorschau: ['Vorschau', 'Preview', 'Просмотр', 'معاينة'], schliessen: ['Schließen', 'Close', 'Закрыть', 'إغلاق'], oeffnen: ['Öffnen', 'Open', 'Открыть', 'فتح'],
    vorschauFehlt: ['Diese Seite lässt sich nicht anzeigen.', 'This page cannot be shown.', 'Эту страницу нельзя показать.', 'لا يمكن عرض هذه الصفحة.'],
    seiteEins: ['Seite 1 von „{t}“', 'Page 1 of “{t}”', 'Страница 1: «{t}»', 'الصفحة 1 من «{t}»'],
    kurz: ['{n} S.', '{n} p.', '{n} с.', '{n} ص'],
    angelegt: ['Angelegt {d}', 'Added {d}', 'Добавлено {d}', 'أُضيف {d}'], geaendert: ['Geändert {d}', 'Changed {d}', 'Изменено {d}', 'تغيّر {d}'], brief: ['Brief {d}', 'Letter {d}', 'Письмо {d}', 'رسالة {d}'],
    seiten: ['{n} Seiten', '{n} pages', 'Страниц: {n}', 'الصفحات: {n}'], seite: ['1 Seite', '1 page', '1 страница', 'صفحة واحدة'], felder: ['{n} Felder', '{n} fields', 'Полей: {n}', 'الحقول: {n}'], feld: ['1 Feld', '1 field', '1 поле', 'حقل واحد'],
    ordner: ['Ordner: {t}', 'Folder: {t}', 'Папка: {t}', 'المجلد: {t}'], kundennr: ['Kundennummer {t}', 'Customer no. {t}', 'Номер клиента {t}', 'رقم العميل {t}'],
    stufe2: ['Frist', 'Deadline', 'Срок', 'موعد'], stufe3: ['Letzte Mahnung', 'Final notice', 'Последнее напоминание', 'إنذار أخير'],
    stufe2lang: ['Frist oder Mahnung', 'Deadline or reminder', 'Срок или напоминание', 'موعد أو تذكير'], stufe3lang: ['Letzte Mahnung oder Kündigung', 'Final notice or termination', 'Последнее напоминание или расторжение', 'إنذار أخير أو إنهاء'],
    nurFotos: ['Nur beschriebene Fotos', 'Only described photos', 'Только фото с описанием', 'الصور الموصوفة فقط'], alleZeigen: ['Alle Dokumente zeigen', 'Show all documents', 'Показать все документы', 'عرض كل المستندات'],
    keinFoto: ['Hier ist kein Foto mit Bildbeschreibung.', 'There is no photo with a description here.', 'Здесь нет фото с описанием.', 'لا توجد هنا صورة لها وصف.'],
    nochDa: ['Gezeigt werden gerade nur beschriebene Fotos. Deine Dokumente ({n}) sind alle noch da.', 'Only described photos are shown right now. Your documents ({n}) are all still there.', 'Сейчас показаны только фото с описанием. Все твои документы ({n}) на месте.', 'تُعرض الآن الصور الموصوفة فقط. كل مستنداتك ({n}) ما زالت موجودة.'],
    wahlHilfe: ['So geht die Auswahl', 'How selecting works', 'Как работает выбор', 'كيف يعمل التحديد'],
    wahlTipp: ['Tippen wählt. Lange drücken und ziehen wählt mehrere. Auf einen Ordner ziehen verschiebt.', 'Tap to select. Press, hold and drag to select several. Drag onto a folder to move.', 'Нажмите, чтобы выбрать. Удерживайте и тяните, чтобы выбрать несколько. Перетащите на папку, чтобы переместить.', 'انقر للتحديد. اضغط مطولًا واسحب لتحديد عدة مستندات. اسحب إلى مجلد للنقل.'],
    pruefen: ['Prüfen ({n})', 'Check ({n})', 'Проверить ({n})', 'فحص ({n})'], einordnen: ['Einordnen ({n})', 'Sort ({n})', 'Упорядочить ({n})', 'ترتيب ({n})']
  };
  const t = (k, o = {}) => String((T[k] || [k])[idx()] ?? T[k][0]).replace(/\{(\w+)\}/g, (_, n) => o[n] ?? '');
  const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };
  const attr = (e, a, v) => { if (e && e.getAttribute(a) !== String(v)) e.setAttribute(a, String(v)); };
  const textSetzen = (e, s) => { if (e.textContent !== s) e.textContent = s; };
  const versteckt = (e, v) => { if (e && e.hidden !== v) e.hidden = v; };
  const schmal = () => innerWidth <= 600;
  const GEBIET = { de: 'de-DE', en: 'en-GB', ru: 'ru-RU', ar: 'ar' };
  const datum = iso => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''), d = m ? new Date(+m[1], m[2] - 1, +m[3]) : new Date(iso || NaN); return isNaN(d) ? null : d; };
  const kurzDatum = d => d.toLocaleDateString(GEBIET[spr()] || 'de-DE', d.getFullYear() === new Date().getFullYear() ? { day: '2-digit', month: '2-digit' } : { day: '2-digit', month: '2-digit', year: '2-digit' });
  const langDatum = d => d.toLocaleDateString(GEBIET[spr()] || 'de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const sortierung = () => W()?.EINST?.sortierung || 'neu';

  /* ---------- 1 Kachel ---------- */
  /** Datum der kleinen Zeile: das, wonach sortiert ist (Brief, Änderung), sonst der Tag, an dem das Dokument hier angelegt wurde. */
  function datumVon(d) {
    const s = sortierung(), b = datum(d.briefkopf?.datum?.wert);
    if (s === 'brief' || W()?.S?.thema) return b ? ['brief', b] : null;
    const x = s === 'neu' ? ['geaendert', datum(d.updatedAt || d.createdAt)] : ['angelegt', datum(d.createdAt)];
    return x[1] ? x : null;
  }
  const stufe = d => d.briefkopf?.wichtigkeit?.stufe || 0;
  function zeileText(k, d) {
    const z = datumVon(d), gr = sortierung() === 'groesse' ? (/[\d.,]+\s?[KMG]B/.exec(k.querySelector('.dok-info > .dok-meta:not(.wpp-dok-zeile):not(.dok-brief)')?.textContent || '') || [])[0] : '';
    return [t('kurz', { n: (d.pages || []).length }), gr || (z ? kurzDatum(z[1]) : '')].filter(Boolean).join(' · ');
  }
  function kachel(k, d) {
    const info = k.querySelector('.dok-info'), name = k.querySelector('.dok-name'); if (!info || !name) return;
    let z = info.querySelector(':scope > .wpp-dok-zeile');
    if (!z) { z = el('div', 'dok-meta wpp-dok-zeile'); z.dataset.keinUe = ''; name.after(z); }
    textSetzen(z, zeileText(k, d)); const dt = datumVon(d); attr(z, 'title', dt ? t(dt[0], { d: langDatum(dt[1]) }) : '');
    // Absender · Frist nur, wenn nach Brief sortiert (oder nach Thema gefiltert) ist – dann zeigt der Kern seine Briefzeile
    const zeigBrief = !!info.querySelector('.dok-brief') || !!k.querySelector('.wpp-dok-blatt .dok-brief');
    let b = info.querySelector(':scope > .wpp-dok-brief');
    if (zeigBrief && !b) { b = el('div', 'dok-meta wpp-dok-brief'); b.dataset.keinUe = ''; z.after(b); }
    if (b) { const s = stufe(d), text = [d.briefkopf?.absender?.wert, s >= 2 ? t('stufe' + Math.min(3, s)) : ''].filter(Boolean).join(' · ') || '–'; textSetzen(b, text); attr(b, 'title', text === '–' ? '' : text); versteckt(b, !zeigBrief); b.toggleAttribute('data-frist', s >= 2); }
    // Prüfstand als Zeichen auf dem Bild
    const p = k.querySelector('.dok-pruefung'), st = p?.dataset.pruefung || '';
    let w = k.querySelector(':scope > .wpp-dok-warn');
    if (st === 'warnung' || st === 'laeuft') {
      if (!w) { w = el('button', 'wpp-dok-warn'); w.type = 'button'; w.dataset.keinUe = ''; k.append(w);
        w.addEventListener('click', ev => { ev.stopPropagation(); k.querySelector('.dok-pruefung[data-pruefung="warnung"]')?.click(); }); }
      if (w.dataset.stand !== st + idx()) { w.dataset.stand = st + idx(); w.replaceChildren(st === 'warnung' ? document.createTextNode('⚠\uFE0E') : el('span', 'pruef-dreh')); w.disabled = st !== 'warnung'; attr(w, 'aria-label', t(st)); attr(w, 'title', t(st)); }
    } else if (w) w.remove();
    // „⋯“
    let m = k.querySelector(':scope > .wpp-dok-mehr');
    if (!m) {
      m = el('button', 'wpp-dok-mehr'); m.type = 'button'; m.dataset.keinUe = ''; m.append(el('span', null, '⋯')); m.addEventListener('click', ev => { ev.stopPropagation(); vorschauWeg(); blattSetzen(k, !k.classList.contains('wpp-auf')); }); k.append(m);
      // Die ganze Kachel (Name, Angaben) öffnet das Dokument – nicht nur das Bild.
      info.addEventListener('click', ev => { if (ev.target.closest('button, a, input, select, textarea, .dok-akt, .wpp-dok-blatt, [data-fundzeilen]')) return; k.querySelector('.dok-bild[data-auf]')?.click(); });
    }
    const ungeprueft = st === 'offen'; let pt = m.querySelector('.wpp-dok-offen');
    if (ungeprueft && !pt) { pt = el('i', 'wpp-dok-offen'); pt.setAttribute('aria-hidden', 'true'); m.append(pt); } else if (!ungeprueft && pt) pt.remove();
    const auf = k.classList.contains('wpp-auf'), wort = auf ? t('weniger', { t: d.name }) : t('mehr', { t: d.name }) + (ungeprueft ? ' – ' + t('offen') : '');
    attr(m, 'aria-expanded', auf); attr(m, 'aria-label', wort); attr(m, 'title', wort);
    if (auf) blattFuellen(k, d);
  }

  /* ---------- Blatt „⋯“ ---------- */
  function blattFuellen(k, d) {
    let b = k.querySelector(':scope > .wpp-dok-blatt');
    if (!b) {
      b = el('div', 'wpp-dok-blatt'); for (const ev of ['pointerdown', 'click', 'contextmenu']) b.addEventListener(ev, e => e.stopPropagation());
      const an = el('div', 'wpp-db-angaben'); an.dataset.keinUe = '';
      const v = el('button', 'wpp-db-vorschau'); v.type = 'button'; v.dataset.keinUe = ''; v.dataset.wppVorschau = ''; v.addEventListener('click', () => vorschauGross(k.dataset.id));
      b.append(an, v); k.append(b);
    }
    const ord = W().S.ordner.find(o => o.id === d.folderId), n = (d.pages || []).length, f = (d.fields || []).length, bk = d.briefkopf || {}, bd = datum(bk.datum?.wert), cr = datum(d.createdAt), up = datum(d.updatedAt);
    const zeilen = [n === 1 ? t('seite') : t('seiten', { n }), f ? (f === 1 ? t('feld') : t('felder', { n: f })) : '', ord ? t('ordner', { t: ord.name }) : '', cr ? t('angelegt', { d: langDatum(cr) }) : '', up && cr && langDatum(up) !== langDatum(cr) ? t('geaendert', { d: langDatum(up) }) : '',
      bd ? t('brief', { d: langDatum(bd) }) : '', bk.absender?.wert || '', bk.thema?.wert || '', stufe(d) >= 2 ? t('stufe' + Math.min(3, stufe(d)) + 'lang') : ''].filter(Boolean);
    const an = b.querySelector('.wpp-db-angaben'), stand = JSON.stringify([d.name, zeilen]);
    if (an.dataset.stand !== stand) { an.dataset.stand = stand; an.replaceChildren(el('b', null, d.name), ...zeilen.map(z => el('span', null, z))); }
    textSetzen(b.querySelector('[data-wpp-vorschau]'), t('vorschau'));
    // Teile des Kerns hineinholen (gleiche Knoten, gleiche Handler): Briefkopf ändern, Prüfstand, Bildbeschreibung, Werkzeuge
    for (const s of ['.dok-info > .dok-brief', '.dok-info > .dok-pruefung', '.dok-info > .bild-feld', ':scope > .dok-akt']) for (const x of k.querySelectorAll(s)) b.append(x);
    const akt = b.querySelector('.dok-akt'); if (akt && b.lastElementChild !== akt) b.append(akt);
  }
  function blattLage(k) {
    const b = k.querySelector(':scope > .wpp-dok-blatt'); if (!b) return;
    if (schmal()) { b.style.removeProperty('left'); b.style.removeProperty('top'); b.style.removeProperty('bottom'); return; }
    const r = k.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, x = Math.max(8, Math.min(r.right - w, innerWidth - w - 8));
    b.style.left = Math.round(x - r.left - 1) + 'px';
    if (r.bottom + 4 + h > innerHeight - 8 && r.bottom - 34 - h > 8) { b.style.top = 'auto'; b.style.bottom = '2.25rem'; } else { b.style.bottom = 'auto'; b.style.top = 'calc(100% - .25rem)'; }
  }
  function blattSetzen(k, auf) {
    for (const x of document.querySelectorAll('#dokGitter > .dok.wpp-auf')) if (x !== k) { x.classList.remove('wpp-auf'); neuEine(x); }
    k.classList.toggle('wpp-auf', auf); neuEine(k); if (auf) { blattLage(k); if (schmal()) k.querySelector('.wpp-dok-blatt')?.scrollIntoView({ block: 'nearest' }); }
  }
  const neuEine = k => { const d = W()?.S?.docs?.find(x => x.id === k.dataset.id); if (d) kachel(k, d); };
  const offeneKarte = () => document.querySelector('#dokGitter > .dok.wpp-auf');
  document.addEventListener('pointerdown', ev => { const k = offeneKarte(); if (k && !schmal() && !ev.target.closest?.('.wpp-dok-blatt, .wpp-dok-mehr, .dlg-grund, dialog')) blattSetzen(k, false); }, true);
  document.addEventListener('keydown', ev => { if (ev.key !== 'Escape') return; vorschauWeg(); const k = offeneKarte(); if (k && !document.querySelector('dialog[open], .dlg-grund')) { blattSetzen(k, false); k.querySelector('.wpp-dok-mehr')?.focus(); } });
  addEventListener('resize', () => { const k = offeneKarte(); if (k) blattLage(k); });

  function anpassen() {
    const g = $('dokGitter'), S = W()?.S; if (!g || !S) return;
    const karten = g.querySelectorAll(':scope > .dok'); if (karten.length) { const docs = new Map(S.docs.map(d => [d.id, d])); for (const k of karten) { const d = docs.get(k.dataset.id); if (d) kachel(k, d); } }
    if (V.karte && !V.karte.isConnected) vorschauWeg();
    wahlLeiste(); fotoFilter();
  }

  /* ---------- 3 Vorschau: erste Seite groß und scharf ---------- */
  const V = { karte: null, uhr: 0, el: null }, BILDER = new Map();   // id|Stand → Promise<{ url, b, h }>
  const VERZUG = 350, BREITE = 1400, MAX_BILDER = 24;
  let folge = Promise.resolve();
  /** Eine Seite nach der anderen zeichnen; wer nicht mehr gefragt ist (Maus schon weiter), wird übersprungen. */
  function seiteEins(d, nochGefragt) {
    const key = d.id + '|' + (d.updatedAt || '') + '|' + JSON.stringify(d.pages?.[0] || '').length;
    if (BILDER.has(key)) { const p = BILDER.get(key); BILDER.delete(key); BILDER.set(key, p); return p; }
    const p = folge.catch(() => {}).then(async () => {
      if (!nochGefragt()) throw Object.assign(new Error('weiter'), { weiter: true });
      const bytes = await window.WFP.DB.getFile(d.id); if (!bytes) throw new Error('keine Datei');
      if (!nochGefragt()) throw Object.assign(new Error('weiter'), { weiter: true });
      const pdf = await window.pdfjsLib.getDocument({ data: bytes.slice(0) }).promise;
      try {
        const s = await pdf.getPage(1), v1 = s.getViewport({ scale: 1 }), v = s.getViewport({ scale: BREITE / Math.max(v1.width, v1.height * 0.7) });
        const c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        await s.render({ canvasContext: x, viewport: v }).promise;
        const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9)), erg = { url: URL.createObjectURL(blob), b: c.width, h: c.height }; c.width = c.height = 0; return erg;
      } finally { pdf.destroy(); }
    });
    folge = p.catch(() => {}); BILDER.set(key, p); p.catch(() => { if (BILDER.get(key) === p) BILDER.delete(key); });
    while (BILDER.size > MAX_BILDER) { const [a, alt] = BILDER.entries().next().value; BILDER.delete(a); alt.then(e => URL.revokeObjectURL(e.url), () => {}); }
    return p;
  }
  const verhaeltnis = d => { const p = d.pages?.[0]; return p && p.w && p.h ? p.w / p.h : 0.707; };
  function legende(d) {
    const bk = d.briefkopf || {}, bd = datum(bk.datum?.wert), cr = datum(d.createdAt), n = (d.pages || []).length, f = el('div', 'wpp-vs-text'); f.dataset.keinUe = '';
    f.append(el('b', null, d.name), el('span', null, [n === 1 ? t('seite') : t('seiten', { n }), bd ? t('brief', { d: langDatum(bd) }) : cr ? t('angelegt', { d: langDatum(cr) }) : '', bk.absender?.wert, stufe(d) >= 2 ? t('stufe' + Math.min(3, stufe(d)) + 'lang') : ''].filter(Boolean).join(' · ')));
    return f;
  }
  function bildBauen(d, gefragt) {
    const i = el('img', 'wpp-vs-bild'); i.alt = t('seiteEins', { t: d.name }); i.draggable = false; if (d.thumb) i.src = d.thumb; i.dataset.scharf = 'nein';
    const holen = () => seiteEins(d, gefragt).then(e => { if (gefragt()) { i.src = e.url; i.dataset.scharf = 'ja'; i.dataset.breite = e.b; } }, e => { if (!gefragt()) return; if (e.weiter) return holen(); { i.dataset.scharf = 'fehler'; if (!d.thumb) i.replaceWith(el('p', 'wpp-vs-fehlt', t('vorschauFehlt'))); } });
    void holen(); return i;
  }
  function vorschauWeg() { clearTimeout(V.uhr); V.karte = null; if (V.el) { V.el.remove(); V.el = null; } }
  function vorschauZeigen(k) {
    const d = W()?.S?.docs?.find(x => x.id === k.dataset.id); if (!d || !k.isConnected || document.body.classList.contains('zieht') || document.querySelector('dialog[open], .dlg-grund') || k.classList.contains('wpp-auf')) return;
    const r = k.getBoundingClientRect(), rand = 12, links = r.left - 2 * rand, rechts = innerWidth - r.right - 2 * rand, platz = Math.max(links, rechts), textH = 52;
    const q = verhaeltnis(d), h = Math.min(innerHeight - 2 * rand - textH, 1000), b = Math.floor(Math.min(platz, h * q, 900)); if (b < 200) return;
    const e = V.el = el('div', 'wpp-vorschau'); e.setAttribute('aria-hidden', 'true'); e.style.width = b + 'px';
    const bild = bildBauen(d, () => V.el === e); bild.style.height = Math.round(b / q) + 'px'; e.append(bild, legende(d)); document.body.append(e);
    const eh = e.offsetHeight, oben = Math.max(rand, Math.min(r.top + r.height / 2 - eh / 2, innerHeight - eh - rand));
    e.style.top = Math.round(oben) + 'px'; e.style.left = Math.round(rechts >= links ? r.right + rand : r.left - rand - b) + 'px';
  }
  document.addEventListener('pointerover', ev => {
    if (ev.pointerType !== 'mouse') return;
    const k = ev.target.closest?.('#dokGitter > .dok') || null; if (k === V.karte) return;
    vorschauWeg(); if (!k || ev.buttons || ev.target.closest('.wpp-dok-blatt')) return;
    V.karte = k; V.uhr = setTimeout(() => { if (V.karte === k) vorschauZeigen(k); }, VERZUG);
  });
  document.addEventListener('pointerdown', () => { if (V.karte || V.el) { const k = V.karte; vorschauWeg(); V.karte = k; } }, true);   // Klick öffnet, Ziehen wählt – die Vorschau kommt erst bei der nächsten Kachel wieder
  addEventListener('scroll', vorschauWeg, { passive: true, capture: true }); addEventListener('blur', vorschauWeg); document.documentElement.addEventListener('pointerleave', vorschauWeg);
  /** Für Touch und Tastatur: dieselbe Seite im Fenster. */
  function vorschauGross(id) {
    const d = W()?.S?.docs?.find(x => x.id === id); if (!d) return; vorschauWeg();
    const g = el('dialog', 'wpp-vorschau-dialog'); g.dataset.keinUe = ''; g.setAttribute('aria-label', t('seiteEins', { t: d.name }));
    const kopf = el('div', 'wpp-vd-kopf'), auf = el('button', 'wpp-vd-auf', t('oeffnen')), zu = el('button', 'wpp-vd-zu', '×'); auf.type = zu.type = 'button'; zu.setAttribute('aria-label', t('schliessen')); zu.title = t('schliessen');
    kopf.append(legende(d), auf, zu); g.append(kopf, bildBauen(d, () => g.isConnected)); document.body.append(g);
    zu.onclick = () => g.close(); auf.onclick = () => { g.close(); W().oeffneDok(id); }; g.addEventListener('click', ev => { if (ev.target === g) g.close(); }); g.addEventListener('close', () => g.remove()); g.showModal();
  }

  /* ---------- 4 Auswahl-Leiste ---------- */
  /** „📤 Teilen“ → Zeichen + Wort in je einem Element; ohne Platz (schmal) bleibt das Zeichen stehen, der Name im aria-label. „Alle“ hat kein Zeichen und bleibt Wort. */
  function wortTrennen(e) {
    for (const x of [...e.childNodes]) {
      if (x.nodeType !== 3 || !x.nodeValue.trim()) continue;
      const m = /^([^\p{L}]*)([\s\S]*)$/u.exec(x.nodeValue.trim()); if (!m[1].trim() && !x.previousElementSibling?.matches('svg, .ic-strich, .wpp-wl-zeichen')) continue;
      const w = el('span', 'wpp-wl-wort', m[2]), z = el('span', 'wpp-wl-zeichen', m[1].trim()); w.dataset.keinUe = z.dataset.keinUe = ''; if (m[1].trim()) x.replaceWith(z, w); else x.replaceWith(w);
    }
  }
  function wahlLeiste() {
    const l = $('wahlLeiste'), kopf = document.querySelector('header.kopf'); if (!l) return;
    if (kopf) { const h = Math.round(kopf.getBoundingClientRect().height) + 'px'; if (l.style.getPropertyValue('--wpp-kopf-h') !== h) l.style.setProperty('--wpp-kopf-h', h); }
    document.documentElement.classList.toggle('wpp-waehlt', !l.hidden); if (l.hidden) return;
    const zahl = l.querySelector('[data-wahl-zahl]');
    // Wort der Knöpfe in ein eigenes Element: am Handy bleibt nur das Zeichen (Name im aria-label)
    for (const b of l.querySelectorAll('button.knopf:not(.wpp-wl)')) {
      b.classList.add('wpp-wl'); wortTrennen(b);
    }
    if (zahl && !zahl.querySelector('.wpp-wl-wort')) wortTrennen(zahl);
    for (const b of l.querySelectorAll('button.wpp-wl')) { const w = (b.querySelector('.wpp-wl-wort')?.textContent || b.textContent).trim(); if (w) { attr(b, 'aria-label', w); attr(b, 'title', w); } }
    const ende = l.querySelector('[data-wahl-ende]');
    for (const [art, sel] of [['pruefen', '[data-pruefen]'], ['einordnen', '[data-einordnen]']]) {
      const kern = document.querySelector('#pruefAlle ' + sel + ':not([disabled])'), z = kern && +(/\((\d+)\)/.exec(kern.textContent) || [])[1] || 0; let b = l.querySelector('[data-wpp-wl="' + art + '"]');
      if (!z) { if (b) b.remove(); continue; }
      if (!b) { b = el('button', 'knopf klein wpp-wl wpp-wl-eigen'); b.type = 'button'; b.dataset.keinUe = ''; b.dataset.wppWl = art; b.addEventListener('click', () => document.querySelector('#pruefAlle ' + sel)?.click()); ende ? ende.before(b) : l.append(b); }
      const wort = t(art, { n: z }); if (b.dataset.stand !== wort) { b.dataset.stand = wort; b.replaceChildren(el('span', 'wpp-wl-zeichen', art === 'pruefen' ? '🛡 ' + z : '🗃 ' + z), el('span', 'wpp-wl-wort', wort)); attr(b, 'aria-label', wort); attr(b, 'title', wort); }
    }
    let i = l.querySelector('.wpp-wl-info');
    if (!i) { i = el('button', 'wpp-wl-info', 'ⓘ'); i.type = 'button'; i.dataset.keinUe = ''; i.addEventListener('click', () => W()?.dlg?.toast?.(t('wahlTipp'))); l.append(i); }
    attr(i, 'aria-label', t('wahlHilfe')); attr(i, 'title', t('wahlTipp'));
  }

  /* ---------- 6 „Nur beschriebene Fotos“ ----------
     Der Schalter des Kerns blieb über den Neustart an, die Dokumente schienen weg. Jetzt: nach dem Start ist er aus; ist er an, steht über
     den Karten „Nur beschriebene Fotos ✕“, und der leere Zustand sagt, dass alles noch da ist. */
  let filterGeprueft = false, filterChip = null;
  function fotoFilter() {
    const B = window.WFP?.Bild, g = $('dokGitter'); if (!B?.filterAn || !g) return;
    if (!filterGeprueft) { filterGeprueft = true; if (B.filterAn()) { B.filterSetzen(false); return; } }
    const an = B.filterAn();
    if (!filterChip) { filterChip = el('button', 'wpp-foto-filter'); filterChip.type = 'button'; filterChip.id = 'wppFotoFilter'; filterChip.dataset.keinUe = ''; filterChip.addEventListener('click', () => B.filterSetzen(false)); g.before(filterChip); }
    const leer = g.querySelector('[data-bildleer]'); versteckt(filterChip, !an || !!leer);
    if (an) { textSetzen(filterChip, t('nurFotos') + ' ✕'); attr(filterChip, 'aria-label', t('nurFotos') + ' – ' + t('alleZeigen')); attr(filterChip, 'title', t('alleZeigen')); }
    if (leer && leer.dataset.wppStand !== String(idx())) {
      const knopf = leer.querySelector('[data-bildfilterweg]'), n = W()?.S?.docs?.length || 0; leer.dataset.wppStand = String(idx()); leer.dataset.keinUe = '';
      knopf.classList.add('rot'); knopf.textContent = t('alleZeigen'); const satz = el('p', 'wpp-leer-satz', t('nochDa', { n }));
      leer.replaceChildren(el('b', null, t('keinFoto')), satz, knopf);
    }
  }

  window.WPPKarten = Object.freeze({ anpassen, vorschauGross, vorschauWeg, VERZUG, bilder: () => BILDER.size });
})();

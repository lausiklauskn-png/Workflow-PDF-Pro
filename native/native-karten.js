/* Bibliothek 1.0.31 (Klaus' Gerätetest 1.0.30 am Tablet, 22.12.2026): „50 Dokumente überblicken“.
 *  1 KACHELN: so breit wie das Seitenbild, darunter Name (gekürzt) und EINE kleine Zeile „5 S. · 15.12.“; bei Sortierung nach Brief noch
 *    Absender · Frist. Alles Weitere (voller Name, Seiten, Felder, Ordner, Brief, Prüfstand, Bildbeschreibung, Werkzeuge) im „⋯“:
 *    am Tablet ein Blatt über den Nachbarn (die Reihen springen nicht), am Handy wie bisher unter der Zeile.
 *  2 „Verdächtiger Inhalt“ ist ein Zeichen ⚠ auf dem Bild; ein Tipp öffnet den Prüfbericht des Kerns.
 *  3 GROSS: ruht die Maus 200 ms, wächst die Kachel selbst an Ort und Stelle (scharfe erste Seite, voller Name, Knöpfe); das Raster bleibt stehen.
 *    Handy: Tipp auf das Seitenbild; Tablet mit Finger: „⋯“ → „Vergrößern“; Tastatur: Leertaste auf dem Bild.
 *  4 AUSWAHL-LEISTE: einzeilig, bleibt unter dem Kopf stehen; Erklärsatz hinter ⓘ, „Prüfen (n)“ nur, wenn es etwas zu prüfen gibt.
 * Der Kern bleibt byte-gleich: seine Knöpfe werden verschoben oder angetippt, nicht nachgebaut. Aufgerufen aus native-bibliothek.js. */
(() => {
  'use strict';
  if (window.WPPKarten) return;
  const W = () => window.__wfpdf || null, $ = id => document.getElementById(id);
  const spr = () => String(document.documentElement.lang || 'de').slice(0, 2).toLowerCase();
  const idx = () => Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(spr()));
  const T = {
    mehr: ['Mehr zu „{t}“: Angaben, Ordner, Kopie, Teilen, Löschen, Prüfung', 'More for “{t}”: details, folder, copy, share, delete, check', 'Ещё для «{t}»: сведения, папка, копия, отправить, удалить, проверка', 'المزيد لـ «{t}»: التفاصيل، مجلد، نسخة، مشاركة، حذف، فحص'],
    weniger: ['Weniger zu „{t}“', 'Less for “{t}”', 'Меньше для «{t}»', 'أقل لـ «{t}»'],
    offen: ['noch nicht geprüft', 'not checked yet', 'ещё не проверено', 'لم يُفحص بعد'],
    rest: ['Nicht aufgeräumt – ansehen', 'Not cleaned – view', 'Не очищено – посмотреть', 'لم يُنظَّف – عرض'],
    warnung: ['Verdächtiger Inhalt – Prüfbericht ansehen', 'Suspicious content – view check report', 'Подозрительное содержимое – открыть отчёт', 'محتوى مشبوه – عرض تقرير الفحص'],
    laeuft: ['Wird gelesen und geprüft', 'Being read and checked', 'Читается и проверяется', 'تجري القراءة والفحص'],
    vergroessern: ['Vergrößern', 'Enlarge', 'Увеличить', 'تكبير'],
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
    attr(name, 'lang', 'de');   // Silbentrennung: die Namen sind deutsch, auch wenn die App eine andere Sprache hat
    let z = info.querySelector(':scope > .wpp-dok-zeile');
    if (!z) { z = el('div', 'dok-meta wpp-dok-zeile'); z.dataset.keinUe = ''; name.after(z); }
    textSetzen(z, zeileText(k, d)); const dt = datumVon(d); attr(z, 'title', dt ? t(dt[0], { d: langDatum(dt[1]) }) : '');
    // Absender · Frist nur, wenn nach Brief sortiert (oder nach Thema gefiltert) ist – dann zeigt der Kern seine Briefzeile
    const zeigBrief = !!info.querySelector('.dok-brief') || !!k.querySelector('.wpp-dok-blatt .dok-brief');
    let b = info.querySelector(':scope > .wpp-dok-brief');
    if (zeigBrief && !b) { b = el('div', 'dok-meta wpp-dok-brief'); b.dataset.keinUe = ''; z.after(b); }
    if (b) { const s = stufe(d), text = [d.briefkopf?.absender?.wert, s >= 2 ? t('stufe' + Math.min(3, s)) : ''].filter(Boolean).join(' · ') || '–'; textSetzen(b, text); attr(b, 'title', text === '–' ? '' : text); versteckt(b, !zeigBrief); b.toggleAttribute('data-frist', s >= 2); }
    // Prüfstand als Zeichen auf dem Bild
    const p = k.querySelector('.dok-pruefung:not([data-pdf-rest])'), ps = p?.dataset.pruefung || '', st = ps !== 'warnung' && k.querySelector('[data-pdf-rest]') ? 'rest' : ps;
    let w = k.querySelector(':scope > .wpp-dok-warn');
    if (st === 'warnung' || st === 'laeuft' || st === 'rest') {
      if (!w) { w = el('button', 'wpp-dok-warn'); w.type = 'button'; w.dataset.keinUe = ''; k.append(w);
        w.addEventListener('click', ev => { ev.stopPropagation(); (k.querySelector('.dok-pruefung[data-pruefung="warnung"]') || k.querySelector('[data-pdf-rest]'))?.click(); }); }
      if (w.dataset.stand !== st + idx()) { w.dataset.stand = st + idx(); w.replaceChildren(st !== 'laeuft' ? document.createTextNode('⚠\uFE0E') : el('span', 'pruef-dreh')); w.disabled = st === 'laeuft'; attr(w, 'aria-label', t(st)); attr(w, 'title', t(st)); }
    } else if (w) w.remove();
    // „⋯“
    let m = k.querySelector(':scope > .wpp-dok-mehr');
    if (!m) {
      m = el('button', 'wpp-dok-mehr'); m.type = 'button'; m.dataset.keinUe = ''; m.append(el('span', null, '⋯')); m.addEventListener('click', ev => { ev.stopPropagation(); blattSetzen(k, !k.classList.contains('wpp-auf')); }); k.append(m);
      // Die ganze Kachel (Name, Angaben) öffnet das Dokument – nicht nur das Bild.
      info.addEventListener('click', ev => { if (ev.target.closest('button, a, input, select, textarea, .dok-akt, .wpp-dok-blatt, [data-fundzeilen]')) return; k.querySelector('.dok-bild[data-auf]')?.click(); });
    }
    const ungeprueft = ps === 'offen'; let pt = m.querySelector('.wpp-dok-offen');
    if (ungeprueft && !pt) { pt = el('i', 'wpp-dok-offen'); pt.setAttribute('aria-hidden', 'true'); m.append(pt); } else if (!ungeprueft && pt) pt.remove();
    const auf = k.classList.contains('wpp-auf'), wort = auf ? t('weniger', { t: d.name }) : t('mehr', { t: d.name }) + (ungeprueft ? ' – ' + t('offen') : '');
    attr(m, 'aria-expanded', auf); attr(m, 'aria-label', wort); attr(m, 'title', wort);
    if (auf) blattFuellen(k, d);
    // Groß stehen die Werkzeuge des Kerns fest unten in der Karte, sonst nur im Blatt
    if (k === V.el) { const a = k.querySelector('.wpp-dok-blatt > .dok-akt'); if (a) k.append(a); }
    attr(k.querySelector('.dok-bild'), 'aria-keyshortcuts', 'Space');
  }

  /* ---------- Blatt „⋯“ ---------- */
  function angaben(d) {
    const ord = W().S.ordner.find(o => o.id === d.folderId), n = (d.pages || []).length, f = (d.fields || []).length, bk = d.briefkopf || {}, bd = datum(bk.datum?.wert), cr = datum(d.createdAt), up = datum(d.updatedAt);
    return [n === 1 ? t('seite') : t('seiten', { n }), f ? (f === 1 ? t('feld') : t('felder', { n: f })) : '', ord ? t('ordner', { t: ord.name }) : '', cr ? t('angelegt', { d: langDatum(cr) }) : '', up && cr && langDatum(up) !== langDatum(cr) ? t('geaendert', { d: langDatum(up) }) : '',
      bd ? t('brief', { d: langDatum(bd) }) : '', bk.absender?.wert || '', bk.thema?.wert || '', stufe(d) >= 2 ? t('stufe' + Math.min(3, stufe(d)) + 'lang') : ''].filter(Boolean);
  }
  function blattFuellen(k, d) {
    let b = k.querySelector(':scope > .wpp-dok-blatt');
    if (!b) {
      b = el('div', 'wpp-dok-blatt'); for (const ev of ['pointerdown', 'click', 'contextmenu']) b.addEventListener(ev, e => e.stopPropagation());
      const an = el('div', 'wpp-db-angaben'); an.dataset.keinUe = '';
      const v = el('button', 'wpp-db-vorschau'); v.type = 'button'; v.dataset.keinUe = ''; v.dataset.wppVorschau = ''; v.addEventListener('click', () => gross(k, 'fest'));
      b.append(an, v); k.append(b);
    }
    const zeilen = angaben(d);
    const an = b.querySelector('.wpp-db-angaben'), stand = JSON.stringify([d.name, zeilen]);
    if (an.dataset.stand !== stand) { an.dataset.stand = stand; an.replaceChildren(el('b', null, d.name), ...zeilen.map(z => el('span', null, z))); }
    textSetzen(b.querySelector('[data-wpp-vorschau]'), t('vergroessern')); versteckt(b.querySelector('[data-wpp-vorschau]'), k === V.el);
    // Teile des Kerns hineinholen (gleiche Knoten, gleiche Handler): Briefkopf ändern, Prüfstand, Bildbeschreibung, Werkzeuge
    for (const s of ['.dok-info > .dok-brief', '.dok-info > .dok-pruefung', '.dok-info > .bild-feld', ...(k === V.el ? [] : [':scope > .dok-akt'])]) for (const x of k.querySelectorAll(s)) b.append(x);
    const akt = b.querySelector('.dok-akt'); if (akt && b.lastElementChild !== akt) b.append(akt);
  }
  function blattLage(k) {
    const b = k.querySelector(':scope > .wpp-dok-blatt'); if (!b) return;
    if (schmal() || k === V.el) { b.style.removeProperty('left'); b.style.removeProperty('top'); b.style.removeProperty('bottom'); return; }
    const r = k.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, x = Math.max(8, Math.min(r.right - w, innerWidth - w - 8));
    b.style.left = Math.round(x - r.left - 1) + 'px';
    if (r.bottom + 4 + h > innerHeight - 8 && r.bottom - 34 - h > 8) { b.style.top = 'auto'; b.style.bottom = '2.25rem'; } else { b.style.bottom = 'auto'; b.style.top = 'calc(100% - .25rem)'; }
  }
  function blattSetzen(k, auf) {
    for (const x of document.querySelectorAll('#dokGitter > .dok.wpp-auf')) if (x !== k) { x.classList.remove('wpp-auf'); neuEine(x); }
    k.classList.toggle('wpp-auf', auf); neuEine(k); karteOffen(); if (auf) { blattLage(k); if (schmal() && k !== V.el) k.querySelector('.wpp-dok-blatt')?.scrollIntoView({ block: 'nearest' }); }
  }
  const neuEine = k => { const d = W()?.S?.docs?.find(x => x.id === k.dataset.id); if (d) kachel(k, d); };
  const offeneKarte = () => document.querySelector('#dokGitter > .dok.wpp-auf');
  document.addEventListener('pointerdown', ev => { const k = offeneKarte(); if (k && (k === V.el ? k.contains(ev.target) : !schmal()) && !ev.target.closest?.('.wpp-dok-blatt, .wpp-dok-mehr, .dlg-grund, dialog')) blattSetzen(k, false); }, true);
  document.addEventListener('keydown', ev => { if (ev.key !== 'Escape' || document.querySelector('dialog[open], .dlg-grund')) return; const k = offeneKarte(); if (k) { blattSetzen(k, false); k.querySelector('.wpp-dok-mehr')?.focus(); } else klein(); });
  addEventListener('resize', () => { const k = offeneKarte(); if (k) blattLage(k); });

  /* Nur Karten anfassen, an denen sich etwas geändert hat (neu gezeichnet, geändertes Dokument, andere Sprache oder Sortierung) – bei 500 Dokumenten lief sonst
     bei jeder Kleinigkeit alles durch. Zuerst, was zu sehen ist; der Rest in Stücken von höchstens 12 ms je Bild. */
  const FERTIG = new WeakMap(), beobachtet = new WeakSet(); let schmutz = null, restPlan = 0, zieht = false;   // zieht: gerade ändert der Nachzug Karten außerhalb des Bildes (kein Grund, Kopf und ✦ neu zu rechnen)
  const merkmal = (d, lage) => [d.name, d.updatedAt, (d.pages || []).length, stufe(d), d.briefkopf?.absender?.wert, d.briefkopf?.datum?.wert, d.briefkopf?.thema?.wert, lage].join('|');
  const schmutzig = muts => { for (const m of muts) { const e = m.target.nodeType === 1 ? m.target : m.target.parentElement, k = e?.closest?.('#dokGitter > .dok'); if (k) FERTIG.delete(k); } };
  function kartenPflegen(g, karten, S, nachschub) {
    if (!beobachtet.has(g)) { beobachtet.add(g); schmutz = new MutationObserver(schmutzig); schmutz.observe(g, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden', 'data-pruefung', 'data-pdf-rest'] }); }
    schmutzig(schmutz.takeRecords());
    const docs = new Map(S.docs.map(d => [d.id, d])), offen = [], lage = idx() + '|' + sortierung();
    for (const k of karten) { const d = docs.get(k.dataset.id); if (d && FERTIG.get(k) !== merkmal(d, lage)) offen.push([k, d]); }
    if (nachschub && restPlan) return;   /* läuft schon und nimmt sich am Ende den Rest */
    cancelAnimationFrame(restPlan); restPlan = 0; if (!offen.length) return;
    const tun = ([k, d]) => { kachel(k, d); FERTIG.set(k, merkmal(d, lage)); };
    const eigenes = () => { const fertig = new Set(getan); getan.length = 0; for (const m of schmutz.takeRecords()) { const k = m.target.closest?.('#dokGitter > .dok'); if (k && !fertig.has(k)) FERTIG.delete(k); } };   // eigene Änderungen zählen nicht
    const getan = [], schub = (liste, bis) => { while (liste.length && performance.now() < bis) { const x = liste.shift(); if (!x[0].isConnected) continue; tun(x); getan.push(x[0]); } eigenes(); };
    const h = innerHeight, vorn = nachschub ? [] : offen.length > 60 ? offen.filter(([k]) => { const r = k.getBoundingClientRect(); return r.bottom > -200 && r.top < h + 200; }) : offen.slice();
    const da = new Set(vorn), rest = offen.filter(x => !da.has(x)); schub(vorn, Infinity);
    // Der letzte Schub zählt wieder wie jede Änderung: danach wird einmal alles neu gerechnet
    const weiter = () => { restPlan = 0; schub(rest, performance.now() + 12); if (!rest.length && !nachschub) return; zieht = true; queueMicrotask(() => { zieht = false; }); if (rest.length) restPlan = requestAnimationFrame(weiter); };
    if (rest.length) restPlan = requestAnimationFrame(weiter);
  }
  /* Der Kern legt eine große Bibliothek in Stücken nach (ab 1.2.18, [data-karten-rest] ist seine Marke am Ende). Was dort dazukommt, liegt unter dem Bild:
     nur diese Karten fertigmachen, nicht je Stück Kopf, Leisten und ✦ neu rechnen. Nimmt er die Marke weg, läuft einmal alles. */
  const nachgelegt = m => m.type === 'childList' && m.target.id === 'dokGitter' && !m.removedNodes.length && !!m.nextSibling?.matches?.('[data-karten-rest]');
  /** Änderungen in einer Karte, solange der Kern nachlegt: seine Symbole und Übersetzungen, auch die Antworten auf unsere eigenen Ergänzungen. */
  const wartet = m => !!$('dokGitter')?.dataset.kartenOffen && !!(m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest?.('#dokGitter > .dok');
  function nachziehen() { const g = $('dokGitter'), S = W()?.S; if (g && S) kartenPflegen(g, g.querySelectorAll(':scope > .dok'), S, true); }
  function anpassen() {
    const g = $('dokGitter'), S = W()?.S; if (!g || !S) return;
    const karten = g.querySelectorAll(':scope > .dok'); if (karten.length) kartenPflegen(g, karten, S);
    if (V.el) {
      if (!V.el.isConnected && V.art && !dialogOffen()) {   // der Kern hat die Karten neu gezeichnet (z. B. Prüfung fertig): dieselbe Karte steht ruhig groß weiter da
        const { id, art } = V; V.el = null; const k = [...karten].find(x => x.dataset.id === id); if (k && $('sc-bib')?.classList.contains('on')) gross(k, art, true);
      } else if (dialogOffen() || document.body.classList.contains('zieht') || !$('sc-bib')?.classList.contains('on')) klein();
    }
    karteOffen();
    wahlLeiste(); fotoFilter();
  }

  /* ---------- 3 Die Kachel wächst an Ort und Stelle (Klaus 22.12.2026) ---------- */
  const V = { el: null, art: '', id: '', uhr: 0, ziel: null, x: -99, y: -99, schluck: 0 }, BILDER = new Map();   // id|Stand → Promise<{ url, b, h }>
  const MIN_BREIT = 184, VERZUG = 200, BREITE = 1400, MAX_BILDER = 24;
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
  const dialogOffen = () => !!document.querySelector('dialog[open], .dlg-grund');
  const tippt = k => { const a = document.activeElement; return !!(a && k.contains(a) && a.matches('input, textarea, select')); };   // Bildbeschreibung eintippen: nicht zuklappen (die Tastatur rollt)
  /** Die Kachel wächst an Ort und Stelle: eigene Breite/Höhe, der Zuwachs wird mit negativem Rand wieder abgezogen – das Raster bleibt stehen.
      art: 'maus' (geht beim Verlassen zu) oder 'fest' (Tipp, Taste; geht mit Tipp daneben/Esc zu). */
  function gross(k, art, still) {
    const d = W()?.S?.docs?.find(x => x.id === k.dataset.id); if (!d || V.el === k) return; klein();
    if (k.classList.contains('wpp-auf')) blattSetzen(k, false);
    const a = k.getBoundingClientRect(), rand = 6, q = verhaeltnis(d), leiste = Math.max(0, (parseFloat(getComputedStyle(document.querySelector('header.kopf') || document.body).paddingTop) || 0) - 4) /* Androids Leiste oben (native.css: 4 px + env) */, maxH = innerHeight - 2 * rand - leiste, maxB = Math.min(innerWidth - 2 * rand, q > 1 ? 900 : 640);
    let b, h;
    V.el = k; V.art = art; V.id = d.id;
    k.classList.add('wpp-gross', 'wpp-still'); /* erst ruhig messen, dann wachsen */
    const info = el('div', 'wpp-gross-info'); info.dataset.keinUe = ''; textSetzen(info, angaben(d).join(' · ')); k.querySelector('.dok-info').append(info); kachel(k, d);
    // Der Rahmen folgt dem Seitenbild (Klaus 22.12.2026): Breite = Seite in der Höhe, die Name und Knöpfe übrig lassen; schmale Seiten (Kassenbon) mindestens MIN_BREIT für die Knöpfe
    const masse = fuss => { b = Math.round(Math.max(Math.min(maxB, (maxH - fuss) * q + 2 /* Rand 1 px */), Math.min(maxB, MIN_BREIT))); h = Math.round(Math.min(maxH, (b - 2) / q + fuss)); k.style.width = b + 'px'; k.style.height = h + 'px'; };
    masse(112); for (let i = 0; i < 3; i++) masse(k.querySelector('.dok-info').offsetHeight + (k.querySelector(':scope > .dok-akt')?.offsetHeight || 0) + 2);
    k.style.marginInlineEnd = (a.width - b) + 'px'; k.style.marginBottom = (a.height - h) + 'px'; k.style.left = k.style.top = '0px';
    const c = k.getBoundingClientRect(), x = Math.max(rand, Math.min(a.left + a.width / 2 - b / 2, innerWidth - rand - b)), y = Math.max(rand + leiste, Math.min(a.top + a.height / 2 - h / 2, innerHeight - rand - h));
    k.style.left = Math.round(x - c.left) + 'px'; k.style.top = Math.round(y - c.top) + 'px';
    const sx = a.width / b, sy = a.height / h; k.style.setProperty('--wpp-sx', sx.toFixed(3)); k.style.setProperty('--wpp-sy', sy.toFixed(3));
    k.style.transformOrigin = Math.round((a.left - x) / (1 - sx || 1)) + 'px ' + Math.round((a.top - y) / (1 - sy || 1)) + 'px'; k.classList.toggle('wpp-still', !!still);
    const bild = k.querySelector('.dok-bild'), i = el('img', 'wpp-gross-bild'); i.alt = ''; i.draggable = false; if (d.thumb) i.src = d.thumb; i.dataset.scharf = 'nein'; bild.append(i);
    const gefragt = () => V.el === k && i.isConnected, holen = () => seiteEins(d, gefragt).then(e => { if (gefragt()) { i.src = e.url; i.dataset.scharf = 'ja'; } }, e => { if (!gefragt()) return; if (e.weiter) return holen(); i.dataset.scharf = 'fehler'; });
    void holen(); karteOffen();
  }
  function klein() {
    const k = V.el; clearTimeout(V.uhr); V.el = null; V.art = ''; if (!k) return;
    if (k.classList.contains('wpp-auf')) k.classList.remove('wpp-auf');
    k.classList.remove('wpp-gross', 'wpp-still'); for (const e of ['width', 'height', 'margin-inline-end', 'margin-bottom', 'left', 'top', 'transform-origin', '--wpp-sx', '--wpp-sy']) k.style.removeProperty(e); if (!k.getAttribute('style')) k.removeAttribute('style');
    k.querySelectorAll('.wpp-gross-bild, .wpp-gross-info').forEach(e => e.remove()); neuEine(k); karteOffen();
  }
  /** ✦ tritt zurück, solange eine Karte groß oder ihr „⋯“ offen ist (pro-copilot.css liest die Klasse). */
  const karteOffen = () => document.documentElement.classList.toggle('wpp-karte-offen', !!document.querySelector('#dokGitter > .dok.wpp-gross, #dokGitter > .dok.wpp-auf'));
  const inKarte = (k, x, y, luft = 10) => { const r = k.getBoundingClientRect(); return x >= r.left - luft && x <= r.right + luft && y >= r.top - luft && y <= r.bottom + luft; };
  // Maus: erst wenn sie 200 ms ruht; beim Darüberfahren passiert nichts, höchstens eine Kachel ist groß
  document.addEventListener('pointermove', ev => {
    if (ev.pointerType !== 'mouse') return; const x = ev.clientX, y = ev.clientY;
    if (V.el) { V.x = x; V.y = y; if (V.art !== 'maus' || ev.buttons || V.el.contains(ev.target) || inKarte(V.el, x, y) || tippt(V.el)) return; klein(); }
    if (Math.hypot(x - V.x, y - V.y) < 4 && V.uhr && V.ziel === ev.target.closest?.('#dokGitter > .dok')) return;
    clearTimeout(V.uhr); V.uhr = 0; V.x = x; V.y = y; const k = V.ziel = ev.target.closest?.('#dokGitter > .dok') || null;
    if (!k || ev.buttons || schmal() || k.classList.contains('wpp-auf')) return;
    V.uhr = setTimeout(() => { V.uhr = 0; if (V.ziel === k && k.isConnected && !V.el && !offeneKarte() && !document.body.classList.contains('zieht') && !dialogOffen()) gross(k, 'maus'); }, VERZUG);
  }, { passive: true });
  document.addEventListener('pointerdown', ev => { clearTimeout(V.uhr); V.uhr = 0; const k = V.el; V.schluck = 0; if (!k || k.contains(ev.target) || dialogOffen()) return; klein(); if (ev.target.closest?.('#dokGitter')) V.schluck = Date.now(); }, true);
  // Handy: Tipp auf das kleine Seitenbild macht die Zeile groß (in der Auswahl wählt er wie bisher). Der Tipp, der eine große Karte schließt, öffnet nicht nebenbei ein anderes Dokument.
  document.addEventListener('click', ev => {
    if (V.schluck && Date.now() - V.schluck < 700 && ev.target.closest?.('#dokGitter')) { V.schluck = 0; ev.preventDefault(); ev.stopImmediatePropagation(); return; } V.schluck = 0;
    const k = schmal() && ev.detail !== 0 && ev.target.closest?.('.dok-bild')?.closest('#dokGitter > .dok:not(.wpp-gross)'); if (!k || $('dokGitter').classList.contains('wahl-an')) return;
    ev.preventDefault(); ev.stopImmediatePropagation(); gross(k, 'fest');
  }, true);
  // Tastatur: Leertaste auf dem Seitenbild macht groß und wieder klein, Eingabe öffnet wie bisher
  const leer = ev => ev.key === ' ' && ev.target.matches?.('#dokGitter > .dok > .dok-bild') && !$('dokGitter').classList.contains('wahl-an');
  document.addEventListener('keydown', ev => { if (!leer(ev)) return; ev.preventDefault(); if (ev.repeat) return; const k = ev.target.parentElement; V.el === k ? klein() : gross(k, 'fest'); });
  document.addEventListener('keyup', ev => { if (leer(ev)) ev.preventDefault(); });
  document.addEventListener('focusin', ev => { if (V.el && V.art === 'fest' && !V.el.contains(ev.target) && !dialogOffen()) klein(); });
  addEventListener('scroll', ev => { clearTimeout(V.uhr); V.uhr = 0; if (V.el && !(ev.target instanceof Element && V.el.contains(ev.target)) && !tippt(V.el)) klein(); }, { passive: true, capture: true });
  addEventListener('resize', () => { if (V.el && !tippt(V.el)) klein(); });
  document.documentElement.addEventListener('pointerleave', () => { clearTimeout(V.uhr); V.uhr = 0; if (V.art === 'maus' && !tippt(V.el)) klein(); });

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

  window.WPPKarten = Object.freeze({ anpassen, nachziehen, nachgelegt, still: m => nachgelegt(m) || wartet(m), zieht: () => zieht, gross, klein, VERZUG, bilder: () => BILDER.size });
})();

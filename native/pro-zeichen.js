/* Zwei Zeichen statt Hinweiszeilen, gemeinsamer Baustein der Pro-Apps (Klaus 28.12.2026: „einfach nur ein kleines Zeichen“, „eine Diskette, das kennt jeder“).
   Quelle ist Workflow PDF Pro (native/pro-zeichen.js, .css, Pin native/pro-zeichen-herkunft.json); in Kopien nie von Hand ändern. Kein Netz, kein Framework,
   keine Rechnung: die App sagt über Rückrufe, was ist und was zu tun ist. Anleitung docs/BAUSTEIN-ZEICHEN.md.
   ProZeichen.sinn({…})      Lämpchen für die Suche nach Bedeutung: grau aus, rot an, Ring lädt oder ordnet ein, Punkt Fehler; prüft das Gerät, fragt EINMAL mit der Größe
   ProZeichen.diskette(…)    Diskette fürs Sichern (sicherungName(…) = derselbe Name als Text), rot, wenn eine Sicherung empfohlen ist
   ProZeichen.gesichert({…}) Datum der letzten Sicherung, das ein hartes Ende der App übersteht */
(function (welt) {
  'use strict';
  const FASSUNG = 1, SPR = ['de', 'en', 'ru', 'ar'];
  const T = {
    an: ['Suche nach Bedeutung ist an. Antippen: aus', 'Search by meaning is on. Tap to turn off', 'Поиск по смыслу включён. Нажмите, чтобы выключить', 'البحث بالمعنى مفعّل. اضغط للإيقاف'],
    aus: ['Auch nach Bedeutung suchen', 'Also search by meaning', 'Искать и по смыслу', 'البحث بالمعنى أيضًا'],
    laedt: ['Sprachmodell lädt … {p} %', 'Language model loading … {p}%', 'Модель загружается … {p} %', 'يُحمَّل النموذج … {p}٪'],
    ordnet: ['Wird eingeordnet', 'Being sorted in', 'Идёт обработка', 'جارٍ التصنيف'],
    fehler: ['Suche nach Bedeutung geht gerade nicht', 'Search by meaning is not working', 'Поиск по смыслу сейчас не работает', 'البحث بالمعنى لا يعمل الآن'],
    fehlerSatz: ['Das Sprachmodell ließ sich nicht laden. Die Suche nach Wörtern geht weiter.', 'The language model could not be loaded. Searching by words still works.', 'Не удалось загрузить языковую модель. Поиск по словам работает.', 'تعذّر تحميل نموذج اللغة. ما زال البحث بالكلمات يعمل.'],
    istAn: ['Gesucht wird jetzt auch nach Bedeutung.', 'Search now also looks for meaning.', 'Теперь ищется и по смыслу.', 'يشمل البحث الآن المعنى أيضًا.'],
    istAus: ['Suche nach Bedeutung ist aus.', 'Search by meaning is off.', 'Поиск по смыслу выключен.', 'البحث بالمعنى متوقف.'],
    beginnt: ['Lädt {m} MB. Du kannst weiterarbeiten.', 'Loading {m} MB. You can keep working.', 'Загружается {m} МБ. Можно работать дальше.', 'يُحمَّل {m} ميغابايت. يمكنك متابعة العمل.'],
    titel: ['Auch nach Bedeutung suchen?', 'Also search by meaning?', 'Искать и по смыслу?', 'البحث بالمعنى أيضًا؟'],
    frage: ['Findet auch „Kündigung“, wenn du „Vertrag beenden“ eingibst. Dafür lädt die App einmal {m} MB von {v}. Deine Daten bleiben auf dem Gerät.',
      'Also finds “termination” when you type “end contract”. For this the app loads {m} MB once from {v}. Your data stays on the device.',
      'Найдёт «расторжение», если ввести «закончить договор». Для этого один раз загружается {m} МБ с {v}. Данные остаются на устройстве.',
      'يجد «فسخ» عندما تكتب «إنهاء العقد». لذلك يُحمَّل {m} ميغابايت مرة واحدة من {v}. تبقى بياناتك على الجهاز.'],
    oder: [' oder ', ' or ', ' или ', ' أو '],
    laden: ['Laden · {m} MB', 'Load · {m} MB', 'Загрузить · {m} МБ', 'تحميل · {m} ميغابايت'],
    nein: ['Nein', 'No', 'Нет', 'لا'], gut: ['OK', 'OK', 'ОК', 'حسنًا'],
    gehtNicht: ['Geht auf diesem Gerät gerade nicht', 'Not possible on this device right now', 'Сейчас на этом устройстве нельзя', 'غير ممكن على هذا الجهاز الآن'],
    keinRechner: ['Der Browser dieses Geräts kann das Sprachmodell nicht ausführen.', 'The browser on this device cannot run the language model.', 'Браузер этого устройства не может запустить модель.', 'لا يستطيع متصفح هذا الجهاز تشغيل النموذج.'],
    wenigRam: ['Das Gerät hat zu wenig Arbeitsspeicher für das Sprachmodell.', 'The device has too little memory for the language model.', 'На устройстве слишком мало оперативной памяти для модели.', 'ذاكرة الجهاز قليلة جدًا لهذا النموذج.'],
    wenigPlatz: ['Es sind nur noch {f} MB frei, gebraucht werden rund {b} MB.', 'Only {f} MB are free, about {b} MB are needed.', 'Свободно только {f} МБ, нужно около {b} МБ.', 'المتاح {f} ميغابايت فقط، والمطلوب نحو {b} ميغابايت.'],
    keinNetz: ['Das Gerät ist nicht im Internet. Das Sprachmodell wird nur einmal geladen, danach geht es ohne.', 'The device is offline. The language model is loaded only once; after that no internet is needed.', 'Нет интернета. Модель загружается один раз, потом интернет не нужен.', 'الجهاز غير متصل بالإنترنت. يُحمَّل النموذج مرة واحدة فقط، ثم لا حاجة إلى الإنترنت.'],
    zu: ['Die Ablage „KI-Modelle“ ist nicht erreichbar. Dort liegt vielleicht schon das Modell. Steckt die Speicherkarte?', 'The storage place “KI-Modelle” cannot be reached. The model may already be there. Is the memory card inserted?', 'Папка «KI-Modelle» недоступна. Возможно, модель уже там. Вставлена ли карта памяти?', 'لا يمكن الوصول إلى «KI-Modelle». ربما يوجد النموذج هناك بالفعل. هل بطاقة الذاكرة موصولة؟'],
    zuNoch: ['Immer noch nicht erreichbar', 'Still not reachable', 'Всё ещё недоступна', 'ما زال غير متاح'],
    nachsehen: ['Nachsehen', 'Check again', 'Проверить', 'تحقّق'],
    halten: ['Anhalten', 'Stop', 'Остановить', 'إيقاف'], weiter: ['Weiterlaufen lassen', 'Keep running', 'Продолжить', 'متابعة'],
    ordnetSatz: ['Gesucht werden kann schon. Was eingeordnet ist, wird gefunden.', 'You can already search. What is sorted in will be found.', 'Искать уже можно. Обработанное находится.', 'يمكن البحث الآن. ما صُنِّف سيُعثر عليه.'],
    nochmal: ['Erneut versuchen', 'Try again', 'Ещё раз', 'إعادة المحاولة'], ausschalten: ['Ausschalten', 'Turn off', 'Выключить', 'إيقاف التشغيل'],
    sichern: ['Sichern', 'Back up', 'Резервная копия', 'نسخ احتياطي'], sichJetzt: ['Jetzt sichern', 'Back up now', 'Сделать копию', 'انسخ الآن'],
    sichKeine: ['Keine Sicherung', 'No backup yet', 'Нет копии', 'لا نسخة بعد'], sichAlt: ['Sicherung: {n} Tage alt', 'Backup {n} days old', 'Копии {n} дн.', 'عمر النسخة {n} يومًا']
  };
  const idx = () => Math.max(0, SPR.indexOf((welt.document?.documentElement.lang || 'de').slice(0, 2)));
  const t = (k, w = {}) => { let s = T[k][idx()]; for (const [a, b] of Object.entries(w)) s = s.replace('{' + a + '}', b); return s; };
  const el = (tag, klasse, text) => { const n = document.createElement(tag); if (klasse) n.className = klasse; if (text != null) n.textContent = text; return n; };
  const attr = (e, a, v) => { if (e.getAttribute(a) !== String(v)) e.setAttribute(a, String(v)); };
  const PFAD = { birne: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.7 10.7c.6.5 1 1.2 1 2v.3h5.4v-.3c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z', diskette: 'M5 3h11l3 3v15H5zM8 3v6h8V3M8 21v-7h8v7' };
  const bild = (n, dick = 1.8) => { const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
    for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false', fill: 'none', stroke: 'currentColor', 'stroke-width': dick, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) s.setAttribute(k, v); p.setAttribute('d', PFAD[n]); s.append(p); return s; };

  /* Eine kurze Frage. wahl: [[Wort, Wert, Hauptsache?], …]. Daneben tippen, Esc und Androids Zurück (cancel) gelten als nichts gewählt. */
  function fragen(titel, satz, wahl) {
    return new Promise(gut => {
      const vorher = document.activeElement, d = el('dialog', 'pz-frage'); d.dataset.keinUe = ''; d.setAttribute('aria-labelledby', 'pzFrageTitel');
      const h = el('h2', null, titel); h.id = 'pzFrageTitel'; const z = el('div', 'pz-wahl'); let da = true;
      const zu = wert => { if (!da) return; da = false; if (d.open) d.close(); d.remove(); if (vorher?.isConnected) vorher.focus({ preventScroll: true }); gut(wert); };
      for (const [wort, w, haupt] of wahl) { const b = el('button', haupt ? 'haupt' : '', wort); b.type = 'button'; b.dataset.pzWahl = w; b.addEventListener('click', () => zu(w)); z.append(b); }
      d.append(h, el('p', null, satz), z); d.addEventListener('click', ev => { if (ev.target === d) zu(null); }); d.addEventListener('close', () => zu(null));
      document.body.append(d); d.showModal();
    });
  }

  /* Geht es auf diesem Gerät? '' = ja, sonst der Grund in einem Satz. freierPlatz(): Bytes frei auf dem Gerät (native Hülle), sonst fragt es den Browser. */
  async function hindernis({ brauchtMb = 300, freierPlatz = null } = {}) {
    if (typeof WebAssembly !== 'object' || typeof caches === 'undefined') return t('keinRechner');
    if (navigator.deviceMemory && navigator.deviceMemory < 2) return t('wenigRam');
    let frei = null; if (freierPlatz) try { const f = Number(await freierPlatz()); if (f >= 0) frei = f; } catch { /* dann der Browser */ }
    if (frei === null) try { const e = await navigator.storage.estimate(); if (e.quota) frei = e.quota - e.usage; } catch { /* unbekannt: nicht im Weg stehen */ }
    if (frei !== null && frei < brauchtMb * 1e6) return t('wenigPlatz', { f: Math.floor(frei / 1e6), b: brauchtMb });
    return navigator.onLine === false ? t('keinNetz') : '';
  }

  /* Das Lämpchen. Rückrufe der App (o):
     stand()            { art: 'aus' | 'laedt' | 'ordnet' | 'bereit' | 'fehler', prozent } – jetzt, ohne Warten; stilles Einordnen meldet die App als 'bereit'
     liegtDa()          Modell ganz auf dem Gerät? Nur nachsehen, nie laden
     einschalten(laden) laden = true: die Person hat dem Laden zugestimmt; false: nur mit dem Modell vom Gerät
     ausschalten(), nochmal()    anhalten() (nur, wenn es 'ordnet' gibt)
     ablageZu(), nachsehen()     gewählte Modell-Ablage gerade nicht zu sehen (Karte gezogen); nachsehen() → noch zu?   (beide freiwillig)
     toast(text)   groesseMb, brauchtMb, freierPlatz, von (Namen der Server)
     → { knopf, zeigen, tipp, einschaltenVonSelbst }. zeigen() nach jeder Änderung rufen. */
  function sinn(o) {
    const m = o.groesseMb || 135, von = () => (o.von || ['family-projekt.de', 'Hugging Face']).join(t('oder')), toast = o.toast || (() => {});
    const knopf = el('button', 'pz-sinn'); knopf.type = 'button'; knopf.dataset.keinUe = ''; knopf.append(bild('birne')); let beschaeftigt = false, neuAn = false;
    const an = laden => { neuAn = true; void o.einschalten(laden); if (laden) toast(t('beginnt', { m })); zeigen(); };
    const gehtsNicht = async () => { const g = await hindernis(o); if (g) await fragen(t('gehtNicht'), g, [[t('gut'), 'ok', true]]); return !!g; };
    const aus = async () => { await o.ausschalten(); toast(t('istAus')); };
    async function tipp() {
      const s = o.stand(); if (!s || beschaeftigt) return; beschaeftigt = true;
      try {
        if (s.art === 'laedt') { toast(t('laedt', { p: Math.floor(s.prozent || 0) })); return; }
        if (s.art === 'ordnet') { if (await fragen(t('ordnet'), t('ordnetSatz'), [[t('halten'), 'halt'], [t('weiter'), 'weiter', true]]) === 'halt') await o.anhalten?.(); return; }
        if (s.art === 'fehler') { const r = await fragen(t('fehler'), t('fehlerSatz'), [[t('ausschalten'), 'aus'], [t('nochmal'), 'nochmal', true]]); if (r === 'nochmal') await o.nochmal(); else if (r === 'aus') await aus(); return; }
        if (s.art === 'bereit') { await aus(); return; }
        if (o.ablageZu?.()) {
          for (let i = 0; ; i++) { const r = await fragen(t(i ? 'zuNoch' : 'titel'), t('zu'), [[t('laden', { m }), 'laden'], [t('nachsehen'), 'sehen', true]]);
            if (r === 'laden') { if (!await gehtsNicht()) an(true); return; } if (r !== 'sehen') return; if (!await o.nachsehen()) break; }
          if (o.stand().art !== 'aus') return;
        }
        if (await o.liegtDa()) { an(false); return; }
        if (await gehtsNicht()) return;
        if (await fragen(t('titel'), t('frage', { m, v: von() }), [[t('nein'), 'nein'], [t('laden', { m }), 'ja', true]]) === 'ja') an(true);
      } finally { beschaeftigt = false; zeigen(); }
    }
    /* Liegt das Modell schon auf dem Gerät, darf die Suche ohne Tipp angehen (bei der ersten Suche, nie beim Öffnen). Ob die Person sie selbst ausgeschaltet hat, weiß die App. */
    async function einschaltenVonSelbst() { if (o.stand()?.art !== 'aus' || o.ablageZu?.() || !await o.liegtDa() || o.stand().art !== 'aus') return false; void o.einschalten(false); return true; }
    function zeigen() {
      const s = o.stand(); if (!s) return; const p = s.art === 'laedt' || s.art === 'ordnet' ? Math.max(0, Math.min(100, Math.floor(s.prozent || 0))) : 0;
      attr(knopf, 'data-sinn', s.art); attr(knopf, 'aria-pressed', s.art !== 'aus'); if (knopf.style.getPropertyValue('--p') !== p + '%') knopf.style.setProperty('--p', p + '%');
      const name = s.art === 'aus' ? t('aus') : s.art === 'laedt' ? t('laedt', { p }) : s.art === 'ordnet' ? t('ordnet') + ' · ' + p + ' %' : s.art === 'fehler' ? t('fehler') : t('an'); attr(knopf, 'aria-label', name); attr(knopf, 'title', name);
      if (neuAn && s.art === 'bereit') { neuAn = false; toast(t('istAn')); } if (s.art === 'fehler') neuAn = false;
    }
    knopf.addEventListener('click', () => { void tipp(); }); new MutationObserver(zeigen).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); zeigen();
    return { knopf, zeigen, tipp, einschaltenVonSelbst };
  }

  /* Diskette: knopf ist ein Knopf der App (oder fehlt, dann entsteht einer). faellig: Sicherung empfohlen; tage: Alter der letzten, null = keine. Kein Satz daneben. */
  const sicherungName = ({ faellig = false, tage = null } = {}) => faellig ? t('sichJetzt') + ' · ' + (tage === null ? t('sichKeine') : t('sichAlt', { n: tage })) : t('sichern');
  function diskette(knopf, stand = {}) {
    if (!knopf) { knopf = el('button', 'pz-diskette'); knopf.type = 'button'; knopf.dataset.keinUe = ''; knopf.append(bild('diskette')); }
    const name = sicherungName(stand); attr(knopf, 'data-faellig', stand.faellig ? 'ja' : 'nein'); attr(knopf, 'aria-label', name); attr(knopf, 'title', name); return knopf;
  }

  /* Wann zuletzt gesichert wurde. Der localStorage kommt erst Sekunden später auf die Platte, nach vielen Änderungen noch später: endet die App kurz nach dem Sichern
     (Aktualisieren, Beenden), war das Datum weg und die App mahnte wieder (Klaus 28.12.2026, Workflow PDF Pro 1.0.38). Darum zusätzlich in einer kleinen Datenbank,
     die erst „fertig“ meldet, wenn es auf der Platte steht. merken() erst rufen, wenn die Sicherung geschrieben und nachgelesen ist; await lohnt sich.
     nachsehen() beim Start: holt ein jüngeres Datum in den localStorage zurück; true = es war so. */
  function gesichert({ datenbank, schluessel }) {
    const mach = (art, tun) => new Promise((gut, schlecht) => {
      const q = indexedDB.open(datenbank, 1); q.onupgradeneeded = () => q.result.createObjectStore('stand'); q.onerror = () => schlecht(q.error); q.onblocked = () => schlecht(Error('blockiert'));
      q.onsuccess = () => { const d = q.result; try { const x = d.transaction('stand', art, { durability: 'strict' }), r = tun(x.objectStore('stand')); x.oncomplete = () => { d.close(); gut(r.result); }; x.onabort = x.onerror = () => { d.close(); schlecht(x.error); }; } catch (e) { d.close(); schlecht(e); } };
    });
    const zeit = s => Date.parse(s || '') || 0;
    return {
      async merken(iso) { try { localStorage.setItem(schluessel, iso); } catch { /* dann nur die Datenbank */ } try { await mach('readwrite', s => s.put(iso, 'zuletzt')); return true; } catch { return false; } },
      async nachsehen() { try { const iso = await mach('readonly', s => s.get('zuletzt')); if (!(zeit(iso) > zeit(localStorage.getItem(schluessel)))) return false; localStorage.setItem(schluessel, iso); return true; } catch { return false; } }
    };
  }
  welt.ProZeichen = Object.freeze({ FASSUNG, sinn, diskette, sicherungName, gesichert, fragen, hindernis, bild, PFAD: Object.freeze(PFAD) });
})(typeof window !== 'undefined' ? window : globalThis);

/* Meine Angaben (WPP-B4 für Klaus über HS-WPP, 21.12.2026): Personen mit ihren Angaben (ich + weitere), für „Mit meinen Angaben
   ausfüllen“ im Copilot ✦. Vorbild Familienakte (Personen-Steckbrief, stapel-werkzeug/kern/stammdaten.ts: Prüfziffern für IBAN,
   Steuer-ID, Versicherungsnummer – hier als Hinweis beim Eintragen).
   - Lokal, verschlüsselt wie der Copilot-Schlüssel: AES-GCM aus dem Gerätegeheimnis (`wpp_ki_geraet_v1`), über die gepinnte
     Ablage des KI-Kerns (native/copilot-…/ki-kern/claudekern/schluessel.mjs, Zweck „angaben“). Kein Klartext im Speicher der App.
   - Demo: eigener Namensraum (WFPDemo.PREFIX) mit einem erfundenen Satz.
   - Sicherung: die gestreamte Sicherung legt die Angaben in ihr verschlüsseltes Kopfstück (Passwort der Sicherung);
     Zurückholen ergänzt nur (gleiche Kennung = derselbe Eintrag).
   - An eine KI gehen nie Werte: der Copilot schickt nur die Namen der Angaben (⟦VORNAME⟧ …), die App setzt die Werte lokal ein.
   Kasten in den Einstellungen nach „Texterkennung“ (B5 sortiert ihn ein). Kern byte-gleich. */
(function () {
  'use strict';
  var ROH = 'wpp_angaben_v1', GERAET = 'wpp_ki_geraet_v1', ZWECK = 'angaben';
  /** Die Angaben einer Person. `datum: true` = Feldart Datum. */
  var ANGABEN = [
    ['vorname', 'VORNAME', 'Vorname', 'First name', 'Имя', 'الاسم الأول'],
    ['name', 'NAME', 'Name', 'Last name', 'Фамилия', 'اسم العائلة'],
    ['geburtsdatum', 'GEBURTSDATUM', 'Geburtsdatum', 'Date of birth', 'Дата рождения', 'تاريخ الميلاد', true],
    ['geburtsort', 'GEBURTSORT', 'Geburtsort', 'Place of birth', 'Место рождения', 'مكان الميلاد'],
    ['strasse', 'STRASSE', 'Straße und Hausnummer', 'Street and number', 'Улица и дом', 'الشارع والرقم'],
    ['plz', 'PLZ', 'Postleitzahl', 'Postcode', 'Индекс', 'الرمز البريدي'],
    ['ort', 'ORT', 'Ort', 'Town', 'Город', 'المدينة'],
    ['telefon', 'TELEFON', 'Telefon', 'Phone', 'Телефон', 'الهاتف'],
    ['email', 'EMAIL', 'E-Mail', 'Email', 'Эл. почта', 'البريد الإلكتروني'],
    ['iban', 'IBAN', 'IBAN', 'IBAN', 'IBAN', 'IBAN'],
    ['bic', 'BIC', 'BIC', 'BIC', 'BIC', 'BIC'],
    ['steuerid', 'STEUER_ID', 'Steuer-ID', 'Tax ID', 'Налоговый номер', 'الرقم الضريبي'],
    ['versicherungsnr', 'VERSICHERUNGSNR', 'Versicherungsnummer', 'Insurance number', 'Номер страховки', 'رقم التأمين']
  ];
  var ROLLEN = { ich: ['ich', 'me', 'я', 'أنا'], partner: ['Partner/in', 'Partner', 'Партнёр', 'الشريك'], kind: ['Kind', 'Child', 'Ребёнок', 'طفل'], weitere: ['weitere Person', 'other person', 'другой человек', 'شخص آخر'] };
  var TX = {
    titel: ['Meine Angaben', 'My details', 'Мои данные', 'بياناتي'],
    info: ['Für „Mit meinen Angaben ausfüllen“ im Copilot ✦. Bleibt verschlüsselt auf diesem Gerät und in deiner Sicherung. An Claude gehen nie die Werte – nur, welche Angabe in welches Feld gehört; eingesetzt wird hier auf dem Gerät.',
      'For “Fill in with my details” in Copilot ✦. Stays encrypted on this device and in your backup. Claude never gets the values – only which detail goes into which field; they are filled in here on the device.',
      'Для «Заполнить моими данными» в Copilot ✦. Хранится зашифрованно на этом устройстве и в резервной копии. Claude никогда не получает значения – только какое поле чем заполнить; заполняется здесь, на устройстве.',
      'لـ «املأ ببياناتي» في Copilot ✦. تبقى مشفّرة على هذا الجهاز وفي نسختك الاحتياطية. لا يحصل Claude على القيم أبدًا – فقط أي بيان يذهب في أي حقل؛ الملء يتم هنا على الجهاز.'],
    // Web-Version (window.WPPWeb): ehrlich, wie sie dort liegen – der Schlüssel zum Entschlüsseln liegt im selben Browser daneben, und die Sicherung des Kerns enthält sie nicht
    info_web: ['Für „Mit meinen Angaben ausfüllen“ im Copilot ✦. Bleibt im Speicher dieses Browsers auf dem Gerät, verschleiert abgelegt: Wer diesen Browser auf dem Gerät öffnen kann, kann sie auch lesen. In der Sicherung der Web-Version sind sie nicht enthalten. An Claude gehen nie die Werte – nur, welche Angabe in welches Feld gehört; eingesetzt wird hier auf dem Gerät.',
      'For “Fill in with my details” in Copilot ✦. Stays in this browser’s storage on the device, stored in scrambled form: anyone who can open this browser on the device can also read them. They are not included in the web version’s backup. Claude never gets the values – only which detail goes into which field; they are filled in here on the device.',
      'Для «Заполнить моими данными» в Copilot ✦. Хранится в памяти этого браузера на устройстве в скрытом виде: кто может открыть этот браузер на устройстве, может их и прочитать. В резервную копию веб-версии они не входят. Claude никогда не получает значения – только какое поле чем заполнить; заполняется здесь, на устройстве.',
      'لـ «املأ ببياناتي» في Copilot ✦. تبقى في تخزين هذا المتصفح على الجهاز بشكل مموّه: من يستطيع فتح هذا المتصفح على الجهاز يستطيع قراءتها أيضًا. لا تتضمنها النسخة الاحتياطية لنسخة الويب. لا يحصل Claude على القيم أبدًا – فقط أي بيان يذهب في أي حقل؛ الملء يتم هنا على الجهاز.'],
    leer: ['Noch keine Angaben.', 'No details yet.', 'Данных пока нет.', 'لا توجد بيانات بعد.'],
    neu: ['Person hinzufügen', 'Add person', 'Добавить человека', 'إضافة شخص'],
    bearbeiten: ['Bearbeiten', 'Edit', 'Изменить', 'تعديل'], speichern: ['Speichern', 'Save', 'Сохранить', 'حفظ'], abbrechen: ['Abbrechen', 'Cancel', 'Отмена', 'إلغاء'],
    entfernen: ['Person entfernen', 'Remove person', 'Удалить человека', 'إزالة الشخص'], rolle: ['Wer?', 'Who?', 'Кто?', 'من؟'],
    frei: ['Weitere Angabe', 'Other detail', 'Другое поле', 'بيان آخر'], frei_name: ['Bezeichnung', 'Label', 'Название', 'التسمية'], frei_wert: ['Inhalt', 'Value', 'Значение', 'القيمة'],
    gespeichert: ['Gespeichert (verschlüsselt).', 'Saved (encrypted).', 'Сохранено (зашифровано).', 'تم الحفظ (مشفّر).'],
    fehler: ['Ließ sich nicht verschlüsselt speichern. Nichts wurde abgelegt.', 'Could not be saved encrypted. Nothing was stored.', 'Не удалось сохранить зашифрованно. Ничего не сохранено.', 'تعذّر الحفظ المشفّر. لم يُحفظ شيء.'],
    iban_falsch: ['IBAN: Prüfziffer passt nicht – bitte prüfen.', 'IBAN: check digits do not match – please check.', 'IBAN: контрольная сумма не сходится.', 'IBAN: أرقام التحقق غير متطابقة.'],
    steuer_falsch: ['Steuer-ID: Prüfziffer passt nicht – bitte prüfen.', 'Tax ID: check digit does not match – please check.', 'Налоговый номер: контрольная цифра не сходится.', 'الرقم الضريبي: رقم التحقق غير متطابق.'],
    entfernt: ['Person entfernt', 'Person removed', 'Человек удалён', 'تمت إزالة الشخص'], rueck: ['Rückgängig', 'Undo', 'Отменить', 'تراجع'],
    gesichert: ['Meine Angaben gespeichert (verschlüsselt).', 'My details saved (encrypted).', 'Мои данные сохранены (зашифровано).', 'تم حفظ بياناتي (مشفّرة).'],
    offen: ['Meine Angaben ließen sich nicht verschlüsselt speichern. Deine Eingaben stehen noch in den Einstellungen unter „Meine Angaben“.', 'My details could not be saved encrypted. Your entries are still in Settings under “My details”.', 'Не удалось сохранить данные зашифрованно. Ваши записи остались в настройках в разделе «Мои данные».', 'تعذّر الحفظ المشفّر. ما أدخلته ما زال في الإعدادات ضمن «بياناتي».'],
    demo: ['Demo: erfundene Angaben.', 'Demo: made-up details.', 'Демо: вымышленные данные.', 'عرض: بيانات مختلقة.']
  };
  var spr = function () { var l = String(document.documentElement.lang || 'de').slice(0, 2).toLowerCase(); return ['de', 'en', 'ru', 'ar'].indexOf(l) < 0 ? 1 : ['de', 'en', 'ru', 'ar'].indexOf(l); };
  var T = function (k) { return (TX[k] || [k])[spr()] || TX[k][1]; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var demo = function () { return Boolean(window.WFPDemo && window.WFPDemo.aktiv); };
  var schl = function () { return demo() ? (window.WFPDemo.PREFIX || 'WPP-Demo-v1:') + ROH : ROH; };
  var lesenRoh = function (k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
  var schreibenRoh = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  /* Prüfziffern wie Familienakte stapel-werkzeug/kern/stammdaten.ts (nur als Hinweis beim Eintragen). */
  var kompakt = function (s) { return String(s || '').replace(/[\s.-]/g, '').toUpperCase(); };
  function ibanGueltig(roh) { var s = kompakt(roh); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false; var r = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, function (c) { return String(c.charCodeAt(0) - 55); }); var rest = 0; for (var i = 0; i < r.length; i++) rest = (rest * 10 + Number(r[i])) % 97; return rest === 1; }
  function steuerIdGueltig(roh) { var s = kompakt(roh); if (!/^[1-9]\d{10}$/.test(s)) return false; var p = 10; for (var i = 0; i < 10; i++) { var x = (Number(s[i]) + p) % 10; if (x === 0) x = 10; p = (2 * x) % 11; } var pz = 11 - p; if (pz === 10) pz = 0; return pz === Number(s[10]); }

  /* Gerätegeheimnis (dasselbe wie beim Copilot-Schlüssel) und die gepinnte Ablage des KI-Kerns. */
  function geheimnis(anlegen) {
    var v = lesenRoh(GERAET); if (typeof v === 'string' && /^[0-9a-f]{64}$/.test(v)) return v;
    if (!anlegen || !window.crypto || !crypto.getRandomValues) return null;
    var hex = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(32)), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    return schreibenRoh(GERAET, hex) ? hex : null;
  }
  var ablage = null;
  function ablageHolen() {
    if (ablage) return ablage;
    var m = document.querySelector('meta[name="wpp-copilot-ki"]');
    var url = new URL(m ? m.content.replace(/pro-copilot-ki\.mjs$/, 'ki-kern/claudekern/schluessel.mjs') : 'native/ki-kern/claudekern/schluessel.mjs', document.baseURI).href;
    ablage = import(url).catch(function (e) { ablage = null; throw e; });
    return ablage;
  }
  var neueId = function () { return 'P' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  function sauber(d) {
    var personen = (d && Array.isArray(d.personen) ? d.personen : []).filter(function (p) { return p && typeof p === 'object'; }).slice(0, 30).map(function (p) {
      var o = { id: typeof p.id === 'string' && p.id ? p.id.slice(0, 40) : neueId(), rolle: ROLLEN[p.rolle] ? p.rolle : 'weitere' };
      ANGABEN.forEach(function (a) { o[a[0]] = typeof p[a[0]] === 'string' ? p[a[0]].slice(0, 200) : ''; });
      o.frei = (Array.isArray(p.frei) ? p.frei : []).filter(function (f) { return f && typeof f.name === 'string' && f.name.trim(); }).slice(0, 30).map(function (f) { return { name: f.name.trim().slice(0, 60), wert: String(f.wert || '').slice(0, 300) }; });
      return o;
    });
    return { personen: personen };
  }
  /* Erfundener Satz für die Demo (nur Erfundenes, Prüfziffern gültig). */
  var DEMO = { personen: [
    { id: 'demo-ich', rolle: 'ich', vorname: 'Mara', name: 'Testfeld', geburtsdatum: '1980-02-01', geburtsort: 'Musterstadt', strasse: 'Musterweg 7', plz: '12345', ort: 'Musterstadt', telefon: '0123 456789', email: 'mara@beispiel.invalid', iban: 'DE02 1203 0000 0000 2020 51', bic: 'BYLADEM1001', steuerid: '65929970489', versicherungsnr: '', frei: [] },
    { id: 'demo-kind', rolle: 'kind', vorname: 'Lio', name: 'Testfeld', geburtsdatum: '2015-06-15', geburtsort: 'Musterstadt', strasse: 'Musterweg 7', plz: '12345', ort: 'Musterstadt', telefon: '', email: '', iban: '', bic: '', steuerid: '', versicherungsnr: '', frei: [] }
  ] };
  var cache = null, cacheSchl = '', cacheRoh = null;
  var rohJetzt = function () { try { return localStorage.getItem(schl()); } catch (e) { return null; } };
  async function lesen() {
    if (cache && cacheSchl === schl() && cacheRoh === rohJetzt()) return JSON.parse(JSON.stringify(cache));
    var paket = lesenRoh(schl()), d = { personen: [] };
    if (paket) {
      var hex = geheimnis(false); if (!hex) throw new Error('geheimnis');
      var A = await ablageHolen(); d = sauber(JSON.parse(await A.auf(hex, ZWECK, paket)));
    } else if (demo()) { d = sauber(DEMO); await schreiben(d); }
    cache = d; cacheSchl = schl(); cacheRoh = rohJetzt();
    return JSON.parse(JSON.stringify(d));
  }
  async function schreiben(d) {
    var s = sauber(d), hex = geheimnis(true); if (!hex) throw new Error('geheimnis');
    var A = await ablageHolen(), paket = await A.zu(hex, 'geraet', ZWECK, JSON.stringify(s));
    if (!schreibenRoh(schl(), paket)) throw new Error('speicher');
    cache = s; cacheSchl = schl(); cacheRoh = rohJetzt();
    try { window.dispatchEvent(new Event('wpp:angaben')); } catch (e) { /* ohne Ereignis */ }
    return s;
  }
  /** Zurückholen aus einer Sicherung: ergänzt nur (gleiche Kennung = derselbe Eintrag, bleibt wie er ist). */
  async function ergaenzen(d) {
    var neu = sauber(d).personen; if (!neu.length) return 0;
    var jetzt = await lesen(), da = {}; jetzt.personen.forEach(function (p) { da[p.id] = true; });
    var dazu = neu.filter(function (p) { return !da[p.id]; }); if (!dazu.length) return 0;
    await schreiben({ personen: jetzt.personen.concat(dazu) }); return dazu.length;
  }
  /** Für die Sicherung (sie verschlüsselt mit ihrem eigenen Passwort). Leer → null. */
  async function fuerSicherung() { try { var d = await lesen(); return d.personen.length ? d : null; } catch (e) { return null; } }
  var personName = function (p) { return [p.vorname, p.name].filter(Boolean).join(' ') || ROLLEN[p.rolle][spr()]; };
  /** Welche Person? Eine Person, deren Vorname im Auftrag steht, sonst die gewählte, sonst „ich“. Nur auf dem Gerät. */
  function personFuer(d, auftrag, gewaehlt) {
    var l = d.personen; if (!l.length) return null;
    var t = String(auftrag || '').toLowerCase();
    var imText = l.filter(function (p) { return p.vorname && new RegExp('(^|[^\\p{L}])' + p.vorname.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}])', 'u').test(t); });
    if (imText.length === 1) return imText[0];
    return l.find(function (p) { return p.id === gewaehlt; }) || l.find(function (p) { return p.rolle === 'ich'; }) || l[0];
  }
  /** Wert einer Angabe für ein Feld; Datum als TT.MM.JJJJ (so trägt der Kern Datumsfelder ein). */
  function wert(p, schluessel) {
    var a = ANGABEN.find(function (x) { return x[1] === schluessel; });
    if (a) { var v = p[a[0]] || ''; if (a[6] && /^\d{4}-\d{2}-\d{2}$/.test(v)) v = v.split('-').reverse().join('.'); if (a[0] === 'iban') v = kompakt(v).replace(/(.{4})/g, '$1 ').trim(); return v; }
    if (schluessel === 'ANSCHRIFT') return [p.strasse, [p.plz, p.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    if (schluessel === 'VOLLER_NAME') return [p.vorname, p.name].filter(Boolean).join(' ');
    var f = /^FREI_(\d+)$/.exec(schluessel); if (f && p.frei[+f[1] - 1]) return p.frei[+f[1] - 1].wert;
    return '';
  }
  /** Was der Copilot Claude zeigen darf: nur Namen der Angaben (welche gefüllt sind) – nie Werte, nie Namen der Personen. */
  function platzhalter(p) {
    var l = ANGABEN.filter(function (a) { return p[a[0]]; }).map(function (a) { return { schluessel: a[1], titel: a[2], datum: Boolean(a[6]) }; });
    if (p.vorname || p.name) l.push({ schluessel: 'VOLLER_NAME', titel: 'Vor- und Nachname', datum: false });
    if (p.strasse || p.ort) l.push({ schluessel: 'ANSCHRIFT', titel: 'Anschrift in einer Zeile', datum: false });
    p.frei.forEach(function (f, i) { if (f.wert) l.push({ schluessel: 'FREI_' + (i + 1), titel: f.name, datum: false, frei: true }); });
    return l;
  }

  /** Anzahl der Personen aus dem letzten Lesen (für die Zeile in den Einstellungen); null = noch nicht gelesen. */
  var zahl = function () { return cache && cacheSchl === schl() ? cache.personen.length : null; };
  window.WPPAngaben = Object.freeze({ zahl: zahl, ANGABEN: ANGABEN, ROLLEN: ROLLEN, lesen: lesen, schreiben: schreiben, ergaenzen: ergaenzen, fuerSicherung: fuerSicherung,
    personFuer: personFuer, personName: personName, wert: wert, platzhalter: platzhalter, ungesichert: ungesichert, sichern: sichern, verwerfen: verwerfen, ibanGueltig: ibanGueltig, steuerIdGueltig: steuerIdGueltig });

  /* ---------- Kasten in den Einstellungen ---------- */
  var kasten = null, offen = null, meld = '', basis = '', laeuft = null, gescheitert = false, nebenbei = null, zwischen = null;   // zwischen: Stand vor dem Sichern im Hintergrund { id, alt, platz }
  var toast = function (text, rueck) { var k = window.__wfpdf; if (k && k.dlg && k.dlg.toast) k.dlg.toast(text, rueck ? { text: T('rueck'), tun: rueck } : undefined); };
  var formular = function () { return kasten ? kasten.element.querySelector('form[data-ang-form]') : null; };
  var inhalt = function (f) { return JSON.stringify(ausForm(f)); };
  /** Steht im offenen Formular etwas, das noch nicht gespeichert ist? Eine neue Person ohne jede Angabe zählt nicht. */
  function ungesichert() {
    var f = formular(); if (!f) return false; if (zwischen) return true; if (inhalt(f) === basis) return false; if (offen !== 'neu') return true;
    var p = ausForm(f); return p.frei.length > 0 || ANGABEN.some(function (a) { return p[a[0]]; });
  }
  function hinweis(text) { var f = formular(), e = f && f.querySelector('[data-ang-hinweis]'); if (e) e.textContent = text; }
  /** Das offene Formular speichern und zuklappen. false = ging nicht: Formular und Eingaben bleiben stehen, der Grund steht darin. */
  function sichern() {
    if (laeuft) return laeuft;
    var f = formular(); if (!f) return Promise.resolve(true);
    laeuft = (async function () {
      try {
        if (nebenbei) await nebenbei;
        var p = ausForm(f), d = await lesen(), i = d.personen.findIndex(function (x) { return x.id === p.id; });
        if (i >= 0) d.personen[i] = p; else d.personen.push(p);
        await schreiben(d); gescheitert = false; zwischen = null; offen = null; meld = T('gespeichert'); await malen(); return true;
      } catch (e) { gescheitert = true; hinweis(T('fehler')); return false; } finally { laeuft = null; }
    })();
    return laeuft;
  }
  /* App geht in den Hintergrund: Android darf sie dort beenden. Ungespeichertes gleich sichern; das Formular bleibt, wie es ist.
     „Abbrechen“/„Verwerfen“ danach stellt den Stand davor wieder her. */
  function imHintergrund() {
    var f = formular(); if (!f || laeuft || nebenbei || !ungesichert()) return;
    var p = ausForm(f), text = inhalt(f); if (zwischen && text === basis) return;
    nebenbei = (async function () {
      try {
        var d = await lesen(), i = d.personen.findIndex(function (x) { return x.id === p.id; });
        var war = zwischen || { id: p.id, alt: i >= 0 ? d.personen[i] : null, platz: i };
        if (i >= 0) d.personen[i] = p; else d.personen.push(p);
        await schreiben(d); zwischen = war; basis = text;
      } catch (e) { /* bleibt ungesichert; der nächste Weg meldet es */ } finally { nebenbei = null; }
    })();
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') imHintergrund(); });
  window.addEventListener('pagehide', imHintergrund);
  async function verwerfen() {
    var f = formular(); offen = null; gescheitert = false; meld = ''; if (f) f.remove();
    if (nebenbei) await nebenbei;
    var z = zwischen; zwischen = null; if (!z) return;
    try {
      var d = await lesen(), i = d.personen.findIndex(function (x) { return x.id === z.id; });
      if (i >= 0) { if (z.alt) d.personen[i] = z.alt; else d.personen.splice(i, 1); await schreiben(d); }
    } catch (e) { toast(T('fehler')); }
  }
  function personForm(p) {
    var r = Object.keys(ROLLEN).map(function (k) { return '<option value="' + k + '"' + (p.rolle === k ? ' selected' : '') + '>' + esc(ROLLEN[k][spr()]) + '</option>'; }).join('');
    var h = '<form class="wpp-ang-form" data-ang-form="' + esc(p.id) + '"><label class="wpp-ang-z"><span>' + esc(T('rolle')) + '</span><select name="rolle">' + r + '</select></label>';
    ANGABEN.forEach(function (a) {
      var typ = a[6] ? 'date' : a[0] === 'email' ? 'email' : a[0] === 'telefon' ? 'tel' : 'text';
      h += '<label class="wpp-ang-z"><span>' + esc(a[2 + spr()] || a[2]) + '</span><input name="' + a[0] + '" type="' + typ + '" value="' + esc(p[a[0]]) + '" autocomplete="off" spellcheck="false"></label>';
    });
    p.frei.concat([{ name: '', wert: '' }]).forEach(function (f, i) {
      h += '<div class="wpp-ang-z wpp-ang-frei"><input name="frei_name_' + i + '" value="' + esc(f.name) + '" placeholder="' + esc(T('frei_name')) + '" aria-label="' + esc(T('frei') + ' · ' + T('frei_name')) + '"><input name="frei_wert_' + i + '" value="' + esc(f.wert) + '" placeholder="' + esc(T('frei_wert')) + '" aria-label="' + esc(T('frei') + ' · ' + T('frei_wert')) + '"></div>';
    });
    h += '<p class="wpp-ang-hinweis" data-ang-hinweis aria-live="polite"></p><div class="wpp-ang-kn"><button type="submit" class="knopf primaer" data-ang="speichern">' + esc(T('speichern')) + '</button><button type="button" class="knopf" data-ang="abbrechen">' + esc(T('abbrechen')) + '</button>' + (offen === 'neu' ? '' : '<button type="button" class="knopf" data-ang="entfernen">' + esc(T('entfernen')) + '</button>') + '</div></form>';
    return h;
  }
  async function malen() {
    if (!kasten) return;
    var d; try { d = await lesen(); } catch (e) { kasten.rumpf.innerHTML = '<p class="wpp-ang-hinweis">' + esc(T('fehler')) + '</p>'; return; }
    var h = demo() ? '<p class="wpp-ang-leise">' + esc(T('demo')) + '</p>' : '';
    h += d.personen.length ? '<ul class="wpp-ang-liste">' + d.personen.map(function (p) {
      return '<li data-ang-person="' + esc(p.id) + '"><button type="button" class="wpp-ang-zeile" data-ang="auf" data-id="' + esc(p.id) + '" aria-expanded="' + (offen === p.id) + '"><span>' + esc(personName(p)) + '</span><small>' + esc(ROLLEN[p.rolle][spr()]) + '</small><span aria-hidden="true">' + (offen === p.id ? '‹' : '›') + '</span></button>' + (offen === p.id ? personForm(p) : '') + '</li>';
    }).join('') + '</ul>' : '<p class="wpp-ang-leise">' + esc(T('leer')) + '</p>';
    if (offen === 'neu') h += personForm(sauber({ personen: [{ id: neueId(), rolle: d.personen.some(function (p) { return p.rolle === 'ich'; }) ? 'partner' : 'ich' }] }).personen[0]);
    else h += '<button type="button" class="knopf" data-ang="neu">+ ' + esc(T('neu')) + '</button>';
    if (meld) h += '<p class="wpp-ang-leise" data-ang-meld>' + esc(meld) + '</p>';
    kasten.rumpf.innerHTML = h; basis = formular() ? inhalt(formular()) : '';
  }
  function ausForm(f) {
    var p = { id: f.dataset.angForm, rolle: f.elements.rolle.value, frei: [] };
    ANGABEN.forEach(function (a) { p[a[0]] = f.elements[a[0]].value.trim(); });
    for (var i = 0; f.elements['frei_name_' + i]; i++) { var n = f.elements['frei_name_' + i].value.trim(), w = f.elements['frei_wert_' + i].value.trim(); if (n || w) p.frei.push({ name: n || T('frei'), wert: w });   // Inhalt ohne Bezeichnung nicht still fallen lassen
    }
    return p;
  }
  function pruefen(f) {
    var z = [], iban = f.elements.iban.value.trim(), st = f.elements.steuerid.value.trim();
    if (iban && !ibanGueltig(iban)) z.push(T('iban_falsch')); if (st && !steuerIdGueltig(st)) z.push(T('steuer_falsch'));
    var e = f.querySelector('[data-ang-hinweis]'); if (e) e.textContent = z.join(' ');
  }
  function einsetzen() {
    // Einstellungen zu (×, Esc, Tipp daneben, Androids Zurück, „Bibliothek sichern“ …) mit Ungespeichertem: sichern statt still verwerfen
    if (kasten && !kasten.element.isConnected && !laeuft && !gescheitert && ungesichert()) sichern().then(function (gut) { toast(T(gut ? 'gesichert' : 'offen')); });
    var nach = document.getElementById('wppTexterkennung') || document.getElementById('wppSprache') || (document.getElementById('stSicherung') || {}).parentElement;
    if (!nach || document.getElementById('wppAngaben') || !window.ProBedienung) return;
    if (!kasten || (kasten.lang !== spr() && !gescheitert && !laeuft && !nebenbei)) {   // nach einem Sprachwechsel neu
      kasten = window.ProBedienung.kasten('angaben', T('titel'), { erklaerung: T(window.WPPWeb ? 'info_web' : 'info') });
      kasten = { element: kasten.element, rumpf: kasten.rumpf, lang: spr() }; offen = null; meld = '';
      kasten.element.id = 'wppAngaben'; kasten.element.dataset.keinUe = '';
      kasten.element.addEventListener('click', async function (ev) {
        var b = ev.target.closest('[data-ang]'); if (!b || b.dataset.ang === 'speichern') return;
        var a = b.dataset.ang; meld = '';
        // Andere Person oder „hinzufügen“, während noch Ungespeichertes offen ist: erst sichern; geht das nicht, bleibt das Formular stehen
        if ((a === 'auf' || a === 'neu') && ungesichert()) { var war = offen; if (!(await sichern())) return; if (a === 'auf' && war === b.dataset.id) return; offen = null; meld = ''; }
        if (a === 'auf') { offen = offen === b.dataset.id ? null : b.dataset.id; return malen(); }
        if (a === 'neu') { offen = 'neu'; return malen(); }
        if (a === 'abbrechen') { await verwerfen(); return malen(); }
        if (a === 'entfernen') {
          var weg = ausForm(b.closest('form')), platz;   // samt eben geänderter Felder: „Rückgängig“ bringt alles zurück
          try { var d = await lesen(); platz = d.personen.findIndex(function (p) { return p.id === weg.id; }); d.personen = d.personen.filter(function (p) { return p.id !== weg.id; }); await schreiben(d); }
          catch (e) { hinweis(T('fehler')); return; }
          offen = null; zwischen = null; await malen();
          toast(T('entfernt'), async function () {
            try { var j = await lesen(); if (!j.personen.some(function (p) { return p.id === weg.id; })) { j.personen.splice(Math.max(0, platz), 0, weg); await schreiben(j); } } catch (e) { toast(T('fehler')); }
          });
          return;
        }
      });
      kasten.element.addEventListener('input', function (ev) { var f = ev.target.closest('form'); if (f) pruefen(f); });
      kasten.element.addEventListener('submit', function (ev) { ev.preventDefault(); sichern(); });
    }
    nach.after(kasten.element);
    // Eingaben, die sich beim Schließen nicht speichern ließen, bleiben stehen; ein laufendes Sichern zeichnet selbst neu
    if (gescheitert && formular()) hinweis(T('fehler')); else if (!laeuft) malen();
  }
  window.addEventListener('wpp:angaben', function () { if (kasten && kasten.element.isConnected && !offen) malen(); });
  var stil = document.createElement('style');
  stil.textContent = '#wppAngaben .wpp-ang-liste{list-style:none;margin:0 0 8px;padding:0}#wppAngaben .wpp-ang-zeile{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;background:none;border:0;border-bottom:1px solid var(--pro-linie,#ddd);text-align:start;font:inherit;color:inherit;cursor:pointer;padding:0 4px}#wppAngaben .wpp-ang-zeile span:first-child{flex:1;overflow-wrap:anywhere}#wppAngaben small,#wppAngaben .wpp-ang-leise{color:var(--pro-leise,#666)}#wppAngaben .wpp-ang-form{display:grid;gap:6px;margin:8px 0 12px}#wppAngaben .wpp-ang-z{display:grid;grid-template-columns:minmax(7rem,38%) 1fr;align-items:center;gap:8px}#wppAngaben .wpp-ang-z input,#wppAngaben .wpp-ang-z select{min-height:40px;min-width:0;font:inherit;padding:0 8px;box-sizing:border-box;width:100%}#wppAngaben .wpp-ang-frei{grid-template-columns:minmax(7rem,38%) 1fr}#wppAngaben .wpp-ang-hinweis{color:#b3261e;margin:0;min-height:0}#wppAngaben .wpp-ang-kn{display:flex;flex-wrap:wrap;gap:8px}@media (max-width:420px){#wppAngaben .wpp-ang-z{grid-template-columns:1fr;gap:2px}}';
  document.head.append(stil);
  new MutationObserver(einsetzen).observe(document.documentElement, { childList: true, subtree: true });
})();

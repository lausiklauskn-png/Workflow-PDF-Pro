/* Ein KI-Schlüssel für alles, und die Maske für „Mit KI übersetzen“ (WPP-B3 für HS-WPP, 22.12.2026). Kern byte-gleich.
 * 1. Schlüssel: „Mit KI übersetzen“, „Mit KI erkennen“ (Kern, EINST.schluessel) und der Copilot benutzen denselben, je Anbieter einen. In der App liegt er
 *    verschlüsselt (AES-GCM, wie bisher beim Copilot: wpp_ki_schluessel_v1, gepinnte schluessel.mjs). EINST.schluessel ist dafür ein Zugriff: im
 *    Arbeitsspeicher der Wert, in JSON.stringify (einstSpeichern) nur, was noch nicht sicher verschlüsselt liegt.
 *    Ein Klartext-Schlüssel des Kerns von früher wird verschlüsselt dazugelegt und erst gelöscht, wenn das Paket nach einem Neustart wieder aufging.
 *    Liegen beim Kern und beim Copilot verschiedene Schlüssel desselben Anbieters, bleiben beide und gelten je an ihrer Stelle, bis die Person einmal
 *    gewählt hat (gezeigt werden nur Anbieter und die letzten vier Zeichen).
 *    Lässt sich etwas nicht verschlüsseln oder öffnen, bleibt der Klartext stehen: ein Schlüssel geht nie verloren.
 *    Web-Fassung (geteilte Adresse): Der Kern legt ab wie immer; was im Copilot eingetragen wird, gilt nur bis zum Schließen.
 * 2. WFP.kiMaske (Schnittstelle Kern ab 1.2.14): steht sofort da; lädt die Maske nicht, wird gesperrt – nie Klartext.
 *   window.WPPKiSchluessel = { bereit(), wert(anbieter), setzen(anbieter, wert), weg(anbieter), fehler(anbieter), dauerhaft,
 *     konflikt(anbieter) → { kern, copilot } (nur Enden) oder null, entscheiden(anbieter, 'kern' | 'copilot'), fragen(anbieter) } */
(function () {
  'use strict';
  var GERAET = 'wpp_ki_geraet_v1', PAKETE = 'wpp_ki_schluessel_v1', GEFRAGT = 'wpp_ki_zwei_gefragt_v1';
  var PRO = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
  var W = window.WFP = window.WFP || {};
  var lesen = function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };
  var schreiben = function (k, w) { try { localStorage.setItem(k, JSON.stringify(w)); return true; } catch (_) { return false; } };
  var adresse = function (datei) { var m = document.querySelector('meta[name="wpp-copilot-ki"]'); return new URL(m ? m.content.replace(/pro-copilot-ki\.mjs$/, datei) : 'native/' + datei, document.baseURI).href; };
  var ablage = null, ablageHolen = function () { return ablage || (ablage = import(adresse('ki-kern/claudekern/schluessel.mjs')).catch(function (e) { ablage = null; throw e; })); };
  function geheimnis(anlegen) {
    var v = lesen(GERAET); if (typeof v === 'string' && /^[0-9a-f]{64}$/.test(v)) return v;
    // Liegen schon Pakete da, gehören sie zu einem anderen Geheimnis: trotzdem ein neues, die alten sind ohnehin nicht mehr zu öffnen
    if (!anlegen || !window.crypto || !crypto.getRandomValues) return null;
    var hex = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(32)), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    return schreiben(GERAET, hex) && lesen(GERAET) === hex ? hex : null;
  }
  var werte = {}, klar = {}, fehler = {}, sitzung = {}, streit = {}, einst = null, folge = Promise.resolve();
  // streit: Schlüssel des Copiloten, solange der Kern einen anderen hat und noch niemand gewählt hat
  // werte: gilt jetzt · klar: steht (noch) im Klartext in den Einstellungen des Kerns · sitzung: nur bis zum Schließen
  var text = function (w) { return String(w == null ? '' : w).trim(); };
  function kernSpeichern() { var k = window.__wfpdf; if (k && typeof k.einstSpeichern === 'function') k.einstSpeichern(); }
  async function verschliessen(a, w) {
    try {
      var A = await ablageHolen(), hex = geheimnis(true); if (!hex) return false;
      var paket = await A.zu(hex, 'geraet', 'schluessel-' + a, w), alle = lesen(PAKETE) || {}; alle[a] = paket; if (!schreiben(PAKETE, alle)) return false;
      return await A.auf(geheimnis(false), 'schluessel-' + a, (lesen(PAKETE) || {})[a]) === w;   // nachgelesen, nicht nur geschrieben
    } catch (e) { console.warn('KI-Schlüssel', e && e.name); return false; }
  }
  /* Neu eingetragen (Einstellungen des Kerns oder Copilot): verschlüsseln; klappt es nicht, legt der Kern ihn wie früher ab */
  function ablegen(a, w) {
    folge = folge.then(async function () {
      if (text(werte[a]) !== w) return;   // inzwischen wieder geändert
      if (await verschliessen(a, w)) { delete fehler[a]; delete klar[a]; } else { klar[a] = w; fehler[a] = 'klartext'; }
      kernSpeichern();
    });
    return folge;
  }
  function paketWeg(a) { folge = folge.then(function () { if (text(werte[a])) return; var alle = lesen(PAKETE); if (alle && alle[a]) { delete alle[a]; schreiben(PAKETE, alle); } delete klar[a]; kernSpeichern(); }); return folge; }
  var huelle = new Proxy({}, {
    get: function (_, k) { return k === 'toJSON' ? function () { return Object.assign({}, klar); } : werte[k]; },
    set: function (_, k, w) { einer(String(k), text(w)); return true; },
    deleteProperty: function (_, k) { einer(String(k), ''); return true; },
    has: function (_, k) { return k in werte; }, ownKeys: function () { return Object.keys(werte); },
    getOwnPropertyDescriptor: function (_, k) { return k in werte ? { value: werte[k], writable: true, enumerable: true, configurable: true } : undefined; }
  });
  function einer(a, w) {
    var alt = text(werte[a]); if (w === alt) return; werte[a] = w; delete sitzung[a];
    if (!PRO) { if (w) klar[a] = w; else delete klar[a]; return; }   // Web: der Kern legt ab wie immer
    if (streit[a]) {                                                 // noch nicht gewählt: nur der des Kerns ändert sich, der des Copiloten bleibt liegen
      if (w && w !== streit[a]) { klar[a] = w; return; }
      werte[a] = streit[a]; delete streit[a]; delete klar[a]; return;  // gleich geworden oder beim Kern geleert: es gibt nur noch einen
    }
    if (w) void ablegen(a, w); else if (alt) void paketWeg(a);        // nur was wirklich da war, wird gelöscht
  }
  function alleSetzen(neu) { neu = neu || {}; var k = new Set(Object.keys(werte).concat(Object.keys(neu))); k.forEach(function (a) { einer(a, text(neu[a])); }); }
  var ende = function (w) { return '… ' + text(w).slice(-4); };
  /* Paket neu schreiben, den Klartext aber bis zum nächsten Neustart stehen lassen (erst dann ist sicher, dass es aufgeht) */
  function ablegenBehalten(a, w) { folge = folge.then(async function () { klar[a] = w; if (!await verschliessen(a, w)) fehler[a] = 'klartext'; kernSpeichern(); }); return folge; }
  async function entscheiden(a, welcher) {
    await bereit; if (!streit[a]) return false; var kern = text(werte[a]), cop = streit[a]; delete streit[a];
    if (welcher === 'kern') await ablegenBehalten(a, kern);
    else { werte[a] = cop; delete klar[a]; kernSpeichern(); }   // sein Paket ist nach dem Neustart schon einmal aufgegangen
    return true;
  }
  var F = { titel: ['Zwei Schlüssel: {a}', 'Two keys: {a}', 'Два ключа: {a}', 'مفتاحان: {a}'], text: ['Ab jetzt gilt ein Schlüssel für alles. Welcher soll bleiben? Der andere wird dann von diesem Gerät gelöscht.', 'From now on one key is used for everything. Which one should stay? The other is then deleted from this device.', 'Теперь один ключ используется для всего. Какой оставить? Другой будет удалён с этого устройства.', 'من الآن يُستخدم مفتاح واحد لكل شيء. أيهما يبقى؟ سيُحذف الآخر من هذا الجهاز.'],
    kern: ['{e} · bisher für Übersetzen und Erkennen', '{e} · so far for translating and detecting', '{e} · раньше для перевода и распознавания', '{e} · كان للترجمة والتعرّف'], copilot: ['{e} · bisher für den Copilot', '{e} · so far for the copilot', '{e} · раньше для копилота', '{e} · كان للمساعد'],
    spaeter: ['Später entscheiden', 'Decide later', 'Решить позже', 'لاحقًا'] };
  /* Einmal von selbst (nur wenn gerade nichts offen ist), danach über die Zeile „Schlüssel“ im Copilot */
  function fragen(a, vonSelbst) {
    if (!streit[a] || document.querySelector('.wpp-zwei-schluessel')) return Promise.resolve(false);
    if (vonSelbst && (document.querySelector('dialog[open], #modals .dlg') || document.hidden)) { setTimeout(function () { void fragen(a, true); }, 3000); return Promise.resolve(false); }
    schreiben(GEFRAGT, true); var i = sprachNr(), A = W.Erkennung && W.Erkennung.ANBIETER && W.Erkennung.ANBIETER[a], name = A ? A.label.split(' (')[0] : a, wort = function (k, w) { return F[k][i].replace('{e}', '\u2068' + ende(w) + '\u2069'); };
    return fenster('wpp-zwei-schluessel', F.titel[i].replace('{a}', name), F.text[i], [['copilot', wort('copilot', streit[a])], ['kern', wort('kern', werte[a])], ['spaeter', F.spaeter[i]]], 'zwei', 'spaeter').then(function (w) {
      if (w !== 'kern' && w !== 'copilot') return false; return entscheiden(a, w).then(function () { window.dispatchEvent(new Event('wpp:ki-schluessel')); return true; });
    });
  }
  function sprachNr() { return Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(String(document.documentElement.lang || 'de').slice(0, 2))); }
  /* Kleines Fenster mit Knöpfen untereinander; Esc oder daneben getippt = der letzte Weg (vorsichtig) → Kennung des Knopfs */
  function fenster(klasse, titel, satz, knoepfe, kenn, vorsichtig) {
    return new Promise(function (fertig) {
      var g = document.createElement('div'), d = document.createElement('div'), el = function (art, t, k) { var x = document.createElement(art); x.textContent = t; if (k) x.className = k; return x; };
      g.className = 'dlg-grund ' + klasse; d.className = 'dlg'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.dataset.keinUe = '';
      var zu = function (w) { g.remove(); document.removeEventListener('keydown', taste, true); fertig(w); }, taste = function (e) { if (e.key === 'Escape') { e.stopPropagation(); zu(vorsichtig); } };
      d.append(el('h2', titel), el('p', satz)); var z = el('div', '', 'zeile'); z.style.cssText = 'flex-direction:column;align-items:stretch;gap:8px'; var erst = null;
      knoepfe.forEach(function (x) { var b = el('button', x[1], 'knopf'); b.type = 'button'; b.dataset[kenn] = x[0]; b.style.cssText = 'white-space:normal;text-align:center'; b.onclick = function () { zu(x[0]); }; z.append(b); if (x[0] === vorsichtig) erst = b; });
      d.append(z); g.append(d); g.addEventListener('click', function (e) { if (e.target === g) zu(vorsichtig); }); document.addEventListener('keydown', taste, true); (document.getElementById('modals') || document.body).append(g); if (erst) erst.focus();
    });
  }
  /* Eingetragen wird oft beim Copilot; der Kern steht ab Werk auf einem anderen Anbieter. Hat der keinen Schlüssel, gilt der, der da ist */
  function anbieterPassend(a) { if (einst && werte[a] && !text(werte[einst.anbieter])) { einst.anbieter = a; kernSpeichern(); } }
  async function starten() {
    var k = window.__wfpdf; if (!k || !k.EINST) return; einst = k.EINST; var alt = Object.assign({}, einst.schluessel || {});
    Object.keys(alt).forEach(function (a) { var w = text(alt[a]); if (w) { werte[a] = w; klar[a] = w; } });
    Object.defineProperty(einst, 'schluessel', { configurable: true, enumerable: true, get: function () { return huelle; }, set: alleSetzen });
    if (!PRO) return;
    var pakete = lesen(PAKETE) || {}, A = null; try { A = await ablageHolen(); } catch (e) { console.warn('KI-Schlüssel', e && e.name); }
    for (var a of new Set(Object.keys(pakete).concat(Object.keys(klar)))) {
      var vorher = klar[a] || '', w = null;
      if (A && A.istPaket(pakete[a])) try { w = await A.auf(geheimnis(false), 'schluessel-' + a, pakete[a]); } catch (_) { fehler[a] = 'zu'; }
      if (text(werte[a]) !== vorher) continue;                                                                    // die Person hat gerade selbst eingetragen
      if (w && vorher && w !== vorher) streit[a] = w;                                                               // zwei verschiedene: beide behalten, fragen
      else if (w) { werte[a] = w; if (klar[a]) { delete klar[a]; kernSpeichern(); } }                                  // nach einem Neustart aufgegangen: jetzt darf der Klartext weg
      else if (vorher && await verschliessen(a, vorher)) delete fehler[a];                                         // zum ersten Mal: Paket dazu, der Klartext bleibt bis zum nächsten Start
    }
    if (Object.keys(streit).length && !lesen(GEFRAGT)) setTimeout(function () { void fragen(Object.keys(streit)[0], true); }, 1200);
    if (werte.anthropic) anbieterPassend('anthropic'); else Object.keys(werte).some(function (x) { if (werte[x]) { anbieterPassend(x); return true; } return false; });
  }
  var bereit = new Promise(function (ok) { document.addEventListener('DOMContentLoaded', function () { starten().catch(function (e) { console.warn('KI-Schlüssel', e && e.name); }).then(ok); }); });
  window.WPPKiSchluessel = {
    klartextWeb: function (a) { return !PRO && !!klar[a]; },   // Web: aus den Einstellungen des Kerns, liegt unverschlüsselt im Browser
    dauerhaft: PRO, bereit: function () { return bereit; },
    wert: async function (a) { await bereit; return streit[a] || text(werte[a]) || null; },   // für den Copilot
    fehler: function (a) { return !text(werte[a]) && fehler[a] === 'zu' ? 'zu' : ''; },
    /* → true = bleibt auf dem Gerät, false = gilt nur bis zum Schließen */
    setzen: async function (a, w) {
      await bereit; w = text(w); if (!w) return false;
      if (!PRO) { werte[a] = w; sitzung[a] = true; if (einst && !text(werte[einst.anbieter])) einst.anbieter = a; return false; }
      if (streit[a]) { if (w === text(werte[a])) { await entscheiden(a, 'kern'); return true; } if (await verschliessen(a, w)) streit[a] = w; return true; }   // beim Copilot neu eingetragen: der des Kerns bleibt
      werte[a] = w; await ablegen(a, w); anbieterPassend(a); return true;
    },
    konflikt: function (a) { return streit[a] ? { kern: ende(werte[a]), copilot: ende(streit[a]) } : null; }, entscheiden: function (a, w) { return entscheiden(a, w); }, fragen: function (a) { return fragen(a); },
    weg: async function (a) {
      await bereit; if (streit[a]) { delete streit[a]; var w = text(werte[a]); delete fehler[a]; await ablegenBehalten(a, w); return; }   // nur der des Copiloten; danach gilt der des Kerns überall
      werte[a] = ''; delete sitzung[a]; delete fehler[a]; if (PRO) await paketWeg(a); else { delete klar[a]; kernSpeichern(); } }
  };

  /* ---------- Maske für „Mit KI übersetzen“ ---------- */
  var SPERRE = ['Die Maske für Namen und Nummern ließ sich nicht laden. Es geht nichts hinaus.', 'The mask for names and numbers could not be loaded. Nothing is sent.', 'Не удалось загрузить маску для имён и номеров. Ничего не отправляется.', 'تعذّر تحميل قناع الأسماء والأرقام. لن يُرسل شيء.'];
  /* Die Maske kennt die Sprache nicht: fragen, nie still senden. → true nur nach einem Tipp auf „Trotzdem senden“ */
  var S = { titel: ['Trotzdem an die KI senden?', 'Send to the AI anyway?', 'Всё равно отправить в ИИ?', 'هل تريد الإرسال إلى الذكاء الاصطناعي رغم ذلك؟'], ja: ['Trotzdem senden', 'Send anyway', 'Всё равно отправить', 'إرسال رغم ذلك'], nein: ['Nicht senden', 'Do not send', 'Не отправлять', 'عدم الإرسال'] };
  window.WPPKiSchluessel.trotzdemSenden = function (satz) { var i = sprachNr(); return fenster('wpp-ki-sprache', S.titel[i], satz, [['nein', S.nein[i]], ['ja', S.ja[i]]], 'sprache', 'nein').then(function (w) { return w === 'ja'; }); };
  W.kiMaske = { verdecken: async function (texte, info) {
    try { var m = await import(adresse('pro-copilot-ki.mjs')); return await m.default.uebersetzen.verdecken(texte, info || {}); }
    catch (e) { console.warn('Maske', e && e.name); var s = SPERRE[Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(String(document.documentElement.lang || 'de').slice(0, 2)))]; return { texte: [], sperre: s, zurueck: async function () { throw new Error(s); } }; }
  } };
})();

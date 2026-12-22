/* Ein KI-Schlüssel für alles, und die Maske für „Mit KI übersetzen“ (WPP-B3 für HS-WPP, 22.12.2026). Kern byte-gleich.
 * 1. Schlüssel: „Mit KI übersetzen“, „Mit KI erkennen“ (Kern, EINST.schluessel) und der Copilot benutzen denselben, je Anbieter einen. In der App liegt er
 *    verschlüsselt (AES-GCM, wie bisher beim Copilot: wpp_ki_schluessel_v1, gepinnte schluessel.mjs). EINST.schluessel ist dafür ein Zugriff: im
 *    Arbeitsspeicher der Wert, in JSON.stringify (einstSpeichern) nur, was noch nicht sicher verschlüsselt liegt.
 *    Ein Klartext-Schlüssel des Kerns von früher wird verschlüsselt dazugelegt und erst gelöscht, wenn das Paket nach einem Neustart wieder aufging.
 *    Lässt sich etwas nicht verschlüsseln oder öffnen, bleibt der Klartext stehen: ein Schlüssel geht nie verloren.
 *    Web-Fassung (geteilte Adresse): Der Kern legt ab wie immer; was im Copilot eingetragen wird, gilt nur bis zum Schließen.
 * 2. WFP.kiMaske (Schnittstelle Kern ab 1.2.14): steht sofort da; lädt die Maske nicht, wird gesperrt – nie Klartext.
 *   window.WPPKiSchluessel = { bereit(), wert(anbieter), setzen(anbieter, wert), weg(anbieter), fehler(anbieter), dauerhaft } */
(function () {
  'use strict';
  var GERAET = 'wpp_ki_geraet_v1', PAKETE = 'wpp_ki_schluessel_v1', KERN = 'wfpdf_einst_v1';
  var PRO = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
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
  var werte = {}, klar = {}, fehler = {}, sitzung = {}, einst = null, folge = Promise.resolve();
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
    if (w) void ablegen(a, w); else if (alt) void paketWeg(a);        // nur was wirklich da war, wird gelöscht
  }
  function alleSetzen(neu) { neu = neu || {}; var k = new Set(Object.keys(werte).concat(Object.keys(neu))); k.forEach(function (a) { einer(a, text(neu[a])); }); }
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
      if (w) { werte[a] = w; if (klar[a]) { delete klar[a]; kernSpeichern(); } }                                  // nach einem Neustart aufgegangen: jetzt darf der Klartext weg
      else if (vorher && await verschliessen(a, vorher)) delete fehler[a];                                         // zum ersten Mal: Paket dazu, der Klartext bleibt bis zum nächsten Start
    }
    if (werte.anthropic) anbieterPassend('anthropic'); else Object.keys(werte).some(function (x) { if (werte[x]) { anbieterPassend(x); return true; } return false; });
  }
  var bereit = new Promise(function (ok) { document.addEventListener('DOMContentLoaded', function () { starten().catch(function (e) { console.warn('KI-Schlüssel', e && e.name); }).then(ok); }); });
  window.WPPKiSchluessel = {
    dauerhaft: PRO, bereit: function () { return bereit; },
    wert: async function (a) { await bereit; return text(werte[a]) || null; },
    fehler: function (a) { return !text(werte[a]) && fehler[a] === 'zu' ? 'zu' : ''; },
    /* → true = bleibt auf dem Gerät, false = gilt nur bis zum Schließen */
    setzen: async function (a, w) {
      await bereit; w = text(w); if (!w) return false;
      if (!PRO) { werte[a] = w; sitzung[a] = true; if (einst && !text(werte[einst.anbieter])) einst.anbieter = a; return false; }
      werte[a] = w; await ablegen(a, w); anbieterPassend(a); return true;
    },
    weg: async function (a) { await bereit; werte[a] = ''; delete sitzung[a]; delete fehler[a]; if (PRO) await paketWeg(a); else { delete klar[a]; kernSpeichern(); } }
  };

  /* ---------- Maske für „Mit KI übersetzen“ ---------- */
  var W = window.WFP = window.WFP || {}, SPERRE = ['Die Maske für Namen und Nummern ließ sich nicht laden. Es geht nichts hinaus.', 'The mask for names and numbers could not be loaded. Nothing is sent.', 'Не удалось загрузить маску для имён и номеров. Ничего не отправляется.', 'تعذّر تحميل قناع الأسماء والأرقام. لن يُرسل شيء.'];
  W.kiMaske = { verdecken: async function (texte, info) {
    try { var m = await import(adresse('pro-copilot-ki.mjs')); return await m.default.uebersetzen.verdecken(texte, info || {}); }
    catch (e) { console.warn('Maske', e && e.name); var s = SPERRE[Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(String(document.documentElement.lang || 'de').slice(0, 2)))]; return { texte: [], sperre: s, zurueck: async function () { throw new Error(s); } }; }
  } };
})();

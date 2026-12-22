/* Workflow PDF Pro · Vorlesen (Klaus am Tablet, HS-WPP 22.12.2026: „Auf diesem Gerät gibt es keine Stimme“).
   Die Android-WebView kennt speechSynthesis nicht (oder ohne Stimmen). In der Android-App liest darum das eigene Plugin WorkflowTts
   (ProVorlesenPlugin.java, Androids TextToSpeech); im Browser und unter Windows weiter speechSynthesis.
   Nur Stimmen, die auf dem Gerät liegen: eine Netz-Stimme schickte den vorgelesenen Text an ihren Anbieter. Nichts startet von selbst;
   „automatisch vorlesen“ ist eine eigene Wahl im Copilot (ab Werk aus). Einstellungen je Gerät: wpp_ki_vorlesen_v1. */
(() => {
  'use strict';
  const KEY = 'wpp_ki_vorlesen_v1', VORGABE = { stimme: '', sprache: '', tempo: 1, hoehe: 1, lautst: 1, auto: false };
  const CODE = { de: 'de-DE', en: 'en-US', ru: 'ru-RU', ar: 'ar-SA' };
  const app = () => String(document.documentElement.lang || 'de').slice(0, 2).toLowerCase();
  const kurz = l => String(l || '').replace('_', '-').split('-')[0].toLowerCase();
  const einst = () => { let e = null; try { e = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* privat */ } return Object.assign({}, VORGABE, e && typeof e === 'object' ? e : {}); };
  const melden = () => window.dispatchEvent(new CustomEvent('wpp:vorlesen'));
  const plugin = () => (window.Capacitor?.isNativePlatform?.() && window.Capacitor.getPlatform?.() !== 'windows' && window.Capacitor.Plugins?.WorkflowTts) || null;
  const synth = () => (typeof window.speechSynthesis === 'object' && window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function' ? window.speechSynthesis : null);
  const sprachName = k => { try { return new Intl.DisplayNames([app()], { type: 'language' }).of(k) || k; } catch { return k; } };

  /* ---------- Android ---------- */
  let geladen = null, stimmenA = [], grund = '', lauf = null, horcht = false;   /* lauf: { id, i, text } */
  function laden() {
    const p = plugin(); if (!p) return Promise.resolve(moeglich());
    if (!horcht) {
      horcht = true;
      Promise.resolve(p.addListener('vorlesen', ev => { if (!lauf || ev?.id !== lauf.id || ev.kind === 'start') return; if (ev.kind === 'error') lauf.fehler?.(ev.error || ''); lauf = null; melden(); })).catch(() => {});
    }
    return geladen ||= Promise.resolve(p.stimmen({})).then(r => {
      const zahl = {};
      stimmenA = (r?.stimmen || []).filter(v => v && v.id && !v.netz && !v.fehlt).sort((a, b) => a.lang.localeCompare(b.lang) || (b.qualitaet || 0) - (a.qualitaet || 0) || a.id.localeCompare(b.id))
        .map(v => { const k = kurz(v.lang); zahl[k] = (zahl[k] || 0) + 1; return { name: `${sprachName(k)} ${zahl[k]}`, lang: v.lang, voiceURI: v.id }; });
      grund = stimmenA.length ? '' : 'keine';
    }, f => { stimmenA = []; grund = String(f?.message || f || 'fehlt'); geladen = null; }).then(() => { melden(); return stimmenA.length > 0; });
  }
  /* Aus Androids Einstellungen zurück: vielleicht ist jetzt eine Stimme da */
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && plugin() && horcht) { geladen = null; laden(); } });

  /* ---------- gemeinsam ---------- */
  /* Browser und Windows: es gibt auch Netz-Stimmen („Google Deutsch“ in Chrome) – die schickten den Text mit den echten Namen hinaus. Nur, was der Browser
     ausdrücklich als Stimme vom Gerät meldet; sonst wird nicht vorgelesen und der Copilot sagt, dass keine Stimme da ist. Android: VorleseText.erlaubt. */
  const alle = () => (plugin() ? stimmenA : (synth()?.getVoices() || []).filter(v => v.localService === true));
  const sprache = () => einst().sprache || app();
  const stimmen = () => { const l = sprache(), a = alle(), eigene = a.filter(v => kurz(v.lang) === l); return eigene; };
  const sprachen = () => [...new Set(alle().map(v => kurz(v.lang)))].map(k => [k, sprachName(k)]).sort((a, b) => a[1].localeCompare(b[1]));
  const moeglich = () => alle().length > 0;
  if (synth()) { try { synth().addEventListener('voiceschanged', melden); } catch { /* ältere Browser */ } }
  function stopp() {
    const p = plugin();
    if (p) { if (lauf) { lauf = null; Promise.resolve(p.stopp({})).catch(() => {}); } }
    else { const s = synth(); if (s) { try { s.cancel(); } catch { /* schon still */ } } lauf = null; }
  }
  /** Liest vor. i = Kennung des Aufrufers (Nummer der Antwort), fehler(grund) bei einem Abbruch. false = es gibt keine Stimme dafür. */
  function lesen(text, i, fehler) {
    const t = String(text || '').trim(), e = einst(), l = sprache(), da = stimmen();
    const v = da.find(x => x.voiceURI === e.stimme) || da[0];
    if (!t || !v) return false;
    stopp();
    const p = plugin(), id = String(Date.now()) + '-' + Math.random().toString(36).slice(2, 8), meins = lauf = { id, i, fehler };
    if (p) {
      Promise.resolve(p.sprechen({ id, text: t.slice(0, 20000), lang: v.lang || CODE[l] || l, stimme: v.voiceURI, tempo: e.tempo, hoehe: e.hoehe, laut: e.lautst }))
        .catch(f => { if (lauf !== meins) return; lauf = null; fehler?.(String(f?.message || f)); melden(); });
    } else {
      const u = new SpeechSynthesisUtterance(t.slice(0, 8000));
      u.lang = v.lang || CODE[l] || l; u.voice = v;   // immer nennen: sonst wählt der Browser selbst, auch eine Netz-Stimme
      u.rate = e.tempo; u.pitch = e.hoehe; u.volume = e.lautst;
      u.onend = u.onerror = () => { if (lauf === meins) { lauf = null; melden(); } };
      synth().speak(u);
    }
    window.__wppVorlesen = { text: t, lang: v.lang, rate: e.tempo, pitch: e.hoehe, volume: e.lautst, stimme: e.stimme ? v.name : '' };
    return true;
  }
  window.WPPVorlesen = Object.freeze({ einst, stimmen, sprachen, sprache, sprachName, moeglich, laden, stopp, lesen,
    fuerSprache: () => stimmen().length > 0, android: () => !!plugin(), grund: () => grund,
    liestGerade: i => !!lauf && lauf.i === i,
    setzen(k, w) { const e = einst(); e[k] = w; if (k === 'sprache') e.stimme = ''; try { localStorage.setItem(KEY, JSON.stringify(e)); } catch { /* nur dieses Mal */ } },
    /** Androids Seite „Text-in-Sprache“ (Stimme laden) */
    einrichten: () => { const p = plugin(); return p?.einrichten ? Promise.resolve(p.einrichten({})) : Promise.reject(new Error('nur Android')); } });
})();

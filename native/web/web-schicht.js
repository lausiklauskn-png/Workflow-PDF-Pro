/* Web-Schicht der Web-Version (WPP-B7, 22.12.2026; nur im Web-Bau, siehe tools/native/prepare-pwa.mjs und docs/WEB-VERSION.md).
   1. „Update“/⟳: der Kern meldet dafür den Service Worker ab und wirft alle Vorräte weg, danach hängt der Start am Netz. Hier lädt der Worker die
      neue Fassung erst ganz und geprüft, dann wird umgeschaltet. Ohne Netz oder bei einem Fehler bleibt die laufende Fassung, wie sie ist.
   2. Übernimmt eine neue Fassung (hier oder in einem anderen Fenster), lädt jedes offene Fenster nach dem Speichern neu: nie zwei Fassungen in einem.
   3. Der Kern nennt sich in seinen Texten „Workfloh PDF“; daneben ist Basic oft wirklich installiert. In der Web-Version steht darum der Pro-Name.
   Der Kern bleibt byte-gleich. */
(() => {
  'use strict';
  if (!window.WPPWeb || window.WPPWebSchicht) return;
  const T = {
    laedt: ['Neueste Fassung wird geladen …', 'Loading the latest version …', 'Загружается новейшая версия …', 'يجري تحميل أحدث إصدار …'],
    aktuell: ['Du hast die neueste Fassung.', 'You have the latest version.', 'У вас новейшая версия.', 'لديك أحدث إصدار.'],
    keinNetz: ['Die neue Fassung ließ sich nicht laden. Du arbeitest mit der bisherigen weiter.', 'The new version could not be loaded. You keep working with the current one.', 'Не удалось загрузить новую версию. Вы продолжаете работать с прежней.', 'تعذّر تحميل الإصدار الجديد. تتابع العمل بالإصدار الحالي.']
  };
  const t = k => T[k][Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(String(document.documentElement.lang || 'de').slice(0, 2)))];
  const melde = k => { try { window.__wfpdf.dlg.toast(t(k)); } catch { /* vor dem Start */ } };
  const SW = navigator.serviceWorker, warte = ms => new Promise(r => setTimeout(r, ms));
  let laeuft = false, neu = false;

  /** Speichern wie beim Schließen (der Kern und die Hülle hören auf pagehide), dann dasselbe Dokument nach dem Neuladen wieder öffnen (Merker des Kerns). */
  async function neuLaden() {
    if (neu) return; neu = true;
    try { window.dispatchEvent(new Event('pagehide')); } catch { /* weiter */ }
    try { const S = window.__wfpdf.S; if (S.doc) sessionStorage.setItem('wfpdf_weiter_v1', JSON.stringify({ id: S.doc.id, modus: S.modus, oben: document.getElementById('edFlaeche')?.scrollTop || 0, zoom: S.zoom || 1, alt: window.__wfpdf.versionNummer(), zeit: S.doc.updatedAt || '' })); } catch { /* dann ohne */ }
    // Angenommene Striche und laufende Speichervorgänge zu Ende bringen, höchstens 5 s (danach trägt der Notstand sie beim Start nach).
    try { await Promise.race([window.WPPDokument?.marker?.ruhe?.(), warte(5000)]); } catch { /* weiter */ }
    await warte(400); location.reload();
  }
  const fertig = w => new Promise((ja, nein) => { const p = () => (w.state === 'installed' || w.state === 'activated' ? ja(w) : w.state === 'redundant' ? nein(new Error('Laden gescheitert')) : 0); w.addEventListener('statechange', p); p(); });
  // sw.js selbst holt der Browser, auch er ohne Frist; danach kommt jedes Stück mit der Frist des Dienstes (STILLE in sw-vorlage.js)
  const mitFrist = (p, ms) => { let u; return Promise.race([p, new Promise((_, nein) => { u = setTimeout(() => nein(new Error('Frist')), ms); })]).finally(() => clearTimeout(u)); };
  async function aktualisieren() {
    if (laeuft) return false; laeuft = true; melde('laedt');
    try {
      let r = (await SW.getRegistrations())[0];
      if (!r) r = await mitFrist(SW.register(window.WPPWeb.bereich + 'sw.js', { scope: window.WPPWeb.bereich, updateViaCache: 'none' }), 60000);
      else await mitFrist(r.update(), 60000);
      const w = r.installing || r.waiting; if (w) await fertig(w);
      if (r.waiting) { r.waiting.postMessage('wpp-uebernehmen'); await warte(8000); await neuLaden(); return true; }   // meist lädt controllerchange vorher neu
      melde('aktuell'); return false;
    } catch { melde('keinNetz'); return false; }
    finally { laeuft = false; }
  }
  if (SW) {
    let vorher = !!SW.controller;
    SW.addEventListener('controllerchange', () => { if (vorher) void neuLaden(); vorher = true; });
    // Der Wechsel kam, bevor hier jemand zuhörte (Rückweg auf die alte App, CI 28.12.2026): sonst liefe diese Seite unter einem Dienst, der ihre Dateien nicht kennt
    if (window.WPPWeb.dienst && SW.controller && SW.controller !== window.WPPWeb.dienst) void neuLaden();
    document.addEventListener('click', e => { if (!e.target.closest?.('#btnNeu')) return; e.preventDefault(); e.stopImmediatePropagation(); void aktualisieren(); }, true);
  }

  // ---------- Name ----------
  const ALT = /Workfloh[ -]PDF(?!-Page)/g, NIE = '[id^="sbkim-"], [class^="sbkim-"], script, style, textarea, input, select, [contenteditable="true"], .seiten';
  const tausch = s => s.replace(ALT, 'Workflow PDF Pro');
  function durch(n) {
    if (n.nodeType === Node.TEXT_NODE) { if (!n.parentElement || n.parentElement.closest(NIE)) return; const s = tausch(n.nodeValue); if (s !== n.nodeValue) n.nodeValue = s; return; }
    if (n.nodeType !== Node.ELEMENT_NODE || n.closest(NIE)) return;
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); let x; while ((x = w.nextNode())) if (x.nodeValue.includes('Workfloh')) durch(x);
    for (const e of [n, ...n.querySelectorAll('[title*="Workfloh"], [aria-label*="Workfloh"]')]) for (const a of ['title', 'aria-label']) { const v = e.getAttribute(a); if (v && v.includes('Workfloh')) { const s = tausch(v); if (s !== v) e.setAttribute(a, s); } }
  }
  let offen = new Set();
  // Erst nach der Sprachschicht des Kerns (sie sucht den deutschen Schlüssel mit „Workfloh PDF“): ein Mikrotask später, wie native-ohne-web.js.
  const beobachter = new MutationObserver(l => { if (!offen.size) queueMicrotask(() => { const o = offen; offen = new Set(); for (const n of o) if (n.isConnected) durch(n); }); for (const m of l) { if (m.type === 'characterData') offen.add(m.target); else for (const n of m.addedNodes) offen.add(n); } });
  const start = () => { durch(document.body); beobachter.observe(document.body, { childList: true, subtree: true, characterData: true }); };
  if (document.body && document.readyState !== 'loading') start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
  window.WPPWebSchicht = Object.freeze({ aktualisieren });
})();

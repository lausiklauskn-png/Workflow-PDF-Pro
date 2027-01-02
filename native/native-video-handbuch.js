/* Video-Handbuch in Workflow PDF Pro (Klaus 01.01.2027): Anschluss des gemeinsamen Bausteins native/pro-video-handbuch.js.
   Eine kleine Strich-Kamera oben (neben der Version; Scanner, „Stapel prüfen“ und Einstellungen verdecken den Kopf und tragen sie selbst), die Kapitelliste in der
   Hilfe statt des alten Erklärvideos, die Kachel „Video“ spielt das ganze Video. Ins Netz geht es erst nach einem Tipp. Kern byte-gleich. */
(function () {
  'use strict';
  const B = window.FPVideoHandbuch; if (!B) return;
  /* Kennungen der Kapitel (zugesagt von der Videoseite, nie umbenennen). Titel und Zeiten stehen nur dort. */
  const BIBLIOTHEK = ['bibliothek', 'ueberblick', 'uebersetzen', 'noch-mehr'], DOKUMENT = ['lesen', 'markieren', 'text-aendern', 'ausfuellen', 'seiten', 'pruefen', 'uebersetzen'];
  const GRUPPE = { ocr: ['lesen'], text: ['text-aendern'], markieren: ['markieren'], ausfuellen: ['ausfuellen'], seiten: ['seiten'], ki: ['copilot'] };
  const $ = id => document.getElementById(id), zuSehen = e => !!(e && !e.hidden && e.getClientRects().length);
  function ansicht() {
    let k = BIBLIOTHEK;
    if ($('sc-ed')?.classList.contains('on')) k = zuSehen($('wppSeiten')) ? GRUPPE.seiten : GRUPPE[window.WPPDokument?.leisteOffen?.()] || (document.querySelector('#wppWzLeiste [data-gruppe="textaendern"][aria-pressed="true"]') ? GRUPPE.text : DOKUMENT);
    return window.WPPCopilot?.zustand?.auf ? ['copilot', ...k.filter(x => x !== 'copilot')] : k;
  }
  // Die App liefert jede eigene Seite mit COEP aus, der fremde Rahmen muss darum „credentialless“ können; im Browser (GitHub Pages) gibt es kein COEP
  const V = B.einrichten({ video: 'workflow-pdf-pro-erklaervideo', ansicht, coep: () => !!window.Capacitor?.isNativePlatform?.() || window.crossOriginIsolated === true });
  window.WPPVideoHandbuch = { V, ansicht, knopf: V.kameraFuer, zeigen: V.zeigen, alle: () => V.auf([]) };

  /* ---------- die Kamera im Kopf ---------- */
  const inDenKopf = () => { const z = $('wppMarkeZeile'); if (!z) return false; const k = V.kamera(); k.id = 'wppVideoKamera';
    // hinter Version und Update-Fähnchen, nie „als Letztes“: in der Demo will das Zeichen DEMO ganz hinten stehen, beide schoben sich sonst endlos weg und die Seite stand
    const setzen = () => { const vor = [$('wppUpdateFahne'), $('wppKopfVersion')].find(e => e && e.parentNode === z); if (vor ? vor.nextElementSibling !== k : k.parentNode !== z) { if (vor) vor.after(k); else z.prepend(k); } };
    setzen(); new MutationObserver(setzen).observe(z, { childList: true }); return true; };
  if (!inDenKopf()) { const w = new MutationObserver(() => { if (inDenKopf()) w.disconnect(); }); w.observe(document.documentElement, { childList: true, subtree: true }); }

  /* ---------- Ansichten, die den Kopf verdecken ---------- */
  function ueberdeckt(e) {
    if (!(e instanceof HTMLElement)) return;
    if (e.matches('.scan')) { const setzen = () => { const z = e.querySelector('.scan-kopf [data-schliessen]'); if (z && !e.querySelector('[data-fpv-kamera]')) z.after(V.kameraFuer(['scannen'])); }; setTimeout(setzen, 0); }
    if (e.matches('.wpp-stapel')) { const k = V.kameraFuer(['stapel-pruefen']), setzen = () => { const z = e.querySelector('.wpp-stapel-kopf [data-stapel-zu]'); if (z && z.previousElementSibling !== k) z.before(k); }; setzen(); new MutationObserver(setzen).observe(e, { childList: true }); }
  }
  new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(ueberdeckt))).observe(document.body, { childList: true });

  /* ---------- Hilfe: Kapitelliste statt „Erklärvideo“ ---------- */
  function hilfe(d) {
    const alt = d.querySelector('button[data-video]'); if (!alt || !d.querySelector('[data-hb]') || d.querySelector('[data-fpv-abschnitt]')) return;
    const reihe = alt.closest('.zeile') || alt, davor = reihe.previousElementSibling, web = d.querySelector('[data-webseite]')?.closest('p');
    const schliessen = () => d.querySelector('[data-x]')?.click();
    const neu = V.liste(null, schliessen); if (davor?.matches('p.hinweis')) davor.remove(); web?.remove(); reihe.replaceWith(neu);
    const ort = neu.parentElement, erst = [...ort.children].find(c => c.tagName === 'OL'); if (erst) ort.insertBefore(neu, erst);   // gleich oben: die Liste ist das Handbuch
  }
  const modals = $('modals'); if (modals) new MutationObserver(() => modals.querySelectorAll('.dlg').forEach(hilfe)).observe(modals, { childList: true, subtree: true });

  /* ---------- Androids Zurück schließt zuerst das kleine Fenster ---------- */
  addEventListener('load', () => { const nav = window.WFPNativeNavigation; if (!nav || nav.__fpv) return; nav.__fpv = true; const davor = nav.back.bind(nav); nav.back = () => V.zu() || davor(); });
})();

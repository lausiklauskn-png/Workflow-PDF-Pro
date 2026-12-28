/* Suche nach Bedeutung als Lämpchen im Suchfeld (Klaus 28.12.2026, Vorbild Mein Rezeptbuch): Anschluss des gemeinsamen Bausteins native/pro-zeichen.js an den Kern
   (window.__wfpdf.bedeutung) und die Ablage „KI-Modelle“ (window.WPPSprache). Gerechnet und geladen wird nur im Kern. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), W = () => window.__wfpdf, BED = () => W()?.bedeutung?.BED, L = () => $('bedeutungLeiste');
  /* Liegt das Modell schon ganz auf dem Gerät? Nur nachsehen, keine Anfrage. */
  async function liegtDa() {
    if (window.WPPSprache?.bedeutungWo?.() === 'ja') return true;
    try { const da = new Set((await (await caches.open('transformers-cache')).keys()).map(r => r.url)), M = 'Xenova/multilingual-e5-small/';
      return ['https://family-projekt.de/models/' + M, 'https://huggingface.co/' + M + 'resolve/main/'].some(o => ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx'].every(f => da.has(o + f)));
    } catch { return false; }
  }
  const merken = () => { const w = W(); if (!w.EINST.bedeutung) { w.EINST.bedeutung = true; w.einstSpeichern(); } };
  const S = {
    stand() { const B = BED(); if (!B) return null; const o = B.ordnet;
      return { art: B.zustand === 'ordnet' && B.still ? 'bereit' : B.zustand, prozent: B.zustand === 'laedt' ? B.stand?.prozent : o?.gesamt ? o.fertig / o.gesamt * 100 : 0, grund: (L()?.querySelector('[data-bed-text]')?.textContent || '').replace(/^⚠️\s*/u, '') }; },
    liegtDa,
    // Mit Zustimmung lädt der Kern und ordnet alles ein; ohne nur mit dem Modell vom Gerät, Neues ordnet er danach still ein
    einschalten(laden) { merken(); return W().bedeutung.bedeutungStarten(laden ? undefined : { einordnen: false }); },
    ausschalten: () => W().bedeutung.bedeutungAus(), anhalten: () => W().bedeutung.einordnenStopp(), nochmal: () => L()?.querySelector('[data-bed-nochmal]')?.click(),
    ablageZu: () => window.WPPSprache?.bedeutungWo?.() === 'zu', async nachsehen() { merken(); return await window.WPPSprache.bedeutungNachsehen() === 'zu'; },
    freierPlatz: async () => (await window.Capacitor?.Plugins?.WorkflowFiles?.speicher?.({}))?.frei ?? -1,
    toast: text => { try { (W()?.dlg?.toast || W()?.toast)?.(text); } catch { /* still */ } }
  };
  (function bauen() {
    const form = $('bibForm'), feld = $('bibSuche'); if (!form || !feld || !L() || !BED()) { setTimeout(bauen, 60); return; }
    const z = window.ProZeichen.sinn(S); z.knopf.id = 'wppSinn'; z.knopf.classList.add('bib-knopf'); ($('bibMic') || form.lastElementChild).before(z.knopf);
    new MutationObserver(z.zeigen).observe(L(), { childList: true, attributes: true, attributeFilter: ['data-bed-zustand', 'data-bed-still'] });
    // Modell schon da: von der ersten Suche an auch nach Bedeutung, ohne Tipp und ohne Netz. Nicht, wenn die Person sie selbst ausgeschaltet hat, nie schon beim Öffnen.
    let uhr = 0; const vonSelbst = () => { if (W().EINST.bedeutung !== false && feld.value.trim()) void z.einschaltenVonSelbst(); };
    form.addEventListener('submit', vonSelbst); feld.addEventListener('input', () => { clearTimeout(uhr); uhr = setTimeout(vonSelbst, 1200); });
  })();
})();

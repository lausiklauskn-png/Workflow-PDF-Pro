/* Wechsel von der bisherigen einfachen App zur Browser-App „Workflow PDF“ unter derselben Adresse (28.12.2026). Steht vollständig im Kopf von index.html.
   Der alte Dienst holt die Seite zuerst aus dem Netz, alles andere aus seinem Vorrat. Ohne diese Weiche liefe die neue Seite unter dem alten Dienst; risse das
   Laden ab, stünde beim nächsten Start ohne Netz eine halbe App da. Darum: solange der neue Dienst nicht ganz geladen und geprüft ist, zeigt das Gerät die
   bisherige App aus ihrem Vorrat (dieselben Dokumente), und der neue lädt daneben. Ist er fertig und kein anderes Fenster offen, wird umgeschaltet.
   Kommt die Seite schon vom neuen Dienst (er trägt oben seine Fassung ein) oder ist es der erste Besuch, tut die Weiche nichts. */
(() => {
  const marke = document.querySelector('meta[name="wpdf-dienst"]'), D = navigator.serviceWorker;
  /* Übernimmt ein anderer Dienst, während diese Seite noch lädt (Rückweg auf die alte App, CI 28.12.2026), kennt er ihre Dateien nicht: es bliebe eine halbe App stehen,
     auch ohne web-schicht.js, die den Wechsel sonst bemerkt. Darum hier, in der Seite selbst: Wechsel oder fehlende eigene Datei beim Laden → neu laden, höchstens
     einmal in 30 s (ohne Netz und mit geräumtem Vorrat hülfe es nicht). */
  if (D && marke.content) {
    const halb = () => { if (window.WPPWebSchicht) return; const K = 'wpdf-web:tor', S = sessionStorage; if (Date.now() - (Number(S.getItem(K)) || 0) < 30000) return; S.setItem(K, String(Date.now())); location.reload(); };
    const fehlt = e => { const t = e.target, u = t && (t.src || t.href); if (/^(SCRIPT|LINK)$/.test(t?.tagName) && String(u).startsWith(new URL('./', location.href).href)) halb(); };
    D.addEventListener('controllerchange', halb); addEventListener('error', fehlt, true); addEventListener('load', () => removeEventListener('error', fehlt, true), { once: true });
  }
  if (!D || !D.controller || marke.content) return;
  const bereich = new URL('./', location.href).href, NEU = 'name="wpdf-dienst"', warte = ms => new Promise(r => setTimeout(r, ms));
  document.write('<plaintext style="display:none">');   // der Rest der Seite wird nicht mehr ausgeführt; angehalten (window.stop) ließe sie sich nicht neu schreiben
  /* Neu geschrieben wird erst NACH „load“, nie darin: sonst meldet der Browser der neuen Seite ihr „load“ nicht mehr, und alles, was darauf wartet (Übernahme,
     Zurück-Taste, Anmeldung des Dienstes), beginnt nie (02.01.2027, etwa 1 von 30 Starts unter Last). */
  const gelesen = new Promise(r => { const danach = () => setTimeout(r, 0); if (document.readyState === 'complete') danach(); else addEventListener('load', danach, { once: true }); });
  const allein = w => new Promise(r => { const k = new MessageChannel(); k.port1.onmessage = e => r(e.data === true); w.postMessage('wpdf-wenn-allein', [k.port2]); setTimeout(r, 4000, false); });
  /** Die bisherige Seite aus ihrem Vorrat. Der alte Dienst überschreibt den Eintrag der geöffneten Adresse; darum liegt sie gleich beim ersten Mal noch einmal daneben. */
  async function bisherige() {
    for (const n of await caches.keys()) {
      if (!/^workfloh-pdf-v\d+$/.test(n)) continue;
      const c = await caches.open(n);
      for (const a of ['?bisher', 'index.html', '']) { const m = await c.match(bereich + a), t = m && await m.text(); if (t && !t.includes(NEU)) { if (a !== '?bisher') await c.put(bereich + '?bisher', new Response(t, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })); return t; } }
    }
    return null;
  }
  (async () => {
    let seite = null;
    try {
      const alt = await bisherige(), r = await D.getRegistration(bereich);
      if (r && r.waiting) {
        const um = new Promise(ja => D.addEventListener('controllerchange', () => ja(true), { once: true }));
        if (await allein(r.waiting) && await Promise.race([um, warte(10000)])) { location.reload(); return; }
      }
      if (r) r.update().catch(() => {});
      seite = alt;
    } catch (e) { console.warn('Wechsel der Fassung', e); }
    // Kein Vorrat der bisherigen App (vom Browser geräumt): dann die neue Seite direkt
    if (!seite) seite = (await (await fetch(location.href)).text()).replace('<meta name="wpdf-dienst" content="">', '<meta name="wpdf-dienst" content="direkt">');
    await gelesen; document.open(); document.write(seite); document.close();
  })();
})();

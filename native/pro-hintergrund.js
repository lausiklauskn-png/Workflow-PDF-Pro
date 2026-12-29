/* Hintergrundaufgabe aller Pro-Apps (Leitfaden § 3: „Prüfen, Einordnen, Sichern laufen im Hintergrund … in der
   Android-App als native Hintergrundaufgabe“). Quelle: Private Brain Pro (native/pro-hintergrund.js), byte-gleich
   kopiert nach Workflow PDF Pro und BookLedgerPro, gepinnt mit den Bedien-Bausteinen (pro-bedienung-herkunft.json).

   Gerechnet wird weiter in der Seite. Solange eine Aufgabe läuft, hält der Android-Dienst ProHintergrundDienst die App
   am Leben (Mitteilung „Läuft im Hintergrund“ mit Stand und „Anhalten“), der Prozessor schläft
   bei dunklem Bildschirm nicht ein (Wake Lock) und die WebView behält ihre Priorität.
   Ohne Android-Brücke (PWA, Windows, Probe) läuft dieselbe Arbeit einfach so — nichts wird vorgetäuscht:
   `aufgabe.geschuetzt` sagt, ob der Dienst wirklich steht.

   const a = await ProHintergrund.beginnen({ art: 'sichern', titel: 'Sicherung läuft' });
   a.stand('Dokument 3 von 40', 3, 40); if (a.signal.aborted) …; a.ende();
   oder: await ProHintergrund.lauf({ art, titel }, async a => { … }); */
(() => {
  'use strict';
  if (window.ProHintergrund) return;
  const FASSUNG = 2;
  const plugin = () => window.Capacitor?.isNativePlatform?.() ? window.Capacitor?.Plugins?.ProHintergrund : null;
  const laufend = new Map();
  let zaehler = 0, gefragt = false, hoerer = null;

  /* Fassung 2 (25.12.2026, im Emulator gemessen): Ist die Seite verdeckt (Bildschirm aus, andere App vorn), kommt requestAnimationFrame gar
     nicht mehr, setTimeout nur noch einmal je Sekunde, und nach fünf Minuten friert Android die Seite samt Arbeitern ganz ein. Gegen das
     Einfrieren sagt das Plugin der WebView, sie sei noch zu sehen (document.hidden bleibt dann false); Bilder kommen trotzdem nicht
     verlässlich. Hier das Übrige: pdf.js zeichnet über requestAnimationFrame: eine Aufgabe, die
     gescannte Seiten liest, blieb dort stehen, obwohl der Dienst lief. Solange eine Aufgabe läuft, kommt ein Bild spätestens nach
     BILD_MS auch ohne den Browser, und auf einer verdeckten Seite (Windows, Browser) kommen Bilder und Zeiten aus der Uhr eines kleinen
     Arbeiters. Ohne Aufgabe bleibt alles beim Browser. */
  const echt = { bild: window.requestAnimationFrame?.bind(window), bildAb: window.cancelAnimationFrame?.bind(window), zeit: window.setTimeout.bind(window), zeitAb: window.clearTimeout.bind(window) };
  const wartet = new Map();          // eigene Kennungen sind negativ: id → {fn, bild}
  const BILD_MS = 120;
  let nr = 0, uhr = null, bilderDa = true;
  function ablaufen(id) { const x = wartet.get(id); if (!x) return; wartet.delete(id); if (x.frame) echt.bildAb?.(x.frame); if (x.spaet) echt.zeitAb(x.spaet); x.fn(); }
  function stellen() {
    if (uhr !== null) return uhr;
    try {
      const adresse = URL.createObjectURL(new Blob(['onmessage=e=>setTimeout(()=>postMessage(e.data[0]),e.data[1])'], { type: 'text/javascript' }));
      uhr = new Worker(adresse); uhr.onmessage = e => ablaufen(e.data); uhr.onerror = () => { const alle = [...wartet.keys()]; uhr = false; for (const id of alle) echt.zeit(() => ablaufen(id), 0); };
    } catch { uhr = false; }
    return uhr;
  }
  const verdeckt = () => laufend.size > 0 && document.hidden;
  if (echt.bild && typeof Worker === 'function') {
    window.requestAnimationFrame = fn => {
      if (!laufend.size) return echt.bild(fn);
      const id = -(++nr), x = { fn: () => fn(performance.now()), bild: true, frame: 0, spaet: 0 }; wartet.set(id, x);
      if (document.hidden && stellen()) { uhr.postMessage([id, 16]); return id; }
      x.frame = echt.bild(() => { x.frame = 0; bilderDa = true; ablaufen(id); });
      x.spaet = echt.zeit(() => { x.spaet = 0; bilderDa = false; ablaufen(id); }, bilderDa ? BILD_MS : 16); // kamen zuletzt keine, nicht jedes Mal so lange warten
      return id;
    };
    window.cancelAnimationFrame = id => { if (id < 0) { const x = wartet.get(id); if (x?.frame) echt.bildAb(x.frame); if (x?.spaet) echt.zeitAb(x.spaet); wartet.delete(id); } else echt.bildAb(id); };
    window.setTimeout = (fn, ms, ...werte) => {
      if (typeof fn !== 'function' || !verdeckt() || !stellen()) return echt.zeit(fn, ms, ...werte);
      const id = -(++nr); wartet.set(id, { fn: () => fn(...werte) }); uhr.postMessage([id, Math.max(0, Number(ms) || 0)]); return id;
    };
    window.clearTimeout = id => { if (id < 0) wartet.delete(id); else echt.zeitAb(id); };
    // Was beim Verdecken gerade auf ein Bild wartet, bekäme keins mehr.
    document.addEventListener('visibilitychange', () => { if (verdeckt() && stellen()) for (const [id, x] of wartet) if (x.bild && x.frame) uhr.postMessage([id, 16]); });
  }

  function zuhoeren(p) {
    if (hoerer || typeof p?.addListener !== 'function') return;
    hoerer = p.addListener('abbruch', e => {
      const a = laufend.get(e?.id); if (!a) return;
      a.grund = e?.grund || 'mitteilung'; a._abbruch.abort(a.grund);
    });
  }

  // Beim Laden der Seite: eine frühere Seite (neu geladen) kann kein Ende mehr melden.
  // In einem Rahmen nie: das nähme der Hauptseite (oder einem anderen Rahmen) ihre laufende Aufgabe weg. Der Rahmen meldet seine eigenen
  // beim Verlassen selbst ab. Mehrere Seiten der App dürfen zugleich Aufgaben haben: eine Mitteilung, ein Wake Lock, bis die letzte endet.
  try { const p = plugin(); if (window.top === window) { if (p?.aufraeumen) p.aufraeumen().catch(() => {}); } else window.addEventListener('pagehide', () => { for (const a of [...laufend.values()]) a.ende(); }); zuhoeren(p); } catch { /* ohne Brücke */ }

  async function beginnen({ art = 'arbeit', titel = '', text = '' } = {}) {
    const p = plugin(), id = art + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7) + '-' + (++zaehler);
    const abbruch = new AbortController();
    let letzte = 0, offen = null, beendet = false, neuerTitel = '';
    const a = {
      id, art, signal: abbruch.signal, _abbruch: abbruch, geschuetzt: false, grund: '',
      // Stand höchstens einmal je Sekunde an Android (die Mitteilung flackert sonst); der letzte gewinnt.
      stand(t = '', i = 0, n = 0) {
        if (beendet || !p) return;
        const senden = () => { offen = null; letzte = Date.now(); p.stand({ id, ...(neuerTitel ? { titel: neuerTitel } : {}), text: String(t || ''), i: Math.max(0, i | 0), n: Math.max(0, n | 0) }).catch(() => {}); };
        if (offen) clearTimeout(offen);
        const warte = 1000 - (Date.now() - letzte);
        if (warte <= 0) senden(); else offen = setTimeout(senden, warte);
      },
      /** Dieselbe Aufgabe geht mit anderer Arbeit weiter (erst holen, dann lesen): neuer Titel ab dem nächsten Stand, kein neuer Dienst. */
      titel(t) { neuerTitel = String(t || ''); },
      abbrechen(grund = 'seite') { a.grund = grund; abbruch.abort(grund); },
      ende() {
        if (beendet) return; beendet = true; laufend.delete(id); if (offen) clearTimeout(offen);
        if (p) p.ende({ id }).catch(() => {});
      }
    };
    laufend.set(id, a);
    if (p) {
      zuhoeren(p);
      // Nach der Mitteilung nur fragen, wenn die Aufgabe direkt aus einem Tipp kommt (nie ungefragt beim Start, nie in
      // Proben ohne Tipp). Ohne Erlaubnis läuft der Dienst trotzdem; Android zeigt ihn dann nur in der Aufgabenliste.
      if (!gefragt && navigator.userActivation?.isActive && typeof p.erlauben === 'function') { gefragt = true; try { await p.erlauben(); } catch { /* nein ist erlaubt */ } }
      try { a.geschuetzt = !!(await p.beginnen({ id, titel: String(titel || ''), text: String(text || '') }))?.geschuetzt; }
      catch { a.geschuetzt = false; }
    }
    return a;
  }

  async function lauf(angaben, arbeit) {
    const a = await beginnen(angaben);
    try { return await arbeit(a); } finally { a.ende(); }
  }

  window.ProHintergrund = Object.freeze({
    FASSUNG, beginnen, lauf,
    verfuegbar: () => !!plugin(),
    aktiv: () => laufend.size
  });
})();

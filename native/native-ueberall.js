/* „Überall suchen“ in Workflow PDF Pro (Pro-Umbau 12, Klaus m7 2026-10-30). Der Kasten ist der gemeinsame Baustein
   native/pro-ueberall.js (gepflegt in Private Brain Pro, hier byte-gleich, Pin native/pro-bedienung-herkunft.json); diese Datei sagt nur,
   was Workflow PDF Pro dazugibt:
   • diese App: Wortsuche über die Bibliothek (Name, Ordner, Seitentext) — dieselbe Frage wie im Suchfeld der Bibliothek
   • Tresorordner: die Fächer der anderen Pro-Apps über WorkflowVault.tresorFach (nur in der Android-App, nur bei offenem Tresorordner);
     das eigene Fach „Workflow PDF Pro“ nicht, das ist ja die Bibliothek
   • Netz: Modul 23 des Kerns (window.SbkimRendezvous, byte-1:1) — nur mit Haken
   Ein Tipp auf eine Zeile der Bibliothek öffnet das Dokument wie seine Karte. Der Kern (upstream/) bleibt unverändert. */
(() => {
  'use strict';
  if (window.WFPDemo?.aktiv) return; // Demo-Modus: nicht angeschlossen (native/native-demo.js)
  if (window.WPPUeberall) return;
  const TEXT_MAX = 8000;
  const api = () => window.Capacitor?.Plugins?.WorkflowVault;
  const ort = () => window.WFPNativeVault?.aktiv?.()?.location || null;
  function tresor() {
    const a = api();
    if (!a || typeof a.tresorFach !== 'function' || typeof a.tresorZustand !== 'function') return null;
    return {
      zustand: async () => { const z = await a.tresorZustand({ location: ort() }); return { gewaehlt: !!z.gewaehlt, offen: !!z.offen }; },
      fach: async fach => { const r = await a.tresorFach({ fach }); return window.WPPTresorBefund ? window.WPPTresorBefund.melden(r) : r; }
    };
  }
  /* Seitentext (texte: Seiten → [Wort, x, y, b, h]) zu einem Suchtext, gekappt. */
  function seitenText(seiten) {
    let s = '';
    for (const items of Array.isArray(seiten) ? seiten : []) {
      for (const item of Array.isArray(items) ? items : []) { const w = Array.isArray(item) ? item[0] : item?.str; if (typeof w === 'string') s += w + ' '; }
      if (s.length > TEXT_MAX) break;
    }
    return s.replace(/\s+/g, ' ').trim().slice(0, TEXT_MAX);
  }
  async function appSuchen(frage) {
    const DB = window.WFP?.DB;
    if (!DB || typeof DB.all !== 'function') return [];
    const ordner = new Map(); try { for (const f of await DB.all('folders')) if (f && f.id) ordner.set(f.id, f.name || ''); } catch { /* ohne Ordnernamen */ }
    const docs = [];
    for (const d of await DB.all('docs').catch(() => [])) {
      if (!d || typeof d.id !== 'string') continue;
      let text = ''; try { text = seitenText((await DB.get('texte', d.id))?.seiten); } catch { /* ohne Seitentext */ }
      docs.push({ ...d, _ordner: ordner.get(d.folderId) || '', _text: text });
    }
    return window.ProUeberall.listeSuchen(docs, frage, { herkunft: 'app', typ: 'dokument',
      text: d => [d.name, d._ordner, d._text].filter(Boolean).join(' · '), name: d => d.name || d.id, id: d => d.id });
  }
  function oeffnen(z) {
    const k = document.querySelector('#dokGitter .dok[data-id="' + CSS.escape(String(z.id)) + '"] [data-auf]');
    if (k) { k.click(); return; }
    // Karte gerade nicht im Bild (anderer Ordner, Filter): die Bibliothek nach dem Namen filtern, dann steht sie da.
    const feld = document.getElementById('bibSuche'), form = document.getElementById('bibForm');
    if (feld && form) { feld.value = z.name || ''; form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true })); }
  }
  function einsetzen() {
    if (!window.ProUeberall || !window.ProBedienung) return false;
    const form = document.getElementById('bibForm');
    if (!form) return false;
    if (document.getElementById('wppUeberall')) return true;
    const k = window.ProUeberall.kasten({
      appName: 'Workflow PDF Pro', eigenesFeld: false, frage: () => document.getElementById('bibSuche')?.value || '',
      app: appSuchen, tresor, tresorOhne: ['workflow-pdf-pro'], netz: () => window.SbkimRendezvous || null,
      mycelOeffnen: () => { try { window.SbkimRendezvousUI?.show?.(); } catch { /* fail-soft */ } },
      kannOeffnen: z => z.herkunft === 'app', oeffnen
    });
    k.element.id = 'wppUeberall'; k.element.dataset.keinUe = '';
    /* Kompakter Listenkopf (Klaus 09.12.2026, Startseite am Tablet): statt des Kastens mit großem „Suchen“ eine schlanke Zeile direkt
       unter dem Suchfeld – die Haken, ⓘ rechts daneben. Gesucht wird mit dem Suchfeld (Lupe/Enter) über die angehakten Orte.
       Überschrift und Suchen-Knopf blendet native.css aus (.wpp-ue-schlank); der Baustein selbst bleibt byte-gleich. */
    k.element.classList.add('wpp-ue-schlank');
    const ihaken = k.element.querySelector('[data-pro-ue-quellen]'), ikopf = k.element.querySelector('.pro-kasten-kopf .pro-info');
    if (ihaken && ikopf) ihaken.append(ikopf);
    form.after(k.element);
    form.addEventListener('submit', () => {
      const weitere = [...k.element.querySelectorAll('[data-pro-ue-quelle]:checked')].some(cb => cb.dataset.proUeQuelle !== 'app');
      if (weitere && (document.getElementById('bibSuche')?.value || '').trim()) void k.suchen();
      else { k.zeigen(null); const st = k.element.querySelector('[data-pro-ue-status]'); if (st) st.textContent = ''; }
    });
    // „Suche nach Bedeutung einschalten“ + ⓘ in die Zeile der Bildbeschreibung (keine eigene Zeile).
    const bed = document.getElementById('bedeutungLeiste'), bild = document.getElementById('bildZeilen');
    if (bed && bild && bed.parentElement !== bild) bild.append(bed);
    window.WPPUeberall = { element: k.element, suchen: k.suchen };
    return true;
  }
  if (!einsetzen()) document.addEventListener('DOMContentLoaded', einsetzen, { once: true });
})();

/* „Chefcode“ in Workflow PDF Pro (Pro-Umbau 13, Klaus 2026-10-30: „Ja, Schritt 1+2“, „Chef legt fest, alle 3“). Der Kasten ist der
   gemeinsame Baustein native/pro-chefcode.js (Quelle Private Brain Pro, byte-gleich); diese Datei setzt ihn nur in die Einstellungen
   des Kerns, unter die Knöpfe „Sicherung“ und „Tresor & Ablage“. Der Kern baut die Einstellungen bei jedem Öffnen neu — deshalb ein
   Beobachter, der den Kasten einsetzt, sobald der Dialog da ist. Das Netz selbst ist Modul 23 des Kerns (window.SbkimRendezvous). */
(() => {
  'use strict';
  if (window.WFPDemo?.aktiv) return; // Demo-Modus: nicht angeschlossen (native/native-demo.js)
  if (window.WPPChefcode) return;
  function einsetzen() {
    if (!window.ProChefcode || !window.ProBedienung) return;
    const backup = document.getElementById('stSicherung');
    if (!backup || document.getElementById('wppChefcode')) return;
    const k = window.ProChefcode.kasten({ rdv: () => window.SbkimRendezvous || null });
    k.element.id = 'wppChefcode'; k.element.dataset.keinUe = '';
    backup.parentElement.after(k.element);
    nachziehen(k, 0);
  }
  /* Modul 23 lädt der Kern erst nach dem Start: Wer die Einstellungen gleich öffnet, sah sonst dauerhaft „nicht geladen“ ohne Knöpfe.
     Solange der Kasten offen ist, nachsehen und neu zeichnen, sobald das Modul da ist (höchstens 60 s; „fehlt“ hat keine Eingaben). */
  function nachziehen(k, n) {
    if (n >= 200 || k.element.querySelector('[data-pro-cc-lage]')?.dataset.proCcLage !== 'fehlt') return;
    setTimeout(() => { if (!k.element.isConnected) return; if (window.SbkimRendezvous) k.zeichnen(); nachziehen(k, n + 1); }, 300);
  }
  new MutationObserver(einsetzen).observe(document.documentElement, { childList: true, subtree: true });
  window.WPPChefcode = Object.freeze({ einsetzen });
})();

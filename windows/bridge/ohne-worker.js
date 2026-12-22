/* Workflow PDF Pro für Windows: kein Service Worker in der App (22.12.2026, Vorlage BookLedgerPro #514). Läuft als Erstes in jeder Seite des
   Hauptfensters, auch in einer Seite, die ein Worker aus einer älteren Fassung noch aus seinem Vorrat liefert. Alle Dateien liegen im Programm;
   ein Worker davor kam beim Start oft nicht an sie heran, und die App stand ohne Hülle da (kein Tresor, kein Speichern).
   Ein vorhandener Worker wird abgemeldet und die Seite EINMAL neu geladen, dann kommt sie direkt aus dem Programm. Dokumente und Einstellungen
   (IndexedDB, localStorage), Geteiltes und Sprachmodelle fasst dieses Skript nicht an, nur den alten Vorrat der Programmdateien (workfloh-pdf-v…).
   Fehlt die Hülle trotzdem, gleich aus welchem Grund, läuft die App nicht still weiter: klare Meldung, keine Eingaben. */
(() => {
  'use strict';
  if (window !== window.top || location.hostname !== 'tauri.localhost') return;
  const HUELLE = ['WFPNativeFiles', 'WFPNativeImport', 'WFPNativeIncoming', 'WFPNativeVault', 'WFPNativeNavigation'];
  const TEXTE = {
    de: ['Workflow PDF Pro ist nicht vollständig gestartet. Bitte beenden und neu starten.', 'Deine Dokumente sind nicht betroffen.', 'Neu laden'],
    en: ['Workflow PDF Pro did not start completely. Please close it and start it again.', 'Your documents are not affected.', 'Reload'],
    ru: ['Workflow PDF Pro запустился не полностью. Закройте программу и запустите её снова.', 'Ваши документы не затронуты.', 'Загрузить снова'],
    ar: ['لم يبدأ Workflow PDF Pro بالكامل. أغلق البرنامج ثم شغّله من جديد.', 'لم تتأثر مستنداتك.', 'إعادة التحميل']
  };
  const wachen = () => {
    if (!['/', '/index.html'].includes(location.pathname)) return;   // Impressum und Sicherheit haben keine Hülle
    document.addEventListener('DOMContentLoaded', () => {
      if (HUELLE.every((n) => window[n])) return;
      let sprache = 'de'; try { sprache = JSON.parse(localStorage.getItem('wfpdf_sprache_v1') || '{}').lang || 'de'; } catch { /* deutsch */ }
      const text = TEXTE[sprache] || TEXTE.de, d = document.createElement('div'); d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('data-ohne-huelle', ''); d.lang = TEXTE[sprache] ? sprache : 'de'; if (sprache === 'ar') d.dir = 'rtl';
      d.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;background:#f4f5f8;color:#17202a;font:17px/1.45 system-ui,sans-serif;text-align:center';
      const satz = (t, stil) => { const p = document.createElement('p'); p.textContent = t; p.style.cssText = 'margin:0;max-width:34rem;' + stil; return p; };
      const knopf = document.createElement('button'); knopf.type = 'button'; knopf.textContent = text[2]; knopf.style.cssText = 'font:inherit;padding:6px 18px;border:0;border-radius:6px;background:#c62828;color:#fff;cursor:pointer';
      knopf.addEventListener('click', () => location.reload());
      d.append(satz(text[0], 'font-weight:600'), satz(text[1], ''), knopf);
      document.body.inert = true; document.documentElement.append(d); knopf.focus();
    }, { once: true });
  };
  const sw = navigator.serviceWorker; if (!sw) { wachen(); return; }
  try { ServiceWorkerContainer.prototype.register = () => Promise.reject(new Error('In der Windows-App gibt es keinen Service Worker')); } catch { /* dann bleibt sw.js, das hier nur das Sprachmodell bedient */ }
  const abmelden = async () => {
    const alle = await sw.getRegistrations();
    await Promise.all(alle.map((r) => r.unregister().catch(() => false)));
    // Auch ohne Worker nachsehen: der alte legt während des Abmeldens manchmal noch etwas ab (gemessen am Windows der CI), das bliebe sonst für immer liegen
    for (const name of await caches.keys()) if (name.startsWith('workfloh-pdf-v')) await caches.delete(name);
  };
  if (!sw.controller) { abmelden().catch(() => {}); wachen(); return; }
  const ZAEHLER = 'wpp_ohne_worker'; let n = 9;
  try { n = Number(sessionStorage.getItem(ZAEHLER)) || 0; sessionStorage.setItem(ZAEHLER, String(n + 1)); } catch { /* ohne Zähler nicht neu laden: nie eine Schleife */ }
  if (n >= 3) { abmelden().catch(() => {}); wachen(); return; }
  window.stop();   // die Seite aus dem alten Vorrat läuft gar nicht erst an
  const neu = () => location.reload();
  Promise.race([abmelden(), new Promise((r) => setTimeout(r, 4000))]).then(neu, neu);
})();

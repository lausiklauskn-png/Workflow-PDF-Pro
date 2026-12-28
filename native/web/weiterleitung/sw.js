/* Löst den Service Worker der Pro-Web-Version ab, sobald ihre Adresse weiterleitet (docs/BROWSER-APP.md). Offene Fenster speichern und laden neu (web-schicht.js),
   danach führt jede Seite hier zur neuen App, auch ohne Netz. Weg kommen nur die Programmdateien der alten Fassung; Dokumente und Einstellungen bleiben liegen. */
'use strict';
const VORRAT = 'wpp-web:weiter-v1', SEITE = new URL('./index.html', self.location.href).href;
self.addEventListener('install', e => e.waitUntil(caches.open(VORRAT).then(c => c.add(new Request(SEITE, { cache: 'no-store' }))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const n of await caches.keys()) if (n.startsWith('wpp-web:schale-') || n === 'wpp-web:modelle-v1') await caches.delete(n); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // Teilen aus einer anderen App an die alte, noch installierte Fassung: samt Dateien weiterreichen
  if (e.request.method === 'POST' && u.pathname.endsWith('/teilen-empfang')) e.respondWith(Response.redirect(new URL('../Workflow-PDF/teilen-empfang', self.location.href).href, 307));
  else if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match(SEITE)));
});

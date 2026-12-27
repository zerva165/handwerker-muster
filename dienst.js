// Läuft im Browser im Hintergrund und hält eine Kopie der App bereit, damit sie auch ohne Internet startet.
// Version und Dateiliste trägt web-fassung.mjs ein. Beim Entwickeln bleibt beides leer, dann tut dieser Dienst nichts.
const VERSION = '7efdef9ff2ba';
const DATEIEN = ["./","datenschutz.html","stil.css","manifest.webmanifest","symbol.svg","symbol-180.png","symbol-192.png","symbol-512.png","ende.html","js/ablauf.js","js/app.js","js/belege.js","js/daten.js","js/ende.js","js/katalog.js","js/oberflaeche.js","js/pdf.js","js/rechnen.js","js/testfassung.js"];
const VORSILBE = 'handwerker-muster-';
const LAGER = VORSILBE + VERSION;

self.addEventListener('install', (e) => {
  if (VERSION) e.waitUntil(caches.open(LAGER).then((l) => l.addAll(DATEIEN.map((d) => new Request(d, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  // Nur eigene alte Fassungen entfernen, unter derselben Adresse können noch andere Seiten liegen.
  e.waitUntil(caches.keys().then((alle) => Promise.all(alle.filter((n) => n.startsWith(VORSILBE) && n !== LAGER).map((n) => caches.delete(n)))));
});
self.addEventListener('fetch', (e) => {
  if (!VERSION || e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(LAGER).then((l) => l.match(e.request, { ignoreSearch: true })).then((da) => da || fetch(e.request)));
});

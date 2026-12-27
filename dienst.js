// Ersetzt dienst.js, wenn der Web-Link ausgeschaltet ist: entfernt die gespeicherte App von den Geräten und zeigt die Schlussseite.
// Eingetragene Zettel bleiben auf dem Gerät, bis man sie auf der Schlussseite selbst löscht.
const VORSILBE = 'handwerker-muster-';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith(VORSILBE)) await caches.delete(n);
  await self.clients.claim();
  const ziel = `${self.registration.scope}?beendet`, fenster = await self.clients.matchAll({ type: 'window' });
  await self.registration.unregister();
  // Nicht auf das Neuladen warten: Die neue Seite wartet ihrerseits, bis dieser Schritt fertig ist.
  for (const c of fenster) c.navigate(ziel).catch(() => {});
})()));

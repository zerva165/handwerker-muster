// Seite „Der Test ist beendet“: löscht auf Wunsch alles, was die App auf diesem Gerät abgelegt hat.
const knopf = document.getElementById('loeschen'), text = document.getElementById('ergebnis');
// Wurde der Test verlängert, holt der nächste Start die neue Fassung.
navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {});
let sicher = false;
knopf.addEventListener('click', async () => {
  if (!sicher) { sicher = true; knopf.textContent = 'Wirklich alles löschen'; return; }
  try {
    await new Promise((ok, nein) => {
      const a = indexedDB.deleteDatabase('handwerker-app');
      a.onsuccess = ok; a.onerror = () => nein(a.error); a.onblocked = () => nein(new Error('Die App ist noch in einem anderen Fenster offen.'));
    });
    localStorage.removeItem('rolle');
    knopf.hidden = true;
    text.textContent = 'Gelöscht. Auf diesem Gerät ist nichts mehr gespeichert. Du kannst das Symbol vom Home-Bildschirm entfernen.';
  } catch (f) { text.textContent = `Das hat nicht geklappt: ${f.message}`; }
});

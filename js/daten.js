// Alles bleibt auf diesem Gerät, in der Datenbank des Browsers (IndexedDB).
const LAEDEN = ['stamm', 'kunden', 'zettel', 'rechnungen', 'post', 'artikel'];
let db;

const warte = (anfrage) => new Promise((ok, nein) => { anfrage.onsuccess = () => ok(anfrage.result); anfrage.onerror = () => nein(anfrage.error); });

export const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** Beispielpreise, frei erfunden. Jeder Betrieb trägt seine eigenen ein. */
export const START = () => ({
  id: 'stamm',
  betrieb: {
    name: 'Muster Elektrotechnik GmbH', strasse: 'Musterstraße 1', ort: '12345 Musterstadt', telefon: '01234 56789',
    email: 'buero@muster-betrieb.example', steuernr: '00/000/00000', bank: 'Musterbank', iban: 'DE00 0000 0000 0000 0000 00',
    mwst: 19, zahlungsziel: 14, logo: '',
  },
  lohngruppen: [
    ['azubi', 'Azubi', 3200], ['monteur', 'Monteur', 5600], ['selbstaendig', 'Selbständiger Monteur', 6100], ['ober', 'Obermonteur', 6700],
    ['meister', 'Meister', 7800], ['techniker', 'Techniker', 8200], ['leitung', 'Geschäftsleitung', 9800],
  ].map(([id, name, preisCent]) => ({ id, name, preisCent })),
  fahrzeuge: [
    { id: 'pkw', name: 'PKW', preisCent: 55 },
    { id: 'montage', name: 'Montagefahrzeug mit Werkzeug', preisCent: 115 },
  ],
  arten: ['Montage', 'Installation', 'Reparatur', 'Wartung', 'Fehlersuche', 'Inbetriebnahme', 'Prüfung und Messung', 'Demontage', 'Sonstiges'],
});

const BEISPIEL_KATALOG = [
  ['E-1001', 'Mantelleitung NYM-J 3x1,5 mm²', 'm', 95], ['E-1002', 'Mantelleitung NYM-J 3x2,5 mm²', 'm', 145], ['E-1003', 'Mantelleitung NYM-J 5x1,5 mm²', 'm', 160],
  ['E-1004', 'Mantelleitung NYM-J 5x2,5 mm²', 'm', 240], ['E-1005', 'Erdkabel NYY-J 5x6 mm²', 'm', 690], ['E-1010', 'Netzwerkkabel Cat 7 Duplex', 'm', 185],
  ['E-2001', 'Steckdose mit Schutzkontakt, reinweiß', 'Stück', 640], ['E-2002', 'Wechselschalter, reinweiß', 'Stück', 720], ['E-2003', 'Serienschalter, reinweiß', 'Stück', 980],
  ['E-2004', 'Rahmen 1-fach, reinweiß', 'Stück', 290], ['E-2005', 'Rahmen 2-fach, reinweiß', 'Stück', 460], ['E-2006', 'Netzwerkdose 2-fach Cat 6A', 'Stück', 2150],
  ['E-3001', 'Leitungsschutzschalter B16 1-polig', 'Stück', 480], ['E-3002', 'Leitungsschutzschalter B16 3-polig', 'Stück', 1890], ['E-3003', 'Fehlerstromschutzschalter 40 A / 30 mA, 4-polig', 'Stück', 4650],
  ['E-3004', 'FI/LS-Schalter B16 / 30 mA', 'Stück', 3990], ['E-3005', 'Überspannungsschutz Typ 2', 'Stück', 8900], ['E-4001', 'Schalterdose tief, unter Putz', 'Stück', 85],
  ['E-4002', 'Abzweigdose für Feuchtraum', 'Stück', 240], ['E-4003', 'Leerrohr flexibel M20', 'm', 70], ['E-4004', 'Kabelkanal 40x60 mm, reinweiß', 'm', 420],
  ['E-5001', 'Verbindungsklemme 3-fach', 'Stück', 35], ['E-5002', 'Verbindungsklemme 5-fach', 'Stück', 45], ['E-5003', 'Schrauben und Dübel, Kleinmaterial', 'Satz', 450],
].map(([nr, name, einheit, preisCent]) => ({ id: `beispiel-${nr}`, katalog: 'Beispielkatalog Elektro', nr, name, einheit, preisCent }));

const BEISPIEL_KUNDEN = [
  { id: 'k-beispiel-1', name: 'Familie Beispiel', ansprechpartner: '', strasse: 'Lindenweg 12', ort: '12345 Musterstadt', email: 'familie@beispiel.example', telefon: '' },
  { id: 'k-beispiel-2', name: 'Bäckerei Probe GmbH', ansprechpartner: 'Kim Probe', strasse: 'Marktplatz 3', ort: '12345 Musterstadt', email: 'rechnung@probe.example', telefon: '' },
];

export async function oeffnen() {
  const anfrage = indexedDB.open('handwerker-app', 1);
  anfrage.onupgradeneeded = () => {
    for (const l of LAEDEN) anfrage.result.createObjectStore(l, { keyPath: 'id' });
    const t = anfrage.transaction;
    t.objectStore('stamm').put(START());
    BEISPIEL_KATALOG.forEach((a) => t.objectStore('artikel').put(a));
    BEISPIEL_KUNDEN.forEach((k) => t.objectStore('kunden').put(k));
  };
  db = await warte(anfrage);
  const t = db.transaction(LAEDEN);
  const alles = await Promise.all(LAEDEN.map((l) => warte(t.objectStore(l).getAll())));
  const D = Object.fromEntries(LAEDEN.map((l, i) => [l, alles[i]]));
  D.stamm = D.stamm[0];
  return D;
}

/**
 * Alles oder nichts: Zettel, Rechnung und Post eines Schritts landen zusammen in der Datenbank.
 * rein: { zettel: [..] }, raus: { rechnungen: [id, ..] }
 */
export async function speichern(D, rein, raus = {}) {
  // Erst im Speicher ändern: Zwei schnelle Eingaben hintereinander dürfen sich nicht gegenseitig überschreiben.
  const vorher = { ...D };
  for (const [l, liste] of Object.entries(rein)) {
    if (l === 'stamm') { D.stamm = liste[0]; continue; }
    const neu = new Map(liste.map((x) => [x.id, x]));
    D[l] = D[l].map((x) => { const y = neu.get(x.id); neu.delete(x.id); return y || x; }).concat([...neu.values()]);
  }
  for (const [l, ids] of Object.entries(raus)) { const weg = new Set(ids); D[l] = D[l].filter((x) => !weg.has(x.id)); }
  try {
    const t = db.transaction([...new Set([...Object.keys(rein), ...Object.keys(raus)])], 'readwrite');
    const fertig = new Promise((ok, nein) => { t.oncomplete = ok; t.onerror = () => nein(t.error); t.onabort = () => nein(t.error || new Error('Speichern abgebrochen')); });
    for (const [l, liste] of Object.entries(rein)) for (const x of liste) t.objectStore(l).put(x);
    for (const [l, ids] of Object.entries(raus)) for (const id of ids) t.objectStore(l).delete(id);
    await fertig;
  } catch (f) { Object.assign(D, vorher); throw f; }
}

export async function allesLoeschen() {
  db.close();
  await new Promise((ok, nein) => {
    const a = indexedDB.deleteDatabase('handwerker-app');
    a.onsuccess = ok; a.onerror = () => nein(a.error); a.onblocked = () => nein(new Error('Die App ist noch in einem anderen Fenster offen.'));
  });
}

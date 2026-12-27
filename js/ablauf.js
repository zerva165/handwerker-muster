// Der Weg eines Zettels: ausfüllen -> Kunde unterschreibt -> Rechnung zur Kontrolle -> freigeben -> Postausgang.
// Hier wird nichts gespeichert und nichts angezeigt, nur entschieden. So lässt sich alles testen.
import { arbeitsminuten, stundenH, datum, tagIso, plusTage } from './rechnen.js';

export const STATUS = {
  entwurf: 'In Arbeit',
  zurueck: 'Zurück vom Büro',
  unterschrieben: 'Unterschrieben',
};

export function wasFehlt(z, kunde) {
  const f = [];
  if (!kunde) f.push('Kunde');
  if (!z.baustelle?.trim()) f.push('Baustelle');
  if (!z.art) f.push('Art der Arbeit');
  if (!z.zeiten.length && !z.material.length && !z.zusatz.length && !z.fahrten.length) f.push('mindestens ein Eintrag bei Arbeitszeit, Material, Zusatzarbeit oder Fahrt');
  return f;
}

/** Aus dem Zettel werden Rechnungspositionen mit den Preisen, die im Betrieb hinterlegt sind. */
export function positionen(z, stamm) {
  const satz = (id) => stamm.lohngruppen.find((l) => l.id === id)?.preisCent ?? null;
  const liste = [];
  for (const a of z.zeiten) {
    liste.push({
      gruppe: 'Arbeitszeit',
      text: `${a.lohngruppe}, ${datum(a.datum)}, ${a.von} bis ${a.bis} Uhr${Number(a.pause) ? `, ${a.pause} Min. Pause` : ''}`,
      mengeH: stundenH(arbeitsminuten(a.von, a.bis, a.pause) || 0), einheit: 'Std.', preisCent: satz(a.lohngruppeId),
    });
  }
  for (const m of z.material) {
    liste.push({ gruppe: 'Material', text: m.nr ? `${m.name} (Art.-Nr. ${m.nr})` : m.name, mengeH: m.mengeH, einheit: m.einheit, preisCent: m.preisCent ?? null });
  }
  for (const x of z.zusatz) {
    liste.push(x.abrechnung === 'fest'
      ? { gruppe: 'Zusatzarbeiten', text: `${x.text} (Festpreis)`, mengeH: 100, einheit: 'pausch.', preisCent: x.preisCent ?? null }
      : { gruppe: 'Zusatzarbeiten', text: `${x.text} (${x.lohngruppe})`, mengeH: x.stundenH, einheit: 'Std.', preisCent: satz(x.lohngruppeId) });
  }
  for (const f of z.fahrten) {
    liste.push({ gruppe: 'Fahrt', text: f.fahrzeug, mengeH: f.kmH, einheit: 'km', preisCent: stamm.fahrzeuge.find((x) => x.id === f.fahrzeugId)?.preisCent ?? null });
  }
  return liste;
}

/** Erster und letzter Arbeitstag, für „Leistungsdatum“ auf der Rechnung. */
export function leistungszeit(z) {
  const tage = [...new Set([...z.zeiten.map((a) => a.datum), ...(z.zeiten.length ? [] : [z.datum])])].sort();
  return tage.length > 1 ? `${datum(tage[0])} bis ${datum(tage.at(-1))}` : datum(tage[0]);
}

export function unterschreiben({ zettel, kunde, stamm, bild, name, jetzt, ids }) {
  const z = {
    ...zettel, status: 'unterschrieben', grund: '', kundeKopie: { ...kunde }, betriebKopie: { ...stamm.betrieb },
    fassung: (zettel.fassung || 0) + 1, unterschrift: { bild, name, zeit: jetzt },
  };
  const rechnung = {
    id: ids.rechnung, status: 'kontrolle', nummer: '', zettelId: z.id, zettelNr: z.nummer, fassung: z.fassung,
    kunde: { ...kunde }, baustelle: z.baustelle, art: z.art, leistung: leistungszeit(z), mwst: stamm.betrieb.mwst,
    positionen: positionen(z, stamm).map((p, i) => ({ ...p, id: `p${i}` })), erstellt: jetzt,
  };
  const korrigiert = z.fassung > 1;
  const post = {
    id: ids.post, art: 'zettel', status: 'wartet', zettelId: z.id, zettel: z, an: kunde.email || '', kunde: kunde.name, erstellt: jetzt,
    betreff: `Ihr Arbeitszettel ${z.nummer} vom ${datum(z.datum)}${korrigiert ? ' (korrigiert)' : ''}`,
    text: `Guten Tag,\n\nanbei erhalten Sie eine Kopie des ${korrigiert ? 'korrigierten ' : ''}Arbeitszettels, den Sie am ${datum(tagIso(new Date(jetzt)))} unterschrieben haben.\n\nDie Rechnung bekommen Sie, sobald wir sie geprüft haben.\n\nViele Grüße\n${stamm.betrieb.name}`,
    datei: `Arbeitszettel_${z.nummer}.pdf`,
  };
  return { zettel: z, rechnung, post };
}

export function freigeben({ rechnung, stamm, nummer, pruefer, jetzt, ids }) {
  const tag = tagIso(new Date(jetzt));
  const r = {
    ...rechnung, status: 'freigegeben', betrieb: { ...stamm.betrieb }, nummer, pruefer, freigabe: jetzt, datum: tag,
    faellig: plusTage(tag, stamm.betrieb.zahlungsziel),
  };
  const post = {
    id: ids.post, art: 'rechnung', status: 'wartet', rechnungId: r.id, zettelId: r.zettelId, an: r.kunde.email || '', kunde: r.kunde.name, erstellt: jetzt,
    betreff: `Rechnung ${nummer} zu Ihrem Arbeitszettel ${r.zettelNr}`,
    text: `Guten Tag,\n\nanbei erhalten Sie die Rechnung ${nummer} für die Arbeiten an der Baustelle ${r.baustelle}.\n\nBitte überweisen Sie den Betrag bis zum ${datum(r.faellig)}.\n\nVielen Dank für Ihren Auftrag und viele Grüße\n${stamm.betrieb.name}`,
    datei: `Rechnung_${nummer}.pdf`,
  };
  return { rechnung: r, post };
}

/** Büro gibt den Zettel zurück. Die alte Unterschrift gilt dann nicht mehr. */
export function zurueckgeben({ zettel, grund }) {
  const z = { ...zettel, status: 'zurueck', grund };
  delete z.unterschrift;
  delete z.kundeKopie;
  delete z.betriebKopie;
  return z;
}

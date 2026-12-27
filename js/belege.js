// Arbeitszettel und Rechnung als A4-Beleg.
import { Pdf, umbruch } from './pdf.js';
import { arbeitsminuten, stundenH, menge, euro, datum, zeitpunkt, summen, zeilensumme, GRUPPEN } from './rechnen.js';

const L = 20, R = 190, B = R - L, UNTEN = 268;
const GRAU = [105, 115, 125], BLAU = [24, 58, 92], HELL = [238, 242, 245];

class Beleg {
  constructor(titel, betrieb) { this.pdf = new Pdf(titel); this.betrieb = betrieb; this.y = 20; this.wasserzeichen(); }
  wasserzeichen() { this.pdf.text(105, 178, 'MUSTER', { g: 130, fett: true, zu: 'mitte', winkel: 52, farbe: [240, 241, 243] }); }
  platz(h) {
    if (this.y + h <= UNTEN) return false;
    this.pdf.neueSeite(); this.wasserzeichen(); this.y = 22;
    return true;
  }
  kopf() {
    const b = this.betrieb, p = this.pdf;
    let y = 18;
    if (b.logo) { const m = p.bild(b.logo, L, 12, 60, 18); y = Math.max(y, 12 + m.h); }
    else { p.text(L, 21, b.name, { g: 15, fett: true, farbe: BLAU }); y = 22; }
    let yr = 15;
    for (const t of [b.logo ? b.name : '', b.strasse, b.ort, b.telefon ? `Telefon ${b.telefon}` : '', b.email].filter(Boolean)) {
      p.text(R, yr, t, { g: 8.5, zu: 'rechts', farbe: GRAU }); yr += 4;
    }
    this.y = Math.max(y, yr) + 4;
    p.linie(L, this.y, R, this.y, { farbe: BLAU, dicke: 0.6 });
    this.y += 9;
  }
  ueberschrift(t) {
    this.platz(20);
    this.y += 5;
    this.pdf.text(L, this.y, t, { g: 11, fett: true, farbe: BLAU });
    this.y += 3;
  }
  absatz(t, g = 10) {
    for (const zeile of umbruch(t, B, g)) { this.platz(5); this.y += 4.8; this.pdf.text(L, this.y, zeile, { g }); }
    this.y += 3;
  }
  /** spalten: [{ t: Überschrift, b: Breite mm, zu }] */
  tabelle(spalten, zeilen, g = 9) {
    const kopf = () => {
      this.pdf.flaeche(L, this.y, B, 6.5, HELL);
      let x = L;
      for (const s of spalten) {
        this.pdf.text(s.zu === 'rechts' ? x + s.b - 2 : x + 2, this.y + 4.5, s.t, { g: 8, fett: true, zu: s.zu, farbe: GRAU });
        x += s.b;
      }
      this.y += 6.5;
    };
    this.platz(16);
    kopf();
    for (const zeile of zeilen) {
      const zellen = zeile.map((t, i) => umbruch(t, spalten[i].b - 4, g));
      const h = Math.max(...zellen.map((c) => c.length)) * 4.2 + 2.6;
      if (this.platz(h)) kopf();
      let x = L;
      zellen.forEach((c, i) => {
        const s = spalten[i];
        c.forEach((t, n) => this.pdf.text(s.zu === 'rechts' ? x + s.b - 2 : x + 2, this.y + 4.4 + n * 4.2, t, { g, zu: s.zu }));
        x += s.b;
      });
      this.y += h;
      this.pdf.linie(L, this.y, R, this.y);
    }
    this.y += 4;
  }
  fuss(teile) {
    const n = this.pdf.seiten.length;
    this.pdf.seiten.forEach((s, i) => {
      this.pdf.seite = s;
      this.pdf.linie(L, 276, R, 276);
      teile.forEach((t, k) => this.pdf.text(L, 280.5 + k * 3.8, t, { g: 7.5, farbe: GRAU }));
      this.pdf.text(R, 280.5, `Seite ${i + 1} von ${n}`, { g: 7.5, zu: 'rechts', farbe: GRAU });
      this.pdf.text(R, 288.1, 'Testfassung, nicht gültig', { g: 7.5, zu: 'rechts', farbe: [176, 60, 40] });
    });
    return this.pdf;
  }
}

function paare(d, liste) {
  for (const [k, v] of liste) {
    const zeilen = umbruch(v, B - 38, 10);
    d.platz(zeilen.length * 4.8);
    d.pdf.text(L, d.y, k, { g: 9, farbe: GRAU });
    zeilen.forEach((t, i) => d.pdf.text(L + 38, d.y + i * 4.8, t, { g: 10 }));
    d.y += zeilen.length * 4.8 + 1;
  }
}

export function arbeitszettelPdf(z, kunde, betrieb) {
  const d = new Beleg(`Arbeitszettel ${z.nummer}`, betrieb);
  d.kopf();
  d.pdf.text(L, d.y + 1, `Arbeitszettel ${z.nummer}`, { g: 17, fett: true });
  if (z.fassung > 1) d.pdf.text(R, d.y + 1, `Korrigierte Fassung ${z.fassung}`, { g: 10, zu: 'rechts', fett: true, farbe: [176, 60, 40] });
  d.y += 10;
  paare(d, [
    ['Kunde', [kunde?.name, kunde?.ansprechpartner ? `Ansprechpartner: ${kunde.ansprechpartner}` : '', kunde?.strasse, kunde?.ort].filter(Boolean).join('\n')],
    ['Baustelle', z.baustelle || '-'], ['Datum', datum(z.datum)], ['Art der Arbeit', z.art || '-'],
  ]);
  if (z.beschreibung?.trim()) { d.ueberschrift('Ausgeführte Arbeiten'); d.absatz(z.beschreibung.trim()); }
  if (z.zeiten.length) {
    d.ueberschrift('Arbeitszeit');
    const summe = z.zeiten.reduce((a, x) => a + stundenH(arbeitsminuten(x.von, x.bis, x.pause) || 0), 0);
    d.tabelle([{ t: 'Datum', b: 24 }, { t: 'Name', b: 42 }, { t: 'Lohngruppe', b: 42 }, { t: 'Uhrzeit', b: 28 }, { t: 'Pause', b: 16, zu: 'rechts' }, { t: 'Stunden', b: 18, zu: 'rechts' }],
      z.zeiten.map((x) => [datum(x.datum), x.name || '-', x.lohngruppe, `${x.von} - ${x.bis}`, `${Number(x.pause) || 0} Min.`, menge(stundenH(arbeitsminuten(x.von, x.bis, x.pause) || 0))]));
    if (z.zeiten.length > 1) { d.pdf.text(R - 2, d.y, `Zusammen ${menge(summe)} Stunden`, { g: 9, fett: true, zu: 'rechts' }); d.y += 5; }
  }
  if (z.material.length) {
    d.ueberschrift('Material');
    d.tabelle([{ t: 'Art.-Nr.', b: 30 }, { t: 'Bezeichnung', b: 98 }, { t: 'Menge', b: 20, zu: 'rechts' }, { t: 'Einheit', b: 22 }],
      z.material.map((m) => [m.nr || '-', m.name, menge(m.mengeH), m.einheit]));
  }
  if (z.zusatz.length) {
    d.ueberschrift('Zusatzarbeiten');
    d.tabelle([{ t: 'Beschreibung', b: 104 }, { t: 'Abrechnung', b: 66 }],
      z.zusatz.map((x) => [x.text, x.abrechnung === 'fest' ? `Festpreis ${euro(x.preisCent)} netto` : `${menge(x.stundenH)} Stunden, ${x.lohngruppe}`]));
  }
  if (z.fahrten.length) {
    d.ueberschrift('Fahrt');
    d.tabelle([{ t: 'Fahrzeug', b: 140 }, { t: 'Kilometer', b: 30, zu: 'rechts' }], z.fahrten.map((f) => [f.fahrzeug, menge(f.kmH)]));
  }
  if (z.fotos?.length) {
    d.ueberschrift('Fotos');
    d.y += 2;
    for (let i = 0; i < z.fotos.length; i += 2) {
      d.platz(62);
      const h = z.fotos.slice(i, i + 2).map((f, n) => d.pdf.bild(f.url, L + n * 87, d.y, 83, 58).h);
      d.y += Math.max(...h) + 4;
    }
  }
  d.platz(43);
  d.y += 4;
  d.absatz('Mit der Unterschrift bestätigt der Kunde die aufgeführten Arbeiten, Stunden, Materialien und Fahrten.', 9);
  if (z.unterschrift) d.pdf.bild(z.unterschrift.bild, L, d.y, 80, 24);
  d.y += 26;
  d.pdf.linie(L, d.y, L + 90, d.y, { farbe: [60, 70, 80], dicke: 0.3 });
  d.pdf.text(L, d.y + 4.5, z.unterschrift ? `${z.unterschrift.name}, ${zeitpunkt(z.unterschrift.zeit)}` : 'Unterschrift Kunde', { g: 9, farbe: GRAU });
  return d.fuss([`${betrieb.name}, ${betrieb.strasse}, ${betrieb.ort}`]);
}

export function rechnungPdf(r, betrieb) {
  const entwurf = r.status !== 'freigegeben';
  const d = new Beleg(entwurf ? 'Rechnung (Entwurf)' : `Rechnung ${r.nummer}`, betrieb);
  d.kopf();
  const oben = d.y;
  d.pdf.text(L, d.y, `${betrieb.name}, ${betrieb.strasse}, ${betrieb.ort}`, { g: 7, farbe: GRAU });
  d.y += 6;
  for (const t of [r.kunde.name, r.kunde.ansprechpartner, r.kunde.strasse, r.kunde.ort].filter(Boolean)) {
    for (const zeile of umbruch(t, 85, 11)) { d.pdf.text(L, d.y, zeile, { g: 11 }); d.y += 5.2; }
  }
  let y = oben + 6;
  for (const [k, v] of [['Rechnungsnummer', entwurf ? 'Entwurf' : r.nummer], ['Rechnungsdatum', entwurf ? '-' : datum(r.datum)], ['Leistungsdatum', r.leistung], ['Arbeitszettel', r.zettelNr]]) {
    d.pdf.text(120, y, k, { g: 9, farbe: GRAU });
    d.pdf.text(R, y, v, { g: 9.5, zu: 'rechts', fett: k === 'Rechnungsnummer' });
    y += 5.2;
  }
  d.y = Math.max(d.y, y) + 8;
  d.pdf.text(L, d.y, entwurf ? 'Rechnung (Entwurf, noch nicht freigegeben)' : `Rechnung ${r.nummer}`, { g: 16, fett: true });
  d.y += 7;
  d.absatz(`Für die Arbeiten (${r.art}) an der Baustelle ${r.baustelle.replace(/\s*\n\s*/g, ', ')} berechnen wir Ihnen:`);
  const s = summen(r.positionen, r.mwst);
  let nr = 0;
  for (const g of GRUPPEN) {
    const liste = r.positionen.filter((p) => p.gruppe === g);
    if (!liste.length) continue;
    d.ueberschrift(g);
    d.tabelle([{ t: 'Pos.', b: 12 }, { t: 'Bezeichnung', b: 78 }, { t: 'Menge', b: 18, zu: 'rechts' }, { t: 'Einheit', b: 18 }, { t: 'Einzelpreis', b: 22, zu: 'rechts' }, { t: 'Gesamt', b: 22, zu: 'rechts' }],
      liste.map((p) => [String(++nr), p.text, menge(p.mengeH), p.einheit, p.preisCent == null ? 'fehlt' : euro(p.preisCent), p.preisCent == null ? '-' : euro(zeilensumme(p.mengeH, p.preisCent))]));
    d.pdf.text(R - 2, d.y, `Summe ${g}: ${euro(s.gruppen[g] || 0)}`, { g: 9, zu: 'rechts', farbe: GRAU });
    d.y += 2;
  }
  // Summe, Zahlungsbitte und Dank bleiben zusammen, sonst steht ein einzelner Satz allein auf der nächsten Seite.
  d.platz(46);
  d.y += 4;
  for (const [k, v, fett] of [['Summe netto', euro(s.netto)], [`zuzüglich ${r.mwst} % MwSt.`, euro(s.steuer)], ['Rechnungsbetrag', euro(s.brutto), true]]) {
    if (fett) { d.pdf.linie(118, d.y - 1, R, d.y - 1, { farbe: BLAU, dicke: 0.5 }); d.y += 4; }
    d.pdf.text(118, d.y, k, { g: fett ? 12 : 10, fett });
    d.pdf.text(R - 2, d.y, v, { g: fett ? 12 : 10, fett, zu: 'rechts' });
    d.y += 5.5;
  }
  d.y += 2;
  if (!entwurf) d.absatz(`Bitte überweisen Sie den Rechnungsbetrag bis zum ${datum(r.faellig)} ohne Abzug auf das unten genannte Konto. Bitte geben Sie dabei die Rechnungsnummer an.`);
  d.absatz('Eine Kopie des unterschriebenen Arbeitszettels haben Sie bereits erhalten. Vielen Dank für Ihren Auftrag.');
  return d.fuss([`${betrieb.name}, ${betrieb.strasse}, ${betrieb.ort}`, `Steuernummer / USt-IdNr.: ${betrieb.steuernr}`, `${betrieb.bank}, IBAN ${betrieb.iban}`]);
}

// Reine Rechenfunktionen. Geld immer in ganzen Cent, Mengen in Hundertsteln.
// So gibt es keine Rundungsfehler durch Kommazahlen.

/** "7,5" -> 750, "1.234,56" -> 123456, "" -> null. Zwei Nachkommastellen. */
export function hundertstel(text) {
  if (text == null) return null;
  let t = String(text).trim().replace(/[\s€]/g, '').replace(/[−–]/g, '-');
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(t)) return null;
  const minus = t.startsWith('-');
  const [ganz, rest = ''] = t.replace('-', '').split('.');
  const stellen = (rest + '000').slice(0, 3);
  let wert = Number(ganz || 0) * 100 + Number(stellen.slice(0, 2));
  if (Number(stellen[2]) >= 5) wert += 1;
  return minus ? -wert : wert;
}

/** Minuten zwischen zwei Uhrzeiten, über Mitternacht erlaubt. null, wenn unmöglich. */
export function arbeitsminuten(von, bis, pause = 0) {
  const m = (t) => {
    const x = /^(\d{1,2}):(\d{2})/.exec(t || '');
    return x ? Number(x[1]) * 60 + Number(x[2]) : null;
  };
  const a = m(von), b = m(bis);
  if (a == null || b == null || a === b) return null;
  let dauer = b - a;
  if (dauer < 0) dauer += 24 * 60;
  dauer -= Number(pause) || 0;
  return dauer > 0 ? dauer : null;
}

/** Minuten -> Stunden in Hundertsteln (465 Minuten -> 775 = 7,75 Std.) */
export const stundenH = (minuten) => Math.round((minuten * 100) / 60);

/** Menge in Hundertsteln mal Preis in Cent, kaufmännisch gerundet. */
export function zeilensumme(mengeH, preisCent) {
  if (mengeH == null || preisCent == null) return null;
  const roh = mengeH * preisCent;
  return Math.sign(roh) * Math.round(Math.abs(roh) / 100);
}

export const GRUPPEN = ['Arbeitszeit', 'Material', 'Zusatzarbeiten', 'Fahrt', 'Sonstiges'];

export function summen(positionen, mwst) {
  const gruppen = {};
  let netto = 0, ohnePreis = 0;
  for (const p of positionen) {
    const s = zeilensumme(p.mengeH, p.preisCent);
    if (s == null) { ohnePreis++; continue; }
    gruppen[p.gruppe] = (gruppen[p.gruppe] || 0) + s;
    netto += s;
  }
  const steuer = Math.sign(netto) * Math.round((Math.abs(netto) * mwst) / 100);
  return { gruppen, netto, steuer, brutto: netto + steuer, ohnePreis };
}

const zwei = (n) => String(n).padStart(2, '0');
const tausender = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export function euro(cent) {
  if (cent == null) return 'Preis fehlt';
  const b = Math.abs(cent);
  return `${cent < 0 ? '-' : ''}${tausender(Math.floor(b / 100))},${zwei(b % 100)} €`;
}

/** 750 -> "7,5", 200 -> "2", 775 -> "7,75" */
export function menge(h) {
  if (h == null) return '';
  const b = Math.abs(h);
  const rest = zwei(b % 100).replace(/0+$/, '');
  return `${h < 0 ? '-' : ''}${tausender(Math.floor(b / 100))}${rest ? ',' + rest : ''}`;
}

/** Für Eingabefelder: 5850 -> "58,50" */
export const eingabe = (h) => (h == null ? '' : `${h < 0 ? '-' : ''}${Math.floor(Math.abs(h) / 100)},${zwei(Math.abs(h) % 100)}`);

export const tagIso = (d = new Date()) => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
export const datum = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().join('.') : '');
export function zeitpunkt(ms) {
  const d = new Date(ms);
  return `${datum(tagIso(d))}, ${zwei(d.getHours())}:${zwei(d.getMinutes())} Uhr`;
}
export function plusTage(iso, tage) {
  const [j, m, t] = iso.split('-').map(Number);
  return tagIso(new Date(j, m - 1, t + tage));
}

/** Nächste laufende Nummer eines Jahres, zum Beispiel RE-2026-0007 */
export function naechsteNummer(kuerzel, jahr, vorhandene) {
  const start = `${kuerzel}-${jahr}-`;
  const hoechste = vorhandene
    .filter((n) => n && n.startsWith(start))
    .reduce((a, n) => Math.max(a, Number(n.slice(start.length)) || 0), 0);
  return start + String(hoechste + 1).padStart(4, '0');
}

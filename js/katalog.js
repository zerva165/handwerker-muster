// Produktkatalog aus einer CSV-Datei lesen (Tabelle als Text, zum Beispiel aus Excel gespeichert).
import { hundertstel } from './rechnen.js';

/** Bytes -> Text. Excel speichert oft im alten Windows-Format, das wird erkannt. */
export function alsText(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

export function zerlege(text) {
  const erste = text.split(/\r?\n/, 1)[0];
  const trenner = [';', '\t', ','].map((t) => [t, erste.split(t).length]).sort((a, b) => b[1] - a[1])[0][0];
  const zeilen = [];
  let zeile = [], feld = '', inText = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inText) {
      if (c === '"' && text[i + 1] === '"') { feld += '"'; i++; }
      else if (c === '"') inText = false;
      else feld += c;
    } else if (c === '"' && feld === '') inText = true;
    else if (c === trenner) { zeile.push(feld.trim()); feld = ''; }
    else if (c === '\n') { zeile.push(feld.trim()); zeilen.push(zeile); zeile = []; feld = ''; }
    else if (c !== '\r') feld += c;
  }
  if (feld || zeile.length) { zeile.push(feld.trim()); zeilen.push(zeile); }
  return zeilen.filter((z) => z.some((f) => f));
}

const SPALTEN = {
  pe: /^(pe|preiseinheit|preis pro|preis je)$/,
  nr: /^(art\.?-?\s?(nr|nummer)\.?|artikel-?\s?(nr|nummer)\.?|nr\.?|nummer|sku|bestell-?(nr|nummer)\.?)$/,
  name: /^(bezeichnung|artikelbezeichnung|kurztext|artikel|name|text|beschreibung|produkt)$/,
  einheit: /^(einheit|mengeneinheit|me|vpe)$/,
  preis: /^((netto|verkaufs|einzel|vk-?|listen)?-?preis|vk|ep)(\s*\(?(€|eur|netto|in €|in eur)\)?)*$/,
};

/** Liefert { artikel, uebersprungen, fehler } */
export function leseKatalog(text) {
  const zeilen = zerlege(text);
  if (!zeilen.length) return { artikel: [], uebersprungen: 0, fehler: 'Die Datei ist leer.' };
  const kopf = zeilen[0].map((f) => f.toLowerCase().trim());
  const wo = {};
  for (const [feld, muster] of Object.entries(SPALTEN)) {
    const i = kopf.findIndex((k, n) => muster.test(k) && !Object.values(wo).includes(n));
    if (i >= 0) wo[feld] = i;
  }
  const mitKopf = wo.name != null && wo.preis != null;
  if (!mitKopf) {
    if (zeilen[0].length < 4 || hundertstel(zeilen[0][3]) == null) {
      return { artikel: [], uebersprungen: 0, fehler: 'Spalten nicht erkannt. Die erste Zeile braucht mindestens „Bezeichnung“ und „Preis“, dazu am besten „Artikelnummer“ und „Einheit“.' };
    }
    Object.assign(wo, { nr: 0, name: 1, einheit: 2, preis: 3 });
    delete wo.pe;
  }
  const artikel = [];
  let uebersprungen = 0;
  for (const z of zeilen.slice(mitKopf ? 1 : 0)) {
    const name = z[wo.name];
    let preis = hundertstel(z[wo.preis]);
    // Großhändler nennen Preise oft je 100 Stück oder Meter.
    const pe = wo.pe != null ? Number(z[wo.pe]) || 1 : 1;
    if (preis != null && pe > 1) preis = Math.round(preis / pe);
    if (!name || preis == null || preis < 0) { uebersprungen++; continue; }
    artikel.push({ nr: (wo.nr != null && z[wo.nr]) || '', name, einheit: (wo.einheit != null && z[wo.einheit]) || 'Stück', preisCent: preis });
  }
  return { artikel, uebersprungen, fehler: artikel.length ? '' : 'Keine Artikel mit Bezeichnung und Preis gefunden.' };
}

/** Alle Suchwörter müssen vorkommen, egal in welcher Reihenfolge. */
export function suche(artikel, frage, hoechstens = 40) {
  const glatt = (s) => s.toLowerCase().replace(/×/g, 'x').replace(/,/g, '.');
  const worte = glatt(frage).split(/\s+/).filter(Boolean);
  const treffer = [];
  for (const a of artikel) {
    const t = glatt(`${a.nr} ${a.name}`);
    if (worte.every((w) => t.includes(w))) treffer.push(a);
    if (treffer.length >= hoechstens) break;
  }
  return treffer;
}

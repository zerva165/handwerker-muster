// Kleiner PDF-Schreiber ohne fremde Bausteine. Maße in Millimetern, Nullpunkt oben links.
// Aus denselben Zeichenbefehlen entsteht auch die Vorschau (SVG), damit Vorschau und PDF immer gleich aussehen.
const N = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,549,333,333,333,576,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,549,611,556,556,556,556,500,556,500,744,222,333,1000,222,222,333,333,350,556,1000,1000];
const F = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,549,333,333,333,576,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,549,611,611,611,611,611,556,611,556,744,278,500,1000,278,278,500,500,350,556,1000,1000];
const SONDER = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '™': 0x99 };
const SONDER_REIHE = Object.keys(SONDER);
const ERSATZ = { 'Ω': 'Ohm', 'Ω': 'Ohm', '≤': '<=', '≥': '>=', '→': '->', '−': '-', '\u202F': ' ', '\u2009': ' ', '\u2011': '-', '\t': ' ' };

/** Nur Zeichen, die die eingebaute PDF-Schrift kennt. */
export const sauber = (t) => [...String(t ?? '').normalize('NFC')].map((c) => {
  if (ERSATZ[c]) return ERSATZ[c];
  const n = c.codePointAt(0);
  return (n >= 32 && n <= 126) || (n >= 160 && n <= 255) || SONDER[c] ? c : '?';
}).join('');

const stelle = (c) => {
  const n = c.codePointAt(0);
  if (n <= 126) return n - 32;
  if (n >= 160 && n <= 255) return 95 + n - 160;
  return 95 + 96 + SONDER_REIHE.indexOf(c);
};
const PT = 72 / 25.4;

/** Breite in mm bei Schriftgröße in Punkt */
export function breite(t, groesse, fett = false) {
  const w = fett ? F : N;
  let s = 0;
  for (const c of sauber(t)) s += w[stelle(c)] || 556;
  return (s * groesse) / 1000 / PT;
}

/** Text auf Zeilen verteilen, zu lange Wörter werden geteilt. */
export function umbruch(t, maxBreite, groesse, fett = false) {
  const zeilen = [];
  for (const absatz of String(t ?? '').split(/\r?\n/)) {
    let zeile = '';
    for (let wort of absatz.split(/ +/)) {
      if (!wort) continue;
      const neu = zeile ? `${zeile} ${wort}` : wort;
      if (breite(neu, groesse, fett) <= maxBreite) { zeile = neu; continue; }
      if (zeile) zeilen.push(zeile);
      while (breite(wort, groesse, fett) > maxBreite && wort.length > 1) {
        let n = wort.length - 1;
        while (n > 1 && breite(wort.slice(0, n), groesse, fett) > maxBreite) n--;
        zeilen.push(wort.slice(0, n));
        wort = wort.slice(n);
      }
      zeile = wort;
    }
    zeilen.push(zeile);
  }
  return zeilen;
}

const ausBase64 = (dataUrl) => {
  const roh = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const b = new Uint8Array(roh.length);
  for (let i = 0; i < roh.length; i++) b[i] = roh.charCodeAt(i);
  return b;
};

/** Breite, Höhe und Farbkanäle aus einer JPEG-Datei lesen */
export function jpegMasse(b) {
  if (b[0] !== 0xff || b[1] !== 0xd8) throw new Error('Kein JPEG-Bild');
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) {
      return { h: (b[i + 5] << 8) + b[i + 6], w: (b[i + 7] << 8) + b[i + 8], kanaele: b[i + 9] };
    }
    i += m === 0xff ? 1 : 2 + (b[i + 2] << 8) + b[i + 3];
  }
  throw new Error('JPEG-Größe nicht lesbar');
}

const xml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const z = (n) => (Math.round(n * 1000) / 1000).toString();

export class Pdf {
  constructor(titel) { this.titel = titel; this.seiten = []; this.bilder = []; this.neueSeite(); }
  neueSeite() { this.seite = []; this.seiten.push(this.seite); }

  text(x, y, t, { g = 10, fett = false, zu = 'links', farbe = [30, 38, 46], winkel = 0 } = {}) {
    this.seite.push({ a: 't', x, y, t: sauber(t), g, fett, zu, farbe, winkel });
  }
  linie(x1, y1, x2, y2, { farbe = [170, 178, 186], dicke = 0.2 } = {}) { this.seite.push({ a: 'l', x1, y1, x2, y2, farbe, dicke }); }
  flaeche(x, y, w, h, farbe) { this.seite.push({ a: 'f', x, y, w, h, farbe }); }

  /** Bild in einen Rahmen einpassen, Seitenverhältnis bleibt. Gibt die echte Größe zurück. */
  bild(dataUrl, x, y, maxW, maxH, zu = 'links') {
    let i = this.bilder.findIndex((b) => b.url === dataUrl);
    if (i < 0) {
      const daten = ausBase64(dataUrl);
      i = this.bilder.push({ url: dataUrl, daten, ...jpegMasse(daten) }) - 1;
    }
    const b = this.bilder[i];
    const f = Math.min(maxW / b.w, maxH / b.h);
    const w = b.w * f, h = b.h * f;
    this.seite.push({ a: 'b', i, x: zu === 'rechts' ? x + maxW - w : x, y, w, h });
    return { w, h };
  }

  _x(o) {
    const b = breite(o.t, o.g, o.fett);
    return o.zu === 'rechts' ? -b : o.zu === 'mitte' ? -b / 2 : 0;
  }

  alsSvg() {
    const rgb = (f) => `rgb(${f.join(',')})`;
    return this.seiten.map((s, n) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" role="img" aria-label="Seite ${n + 1} von ${this.seiten.length}"><rect width="210" height="297" fill="#fff"/>${s.map((o) => {
      if (o.a === 'l') return `<line x1="${z(o.x1)}" y1="${z(o.y1)}" x2="${z(o.x2)}" y2="${z(o.y2)}" stroke="${rgb(o.farbe)}" stroke-width="${o.dicke}"/>`;
      if (o.a === 'f') return `<rect x="${z(o.x)}" y="${z(o.y)}" width="${z(o.w)}" height="${z(o.h)}" fill="${rgb(o.farbe)}"/>`;
      if (o.a === 'b') return `<image href="${this.bilder[o.i].url}" x="${z(o.x)}" y="${z(o.y)}" width="${z(o.w)}" height="${z(o.h)}"/>`;
      if (!o.t) return '';
      const anker = { links: 'start', mitte: 'middle', rechts: 'end' }[o.zu];
      const dreh = o.winkel ? ` transform="rotate(${-o.winkel} ${z(o.x)} ${z(o.y)})"` : '';
      return `<text x="${z(o.x)}" y="${z(o.y)}" font-family="Helvetica, Arial, sans-serif" font-size="${z(o.g / PT)}" font-weight="${o.fett ? 700 : 400}" fill="${rgb(o.farbe)}" text-anchor="${anker}"${dreh}>${xml(o.t)}</text>`;
    }).join('')}</svg>`);
  }

  alsBytes() {
    const teile = [], wo = [];
    let laenge = 0;
    const enc = new TextEncoder();
    const raus = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; teile.push(b); laenge += b.length; };
    const objekt = (nr, ...inhalt) => { wo[nr] = laenge; raus(`${nr} 0 obj\n`); inhalt.forEach(raus); raus('\nendobj\n'); };
    const winansi = (t) => [...t].map((c) => {
      const n = SONDER[c] || c.codePointAt(0);
      return c === '(' || c === ')' || c === '\\' ? `\\${c}` : n > 126 ? `\\${n.toString(8).padStart(3, '0')}` : c;
    }).join('');
    const farbe = (f) => f.map((v) => z(v / 255)).join(' ');
    const Y = (mm) => (297 - mm) * PT;

    raus('%PDF-1.4\n');
    raus(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
    const ersteSeite = 6, ersterInhalt = ersteSeite + this.seiten.length, erstesBild = ersterInhalt + this.seiten.length;
    objekt(1, '<< /Type /Catalog /Pages 2 0 R /Lang (de-DE) >>');
    objekt(2, `<< /Type /Pages /Count ${this.seiten.length} /Kids [${this.seiten.map((_, i) => `${ersteSeite + i} 0 R`).join(' ')}] >>`);
    objekt(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    objekt(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    objekt(5, `<< /Title (${winansi(sauber(this.titel))}) /Producer (Handwerker App) >>`);
    const xobj = this.bilder.map((_, i) => `/B${i} ${erstesBild + i} 0 R`).join(' ');
    this.seiten.forEach((_, i) => objekt(ersteSeite + i, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.276 841.89] /Resources << /Font << /N 3 0 R /F 4 0 R >> /XObject << ${xobj} >> >> /Contents ${ersterInhalt + i} 0 R >>`));
    this.seiten.forEach((s, i) => {
      const c = s.map((o) => {
        if (o.a === 'l') return `${farbe(o.farbe)} RG ${z(o.dicke * PT)} w ${z(o.x1 * PT)} ${z(Y(o.y1))} m ${z(o.x2 * PT)} ${z(Y(o.y2))} l S`;
        if (o.a === 'f') return `${farbe(o.farbe)} rg ${z(o.x * PT)} ${z(Y(o.y + o.h))} ${z(o.w * PT)} ${z(o.h * PT)} re f`;
        if (o.a === 'b') return `q ${z(o.w * PT)} 0 0 ${z(o.h * PT)} ${z(o.x * PT)} ${z(Y(o.y + o.h))} cm /B${o.i} Do Q`;
        if (!o.t) return '';
        const r = (o.winkel * Math.PI) / 180, v = this._x(o);
        const x = (o.x + v * Math.cos(r)) * PT, y = Y(o.y) + v * Math.sin(r) * PT;
        return `BT ${farbe(o.farbe)} rg /${o.fett ? 'F' : 'N'} ${o.g} Tf ${z(Math.cos(r))} ${z(Math.sin(r))} ${z(-Math.sin(r))} ${z(Math.cos(r))} ${z(x)} ${z(y)} Tm (${winansi(o.t)}) Tj ET`;
      }).join('\n');
      objekt(ersterInhalt + i, `<< /Length ${enc.encode(c).length} >>\nstream\n`, c, '\nendstream');
    });
    this.bilder.forEach((b, i) => objekt(erstesBild + i,
      `<< /Type /XObject /Subtype /Image /Width ${b.w} /Height ${b.h} /ColorSpace /${b.kanaele === 1 ? 'DeviceGray' : 'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode /Length ${b.daten.length} >>\nstream\n`, b.daten, '\nendstream'));
    const start = laenge, anzahl = erstesBild + this.bilder.length;
    raus(`xref\n0 ${anzahl}\n0000000000 65535 f \n`);
    for (let i = 1; i < anzahl; i++) raus(`${String(wo[i]).padStart(10, '0')} 00000 n \n`);
    raus(`trailer\n<< /Size ${anzahl} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${start}\n%%EOF\n`);
    const alles = new Uint8Array(laenge);
    let p = 0;
    for (const t of teile) { alles.set(t, p); p += t.length; }
    return alles;
  }
}

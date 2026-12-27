// Bausteine der Oberfläche: sicherer HTML-Text, Eingabeblätter, Rückfragen, Meldungen, Unterschriftsfeld.
class Sicher { constructor(s) { this.s = s; } toString() { return this.s; } }
const ZEICHEN = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const teil = (v) => v == null || v === false || v === true ? '' : v instanceof Sicher ? v.s : Array.isArray(v) ? v.map(teil).join('') : String(v).replace(/[&<>"']/g, (c) => ZEICHEN[c]);
/** Alles Eingesetzte wird entschärft. Nur html`…` selbst darf Markup liefern. */
export const html = (t, ...w) => new Sicher(t.reduce((a, x, i) => a + x + (i < w.length ? teil(w[i]) : ''), ''));
export const roh = (s) => new Sicher(s);

// Geht die Tastatur auf, wird das Blatt kürzer. So bleiben die Knöpfe unten immer sichtbar.
const sicht = window.visualViewport;
if (sicht) {
  // Im Browser legt sich die Tastatur über die Seite, in der iPhone-App wird die Seite selbst kürzer.
  const hoechste = {};
  const passe = () => {
    const wurzel = document.documentElement, breite = window.innerWidth;
    hoechste[breite] = Math.max(hoechste[breite] || 0, window.innerHeight);
    const tippt = document.activeElement?.matches('input, textarea, select');
    const tastatur = sicht.scale < 1.05 && (window.innerHeight - sicht.height > 120 || (tippt && hoechste[breite] - sicht.height > 120));
    wurzel.classList.toggle('tastatur', tastatur);
    wurzel.classList.toggle('knapp', tastatur && sicht.height < 300);
    wurzel.style.setProperty('--sicht', tastatur ? `${sicht.height}px` : '100dvh');
    wurzel.style.setProperty('--versatz', tastatur ? `${Math.max(0, sicht.offsetTop)}px` : '0px');
  };
  // Handy quer: über der Tastatur ist nur ein Streifen frei. Dort soll das Feld stehen, nicht die Überschrift.
  const zeigeFeld = () => {
    if (document.documentElement.classList.contains('knapp')) document.activeElement?.closest('.blatt form .feld')?.scrollIntoView({ block: 'start' });
  };
  sicht.addEventListener('resize', () => { passe(); zeigeFeld(); });
  sicht.addEventListener('scroll', passe);
  document.addEventListener('focusin', () => setTimeout(zeigeFeld, 50));
  passe();
}

export function melde(text) {
  const m = document.getElementById('meldung');
  m.textContent = text;
  m.classList.add('da');
  // Ein offenes Blatt liegt über allem, deshalb die Meldung dort hinein hängen.
  (document.querySelector('dialog[open]:last-of-type') || document.body).append(m);
  clearTimeout(melde.uhr);
  melde.uhr = setTimeout(() => m.classList.remove('da'), 3200);
}

export function blatt(inhalt, klasse = '') {
  const d = document.createElement('dialog');
  d.className = `blatt ${klasse}`;
  d.innerHTML = inhalt.toString();
  document.body.append(d);
  d.addEventListener('close', () => { document.body.append(document.getElementById('meldung')); d.remove(); });
  d.addEventListener('click', (e) => { if (e.target.closest('[data-zu]')) d.close(); });
  d.showModal();
  return d;
}

/** Eingabeblatt. fertig(werte, knopf) gibt bei einem Fehler einen Text zurück, sonst nichts. */
export function formular({ titel, felder, knopf = 'Übernehmen', zweiter = '', loeschen, bereit, fertig }) {
  const d = blatt(html`<form novalidate autocomplete="off">
    <header class="blatt-kopf"><h2 tabindex="-1" autofocus>${titel}</h2><button type="button" class="still" data-zu>Abbrechen</button></header>
    <div class="blatt-inhalt">${felder}<p class="fehler" role="alert" hidden></p></div>
    <footer class="blatt-fuss"><button class="knopf" value="fertig">${knopf}</button>${zweiter && html`<button class="knopf hell" value="weiter">${zweiter}</button>`}${loeschen && html`<button type="button" class="knopf rot" data-loeschen>Löschen</button>`}</footer>
  </form>`);
  const f = d.querySelector('form'), fehler = d.querySelector('.fehler');
  let laeuft = false;
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (laeuft) return;
    laeuft = true;
    try {
      const text = await fertig(Object.fromEntries(new FormData(f)), e.submitter?.value || 'fertig');
      if (text) { fehler.textContent = text; fehler.hidden = false; fehler.scrollIntoView({ block: 'nearest' }); } else d.close();
    } catch (x) { fehler.textContent = `Das hat nicht geklappt: ${x.message}`; fehler.hidden = false; }
    laeuft = false;
  });
  d.querySelector('[data-loeschen]')?.addEventListener('click', async () => { await loeschen(); d.close(); });
  bereit?.(f);
  return d;
}

export const frage = (titel, text, ja, rot = false) => new Promise((ok) => {
  const d = blatt(html`<div class="frage"><h2 tabindex="-1" autofocus>${titel}</h2><p>${text}</p><div class="knoepfe"><button class="knopf ${rot ? 'rot' : ''}" data-ja>${ja}</button><button class="knopf hell" data-zu>Abbrechen</button></div></div>`, 'klein');
  let antwort = false;
  d.querySelector('[data-ja]').addEventListener('click', () => { antwort = true; d.close(); });
  d.addEventListener('close', () => ok(antwort));
});

/** Liste mit Suche. zeige(frage) liefert die Einträge, gewaehlt(id) wird beim Antippen gerufen. */
export function auswahl({ titel, platzhalter, zeige, gewaehlt, unten = '' }) {
  const d = blatt(html`<div class="blatt-form"><header class="blatt-kopf"><h2 tabindex="-1" autofocus>${titel}</h2><button type="button" class="still" data-zu>Schließen</button></header>
    <div class="suche"><input type="search" placeholder="${platzhalter}" aria-label="${platzhalter}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></div>
    <div class="blatt-inhalt liste"></div><footer class="blatt-fuss">${unten}</footer></div>`);
  const liste = d.querySelector('.liste'), feld = d.querySelector('input');
  const neu = () => { liste.innerHTML = zeige(feld.value).toString(); liste.scrollTop = 0; };
  feld.addEventListener('input', neu);
  liste.addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) gewaehlt(b.dataset.id, d); });
  neu();
  return d;
}

export const feld = (name, titel, wert = '', art = {}) => html`<label class="feld ${art.breit ? 'breit' : ''}"><span>${titel}</span>${art.mehrzeilig
  ? html`<textarea name="${name}" rows="${art.mehrzeilig}" placeholder="${art.beispiel || ''}">${wert}</textarea>`
  : html`<input name="${name}" value="${wert}" type="${art.typ || 'text'}" inputmode="${art.tastatur || (art.typ === 'email' ? 'email' : 'text')}" placeholder="${art.beispiel || ''}" ${art.liste ? html`list="${art.liste}"` : ''} autocorrect="off" spellcheck="false" ${art.typ === 'email' ? html`autocapitalize="off"` : ''}>`}</label>`;

export const wahl = (name, titel, wert, liste, art = {}) => html`<label class="feld ${art.breit ? 'breit' : ''}"><span>${titel}</span><select name="${name}">${liste.map(([w, t]) => html`<option value="${w}" ${String(w) === String(wert) ? html`selected` : ''}>${t}</option>`)}</select></label>`;

/** Finger, Stift oder Maus. Punkte werden relativ gemerkt, damit Drehen des Geräts nichts verzerrt oder löscht. */
export function unterschriftsfeld(flaeche) {
  const striche = [];
  let aktiv = null;
  const stift = flaeche.getContext('2d');
  const male = (ctx, w, h, dicke) => {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = ctx.fillStyle = '#14304d'; ctx.lineWidth = dicke; ctx.lineCap = ctx.lineJoin = 'round';
    // Alle Punkte sind in Anteilen der Breite gespeichert, so bleibt die Schrift beim Drehen in Form.
    const f = Math.min(w, h / Math.max(0.2, ...striche.flat().map((p) => p.y + 0.01)));
    for (const s of striche) {
      ctx.beginPath();
      ctx.moveTo(s[0].x * f, s[0].y * f);
      if (s.length === 1) { ctx.arc(s[0].x * f, s[0].y * f, dicke / 2, 0, 7); ctx.fill(); continue; }
      for (let i = 1; i < s.length - 1; i++) ctx.quadraticCurveTo(s[i].x * f, s[i].y * f, ((s[i].x + s[i + 1].x) / 2) * f, ((s[i].y + s[i + 1].y) / 2) * f);
      ctx.lineTo(s.at(-1).x * f, s.at(-1).y * f);
      ctx.stroke();
    }
  };
  const zeichne = () => {
    const r = flaeche.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    if (!r.width) return;
    if (flaeche.width !== Math.round(r.width * d)) { flaeche.width = Math.round(r.width * d); flaeche.height = Math.round(r.height * d); }
    male(stift, flaeche.width, flaeche.height, 2.4 * d);
  };
  const punkt = (e) => { const r = flaeche.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.width }; };
  flaeche.addEventListener('pointerdown', (e) => {
    if (aktiv) return;
    e.preventDefault();
    try { flaeche.setPointerCapture(e.pointerId); } catch { /* nur bei Maus außerhalb */ }
    aktiv = { id: e.pointerId, s: [punkt(e)] };
    striche.push(aktiv.s);
    flaeche.parentElement.classList.add('beschrieben');
    zeichne();
  });
  flaeche.addEventListener('pointermove', (e) => {
    if (aktiv?.id !== e.pointerId) return;
    for (const x of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) aktiv.s.push(punkt(x));
    zeichne();
  });
  const ende = (e) => { if (aktiv?.id === e.pointerId) aktiv = null; };
  flaeche.addEventListener('pointerup', ende);
  flaeche.addEventListener('pointercancel', ende);
  flaeche.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  new ResizeObserver(zeichne).observe(flaeche);
  zeichne();
  const laenge = () => striche.reduce((a, s) => a + s.reduce((b, p, i) => b + (i ? Math.hypot(p.x - s[i - 1].x, p.y - s[i - 1].y) : 0), 0), 0);
  return {
    leer: () => laenge() < 0.12,
    loeschen: () => { striche.length = 0; flaeche.parentElement.classList.remove('beschrieben'); zeichne(); },
    bild: () => {
      const c = document.createElement('canvas');
      c.width = 1000; c.height = 320;
      male(c.getContext('2d'), c.width, c.height, 5);
      return c.toDataURL('image/jpeg', 0.85);
    },
  };
}

/** Foto oder Logo verkleinern und als JPEG liefern. */
export async function alsJpeg(datei, kante = 1280, guete = 0.72) {
  const url = URL.createObjectURL(datei);
  try {
    const b = new Image();
    b.src = url;
    await b.decode();
    const f = Math.min(1, kante / Math.max(b.naturalWidth, b.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(b.naturalWidth * f)); c.height = Math.max(1, Math.round(b.naturalHeight * f));
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(b, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', guete);
  } finally { URL.revokeObjectURL(url); }
}

function sichern(datei) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(datei);
  a.download = datei.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

const huelle = globalThis.webkit?.messageHandlers?.beleg;
/** In der iPhone- und iPad-App lässt sich die fertige E-Mail samt PDF öffnen. */
export const kannMailen = !!huelle;
/** Im Browser-Fenster geöffnet, also weder die iPhone-App noch vom Home-Bildschirm gestartet. */
export const imBrowser = !huelle && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches;
function base64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
/** Ergebnis: "verschickt", "entwurf", "abgebrochen" oder "kein-mail" */
export const mailen = (pdf, p) => huelle.postMessage({ tu: 'mail', name: p.datei, pdf: base64(pdf.alsBytes()), an: p.an, betreff: p.betreff, text: p.text });

/** Teilen-Fenster des Geräts öffnen (Mail, AirDrop, Dateien …), sonst Datei sichern. */
export async function teilen(pdf, name) {
  if (huelle) return huelle.postMessage({ tu: 'teilen', name, pdf: base64(pdf.alsBytes()) });
  const datei = new File([pdf.alsBytes()], name, { type: 'application/pdf' });
  if (navigator.canShare?.({ files: [datei] })) {
    try { await navigator.share({ files: [datei] }); } catch (e) { if (e.name !== 'AbortError') sichern(datei); }
  } else sichern(datei);
}

export function zeigeBeleg(pdf, titel, dateiname) {
  const d = blatt(html`<div class="blatt-form"><header class="blatt-kopf"><h2 tabindex="-1" autofocus>${titel}</h2><button type="button" class="still" data-zu>Schließen</button></header>
    <div class="blatt-inhalt seiten">${pdf.alsSvg().map(roh)}</div>
    <footer class="blatt-fuss"><button class="knopf" data-teilen>PDF teilen oder sichern</button></footer></div>`, 'beleg');
  d.querySelector('[data-teilen]').addEventListener('click', () => teilen(pdf, dateiname));
}

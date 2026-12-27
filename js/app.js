import { html, melde, formular, frage, auswahl, feld, wahl, unterschriftsfeld, alsJpeg, teilen, kannMailen, imBrowser, mailen, zeigeBeleg } from './oberflaeche.js';
import { oeffnen, speichern, neueId, allesLoeschen } from './daten.js';
import { hundertstel, arbeitsminuten, stundenH, menge, euro, eingabe, datum, tagIso, zeitpunkt, naechsteNummer, summen, zeilensumme, GRUPPEN } from './rechnen.js';
import { STATUS, wasFehlt, unterschreiben, freigeben, zurueckgeben } from './ablauf.js';
import { arbeitszettelPdf, rechnungPdf } from './belege.js';
import { alsText, leseKatalog, suche } from './katalog.js';
import { ENDE, vorbei } from './testfassung.js';

const app = document.getElementById('app');
let D, unterschrift;
let rolle = localStorage.getItem('rolle') === 'buero' ? 'buero' : 'monteur';

const REITER = {
  monteur: [['zettel', 'Zettel'], ['kunden', 'Kunden']],
  buero: [['kontrolle', 'Kontrolle'], ['rechnungen', 'Rechnungen'], ['post', 'Post'], ['einstellungen', 'Betrieb']],
};
const kundeVon = (z) => z.kundeKopie || D.kunden.find((k) => k.id === z.kundeId);
const zettelVon = (id) => D.zettel.find((z) => z.id === id);
const rechnungZu = (z) => D.rechnungen.find((r) => r.zettelId === z.id);
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const offen = (z) => z.status !== 'unterschrieben';
const neueste = (a, b) => b.erstellt - a.erstellt;
const zettelBeleg = (z) => arbeitszettelPdf(z, kundeVon(z), z.betriebKopie || D.stamm.betrieb);
const rechnungBeleg = (r) => rechnungPdf(r, r.betrieb || D.stamm.betrieb);

// ---------- Ansichten ----------

function wegstand(z) {
  const r = rechnungZu(z), pz = D.post.filter((p) => p.zettelId === z.id && p.art === 'zettel').sort(neueste)[0], pr = D.post.find((p) => p.zettelId === z.id && p.art === 'rechnung');
  const schritte = [
    ['Vom Kunden unterschrieben', true],
    [pz?.status === 'verschickt' ? 'Kopie an den Kunden verschickt' : 'Kopie für den Kunden liegt im Postausgang', pz?.status === 'verschickt'],
    [r?.status === 'freigegeben' ? `Rechnung ${r.nummer} geprüft und freigegeben` : 'Rechnung ist erstellt und wartet auf die Kontrolle', r?.status === 'freigegeben'],
    [pr?.status === 'verschickt' ? 'Rechnung verschickt' : 'Rechnung verschicken', pr?.status === 'verschickt'],
  ];
  return html`<ol class="weg">${schritte.map(([t, ja]) => html`<li class="${ja ? 'ja' : ''}">${t}</li>`)}</ol>`;
}

function schein(z) {
  const r = rechnungZu(z), k = kundeVon(z);
  const [klasse, text] = z.status !== 'unterschrieben' ? [z.status, STATUS[z.status]] : r?.status === 'freigegeben' ? ['fertig', 'Rechnung freigegeben'] : ['gelb', 'Unterschrieben'];
  return html`<a class="schein ${klasse}" href="#/zettel/${z.id}"><span class="oben"><b>${k?.name || 'Noch kein Kunde'}</b><span class="marke">${text}</span></span>
    <span>${z.baustelle || 'Baustelle fehlt'}</span><span class="neben">${z.nummer}, ${datum(z.datum)}${z.art ? `, ${z.art}` : ''}</span>${z.grund && html`<span class="grund">Büro: ${z.grund}</span>`}</a>`;
}

function seiteZettel() {
  const liste = [...D.zettel].sort(neueste), a = liste.filter(offen), b = liste.filter((z) => !offen(z));
  return { titel: 'Arbeitszettel', inhalt: html`${imBrowser && html`<p class="hinweis"><b>Zum Ausprobieren:</b> Bitte keine echten Kunden eintragen. Leg die App zuerst auf den Home-Bildschirm und öffne sie danach immer dort. ${/Android/.test(navigator.userAgent) ? 'Tipp dazu im Menü des Browsers auf „App installieren“ oder „Zum Startbildschirm hinzufügen“.' : 'Tipp dazu in Safari auf das Symbol links neben der Adresse, dann „Teilen“, „Mehr anzeigen“ und „Zum Home-Bildschirm“.'}</p>`}<button class="knopf gross" data-tu="neuerZettel">Neuer Arbeitszettel</button>
    ${a.length > 0 && html`<h2>In Arbeit</h2><div class="scheine">${a.map(schein)}</div>`}
    ${b.length > 0 && html`<h2>Unterschrieben</h2><div class="scheine">${b.map(schein)}</div>`}
    ${!liste.length && html`<p class="leer">Noch kein Zettel da. Leg den ersten an, trag Zeit, Material und Fahrt ein und lass auf dem Bildschirm unterschreiben.<br><br>Bitte nur zum Ausprobieren und ohne echte Kunden. Zwei Beispielkunden sind schon da.</p>`}
    ${ENDE && html`<p class="neben">Testfassung bis ${datum(ENDE)}. <a class="link" href="datenschutz.html">Datenschutz</a></p>`}` };
}

const zeile = (tu, x, haupt, neben, rechts, klasse = '') => html`<li class="${klasse}"><button type="button" class="zeile" data-tu="${tu}" data-x="${x.id}"><span><b>${haupt}</b>${neben && html`<small>${neben}</small>`}</span><strong>${rechts}</strong></button></li>`;
const abschnitt = (titel, liste, tu, knopf, summe) => html`<section class="karte"><header><h2>${titel}</h2>${summe && html`<strong>${summe}</strong>`}</header>${liste.length > 0 && html`<ul class="zeilen">${liste}</ul>`}<button type="button" class="knopf hell" data-tu="${tu}">${knopf}</button></section>`;
const stundenVon = (a) => stundenH(arbeitsminuten(a.von, a.bis, a.pause) || 0);

const zeitText = (a) => [a.name || a.lohngruppe, `${a.name ? `${a.lohngruppe}, ` : ''}${datum(a.datum)}, ${a.von} bis ${a.bis}${Number(a.pause) ? `, ${a.pause} Min. Pause` : ''}`, `${menge(stundenVon(a))} Std.`];
const zusatzText = (x) => [x.text, x.abrechnung === 'fest' ? 'Festpreis, netto' : x.lohngruppe, x.abrechnung === 'fest' ? euro(x.preisCent) : `${menge(x.stundenH)} Std.`];

function seiteZettelOffen(z) {
  const k = kundeVon(z), summe = z.zeiten.reduce((a, x) => a + stundenVon(x), 0);
  return { titel: z.nummer, zurueck: 'zettel', inhalt: html`
    ${z.grund && html`<p class="hinweis"><b>Zurück vom Büro:</b> ${z.grund} Nach der Änderung muss der Kunde noch einmal unterschreiben.</p>`}
    <div class="spalten"><div>
      <section class="karte"><header><h2>Kunde und Baustelle</h2></header>
        ${k ? html`<button type="button" class="zeile einzeln" data-tu="kundeWaehlen"><span><b>${k.name}</b><small>${k.email || 'Keine E-Mail hinterlegt'}</small></span><strong>Ändern</strong></button>` : html`<button type="button" class="knopf hell" data-tu="kundeWaehlen">Kunde wählen</button>`}
        ${feld('baustelle', 'Baustelle', z.baustelle, { mehrzeilig: 2, beispiel: 'Straße, Ort, Stockwerk' })}</section>
      <section class="karte"><header><h2>Arbeit</h2></header>
        <div class="felder">${feld('datum', 'Datum', z.datum, { typ: 'date' })}${wahl('art', 'Art der Arbeit', z.art, [['', 'Bitte wählen'], ...[...new Set([...D.stamm.arten, ...(z.art ? [z.art] : [])])].map((a) => [a, a])])}</div>
        ${feld('beschreibung', 'Was wurde gemacht?', z.beschreibung, { mehrzeilig: 4, beispiel: 'Zum Beispiel: zwei Steckdosen gesetzt, Stromkreis geprüft' })}</section>
      ${abschnitt('Arbeitszeit', z.zeiten.map((a) => zeile('zeit', a, ...zeitText(a))), 'zeit', 'Arbeitszeit eintragen', z.zeiten.length > 1 && `${menge(summe)} Std.`)}
    </div><div>
      ${abschnitt('Material', z.material.map((m) => zeile('material', m, m.name, m.nr ? `Art.-Nr. ${m.nr}` : 'Nicht im Katalog', `${menge(m.mengeH)} ${m.einheit}`)), 'materialSuchen', 'Material eintragen')}
      ${abschnitt('Zusatzarbeiten', z.zusatz.map((x) => zeile('zusatz', x, ...zusatzText(x))), 'zusatz', 'Zusatzarbeit eintragen')}
      ${abschnitt('Fahrt', z.fahrten.map((f) => zeile('fahrt', f, f.fahrzeug, '', `${menge(f.kmH)} km`)), 'fahrt', 'Fahrt eintragen')}
      <section class="karte"><header><h2>Fotos</h2></header>${z.fotos.length > 0 && html`<div class="fotos">${z.fotos.map((f) => html`<button type="button" data-tu="fotoWeg" data-x="${f.id}" aria-label="Foto ansehen oder löschen"><img src="${f.url}" alt=""></button>`)}</div>`}
        <label class="knopf hell">Foto hinzufügen<input type="file" accept="image/*" multiple data-datei="fotos" class="versteckt"></label></section>
    </div></div>
    <div class="abschluss"><button class="knopf gross" data-tu="zurUnterschrift">Kunde unterschreiben lassen</button><button class="still rot" data-tu="zettelLoeschen">Zettel löschen</button></div>`,
  nachher: () => {
    for (const n of ['baustelle', 'datum', 'art', 'beschreibung']) {
      app.querySelector(`[name=${n}]`).addEventListener('change', (e) => aendern(z.id, { [n]: e.target.value }).catch(fehlerMelden));
    }
  } };
}

function uebersicht(z) {
  const block = (t, zeilen) => zeilen.length > 0 && html`<h3>${t}</h3><ul class="lesen">${zeilen.map(([a, b, c]) => html`<li><span>${a}${b && html`<small>${b}</small>`}</span><strong>${c}</strong></li>`)}</ul>`;
  return html`${z.beschreibung && html`<h3>Ausgeführte Arbeiten</h3><p class="umbruch">${z.beschreibung}</p>`}
    ${block('Arbeitszeit', z.zeiten.map(zeitText))}
    ${block('Material', z.material.map((m) => [m.name, '', `${menge(m.mengeH)} ${m.einheit}`]))}
    ${block('Zusatzarbeiten', z.zusatz.map(zusatzText))}
    ${block('Fahrt', z.fahrten.map((f) => [f.fahrzeug, '', `${menge(f.kmH)} km`]))}
    ${z.fotos.length > 0 && html`<h3>Fotos</h3><p>${z.fotos.length} ${z.fotos.length === 1 ? 'Foto liegt' : 'Fotos liegen'} dem Zettel bei.</p>`}`;
}

function seiteUnterschrift(z) {
  const k = kundeVon(z);
  return { titel: 'Unterschrift', zurueck: `zettel/${z.id}`, ohneRahmen: true, inhalt: html`<div class="spalten">
    <section class="karte papier"><h2>${k.name}</h2><p>${z.baustelle}<br>${datum(z.datum)}, ${z.art}</p>${uebersicht(z)}</section>
    <section class="karte"><h2>Bitte prüfen und unterschreiben</h2>
      <p>Mit der Unterschrift bestätigen Sie die aufgeführten Arbeiten, Stunden, Materialien und Fahrten.</p>
      ${feld('unterzeichner', 'Ihr Name', k.ansprechpartner || '', {})}
      <div class="unterschrift"><canvas aria-label="Feld für die Unterschrift"></canvas><span>Hier unterschreiben</span></div>
      <button class="still" data-tu="unterschriftNeu">Noch einmal schreiben</button>
      <button class="knopf gross" data-tu="abschliessen">Unterschrift bestätigen</button>
      <p class="neben">${k.email ? `Eine Kopie ist für ${k.email} vorgesehen.` : 'Es ist keine E-Mail-Adresse hinterlegt.'}</p></section></div>`,
  nachher: () => { unterschrift = unterschriftsfeld(app.querySelector('canvas')); } };
}

function seiteZettelFertig(z) {
  return { titel: z.nummer, zurueck: 'zettel', inhalt: html`<div class="spalten"><section class="karte"><h2>Stand</h2>${wegstand(z)}<button class="knopf hell" data-tu="zettelPdf" data-x="${z.id}">Zettel als PDF ansehen</button></section>
    <section class="karte papier gelb"><h2>${kundeVon(z).name}</h2><p>${z.baustelle}<br>${datum(z.datum)}, ${z.art}</p>${uebersicht(z)}
    <img class="gezeichnet" src="${z.unterschrift.bild}" alt="Unterschrift"><p class="neben">${z.unterschrift.name}, ${zeitpunkt(z.unterschrift.zeit)}</p></section></div>` };
}

function seiteKunden() {
  const liste = [...D.kunden].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  return { titel: 'Kunden', inhalt: html`<button class="knopf gross" data-tu="kunde">Neuer Kunde</button><section class="karte"><ul class="zeilen">${liste.map((k) => zeile('kunde', k, k.name, [k.strasse, k.ort].filter(Boolean).join(', '), k.email ? '' : 'E-Mail fehlt'))}</ul></section>` };
}

function rechnungZeile(r) {
  const s = summen(r.positionen, r.mwst);
  return html`<a class="schein ${r.status === 'freigegeben' ? 'fertig' : 'gelb'}" href="#/rechnung/${r.id}"><span class="oben"><b>${r.kunde.name}</b><strong>${euro(s.brutto)}</strong></span><span>${r.baustelle}</span>
    <span class="neben">${r.nummer || `Zettel ${r.zettelNr}`}, ${r.nummer ? datum(r.datum) : `unterschrieben ${datum(tagIso(new Date(r.erstellt)))}`}</span>${s.ohnePreis > 0 && html`<span class="grund">${s.ohnePreis} ${s.ohnePreis === 1 ? 'Preis fehlt' : 'Preise fehlen'}</span>`}</a>`;
}

function seiteKontrolle() {
  const liste = D.rechnungen.filter((r) => r.status === 'kontrolle').sort((a, b) => a.erstellt - b.erstellt);
  return { titel: 'Kontrolle', inhalt: liste.length ? html`<p>Diese Rechnungen sind aus unterschriebenen Zetteln entstanden. Erst nach deiner Freigabe gehen sie an den Kunden.</p><div class="scheine">${liste.map(rechnungZeile)}</div>` : html`<p class="leer">Nichts zu prüfen. Sobald ein Kunde unterschreibt, liegt die Rechnung hier.</p>` };
}
function seiteRechnungen() {
  const liste = D.rechnungen.filter((r) => r.status === 'freigegeben').sort((a, b) => b.freigabe - a.freigabe);
  return { titel: 'Rechnungen', inhalt: liste.length ? html`<div class="scheine">${liste.map(rechnungZeile)}</div>` : html`<p class="leer">Noch keine Rechnung freigegeben.</p>` };
}

function seiteRechnung(r) {
  const s = summen(r.positionen, r.mwst), z = zettelVon(r.zettelId), pruefen = r.status === 'kontrolle';
  const betrag = (p) => (p.preisCent == null ? 'Preis fehlt' : euro(zeilensumme(p.mengeH, p.preisCent)));
  return { titel: r.nummer || 'Prüfen', zurueck: pruefen ? 'kontrolle' : 'rechnungen', inhalt: html`
    <div class="spalten"><div>
      <section class="karte"><h2>${r.kunde.name}</h2><p>${r.baustelle}<br>${r.art}, ${r.leistung}</p>${!pruefen && html`<p>Geprüft von ${r.pruefer}, ${zeitpunkt(r.freigabe)}<br>Zahlbar bis ${datum(r.faellig)}</p>`}
        <button class="knopf hell" data-tu="zettelPdf" data-x="${z.id}">Unterschriebenen Zettel ansehen</button><button class="knopf hell" data-tu="rechnungPdf" data-x="${r.id}">Rechnung ansehen</button></section>
      <section class="karte summe"><dl>${GRUPPEN.filter((g) => s.gruppen[g] != null).map((g) => html`<dt>${g}</dt><dd>${euro(s.gruppen[g])}</dd>`)}<dt>Netto</dt><dd>${euro(s.netto)}</dd><dt>${r.mwst} % MwSt.</dt><dd>${euro(s.steuer)}</dd><dt class="gesamt">Rechnungsbetrag</dt><dd class="gesamt">${euro(s.brutto)}</dd></dl></section>
    </div><div>
      ${GRUPPEN.map((g) => { const l = r.positionen.filter((p) => p.gruppe === g); return l.length > 0 && html`<section class="karte"><header><h2>${g}</h2></header><ul class="zeilen">${l.map((p) => pruefen
        ? zeile('position', p, p.text, `${menge(p.mengeH)} ${p.einheit}${p.preisCent == null ? '' : ` zu ${euro(p.preisCent)}`}`, betrag(p), p.preisCent == null ? 'fehlt' : '')
        : html`<li><div class="zeile"><span><b>${p.text}</b><small>${menge(p.mengeH)} ${p.einheit} zu ${euro(p.preisCent)}</small></span><strong>${betrag(p)}</strong></div></li>`)}</ul></section>`; })}
      ${pruefen && html`<button class="knopf hell" data-tu="position">Position hinzufügen</button>`}
    </div></div>
    ${pruefen && html`<div class="abschluss"><button class="knopf gross" data-tu="freigeben">Rechnung freigeben</button><button class="knopf hell" data-tu="zurueckgeben">Zurück an den Monteur</button></div>`}` };
}

function seitePost() {
  const liste = [...D.post].sort(neueste), karte = (p) => html`<article class="karte brief"><header><h2>${p.betreff}</h2><span class="marke">${p.status === 'verschickt' ? `Verschickt ${zeitpunkt(p.verschickt)}` : 'Wartet'}</span></header>
    <p>An: ${p.an || 'keine E-Mail hinterlegt'}</p><details><summary>Text der E-Mail</summary><p class="umbruch">${p.text}</p></details>
    <button class="knopf hell" data-tu="postPdf" data-x="${p.id}">${p.art === 'zettel' ? 'Zettel ansehen' : 'Rechnung ansehen'}</button>
    ${p.status === 'wartet' && html`${kannMailen && html`<button class="knopf" data-tu="postMailen" data-x="${p.id}">E-Mail öffnen</button>`}<div class="paar"><button class="knopf ${kannMailen ? 'hell' : ''}" data-tu="postTeilen" data-x="${p.id}">PDF teilen</button><button class="knopf hell" data-tu="postFertig" data-x="${p.id}">Als verschickt merken</button></div>
      ${!p.an && html`<button class="still" data-tu="postAdresse" data-x="${p.id}">E-Mail-Adresse nachtragen</button>`}`}</article>`;
  const a = liste.filter((p) => p.status === 'wartet'), b = liste.filter((p) => p.status !== 'wartet');
  return { titel: 'Postausgang', inhalt: html`<p class="hinweis"><b>Test:</b> Die App verschickt nichts von selbst. In der fertigen Fassung gehen diese E-Mails automatisch raus.</p>
    ${a.length > 0 && html`<div class="briefe">${a.map(karte)}</div>`}${b.length > 0 && html`<h2>Verschickt</h2><div class="briefe">${b.map(karte)}</div>`}${!liste.length && html`<p class="leer">Der Postausgang ist leer.</p>`}` };
}

function seiteEinstellungen() {
  const b = D.stamm.betrieb, kataloge = new Map();
  for (const a of D.artikel) kataloge.set(a.katalog, (kataloge.get(a.katalog) || 0) + 1);
  return { titel: 'Betrieb', inhalt: html`<p class="hinweis"><b>Muster:</b> Firma, Kunden und Preise sind erfunden. Neue Preise gelten für Zettel, die ab jetzt unterschrieben werden.</p><div class="spalten"><div>
    <section class="karte"><header><h2>Firma</h2></header><button class="zeile einzeln" data-tu="betrieb"><span><b>${b.name}</b><small>${b.strasse}, ${b.ort}</small></span><strong>Ändern</strong></button>
      ${b.logo && html`<img class="logo" src="${b.logo}" alt="Firmenlogo">`}<div class="paar"><label class="knopf hell">${b.logo ? 'Anderes Logo' : 'Logo laden'}<input type="file" accept="image/*" data-datei="logo" class="versteckt"></label>${b.logo && html`<button class="knopf hell" data-tu="logoWeg">Logo entfernen</button>`}</div></section>
    ${abschnitt('Lohngruppen', D.stamm.lohngruppen.map((l) => zeile('lohngruppe', l, l.name, '', `${euro(l.preisCent)} / Std.`)), 'lohngruppe', 'Lohngruppe hinzufügen')}
    ${abschnitt('Fahrzeuge', D.stamm.fahrzeuge.map((l) => zeile('fahrzeug', l, l.name, '', `${euro(l.preisCent)} / km`)), 'fahrzeug', 'Fahrzeug hinzufügen')}
    </div><div>
    <section class="karte"><header><h2>Produktkataloge</h2></header><ul class="zeilen">${[...kataloge].map(([n, z]) => zeile('katalog', { id: n }, n, '', `${z} Artikel`))}</ul>
      <label class="knopf hell">Katalog laden (CSV)<input type="file" accept=".csv,.txt,text/csv,text/plain" data-datei="katalog" class="versteckt"></label><p class="neben">CSV ist eine einfache Tabelle, zum Beispiel aus Excel. Spalten: Artikelnummer, Bezeichnung, Einheit, Preis und, wenn nötig, Preiseinheit.</p></section>
    <section class="karte"><header><h2>Arten der Arbeit</h2></header><p>${D.stamm.arten.join(', ')}</p><button class="knopf hell" data-tu="arten">Liste ändern</button></section>
    <section class="karte"><header><h2>Kunden</h2></header><a class="knopf hell" href="#/kunden">${D.kunden.length} Kunden ansehen</a></section>
    <section class="karte"><header><h2>Test neu beginnen</h2></header><p>Löscht alles auf diesem Gerät und lädt die Beispieldaten.</p><button class="knopf rot" data-tu="neuBeginnen">Alles zurücksetzen</button></section>
    </div></div>` };
}

// ---------- Anzeige ----------

function ansicht() {
  const [wo, id, was] = location.hash.replace(/^#\/?/, '').split('/');
  if (wo === 'zettel' && id) {
    const z = zettelVon(id);
    if (z) return !offen(z) ? seiteZettelFertig(z) : was === 'unterschrift' && !wasFehlt(z, kundeVon(z)).length ? seiteUnterschrift(z) : seiteZettelOffen(z);
  }
  if (wo === 'rechnung') { const r = D.rechnungen.find((x) => x.id === id); if (r) return seiteRechnung(r); }
  const seite = { zettel: seiteZettel, kunden: seiteKunden, kontrolle: seiteKontrolle, rechnungen: seiteRechnungen, post: seitePost, einstellungen: seiteEinstellungen }[wo];
  return (seite || (rolle === 'buero' ? seiteKontrolle : seiteZettel))();
}

function zeichne(nachOben = false) {
  const a = ansicht(), wo = location.hash.replace(/^#\/?/, '').split('/')[0] || REITER[rolle][0][0];
  const zahl = { kontrolle: D.rechnungen.filter((r) => r.status === 'kontrolle').length, post: D.post.filter((p) => p.status === 'wartet').length };
  const aktiv = wo === 'rechnung' ? a.zurueck : wo === 'kunden' && rolle === 'buero' ? 'einstellungen' : wo;
  document.title = `${a.titel} · Handwerker App`;
  app.innerHTML = html`<header class="kopf"><div class="mitte">${a.zurueck ? html`<a class="zurueck" href="#/${a.zurueck}" aria-label="Zurück">‹</a>` : ''}<h1>${a.titel}</h1>
      ${!a.ohneRahmen && html`<div class="rolle" role="group" aria-label="Ansicht">${[['monteur', 'Monteur'], ['buero', 'Büro']].map(([r, t]) => html`<button data-tu="rolle" data-x="${r}" aria-pressed="${r === rolle ? 'true' : 'false'}">${t}</button>`)}</div>`}</div></header>
    ${!a.ohneRahmen && html`<nav class="reiter" aria-label="Bereiche">${REITER[rolle].map(([w, t]) => html`<a href="#/${w}" ${w === aktiv ? html`aria-current="page"` : ''}>${t}${zahl[w] > 0 && html`<i>${zahl[w]}</i>`}</a>`)}</nav>`}
    <main class="mitte">${a.inhalt}</main>`.toString();
  a.nachher?.();
  if (nachOben) window.scrollTo(0, 0);
}

const gehe = (w) => { if (location.hash === `#/${w}`) zeichne(true); else location.hash = `#/${w}`; };
const aktuell = () => location.hash.split('/')[2];
const aendern = (id, neu) => speichern(D, { zettel: [{ ...zettelVon(id), ...neu }] });
const stammAendern = async (neu) => { await speichern(D, { stamm: [{ ...D.stamm, ...neu }] }); zeichne(); };
/** Eintrag in einer Liste ersetzen oder anhängen */
const ablegen = (liste, x) => (liste.some((y) => y.id === x.id) ? liste.map((y) => (y.id === x.id ? x : y)) : [...liste, x]);
const lohnliste = () => D.stamm.lohngruppen.map((l) => [l.id, l.name]);
const lohnname = (id) => D.stamm.lohngruppen.find((l) => l.id === id)?.name || '';

async function eintrag(art, x) { const z = zettelVon(aktuell()); await aendern(z.id, { [art]: ablegen(z[art], x) }); zeichne(); }
const entferne = (art, id) => async () => { const z = zettelVon(aktuell()); await aendern(z.id, { [art]: z[art].filter((y) => y.id !== id) }); zeichne(); };

function materialMenge(a, m) {
  formular({
    titel: 'Menge', zweiter: m ? '' : 'Und noch etwas', loeschen: m && entferne('material', m.id),
    felder: html`<p><b>${a.name}</b><br>${a.nr ? `Art.-Nr. ${a.nr}` : 'Nicht im Katalog'}</p>${feld('menge', `Menge in ${a.einheit}`, m ? menge(m.mengeH) : '', { tastatur: 'decimal' })}`,
    bereit: (f) => f.menge.focus(),
    fertig: async (w, k) => {
      const h = hundertstel(w.menge);
      if (h == null || h <= 0) return 'Bitte eine Menge eintragen, zum Beispiel 12,5.';
      await eintrag('material', { id: m?.id || neueId(), nr: a.nr, name: a.name, einheit: a.einheit, mengeH: h, preisCent: a.preisCent });
      if (k === 'weiter') setTimeout(TU.materialSuchen);
    },
  });
}

function kundeBearbeiten(k, danach) {
  formular({
    titel: k ? 'Kunde ändern' : 'Neuer Kunde', knopf: 'Speichern',
    loeschen: k && !danach && (async () => {
      if (D.zettel.some((z) => z.kundeId === k.id && offen(z))) return melde('Der Kunde steht noch auf einem offenen Zettel.');
      if (await frage('Kunde löschen?', `${k.name} wird aus der Liste entfernt. Fertige Zettel und Rechnungen bleiben.`, 'Löschen', true)) { await speichern(D, {}, { kunden: [k.id] }); zeichne(); }
    }),
    felder: html`<div class="felder">${feld('name', 'Name oder Firma', k?.name, { breit: true })}${feld('ansprechpartner', 'Ansprechpartner', k?.ansprechpartner, { breit: true })}${feld('strasse', 'Straße und Hausnummer', k?.strasse, { breit: true })}${feld('ort', 'PLZ und Ort', k?.ort, { breit: true })}${feld('email', 'E-Mail', k?.email, { typ: 'email', breit: true })}${feld('telefon', 'Telefon', k?.telefon, { tastatur: 'tel', breit: true })}</div>`,
    fertig: async (w) => {
      for (const n in w) w[n] = w[n].trim();
      if (!w.name) return 'Der Name fehlt.';
      if (!w.strasse || !w.ort) return 'Für die Rechnung braucht es Straße und Ort.';
      if (w.email && !MAIL.test(w.email)) return 'Die E-Mail-Adresse sieht nicht richtig aus.';
      const neu = { ...k, ...w, id: k?.id || neueId() };
      await speichern(D, { kunden: [neu] });
      if (danach) await danach(neu); else zeichne();
    },
  });
}

async function kundeSetzen(k) {
  const z = zettelVon(aktuell());
  const alt = D.kunden.find((x) => x.id === z.kundeId), anschrift = (x) => [x?.strasse, x?.ort].filter(Boolean).join(', ');
  // Baustelle nur vorbelegen, wenn dort noch nichts Eigenes steht.
  await aendern(z.id, { kundeId: k.id, baustelle: !z.baustelle.trim() || z.baustelle === anschrift(alt) ? anschrift(k) : z.baustelle });
  zeichne();
}

const preisForm = (was, einheit, liste, x) => formular({
  titel: x ? `${was} ändern` : `${was} hinzufügen`, knopf: 'Speichern',
  loeschen: x && (() => stammAendern({ [liste]: D.stamm[liste].filter((y) => y.id !== x.id) })),
  felder: html`${feld('name', 'Name', x?.name)}${feld('preis', `Preis in € je ${einheit}, netto`, x ? eingabe(x.preisCent) : '', { tastatur: 'decimal' })}`,
  fertig: async (w) => {
    const p = hundertstel(w.preis);
    if (!w.name.trim()) return 'Der Name fehlt.';
    if (p == null || p < 0) return 'Bitte einen Preis eintragen, zum Beispiel 58,50.';
    await stammAendern({ [liste]: ablegen(D.stamm[liste], { id: x?.id || neueId(), name: w.name.trim(), preisCent: p }) });
  },
});

// ---------- Knöpfe ----------

const TU = {
  rolle: (x) => { rolle = x; localStorage.setItem('rolle', x); gehe(REITER[x][0][0]); },
  neuerZettel: async () => {
    const heute = tagIso(), z = { id: neueId(), nummer: naechsteNummer('AZ', heute.slice(0, 4), D.zettel.map((y) => y.nummer)), status: 'entwurf', erstellt: Date.now(), datum: heute, kundeId: '', baustelle: '', art: '', beschreibung: '', zeiten: [], material: [], zusatz: [], fahrten: [], fotos: [], grund: '', fassung: 0 };
    await speichern(D, { zettel: [z] });
    gehe(`zettel/${z.id}`);
  },
  zettelLoeschen: async () => {
    if (await frage('Zettel löschen?', 'Alle Eintragungen auf diesem Zettel gehen verloren.', 'Löschen', true)) { await speichern(D, {}, { zettel: [aktuell()] }); gehe('zettel'); }
  },
  kundeWaehlen: () => {
    const d = auswahl({
      titel: 'Kunde', platzhalter: 'Kunde suchen',
      zeige: (q) => { const l = D.kunden.filter((k) => `${k.name} ${k.ort}`.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => a.name.localeCompare(b.name, 'de')); return l.length ? html`<ul class="zeilen">${l.map((k) => html`<li><button type="button" class="zeile" data-id="${k.id}"><span><b>${k.name}</b><small>${k.strasse}, ${k.ort}</small></span></button></li>`)}</ul>` : html`<p class="leer">Kein Kunde gefunden.</p>`; },
      gewaehlt: async (id, dlg) => { dlg.close(); await kundeSetzen(D.kunden.find((k) => k.id === id)); },
      unten: html`<button type="button" class="knopf" data-neu>Neuer Kunde</button>`,
    });
    d.querySelector('[data-neu]').addEventListener('click', () => { d.close(); kundeBearbeiten(null, kundeSetzen); });
  },
  kunde: (id) => kundeBearbeiten(D.kunden.find((k) => k.id === id)),
  zeit: (id) => {
    const z = zettelVon(aktuell()), a = z.zeiten.find((x) => x.id === id), l = a || z.zeiten.at(-1);
    const namen = [...new Set(D.zettel.flatMap((y) => y.zeiten.map((t) => t.name)).filter(Boolean))];
    formular({
      titel: 'Arbeitszeit', loeschen: a && entferne('zeiten', a.id),
      felder: html`<div class="felder">${feld('name', 'Name', a?.name, { liste: 'namen', breit: true })}<datalist id="namen">${namen.map((n) => html`<option value="${n}">`)}</datalist>
        ${wahl('lohngruppeId', 'Lohngruppe', a?.lohngruppeId || 'monteur', lohnliste(), { breit: true })}${feld('datum', 'Datum', l?.datum || z.datum, { typ: 'date', breit: true })}
        ${feld('von', 'Von', l?.von || '07:00', { typ: 'time' })}${feld('bis', 'Bis', l?.bis || '', { typ: 'time' })}${wahl('pause', 'Pause', l?.pause ?? 30, [0, 15, 30, 45, 60, 75, 90].map((m) => [m, m ? `${m} Minuten` : 'Keine']), { breit: true })}</div><p class="ergebnis" aria-live="polite"></p>`,
      bereit: (f) => {
        const zeige = () => { const m = arbeitsminuten(f.von.value, f.bis.value, f.pause.value); f.querySelector('.ergebnis').textContent = m ? `${menge(stundenH(m))} Stunden${f.bis.value < f.von.value ? ', bis zum nächsten Tag' : ''}` : ''; };
        f.addEventListener('input', zeige); f.addEventListener('change', zeige); zeige();
      },
      fertig: async (w) => {
        if (!w.datum) return 'Das Datum fehlt.';
        if (!w.von || !w.bis) return 'Bitte Beginn und Ende eintragen.';
        if (!arbeitsminuten(w.von, w.bis, w.pause)) return 'Beginn, Ende und Pause passen nicht zusammen.';
        await eintrag('zeiten', { ...w, name: w.name.trim(), pause: Number(w.pause), lohngruppe: lohnname(w.lohngruppeId), id: a?.id || neueId() });
      },
    });
  },
  materialSuchen: () => {
    const d = auswahl({
      titel: 'Material', platzhalter: 'Artikel oder Nummer suchen',
      zeige: (q) => { const l = suche(D.artikel, q); return l.length ? html`<ul class="zeilen">${l.map((a) => html`<li><button type="button" class="zeile" data-id="${a.id}"><span><b>${a.name}</b><small>${a.nr && `${a.nr}, `}${a.katalog}</small></span><strong>${a.einheit}</strong></button></li>`)}</ul>${l.length === 40 && html`<p class="neben">Es gibt mehr Treffer. Bitte genauer suchen.</p>`}` : html`<p class="leer">Nichts gefunden. Du kannst das Material auch frei eintragen.</p>`; },
      gewaehlt: (id, dlg) => { dlg.close(); materialMenge(D.artikel.find((a) => a.id === id)); },
      unten: html`<button type="button" class="knopf hell" data-frei>Frei eintragen</button>`,
    });
    d.querySelector('[data-frei]').addEventListener('click', () => { d.close(); TU.materialFrei(); });
  },
  material: (id) => { const m = zettelVon(aktuell()).material.find((x) => x.id === id); if (m.nr) materialMenge(m, m); else TU.materialFrei(m); },
  materialFrei: (m) => formular({
    titel: 'Material frei eintragen', loeschen: m && entferne('material', m.id),
    felder: html`<div class="felder">${feld('name', 'Bezeichnung', m?.name, { breit: true })}${feld('menge', 'Menge', m ? menge(m.mengeH) : '', { tastatur: 'decimal' })}${feld('einheit', 'Einheit', m?.einheit || 'Stück')}</div><p class="neben">Den Preis ergänzt das Büro bei der Kontrolle.</p>`,
    fertig: async (w) => {
      const h = hundertstel(w.menge);
      if (!w.name.trim()) return 'Die Bezeichnung fehlt.';
      if (h == null || h <= 0) return 'Bitte eine Menge eintragen, zum Beispiel 2.';
      await eintrag('material', { id: m?.id || neueId(), nr: '', name: w.name.trim(), einheit: w.einheit.trim() || 'Stück', mengeH: h, preisCent: m?.preisCent ?? null });
    },
  }),
  zusatz: (id) => {
    const x = zettelVon(aktuell()).zusatz.find((y) => y.id === id);
    formular({
      titel: 'Zusatzarbeit', loeschen: x && entferne('zusatz', x.id),
      felder: html`${feld('text', 'Was wurde zusätzlich gemacht?', x?.text, { mehrzeilig: 3 })}
        <fieldset class="umschalter"><legend>Abrechnung</legend>${[['stunden', 'Nach Stunden'], ['fest', 'Festpreis']].map(([w, t]) => html`<label><input type="radio" name="abrechnung" value="${w}" ${(x?.abrechnung || 'stunden') === w ? html`checked` : ''}><span>${t}</span></label>`)}</fieldset>
        <div class="felder" data-wenn="stunden">${feld('stunden', 'Stunden', x?.stundenH ? menge(x.stundenH) : '', { tastatur: 'decimal' })}${wahl('lohngruppeId', 'Lohngruppe', x?.lohngruppeId || 'monteur', lohnliste())}</div>
        <div data-wenn="fest">${feld('preis', 'Festpreis in €, netto', x?.abrechnung === 'fest' ? eingabe(x.preisCent) : '', { tastatur: 'decimal' })}<p class="neben">Der Kunde sieht den Festpreis vor der Unterschrift.</p></div>`,
      bereit: (f) => { const um = () => f.querySelectorAll('[data-wenn]').forEach((e) => { e.hidden = e.dataset.wenn !== f.abrechnung.value; }); f.addEventListener('change', um); um(); },
      fertig: async (w) => {
        const std = hundertstel(w.stunden), preis = hundertstel(w.preis), basis = { id: x?.id || neueId(), text: w.text.trim(), abrechnung: w.abrechnung };
        if (!basis.text) return 'Bitte kurz beschreiben, was gemacht wurde.';
        if (w.abrechnung === 'fest') { if (preis == null || preis <= 0) return 'Bitte den Festpreis eintragen, zum Beispiel 45,00.'; await eintrag('zusatz', { ...basis, preisCent: preis }); return; }
        if (std == null || std <= 0) return 'Bitte die Stunden eintragen, zum Beispiel 1,5.';
        await eintrag('zusatz', { ...basis, stundenH: std, lohngruppeId: w.lohngruppeId, lohngruppe: lohnname(w.lohngruppeId) });
      },
    });
  },
  fahrt: (id) => {
    const f = zettelVon(aktuell()).fahrten.find((y) => y.id === id);
    if (!D.stamm.fahrzeuge.length) return melde('Im Betrieb ist noch kein Fahrzeug hinterlegt.');
    formular({
      titel: 'Fahrt', loeschen: f && entferne('fahrten', f.id),
      felder: html`<fieldset class="umschalter hoch"><legend>Fahrzeug</legend>${D.stamm.fahrzeuge.map((x, i) => html`<label><input type="radio" name="fahrzeugId" value="${x.id}" ${(f ? f.fahrzeugId === x.id : i === 0) ? html`checked` : ''}><span>${x.name}</span></label>`)}</fieldset>${feld('km', 'Kilometer, hin und zurück zusammen', f ? menge(f.kmH) : '', { tastatur: 'decimal' })}`,
      fertig: async (w) => {
        const km = hundertstel(w.km), x = D.stamm.fahrzeuge.find((y) => y.id === w.fahrzeugId);
        if (!x) return 'Bitte ein Fahrzeug wählen.';
        if (km == null || km <= 0) return 'Bitte die Kilometer eintragen.';
        await eintrag('fahrten', { id: f?.id || neueId(), fahrzeugId: x.id, fahrzeug: x.name, kmH: km });
      },
    });
  },
  fotoWeg: async (id) => { if (await frage('Foto löschen?', 'Das Foto wird vom Zettel entfernt.', 'Löschen', true)) entferne('fotos', id)(); },
  zurUnterschrift: () => {
    document.activeElement?.blur();
    const z = zettelVon(aktuell()), f = wasFehlt(z, kundeVon(z));
    if (f.length) melde(`Es fehlt noch: ${f.join(', ')}.`); else gehe(`zettel/${z.id}/unterschrift`);
  },
  unterschriftNeu: () => unterschrift.loeschen(),
  abschliessen: async () => {
    const z = zettelVon(aktuell()), name = app.querySelector('[name=unterzeichner]').value.trim();
    if (!name) return melde('Bitte den Namen eintragen.');
    if (unterschrift.leer()) return melde('Bitte im Feld unterschreiben.');
    const e = unterschreiben({ zettel: z, kunde: kundeVon(z), stamm: D.stamm, bild: unterschrift.bild(), name, jetzt: Date.now(), ids: { rechnung: neueId(), post: neueId() } });
    await speichern(D, { zettel: [e.zettel], rechnungen: [e.rechnung], post: [e.post] });
    history.replaceState(null, '', `#/zettel/${z.id}`);
    zeichne(true);
    melde('Danke, der Zettel ist unterschrieben.');
  },
  zettelPdf: (id) => { const z = zettelVon(id); zeigeBeleg(zettelBeleg(z), z.nummer, `Arbeitszettel_${z.nummer}.pdf`); },
  rechnungPdf: (id) => { const r = D.rechnungen.find((x) => x.id === id); zeigeBeleg(rechnungBeleg(r), r.nummer || 'Entwurf', `Rechnung_${r.nummer || `Entwurf_${r.zettelNr}`}.pdf`); },
  position: (id) => {
    const r = D.rechnungen.find((x) => x.id === aktuell()), p = r.positionen.find((x) => x.id === id);
    const sichere = async (positionen) => { await speichern(D, { rechnungen: [{ ...r, positionen }] }); zeichne(); };
    formular({
      titel: p ? 'Position ändern' : 'Position hinzufügen', loeschen: p && (() => sichere(r.positionen.filter((x) => x.id !== p.id))),
      felder: html`${feld('text', 'Bezeichnung', p?.text, { mehrzeilig: 2 })}${!p && wahl('gruppe', 'Gehört zu', 'Sonstiges', GRUPPEN.map((g) => [g, g]))}<div class="felder">${feld('menge', 'Menge', p ? menge(p.mengeH) : '1', { tastatur: 'decimal' })}${feld('einheit', 'Einheit', p?.einheit || 'Stück')}${feld('preis', 'Einzelpreis in €, netto', p ? eingabe(p.preisCent) : '', { breit: true })}</div>${!p && html`<p class="neben">Für einen Nachlass den Preis mit Minus eintragen.</p>`}`,
      fertig: async (w) => {
        const m = hundertstel(w.menge), preis = hundertstel(w.preis);
        if (!w.text.trim()) return 'Die Bezeichnung fehlt.';
        if (m == null || m <= 0) return 'Bitte eine Menge eintragen.';
        if (preis == null) return 'Bitte einen Preis eintragen, zum Beispiel 12,50.';
        await sichere(ablegen(r.positionen, { ...p, id: p?.id || neueId(), gruppe: p?.gruppe || w.gruppe, text: w.text.trim(), einheit: w.einheit.trim() || 'Stück', mengeH: m, preisCent: preis }));
      },
    });
  },
  freigeben: () => {
    const r = D.rechnungen.find((x) => x.id === aktuell()), s = summen(r.positionen, r.mwst);
    if (s.ohnePreis) return melde(s.ohnePreis === 1 ? 'Bei einer Position fehlt noch der Preis.' : `Bei ${s.ohnePreis} Positionen fehlt noch der Preis.`);
    if (s.brutto <= 0) return melde('Der Rechnungsbetrag muss größer als null sein.');
    formular({
      titel: 'Rechnung freigeben', knopf: 'Freigeben',
      felder: html`<p><b>${euro(s.brutto)}</b> an ${r.kunde.name}</p>${feld('email', 'E-Mail des Kunden', r.kunde.email, { typ: 'email' })}${feld('pruefer', 'Geprüft von', D.stamm.pruefer || '')}<p class="neben">Danach bekommt die Rechnung ihre Nummer und lässt sich nicht mehr ändern. Sie liegt dann im Postausgang.</p>`,
      fertig: async (w) => {
        const pruefer = w.pruefer.trim(), email = w.email.trim(), jetzt = Date.now();
        if (email && !MAIL.test(email)) return 'Die E-Mail-Adresse sieht nicht richtig aus.';
        if (!pruefer) return 'Bitte den Namen eintragen.';
        const e = freigeben({ rechnung: { ...r, kunde: { ...r.kunde, email } }, stamm: D.stamm, nummer: naechsteNummer('RE', new Date(jetzt).getFullYear(), D.rechnungen.map((x) => x.nummer)), pruefer, jetzt, ids: { post: neueId() } });
        await speichern(D, { rechnungen: [e.rechnung], post: [e.post], stamm: [{ ...D.stamm, pruefer }] });
        zeichne(true);
        setTimeout(() => melde(`Rechnung ${e.rechnung.nummer} liegt im Postausgang.`));
      },
    });
  },
  zurueckgeben: () => {
    const r = D.rechnungen.find((x) => x.id === aktuell()), z = zettelVon(r.zettelId);
    formular({
      titel: 'Zurück an den Monteur', knopf: 'Zurückgeben',
      felder: html`${feld('grund', 'Was stimmt nicht?', '', { mehrzeilig: 3, beispiel: 'Zum Beispiel: Kilometer fehlen.' })}<p class="neben">Die Rechnung wird verworfen. Der Kunde muss den geänderten Zettel neu unterschreiben.</p>`,
      fertig: async (w) => {
        if (!w.grund.trim()) return 'Bitte kurz schreiben, was fehlt.';
        const wartend = D.post.filter((p) => p.zettelId === z.id && p.status === 'wartet').map((p) => p.id);
        await speichern(D, { zettel: [zurueckgeben({ zettel: z, grund: w.grund.trim() })] }, { rechnungen: [r.id], post: wartend });
        gehe('kontrolle');
        setTimeout(() => melde('Der Zettel liegt wieder beim Monteur.'));
      },
    });
  },
  postPdf: (id) => { const p = D.post.find((x) => x.id === id); zeigeBeleg(postBeleg(p), p.art === 'zettel' ? 'Arbeitszettel' : 'Rechnung', p.datei); },
  postTeilen: (id) => { const p = D.post.find((x) => x.id === id); teilen(postBeleg(p), p.datei); },
  postMailen: async (id) => {
    const p = D.post.find((x) => x.id === id), e = await mailen(postBeleg(p), p);
    if (e === 'verschickt') { await TU.postFertig(id); melde('Die E-Mail ist unterwegs.'); }
    if (e === 'entwurf') melde('Die E-Mail liegt bei deinen Entwürfen.');
    if (e === 'kein-mail') melde('Auf diesem Gerät ist kein Mail-Konto eingerichtet. Nimm „PDF teilen“.');
  },
  postFertig: async (id) => { const p = D.post.find((x) => x.id === id); await speichern(D, { post: [{ ...p, status: 'verschickt', verschickt: Date.now() }] }); zeichne(); },
  postAdresse: (id) => {
    const p = D.post.find((x) => x.id === id);
    formular({ titel: 'E-Mail-Adresse', knopf: 'Speichern', felder: feld('email', 'E-Mail', '', { typ: 'email' }), fertig: async (w) => {
      const email = w.email.trim();
      if (!MAIL.test(email)) return 'Die E-Mail-Adresse sieht nicht richtig aus.';
      const k = D.kunden.find((x) => x.id === zettelVon(p.zettelId)?.kundeId);
      await speichern(D, {
        post: D.post.filter((x) => x.zettelId === p.zettelId && x.status === 'wartet').map((x) => ({ ...x, an: email })), kunden: k ? [{ ...k, email }] : [],
        rechnungen: D.rechnungen.filter((x) => x.zettelId === p.zettelId && x.status === 'kontrolle').map((x) => ({ ...x, kunde: { ...x.kunde, email } })),
      });
      zeichne();
    } });
  },
  betrieb: () => {
    const b = D.stamm.betrieb;
    formular({
      titel: 'Firma', knopf: 'Speichern',
      felder: html`<div class="felder">${[['name', 'Firmenname'], ['strasse', 'Straße und Hausnummer'], ['ort', 'PLZ und Ort'], ['telefon', 'Telefon'], ['email', 'E-Mail'], ['steuernr', 'Steuernummer oder USt-IdNr.'], ['bank', 'Bank'], ['iban', 'IBAN']].map(([n, t]) => feld(n, t, b[n], { breit: true }))}${feld('mwst', 'MwSt. in %', b.mwst, { tastatur: 'numeric' })}${feld('zahlungsziel', 'Zahlbar in Tagen', b.zahlungsziel, { tastatur: 'numeric' })}</div>`,
      fertig: async (w) => {
        if (!w.name.trim()) return 'Der Firmenname fehlt.';
        if (!/^\d{1,2}$/.test(w.mwst.trim())) return 'MwSt. bitte als ganze Zahl eintragen, zum Beispiel 19.';
        if (!/^\d{1,3}$/.test(w.zahlungsziel.trim())) return 'Zahlungsziel bitte in ganzen Tagen eintragen.';
        await stammAendern({ betrieb: { ...b, ...Object.fromEntries(Object.entries(w).map(([n, v]) => [n, v.trim()])), mwst: Number(w.mwst), zahlungsziel: Number(w.zahlungsziel) } });
      },
    });
  },
  logoWeg: () => stammAendern({ betrieb: { ...D.stamm.betrieb, logo: '' } }),
  lohngruppe: (id) => preisForm('Lohngruppe', 'Stunde', 'lohngruppen', D.stamm.lohngruppen.find((x) => x.id === id)),
  fahrzeug: (id) => preisForm('Fahrzeug', 'Kilometer', 'fahrzeuge', D.stamm.fahrzeuge.find((x) => x.id === id)),
  arten: () => formular({ titel: 'Arten der Arbeit', knopf: 'Speichern', felder: feld('arten', 'Eine Art pro Zeile', D.stamm.arten.join('\n'), { mehrzeilig: 10 }), fertig: async (w) => {
    const l = [...new Set(w.arten.split('\n').map((t) => t.trim()).filter(Boolean))];
    if (!l.length) return 'Bitte mindestens eine Art eintragen.';
    await stammAendern({ arten: l });
  } }),
  katalog: async (name) => {
    const ids = D.artikel.filter((a) => a.katalog === name).map((a) => a.id);
    if (await frage('Katalog löschen?', `„${name}“ mit ${ids.length} Artikeln wird entfernt. Zettel und Rechnungen bleiben, wie sie sind.`, 'Löschen', true)) { await speichern(D, {}, { artikel: ids }); zeichne(); }
  },
  neuBeginnen: async () => {
    if (await frage('Alles zurücksetzen?', 'Alle Zettel, Rechnungen, Kunden und Einstellungen auf diesem Gerät werden gelöscht. Das lässt sich nicht rückgängig machen.', 'Alles löschen', true)) { await allesLoeschen(); location.hash = ''; location.reload(); }
  },
};
const postBeleg = (p) => (p.art === 'zettel' ? zettelBeleg(p.zettel) : rechnungBeleg(D.rechnungen.find((r) => r.id === p.rechnungId)));

const DATEI = {
  fotos: async (dateien) => {
    const z = zettelVon(aktuell()), platz = 8 - z.fotos.length;
    if (platz <= 0) return melde('Mehr als 8 Fotos passen nicht auf einen Zettel.');
    const neu = [];
    for (const d of dateien.slice(0, platz)) neu.push({ id: neueId(), url: await alsJpeg(d) });
    await aendern(z.id, { fotos: [...z.fotos, ...neu] });
    zeichne();
    if (dateien.length > platz) melde('Es passen höchstens 8 Fotos auf einen Zettel.');
  },
  logo: async ([d]) => stammAendern({ betrieb: { ...D.stamm.betrieb, logo: await alsJpeg(d, 700, 0.9) } }),
  katalog: async ([d]) => {
    const e = leseKatalog(alsText(new Uint8Array(await d.arrayBuffer())));
    if (e.fehler) return melde(e.fehler);
    formular({
      titel: 'Katalog laden', knopf: `${e.artikel.length} Artikel übernehmen`,
      felder: html`${feld('name', 'Name des Katalogs', d.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '))}<h3>So sieht es aus</h3><ul class="lesen">${e.artikel.slice(0, 5).map((a) => html`<li><span>${a.name}<small>${a.nr}</small></span><strong>${euro(a.preisCent)} / ${a.einheit}</strong></li>`)}</ul>${e.uebersprungen > 0 && html`<p class="neben">Ausgelassen, weil Bezeichnung oder Preis fehlt: ${e.uebersprungen} ${e.uebersprungen === 1 ? 'Zeile' : 'Zeilen'}.</p>`}<p class="neben">Ein Katalog mit gleichem Namen wird ersetzt.</p>`,
      fertig: async (w) => {
        const name = w.name.trim();
        if (!name) return 'Der Name fehlt.';
        await speichern(D, {}, { artikel: D.artikel.filter((a) => a.katalog === name).map((a) => a.id) });
        await speichern(D, { artikel: e.artikel.map((a) => ({ ...a, katalog: name, id: neueId() })) });
        zeichne();
      },
    });
  },
};

const fehlerMelden = (f) => { console.error(f); melde(`Das hat nicht geklappt: ${f.message || f}`); };
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-tu]');
  if (!b || b.disabled) return;
  b.disabled = true;
  try { await TU[b.dataset.tu](b.dataset.x); } catch (f) { fehlerMelden(f); } finally { b.disabled = false; }
});
document.addEventListener('change', async (e) => {
  const art = e.target.dataset?.datei;
  if (!art || !e.target.files.length) return;
  const dateien = [...e.target.files];
  e.target.value = '';
  try { await DATEI[art](dateien); } catch (f) { fehlerMelden(f); }
});
window.addEventListener('hashchange', () => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); zeichne(true); });

// Nur beim Web-Link: neue Fassung oder Abschaltung holen, nach dem letzten Testtag sperren.
if (location.protocol.startsWith('http')) navigator.serviceWorker?.register('dienst.js').then((r) => ENDE && r.update()).catch(() => {});
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !ENDE) return;
  if (vorbei()) location.replace('ende.html');
  else navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {});
});

if (vorbei()) location.replace('ende.html');
else try {
  D = await oeffnen();
  navigator.storage?.persist?.();
  zeichne();
} catch (f) {
  console.error(f);
  app.innerHTML = html`<p class="laedt">Die App kann auf diesem Gerät nichts speichern. Bitte nicht im privaten Fenster öffnen. (${f.message})</p>`.toString();
}

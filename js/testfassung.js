// Letzter Testtag der Fassung für den Web-Link (JJJJ-MM-TT). Trägt web-fassung.mjs ein, sonst bleibt es leer und nichts läuft ab.
export const ENDE = '2027-01-31';
const heute = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const vorbei = () => !!ENDE && heute() > ENDE;

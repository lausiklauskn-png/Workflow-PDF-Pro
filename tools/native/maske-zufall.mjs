// Zufallsreihe für die Copilot-Maske: Tabellen mit jedem Trennzeichen, zwei Tabellen untereinander, Briefzeilen dazu, eigene Angaben und Firmen. Alles erfunden, gleiche Saat = gleiche Texte.
// Festes Maß: Nichts, was 1.0.38 verdeckte, ist neu lesbar, und der Rückweg gibt den Text genau zurück (tools/native/test-copilot-tabellen.mjs).
//   node tools/native/maske-zufall.mjs <Copilot-Ordner> [saat] [anzahl]                 zählt lesbare Angaben und falsche Rückwege
//   node tools/native/maske-zufall.mjs <Copilot-Ordner> [saat] [anzahl] --gegen <Copilot-Ordner der 1.0.38>   dazu: was ist neu lesbar?
//   … --doppelpunkt                                                                    dieselbe Reihe, Spalten mit „:“ getrennt (1.0.41)
//   node tools/native/maske-zufall.mjs <Copilot-Ordner der 1.0.38> --schreiben          erneuert daten/maske-1.0.38.json (nur mit dem Stand d26b2cf6)
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

export const SAAT = 20261229, ANZAHL = 3000, VERGLEICH = join(dirname(fileURLToPath(import.meta.url)), 'daten', 'maske-1.0.38.json');
const VOR = ['Mara', 'Jorin', 'Ida', 'Tammo', 'Zoraya', 'Arthur', 'Ole', 'Ayşe'], NACH = ['Testfeld', 'Osterloh', 'Sandmoor', 'Kruthoff', 'Quendelin', 'Enders', 'Bischoff', 'Grundmann', 'Zeitler', 'Standke', 'Klassen', 'Vonderau', 'Bistram', 'Tagert', 'Monatzki', 'Statuski', 'Raumer', 'Altermann', 'Typke', 'Jahrmann', 'Grund', 'Keller', 'Ende', 'Bühner', 'Musikant', 'Gartner', 'Datumski'];
const TRENNER = [' – ', ' - ', ' / ', ' — ', ' · ', ' | ', '; ', '\t', '  ', '   ', ', ', ' '], STRASSE = ['Kornmarkt 7', 'Lindenweg 12', 'Fliederweg 9'], ORT = ['Husum', 'Eckernförde'];
const WERTE = { Art: ['Mieter', 'neu'], Klasse: ['3a', '4b'], Ende: ['2026', 'offen'], Bis: ['Mai', '2027'], Von: ['Mai', '2026'], Grund: ['Umzug', 'Krankheit'], Zeit: ['14 Uhr', '9:30'], Stand: ['neu', 'offen'], Status: ['bezahlt', 'offen'], Datum: ['03.04.2026', '12.05.2026'], Betrag: ['12,00', '15,50 €'], Beitrag: ['12,00'], Tag: ['Montag', 'Freitag'], Monat: ['Mai', 'Juni'], Alter: ['9', '41'], Gruppe: ['Igel', 'Fuchs'], Raum: ['12', 'Aula'], Typ: ['A', 'B'], Jahr: ['2026', '2025'], Ort: ['Turnhalle', 'Husum'], Bemerkung: ['ja', 'siehe oben'], Menge: ['3', '12'], Funktion: ['Trainer', 'Kasse'], Summe: ['12,00'], Rolle: ['Gast'], Beruf: ['Lehrer'], Miete: ['640,00'] };

/** Eigene Reihe: der Doppelpunkt trennt nur in Listen („Mara Testfeld: 16.04.1958“); in TRENNER änderte er alle Texte der festen Reihe. */
export const DOPPELPUNKT = [': ', ': ', ': ', ':', ' : '];
/** → [{ t, profil, geheim }] */
export function texte(saat, anzahl, trenner = TRENNER) {
  let x = saat | 0; const zahl = () => { x = (x + 0x6d2b79f5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const bis = (a, b) => a + Math.floor(zahl() * (b - a + 1)), aus = (l) => l[bis(0, l.length - 1)], p2 = (n) => String(n).padStart(2, '0'); let g = [];
  const geh = (w) => { g.push(w); return w; }, geb = () => geh(`${p2(bis(1, 28))}.${p2(bis(1, 12))}.19${bis(40, 99)}`), nr = () => geh(String(bis(10000000, 99999999))), name = () => { const v = aus(VOR), n = aus(NACH); g.push(n); return [v, n]; }, ganz = () => { const [v, n] = name(); g.push(v); if (bis(0, 9)) return `${v} ${n}`; const v2 = geh(aus(VOR)); return `${v} ${v2} ${n}`; };
  const PERSOENLICH = { Vorname: () => geh(aus(VOR)), Geburtsdatum: geb, Kundennummer: nr, Telefon: () => geh(`0431 ${bis(100000, 999999)}`), Anschrift: () => geh(aus(STRASSE)), Wohnort: () => geh(aus(ORT)), Versichertennummer: () => geh(aus(['A', 'B', 'K']) + bis(100000000, 999999999)) }, SPALTEN = [...Object.keys(PERSOENLICH), ...Object.keys(WERTE)];
  const tabelle = () => {
    const tr = aus(trenner), d = []; for (let n = bis(1, 3); d.length < n;) { const s = aus(SPALTEN); if (!d.includes(s)) d.push(s); }
    const p = aus([0, 0, 0, bis(0, d.length)]), kopf = aus(['Name', 'Name', 'Mieter', 'Teilnehmer', 'Kind', 'Mitglied', 'Nachname']), l = [[...d.slice(0, p), kopf, ...d.slice(p)].join(tr)];
    for (let n = bis(1, 4); n; n--) { const wer = zahl() < 0.06 ? aus(['Catering', 'Musik', 'Keller', 'Blumen']) : kopf === 'Nachname' || !bis(0, 3) ? name()[1] : ganz(), z = d.map((s) => (PERSOENLICH[s] ? PERSOENLICH[s]() : aus(WERTE[s]))); const q = [...z.slice(0, p), wer, ...z.slice(p)]; if (!bis(0, 14)) q.pop(); if (!bis(0, 19)) q.push('x'); l.push(bis(0, 1) ? q.join(tr) : q.join(tr).trimEnd()); if (zahl() < 0.1) l.push(''); }
    return l;
  };
  const satz = () => [() => `Herr ${ganz()} ruft an.`, () => `Bitte melden Sie sich bei Frau ${name()[1]}.`, () => `Sehr geehrte Frau ${name()[1]},`, () => `Mit freundlichen Grüßen\n${ganz()}`, () => `Ansprechpartner: ${ganz()}`, () => `Mieter: ${ganz()}\nAnschrift: ${geh(aus(STRASSE))}\nGeburtsdatum: ${geb()}`, () => `${ganz()} hat am Montag angerufen.`, () => `Das Mietende und die Grundmiete, siehe Mietvertragsnummer ${nr()}. Frau Dr. ${name()[1]} weiß Bescheid.`][bis(0, 7)]();
  const luecke = (l) => Array(aus(l)).fill('');
  return Array.from({ length: anzahl }, () => {
    g = []; const l = [], profil = { eintraege: [], personen: [], stellen: [], nieVerdecken: [] };
    if (zahl() < 0.3) l.push(satz(), ''); l.push(...tabelle()); if (zahl() < 0.5) l.push(...luecke([0, 0, 0, 1, 2]), ...tabelle()); if (zahl() < 0.6) l.push(...luecke([1, 1, 0]), satz()); if (zahl() < 0.3) l.push(satz());
    if (zahl() < 0.3) { const v = aus(VOR), n = aus(NACH); if (zahl() < 0.5) profil.personen = [`${v} ${n}`]; else profil.eintraege = [{ text: `${v} ${n}`, gelesen: [], an: true, dok: [] }]; g.push(v, n); l.push('', aus([`${v} ${n} kommt später.`, `Unterlagen von ${v} ${n}`, `${n}, ${v}`])); }
    if (zahl() < 0.15) { const f = aus(['Stadtwerke Husum', 'Nordlicht Energie', 'Testbau GmbH']); profil.stellen = [f]; l.push(aus([f, f.toUpperCase(), `${f} liefert Strom.`])); }
    return { t: l.join('\n'), profil, geheim: [...new Set(g)].sort() };
  });
}
/** Wie oft steht jede Angabe lesbar da? Spaltenwörter in der Kopfzeile („Ende“, „Grund“) und bekannte Firmen („Stadtwerke Husum“) zählen nicht. → { Wort: Anzahl } */
export function lesbar(text, geheim, stellen = []) {
  const x = stellen.reduce((y, f) => y.split(f).join('·').split(f.toUpperCase()).join('·'), text.replace(/⟦[^⟦⟧]*⟧/g, '·')).split('\n').map((z) => (/(?:Geburtsdatum|[Nn]ame|Mieter|Teilnehmer|Kind|Mitglied)/.test(z) && !/\d/.test(z) ? z.replace(/(?<!\p{L})(?:Ende|Grund)(?!\p{L})/gu, '·') : z)).join('\n'), aus = {};
  for (const w of geheim) { const n = [...x.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'gu'))].length; if (n) aus[w] = n; }
  return aus;
}
/** Was ist lesbar, das vorher verdeckt war (oder öfter)? vorher 0 = der Text ging nicht hinaus, dann zählt er nicht. */
export const neuLesbar = (vorher, jetzt) => (vorher === 0 || jetzt === 0 ? [] : Object.keys(jetzt).filter((w) => jetzt[w] > ((vorher || {})[w] || 0)));
/** Die Maske aus einem gebauten Copilot-Ordner. → (text, profil) => { text, zurueck } oder { leck } */
export async function maskeAus(ordner) {
  globalThis.window = globalThis; const laut = console.log; console.log = () => {}; vm.runInThisContext(readFileSync(join(ordner, 'ki-kern/25_pseudonym.js'), 'utf8')); console.log = laut;
  const p = globalThis.SbkimPseudonym, M = await import(pathToFileURL(join(resolve(ordner), 'pro-copilot-maske.mjs')).href);
  return (t, profil = {}) => { const tor = M.torBauen(p, { eintraege: [], personen: [], stellen: [], nieVerdecken: [], ...profil }, {}), r = tor.verdecken(t, {}); return r.leck ? { leck: r.leck, text: '' } : { text: r.text, zurueck: tor.zurueck(r.text, r.map).text }; };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [ordner, ...rest] = process.argv.slice(2), g = rest.indexOf('--gegen'), gegen = g >= 0 ? rest.splice(g, 2)[1] : '', schreiben = rest.includes('--schreiben'), trenner = rest.includes('--doppelpunkt') ? DOPPELPUNKT : undefined, [saat = SAAT, anzahl = ANZAHL] = rest.filter((x) => /^\d+$/.test(x)).map(Number), maske = await maskeAus(ordner), davor = gegen ? await maskeAus(gegen) : null;
  let offen = 0, falsch = 0, gesperrt = 0; const alle = texte(saat, anzahl, trenner).map(({ t, profil, geheim }) => { const r = maske(t, profil); if (r.leck) { gesperrt++; return 0; } if (r.zurueck !== t) falsch++; const l = lesbar(r.text, geheim, profil.stellen); if (Object.keys(l).length) offen++; return l; });
  console.log(`${anzahl} Texte: ${offen} mit lesbarer Angabe, ${falsch} Rückwege falsch, ${gesperrt} nicht hinausgegeben`);
  if (davor) { let neu = 0; texte(saat, anzahl, trenner).forEach(({ t, profil, geheim }, i) => { const r = davor(t, profil), w = neuLesbar(r.leck ? 0 : lesbar(r.text, geheim, profil.stellen), alle[i]); if (w.length && ++neu <= 3) console.log(`neu lesbar: ${w.join(', ')}\n${t}\n→\n${maske(t, profil).text}\n`); }); console.log(`${neu} Texte mit neu lesbarer Angabe`); }
  if (schreiben) writeFileSync(VERGLEICH, JSON.stringify({ quelle: 'Workflow PDF Pro 1.0.38, d26b2cf6', saat, anzahl, lesbar: alle.map((x) => (x === 0 ? 0 : Object.keys(x).length ? x : '')) }) + '\n');
}

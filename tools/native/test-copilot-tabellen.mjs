// Copilot-Maske: Spaltenwörter und zwei Tabellen untereinander (Prüfung der 1.0.40, 29.12.2026), dazu die Zufallsreihe gegen 1.0.38. Rechnet am App-Bündel, ohne Browser. Alles erfunden.
// Gegenprobe: tools/native/gegenprobe-copilot.mjs („Spaltenwort …“, „Zweite Tabelle …“, „Zufall …“, „Firma …“). WWW=<Ordner> anderes Bündel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERGLEICH, lesbar, maskeAus, neuLesbar, texte } from './maske-zufall.mjs';

const www = resolve(process.env.WWW || join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'www')), ordner = join(www, 'native', readdirSync(join(www, 'native')).find((n) => /^copilot-[0-9a-f]{12}$/.test(n)));
const maske = await maskeAus(ordner), da = (x, w) => new RegExp(`(?<![\\p{L}\\p{N}])${w}(?![\\p{L}\\p{N}])`, 'u').test(x);
const gut = (faelle) => { const rot = []; for (const { t, weg, bleibt = [], profil } of faelle) { const r = maske(t, profil); if (r.leck) rot.push(`nicht hinausgegeben (${r.leck}): ${t}`); else { const o = weg.filter((w) => da(r.text, w)); if (o.length) rot.push(`lesbar ${o.join(', ')}: ${t} → ${r.text}`); const f = bleibt.filter((w) => !r.text.includes(w)); if (f.length) rot.push(`verdeckt ${f.join(', ')}: ${t} → ${r.text}`); if (r.zurueck !== t) rot.push(`Rückweg: ${t} → ${r.zurueck}`); } } return rot; };
const zeigen = (rot) => `${rot.length} offen, z. B. ${rot.slice(0, 3).join('\n').replace(/\n/g, ' / ')}`;

test('h Spaltenwort in der Überschrift öffnet keinen Namen („Art“ → „Arthur“) und ändert keinen Text', () => {
  const NAMEN = { Art: ['Arthur Quendelin', 'Ole Artmann'], Ende: ['Ole Enders', 'Mara Quendelin'], Bis: ['Ida Bischoff', 'Tammo Bistram'], Von: ['Ida Vonderau'], Grund: ['Ole Grundmann', 'Mara Grund'], Zeit: ['Jorin Zeitler'], Stand: ['Ole Standke'], Klasse: ['Ida Klassen'], Alter: ['Mara Altermann'], Datum: ['Ole Datumski'], Tag: ['Ida Tagert'], Monat: ['Jorin Monatzki'], Status: ['Mara Statuski'], Raum: ['Ole Raumer'], Typ: ['Ida Typke'], Jahr: ['Mara Jahrmann'], Betrag: ['Ole Osterloh'], Gruppe: ['Ida Sandmoor'] };
  const faelle = []; for (const [s, l] of Object.entries(NAMEN)) for (const name of l) for (const tr of [' | ', '; ', '\t', ' – ', ' / ', ' · ', '   ', ', ']) for (const [davor, danach] of [['Herr ', ' ruft an.'], ['Mit freundlichen Grüßen\n', ''], ['Ansprechpartner: ', '']]) faelle.push({ t: `Name${tr}${s}\nMara Testfeld${tr}neu\n\n${davor}${name}${danach}`, weg: ['Testfeld', ...name.split(' ')], bleibt: [`Name${tr}`] });
  for (const f of faelle) f.weg = f.weg.filter((w) => !(w === 'Grund'));   // „Grund“ steht auch in der Überschrift, unten geprüft
  let rot = gut(faelle); assert.equal(rot.length, 0, `${faelle.length} Fälle, ${zeigen(rot)}`);
  const grund = maske('Name | Grund\nMara Testfeld | Umzug\n\nHerr Grund ruft an.'); assert.ok(!/Herr Grund/.test(grund.text), 'Herr Grund lesbar: ' + grund.text);
  for (const [s, name] of [['Stand', 'Ole Standke'], ['Art', 'Arthur Quendelin'], ['Ende', 'Ida Enders']]) for (const profil of [{ personen: [name] }, { eintraege: [{ text: name, gelesen: [], an: true, dok: [] }] }]) { rot = gut([{ t: `Name | ${s}\nMara Testfeld | neu\n\n${name} kommt um acht.`, weg: name.split(' '), profil }]); assert.equal(rot.length, 0, zeigen(rot)); }
  rot = gut([{ t: 'Name | Art\nMara Testfeld | neu\n\nDie Geburtsdaten der Ansprechpartner stehen im Mietvertrag.', weg: ['Testfeld'], bleibt: ['Die Geburtsdaten der Ansprechpartner stehen im Mietvertrag.'] }, { t: 'Name | Datum | Ende\nMara Testfeld | 03.04.2026 | offen\n\nGeburtsdatum: siehe Mietvertragsende', weg: ['Testfeld'], bleibt: ['Geburtsdatum: siehe Mietvertragsende'] }]); assert.equal(rot.length, 0, zeigen(rot));
});

test('i Firmen und Sachwörter schützen nur sich selbst, jede Schreibweise kommt genau zurück', () => {
  const stellen = ['Testbau', 'Stadtwerke Husum'];
  const rot = gut([
    { t: 'STADTWERKE HUSUM\nRechnung der Stadtwerke Husum', weg: [], bleibt: ['STADTWERKE HUSUM', 'Stadtwerke Husum'], profil: { stellen } },
    { t: 'Herr Otto Quendelin ruft an.', weg: ['Otto', 'Quendelin'], profil: { stellen: ['Otto'] } }, { t: 'Rechnung von Otto über 12 Euro.', weg: [], bleibt: ['Otto'], profil: { stellen: ['Otto'] } },
    { t: 'Testbau\n\nFrau Testbauer ruft an.', weg: ['Testbauer'], bleibt: ['Testbau'], profil: { stellen } },
    { t: 'Name | Beitrag\nKeller | 12,00\nMara Testfeld | 12,00\n\nHerr Keller ruft an.', weg: ['Keller', 'Testfeld'] },
    { t: 'Name Kosten\nMusik 12\nCatering 13\nMara Testfeld 14', weg: ['Testfeld'], bleibt: ['Musik 12', 'Catering 13'] },
    { t: 'Name | Kosten\nCatering | 120\nMara Testfeld | 80', weg: ['Testfeld'], bleibt: ['Catering'] }]);
  assert.equal(rot.length, 0, zeigen(rot));
});

test('j Zweite Tabelle direkt darunter, mit anderem Trennzeichen: Geburtsdatum und Nummer verdeckt', () => {
  const T = [' | ', '; ', '\t', ' – ', ' / ', ' · ', '   ', ', '], faelle = [];
  // eine Zeile mit „Mieter“ unter „Art“ ist kein neuer Kopf; „Name; Menge“ unter Personen sind Personen; „Kind – Menge“ immer
  faelle.push({ t: 'Gruppe | Teilnehmer | Art\nIgel | Ende | Mieter\nFuchs | Vonderau | neu', weg: ['Ende', 'Vonderau'], bleibt: ['| Mieter'] });
  faelle.push({ t: 'Name  Art\nZoraya Grund  neu\nEnde  Mieter\nTestfeld  Mieter', weg: ['Zoraya', 'Grund', 'Ende', 'Testfeld'] }, { t: 'Nachname Alter Stand\nSandmoor 41 offen\nMieter: Zoraya Quendelin\nAnschrift: Kornmarkt 7', weg: ['Sandmoor', 'Zoraya', 'Quendelin', 'Kornmarkt'], bleibt: ['Mieter:', 'Anschrift:'] },
    { t: 'Teilnehmer — Jahr — Monat\nTagert — 2025 — Mai\nGrundmann — 2026 — Mai\n\nZoraya Tagert hat am Montag angerufen.', weg: ['Tagert', 'Grundmann', 'Zoraya'] }, { t: 'Kind - Anschrift - Art\nMara Testfeld - Fliederweg 9 - Mieter\nKeller - Kornmarkt 7 - Mieter', weg: ['Testfeld', 'Keller', 'Kornmarkt'] });
  for (const a of ['Kunden-Nr.']) for (const x of [' | ', '; ', '\t', '   ']) for (const f of ['\n', '\n\n']) faelle.push({ t: [['Nachname', a].join(x), ['Koch', '85728997'].join(x)].join('\n') + f + [['Datum', 'Nachname, Vorname'].join(x), ['01.03.2026', 'Sandmoor, Zorvane'].join(x)].join('\n'), weg: ['Koch', '85728997', 'Sandmoor', 'Zorvane'] });
  faelle.push({ t: 'Name | Art | Kundennummer\nMara Testfeld | Mieter | 85728997\nOle Sandmoor | Mieter | 85728998', weg: ['Testfeld', 'Sandmoor', '85728997', '85728998'], bleibt: ['Name | Art | Kundennummer'] }, { t: 'Kind   Ende   Art\nMara Testfeld   offen   Mieter\nOle Sandmoor   offen   Mieter', weg: ['Testfeld', 'Sandmoor'] },
    { t: 'Nachname; Betrag\nQuendelin; 12,00\nName; Menge\nOle Sandmoor; 12\nTagert; 3', weg: ['Quendelin', 'Sandmoor', 'Tagert'] }, { t: 'Kind – Menge\nMara Testfeld – 3\nTagert – 2', weg: ['Testfeld', 'Tagert'] },
    { t: 'Teilnehmer Wohnort Status\nMara Testfeld Husum offen\nOle Sandmoor Eckernförde offen', weg: ['Testfeld', 'Sandmoor', 'Husum', 'Eckernförde'] }, { t: 'Nachname Alter Stand\nSandmoor 41 offen\n\nMieter: Ole Testfeld\nAnschrift: Kornmarkt 7\nGeburtsdatum: 21.03.1945', weg: ['Sandmoor', 'Testfeld', 'Kornmarkt', '21\\.03\\.1945'], bleibt: ['Mieter:', 'Anschrift:'] });
  // drei Namenswörter, zwei Namensspalten, fehlende Zellen, Vorname aus der Spalte im Brief
  faelle.push({ t: 'Name Vorname Geburtsdatum Kundennummer\nTestfeld Mara 01.02.1980 778812\nOle Tammo Sandmoor 03.04.1980 1.890,00', weg: ['Testfeld', 'Mara', 'Ole', 'Tammo', 'Sandmoor', '1980', '778812'], bleibt: ['1.890,00'] }, { t: 'Name Vorname Von Raum\nArthur Gartner Ayşe Mai Aula\nDatumski Ole 2026 Aula', weg: ['Arthur', 'Gartner', 'Ayşe', 'Datumski', 'Ole'] },
    { t: 'Name Anschrift Miete\nIda Altermann Kornmarkt 7\nVonderau Lindenweg 12 640,00', weg: ['Ida', 'Altermann', 'Kornmarkt', 'Vonderau', 'Lindenweg'] }, { t: 'Mitglied | Gruppe | Vorname\nTestfeld | Igel | Jorin\n\nJorin Vonderau hat am Montag angerufen.', weg: ['Testfeld', 'Jorin', 'Vonderau'] },
    { t: 'Name   Datum   Geburtsdatum   Stand\nArthur Quendelin   12.05.2026   27.04.1951\nMonatzki   12.05.2026   20.05.1982   offen', weg: ['Quendelin', '27\\.04\\.1951', 'Monatzki', '20\\.05\\.1982'] });
  for (const a of T) for (const b of T) for (const fuge of ['\n', '\n\n']) for (const s of ['Klasse', 'Art', 'Status']) faelle.push({ t: `Name${a}${s}\nMara Testfeld${a}neu\nIda Osterloh${a}neu${fuge}${['Name', 'Geburtsdatum', 'Kundennummer'].join(b)}\n${['Ole Sandmoor', '08.08.1947', '85728997'].join(b)}`, weg: ['Testfeld', 'Osterloh', 'Sandmoor', '08\\.08\\.1947', '85728997'], bleibt: [['Name', 'Geburtsdatum', 'Kundennummer'].join(b)] });
  const rot = gut(faelle); assert.equal(rot.length, 0, `${faelle.length} Fälle, ${zeigen(rot)}`);
});

test('k Zufall gegen 1.0.38: nichts neu lesbar, Rückweg überall genau', () => {
  const v = JSON.parse(readFileSync(VERGLEICH, 'utf8')), l = texte(v.saat, v.anzahl), neu = [], falsch = []; let offen = 0, vorher = 0, gesperrt = 0;
  assert.equal(v.lesbar.length, l.length);
  l.forEach(({ t, profil, geheim }, i) => { if (v.lesbar[i]) vorher++; const r = maske(t, profil); if (r.leck) { gesperrt++; return; } if (r.zurueck !== t) falsch.push(t); const x = lesbar(r.text, geheim, profil.stellen), w = neuLesbar(v.lesbar[i], x); if (Object.keys(x).length) offen++; if (w.length) neu.push(`${w.join(', ')}: ${t} → ${r.text}`); });
  console.log(`# ${l.length} Texte: mit lesbarer Angabe ${offen} (1.0.38: ${vorher}), neu lesbar ${neu.length}, Rückweg falsch ${falsch.length}, nicht hinausgegeben ${gesperrt}`);
  assert.equal(neu.length, 0, 'neu lesbar ' + zeigen(neu)); assert.equal(falsch.length, 0, 'Rückweg falsch ' + zeigen(falsch)); assert.ok(offen < vorher / 3, `lesbar ${offen} statt ${vorher}`); assert.ok(gesperrt <= 10, `nicht hinausgegeben ${gesperrt}`);
});

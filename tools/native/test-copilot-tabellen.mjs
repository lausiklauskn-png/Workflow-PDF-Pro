// Copilot-Maske: Spaltenwörter und zwei Tabellen untereinander (Prüfung der 1.0.40, 29.12.2026), dazu die Zufallsreihe gegen 1.0.38. Rechnet am App-Bündel, ohne Browser. Alles erfunden.
// Gegenprobe: tools/native/gegenprobe-copilot.mjs („Spaltenwort …“, „Zweite Tabelle …“, „Zufall …“, „Firma …“). WWW=<Ordner> anderes Bündel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOPPELPUNKT, VERGLEICH, lesbar, maskeAus, neuLesbar, texte } from './maske-zufall.mjs';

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

test('l Doppelpunkt trennt Spalten (Rückschritt der 1.0.40), Uhrzeit und Formular bleiben, was sie sind', () => {
  const wer = ['Mara Sommer', 'Jorin Sandmoor', 'Ole Quendelin'], wort = (l) => l.flatMap((x) => x.split(' ')), faelle = [];
  for (const d of [': ', ':', ' : ']) for (const fuge of ['\n', '\n\n']) {
    const t = (kopf, ...z) => [kopf.join(d), z.map((x) => x.join(d)).join('\n')].join(fuge);
    faelle.push({ t: t(['Name', 'Geburtsdatum'], [wer[0], '16.04.1958']), weg: [...wort([wer[0]]), '16\\.04\\.1958'], bleibt: [`Name${d}Geburtsdatum`] },
      { t: t(['Nachname', 'Geburtsdatum'], ['Sommer', '16.04.1958'], ['Sandmoor', '17.04.1958'], ['Quendelin', '18.04.1961']), weg: ['Sommer', 'Sandmoor', 'Quendelin', '16\\.04\\.1958', '17\\.04\\.1958', '18\\.04\\.1961'] },
      { t: t(['Mieter', 'Kundennummer'], ...wer.map((n, i) => [n, `4821337${i}`])), weg: [...wort(wer), '48213370', '48213371', '48213372'] },
      { t: t(['Kundennummer', 'Name'], ...wer.map((n, i) => [`4821337${i}`, n])), weg: [...wort(wer), '48213370', '48213371', '48213372'] },
      { t: t(['Name', 'Geburtsdatum', 'Wohnort'], [wer[0], '16.04.1958', 'Husum'], [wer[1], '17.04.1958', 'Tönning']), weg: [...wort(wer.slice(0, 2)), '1958', 'Husum', 'Tönning'] },
      { t: t(['Art', 'Kundennummer', 'Teilnehmer'], ['Mieter', '48213370', 'Statuski'], ['Mieter', '48213371', 'Sandmoor']), weg: ['48213370', '48213371', 'Statuski', 'Sandmoor'] },
      { t: t(['Name', 'Zeit'], [wer[0], '10:30'], [wer[1], '11:45 Uhr']), weg: wort(wer.slice(0, 2)), bleibt: ['10:30', '11:45 Uhr'] },
      { t: t(['Name', 'Zeit', 'Kundennummer'], [wer[0], '10:30', '482'], [wer[1], '11:45', '483']), weg: [...wort(wer.slice(0, 2)), '482', '483'], bleibt: ['10:30', '11:45'] },
      { t: t(['Mieter', 'Kundennummer'], [wer[0], '48213370']) + '\n' + t(['Name', 'Menge'], [wer[1], '12']), weg: [...wort(wer.slice(0, 2)), '48213370'] });
  }
  faelle.push({ t: 'Name: Geburtsdatum\nMara Sommer: 16.04.1958\n\nBetrag: 20,00\nDatum: 01.03.2026', weg: ['Sommer', '1958'], bleibt: ['Betrag: 20,00', 'Datum: 01.03.2026'] },
    { t: 'Name: Mara Sommer\nGeburtsdatum: 16.04.1958\nBetrag: 20,00', weg: ['Sommer', '1958'], bleibt: ['Name:', 'Geburtsdatum:', 'Betrag: 20,00'] }, { t: 'Name: Betrag\nStrom: 80,00\nMara Sommer: 20,00', weg: ['Sommer'], bleibt: ['Strom: 80,00'] });
  // „Nachname, Vorname“ ist eine Überschrift; eine leere Zelle vorn (Zeilennummer ohne Titel) ändert nichts
  for (const x of [' | ', '; ', '\t', '   ', ': ']) faelle.push({ t: [['Nachname', 'Kundennummer'], ['Testfeld', '4821337'], ['Datum', 'Nachname, Vorname'], ['01.03.2026', 'Sandmoor, Zorvane'], ['02.03.2026', 'Quendelin, Ole']].map((l) => l.join(x)).join('\n'), weg: ['Testfeld', '4821337', 'Sandmoor', 'Zorvane', 'Quendelin', 'Ole'] });
  faelle.push({ t: '\tName\tGeburtsdatum\n\tMara Testfeld\t16.04.1958\n\tOle Sandmoor\t17.04.1958', weg: ['Testfeld', 'Sandmoor', '1958'] }, { t: '\tNachname\tKundennummer\n1\tTestfeld\t482133\n2\tSandmoor\t482134', weg: ['Testfeld', 'Sandmoor', '482133', '482134'] });
  const rot = gut(faelle); assert.equal(rot.length, 0, `${faelle.length} Fälle, ${zeigen(rot)}`);
  let offen = 0; const falsch = [], l = texte(20261230, 1500, DOPPELPUNKT); for (const { t, profil, geheim } of l) { const r = maske(t, profil); if (r.leck) continue; if (r.zurueck !== t) falsch.push(t); if (Object.keys(lesbar(r.text, geheim, profil.stellen)).length) offen++; }
  console.log(`# ${l.length} Texte mit Doppelpunkt: mit lesbarer Angabe ${offen} (1.0.40: rund 950), Rückweg falsch ${falsch.length}`);
  assert.equal(falsch.length, 0, 'Rückweg falsch ' + zeigen(falsch)); assert.ok(offen < l.length * 0.13, `lesbar ${offen} von ${l.length}`);
});

test('m „Geburtsdaten:“ oder „Geburtstage“ über einer Liste: Name und Datum verdeckt, der Rest bleibt', () => {
  const faelle = [];
  for (const kopf of ['Geburtsdaten:', 'Geburtstage', 'Geburtstage im Mai:', 'Liste der Geburtstage', 'Geburtstagsliste 2026', 'Jahrgang', 'Birthdays:']) for (const tr of [': ', ' ', ' – ', ', ', '\t', ' * ']) for (const fuge of ['\n', '\n\n'])
    faelle.push({ t: `${kopf}${fuge}Mara Sommer${tr}16.04.1958\n- Ole${tr}17.05.\n${fuge === '\n' ? '' : '\n'}3. Ida Vonderau${tr}18. Mai 1961\n\nTreffen am 20.06.2026 im Rathaus.\nBetrag: 20,00`, weg: ['Mara', 'Sommer', 'Ole', 'Ida', 'Vonderau', '16\\.04', '17\\.05', '1958', '1961'], bleibt: [kopf, 'Treffen am 20.06.2026 im Rathaus.', 'Betrag: 20,00'] });
  faelle.push({ t: 'Geburtstage\n16.04. Mara Sommer\n17.05. Ole', weg: ['Sommer', 'Ole', '16\\.04', '17\\.05'] }, { t: 'Geburtsdaten: Mara 16.04.1958, Ole 17.05.1961', weg: ['Mara', 'Ole', '1958', '1961'], bleibt: ['Geburtsdaten:'] },
    { t: 'Geburtstage:\nMara Sommer (geb. 16.04.1958)\n\nMara hat am Montag angerufen.', weg: ['Mara', 'Sommer', '1958'] },
    { t: 'Die Geburtsdaten der Ansprechpartner stehen im Mietvertrag.\nAbgabe: 03.04.2026', weg: [], bleibt: ['Die Geburtsdaten der Ansprechpartner stehen im Mietvertrag.\nAbgabe: 03.04.2026'] },
    { t: 'Geburtsdaten:\nsiehe Anlage vom 03.04.2026', weg: [], bleibt: ['siehe Anlage vom 03.04.2026'] }, { t: 'Geburtstage\nRechnung 2026\nMiete: 300,00', weg: [], bleibt: ['Rechnung 2026', 'Miete: 300,00'] });
  const rot = gut(faelle); assert.equal(rot.length, 0, `${faelle.length} Fälle, ${zeigen(rot)}`);
});

test('n Spalten mit einem Leerzeichen: „Kunde Nummer Ort“ ist eine Überschrift; „Kunde: Betrag“ lässt Sachwörter lesbar und endet an der Leerzeile', () => {
  const faelle = []; for (const x of [' ', '   ', ' | ', '\t', ': ']) faelle.push({ t: [['Kunde', 'Nummer', 'Ort'], ['Mara Sommer', '4821337', 'Husum'], ['Ole Sandmoor', '4821338', 'Kiel']].map((l) => l.join(x)).join('\n'), weg: ['Mara', 'Sommer', 'Ole', 'Sandmoor', '4821337', '4821338'], bleibt: [['Kunde', 'Nummer', 'Ort'].join(x)] });
  faelle.push({ t: 'Artikel Nummer Preis\nStuhl 48213 20,00\nTisch 48214 30,00', weg: [], bleibt: ['Stuhl 48213 20,00', 'Tisch 48214 30,00'] },
    { t: 'Kunde: Betrag\nMara Sommer: 20,00\nSommer: 30,00\nStrom: 80,00\nVersicherung: 44,00\n\nMiete: 300,00\nGarten: 15,00\nDatum: 03.04.2026', weg: ['Mara', 'Sommer'], bleibt: ['Kunde: Betrag', 'Strom: 80,00', 'Versicherung: 44,00', 'Miete: 300,00', 'Garten: 15,00', 'Datum: 03.04.2026'] },
    { t: 'Name Betrag Datum\nMara Sommer 20,00 03.04.2026\nSandmoor 30,00 04.04.2026\nStrom 12,00 05.04.2026', weg: ['Sommer', 'Sandmoor'], bleibt: ['20,00 03.04.2026', 'Strom 12,00'] });
  const rot = gut(faelle); assert.equal(rot.length, 0, `${faelle.length} Fälle, ${zeigen(rot)}`);
});

test('o Kleine Tabellen mit einem Leerzeichen (1.0.44): auch die einzige Zeile, der Name hinten und kurze Zeilen darunter sind verdeckt; gewöhnliche Sätze bleiben', () => {
  const rot = gut([
    { t: 'Mieter Status\nAyşe Kruthoff bezahlt', weg: ['Ayşe', 'Kruthoff'], bleibt: ['Mieter Status', 'bezahlt'] }, { t: 'Name Stand\nMara Klassen neu', weg: ['Mara', 'Klassen'], bleibt: ['neu'] },
    { t: 'Funktion Name\nTrainer Zoraya Grundmann', weg: ['Zoraya', 'Grundmann'], bleibt: ['Trainer'] }, { t: 'Funktion Mitglied\nTrainer Jorin Statuski\nKasse Tammo Datumski\nTrainer Grundmann', weg: ['Jorin', 'Statuski', 'Tammo', 'Datumski', 'Grundmann'], bleibt: ['Kasse'] },
    { t: 'Name Bemerkung\nBischoff siehe oben\nTagert ja\nGartner siehe oben\nOle Sandmoor siehe oben', weg: ['Bischoff', 'Tagert', 'Gartner', 'Ole', 'Sandmoor'], bleibt: ['siehe oben'] },
    { t: 'Mitglied Jahr Typ\nTammo Enders 2025', weg: ['Tammo', 'Enders'], bleibt: ['2025'] },
    { t: 'Name Bemerkung Wohnort\nOle Petersen fehlt noch Kiel\nUwe Petersen ja Kiel', weg: ['Ole', 'Uwe', 'Petersen'] }, { t: 'Name Status Bemerkung Wohnort\nMara Sandmoor neu siehe oben Husum\nJorin Testfeld offen ja Husum', weg: ['Sandmoor', 'Testfeld'] },   // geht hinaus, wird nicht gesperrt
    // bekannte Firmen, „nie verdecken“ und Freigegebenes bleiben lesbar, auch in umgekehrter Reihenfolge; die Person daneben nicht
    { t: 'Kunde Status\nNordlicht Energie offen\nOkan Brandt neu', weg: ['Okan', 'Brandt'], bleibt: ['Nordlicht Energie offen'], profil: { stellen: ['Nordlicht Energie'] } }, { t: 'Kunde Status\nKirchenchor Morgenstern offen', weg: [], bleibt: ['Kirchenchor Morgenstern offen'], profil: { nieVerdecken: ['Kirchenchor Morgenstern'] } },
    { t: 'Name Status\nBrandt Anna bezahlt', weg: [], bleibt: ['Brandt Anna bezahlt'], profil: { eintraege: [{ text: 'Anna Brandt', gelesen: [], an: false, dok: [] }] } }, { t: 'Name Status\nNordlicht Energie offen', weg: ['Nordlicht'] },
    { t: 'Mieter Status\nOkan de Vries bezahlt', weg: ['Okan', 'Vries'], bleibt: ['bezahlt'] }, { t: 'Funktion Name\nTrainer Okan van der Linden', weg: ['Okan', 'Linden'], bleibt: ['Trainer'] },
    { t: 'Raum Mieter\nAula Jürgen de Vries\nKüche Klaus van der Linden', weg: ['Jürgen', 'Vries', 'Klaus', 'Linden'] }, { t: 'Teilnehmer Status\nDetlef de Vries neu\nAnna Freitag bezahlt\nOle Mai offen', weg: ['Detlef', 'Vries', 'Anna', 'Freitag', 'Ole', 'Mai'], bleibt: ['neu', 'bezahlt', 'offen'] },
    // ob eine Zelle fehlt, ist nicht sicher: was die Spalten hergeben, bleibt verdeckt (unabhängige Prüfung der 1.0.44)
    { t: 'Raum Name Vorname Jahr\nB 104 Hansen Petra', weg: ['Hansen', 'Petra'], bleibt: ['B 104'] }, { t: 'Gruppe Betrag Name Vorname Nummer\nBären 200,00 € Hansen Petra', weg: ['Hansen', 'Petra'], bleibt: ['200,00 €'] },
    { t: 'Vorname Geburtsdatum Nachname\nPetra Lehmann 1961', weg: ['Petra', 'Lehmann'] }, { t: 'Nummer Name Vorname Datum\n4821 van Dijk Jan', weg: ['4821', 'Dijk'] },
    { t: 'Personalnummer Mitarbeiter Datum\n2031 Lehmann, Petra', weg: ['2031', 'Lehmann'] }, { t: 'Name Geburtsdatum Wohnort Telefon\nLehmann, Petra Kiel 556677', weg: ['Lehmann', '556677'] },
    { t: 'Mieter Status\nAlle Zahlungen eingegangen', weg: [], bleibt: ['Alle Zahlungen eingegangen'] }, { t: 'Kind Gruppe\nAbholung nur durch Eltern', weg: [], bleibt: ['Abholung nur durch Eltern'] },
    { t: 'Name Bemerkung\nMara Klassen ja\nBitte Unterlagen mitbringen\nDanke für Ihre Hilfe', weg: ['Mara', 'Klassen'], bleibt: ['Bitte Unterlagen mitbringen', 'Danke für Ihre Hilfe'] }, { t: 'Artikel Nummer\nSchraube 4711', weg: [], bleibt: ['Schraube 4711'] }]);
  assert.equal(rot.length, 0, zeigen(rot));
});

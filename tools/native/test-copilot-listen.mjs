// Copilot-Maske: Listen und Tabellen mit jedem Trennzeichen. Fälle aus der Probe der Familienakte (scripts/run-maske-listen-147-tests.mjs @ 1cb57269), gefahren durch die
// Maske von Workflow PDF Pro am App-Bündel: `listeMitTrenner` ist gepinnt (native/ki-kern/listen/), tabellenVerdecken und listenVerdecken gehören zur Hülle. Alle Namen erfunden.
// Gegenprobe: tools/native/gegenprobe-copilot.mjs. WWW=<Ordner> anderes Bündel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const www = resolve(process.env.WWW || join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'www')), ordner = join(www, 'native', readdirSync(join(www, 'native')).find((n) => /^copilot-[0-9a-f]{12}$/.test(n)));
test('g Listen mit jedem Trennzeichen: kein Name lesbar, Rückweg genau, gewöhnliche Listen lesbar', async () => {
globalThis.window = globalThis; const laut = console.log; console.log = () => {}; vm.runInThisContext(readFileSync(join(ordner, 'ki-kern/25_pseudonym.js'), 'utf8')); console.log = laut;
const p = globalThis.SbkimPseudonym, M = await import(join(ordner, 'pro-copilot-maske.mjs')), { listeMitTrenner } = await import(join(ordner, 'ki-kern/listen/maske.mjs'));
const tor = () => M.torBauen(p, { eintraege: [], stellen: [], nieVerdecken: [] }, {}), hinaus = (t) => { const r = tor().verdecken(t, {}); return r.leck ? { text: t, map: {} } : r; }, zurueckfuehren = (_, t, m) => tor().zurueck(t, m);
let n0 = 0; const rot = [], ok = (n, b, info = '') => { n0++; if (!b) rot.push(n + (info ? ' – ' + info : '')); };
const NAMEN = ["Mara Testfeld", "Henrik Osterloh", "Zoraya Quendelin", "Ayşe Demirkök", "Jolande van Bracht"];
const KOPF = [["Name", "Klasse", "3a"], ["Name", "Alter", "9"], ["Schüler", "Klasse", "4b"], ["Teilnehmer", "Kurs", "Schwimmen"], ["Kind", "Gruppe", "Igel"], ["Nachname, Vorname", "Klasse", "3a"], ["Name", "Telefon", "04321 987654"], ["Name", "Betrag", "12,00 €"]];
const TRENNER = [" – ", " - ", " / ", " | ", "\t", " — ", " : ", "; ", " · "], FUGE = ["\n", "\n\n", "\n \n"];
let n = 0; const offen = [], falschZurueck = [];
KOPF.forEach(([a, b, wert], k) => { for (const t of TRENNER) for (const fuge of FUGE) for (const mehr of [1, 3]) {
  const l = Array.from({ length: mehr }, (_, i) => NAMEN[(i + k) % 5]), zeile = (x) => (a.includes(",") ? `${x.split(" ").pop()}, ${x.split(" ")[0]}` : x);
  const text = `Grundschule am Wall\nListe zum Ausflug\n\n${a}${t}${b}${fuge}${l.map((x) => `${zeile(x)}${t}${wert}`).join(fuge)}\n\nBitte bis Freitag zurück.`, r = hinaus(text); n++;
  const da = l.flatMap((x) => x.split(" ")).filter((x) => x.length > 3 && r.text.includes(x)); if (da.length) offen.push(`${a}${t}${b}: ${da.join(", ")}`);
  if (zurueckfuehren(p, r.text, r.map).text !== text) falschZurueck.push(`${a}${t}${b}`);
} });
ok(`${n} Listen (acht Überschriften, neun Trennzeichen, mit und ohne Leerzeilen): kein Name lesbar`, !offen.length, offen.length ? `${offen.length} offen, z. B. ${offen.slice(0, 3).join(" | ")}` : "");
ok("Der Rückweg gibt überall den Text genau zurück", !falschZurueck.length, falschZurueck.slice(0, 3).join(" | "));
for (const [t, w] of [
  ["Name – Klasse\nZoraya – 3a\nKelvyn – 4b", ["Zoraya", "Kelvyn"]], ["Nr. | Name | Klasse\n1 | Zoraya Quendelin | 3a\n2 | Tjorven Ahlquist | 3a", ["Zoraya", "Quendelin", "Tjorven", "Ahlquist"]],
  ["| Name | Alter |\n|---|---|\n| Zoraya Quendelin | 9 |", ["Zoraya", "Quendelin"]], ["Klasse – Name\n3a – Zoraya Quendelin", ["Zoraya", "Quendelin"]],
  ["Name des Kindes – Gruppe\n- Zoraya Quendelin – Igel\n- Frau Tjorven Ahlquist (Betreuerin) – Igel", ["Quendelin", "Ahlquist", "Tjorven"]], ["Name – Klasse – Essen\nZoraya Quendelin – 3a – vegetarisch", ["Zoraya", "Quendelin"]]])
  { const r = hinaus(t), da = w.filter((x) => r.text.includes(x)); ok(`Sonderform: ${t.split("\n")[0]}`, !da.length, da.length ? `lesbar: ${da.join(", ")}` : ""); }
// Nachtrag (Fund Workflow PDF Pro): nur der Nachname unter „Name“, neben Beitrag, Betrag, Datum oder Status
{ const nach = "Testfeld Osterloh Quendelin Demirkök Ahlquist Becker Koch Schneider Vogel Fuchs Müller Berg Richter".split(" "), lesbar = [];
  for (const t of TRENNER) for (const [b, wert] of [["Beitrag", "12,00"], ["Betrag", "8,50 €"], ["Datum", "12.03.2026"], ["Status", "bezahlt"]]) for (const x of nach) if (hinaus(`Name${t}${b}\n${x}${t}${wert}`).text.includes(x)) lesbar.push(`Name${t}${b}: ${x}`);
  ok(`Nur ein Nachname je Zeile (${TRENNER.length * 4 * nach.length} Fälle): verdeckt`, !lesbar.length, lesbar.length ? `${lesbar.length} lesbar, z. B. ${lesbar.slice(0, 4).join(" | ")}` : "");
  const r = hinaus("Name – Beitrag\nTestfeld – 12,00\nSommer – 12,00\nQuendelin – 8,00\nKlein – 9,00"); ok("Nachnamen, die gewöhnliche Wörter sind (Sommer, Klein), zwischen anderen Namen: verdeckt", !/Sommer|Klein/.test(r.text), r.text.replace(/\n/g, " / ")); }
// Nachtrag (Fund BookLedgerPro): Komma auch zwischen den Spalten (CSV), mit „Nachname, Vorname“ in der Überschrift
{ const faelle = [], w = ["Zoraya", "Quendelin", "Tjorven", "Ahlquist"]; for (const k of [",", ", ", " , "]) for (const [kopf, zeile] of [
    [["Nachname", "Vorname", "Klasse"], (n, v) => [n, v, "3a"]], [["Vorname", "Nachname", "Alter"], (n, v) => [v, n, "9"]], [["Nr.", "Nachname", "Vorname", "Klasse"], (n, v) => ["1", n, v, "3a"]], [["Klasse", "Nachname", "Vorname"], (n, v) => ["3a", n, v]],
    [["Nachname", "Vorname"], (n, v) => [n, v]], [["Name", "Klasse"], (n, v) => [`${v} ${n}`, "3a"]], [["Name", "Vorname", "Beitrag"], (n, v) => [n, v, "12.00"]], [["Nachname", "Vorname", "Klasse"], (n, v) => [`"${n}"`, `"${v}"`, "3a"]]])
    faelle.push([kopf.join(k), zeile("Quendelin", "Zoraya").join(k), zeile("Ahlquist", "Tjorven").join(k)].join("\n"));
  const offenes = faelle.filter((t) => { const r = hinaus(`Anmeldung zum Ausflug\n\n${t}\n\nBitte bis Freitag zurück.`); return w.some((x) => r.text.includes(x)); });
  ok(`Komma-Listen (${faelle.length} Fälle, auch mit Anführungszeichen): verdeckt`, !offenes.length, offenes.map((x) => x.split("\n").slice(0, 2).join(" / ")).join(" | ")); }
// Alltägliche und unordentliche Listen: fremde Spalten, Nummern, zwei Personen je Zelle, fehlende Zellen, ohne Überschrift, Englisch, andere Trenner
{ const FORMEN = {
"GROSS":"NAME | KLASSE\nZORAYA QUENDELIN | 3a\nTJORVEN AHLQUIST | 3a","klein im Kopf":"name;klasse\nZoraya Quendelin;3a","Kopf mit Klammer":"Name (Kind) | Klasse\nZoraya Quendelin | 3a","Kopf fremdes Wort":"Name | Lieblingsfarbe\nZoraya Quendelin | Blau","Kopf Essen":"Name – Essen\nZoraya Quendelin – vegetarisch","Kopf anwesend":"Name | anwesend\nZoraya Quendelin | ja","Kopf bezahlt":"Name; bezahlt\nZoraya Quendelin; ja","Kopf Note":"Name – Note\nZoraya Quendelin – 2","Kopf Punkte":"Name | Punkte\nZoraya Quendelin | 12","Kopf Schule":"Name | Schule\nZoraya Quendelin | Wallschule","Kopf Allergie":"Name | Allergien\nZoraya Quendelin | Nüsse",
"Kopf Verein":"Mitglied | Beitrag | Eintritt\nZoraya Quendelin | 12,00 | 2020","Kopf Spieler":"Spieler | Tore\nZoraya Quendelin | 3","Kopf Patient":"Patient – Station\nZoraya Quendelin – 4","Kopf Fahrer":"Fahrer | Datum\nZoraya Quendelin | 12.03.2026","Kopf Bewohner":"Bewohner / Zimmer\nZoraya Quendelin / 12","Kopf Betreuer":"Betreuer | Gruppe\nZoraya Quendelin | Igel","Kopf Trainer":"Trainerin – Mannschaft\nZoraya Quendelin – U12","Kopf Name+Datum":"Datum | Name\n12.03.2026 | Zoraya Quendelin",
"Initiale":"Name | Klasse\nZoraya Q. | 3a","Doppelname":"Name | Klasse\nZoraya Quendelin-Ahlquist | 3a","Titel":"Name | Station\nDr. Zoraya Quendelin | 4","Zusatz jun.":"Name | Klasse\nZoraya Quendelin jun. | 3a","Punkt davor":"Name | Klasse\n1. Zoraya Quendelin | 3a\n2. Tjorven Ahlquist | 3a","zwei je Zelle":"Name | Klasse\nZoraya Quendelin und Tjorven Ahlquist | 3a","Zwischenüberschrift":"Name | Klasse\nTeilnehmer Montag\nZoraya Quendelin | 3a","Fehlende Zelle":"Name | Klasse | Alter\nZoraya Quendelin\nTjorven Ahlquist | 3a","Zelle leer":"Name | Klasse\nZoraya Quendelin |\nTjorven Ahlquist | 3a","umbrochen":"Name | Klasse\nZoraya\nQuendelin | 3a","Kopf zweizeilig":"Name |\nKlasse\nZoraya Quendelin | 3a",
"ohne Kopf":"Klassenliste 3a\nZoraya Quendelin\nTjorven Ahlquist","ohne Kopf Strich":"Klassenliste\nZoraya Quendelin – 3a\nTjorven Ahlquist – 3a","Kopf Doppelpunkt Zeile":"Teilnehmer:\nZoraya Quendelin – 3a\nTjorven Ahlquist – 3a","Kopf englisch":"Name | Class\nZoraya Quendelin | 3a","First/Last":"First name, Last name, Class\nZoraya, Quendelin, 3a","Leerzeichen":"Name Klasse\nZoraya Quendelin 3a","Doppelstrich":"Name -- Klasse\nZoraya Quendelin -- 3a","Pfeil":"Name → Klasse\nZoraya Quendelin → 3a","Gleich":"Name = Klasse\nZoraya Quendelin = 3a","Punkte":"Name ..... Klasse\nZoraya Quendelin ..... 3a","Strich ohne Leer":"Name-Klasse\nZoraya Quendelin-3a","Schräg ohne Leer":"Name/Klasse\nZoraya Quendelin/3a"};
  const offenes = Object.entries(FORMEN).filter(([, t]) => { const r = hinaus(`Sehr geehrte Damen und Herren,\nanbei die Liste.\n\n${t}\n\nMit freundlichen Grüßen`); return ["Zoraya", "Quendelin", "Tjorven", "Ahlquist"].some((x) => new RegExp(x, "i").test(r.text)); }).map(([k]) => k);
  ok(`${Object.keys(FORMEN).length} unordentliche Listen: verdeckt (benannte Lücke: Überschrift über zwei Zeilen)`, offenes.every((k) => k === "Kopf zweizeilig"), offenes.join(", ")); }
// Nachtrag (Datei-Organizer 0.4.66): Listen in zitierten Mails und zwei Listen hintereinander, auch mit anderem Trennzeichen
{ const L1 = ["Name – Klasse\nZoraya Quendelin – 3a", "Name | bezahlt\nZoraya Quendelin | ja", "Nachname, Vorname, Klasse\nQuendelin, Zoraya, 3a", "Kind; Gruppe\nZoraya; Igel", "Klassenliste 3a\nZoraya Quendelin"], L2 = ["Name | Alter\nTjorven Ahlquist | 9", "Teilnehmer – Kurs\nTjorven Ahlquist – Töpfern", "Nachname, Vorname, Klasse\nAhlquist, Tjorven, 3a", "Name\tNote\nTjorven Ahlquist\t2"], offen2 = [];
  for (const a of L1) for (const b of L2) for (const fuge of ["\n", "\n\n"]) for (const zitat of ["", "> ", ">> ", "> > "]) { const r = hinaus((a + fuge + b).split("\n").map((x) => zitat + x).join("\n")); if (["Zoraya", "Quendelin", "Tjorven", "Ahlquist"].some((x) => r.text.includes(x))) offen2.push(`${zitat}${a.split("\n")[0]} + ${b.split("\n")[0]}`); }
  ok(`Zwei Listen hintereinander, auch zitiert (${L1.length * L2.length * 8} Fälle): verdeckt`, !offen2.length, offen2.length ? `${offen2.length} offen: ${[...new Set(offen2)].slice(0, 6).join(" | ")}` : ""); }
// Gewöhnliche Listen bleiben lesbar
for (const t of ["Name – Preis\nRegalbrett Eiche – 12,00 €\nBlumentopf Terrakotta – 8,00 €", "Artikel | Menge\nBlaue Farbe | 2\nWeiße Farbe | 3", "Name: Rechnung\nBetrag: 12,00 €", "Kurs – Raum\nSchwimmen – Halle\nTöpfern – Werkstatt", "Datum – Betrag\n12.03.2026 – 14,00 €",
  "Firma – Kundennummer\nBrummwerk GmbH – 71234", "Zählerstand – Verbrauch\nStrom – 1200\nWasser – 80", "Gruppe / Zeit\nIgel / Montag\nFuchs / Dienstag", "Name – Verbrauch\nStrom – 1200\nWasser – 80", "Name | Kosten\nMüllabfuhr | 120\nGarten | 80", "Artikel, Menge, Preis\nRegalbrett, 2, 12.00", "Name | Beschreibung\nBlaue Tasse | groß\nRote Lampe | klein", "Name | Wirkstoff | Dosis\nRamipril Akut | Ramipril | 5", "Name | Öffnungszeiten\nBäckerei Sonnenschein | 7-18", "Mitglieder: Bitte beachten\nDie Sitzung findet am Montag statt.", "Kinder:\nDie Kosten sind gestiegen.\nBitte zahlen Sie.", "Name | Status\nKfz Versicherung | aktiv\nStrom Vertrag | gekündigt", "Name der Schule – Ort\nGrundschule Nordheim – Musterstadt"]) ok(`Bleibt lesbar: ${t.split("\n")[0]}`, listeMitTrenner(t).length === 0, listeMitTrenner(t).join(", "));
for (const [n2, lang] of [["viele Überschriften", "Name – Klasse\n".repeat(4000) + "a – b\n".repeat(20000)], ["wechselnde Überschriften", Array.from({ length: 6000 }, (_, i) => `Name – ${i % 2 ? "Klasse" : "Alter"}`).join("\n")], ["10.000 Kinder", `Name – Klasse\n${"Zoraya Quendelin – 3a\n".repeat(10000)}`]]) { const s = performance.now(); listeMitTrenner(lang); const ms = Math.round(performance.now() - s); ok(`Sehr lange Listen halten nicht auf: ${n2}`, ms < 2500, `${ms} ms`); }
{ const l = `Name – Klasse\n${"Mara Testfeld – 3a\n".repeat(700)}Zoraya Quendelin – 3a`; ok("Auch die 701. Zeile einer Liste ist verdeckt", listeMitTrenner(l).includes("Zoraya Quendelin")); }
assert.ok(n0 >= 34, 'Fälle: ' + n0); assert.deepEqual(rot, [], 'Listen: ' + rot.join('\n'));
});

// Maske (Plan Pseudonymisieren, Stufe B; Klaus 14.11.2026 „Pseudo“-Knopf): die verbesserte Erkennung AUF Modul 25.
// Modul 25 (public/native/25_pseudonym.js) bleibt byte-1:1 aus Sage; was hier neu ist (deutsche Nummern mit Prüfziffer,
// Geburtsdatum, ICD-Code mit Gruppe, Marke gegen doppeltes Pseudonymisieren, Stellen dürfen bleiben), geht später als
// Modul 25 Gen. 3 nach Sage zurück. Reine Rechnung: KEIN Netz, kein DOM, kein Speicher – die Probe prüft das am Quelltext.

import { FAMILIEN_MUSTER, bekannteEinsetzen,                       } from "./ki-auftrag.mjs";
import { istStopp, namenImText } from "./namensmuster.mjs";

export const MARKE = "⟦PSEUDONYMISIERT v1⟧";
const TOKEN_G = /⟦[A-Z][A-Z0-9_]*-\d+⟧/g;

/** Schon pseudonymisiert? Marke am Anfang oder mindestens drei Platzhalter → nie ein zweites Mal verarbeiten. */
export function istPseudonymisiert(text        )          {
  return text.trimStart().startsWith("⟦PSEUDONYMISIERT") || (text.match(TOKEN_G) || []).length >= 3;
}

/** 2.28.136: Kopfzeile und Platzhalter sind kein Nachweis, dass ein Text verdeckt ist – beides kann in einer fremden Unterlage stehen.
 *  Eigene Platzhalter sind nur die aus der mitgegebenen Zuordnung. Gegenprobe-Schalter `__maskeFremdAus`: alter Stand. */
const FREMD_AUS = () => !!(globalThis                                 ).__maskeFremdAus;
const FIRMEN_MARKE = /^⟦F\d{1,4}⟧$/;
const EIGENER_KOPF = /^\s*⟦PSEUDONYMISIERT v\d+⟧[ \t]*\n?/;
/** Eckige Doppelklammern, die nicht zu einem eigenen Platzhalter gehören, werden runde Klammern; der Inhalt bleibt Text und wird
 *  danach ganz normal verdeckt. `firmen`: Merker ⟦F1⟧ aus `firmenSchuetzen` behalten – nur, wenn der Text vorher schon einmal hier war. */
export function fremdeEntschaerfen(text        , map                         = {}, firmen = false)                                                  {
  if (FREMD_AUS()) return { text, fremd: 0, eigene: 0 };
  let fremd = 0, eigene = 0;
  const neu = text.replace(EIGENER_KOPF, "")
    .replace(/⟦[^⟦⟧\n]*⟧|[⟦⟧]/g, (m) => {
      if (Object.prototype.hasOwnProperty.call(map, m)) { eigene++; return m; }
      if (firmen && FIRMEN_MARKE.test(m)) return m;
      fremd++;
      return m === "⟦" ? "(" : m === "⟧" ? ")" : `(${m.slice(1, -1)})`;
    })
    .replace(/\[\[([A-Z][A-Z0-9_]*_\d+)\]\]/g, (m, a) => { fremd++; return `(${a})`; }); // Schreibweise der ersten Generation (Modul 25 liest sie noch)
  return { text: neu, fremd, eigene };
}
/** Arten, die diese Maske, das Profil und Modul 25 vergeben. Alles andere in ⟦…⟧ ist für die Leck-Prüfung gewöhnlicher Text. */
const PLATZHALTER_ARTEN = "ADRESSE|AKTENZEICHEN|AUSWEIS|BETRAG|BLZ|DATUM|FAMILIE|FEST|FIRMA|GEBURT|GEBURTSDATUM|GEBURTSORT|IBAN|ICD|ICH|KARTE|KENNZEICHEN|KONTAKT|KONTO|KVNR|MAIL|NAME|NAMENSVORSCHLAG|NUMMER|ORT|PERSON|RECHNUNG|RVNR|SCHLUESSEL|STELLE|STEUERID|TELEFON|USTID";
const BEKANNT_G = new RegExp(`⟦(?:(?:${PLATZHALTER_ARTEN})-\\d{1,6}|FEST|F\\d{1,4}|PSEUDONYMISIERT v\\d+)⟧`, "g");
const FREMDE_ART = new RegExp(`⟦(?!(?:${PLATZHALTER_ARTEN})-)[A-Z][A-Z0-9_]*-\\d+⟧`);
/** Für Leck-Prüfungen: bekannte Platzhalter weg, übrige Klammern zählen als Text (sonst wäre alles in ⟦…⟧ unsichtbar). */
const ohnePlatzhalter = (text        ) => (FREMD_AUS() ? text : text.replace(BEKANNT_G, " ").replace(/[⟦⟧]/g, " "));
/** Letzte Sicherung vor dem Senden, ohne Profil und ohne Zuordnung: ein Platzhalter einer Art, die es hier nicht gibt, oder eine
 *  Nummer mit stimmender Prüfziffer (IBAN, Steuer-ID, Krankenversicherten-, Rentenversicherungsnummer) – beides verdeckt die Maske immer. */
export function unverdecktZeichen(text        )                {
  if (FREMD_AUS()) return null;
  const fremd = text.match(FREMDE_ART); if (fremd) return fremd[0];
  for (const m of text.matchAll(/(?<![A-Za-z0-9])[A-Z]{2}\d{2}(?:[ \t]?[A-Z0-9]){11,30}(?![A-Za-z0-9])/g)) if (istIban(m[0])) return m[0];
  for (const m of text.matchAll(KARTE_RE)) if (istKartenNr(m[0])) return m[0];
  for (const [re, test] of [[/(?<!\d)[1-9]\d(?:[ /]?\d{3}){3}(?!\d)/g, istSteuerId], [/(?<![A-Za-z0-9])[A-Z]\d{9}(?!\d)/g, istKvnr], [/(?<!\d)\d{8}[A-Z]\d{3}(?!\d)/g, istRvnr]]                                           )
    for (const m of text.matchAll(re)) if (test(m[0])) return m[0];
  return null;
}
/** IBAN mit stimmender Prüfsumme (Rest 1 nach ISO 7064). */
function istIban(roh        )          {
  const w = roh.replace(/\s/g, ""); if (w.length < 15 || w.length > 34) return false;
  let rest = 0;
  for (const z of w.slice(4) + w.slice(0, 4)) for (const c of /\d/.test(z) ? z : String(z.charCodeAt(0) - 55)) rest = (rest * 10 + Number(c)) % 97;
  return rest === 1;
}

// ── Prüfziffern (Verfahren öffentlich beschrieben: BZSt, GKV-Spitzenverband, DRV, BSI TR-03127) ─────────────────
const ziff = (s        ) => s.split("").map(Number);
const quer = (n        ) => String(n).split("").reduce((a, c) => a + Number(c), 0);
const buchstabeZahl = (c        ) => String(c.toUpperCase().charCodeAt(0) - 64).padStart(2, "0");

/** Steuer-Identifikationsnummer: 11 Ziffern, erste ≠ 0, ISO 7064 MOD 11,10. */
export function istSteuerId(roh        )          {
  const s = roh.replace(/[\s/]/g, "");
  if (!/^[1-9]\d{10}$/.test(s)) return false;
  let produkt = 10;
  for (const d of ziff(s.slice(0, 10))) { let summe = (d + produkt) % 10; if (summe === 0) summe = 10; produkt = (summe * 2) % 11; }
  const pruef = (11 - produkt) % 10;
  return pruef === Number(s[10]);
}

/** Krankenversichertennummer: Buchstabe + 8 Ziffern + Prüfziffer (Gewichte 1-2, Quersumme, mod 10). */
export function istKvnr(roh        )          {
  const s = roh.replace(/\s/g, "").toUpperCase();
  if (!/^[A-Z]\d{9}$/.test(s)) return false;
  const kette = buchstabeZahl(s[0]) + s.slice(1, 9);
  const summe = ziff(kette).reduce((a, d, i) => a + quer(d * (i % 2 === 0 ? 1 : 2)), 0);
  return summe % 10 === Number(s[9]);
}

/** Rentenversicherungsnummer: 2 Ziffern Bereich, 6 Geburtsdatum, Buchstabe, 2 Ziffern, Prüfziffer. */
export function istRvnr(roh        )          {
  const s = roh.replace(/\s/g, "").toUpperCase();
  const m = s.match(/^(\d{2})(\d{6})([A-Z])(\d{2})(\d)$/);
  if (!m) return false;
  const tag = Number(m[2].slice(0, 2)), monat = Number(m[2].slice(2, 4));
  if (tag < 1 || tag > 31 || monat < 1 || monat > 12) return false;
  const kette = m[1] + m[2] + buchstabeZahl(m[3]) + m[4];
  const gew = [2, 1, 2, 5, 7, 1, 2, 1, 2, 1, 2, 1];
  const summe = ziff(kette).reduce((a, d, i) => a + quer(d * gew[i]), 0);
  return summe % 10 === Number(m[5]);
}

/** Personalausweis/Pass (ab 2010): 9 Zeichen + Prüfziffer, Gewichte 7-3-1, Buchstaben A=10 … Z=35. */
export function istAusweisNr(roh        )          {
  const s = roh.replace(/\s/g, "").toUpperCase();
  if (!/^[CFGHJKLMNPRTVWXYZ0-9]{9}\d$/.test(s) || !/\d/.test(s.slice(0, 9))) return false;
  const wert = (c        ) => /\d/.test(c) ? Number(c) : c.charCodeAt(0) - 55;
  const gew = [7, 3, 1];
  const summe = s.slice(0, 9).split("").reduce((a, c, i) => a + wert(c) * gew[i % 3], 0);
  return summe % 10 === Number(s[9]);
}

// ICD-10: Gruppe statt Code (Kapitel nach dem ersten Buchstaben, grob).
const ICD_GRUPPE                         = { A: "Infektion", B: "Infektion", C: "Neubildung", D: "Neubildung/Blut", E: "Stoffwechsel", F: "Psyche", G: "Nerven", H: "Auge/Ohr", I: "Kreislauf", J: "Atmung", K: "Verdauung", L: "Haut", M: "Muskel/Skelett", N: "Niere/Harnwege", O: "Schwangerschaft", P: "Neugeborene", Q: "Fehlbildung", R: "Symptom", S: "Verletzung", T: "Verletzung", Z: "Gesundheitsfaktor" };
export const icdGruppe = (code        ) => ICD_GRUPPE[code[0].toUpperCase()] || "Gesundheit";

                                                   

// ── Texterkennung: Leerzeichen um Umlaute (Klaus 29.11.2026, Gerätetest: „M ä rchenweg 9b“ ging im Klartext hinaus) ──
/** Zieht Leerzeichen zusammen, die die Texterkennung um Umlaute setzt (beidseitig – „Haus über“ bleibt): „M ä rchenweg“ → „Märchenweg“, „Ä rmelweg“ → „Ärmelweg“.
 *  Nur einzelne Umlaute zwischen Buchstaben bzw. ein großer Umlaut vor einem kleingeschriebenen Wortrest – als eigenes Wort
 *  kommen sie im Deutschen nicht vor. */
export function ocrUmlauteZusammen(text        )         {
  return text
    .replace(/(?<=\p{L}) ([äöüß]) (?=\p{Ll})/gu, "$1")
    .replace(/(?<![\p{L}\p{N}])([ÄÖÜ]) (?=\p{Ll}{2})/gu, "$1");
}

// Straße mit Hausnummer, tolerant: Hausnummer mit oder ohne Leerzeichen („Ärmelweg14“), Buchstabe dahinter („4b“, „4 b“),
// mehrere Wörter („Alte Gasse 3“), Umlaut am Wortanfang (\b in JavaScript kennt kein „Ä“).
const STRASSE_RE = /(?<![\p{L}\p{N}])(?:\p{Lu}[\p{L}.-]*[ -])*\p{Lu}[\p{Ll}.-]*(?:straße|strasse|str\.|weg|allee|platz|gasse|ring|damm|ufer|chaussee)(?:\s?\d{1,4}(?:\s?[a-zA-Z](?![\p{L}]))?(?:\s?[-/]\s?\d{1,4}[a-zA-Z]?)?)(?![\p{L}\p{N}])/gu;

// ── Kfz-Kennzeichen (Klaus 29.11.2026: „Kennzeichen: XY AB 1234 XY C 1932“ ging im Klartext hinaus) ──
// Deutsche Form: Ort 1–3 Buchstaben, 1–2 Buchstaben, 1–4 Ziffern, optional E (Elektro) oder H (Oldtimer).
const KZ = "[A-ZÄÖÜ]{1,3}[ -]?[A-Z]{1,2}[ -]?[1-9]\\d{0,3}[EH]?";
const KZ_KONTEXT_RE = new RegExp(`(?:Kfz-Kennzeichen|Kfz-Kennz\\.|amtl(?:iches|\\.)?\\s*Kennz(?:eichen|\\.)|Kennzeichen|Kennz\\.|Kfz)\\s*:?\\s*((?:${KZ}(?:\\s*(?:,|;|/|und|\\+)?\\s*)?)+)`, "gu");
// Ohne Feldwort nur mit deutlichem Trenner: „HH-SW 3065“ oder „HH SW 3065“ (beide Lücken).
const KZ_FREI_RE = /(?<![\p{L}\p{N}§.,-])([A-ZÄÖÜ]{1,3}(?:-\s?[A-Z]{1,2}\s?|\s[A-Z]{1,2}\s)[1-9]\d{0,3}[EH]?)(?![\p{L}\p{N}]|[.,]\d)/gu;
// Abkürzungen, die wie ein Kennzeichen-Ort aussehen („§ 37 SGB V 12“, „KW 12“, „DIN EN 1234“, „EUR AB 12“).
const KZ_NICHT = new Set("SGB BGB HGB ZPO STGB ESTG AO UWG GG VVG KW NR DIN EN ISO PLZ TEL FAX EUR USD CHF GBP MWST UST ABS ART NO IBAN BIC DE AT CH ST SEITE TOP".split(" "));
function istKennzeichen(v        )          {
  const ort = v.match(/^[A-ZÄÖÜ]{1,3}/)?.[0] || "";
  return !KZ_NICHT.has(ort) && /\d/.test(v);
}
export function kennzeichenFunde(text        )           {
  const out           = [];
  for (const m of text.matchAll(KZ_KONTEXT_RE)) {
    for (const k of m[1].match(new RegExp(KZ, "gu")) || []) if (istKennzeichen(k)) out.push(k.trim());
  }
  for (const m of text.matchAll(KZ_FREI_RE)) if (istKennzeichen(m[1])) out.push(m[1].trim());
  return [...new Set(out)];
}

/** Schalter nur für die Gegenprobe der Härtung 2.28.123 (alter Stand). */
const HAERTUNG_AUS = () => !!(globalThis                                    ).__maskeHaertungAus;
/** Schalter nur für die Gegenprobe der zweiten Härtung 2.28.123 (unabhängige Prüfung: Rückschritte 8/9, Lücken 7). */
const H2_AUS = () => HAERTUNG_AUS() || !!(globalThis                             ).__maske2Aus;

/** Schalter nur für die Gegenprobe der dritten Runde 2.28.123 (Prüfung Runde 2: zu viel verdeckt). */
const H3_AUS = () => H2_AUS() || !!(globalThis                             ).__maske3Aus;
/** Runde 3 der Prüfung (HS4 17.12.): nach der STELLE entscheiden – starker Zusammenhang verdeckt immer, ein Allerweltswort aber nur dort
 *  (nicht „im Winter“). Gegenprobe: Stand 65279e1. */
/** M6/DO (HS4 17.12. nachmittags): Gegenprobe Stand 52a7d71. */
/** Runde 4 der Prüfung (HS4 17.12.): im Zweifel verdecken – Gegenprobe Stand df5ce89. */
/** Runde 5 (Hinweise der Prüf-Sitzung zur Mechanik): Gegenprobe Stand 027b53c. */
/** Runde 6 (HS4): Gegenprobe Stand 97d399f. */
/** Runde 6 Nachtrag (G, H2-Rest): Gegenprobe Stand 566b22e. */
/** Runde 7 (letzte Bau-Runde, HS4): Gegenprobe Stand 0efcab7. */
const H8_AUS = () => H7C_AUS() || !!(globalThis                              ).__maske10Aus;
/** F1: feste Alltagsliste – Wörter, die auch nach Artikel gewöhnlich sind (Jahreszeiten, Eigenschaftswörter, Berufe/Tiere/Sachen). */
const ALLTAGS_FEST_ALT = new Set([..."sommer winter frühling herbst lange lang kurz klein groß gross alt neu jung stark schön sauer fröhlich still richter koch bauer schäfer fischer weber wagner schneider müller fuchs wolf hahn vogel fink engel kaiser könig berg stein".split(" ")]);
/** R1 (Runde 7 Ergebnis): nur Jahreszeiten und Eigenschaftswörter – Berufs-/Tier-/Familiennamen nicht („Die Müller aus dem zweiten Stock“). */
const ALLTAGS_FEST = new Set([..."sommer winter frühling herbst lange lang kurz klein groß gross alt neu jung stark schön sauer fröhlich still".split(" ")]);
const alltagsFest = (v        ) => ((globalThis                              ).__maske11Aus ? ALLTAGS_FEST_ALT : ALLTAGS_FEST).has(v.toLowerCase()) || KEIN_ORT.test(v);
const H7C_AUS = () => H7B_AUS() || !!(globalThis                             ).__maske9Aus;
const H7B_AUS = () => H7_AUS() || !!(globalThis                             ).__maske8Aus;
const H7_AUS = () => H6_AUS() || !!(globalThis                             ).__maske7Aus;
/** Stand/Beruf statt Ort („geb. am 03.04.1950, Rentner“). */
const KEIN_ORT = /^(?:Rentner(?:in)?|Pensionär(?:in)?|Witwer?|Witwe|ledig|verheiratet|geschieden|verwitwet|Student(?:in)?|Schüler(?:in)?|Hausfrau|Hausmann|Angestellte[r]?|Arbeiter(?:in)?|Beamte[r]?|Beamtin|Selbst(?:st)?ändig\p{L}*|Arbeitslos\p{L}*|Familienstand|Steuerklasse|Staatsangehörigkeit|Religion|Konfession|Beruf)$/iu;
const keinOrt = (v        ) => !H7_AUS() && (istFormwort(v) || istFeldwort(v) || KEIN_ORT.test(v.split(/[\s-]+/)[0]) || nurBeschriftung(v));
const H6_AUS = () => H5_AUS() || !!(globalThis                             ).__maske6Aus;
/** Runde 4: Feld-/Formwörter („Datum“, „Ort“, „Unterschrift“) sind nie ein Namens- oder Ortswert – auch nicht zusammen („Datum Ort“). */
const nurBeschriftung = (v        ) => { const w = v.trim().split(/[\s,/]+/).filter(Boolean); return w.length > 0 && w.every((x) => /^(?:Datum|Ort|Unterschrift|Name|Vorname|Nachname|Tag|und|der|Geburt|Stempel)$/i.test(x) || istFeldwort(x)); };
const H5_AUS = () => H4_AUS() || !!(globalThis                             ).__maske5Aus;
const H4_AUS = () => H3_AUS() || !!(globalThis                             ).__maske4Aus;
const ARTIKEL_VOR = "der|die|das|den|dem|des|ein|eine|einen|einem|einer|eines|kein|keine|ihr|ihre|ihren|ihrem|unser|unsere|im|am|vom|zum|zur|beim|ins";
/** M6: Nachnamen, die zugleich gewöhnliche Wörter sind – nur für sie gelten „vor Jahreszahl“ und „Satzanfang vor kleinem Wort“ als
 *  gewöhnliches Wort (sonst bliebe „Mara ruft an“ lesbar). */
const ALLTAGS_NAMEN = new Set("sommer winter frühling herbst lange lang kurz klein groß gross alt neu jung fröhlich freund kaiser könig bauer koch richter schäfer fuchs wolf hahn vogel fink berg stein engel weiss weiß schwarz braun roth roth grün brandt ernst frank fischer becker müller schmidt schneider weber wagner hoffmann krause neumann".split(" "));
/** N1 (Runde 4): die Ausnahme gilt NUR für Eigenschafts- und Zeitwörter – nie für Familien- und Berufsnamen (Müller, Richter, Koch …). */
const ALLTAGS_EIGENSCHAFT = new Set("lange lang kurz klein groß gross alt neu jung stark schön sauer fröhlich still sommer winter frühling herbst".split(" "));
const alltagsName = (w        ) => { const k = w.toLowerCase(); if (!H6_AUS()) return ALLTAGS_EIGENSCHAFT.has(k); return ALLTAGS_NAMEN.has(k.replace(/s$/, "")) || ALLTAGS_NAMEN.has(k) || istFormwort(w); };
/** Steht das Wort in DIESER Unterlage als Name (nach Herr/Frau, im Namensfeld)? Dann gibt es keine Ausnahme. */
const alsNameImText = (text        , v        ) => new RegExp(`(?:Herrn?|Frau|Familie|(?:Familien|Nach|Vor|Geburts)?[Nn]ame)\\s*:?\\s+(?:\\p{Lu}[\\p{Ll}.]+\\s+){0,2}${v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "u").test(text);
const ARTIKEL_GROSS = ARTIKEL_VOR.split("|").map((a) => a[0].toUpperCase() + a.slice(1)).join("|");
/** Formular- und Fachwörter: nie ein Name („Arbeitslohn“, „Personen“, „Kreditinstitut“, „Beruf“, „MONAT“ …). */
const FORMWORT_LISTE = new Set(`beruf arbeitgeber arbeitnehmer person personen angaben kreditinstitut geldinstitut erwerb monat jahr datum summe
  januar februar märz april mai juni juli august september oktober november dezember lohnsteuer anmeldung abmeldung kollegen partner partnerin
  söhne erben akte sachen kollege kollegin hausarzt hausärztin autohaus praxis apotheke kanzlei büro hof zeitraum`.split(/\s+/).filter(Boolean));
const FORMWORT_ENDE = /(?:lohn|löhne|geld|gelder|kasse|kassen|institut|datum|klasse|ung|ungen|heit|keit|schaft|nummer|betrag|beträge|stelle|amt|ämter|personen|angaben|erwerb|einkommen|steuer|steuern|versicherung|beitrag|beiträge|bescheinigung|zins|zinsen|rente|renten|konto|monat|summe|gebühr|kosten|leistung|zulage|zuschlag|abzug|freibetrag|arzt|ärztin|haus|akte)$/i;
export function istFormwort(w        )          {
  const k = w.toLowerCase().replace(/[.,;:]+$/, "");
  if (FORMWORT_LISTE.has(k)) return true;
  const m = k.match(FORMWORT_ENDE); return !!m && k.length >= m[0].length + 3;
}
/** Steht das Wort im Text mit Artikel davor, ist es ein Hauptwort („Der Bauer liefert“, „Die Steuerklasse“) – kein Name. */
export function alsHauptwort(text        , w        )          {
  return new RegExp(`(?<![\\p{L}])(?:der|die|das|den|dem|des|ein|eine|einen|einem|einer|eines|kein|keine|ihr|ihre|ihren|ihrem|unser|unsere|im|am|vom|zum|zur|beim|ins)\\s+${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "iu").test(text);
}
/** Gleich bis auf TYPISCHE Lesefehler (rn/m, 0/o, 1/l/i, vv/w, c/e, c/o, fehlender Umlaut) – kein beliebiger Buchstabe Abstand
 *  (sonst würden „dieser“ zu „Dieter“, „Rente“ zu „Renate“, „Bäcker“ zu „Becker“). */
export function ocrGleich(a        , b        )          {
  const x = falten(a), y = falten(b);
  if (x === y) return true;
  // fehlender Umlaut nur in Leserichtung: der Name (a) hat ihn, das gelesene Wort (b) nicht („Mowenschreck“ zu „Möwenschreck“) –
  // nie umgekehrt („Länge“ ist nicht „Lange“)
  if (/[äöü]/i.test(a) && falten(a.replace(/[äÄ]/g, "a").replace(/[öÖ]/g, "o").replace(/[üÜ]/g, "u")) === y) return true;
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) { const p = [x[i], y[i]].sort().join(""); if (p !== "ce" && p !== "co") return false; diff++; }
  return diff > 0 && diff <= 2;
}

/** Beschriftungen in Formularen – nie selbst ein Wert („Frühere Namen“, „Doktorgrad“, „Geschlecht“ …). */
const FELDWORT_RE = /^\s*(?:\d{1,2}[:.)](?!\d)\s*)?(?:(?:Familien|Nach|Geburts|Vor|Ruf)?namen?|Frühere[rn]?\s+Namen?|Namenszusatz|Ordensname(?:\/Künstlername)?|Künstlername|Zuständige\s+Finanzbehörden?|Gegenwärtige\s+oder\s+letzte\s+bekannte\s+Anschrift|Doktorgrad|Titel|Akademischer\s+Grad|Geschlecht|Geburtsdatum|Geburtstag|Geburtsort|Geburtsland|Tag\s+und\s+Ort\s+der\s+Geburt|Staatsangehörigkeit|Familienstand|Religion|Konfession|Steuerklasse|Kinderfreibeträge|Stra(?:ß|ss)e(?:\s*(?:,|und|u\.|\/)\s*Haus(?:nummer|nr\.?))?|Hausnummer|Hausnr\.?|Postleitzahl|PLZ|Wohnort|Ort|Anschrift|Identifikationsnummer|Steuer-?ID|Versicherungsnummer|Personalnummer|Pers\.-?Nr\.?|Datum|Unterschrift|Telefon|E-Mail|(?:Familien|Nach)?name,\s*Vorname|Vorname,\s*(?:Familien|Nach)?name|BLZ|Konto(?:nummer)?|IBAN|BIC|Beruf|Arbeitgeber|Angaben\s+zur\s+Person|Kreditinstitut|Geldinstitut|Bank)\s*:?\s*$/i;
export const istFeldwort = (z        ) => FELDWORT_RE.test(z);
/** Art des Werts unter einer Beschriftung (Tabellenkopf: Werte stehen der Reihe nach darunter); null = kein persönlicher Wert. */
function feldArt(z        )                {
  const w = z.replace(/^\s*(?:\d{1,2}[:.)](?!\d)\s*)?/, "").replace(/\s*:\s*$/, "").trim().toLowerCase();
  if (/^(?:(?:familien|nach|geburts|vor|ruf)?namen?|frühere[rn]?\s+namen?|(?:familien|nach)?name,\s*vorname|vorname,\s*(?:familien|nach)?name|(?:haus|zahn|fach)?(?:arzt|ärztin))$/.test(w)) return "NAME";
  if (/^(?:geburtsdatum|geburtstag)$/.test(w)) return "GEBURTSDATUM";
  if (/^(?:geburtsort|geburtsland)$/.test(w)) return "GEBURTSORT";
  if (/^tag\s+und\s+ort\s+der\s+geburt$/.test(w)) return "GEBURT";
  if (/^(?:stra(?:ß|ss)e.*|anschrift|hausnummer|hausnr\.?)$/.test(w)) return "ADRESSE";
  if (/^(?:wohnort|ort|postleitzahl|plz)$/.test(w)) return "ORT";
  if (/^(?:identifikationsnummer|steuer-?id|versicherungsnummer|personalnummer|pers\.-?nr\.?|konto(?:nummer)?|blz|iban)$/.test(w)) return "NUMMER";
  return null;
}
/** Lesefehler angleichen, bevor verglichen wird: rn→m, 0→o, 1/l/i→l, vv→w, ä→ae …, ß→ss (nur zum Vergleich, nie im Text). */
export function falten(w        )         {
  return w.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/rn/g, "m").replace(/vv/g, "w").replace(/0/g, "o").replace(/[1i|]/g, "l");
}
/** Getrennte und gesperrte Schreibung zusammenziehen: „Sand-⏎moor“ → „Sandmoor“, „S a n d m o o r“ → „Sandmoor“. */
export function zusammenziehen(text        )         {
  return text.replace(/(\p{L})-[ \t]*\n[ \t]*(\p{Ll})/gu, "$1$2").replace(/(?<![\p{L}\p{N}])\p{L}(?: \p{L}){3,}(?![\p{L}\p{N}])/gu, (m) => m.replace(/ /g, ""));
}
/** Amts- und Berufstitel nach „Herrn/Frau“ sind kein Name („Herrn Amtsrat“). */
const AMT_TITEL = /^(?:\p{Lu}\p{Ll}*(?:rat|rätin|meister|meisterin|inspektor|inspektorin|sekretär|sekretärin|direktor|direktorin)|Rechtsanwalt|Rechtsanwältin|Notar|Notarin|Pfarrer|Pfarrerin|Dr\.|Prof\.|Dres\.?|DR\.|PROF\.)$/u;

/** Ein Geburtsdatum liegt in der Vergangenheit („*01.01.2027 Änderung“ ist keins); zweistellige Jahre über dem heutigen = 19xx. */
function inVergangenheit(v        )          {
  const m = v.replace(/\s/g, "").match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/); if (!m) return true;
  const heute = new Date(); let j = Number(m[3]);
  if (m[3].length === 2) j += j > heute.getFullYear() % 100 ? 1900 : 2000;
  return new Date(j, Number(m[2]) - 1, Number(m[1])) <= heute;
}

function ibanPruefsumme(roh        )          {
  let s = roh.replace(/\s+/g, "").toUpperCase();
  // Lesefehler im Kontoteil (O statt 0, I/L statt 1) – 2.28.123 zweite Härtung
  if (!H2_AUS() && /^[A-Z]{2}\d{2}/.test(s)) s = s.slice(0, 4) + s.slice(4).replace(/O/g, "0").replace(/[IL]/g, "1");
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false;
  const z = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let r = 0; for (const c of z) r = (r * 10 + Number(c)) % 97;
  return r === 1;
}

const STRASSE_GROSS_RE = /(?<![\p{L}\p{N}])[A-ZÄÖÜ][A-ZÄÖÜß-]{2,}(?:STRASSE|STRAßE|STR\.|WEG|ALLEE|PLATZ|GASSE|RING|DAMM|UFER)\s?\d{1,4}\s?[a-zA-Z]?(?![\p{L}\p{N}])/gu;
/** Straße mit Zusatz statt Hausnummer („Lindenweg E1“, „Birkenstraße App. 4“, „Am Hang Whg. 2“). */
const STRASSE_ZUSATZ_RE = /(?<![\p{L}\p{N}])\p{Lu}[\p{Ll}ß-]*(?:straße|strasse|str\.|weg|allee|platz|gasse|ring|damm|ufer|chaussee)\s(?:[A-Z]\d{1,3}|(?:App|Whg|Wohnung|Haus)\.?\s?\d{1,3}[a-z]?)(?![\p{L}\p{N}])/gu;
const STRASSE_AM_RE = /(?<![\p{L}\p{N}])((?:Am|An der|An den|Im|In der|In den|Auf dem|Auf der|Zum|Zur|Hinter der|Hinter dem|Unter den|Vor dem)\s+\p{Lu}[\p{Ll}ß-]+\s(?:[1-9]\d{0,2})\s?[a-z]?)(?=\s*(?:,|\n|$|\d{5}\b))/gu;
/** 2.28.136 (HS5, Vorlage Workflow PDF Pro): Straße ohne Straßenwort auch mitten im Satz und mit bis zu drei Wörtern („Am Alten Markt 7 und …“,
 *  „In der Au 14b“). Kein Treffer, wenn ein Wort sagt, dass die Zahl etwas anderes zählt („In der Anlage 3“, „Im Mai 12“, „Zur Rechnung 12“).
 *  Gegenprobe-Schalter `__maske11Aus`: alter Stand für Straße, Kartennummer und Versichertennummer mit Leerzeichen. */
const M11_AUS = () => !!(globalThis                              ).__maske11Aus;
const STRASSE_SATZ_RE = /(?<![\p{L}\p{N}])(?:Am|An der|An den|An dem|Im|In der|In den|Auf dem|Auf der|Auf den|Zum|Zur|Hinter der|Hinter dem|Unter den|Vor dem|Bei der|Beim|Unterm|Überm)[ \t]+((?:\p{Lu}[\p{Ll}ß-]*[ \t]+){0,2}\p{Lu}[\p{Ll}ß-]+)[ \t]+[1-9]\d{0,2}(?:[ \t]?[a-z](?![\p{L}]))?(?![\p{L}\p{N}]|[.,]\d|[ \t]*(?:%|€|Euro|EUR|Uhr|Prozent|Tage|Wochen|Monate|Jahre)(?![\p{L}]))/gu;
const KEINE_STRASSE = new Set("anlage anlagen tabelle abbildung abb zeile spalte seite fassung klasse gruppe stufe woche kalenderwoche regel summe höhe jahr jahre monat monate tag tage quartal ziffer nummer nr punkt abschnitt absatz paragraf paragraph kapitel phase runde version folge etage stock reihe rang platz band heft ausgabe artikel position pos teil schritt fall alter umfang wert betrag jänner januar februar märz april mai juni juli august september oktober november dezember montag dienstag mittwoch donnerstag freitag samstag sonntag minute minuten stunde stunden prozent euro raum zimmer gleis halle tor bereich haus wohnung rechnung vertrag brief schreiben bescheid paket termin kurs saal bus linie zug tisch nächsten letzten ersten alter".split(" "));
const keineStrasse = (name        ) => name.split(/\s+/).some((w) => KEINE_STRASSE.has(w.toLocaleLowerCase("de")) || istFormwort(w) || /(?:nummer|datum|zeichen|seite|jahr|tag|woche)$/i.test(w));
/** Kartennummer: 16 Ziffern in Vierergruppen (oder am Stück) bzw. 15 als 4-6-5, nur mit stimmender Prüfziffer. */
const KARTE_RE = /(?<![\p{L}\p{N}.,/-])(?:\d{4}([ -]?)\d{4}\1\d{4}\1\d{4}|3[47]\d{2}([ -]?)\d{6}\2\d{5})(?![\p{L}\p{N}]|[.,]\d)/gu;
export function istKartenNr(roh        )          {
  const z = [...roh.replace(/\D/g, "")].reverse(); if (z.length < 15 || new Set(z).size < 2) return false;
  return z.reduce((n, c, i) => { let d = Number(c); if (i % 2) { d *= 2; if (d > 9) d -= 9; } return n + d; }, 0) % 10 === 0;
}
/** „(0171) 9876543“ (Vorwahl ab drei Ziffern, danach mindestens fünf – „(05) 12 Stück“ bleibt) und „01719876543“ (nur Handy-Vorwahlen 015–017). */
const TELEFON_KLAMMER_RE = /(?<![\p{L}\p{N}])\(0\d{2,4}\)[ \t]?\d{2,}(?:[ \t/-]?\d{2,})*(?<=\)[ \t]?(?:\d[ \t/-]?){4,}\d)(?![\p{L}\p{N}]|[.,]\d)/gu;
const HANDY_RE = /(?<![\p{L}\p{N}.,/-])01[5-7]\d{8,9}(?![\p{L}\p{N}]|[.,]\d)/gu;
/** Form einer deutschen IBAN (DE + 20 Ziffern, am Stück oder in Vierergruppen) – die Form allein reicht zum Verdecken. */
const IBAN_DE_FORM_RE = /(?<![\p{L}\p{N}])DE[ \t]?\d{2}(?:[ \t]?\d{4}){4}[ \t]?\d{2}(?!\d)/gu;
/** Versichertennummer in Dreiergruppen („A 123 456 780“) – die Schreibweise der Karte reicht, die Prüfziffer wird nicht verlangt. */
const KVNR_GRUPPEN_RE = /(?<![\p{L}\p{N}])[A-Z][ \t]?\d{3}[ \t]\d{3}[ \t]\d{3}(?![\p{L}\p{N}]|[.,]\d)/gu;

/** Feldwort und Wert in Formularen: „Name: Muster“, „01: Name\nMUSTER“, „Geburtsort\nBeispielstadt“, „Straße 05:\nAm Markt 5“.
 *  Der Wert steht hinter dem Feldwort in derselben Zeile (nach Doppelpunkt oder zwei Leerzeichen) oder allein in der nächsten Zeile.
 *  Feldnummern („01:“, „5.“) davor sind erlaubt. */
const FELDER                                     = [
  { re: /(?:Familien|Nach|Geburts|Vor)?name(?:n)?(?:,\s*Vorname(?:n)?)?|Vorname(?:n)?(?:,\s*(?:Familien|Nach)?name)?|Name\s+und\s+Vorname|Ehegatte|Ehegattin|Ehepartner(?:in)?|Kind|Arbeitnehmer(?:in)?|Versicherte[r]?|Kontoinhaber(?:in)?|Antragsteller(?:in)?|Versicherungsnehmer(?:in)?|Beitragszahler(?:in)?|Darlehensnehmer(?:in)?|Kreditnehmer(?:in)?|Erziehungsberechtigte[r]?|Steuerpflichtige[r]?|Pflegebedürftige[r]?|Hilfebedürftige[r]?|Leistungsberechtigte[r]?|Unterhaltsberechtigte[r]?|Betreute[r]?|Frühere[rn]?\s+Namen?|(?:Haus|Zahn|Fach)?(?:arzt|ärztin)|Behandelnde[rn]?\s+(?:Arzt|Ärztin)/iy, art: "NAME" },
  { re: /Tag\s+und\s+Ort\s+der\s+Geburt|Geburtsdatum\s+und\s+-?ort/iy, art: "GEBURT" },
  { re: /Geburtsort|Geburtsstadt|Geburtsland/iy, art: "GEBURTSORT" },
  { re: /Stra(?:ß|ss)e(?:\s*(?:,|und|u\.|\/)\s*Haus(?:nummer|nr\.?))?|Hausnummer|Hausnr\.?|Anschrift|Wohnanschrift|Wohnort|Wohnsitz|Adresse/iy, art: "ADRESSE" },
];
export function feldWerte(text        )                                       {
  const out                                       = [];
  const zeilen = text.split(/\n/);
  // Bescheinigungs-Layout ohne Feldwort („01: MUSTERMANN“, „05: Erika“, BZSt): ab zwei nummerierten Zeilen gelten Werte aus
  // Buchstaben (bis drei Wörter, ohne Ziffern) als Name – lieber ein Wort zu viel verdeckt als ein Name hinaus.
  const nummeriert = zeilen.map((z) => z.match(/^\s*0\d\s*:\s*(.+?)\s*$/)).filter(Boolean)                      ;
  // Beschriftungs-Layout: die meisten „0n:“-Zeilen tragen eine Beschriftung, der Wert steht darunter – dann sind sie keine Namen;
  // Werte unter bekannten Beschriftungen nach deren Art, unter fremden („Zuständige Finanzbehörden“) nichts.
  const istNr = (z                    ) => /^\s*0\d\s*:/.test(z || "");
  const mitWertDarunter = zeilen.filter((z, i) => istNr(z) && zeilen[i + 1]?.trim() && !istNr(zeilen[i + 1])).length;
  const beschriftungsLayout = !H2_AUS() && nummeriert.length >= 2 && mitWertDarunter * 2 >= nummeriert.length;
  if (beschriftungsLayout) zeilen.forEach((z, i) => {
    if (!istNr(z)) return; const n = zeilen[i + 1]; if (!n?.trim() || istNr(n) || istFeldwort(n)) return;
    const art = feldArt(z.replace(/^\s*0\d\s*:\s*/, "")); if (art) for (const e of feldEintraege(art, n.trim())) out.push(e);
  });
  if (nummeriert.length >= 2 && !beschriftungsLayout) for (const m of nummeriert) {
    const w = m[1].trim();
    if (/\d/.test(w) || w.split(/\s+/).length > 3 || !/^\p{Lu}/u.test(w) || FELDER.some((g) => { g.re.lastIndex = 0; return g.re.test(w); })) continue;
    if (!H2_AUS() && istFeldwort(w)) continue; // „02: Frühere Namen“, „03: Doktorgrad“ sind Beschriftungen
    if (w.split(/[\s,-]+/).some((x) => stelleWort(x) || istStopp(x)) || FIRMA_IN_ZEILE.test(w)) continue;
    out.push({ art: "NAME", wert: w.replace(/[,;]+$/, "") });
  }
  // Tabellenkopf: mehrere Beschriftungen untereinander, darunter die Werte der Reihe nach („Name⏎Vorname⏎Geburtsdatum⏎Sandmoor⏎Tore⏎12.03.1961“).
  const kopfZeilen = new Set        ();
  if (!H2_AUS()) for (let i = 0; i < zeilen.length; i++) {
    let k = i; while (k < zeilen.length && zeilen[k].trim() && istFeldwort(zeilen[k])) k++;
    if (k - i < 2) continue;
    const koepfe = zeilen.slice(i, k); const werte           = [];
    for (let j = k; j < zeilen.length && werte.length < koepfe.length; j++) { const w = zeilen[j].trim(); if (!w) continue; if (istFeldwort(w)) break; werte.push(w); }
    koepfe.forEach((kopf, n) => { const art = feldArt(kopf), w = werte[n]; if (!art || !w) return; for (const e of feldEintraege(art, w)) out.push(e); });
    for (let j = i; j < k; j++) kopfZeilen.add(j);
    i = k - 1;
  }
  for (let i = 0; i < zeilen.length; i++) {
    if (kopfZeilen.has(i)) continue;
    const roh = zeilen[i];
    // ein oder mehrere Felder je Zeile („Name: Muster  Vorname: Erika“)
    const abschnitte = roh.split(/\s{2,}|\t|;\s*|,\s+(?=[\p{L}.-]+\s*:)/u);
    for (let ai = 0; ai < abschnitte.length; ai++) {
      const teil = abschnitte[ai];
      const z = teil.replace(/^\s*(?:\d{1,2}[:.)](?!\d)\s*)?/, "");
      for (const f of FELDER) {
        f.re.lastIndex = 0;
        if (!f.re.test(z)) continue;
        const rest = z.slice(f.re.lastIndex).replace(/^\s*(?:\d{1,2}[:.)])?\s*/, "");
        let wert = "", schwach = false;
        if (/^[:]/.test(rest)) wert = rest.slice(1).trim();
        // „Name    Sandmoor“: steht hinter der Beschriftung in derselben Zeile noch etwas, ist das der Wert (nicht die Folgezeile)
        else if (!rest.trim() && !H3_AUS() && ai + 1 < abschnitte.length && abschnitte[ai + 1].trim()) { wert = abschnitte[ai + 1].trim(); ai++; }
        else if (!rest.trim()) { for (let j = i + 1; j < Math.min(zeilen.length, i + 3); j++) { const n = zeilen[j].replace(/^\s*(?:\d{1,2}[:.)](?!\d)\s*)?/, "").trim(); if (n) { if (!H6_AUS() && nurBeschriftung(n)) continue; if (!H2_AUS() && istFeldwort(zeilen[j])) break; wert = n; break; } } }
        // Feld ohne Doppelpunkt: „Name, Vorname Sandmoor, Tore“, „Arbeitnehmer Kalle Distelkamp“ – nur großgeschriebene Namenswörter
        else if (!H2_AUS() && f.art === "NAME" && (H3_AUS() ? /^\s+\p{Lu}[\p{L}'-]+(?:,?\s+\p{Lu}[\p{L}'-]+){0,2}\s*$/u : /^\s+\p{Lu}[\p{L}'-]+(?:,?\s+\p{Lu}[\p{L}'-]+){1,2}\s*$/u).test(z.slice(f.re.lastIndex))) { wert = rest.trim(); schwach = true; }
        // H2 (Runde 3): Beschriftung + EIN großes Wort ohne Doppelpunkt („Name Sandmoor“, „Kind Enno“, „Hausarzt Rabenhorst“) – wenn es kein
        // Feld-/Formwort ist und im Text nicht klein vorkommt
        else if (!H4_AUS() && f.art === "NAME" && /^\s+\p{Lu}\p{Ll}{2,}[\p{L}'-]*\s*$/u.test(z.slice(f.re.lastIndex)) && !istFeldwort(rest.trim()) && !istFormwort(rest.trim()) && !istStopp(rest.trim()) && !stelleWort(rest.trim()) && !new RegExp(`(?<![\\p{L}])${rest.trim().toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "u").test(text)) { wert = rest.trim(); schwach = true; }
        else if (!N124_AUS() && f.art === "GEBURTSORT" && /^\s+\p{Lu}\p{Ll}{2,}[\p{L}'-]*(?:[ ]\p{Lu}[\p{L}'-]+){0,2}\s*$/u.test(z.slice(f.re.lastIndex)) && !rest.trim().split(/\s+/).some((x) => istFeldwort(x) || istFormwort(x) || istStopp(x))) wert = rest.trim();
        else continue; // „Name des Arbeitgebers …“ – kein Feld mit Wert
        wert = wert.split(/\s{2,}|\t/)[0].replace(/[,;]+$/, "").trim();
        if (!wert || wert.length > 60 || !/\p{L}/u.test(wert) || FELDER.some((g) => { g.re.lastIndex = 0; return g.re.test(wert) && g.re.lastIndex >= wert.length - 1; })) break;
        if (f.art === "ADRESSE" && !/\d/.test(wert)) break;
        if (f.art !== "ADRESSE" && FIRMA_IN_ZEILE.test(wert)) break;
        // Namen und Orte beginnen groß; „wie oben“, „ja“, „siehe Anlage“ sind keine Werte
        if (!H2_AUS() && (f.art === "NAME" || f.art === "GEBURTSORT") && (!/^\p{Lu}/u.test(wert) || istStopp(wert.split(/[\s,]+/)[0]))) break;
        // Formwort/Hauptwort-Ausnahme nur im schwachen Zusammenhang (Feld ohne Doppelpunkt); mit Doppelpunkt/Folgezeile verdeckt das Feld immer (Runde 3 H1)
        if (!H3_AUS() && f.art === "NAME" && (istFeldwort(wert) || ((H4_AUS() || schwach) && wert.split(/[\s,]+/).filter(Boolean).some((x) => istFormwort(x) || alsHauptwort(text, x))))) break;
        if (!H2_AUS() && f.art === "GEBURT") { for (const e of feldEintraege("GEBURT", wert)) out.push(e); break; }
        out.push({ art: f.art, wert });
        break;
      }
    }
  }
  if (!N124_AUS()) for (const e of feldWerteInZeile(text)) if (!out.some((x) => x.art === e.art && x.wert === e.wert)) out.push(e);
  return out;
}

/** Formular als eine Zeile gelesen („Vorname Jorin Nachname Distelkamp Geburtsort Husum“): der Wert steht zwischen zwei Beschriftungen,
 *  hinter der letzten bis zum Zeilenende. Nur Zeilen mit mindestens zwei Beschriftungen; reine Beschriftungen geben keinen Wert. */
const ZEILENFELD_RE = /(?<![\p{L}/-])(?:(?:Familien|Nach|Geburts|Vor|Ruf)namen?|Geburts(?:ort|stadt|datum|tag|land)|Staatsangehörigkeit|Familienstand|Geschlecht|Religion|Beruf|Stra(?:ß|ss)e(?:\s*(?:,|und|u\.|\/)\s*Haus(?:nummer|nr\.?))?|Haus(?:nummer|nr\.?)|Anschrift|Adresse|PLZ(?:\s*[/,]\s*(?:Wohno|O)rt)?|Postleitzahl|Wohnort|Ort|Telefon(?:nummer)?|Tel\.|Mobil|E-?Mail(?:-Adresse)?|(?:Versicherungs|Versicherten|Kranken(?:versicherten)?|Renten(?:versicherungs)?|Sozialversicherungs|Steuer|Personal|Kunden|Mitglieds)(?:nummer|nr\.?)|Steuer-ID|IBAN|Datum|Unterschrift)(?![\p{L}])/giu;
function feldWerteInZeile(text        )                                       {
  const out                                       = [];
  for (const z of text.split("\n")) {
    const m = [...z.matchAll(ZEILENFELD_RE)].filter((x) => /^\p{Lu}/u.test(x[0]));
    if (m.length < 2) continue;
    m.forEach((x, n) => {
      const art = /namen?$/i.test(x[0]) ? "NAME" : /^Geburts(?:ort|stadt)$/i.test(x[0]) ? "GEBURTSORT" : ""; if (!art) return;
      const w = z.slice((x.index || 0) + x[0].length, m[n + 1]?.index ?? z.length).replace(/^[\s:]+|[\s,;.]+$/g, "");
      if (!/^\p{Lu}[\p{L}'-]+(?:,?[ -]\p{Lu}[\p{L}'-]+){0,3}$/u.test(w)) return;
      const worte = w.split(/[\s,]+/);
      if (worte.some((y) => istFeldwort(y) || istFormwort(y) || istStopp(y) || KEIN_NAMENSTEIL.has(y.toLowerCase()) || (art === "NAME" && (stelleWort(y) || alsHauptwort(text, y))))) return;
      out.push({ art, wert: w });
    });
  }
  return out;
}

/** Namen nach einer Anrede, die das Namensmuster nicht fängt: in GROSS („Herrn TORE SANDMOOR“, „für KALLE DISTELKAMP“ – nach „für“
 *  nur zwei Wörter und mehr) und in der Zeile nach „Herrn“/„Frau“ mit oder ohne Titel („Herrn Amtsrat⏎Wendhaus“). */
export function namenNachAnrede(text        )           {
  const out           = [];
  const NICHT = new Set("GMBH AG KG OHG UG EV DIE DER DAS UND FÜR VON MIT IHRE IHREN IHR SIE".split(" "));
  for (const m of text.matchAll(/(?<![\p{L}])(Herrn?|Frau|für)[ \t]+([A-ZÄÖÜ]{2,}(?:-[A-ZÄÖÜ]{2,})?(?:[ \t]+[A-ZÄÖÜ]{2,}(?:-[A-ZÄÖÜ]{2,})?){0,2})(?![\p{L}])/gu)) {
    const w = m[2].trim(), teile = w.split(/[ \t]+/);
    if ((m[1] === "für" && teile.length < 2) || teile.some((x) => NICHT.has(x) || KZ_NICHT.has(x)) || FIRMA_IN_ZEILE.test(w)) continue;
    if (!H3_AUS() && teile.some((x) => ((H4_AUS() || m[1] === "für") && istFormwort(x)) || x.length < 2)) continue; // „für MONAT MÄRZ“; nach Herrn/Frau verdeckt immer („Herrn TORE NEUHAUS“)
    out.push(w);
  }
  // Titel in GROSS („DR. MED. ENNO DISTELKAMP“)
  for (const m of text.matchAll(/(?<![\p{L}])(?:DR|PROF)\.(?:\s*(?:MED|DENT|JUR|RER|NAT|PHIL|ING|HABIL|H\.\s?C)\.)*\s+([A-ZÄÖÜ]{2,}(?:[ -][A-ZÄÖÜ]{2,}){0,2})(?![\p{L}])/gu)) out.push(m[1]);
  // „Dres. Distelkamp und Rabenhorst“ – jeder Name einzeln
  for (const m of text.matchAll(/(?<![\p{L}])Dres\.\s+([^\n]{3,90})/gu)) for (const t of m[1].split(/\s*,\s*|\s+und\s+|\s+u\.\s+|\s*&\s*/)) {
    const w = t.trim().replace(/^(?:med\.|dent\.)\s+/, "").replace(/[.;:].*$/, "").trim();
    if (/^\p{Lu}\p{Ll}+(?:[ -]\p{Lu}\p{Ll}+)?$/u.test(w) && !stelleWort(w) && !istStopp(w) && (H3_AUS() || !istFormwort(w))) out.push(w); else break;
  }
  // „Dipl.-Med. Wiebke Sandmoor“, „Zahnarztpraxis Rabenhorst“, „Apotheke Quittenbach“ – der Name, nicht Praxis/Apotheke
  if (!H3_AUS()) {
    for (const m of text.matchAll(/(?<![\p{L}])Dipl\.-?\s?(?:Med|Psych|Ing|Kfm|Päd)\.\s+(\p{Lu}\p{Ll}+(?:[ -]\p{Lu}\p{Ll}+){0,2})/gu)) out.push(m[1]);
    for (const m of text.matchAll(/(?<![\p{L}])(?:\p{L}*praxis|Apotheke|Kanzlei)\s+(\p{Lu}\p{Ll}{2,}(?:[ -]\p{Lu}\p{Ll}+)?)(?![\p{L}.])/gu)) { const w = m[1]; if (!istFormwort(w) && !stelleWort(w) && !istStopp(w) && !/^(?:Dr|Prof|am|im|an)$/i.test(w)) out.push(w); }
  }
  // „verheiratet mit Tjark Wolkenstein“, „Enno, geb. 1982“
  for (const m of text.matchAll(/(?:verheiratet|verh\.|geschieden|verwitwet)\s+mit\s+(\p{Lu}\p{Ll}+(?:[ -]\p{Lu}\p{Ll}+){0,2})/gu)) out.push(m[1]);
  // Runde 3 H1: „Erika Sandmoor, geb. Neuhaus“ – der Name VOR dem Geburtsnamen
  if (!H4_AUS()) for (const m of text.matchAll(/(?<![\p{L}])(\p{Lu}\p{Ll}+(?:[ -]\p{Lu}\p{Ll}+){1,2}),?[ \t]+geb\.[ \t]+\p{Lu}\p{Ll}/gu)) {
    const w = m[1]; if (!w.split(/[ -]/).some((x) => istFormwort(x) || HAUPTWORT_ENDE.test(x) || stelleWort(x) || istStopp(x))) out.push(w);
  }
  for (const m of text.matchAll(/(?<![\p{L}])(\p{Lu}\p{Ll}{2,}(?:[ -]\p{Lu}\p{Ll}+)?),?\s+geb\.\s+(?:am\s+)?\d/gu)) {
    const w = m[1]; if (!stelleWort(w) && !istStopp(w) && !KEIN_VORNAME.has(w.toLowerCase()) && !KEIN_NAMENSTEIL.has(w.toLowerCase())) out.push(w);
  }
  const zz = text.split("\n");
  zz.forEach((z, i) => {
    const m = z.match(/^\s*(?:Herrn?|Frau)(?:\s+(\S+(?:\s+\S+)?))?\s*$/u);
    if (!m || (m[1] && !m[1].split(/\s+/).every((x) => AMT_TITEL.test(x)))) return;
    const n = (zz.slice(i + 1).find((x) => x.trim()) || "").trim();
    if (/^\p{Lu}[\p{L}'-]+(?:[ \t]+\p{Lu}[\p{L}'-]+){0,2}$/u.test(n) && !FIRMA_IN_ZEILE.test(n) && !n.split(/\s+/).some((x) => istStopp(x) || stelleWort(x))) out.push(n);
  });
  return [...new Set(out)];
}

/** Einträge zu einem Wert unter einer Beschriftung (Art aus `feldArt`). „Tag und Ort der Geburt“: Datum und Ort getrennt. */
function feldEintraege(art        , wert        )                                       {
  const w = wert.replace(/[,;]+$/, "").trim();
  if (art === "GEBURT") {
    const d = w.match(/\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4}/)?.[0]; const ort = w.replace(d || "", "").replace(/^[\s,–-]+|[\s,]+$/g, "");
    return [...(d ? [{ art: "GEBURTSDATUM", wert: d }] : []), ...(ort && /^\p{Lu}/u.test(ort) && (H6_AUS() || !nurBeschriftung(ort)) ? [{ art: "GEBURTSORT", wert: ort }] : [])];
  }
  if (art === "NAME" || art === "GEBURTSORT" || art === "ORT") return /^\p{Lu}/u.test(w) && !istStopp(w.split(/[\s,]+/)[0]) && !FIRMA_IN_ZEILE.test(w) && (H6_AUS() || !nurBeschriftung(w)) ? [{ art, wert: w }] : [];
  if (art === "ADRESSE" || art === "NUMMER") return /\d/.test(w) ? [{ art, wert: w }] : [];
  if (art === "GEBURTSDATUM") return /\d/.test(w) ? [{ art, wert: w }] : [];
  return [];
}

/** „MUSTERMANN, Erika“ / „MUSTER-FRAU, Eva Maria“ am Zeilenanfang (Formulare, Bescheinigungen): Nachname in GROSS, Komma, Vorname. */
const GROSS_KOMMA_RE = /(?:^|\n)[ \t]*(?:\d{1,2}[:.)](?!\d)\s*)?([A-ZÄÖÜ]{3,}(?:-[A-ZÄÖÜ]{2,})?),[ \t]+(\p{Lu}[\p{Ll}]+(?:[ -]\p{Lu}[\p{Ll}]+)?)[ \t]*(?=\n|$|,)/gu;
const KEIN_VORNAME = new Set("den im am vom zum zur bis und der die das januar februar märz april mai juni juli august september oktober november dezember".split(" "));
export function namenGross(text        )           {
  const out           = [];
  for (const m of text.matchAll(GROSS_KOMMA_RE)) {
    const nach = m[1], vor = m[2];
    if (KEIN_VORNAME.has(vor.toLowerCase()) || KZ_NICHT.has(nach) || istStopp(vor) || stelleWort(vor) || stelleWort(nach)) continue;
    out.push(`${nach}, ${vor}`, nach, ...vor.split(/[ -]/));
  }
  // HS4 17.12. (Übersicht): „NACHNAME VORNAME“ in GROSS allein in der Zeile – unter einem Formularkopf („LOHNSTEUERKARTE 1988“), unter
  // „Herrn/Frau/An“ oder über der Anschrift. Überschriften wie „LETZTE MAHNUNG“ fallen über Formwort/Stelle/Stoppwort heraus.
  if (!H3_AUS()) {
    const zeilen = text.split("\n").map((z) => z.trim()).filter(Boolean);
    const KOPF = /(?:LOHNSTEUER|KARTE|BESCHEINIGUNG|AUSWEIS|NACHWEIS|BESCHEID|ABRECHNUNG|ANTRAG|ERKLÄRUNG|VERTRAG|MITGLIED|FORMULAR)/;
    for (const [i, z] of zeilen.entries()) {
      if (!/^[A-ZÄÖÜ]{3,}(?:-[A-ZÄÖÜ]{2,})?(?:\s+[A-ZÄÖÜ]{3,}(?:-[A-ZÄÖÜ]{2,})?){1,2}$/.test(z)) continue;
      const w = z.split(/\s+/);
      if (w.some((x) => istFormwort(x) || stelleWort(x) || KZ_NICHT.has(x) || istStopp(x) || KEIN_VORNAME.has(x.toLowerCase()) || istFeldwort(x))) continue;
      const vor = zeilen[i - 1] || "", nach = zeilen[i + 1] || "";
      const passt = (KOPF.test(vor) && vor === vor.toUpperCase()) || /^(?:Herrn?|Frau|An:?)$/i.test(vor) || /^\d{5}\s+\p{Lu}/u.test(nach) || /\p{L}[\p{L}.-]*\s?\d{1,4}\s?[a-z]?$/u.test(nach);
      if (passt) out.push(z, ...w);
    }
  }
  return [...new Set(out)];
}

/** Lesefehler-Nähe: Wörter im Text, die sich von einem bekannten Namensteil (ab 6 Buchstaben) um höchstens einen Buchstaben
 *  unterscheiden („Mustermarn“ zu „Mustermann“) – gleicher Anfangsbuchstabe, ohne Groß-/Kleinschreibung. */
function eins(a        , b        )          {
  if (a === b) return true;
  // zwei vertauschte Nachbarbuchstaben („Wendhuas“) zählen wie ein Fehler
  if (a.length === b.length) { const d = [...a].map((c, i) => c !== b[i] ? i : -1).filter((i) => i >= 0); if (d.length === 2 && d[1] === d[0] + 1 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]]) return true; }
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, f = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++f > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return f + (a.length - i) + (b.length - j) <= 1;
}
export function namenNah(text        , teile          )           {
  const h2 = !H2_AUS(); const norm = (x        ) => h2 ? falten(x) : x.toLowerCase();
  const bekannt = [...new Set(teile.map(norm).filter((t) => t.length >= (h2 ? 5 : 6)))];
  if (!bekannt.length) return [];
  const out = new Set        ();
  // mit Faltung auch Wörter mit Ziffern-Lesefehlern („SANDM00R“)
  for (const m of text.matchAll(h2 ? /(?<![\p{L}\p{N}⟦])[\p{L}0-9|]{5,}(?![\p{L}\p{N}])(?![^⟦⟧]*⟧)/gu : /(?<![\p{L}\p{N}⟦])\p{L}{5,}(?![\p{L}\p{N}])(?![^⟦⟧]*⟧)/gu)) {
    const w = m[0], k = norm(w);
    if (h2 && !/\p{L}/u.test(w)) continue;
    if (!H3_AUS()) {
      // nur großgeschriebene Wörter; Genitiv-s zählt mit („BRINKHOLMS“, „Sandmoors“)
      const ohneS = w.replace(/['’]?[sS]$/u, "");
      if (/^\p{Lu}/u.test(w) && teile.some((t) => t.length >= 5 && ((t.toLowerCase() !== w.toLowerCase() && ocrGleich(t, w)) || (ohneS !== w && ocrGleich(t, ohneS))))) out.add(w);
      continue;
    }
    if (bekannt.some((b) => b !== w.toLowerCase() && b[0] === k[0] && eins(b, k))) out.add(w);
  }
  return [...out];
}

/** Wächter aus der Akte: Namensteile (ab 4 Buchstaben) und Straßen der Personen dürfen nach dem Verdecken nirgends mehr stehen –
 *  ganze Werte (mit Leerzeichen/Ziffern) ohne Rücksicht auf Groß-/Kleinschreibung, einzelne Namenswörter nur großgeschrieben und nach
 *  Angleichen der Lesefehler. Steht einer noch da, ist das ein Leck und nichts geht hinaus. */
/** Ein einzelnes Wort, das auch ein gewöhnliches Wort ist: Formwort, Hauptwort-Endung, steht im Text mit Artikel oder klein. */
function allerweltsName(text        , v        )          {
  if (!v || /\s/.test(v) || !/^\p{Lu}/u.test(v) || /^⟦/.test(v)) return false;
  const e = v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // N2 (Runde 4): „kommt klein vor“ nur als ganzes Wort im Satz – nicht in Mail-Adresse, Dateiname, Webadresse („ilka.wolkenstein(at)…“)
  const klein = H6_AUS() ? new RegExp(`(?<![\\p{L}])${e.toLowerCase()}(?![\\p{L}])`, "u") : new RegExp(`(?<![\\p{L}\\p{N}_/@-]|[\\p{L}\\p{N}]\\.)${e.toLowerCase()}(?![\\p{L}\\p{N}_/@-]|\\.[\\p{L}\\p{N}]|\\(at\\))`, "u");
  // F1 (Runde 7): „steht mit Artikel im Text“ zählt nicht, wenn eine Zeile dieser Unterlage das Wort als Namen führt („Herrn Sandmoor ⏎ Der
  // Sandmoor aus dem dritten Stock“) – außer es steht auf der festen Alltagsliste
  const mitArtikel = alsHauptwort(text, v) && (H8_AUS() || alltagsFest(v) || !text.split("\n").some((z) => nameInZeile(z, v)));
  return istFormwort(v) || HAUPTWORT_ENDE.test(v) || mitArtikel || klein.test(text)
    // M6 (HS4 17.12.): vor einer Jahreszahl („Sommer 2026“) oder am Satzanfang vor einem kleinen Wort („Kurz gesagt“, „Lange dauert es“)
    || (!H5_AUS() && alltagsName(v) && new RegExp(`(?<![\\p{L}\\p{N}])${e}\\s+(?:19|20)\\d{2}(?!\\d)|(?:^|[.!?:]\\s+|\\n\\s*)${e}\\s+\\p{Ll}`, "u").test(text));
}
/** Nur dort ersetzen, wo das Wort als Name steht: genau so geschrieben (auch in GROSS), ganzes Wort, nicht im Platzhalter, ohne Artikel davor. */
/** Runde 6 (HS4): Ausnahmen für Namen aus ANDEREN Unterlagen/dem Profil nur noch für die vier Jahreszeiten (nach Artikel, vor Jahreszahl) und
 *  feste Fügungen („Kurz gesagt“, „Lange Zeit“, „Groß und Klein“ …); für Namen aus DIESER Unterlage bleibt die Artikel-Ausnahme, außer das
 *  Wort steht in derselben Zeile nach Herr/Frau/Familie oder in einem Namensfeld mit Doppelpunkt. */
const JAHRESZEIT = /^(?:Sommer|Winter|Frühling|Herbst)$/;
const FUEGUNG                         = {
  kurz: /^\s+(?:gesagt|vor|nach|darauf|zuvor|danach|und\s+(?:gut|bündig))(?![\p{L}])/u, lange: /^\s+(?:Zeit|haben|hatte|hatten|her|Wartezeit\p{L}*|nicht)(?![\p{L}])/u,
  klein: /^\s+(?:gedruckt|geschrieben)(?![\p{L}])/u, stark: /^\s+(?:gestiegen|gesunken|erhöht|beschädigt|verschmutzt)(?![\p{L}])/u, groß: /^\s+und\s+[Kk]lein(?![\p{L}])/u,
};
const fuegung = (v        , vor        , nach        ) => !!FUEGUNG[v.toLowerCase()]?.test(nach) || (/^klein$/i.test(v) && /(?:^|[^\p{L}])Groß\s+und\s+$/u.test(vor));
const ARTIKEL_DAVOR = new RegExp(`(?:^|[^\\p{L}])(?:${ARTIKEL_VOR}|${ARTIKEL_GROSS})\\s+$`, "u");
/** Steht das Wort in DERSELBEN Zeile nach Herr/Frau/Familie oder in einem Namensfeld mit Doppelpunkt? */
const nameInZeile = (zeile        , v        ) => new RegExp(`(?:Herrn?|Frau|Familie|(?:Familien|Nach|Vor|Geburts)?[Nn]ame[^:\\n]{0,20}:)\\s*(?:\\p{Lu}[\\p{Ll}.]+\\s+){0,2}${v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "u").test(zeile);
function ortsErsetzen(text        , v        , tok        , ausAnderen = true)         {
  const e = (x        ) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const formen = [...new Set([v, v.toUpperCase()])].map(e).join("|");
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${formen})(?:s(?=[\\s.,;:!?)]|$))?(?![\\p{L}\\p{N}])(?![^⟦⟧]*⟧)`, "gu");
  if (H7B_AUS()) { // Gegenprobe: Stand 97d399f
    const ausnahmen = H6_AUS() || (ausAnderen && alltagsName(v) && !alsNameImText(text, v));
    return text.replace(re, (m, i        , s0        ) => {
      const vor = s0.slice(0, i), nach = s0.slice(i + m.length);
      if (ausnahmen && ARTIKEL_DAVOR.test(vor)) return m;
      if (!H5_AUS() && ausnahmen && alltagsName(v) && (/^\s+(?:19|20)\d{2}(?!\d)/.test(nach) || (/^\s+\p{Ll}/u.test(nach) && /(?:^|[.!?:]\s+|\n\s*)$/u.test(vor)))) return m;
      return tok;
    });
  }
  return text.replace(re, (m, i        , s0        ) => {
    const vor = s0.slice(0, i), nach = s0.slice(i + m.length);
    const zeile = s0.slice(s0.lastIndexOf("\n", i - 1) + 1, (s0.indexOf("\n", i) + 1 || s0.length + 1) - 1);
    if (ausAnderen) {
      if (JAHRESZEIT.test(v) && (ARTIKEL_DAVOR.test(vor) || /^\s+(?:19|20)\d{2}(?!\d)/.test(nach)) && !nameInZeile(zeile, v)) return m;
      if (fuegung(v, vor, nach)) return m;
      return tok;
    }
    // aus DIESER Unterlage: nach Artikel ein Sachwort („Die Steuerklasse wurde geändert“) – außer in derselben Zeile steht es als Name
    if (ARTIKEL_DAVOR.test(vor) && !nameInZeile(zeile, v)) return m;
    return tok;
  });
}
/** Feste Begriffe, die einen häufigen Nachnamen enthalten, aber kein Name sind (HS4/Klaus 17.12.2026: „Frau Müller“ verdecken,
 *  den Wein „Müller-Thurgau“ nicht). Nur diese Liste – sonst gilt: im Zweifel verdecken („Müller-Lüdenscheidt“ wird zu „⟦NAME-1⟧-Lüdenscheidt“). */
const FESTE_BEGRIFFE = ["Müller-Thurgau", "Müller-Milch", "Weber-Grill", "Fischer-Dübel", "Meyer-Werft"];
const FEST_RE = new RegExp(`(?<![\\p{L}\\p{N}-])(?:${FESTE_BEGRIFFE.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\p{L}\\p{N}-])`, "gu");
const festeAus = () => !!(globalThis                                    ).__festeBegriffeAus;
/** Für Leck-Prüfungen: feste Begriffe zählen nicht als Name. */
const ohneFeste = (text        ) => (festeAus() ? text : text.replace(FEST_RE, "⟦FEST⟧"));
/** Vor dem Verdecken: feste Begriffe durch Merker ersetzen, danach zurück. */
function festeSchuetzen(text        )                                                   {
  if (festeAus()) return { text, zurueck: (t) => t };
  const liste           = [];
  const neu = text.replace(FEST_RE, (m) => { liste.push(m); return `⟦FEST-${liste.length}⟧`; });
  return { text: neu, zurueck: (t) => (liste.length ? t.replace(/⟦FEST-(\d+)⟧/g, (m, n) => liste[Number(n) - 1] ?? m) : t) };
}

export function leckAusProfil(text        , profil             )                {
  text = ohnePlatzhalter(ohneFeste(text));
  const nie = new Set([...(profil.nieVerdecken || []), ...profil.stellen].map((w) => w.trim().toLowerCase()));
  const werte = new Set        ();
  for (const v of [...profil.personen, ...(profil.zusatz || [])]) {
    const w = v.trim(); if (w.length < 4 || nie.has(w.toLowerCase())) continue;
    werte.add(w);
    if (!/[@\d]/.test(w)) for (const t of w.split(/[\s,-]+/)) if (t.length >= 4 && /^\p{Lu}/u.test(t) && !istStopp(t) && !KEIN_NAMENSTEIL.has(t.toLowerCase()) && !nie.has(t.toLowerCase())) werte.add(t);
  }
  if (!H2_AUS()) {
    // 2.28.123 zweite Härtung: ein einzelnes Namenswort zählt nur großgeschrieben („Anliegen ernst“ ist kein Leck zu „Ernst Lange“);
    // vor dem Vergleich Lesefehler angleichen und getrennte/gesperrte Schreibung zusammenziehen.
    const t = zusammenziehen(text).replace(/⟦[^⟧]*⟧/g, " ");
    // 2.28.123 Runde 3: nur das Genitiv-s abschneiden („Kleines“ ist nicht „Klein“); mit Artikel davor ist es ein Hauptwort („Der Bauer“)
    const woerter = H3_AUS()
      ? [...t.matchAll(/(?<![\p{L}\p{N}])[\p{Lu}][\p{L}0-9|'’-]*(?![\p{L}\p{N}])/gu)].map((m) => m[0].replace(/(?:['’]s|s|es|n)$/u, (e, o, all) => all.length - e.length >= 4 ? "" : e))
      : [...t.matchAll(/(?<![\p{L}\p{N}])[\p{Lu}][\p{L}0-9|'’-]*(?![\p{L}\p{N}])/gu)].filter((m) => !/(?:^|[^\p{L}])(?:der|die|das|den|dem|des|ein|eine|einen|einem|einer|eines|kein|keine|im|am|vom|zum|zur|beim|ins)\s+$/iu.test(t.slice(Math.max(0, (m.index || 0) - 12), m.index || 0))).flatMap((m) => [m[0], m[0].replace(/['’]?s$/u, "")]);
    const gefaltet = new Set(woerter.map(falten));
    for (const w of werte) {
      if (/\s|\d|@/.test(w)) {
        // N3 (Runde 4): ganze Namen, Anschriften, Nummern in jeder Schreibung („tore sandmoor“, „DEICHWEG 12“, „vs-2024-ab1234“), ganze Namen auch mit . _ -
        const re = H6_AUS() ? new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+")}(?![\\p{L}\\p{N}])(?![^⟦⟧]*⟧)`, "u")
          : new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, /\d/.test(w) ? "\\s+" : "[\\s._-]+")}(?![\\p{L}\\p{N}])(?![^⟦⟧]*⟧)`, "iu");
        if (re.test(text)) return w;
      } else if (gefaltet.has(falten(w))) return w;
    }
    return null;
  }
  for (const w of werte) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+")}(?:s|es|n|['’]s)?(?![\\p{L}\\p{N}])(?![^⟦⟧]*⟧)`, "iu");
    if (re.test(text)) return w;
  }
  return null;
}

/** Nummern und Angaben, die Modul 25 nicht kennt – nur mit stimmender Prüfziffer oder mit Feldwort davor. */
export function maskeFunde(text        )         {
  const out         = [];
  const nimm = (re        , type        , pruef                         , gruppe = 0) => {
    for (const m of text.matchAll(re)) { const v = (m[gruppe] || "").trim(); if (v && (!pruef || pruef(v))) out.push({ type, value: v }); }
  };
  nimm(/(?<![\d])[1-9]\d(?:[ /]?\d{3}){3}(?![\d])/g, "STEUERID", istSteuerId);
  // 2.28.123 (DO, Klaus' KI-Fund 17.12.: „Identifikationsnummer 12 345 678 901“ auf einer erfundenen Lohnsteuerbescheinigung blieb
  // stehen – die Prüfziffer stimmte nicht): mit Feldwort davor gilt jede 11-stellige Nummer als Steuer-ID (Lesefehler, Probe-Daten).
  if (!(globalThis                                    ).__maskeSteuerIdAlt)
    nimm(/(?:Steuer-?\s?Id(?:entifikations(?:nummer|nr\.?))?|steuerliche[nr]?\s+Identifikationsnummer|Identifikations-?(?:nummer|nr\.?)|\bIdNr\.?|\bID-Nr\.?|\bTIN)\s*[:.]?\s*([1-9]\d(?:[ /.]?\d{3}){3})(?![\d])/gi, "STEUERID", undefined, 1);
  // DO 17.12.2026: Aktenzeichen/Geschäftszeichen/Ihr Zeichen nach dem Feldwort GANZ als ⟦AKTENZEICHEN-n⟧ (gleicher Wert = gleicher Platzhalter,
  // für das Ausschlussverfahren); bisher blieb „Az.: 3 C 1234/25“ lesbar oder nur ein Teil wurde verdeckt. Nur mit Ziffer.
  if (!H5_AUS()) {
    // HS4 A1: nur das Zeichen selbst – Teile mit Ziffer, Schrägstrich, Bindestrich oder kurze Großbuchstaben-Gruppen („3 C 1234/25“, „II-4 512/2026“,
    // „KD 2024 118833“); Ende am ersten gewöhnlichen Wort, Komma, Gedankenstrich, Doppelpunkt oder zwei Leerzeichen; direkt nach dem Feldwort
    // oder in der Folgezeile. Termin, Frist und Betrag dahinter bleiben lesbar.
    const MIT_ZIFFER = "[A-Za-zÄÖÜäöü0-9./-]*\\d[A-Za-z0-9ÄÖÜäöü./-]*";
    const KERN = `(?:${MIT_ZIFFER}|(?:[A-ZÄÖÜ]{1,3}|[A-ZÄÖÜ][a-zäöü])(?=[ \\t]+${MIT_ZIFFER}))(?![\\p{L}\\p{N}])`;
    // Runde 5: ein Datum gehört nur als SPÄTERER Teil nicht dazu und nur vor Leerzeichen/Zeilenende („Az.: 12.03.26-4471“ ist ganz das Zeichen);
    // eine Uhrzeit („10:30 Uhr“) nie
    const TEIL = H7_AUS() ? `(?!\\d{1,2}\\.\\d{1,2}\\.(?:\\d{4}|\\d{2})(?![\\d.]))${KERN}` : `(?!\\d{1,2}\\.\\d{1,2}\\.(?:\\d{4}|\\d{2})(?=[ \\t]|\\n|$))(?!\\d{1,2}:\\d{2})${KERN}`;
    const TEIL0 = H7_AUS() ? TEIL : `(?!\\d{1,2}:\\d{2})${KERN}`;
    const FELD = "(?:Aktenzeichen|(?<![\\p{L}])(?:Az|AZ|Gz)\\.?|Geschäftszeichen|Gesch\\.-?\\s?(?:Z|Zeichen)\\.?|(?:Ihr|Ihre|Unser|Unsere|Mein)\\s+Zeichen|Kassenzeichen)";
    for (const m of text.matchAll(new RegExp(`${FELD}[ \\t]*[:.]?(?:[ \\t]*|[ \\t]*\\n[ \\t]*)(${TEIL0}(?:[ \\t]${TEIL})*)`, "gu"))) {
      const v = m[1].replace(/[.:]+$/, "").trim();
      if (/\d/.test(v) && v.length <= 40) out.push({ type: "AKTENZEICHEN", value: v });
    }
  }
  nimm(/\b[A-Z]\d{9}\b/g, "KVNR", istKvnr);
  if (!M11_AUS()) {
    nimm(KVNR_GRUPPEN_RE, "KVNR");
    nimm(KARTE_RE, "KARTE", istKartenNr);
    // Datei-Organizer 22.12.2026: Vorwahl in Klammern oder Handynummer am Stück ohne Feldwort; deutsche IBAN mit Lesefehler (Prüfziffer passt nicht)
    nimm(TELEFON_KLAMMER_RE, "TELEFON");
    nimm(HANDY_RE, "TELEFON");
    nimm(IBAN_DE_FORM_RE, "IBAN");
    for (const m of text.matchAll(STRASSE_SATZ_RE)) if (!keineStrasse(m[1])) out.push({ type: "ADRESSE", value: m[0].trim() });
  }
  nimm(/\b\d{2}\s?\d{6}\s?[A-Z]\s?\d{3}\b/g, "RVNR", istRvnr);
  nimm(/(?:Ausweis|Personalausweis|Reisepass|Pass|Dokumentennummer)[^\n\dA-Z]{0,25}([CFGHJKLMNPRTVWXYZ0-9]{9}\d)\b/g, "AUSWEIS", istAusweisNr, 1);
  nimm(/\bDE\s?\d{3}\s?\d{3}\s?\d{3}\b/g, "USTID");
  nimm(/(?:geb\.(?:\s*am)?|geboren(?: am)?|Geburtsdatum|Geburtstag|Geb\.-?\s?(?:Datum|Dat\.)|Geb\.\s?dat\.?)\s*:?\s*(\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4})/gi, "GEBURTSDATUM", undefined, 1);
  if (!H2_AUS()) {
    nimm(/(?:geb\.(?:\s*am)?|geboren(?: am)?|Geburtsdatum|Geburtstag)\s*:?\s*(\d{1,2}\.\s?(?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s\d{4})/gi, "GEBURTSDATUM", undefined, 1);
    nimm(/(?:Geb\.?\s?-?Dat(?:um|\.)?|Geburtsdatum)\s*:?\s*(\d{6}(?:\d{2})?)(?!\d)/gi, "GEBURTSDATUM", undefined, 1);
    nimm(/(?<![\p{L}\p{N}*])\*\s?(\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4})/gu, "GEBURTSDATUM", H3_AUS() ? undefined : inVergangenheit, 1);
    // Geburtsname „geb. Distelkamp“ (nicht „geb. am“, „geb. in“)
    nimm(/\bgeb\.\s+(?!am\b|in\b)(\p{Lu}[\p{Ll}]+(?:-\p{Lu}[\p{Ll}]+)?)(?![\p{L}])/gu, "NAME", H3_AUS() ? undefined : (v) => !istFormwort(v) && !stelleWort(v), 1);
    // Runde 3 H1: nach einem Namen, Komma oder am Zeilenanfang ist „geb.“ der Geburtsname – dann verdeckt es immer („Erika Muster, geb. Neuhaus“);
    // „Zinsbindung geb. Sollzins“ (gebunden) nicht
    if (!H4_AUS()) nimm(/(?:(?:^|\n)[ \t]*|,[ \t]*|(?<![\p{L}])\p{Lu}\p{Ll}+(?<!ung|heit|keit|schaft)[ \t]+)geb\.\s+(?!am\b|in\b)(\p{Lu}[\p{Ll}]+(?:-\p{Lu}[\p{Ll}]+)?)(?![\p{L}])/gu, "NAME", (v) => !stelleWort(v), 1);
  }
  // Telefonnummer nach Stichwort, auch am Satzende („Telefon 0170 1234567.“ – Lücke vom 14.11.2026, Modul 25 übersah sie vor dem Punkt).
  nimm(/(?:Telefon(?:nummer)?|Tel\.|Mobil(?:nummer)?|Handy(?:nummer)?|Fax|Rufnummer)\s*:?\s*(\(?\+?\d[\d ()/-]{5,18}\d)/gi, "TELEFON", (v) => v.replace(/\D/g, "").length >= 7, 1);
  // Rufnummer ohne Stichwort direkt vor dem Satzende („Rückruf 0170 1234567.“ – Lücke vom 01.12.2026, gefunden an einer Mail:
  // Modul 25 übersieht sie vor dem Punkt). Nur was wie eine Rufnummer beginnt (0… oder +Ländervorwahl) und mindestens neun
  // Ziffern hat; nicht mitten in einer längeren Zahlengruppe (IBAN, Aktenzeichen).
  nimm(/(?<![\d,/-] ?)(?<![\d.])((?:\+\d{2}|0)[\d ()/-]{6,18}\d)(?=[.!?](?:\s|$))/g, "TELEFON", (v) => v.replace(/\D/g, "").length >= 9, 1);
  nimm(/(?:Kunden|Vertrags|Versicherungs|Mitglieds|Policen|Zähler|Personal|Akten|Steuer)[-\s]?(?:nummer|nr\.?|schein-?nr\.?)\s*:?\s*([A-Z0-9][A-Z0-9 ./-]{3,24}[A-Z0-9])/gi, "NUMMER", (v) => /\d/.test(v), 1);
  // Kurzformen „Pers.-Nr. 00417“, „Kd.-Nr.“, „Mitgl.-Nr.“ (A2: vorher nur zufällig über das alte PLZ-Muster „00417 Abt“ verdeckt)
  nimm(/(?<![\p{L}])(?:Pers|Kd|Mitgl|Vers|Vertr)\.?-?\s?Nr\.?\s*:?\s*([A-Z0-9][A-Z0-9./-]{2,24})(?![A-Za-z0-9])/giu, "NUMMER", (v) => /\d/.test(v), 1);
  // ── 2.28.123 Härtung (HS4/DO, Lecks aus einem echten Organizer-Auftrag; Proben nur mit erfundenen Angaben) ──
  if (!HAERTUNG_AUS()) {
    // Konto und Bankleitzahl (alte Überweisungen, Lohnabrechnungen) – immer mit Feldwort.
    nimm(/(?:Konto(?:-?\s?(?:nummer|nr\.?))?|Kto\.?(?:-?\s?nr\.?)?)\s*[:.]?\s*(\d(?:[ .]?\d){4,11})(?![\d])/gi, "KONTO", undefined, 1);
    if (!H2_AUS()) {
      nimm(/Bankverbindung\s*[:.]?\s*(\d(?:[ .]?\d){4,11})(?![\d])/gi, "KONTO", undefined, 1);
      // Tabellenzeile „BLZ Konto“ (ohne Ziffern), Werte in der nächsten Zeile
      const zz = text.split("\n");
      zz.forEach((z, i) => { if (/\b(?:BLZ|Bankleitzahl)\b/i.test(z) && /\bKonto/i.test(z) && !/\d/.test(z)) { const n = (zz.slice(i + 1).find((x) => x.trim()) || "").trim(); for (const m of n.matchAll(/\d(?:[ .]?\d){4,}/g)) out.push({ type: "KONTO", value: m[0] }); } });
    }
    nimm(/(?:BLZ|Bankleitzahl)\s*[:.]?\s*(\d{3}[ .]?\d{3}[ .]?\d{2})(?![\d])/gi, "BLZ", undefined, 1);
    // IBAN auch mit Leerzeichen/Lesefehlern: mit „IBAN“ davor immer, sonst nur mit stimmender Prüfsumme.
    nimm(/IBAN\s*[:.]?\s*([A-Z]{2}\s?\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,3})?)/gi, "IBAN", undefined, 1);
    nimm(/(?<![A-Z0-9])([A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,3})?)(?![A-Z0-9])/g, "IBAN", ibanPruefsumme, 1);
    // Geburtsort: „geboren (am …) in Kiel“, „geb. in Kiel“, „Geburtsort: Kiel“ (auch in der nächsten Zeile, siehe Felder).
    nimm(/(?:geboren|geb\.)(?:\s+(?:am\s+)?(?:\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4}|\d{1,2}\.\s?(?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s\d{4}))?\s+in\s+(\p{Lu}[\p{L}.-]+(?:[ -]\p{Lu}[\p{L}.-]+){0,2})/gu, "GEBURTSORT", undefined, 1);
    nimm(/(?:geb\.(?:\s*am)?|geboren(?: am)?|Geburtsdatum|Geburtstag|Geb\.-?\s?(?:Datum|Dat\.))\s*:?\s*\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4}[ \t]*[,/]?[ \t]*(\p{Lu}[\p{L}.-]{2,}(?:[ -]\p{Lu}[\p{L}.-]+){0,2})(?=[ \t]*(?:[,;\n]|$))/gu, "GEBURTSORT", (v) => !/^(?:in|am|und|Kiel,)$/i.test(v) && !keinOrt(v), 1);
    // Renten-/Sozialversicherungsnummer mit Feldwort, auch mit nicht stimmender Prüfziffer; dahinter oft Geburtsdatum und -ort
    // („Versicherungsnummer 00 120368 M 000 08.11.68 Beispielhausen“, Lohnabrechnung).
    for (const m of text.matchAll(H2_AUS() ? /(?:Renten)?(?:Sozial)?versicherungs-?(?:nummer|nr\.?)|\bRV-?Nr\.?|\bSV-?(?:Nr\.?|Nummer)/giu : /(?:Renten)?(?:Sozial)?versicherungs-?(?:nummer|nr\.?)|\bRV-?Nr\.?|\bSV-?(?:Nr\.?|Nummer)|\bVers\.?-?\s?Nr\.?/giu)) {
      const rest = text.slice((m.index || 0) + m[0].length);
      const r = rest.match(/^\s*[:.]?\s*(\d{2}\s?\d{6}\s?[A-Z]\s?\d{3})(?:[ \t]+(\d{1,2}\.\d{1,2}\.\d{2,4}))?(?:[ \t]+(\p{Lu}[\p{L}-]{2,}(?:[ -]\p{Lu}[\p{L}-]+)?))?/u);
      if (!r) continue;
      out.push({ type: "RVNR", value: r[1] });
      if (r[2]) out.push({ type: "GEBURTSDATUM", value: r[2] });
      // Runde 5: Geburtsort hinter der Nummer nur MIT Datum dazwischen, nie ein Form-/Feldwort, nie vor „:“ oder einer Zahl
      if (r[3] && (H7_AUS() || (r[2] && !keinOrt(r[3]) && !/^[ \t]*(?::|\d)/.test(rest.slice((r.index || 0) + r[0].length))))) out.push({ type: "GEBURTSORT", value: r[3] });
    }
    for (const f of feldWerte(text)) if (f.art !== "NAME") out.push({ type: f.art, value: f.wert });
    // Straßen in GROSS („HAUPTSTR. 12“, „LINDENSTRASSE 3“) und ohne Straßenwort („Am Markt 5“, „Im Winkel 3a“) – nur mit Hausnummer.
    for (const m of text.matchAll(STRASSE_GROSS_RE)) out.push({ type: "ADRESSE", value: m[0].trim() });
    for (const m of text.matchAll(STRASSE_ZUSATZ_RE)) out.push({ type: "ADRESSE", value: m[0].trim() });
    for (const m of text.matchAll(STRASSE_AM_RE)) if (M11_AUS() || !keineStrasse(m[1].replace(/^(?:Am|An der|An den|Im|In der|In den|Auf dem|Auf der|Zum|Zur|Hinter der|Hinter dem|Unter den|Vor dem)\s+|\s+\d.*$/gu, ""))) out.push({ type: "ADRESSE", value: m[1].trim() });
    // Anschriftblock: Zeile mit Hausnummer direkt über der Zeile „PLZ Ort“ = Straße, auch ohne Straßenwort („Lerchenstieg 14⏎24999 Beispielhausen“).
    if (!H2_AUS()) { const zz = text.split("\n"); zz.forEach((z, i) => {
      const n = zz.slice(i + 1).find((x) => x.trim()) || "";
      if (/^\s*\p{Lu}[\p{L}ß.'-]+(?:[ -]\p{L}[\p{L}ß.'-]+){0,3}\s+\d{1,4}\s?[a-zA-Z]?\s*$/u.test(z) && (/^\s*(?:D-)?\d{5}\s+\p{Lu}/u.test(n) || (!H5_AUS() && /^\s*(?:D-)?\d{5}\s*$/.test(n))) && !FIRMA_IN_ZEILE.test(z) && !/Postfach/i.test(z)) out.push({ type: "ADRESSE", value: z.trim() });
    }); }
    // Runde 5 (N4): steht DAVOR eine Anschrift (Straße/⟦ADRESSE⟧ in derselben Zeile oder darüber, „wohnhaft (in)“), ist PLZ + Ort ein Ort –
    // egal, welches Wort folgt („…, Deichweg 3, 24999 Beispielhausen wegen Forderung“, „z. Hd.“, „geb.“)
    if (!H7_AUS()) {
      const ORTW = H7B_AUS() ? "[A-ZÄÖÜ][a-zäöüß]+(?:-[A-ZÄÖÜ][a-zäöüß]+)*(?:[ \\t](?:(?:am|an der|bei|im|ob der)[ \\t])?[A-ZÄÖÜ][a-zäöüß]+(?:-[A-ZÄÖÜ][a-zäöüß]+)*){0,2}"
        : "[A-ZÄÖÜ][a-zäöüß]+(?:-[A-ZÄÖÜ][a-zäöüß]+)*(?:[ ](?:(?:am|an der|bei|im|ob der|a\\.[ ]?d\\.|v\\.[ ]?d\\.|i\\.|a\\.|b\\.)[ ])?[A-ZÄÖÜ][a-zäöüß]+(?:-[A-ZÄÖÜ][a-zäöüß]+)*){0,2}";
      const STR = "(?:\\p{L}*(?:straße|strasse|str\\.|weg|allee|platz|gasse|ring|damm|ufer|chaussee|stieg|pfad|hof|markt|berg|feld|garten|park|redder|twiete|kamp)[ \\t]+\\d{1,4}[ \\t]?[a-zA-Z]?|⟦ADRESSE-\\d+⟧|\\p{Lu}\\p{Ll}+[ \\t]+\\d{1,4}[ \\t]?[a-zA-Z]?(?=[ \\t]*(?:\\n|$)))";
      // Runde 6: auch nur Leerzeichen zwischen Straße und PLZ („Musterweg 1 24999 Beispielhausen info@…“, Fußzeile)
      for (const m of text.matchAll(new RegExp(`(?:${STR}[ \\t]*(?:[,;|•·–—*-][ \\t]*|\\n[ \\t]*${H7B_AUS() ? "" : "|(?<=\\d[a-zA-Z]?)[ \\t]+"})|wohnhaft(?:[ \\t]+in)?[ \\t]+${H7C_AUS() ? "" : "|(?<![\\\\p{L}])(?:aus|in|geboren\\\\s+in)[ \\\\t]+"})(?:D-)?(\\d{5}[ \\t]+${ORTW})`, "gmu"))) {
        const v = m[1].trim(); if (!v.split(/[ \t]+/).slice(1).some((x) => KEIN_ORT.test(x) || istFeldwort(x))) out.push({ type: "ORT", value: v });
      }
    }
    // Runde 6 (H2-Rest): Straße allgemein – großes Wort + Hausnummer + Trennzeichen/zwei Leerzeichen und danach PLZ + Ort in derselben Zeile
    // („Krähenwinkel 3  24999 …“, „Lerchenkoppel 12 • 24999 …“), auch ohne Straßen-Endung
    if (!H7C_AUS()) for (const m of text.matchAll(/(?<![\p{L}\p{N}])(\p{Lu}[\p{L}ß.'-]+(?:[ -]\p{L}[\p{L}ß.'-]+){0,2}[ \t]+\d{1,4}[ \t]?[a-zA-Z]?)(?:[ \t]*[,;|•·–—*][ \t]*|[ \t]{2,})(?:D-)?\d{5}[ \t]+\p{Lu}/gu)) {
      const z = m[1], erstes = z.split(/[ \t-]+/)[0];
      if (FIRMA_IN_ZEILE.test(z) || /Postfach/i.test(z) || istFormwort(erstes) || istFeldwort(erstes) || istStopp(erstes) || /^(?:Seite|Nr|Tel|Fax|Zimmer|Raum|Haus|Gebäude|Block|Etage)/i.test(erstes)) continue;
      out.push({ type: "ADRESSE", value: z.trim() });
    }
    // HS4 A2: Anschriftblock über den Zeilenumbruch – Zeile nur PLZ, nächste Zeile 1–3 große Wörter, darüber Straße oder Name
    if (!H5_AUS()) { const zz = text.split("\n").map((z) => z.trim()); zz.forEach((z, i) => {
      const plz = z.match(/^(?:D-)?(\d{5})$/)?.[1]; if (!plz) return;
      const ort = zz[i + 1] || "", ober = zz[i - 1] || "";
      if (!/^\p{Lu}[\p{Ll}ß]+(?:[ -](?:(?:am|an der|bei|im|ob der)[ ])?\p{Lu}[\p{Ll}ß]+){0,2}$/u.test(ort)) return;
      if (!(/\d{1,4}\s?[a-zA-Z]?$/.test(ober) || /^\p{Lu}\p{Ll}+(?:[ -]\p{Lu}\p{Ll}+){1,2}$/u.test(ober) || /^⟦/.test(ober))) return;
      out.push({ type: "ORT", value: plz }, { type: "ORT", value: ort });
    }); }
    // Der Straßenname einer erkannten Anschrift gilt auch allein („Lindenweg E1“ → „Lindenweg“ in einer anderen Zeile).
    const namen = new Set        ();
    for (const f of out) if (f.type === "ADRESSE") { const n = f.value.match(/^(?:(?:Am|An der|An den|Im|In der|Auf dem|Auf der|Zum|Zur)\s+)?(\p{L}[\p{L}ß.-]{4,})/u)?.[1]; if (n && /(?:straße|strasse|str\.|weg|allee|platz|gasse|ring|damm|ufer|chaussee)$/iu.test(n)) namen.add(n.replace(/\.$/, "")); }
    for (const n of namen) if (new RegExp(`(?<![\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "iu").test(text)) out.push({ type: "ADRESSE", value: n });
  }
  for (const v of kennzeichenFunde(text)) out.push({ type: "KENNZEICHEN", value: v });
  for (const re of [STRASSE_RE]) for (const m of text.matchAll(re)) { const v = m[0].trim(); if (/\d/.test(v)) out.push({ type: "ADRESSE", value: v }); }
  for (const m of text.matchAll(/(?:ICD(?:-10)?(?:-GM)?|Diagnosen?|Dg\.)\s*:?\s*((?:[A-TV-Z]\d{2}(?:\.\d{1,2})?[GVAZRLB]?\s*[,;]?\s*)+)/g)) {
    for (const c of m[1].match(/[A-TV-Z]\d{2}(?:\.\d{1,2})?[GVAZRLB]?/g) || []) out.push({ type: "ICD", value: c });
  }
  return out;
}

                           
                                                                                     
                                                                            
                          
                    
                                                                                                                                
                                                            
                                                    
  

const esc = (w        ) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
/** Feste Platzhalter einsetzen (längster Wert zuerst, nur ganze Wörter). */
export function festeEinsetzen(text        , feste                                           , map                        )                                                {
  const paare = feste.flatMap((f) => f.werte.filter((w) => w.trim().length >= 2).map((w) => ({ token: f.token, wert: w.trim(), name: f.werte[0].trim() })))
    .sort((a, b) => b.wert.length - a.wert.length);
  let t = text; const m = { ...map };
  for (const { token, wert, name } of paare) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${esc(wert)}(?![\\p{L}\\p{N}])(?![^⟦⟧]*⟧)`, "giu");
    if (re.test(t)) { t = t.replace(re, token); m[token] = m[token] || name; }
  }
  return { text: t, map: m };
}

// Rollen- und Feldwörter, die vor einem Namen stehen und vom Namensmuster mitgenommen werden („Kontoinhaber Mara Testfeld“).
const KEIN_NAMENSTEIL = new Set(`kontoinhaber kontoinhaberin inhaber inhaberin versicherte versicherter versicherungsnehmer versicherungsnehmerin
antragsteller antragstellerin unterschrift name vorname nachname familienname geburtsname ehepartner ehepartnerin ehefrau ehemann
sohn tochter kind vater mutter eltern partner partnerin beteiligte beteiligter halter halterin fahrer fahrerin schuldner schuldnerin
gläubiger gläubigerin zahler zahlerin mitglied herrn frau familie eheleute
alle allen aller alles neue neuer neues weitere weiterer viele vielen einige beste bester liebe lieber werte wert werten
sonstige sonstiges gesamte gesamter erste erster zweite letzte letzter nächste nächster gute guter neu alt alte alter`.split(/\s+/).filter(Boolean));

/** Die einzelnen Wörter mehrteiliger Namen (ab 3 Buchstaben, großgeschrieben, keine Anrede, kein Feld- oder Firmenwort,
 *  nichts, was bleiben darf). */
// Endungen von Hauptwörtern („Werte“, „Rechnung“, „Gesundheit“) – solche Wörter sind als Namensteil zu riskant.
const HAUPTWORT_ENDE = /(?:ung|ungen|heit|keit|schaft|tion|ität|nis|tum|ment|ismus|werte|wert|ende|enden)$/i;

/** `text`: ein Wort, das im Text auch kleingeschrieben steht („alle“), ist kein Name – Modul 25 verdeckt ohne Rücksicht auf
 *  Groß-/Kleinschreibung, so würde aus „auf alle Sofas“ ein Platzhalter. */
export function namensTeile(namen          , nie              = new Set(), nieWoerter              = new Set(), text = "")           {
  const out = new Set        ();
  for (const name of namen) {
    const teile = name.replace(/⟦[^⟧]*⟧/g, " ").split(/[\s,]+/).filter(Boolean);
    if (teile.length < 2) continue;
    for (const teil of teile) {
      const w = teil.replace(/[.,;:]+$/, "");
      const k = w.toLowerCase();
      if (w.length < 3 || !(/^\p{Lu}\p{Ll}/u.test(w) || (!HAERTUNG_AUS() && /^\p{Lu}{3,}(?:-\p{Lu}{2,})?$/u.test(w))) || istStopp(w) || KEIN_NAMENSTEIL.has(k) || (H4_AUS() && HAUPTWORT_ENDE.test(w)) || nie.has(k) || nieWoerter.has(k)) continue;
      // Satzzeichen am Wortende („… ist klein.“) zählt nicht als Teil einer Mail-Adresse – nur „.x“, „@“, „_“, „-“ davor/danach
      if (text && H4_AUS() && new RegExp(H3_AUS() ? `(?<![\\p{L}\\p{N}@._-])${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}@._-])` : `(?<![\\p{L}\\p{N}@_-]|\\.)${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}@_-]|\\.[\\p{L}\\p{N}])`, "u").test(text)) continue;
      if ([...nie].some((n) => n.split(/\s+/).includes(k))) continue;
      if (text && !H3_AUS() && H4_AUS() && alsHauptwort(text, w)) continue; // ab Runde 3: Hauptwort wird nur an der Stelle verdeckt (ortsgebunden)
      out.add(w);
    }
  }
  return [...out];
}

/** Für die Leck-Prüfung: die Nachnamen (letztes Wort) der verdeckten Namen als eigene Einträge – ein Nachname in einer lesbaren
 *  Firma („Testfeld Bau GmbH“ zu „Mara Testfeld“) ist ein Leck. */
export function mitNamensTeilen(map                        )                         {
  const nach = namenAusMap(map).map((v) => v.trim().split(/\s+/)).filter((t) => t.length > 1).map((t) => t.join(" "));
  const teile = namensTeile(nach).filter((t) => nach.some((v) => v.endsWith(" " + t)));
  return { ...map, ...Object.fromEntries(teile.map((t, i) => [`⟦TEIL-${i + 1}⟧`, t])) };
}

/** Namen aus früheren Texten (Platzhalter NAME/PERSON), damit ihre Teile auch in diesem Text verdeckt werden. */
function namenAusMap(map                        )           {
  return Object.entries(map).filter(([tok]) => /^⟦(?:NAME|PERSON)-\d+⟧$/.test(tok)).map(([, w]) => w);
}

/** Steht ein verdeckter Wert noch im Text? Wie `findLeak` von Modul 25, aber nur als Wort (auch gebeugt: „Testfelds“, „Testfeld's“)
 *  und nicht in einem Platzhalter – ein Namensteil „Anna“ in „Annahme“ ist kein Leck (seit den Namensteilen, 29.11.2026). */
export function leckSuchen(text        , map                        )                {
  text = ohnePlatzhalter(ohneFeste(text));
  for (const w of Object.values(map)) {
    if (typeof w !== "string" || !w.trim()) continue;
    const einzeln = !/\s/.test(w.trim());
    // „im Winter“ ist kein Leck des Namens „Winter“ – ab Runde 4 nur für Eigenschafts-/Zeitwörter, die hier nicht als Name stehen (N1)
    const gewoehnlich = einzeln && (H6_AUS() || (alltagsName(w.trim()) && !alsNameImText(text, w.trim())));
    const artikel = !H4_AUS() && gewoehnlich ? `(?<!(?:${ARTIKEL_VOR})\\s)(?<!(?:${ARTIKEL_GROSS})\\s)` : "";
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${artikel}${w.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:s|es|n|['’]s)?(?![\\p{L}\\p{N}])(?![^⟦⟧]*⟧)`, "gu");
    for (const m of text.matchAll(re)) {
      if (einzeln && !H7B_AUS()) { // Runde 6: dieselben Regeln wie beim Verdecken
        const i = m.index || 0, vor = text.slice(0, i), nach = text.slice(i + m[0].length), v = w.trim();
        const zeile = text.slice(text.lastIndexOf("\n", i - 1) + 1, (text.indexOf("\n", i) + 1 || text.length + 1) - 1);
        if (fuegung(v, vor, nach)) continue;
        if (JAHRESZEIT.test(v) && (ARTIKEL_DAVOR.test(vor) || /^\s+(?:19|20)\d{2}(?!\d)/.test(nach)) && !nameInZeile(zeile, v)) continue;
        // nach Artikel kein Leck, außer in derselben Zeile steht es als Name (wie beim Verdecken; Namen anderer Unterlagen sind dort schon verdeckt)
        // F1 (b): nach Artikel kein Leck nur für die feste Alltagsliste, Formwörter und Hauptwort-Endungen
        if (ARTIKEL_DAVOR.test(vor) && !nameInZeile(zeile, v) && (H8_AUS() || alltagsFest(v) || istFormwort(v) || HAUPTWORT_ENDE.test(v))) continue;
        return w;
      }
      // M6: ein Namenswort, das wie ein gewöhnliches Wort steht (vor Jahreszahl, am Satzanfang vor kleinem Wort), ist kein Leck
      if (gewoehnlich && !H5_AUS() && alltagsName(w.trim())) { const nach = text.slice((m.index || 0) + m[0].length), vor = text.slice(0, m.index || 0);
        if (/^\s+(?:19|20)\d{2}(?!\d)/.test(nach) || (/^\s+\p{Ll}/u.test(nach) && /(?:^|[.!?:]\s+|\n\s*)$/u.test(vor))) continue; }
      return w;
    }
  }
  return null;
}

/** `unsicher`: seit der engen Maske immer leer (es wird nichts mehr „im Zweifel“ verdeckt); `moeglich`: großgeschriebene Wortpaare,
 *  die ein Name sein könnten und lesbar geblieben sind. */
                                                                                                                                                                                   
                                                                                             
                                  
/** `eigenerDurchlauf`: der Aufrufer hat diesen Text selbst mit dieser Maske verdeckt – dann bleibt er Zeichen für Zeichen, wie er ist.
 *  `firmen`: der Text enthält Merker aus `firmenSchuetzen` (vorher durch `fremdeEntschaerfen` gegangen). */
                                                                         

// ── Enge Maske (Klaus 01.12.2026, Gerätetest „Direkt mit Claude“: in der Liste der Bereiche stand „⟦NAME-1⟧ / Befund“) ──
// Verdeckt wird nur, was zu einer Person gehört. Ein Name gilt als Name, wenn die Akte oder das Profil ihn kennt, wenn eine Anrede
// oder ein Feldwort davor steht (Namensmuster „anrede“/„kontext“), wenn ein Titel davor steht („Dr. Lena Vogel“) oder wenn er unter
// einer Grußformel steht. Zwei großgeschriebene Wörter allein („Arzt Befund“, „Nebenkosten Reparatur“) sind kein Name mehr, und eine
// Firma mit Rechtsform bleibt lesbar – außer es steckt ein so erkannter Name darin (dann wird nur der Name verdeckt).
const N_WORT = "\\p{Lu}\\p{Ll}+(?:[-']\\p{Lu}?\\p{Ll}+)*";
const TITEL_NAME_RE = new RegExp(`(?<![\\p{L}\\p{N}])(?:Dr|Prof)\\.(?:[ \\t]*(?:Dr|Prof|med|dent|jur|rer|nat|phil|h\\.\\s?c|Ing|habil)\\.)*[ \\t]+(${N_WORT}(?:[ \\t]+${N_WORT}){0,2})`, "gu");
/** Name unter bzw. hinter der Grußformel – am Zeilenende oder vor Komma/Semikolon/Punkt („Mit freundlichen Grüßen Ole Brink,
 *  Hausverwaltung …“, Befund Datei-Organizer 10.12.2026: vorher nur am Zeilenende). */
const GRUSS_NAME_RE = new RegExp(`(?:Gr(?:ü|ue)(?:ß|ss)en?|Gru(?:ß|ss)|Hochachtungsvoll|gez\\.|i\\.\\s?A\\.|i\\.\\s?V\\.)[,!.]?\\s+(${N_WORT}(?:[ \\t]+${N_WORT}){1,2})[ \\t]*(?=[,;]|\\.(?!\\p{L})|\\n|$)`, "gu");
/** Empfängerzeile eines Briefs: am Zeilenanfang „An“/„An:“, „z. Hd.“ oder „Empfänger:“ und danach zwei oder drei Namenswörter bis zum
 *  Komma oder Zeilenende („An Mara Testfeld, Lindenweg 12“). Firmen und Stellen fallen weg (FIRMA_IN_ZEILE). */
const ADRESS_NAME_RE = new RegExp(`(?:^|\n)[ \t]*(?:An:?|z\\.\\s?Hd\\.?:?|Empf(?:ä|ae)nger(?:in)?:)[ \t]+(${N_WORT}(?:[ \t]+${N_WORT}){1,2})[ \t]*(?=,|\n|$)`, "gu");
/** Anschrift „Familie Erika Muster“ / „An Familie Muster“ (2.28.115, Probe „Mit KI einordnen“: der Name ging unverdeckt an die KI). */
const FAMILIE_NAME_RE = new RegExp(`(?:^|\n)[ \t]*(?:An[ \t]+)?Familie[ \t]+(${N_WORT}(?:[ \t]+${N_WORT}){0,2})[ \t]*(?=,|\n|$)`, "gu");
/** Vertragsparteien „zwischen Ole Brink und Mara Testfeld“ (auch mit „Herrn“/„Frau“ davor): je Seite Vorname und Nachname. Eine Seite,
 *  die eine Firma oder Stelle ist (FIRMA_IN_ZEILE, `stelleWort`) oder mit Rechtsform dasteht, bleibt lesbar. */
// Anrede mit vollem Namen (B10, 10.12.2026: „Liebe Hiltrud Beispielfrau,“ ging ohne Akte-Profil lesbar an die KI).
// Mindestens zwei groß geschriebene Wörter, dann Komma, Ausrufezeichen oder Zeilenende – „Sehr geehrte Damen und Herren“ passt nie.
const ANREDE_NAME_RE = new RegExp(`(?:^|\n)[ \t]*(?:Liebe[rs]?|Hallo|Guten[ \t]+Tag|Moin|Sehr[ \t]+geehrte[rs]?)[ \t]+(?:(?:Frau|Herrn?)[ \t]+)?(${N_WORT}(?:[ \t]+${N_WORT}){1,2})[ \t]*(?=[,!]|\n|$)`, "gu");
const PARTEI = `(?:(?:Herrn?|Frau)[ \\t]+)?(${N_WORT}[ \\t]+${N_WORT})`;
const ZWISCHEN_NAME_RE = new RegExp(`(?<![\\p{L}\\p{N}])zwischen[ \\t]+${PARTEI}[ \\t]+und(?![\\p{L}\\p{N}])`, "gdu");
/** Rechte Seite für sich: links darf auch eine Firma stehen („zwischen Kiel Holz GmbH und Tore Wiek“). */
const ZWISCHEN_RECHTS_RE = new RegExp(`(?<![\\p{L}\\p{N}])zwischen[ \\t]+[^\\n]{1,80}?[ \\t]+und[ \\t]+${PARTEI}(?![\\p{L}\\p{N}])`, "gdu");
/** Rechtsform direkt hinter dem Namen („Ole Brink GmbH“) – dann ist es eine Firma und bleibt lesbar. */
const RECHTSFORM_DANACH = /^[ \t]*(?:GmbH|AG|KG|OHG|UG|SE|mbH|e\.\s?K|e\.\s?V|GbR|&[ \t]*Co)(?![\p{L}])/u;
/** Wort einer Stelle, auch zusammengesetzt („Hausverwaltung“, „Stadtwerke“, „Krankenkasse“): kein Personenname. */
const stelleWort = (w        ) => !(!N124_AUS() && NACHNAME_WIE_STELLE(w)) && (HAUPTWORT_ENDE.test(w) || KEIN_NAMENSTEIL.has(w.toLowerCase()) || /(?:amt|kasse|bank|werke|praxis|klinik|gericht|schule|verein|gemeinde|beh(?:ö|oe)rde|versicherung|verwaltung)$/i.test(w));
/** Nachnamen, die wie eine Stelle oder ein Hauptwort enden („Sandbank“, „Hartung“, „Siewert“). Auf „-bank“ bleibt nur lesbar, was
 *  wirklich nach einer Bank heißt; alles andere gilt als Name (im Zweifel verdecken). */
const N124_AUS = () => (globalThis                              ).__maske12Aus === true; // Gegenprobe
const BANK_WORT = /^(?:volks|spar(?:da|kassen)?|landes|post|commerz|privat|direkt|netz|haus|kredit|hypo(?:theken)?|noten|zentral|bundes|welt|stadt|kreis|förde|foerde|nord|süd|sued|west|ost|norddeutsche|süddeutsche|handels|genossenschafts|raiffeisen|gewerbe|industrie|invest(?:itions|ment)?|förder|foerder|aufbau|umwelt|auto(?:mobil)?|ärzte|apotheker|kirchen|beamten|bau|geschäfts|depot|filial|groß|gross|regional|universal|partner|empfänger|absender|daten|online|noris|targo|consors|comdirect|ethik|triodos|team|merkur|santander|sutor|solaris|edeka|audi|volkswagen|bmw|mercedes|ikano|allianz|deutsche)?-?bank$/i;
const NACHNAME_WORT = new Set("hartung hornung adelung dennis denis yannis jannis janis giannis siewert ewert seiwert steinwert clement klement behrende freiheit hoffnung".split(" "));
const NACHNAME_WIE_STELLE = (w        ) => NACHNAME_WORT.has(w.toLowerCase()) || (/\p{L}bank$/iu.test(w) && !BANK_WORT.test(w));
const FIRMA_IN_ZEILE = /\b(?:GmbH|AG|KG|OHG|UG|e\.\s?V|mbH|Stadtwerke|Verwaltung|Versicherung|Kasse|Bank|Amt|Gericht|Beh(?:ö|oe)rde|Praxis|Klinik|Schule|Verein|Gemeinde|Stadt)\b/u;
/** Namen an Stellen, an denen nur ein Name stehen kann: nach einem Titel, unter einer Grußformel, in der Empfängerzeile. */
export function namenNachStelle(text        )           {
  const out           = [];
  for (const re of [TITEL_NAME_RE, GRUSS_NAME_RE, ANREDE_NAME_RE, ADRESS_NAME_RE, FAMILIE_NAME_RE, ZWISCHEN_NAME_RE, ZWISCHEN_RECHTS_RE]) for (const m of text.matchAll(re)) {
    // Jede Gruppe ist ein Name (die Muster haben je eine).
    for (let i = 1; i < m.length; i++) {
      const w = (m[i] || "").trim();
      if (!w) continue;
      if (re !== TITEL_NAME_RE && FIRMA_IN_ZEILE.test(w)) continue;
      if ((re === GRUSS_NAME_RE || re === ANREDE_NAME_RE || re === ZWISCHEN_NAME_RE || re === ZWISCHEN_RECHTS_RE) && w.split(/\s+/).some(stelleWort)) continue;
      // Firma mit Rechtsform bleibt lesbar („Ole Brink GmbH“).
      const ende = m.indices?.[i]?.[1] ?? ((m.index || 0) + m[0].length);
      if ((re === ZWISCHEN_NAME_RE || re === ZWISCHEN_RECHTS_RE) && RECHTSFORM_DANACH.test(text.slice(ende))) continue;
      if (!w.split(/\s+/).some((x) => istStopp(x))) out.push(w);
    }
  }
  if (!N124_AUS()) out.push(...namenUeberAnschrift(text));
  return [...new Set(out)];
}

/** Name im Anschriftblock ohne „Herrn/Frau“ („Tilda Sandbank⏎Fliederweg 7⏎24103 Kiel“): zwei oder drei Namenswörter allein in der Zeile
 *  direkt über Straße und Ort. Firmen, Stellen und Gewerbe („Autohaus Nordlicht“, „Kieler Volksbank“) bleiben lesbar. */
const GEWERBE = /(?:haus|häuser|werk|werkstatt|markt|zentrum|center|service|dienst|dienste|technik|logistik|handel|versand|shop|store|laden|studio|salon|verlag|hotel|gasthof|restaurant|café|cafe|apotheke|kanzlei|büro|verband|bund|stiftung|club|partei|labor|optik|reisen|mobile|motors|energie|telekom|mobilfunk|media|medien|systeme|solutions|immobilien|bau|garten|möbel|küchen|reifen|sanitär|heizung|elektro|druck|gruppe|group|kontor|genossenschaft|universität|akademie|museum|theater|kita|hort|heim|stift|pflege|team|agentur|spedition|post|bahn|partner|bäckerei|metzgerei|fleischerei|gärtnerei|druckerei|tischlerei|schreinerei|schlosserei|malerei|wäscherei|reinigung|steuerberater|rechtsanwälte|rechtsanwalt|notar|ärzte)$/i;
function namenUeberAnschrift(text        )           {
  const z = text.split("\n").map((x) => x.trim()), out           = [];
  for (let i = 0; i + 2 < z.length; i++) {
    if (!new RegExp(`^${N_WORT}(?:[ \\t]+${N_WORT}){1,2}$`, "u").test(z[i])) continue;
    if (!/^\p{Lu}[^\n]{1,40}?\s\d{1,4}\s?[a-zA-Z]?$/u.test(z[i + 1]) || !/^(?:D-)?\d{5}\s+\p{Lu}/u.test(z[i + 2])) continue;
    const w = z[i].split(/[ \t]+/);
    if (w.some((x) => GEWERBE.test(x) || stelleWort(x) || istFormwort(x) || istFeldwort(x) || istStopp(x)) || FIRMA_IN_ZEILE.test(z[i])) continue;
    out.push(z[i]);
  }
  return out;
}

/** Pseudonymisiert einen Text (ein Klick „Pseudo“). Daten und Beträge bleiben stehen (Sortieren, Fristen), Firmen mit
 *  großer Rechtsform und Stellen aus der Akte bleiben, alles Persönliche wird ⟦TYP-n⟧. Schon Pseudonymisiertes bleibt
 *  byte-gleich – nur, wenn der Aufrufer es als eigenen Durchlauf angibt (`wahl.eigenerDurchlauf`); sonst wird immer ganz verdeckt.
 *  `map` setzt Platzhalter aus früheren Texten fort. */
export function maskieren(p                  , text        , profil             , map                         = {}, wahl            = {})                {
  if ((wahl.eigenerDurchlauf || FREMD_AUS()) && istPseudonymisiert(text)) return { text, map, funde: [], leck: null, unsicher: [], moeglich: [], schonPseudonymisiert: true, eigene: 0, fremd: 0 };
  const rein = fremdeEntschaerfen(text, map, wahl.firmen); text = rein.text;
  const nie = new Set([...(profil.nieVerdecken || []), ...profil.stellen].map((w) => w.trim().toLowerCase()).filter(Boolean));
  // Teil einer „darf bleiben“-Wendung („Frau Sonnig“ → auch „Sonnig“ allein, wie das Namensmuster es findet).
  const nieWoerter = new Set([...nie].filter((n) => n.includes(" ")).flatMap((n) => n.split(/\s+/)).filter((x) => x.length >= 3));
  // „darf bleiben“ gilt für jede Namensquelle (Runde 3: „Zahnarztpraxis Kiesel“ als Stelle der Akte – „Kiesel“ bleibt lesbar).
  const bleibtLesbar = (w        ) => { const k = w.trim().toLowerCase(); return nie.has(k) || (!H3_AUS() && (nieWoerter.has(k) || k.split(/[\s,]+/).every((x) => nie.has(x) || nieWoerter.has(x)))); };
  text = ocrUmlauteZusammen(text);
  const feste = festeSchuetzen(text); text = feste.text;
  if (!H2_AUS()) {
    const bekannt = new Set([...profil.personen, ...namenAusMap(map)].flatMap((n) => n.split(/[\s,-]+/)).filter((x) => x.length >= 4 && /^\p{Lu}/u.test(x)).map(falten));
    if (bekannt.size) text = text.replace(/(\p{L}+)-[ \t]*\n[ \t]*(\p{Ll}+)/gu, (m, a, b) => bekannt.has(falten(a + b)) ? a + b : m)
      .replace(/(?<![\p{L}\p{N}])\p{L}(?: \p{L}){3,}(?![\p{L}\p{N}])/gu, (m) => bekannt.has(falten(m.replace(/ /g, ""))) ? m.replace(/ /g, "") : m);
  }
  const fest = festeEinsetzen(text, profil.feste || [], map);
  text = fest.text; map = fest.map;
  const muster = namenImText(text);
  const unsicher           = [], moeglich           = [];
  const namen                                         = [];
  const sicher           = []; // Namen mit Anrede oder Feldwort („Herrn …“, „z. Hd. …“) – nur deren Teile werden einzeln verdeckt
  for (const t of muster) {
    const w = t.wert.trim();
    if (w.length < 3 || /^⟦/.test(w) || nie.has(w.toLowerCase()) || w.split(/\s+/).some((x) => nie.has(x.toLowerCase())) || nieWoerter.has(w.toLowerCase())) continue;
    // Enge Maske: Firmen bleiben lesbar, zwei großgeschriebene Wörter allein sind kein Name (nur noch als „möglich“ gemeldet).
    if (t.grund === "firma") continue;
    if (!H2_AUS() && w.split(/\s+/).every((x) => AMT_TITEL.test(x) || stelleWort(x))) continue; // „Herrn Amtsrat“, „Lohnbuchhaltung“, „Gemeinschaftspraxis Dres“
    if (t.grund === "zweiWoerter") { moeglich.push(w); continue; }
    sicher.push(w);
    namen.push({ value: w, type: "NAME" });
  }
  // F3 (Runde 7): „Familie/Fam./Eheleute/Ehepaar <Name>“ überall in der Zeile („Sehr geehrte Familie Krähenwinkel,“, „Mietvertrag mit Familie …“),
  // außer Stopp-/Formwort („Familie und Beruf“, „Familie & Personen“)
  if (!H8_AUS()) for (const m of text.matchAll(/(?<![\p{L}])(?:Familie|Fam\.|Eheleute[n]?|Ehepaar|Geschwister)[ \t]+(?:(?:\p{Lu}\p{Ll}+[ \t]+(?:und|u\.|&)[ \t]+)?\p{Lu}\p{Ll}+[ \t]+)?(\p{Lu}\p{Ll}+(?:-\p{Lu}\p{Ll}+)?)(?![\p{L}])/gu)) {
    const w = m[1]; if (nie.has(w.toLowerCase()) || istStopp(w) || istFormwort(w) || KEIN_NAMENSTEIL.has(w.toLowerCase()) || /^(?:Personen|Beruf|Kinder|Angehörige)$/.test(w)) continue;
    sicher.push(w); namen.push({ value: w, type: "NAME" });
    const ganz = m[0].replace(/^(?:Familie|Fam\.|Eheleute[n]?|Ehepaar|Geschwister)[ \t]+/u, "").trim(); if (ganz !== w) { sicher.push(ganz); namen.push({ value: ganz, type: "NAME" }); }
  }
  // Runde 6 (H3): nach Herr/Frau/Familie ist auch ein Feld- oder Stellenwort ein Familienname („Herr Bank“, „Familie Ort“, „Frau Titel“)
  if (!H7B_AUS()) for (const m of text.matchAll(/(?<![\p{L}])(?:Herrn?|Frau|Familie)[ \t]+(\p{Lu}\p{Ll}{1,})(?=[ \t]*(?:[,.;:!?)\n]|$|[ \t]+\p{Ll}))/gu)) {
    const w = m[1]; if (nie.has(w.toLowerCase()) || AMT_TITEL.test(w) || /^(?:Doktor|Professor|Pfarrer|Direktor|Präsident|Minister|Kollege|Kollegin|Nachbar|Nachbarin)$/.test(w)) continue;
    const danach = text.slice((m.index || 0) + m[0].length);
    if ((istFeldwort(w) || stelleWort(w) || nurBeschriftung(w) || istStopp(w)) && !/^[ \t]+(?:AG|GmbH|eG|KG|SE|OHG|UG|e\.\s?V\.|&)(?![\p{L}])/u.test(danach)) { sicher.push(w); namen.push({ value: w, type: "NAME" }); }
  }
  for (const w of namenNachStelle(text)) {
    if (w.length < 3 || nie.has(w.toLowerCase()) || w.split(/\s+/).some((x) => nie.has(x.toLowerCase())) || nieWoerter.has(w.toLowerCase())) continue;
    sicher.push(w);
    namen.push({ value: w, type: "NAME" });
  }
  // 2.28.123: Namen aus Formularfeldern („Name:“, „01: Name“ + nächste Zeile) und „NACHNAME, Vorname“ in GROSS.
  if (!HAERTUNG_AUS()) {
    for (const f of feldWerte(text)) if (f.art === "NAME" && !bleibtLesbar(f.wert)) { sicher.push(f.wert); namen.push({ value: f.wert, type: "NAME" }); for (const t of f.wert.split(/[\s,]+/)) if (t.length >= 3 && (H2_AUS() || (/^\p{Lu}/u.test(t) && !AMT_TITEL.test(t))) && !istStopp(t) && !KEIN_NAMENSTEIL.has(t.toLowerCase()) && !nie.has(t.toLowerCase())) namen.push({ value: t, type: "NAME" }); }
    for (const w of namenGross(text)) if (!bleibtLesbar(w)) { namen.push({ value: w, type: "NAME" }); if (/\s/.test(w)) sicher.push(w); }
  }
  if (!H2_AUS()) for (const w of namenNachAnrede(text)) if (!bleibtLesbar(w)) { sicher.push(w); namen.push({ value: w, type: "NAME" }); for (const t of w.split(/[\s,-]+/)) if (t.length >= 3 && !KEIN_NAMENSTEIL.has(t.toLowerCase())) namen.push({ value: t, type: "NAME" }); }
  for (const n of [...profil.personen, ...(profil.zusatz || [])]) {
    const w = n.trim();
    if (w.length >= 3 && !nie.has(w.toLowerCase())) { namen.push({ value: w, type: "PERSON" }); sicher.push(w); }
    // Nachname allein (letztes Wort ab 4 Zeichen) gehört zur Person aus der Akte.
    const teile = w.split(/\s+/);
    const nach = teile[teile.length - 1];
    if (teile.length > 1 && nach.length >= 4 && (!H4_AUS() || ((H3_AUS() || !alsHauptwort(text, nach)) && (H2_AUS() || !new RegExp(`(?<![\\p{L}])${nach.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "u").test(text))))) namen.push({ value: nach, type: "PERSON" });
  }
  // Namensteile einzeln (Klaus 29.11.2026, Gerätetest: „Herrn Klaus ⟦NAME-11⟧“ – der Vorname stand allein noch da):
  // jedes Wort eines verdeckten Namens aus mehreren Teilen wird überall im Text verdeckt, auch wo es allein steht. Nur Namen, die
  // sicher Namen sind: mit Anrede/Feldwort, aus dem Profil, oder ein früher verdeckter Name, der hier ganz wieder vorkommt. Bloße
  // „zwei großgeschriebene Wörter“ („Zahnarzt Termin“) nicht – sonst würde „Zahnarzt“ überall verdeckt (Probe der Privaten Akte).
  // 2.28.123 (HS4): jeder Teil eines im selben Auftrag schon verdeckten Namens gilt überall – nicht nur, wenn der ganze Name wiederkommt.
  const ausMap = HAERTUNG_AUS() ? namenAusMap(map).filter((v) => new RegExp(`(?<![\\p{L}\\p{N}])${esc(v)}(?![\\p{L}\\p{N}])`, "u").test(text)) : namenAusMap(map);
  for (const teil of namensTeile([...sicher, ...ausMap], nie, nieWoerter, text)) {
    namen.push({ value: teil, type: "NAME" });
  }
  // 2.28.123: Lesefehler-Nähe zu bekannten Namensteilen („Mustermarn“) – nur Teile, die sicher Namen sind (Profil, Anrede, Feld).
  if (!HAERTUNG_AUS()) {
    const bekannt = [...sicher, ...ausMap, ...profil.personen].flatMap((n) => n.split(/[\s,-]+/)).filter((t) => /^\p{Lu}/u.test(t) && !/\d/.test(t) && !istStopp(t) && !KEIN_NAMENSTEIL.has(t.toLowerCase()));
    for (const w of namenNah(text, bekannt)) if (!nie.has(w.toLowerCase())) namen.push({ value: w, type: "NAME" });
  }
  if (!H2_AUS()) {
    const nachnamen = [...new Set([...sicher, ...ausMap, ...profil.personen].map((n) => n.replace(/,.*$/, "").trim().split(/\s+/)).filter((t) => t.length > 1).map((t) => t[t.length - 1]).filter((n) => n.length >= 4 && /^\p{Lu}\p{Ll}/u.test(n)))];
    for (const n of nachnamen) for (const m of text.matchAll(new RegExp(`(?<![\\p{L}])(\\p{Lu}\\p{Ll}{2,})\\s+${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "gu"))) {
      const v = m[1]; if (istStopp(v) || stelleWort(v) || KEIN_NAMENSTEIL.has(v.toLowerCase()) || AMT_TITEL.test(v) || nie.has(v.toLowerCase())) continue;
      // nur das Paar an dieser Stelle („Tjark Wolkenstein“), nie das Wort allein überall; Formwörter nie („Hausarzt Wolkenstein“)
      if (H3_AUS()) namen.push({ value: v, type: "NAME" }); else if (!istFormwort(v) && !alsHauptwort(text, v)) namen.push({ value: `${v} ${n}`, type: "NAME" });
    }
  }
  // Runde 3 H1: ein Allerweltswort als Name (Formwort, Hauptwort, kommt auch klein oder mit Artikel vor) nur an der Stelle verdecken, wo es
  // als Name steht – groß, ohne Artikel davor – nie überall („Name: Winter“ verdeckt, „im Winter“ bleibt). Auch Werte früherer Texte.
  // N2 (Runde 4): Namen aus dem Profil auch klein in Mail-Adresse, Dateiname, Webadresse („scan_sandmoor_2026.pdf“, „…/tore-sandmoor“)
  if (!H6_AUS()) {
    const naechster = () => `⟦NAME-${Math.max(0, ...Object.keys(map).map((k) => Number(k.match(/^⟦NAME-(\d+)⟧$/)?.[1] || 0))) + 1}⟧`;
    const teileProfil = [...new Set([...profil.personen, ...(profil.zusatz || [])].filter((x) => !/[@\d]/.test(x)).flatMap((x) => x.split(/[\s,-]+/))
      .filter((t) => t.length >= 4 && /^\p{Lu}/u.test(t) && !istStopp(t) && !KEIN_NAMENSTEIL.has(t.toLowerCase()) && !nie.has(t.toLowerCase())))];
    for (const t of teileProfil.sort((a, b) => b.length - a.length)) {
      const e = t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      // ein Punkt zählt nur zwischen Zeichen („ilka.wolkenstein“, „x.pdf“), nicht am Satzende („… ist klein.“)
      const re = new RegExp(`(?<=[_/@-]|[\\p{L}\\p{N}⟧]\\.)${e}(?![\\p{L}\\p{N}])(?![^⟦⟧]*⟧)|(?<![\\p{L}\\p{N}])${e}(?=[_/@-]|\\.[\\p{L}\\p{N}⟦]|\\(at\\))(?![^⟦⟧]*⟧)`, "giu");
      if (!re.test(text)) continue; re.lastIndex = 0;
      const tok = Object.keys(map).find((k) => /^⟦NAME-\d+⟧$/.test(k) && map[k].toLowerCase() === t.toLowerCase()) || naechster();
      text = text.replace(re, tok); map = { ...map, [tok]: map[tok] || t };
    }
  }
  const ort = new Set        ();
  if (!H4_AUS()) {
    // ausdrücklich zum Verdecken Nachgereichtes (`zusatz`, z. B. „gleich mit verdecken“) gilt überall
    const ueberall = new Set((profil.zusatz || []).map((x) => x.trim().toLowerCase()));
    const hier = new Set        (); // aus DIESER Unterlage (Feld, Anrede …) – ohne Ausnahmen (N1); Teile von Namen ANDERER Unterlagen zählen nicht
    const vonAnderen = new Set([...Object.values(map), ...profil.personen].flatMap((x) => String(x).split(/[\s,-]+/)).map((x) => x.toLowerCase()));
    for (let i = namen.length - 1; i >= 0; i--) { const v = namen[i].value.trim(); if (!ueberall.has(v.toLowerCase()) && allerweltsName(text, v)) { ort.add(v); if (!vonAnderen.has(v.toLowerCase())) hier.add(v); namen.splice(i, 1); } }
    for (const v of Object.values(map)) if (typeof v === "string" && !ueberall.has(v.trim().toLowerCase()) && allerweltsName(text, v.trim())) ort.add(v.trim());
    for (const v of [...ort].sort((x, y) => y.length - x.length)) {
      const tok = Object.keys(map).find((k) => /^⟦NAME-\d+⟧$/.test(k) && map[k].toLowerCase() === v.toLowerCase()) || `⟦NAME-${Math.max(0, ...Object.keys(map).map((k) => Number(k.match(/^⟦NAME-(\d+)⟧$/)?.[1] || 0))) + 1}⟧`;
      const neu = ortsErsetzen(text, v, tok, !hier.has(v));
      if (neu !== text || map[tok]) { text = neu; map = { ...map, [tok]: map[tok] || v }; }
    }
  }
  // Runde 6 (H3): ein Feldwort als Familienname („Herr Bank“, „Familie Bank“, Profil) wird verdeckt – die Beschriftungs-Ausnahme gilt nur
  // für Werte der schwachen Regeln (Tabellenkopf, hinter Nummer/Datum), nie nach Herr/Frau/Familie, nie für Profilnamen
  const profilWoerter = new Set(profil.personen.flatMap((x) => x.split(/[\s,-]+/)).map((x) => x.toLowerCase()));
  const echterName = (v        ) => !H7B_AUS() && (alsNameImText(text, v) || v.split(/[\s,-]+/).some((x) => profilWoerter.has(x.toLowerCase())));
  const funde = maskeFunde(text).filter((f) => H6_AUS() || !/^(?:NAME|PERSON|GEBURTSORT|ORT)$/.test(f.type) || !nurBeschriftung(f.value) || (/^(?:NAME|PERSON)$/.test(f.type) && echterName(f.value)));
  if (!H6_AUS()) for (let i = namen.length - 1; i >= 0; i--) if (nurBeschriftung(namen[i].value) && !echterName(namen[i].value)) namen.splice(i, 1);
  // F1 (Runde 7): Plural/Genitiv eines Namens („Bei den Brinkholms“, „Sandmoors Hund“) mit verdecken
  if (!H8_AUS()) for (const n of [...namen]) { const w = n.value.trim(); if (/^\p{Lu}\p{Ll}{3,}$/u.test(w) && new RegExp(`(?<![\\p{L}])${w}s(?![\\p{L}])`, "u").test(text)) namen.push({ value: `${w}s`, type: n.type }); }
  const werte = [...funde, ...namen].sort((a, b) => b.value.length - a.value.length);
  // Werte früherer Texte gleich ersetzen (nur ganze Wörter) – außer was inzwischen bleiben darf.
  const vorher = bekannteEinsetzen(text, map, (wert) => nie.has(wert.trim().toLowerCase()) || ort.has(wert.trim()) || (!H6_AUS() && nurBeschriftung(wert)));
  const r = p.pseudonymize(vorher, {
    values: werte, map,
    types: ["SCHLUESSEL", "MAIL", "IBAN", "RECHNUNG", "TELEFON"],
    customPatterns: FAMILIEN_MUSTER,
  });
  const ganz = { ...map, ...r.map };
  // ICD: Platzhalter bekommt die Gruppe dazu, damit eine KI nach Gesundheitsbereich sortieren kann.
  const mitGruppe = r.text.replace(/⟦ICD-\d+⟧(?! \[)/g, (tok) => `${tok} [${icdGruppe(ganz[tok] || "Z")}]`);
  const fertig = `${MARKE}\n${mitGruppe}`;
  return { text: feste.zurueck(fertig), map: ganz, funde: r.findings.map((f) => ({ type: f.type, value: f.value })), leck: leckSuchen(fertig, ganz) || (HAERTUNG_AUS() ? null : leckAusProfil(fertig, profil)), unsicher, moeglich: [...new Set(moeglich)].filter((w) => fertig.includes(w)), schonPseudonymisiert: false, eigene: rein.eigene, fremd: rein.fremd };
}

/** Zurückführen: Platzhalter einer KI-Antwort wieder durch die echten Angaben ersetzen (nur auf dem Gerät). */
export function zurueckfuehren(p                  , antwort        , map                        )                                    {
  const ohne = antwort.replace(/^⟦PSEUDONYMISIERT[^⟧]*⟧\n?/, "");
  const text = p.rehydrate(ohne, map);
  return { text, offen: [...new Set(text.match(TOKEN_G) || [])] };
}

/** Profil aus der Akte: Personen werden verdeckt, Organisationen (Stellen) dürfen bleiben. */
/** Die Einträge der Akte nennen ihre Art `recordType`; ältere Aufrufer geben `type`. Beide gelten (01.12.2026: mit `type` allein
 *  fand das Profil keine einzige Person der Akte – die breite Maske hatte das überdeckt, die enge nicht mehr). */
export function profilAusAkte(records                                                                               )              {
  const personen           = [], stellen           = [];
  for (const roh of records) {
    const r = { type: roh.type || roh.recordType, data: roh.data };
    const d = r.data || {};
    const s = (k        ) => (typeof d[k] === "string" ? (d[k]          ).trim() : "");
    if (r.type === "person") { for (const k of ["displayName", "street", "email", "phone"]) if (s(k).length >= 3) personen.push(s(k)); }
    else if (r.type === "organisation") { if (s("name").length >= 3) stellen.push(s("name")); }
    else if (s("contractNumber").length >= 3) personen.push(s("contractNumber"));
  }
  return { personen: [...new Set(personen)], stellen: [...new Set(stellen)] };
}

export function runMaskeSelfTests(p                  ) {
  const tests                                                             = [];
  const t = (label        , passed         , summary        ) => tests.push({ label, passed, summary });
  {
    const pa = profilAusAkte([{ recordType: "person", data: { displayName: "Ilva Sandmoor" } }, { recordType: "organisation", data: { name: "Hausverwaltung Pustelblume" } }, { type: "person", data: { displayName: "Tore Wiek" } }]);
    const m = maskieren(p, "Was muss Ilva Sandmoor an die Hausverwaltung Pustelblume zahlen?", pa);
    const e = maskieren(p, "Stadtwerke Beispielstadt GmbH\nAn Ole Fennbrink, Birkenstraße 3\nAn Stadtwerke Nordheim GmbH\nBitte zahlen.", { personen: [], stellen: [] });
    t("Enge Maske: Name in der Empfängerzeile („An …,“) wird verdeckt, eine Firma dort nicht", !/Ole|Fennbrink/.test(e.text) && /Stadtwerke Nordheim GmbH/.test(e.text), e.text);
    const ad = maskieren(p, "Er wohnt Lindenweg 12 in Kiel. Frau Ilva Sandmoor wohnt Am Mühlenweg 3b, Kiel.", { personen: [], stellen: [] });
    t("Adresse: nur Straße und Nummer, Satzanfang und Leerzeichen bleiben", /Er wohnt ⟦ADRESSE-\d+⟧ in Kiel\./.test(ad.text) && /wohnt ⟦ADRESSE-\d+⟧, Kiel/.test(ad.text) && !/Lindenweg|Mühlenweg/.test(ad.text), ad.text);
    t("Enge Maske: das Profil kennt die Personen der Akte (Einträge mit recordType)", pa.personen.includes("Ilva Sandmoor") && pa.personen.includes("Tore Wiek") && pa.stellen.includes("Hausverwaltung Pustelblume") && !/Ilva|Sandmoor/.test(m.text), `${pa.personen.join("|")} · ${m.text}`);
  }
  // Erfundene Nummern mit stimmender Prüfziffer (hier berechnet), dazu je eine mit falscher Prüfziffer.
  const mitPruef = (basis        , test                        ) => { for (let d = 0; d < 10; d++) if (test(basis + d)) return basis + d; return ""; };
  const stid = mitPruef("4715820369", istSteuerId);
  const kvnr = mitPruef("T52817364", istKvnr);
  const rvnr = mitPruef("12030481M00", istRvnr);
  const ausw = mitPruef("L01X00T47", istAusweisNr);
  t("Prüfziffern", Boolean(stid && kvnr && rvnr && ausw) && !istSteuerId(stid.slice(0, 10) + ((Number(stid[10]) + 1) % 10)) && !istKvnr(kvnr.slice(0, 9) + ((Number(kvnr[9]) + 1) % 10)), `${stid} ${kvnr} ${rvnr} ${ausw}`);
  const brief = `Sehr geehrte Frau Mara Testfeld,\nLindenweg 12, 12345 Musterstadt, geb. 03.04.1981\nSteuer-ID ${stid}, KVNR ${kvnr}, RV-Nr. ${rvnr}, Personalausweis ${ausw}\nKundennummer: KD-2024-118833, IBAN DE89 3704 0044 0532 0130 00, Tel. 0170 1234567\nDiagnose: I10.9, E11.9\nIhr Vertrag bei der Schirmchen Versicherung GmbH endet am 31.12.2026, offen 412,50 €. Gruß Ole Brink`;
  const profil              = { personen: ["Mara Testfeld"], stellen: ["Wolkenpost"] };
  const r = maskieren(p, brief, profil);
  const draussen = ["Mara", "Testfeld", "Lindenweg 12", "12345 Musterstadt", "03.04.1981", stid, kvnr, rvnr, ausw, "KD-2024-118833", "DE89", "0170 1234567", "I10.9", "E11.9", "Ole Brink"];
  const offen = draussen.filter((x) => r.text.includes(x));
  t("Verdeckt", offen.length === 0 && r.leck === null, offen.length ? `noch im Klartext: ${offen.join(", ")}` : `${r.funde.length} Stellen verdeckt`);
  t("Bleibt stehen", r.text.includes("Schirmchen Versicherung GmbH") && r.text.includes("31.12.2026") && r.text.includes("412,50 €"), "Firma mit Rechtsform, Frist und Betrag bleiben (Sortieren)");
  t("ICD mit Gruppe", /⟦ICD-\d+⟧ \[Kreislauf\]/.test(r.text) && /⟦ICD-\d+⟧ \[Stoffwechsel\]/.test(r.text), "Code verdeckt, Gruppe lesbar");
  t("Marke", r.text.startsWith(MARKE) && istPseudonymisiert(r.text), "Kopfzeile ⟦PSEUDONYMISIERT v1⟧");
  const zweimal = maskieren(p, r.text, profil, r.map, { eigenerDurchlauf: true });
  t("Nie doppelt", zweimal.schonPseudonymisiert && zweimal.text === r.text, "eigener zweiter Durchlauf ändert kein Zeichen");
  const nochmal = maskieren(p, r.text, profil, r.map);
  t("Nie doppelt, auch ohne Angabe: mit der eigenen Zuordnung bleibt jedes Zeichen gleich", !nochmal.schonPseudonymisiert && nochmal.text === r.text && nochmal.fremd === 0 && Object.keys(nochmal.map).length === Object.keys(r.map).length, nochmal.text);
  // 2.28.136 (HS5): Versichertennummer in Gruppen, Kartennummer, Straße ohne Straßenwort mitten im Satz
  const drei = maskieren(p, "Versicherte A 123 456 780, Karte 4111 1111 1111 1111 und 4111-1111-1111-1111. Sie wohnt Am Alten Markt 7 und schreibt an In der Au 14b, danach Im Winkel 9 sind Gäste.", { personen: [], stellen: [] });
  t("Versichertennummer in Gruppen, Kartennummer, Straße ohne Straßenwort", !/123 456|4111|Alten Markt|Au 14b|Winkel 9/.test(drei.text) && /⟦KVNR-1⟧/.test(drei.text) && /⟦KARTE-1⟧/.test(drei.text) && drei.leck === null, drei.text);
  const bleibt = "Am 7. Mai steht In der Anlage 3, Zum 1. Januar und Im Jahr 2026 alles. Im Mai 12 Termine, Zur Rechnung 12 und Im Vertrag 4 nichts. Am Montag 3 Stunden, Im Umkreis 5 Euro. Bestellung 4111 1111 1111 1112, Zähler 1234 5678 9012 3456.";
  const nix = maskieren(p, bleibt, { personen: [], stellen: [] });
  t("Gegenfälle bleiben lesbar (Anlage 3, Im Mai 12, Rechnung 12, Zahl ohne Prüfziffer)", nix.text === `${MARKE}\n${bleibt}`, nix.text);
  const tel = maskieren(p, "Rückruf unter (0171) 9876543 möglich. Oder ruf (0171) 98 76 543 an, ruf 01719876543 an. Bitte auf DE03 1203 0000 0000 2020 51 zahlen.", { personen: [], stellen: [] });
  t("Telefon ohne Feldwort (Klammer, am Stück), deutsche IBAN mit Lesefehler ganz", !/0171|98 ?76|DE03|1203|2020/.test(tel.text) && /auf ⟦IBAN-\d+⟧ zahlen/.test(tel.text) && tel.leck === null, tel.text);
  const rechnung = "Rechnung RE-2026-0012 vom 03.12.2026 (0,5 % Skonto) über 1.203,00 €, Artikel AB12 (05) 12 Stück, Auftrag 01234567890 offen.";
  const rn = maskieren(p, rechnung, { personen: [], stellen: [] });
  t("Rechnungsangaben bleiben lesbar", rn.text.includes("(0,5 % Skonto) über 1.203,00 €") && rn.text.includes("(05) 12 Stück, Auftrag 01234567890 offen."), rn.text);
  // 2.28.136: Platzhalter und Kopfzeile einer fremden Unterlage schalten die Maske nicht ab
  const offenerBrief = "Herrn Jorin Distelkamp\nFliederweg 7, 24103 Kiel\nIBAN DE89 3704 0044 0532 0130 00\nBitte an Herrn Jorin Distelkamp.";
  const klarDrin = (x        ) => ["Jorin", "Distelkamp", "Fliederweg", "DE89", "0532"].filter((w) => x.includes(w));
  const leer              = { personen: [], stellen: [] };
  for (const [was, vor] of [["drei fremde Platzhalter", "⟦X-1⟧ ⟦X-2⟧ ⟦X-3⟧\n"], ["fremde Kopfzeile", `${MARKE}\n`], ["fremde Kopfzeile mit Text darin", "⟦PSEUDONYMISIERT Jorin Distelkamp⟧\n"], ["Platzhalter bekannter Art", "⟦NAME-1⟧ ⟦NAME-2⟧ ⟦IBAN-1⟧\n"], ["erste Schreibweise", "[[NAME_1]] [[NAME_2]] [[IBAN_1]]\n"], ["einzelne Klammern", "⟦⟦ ⟧ ⟦ "]]         ) {
    const f = maskieren(p, vor + offenerBrief + (was === "einzelne Klammern" ? " ⟧ ⟧" : ""), leer);
    t(`Fremde Unterlage (${was}) wird ganz verdeckt`, klarDrin(f.text).length === 0 && !f.schonPseudonymisiert && f.leck === null && f.text.indexOf(MARKE) === 0 && f.text.lastIndexOf(MARKE) === 0 && (f.text.slice(MARKE.length).match(TOKEN_G) || []).every((k) => k in f.map), f.text);
  }
  const innen = maskieren(p, "Zahlbar an ⟦Herrn Jorin Distelkamp⟧, IBAN ⟦DE89 3704 0044 0532 0130 00⟧.", leer);
  t("Angaben in fremden Klammern werden verdeckt", klarDrin(innen.text).length === 0, innen.text);
  const eins = maskieren(p, "Herrn Ole Brink, Lindenweg 12, 12345 Musterstadt", leer);
  const dazu = maskieren(p, `${Object.keys(eins.map).slice(0, 3).join(" ")}\n${offenerBrief}`, leer, eins.map);
  t("Drei eigene Platzhalter und neuer Klartext: eigene bleiben, neues wird verdeckt", Object.keys(eins.map).length >= 3 && dazu.eigene === 3 && dazu.fremd === 0 && klarDrin(dazu.text).length === 0 && Object.keys(eins.map).slice(0, 3).every((k) => dazu.text.includes(k) && dazu.map[k] === eins.map[k]), dazu.text);
  const lp              = { personen: ["Jorin Distelkamp"], stellen: [] };
  t("Leck-Prüfung sieht auch in fremde Klammern", leckAusProfil("An ⟦Jorin Distelkamp⟧", lp) !== null && leckAusProfil("An ⟦NAME-1⟧ ⟧", lp) === null && leckSuchen("An ⟦Jorin Distelkamp⟧", { "⟦NAME-1⟧": "Jorin Distelkamp" }) !== null && unverdecktZeichen("⟦X-1⟧") !== null && unverdecktZeichen("IBAN DE89 3704 0044 0532 0130 00") !== null && unverdecktZeichen("IBAN DE88 3704 0044 0532 0130 00, Platzhalter wie ⟦NAME-1⟧, ⟦TYP-n⟧") === null, "Klammern, unbekannte Arten, IBAN");
  const tokName = Object.keys(r.map).find((k) => r.map[k] === "Mara Testfeld") || "";
  const zur = zurueckfuehren(p, `${MARKE}\nLiebe ${tokName}, Ihre Steuer-ID ist bekannt. ⟦NAME-99⟧`, r.map);
  t("Zurückführen", zur.text.startsWith("Liebe Mara Testfeld,") && zur.offen.join() === "⟦NAME-99⟧", zur.text);
  const stelle = maskieren(p, "Schreiben der Wolkenpost an Herrn Brandt.", profil);
  t("Stelle aus der Akte bleibt", stelle.text.includes("Wolkenpost") && !stelle.text.includes("Brandt"), stelle.text);
  const klein = maskieren(p, "Rechnung von Heike Sommer e.K., Inhaberin Heike Sommer.", { personen: [], stellen: [] });
  t("Kleinunternehmen verdeckt", !klein.text.includes("Sommer"), klein.text);
  const satz = maskieren(p, "Bei Fragen erreichen Sie uns unter Telefon 0170 1234567. Fax: 030 / 123 456 78.", { personen: [], stellen: [] });
  t("Telefon am Satzende", !satz.text.includes("1234567") && !satz.text.includes("123 456 78") && satz.leck === null, satz.text);
  const ruf = maskieren(p, "Passt der 10.12.? Rückruf 0170 1234567. Oder +49 30 1234567! IBAN DE89 3704 0044 0532 0130 00. Am 01.01.2027. Rechnung 2026-0045678.", { personen: [], stellen: [] });
  t("Rufnummer ohne Stichwort am Satzende", !ruf.text.includes("1234567") && ruf.text.includes("10.12.") && ruf.text.includes("01.01.2027") && !ruf.text.includes("0532 0130") && (ruf.text.match(/⟦TELEFON-/g) || []).length === 2 && ruf.leck === null, ruf.text);
  // Ein gelernter Name gilt nur als ganzes Wort (Klaus 28.11.2026: „Stadtwerke ⟦NAME-2⟧stadt“).
  const gelernt = maskieren(p, "Stadtwerke Beispielstadt, Frau Beispiel ruft an.", { personen: [], stellen: ["Stadtwerke Beispielstadt"] }, { "⟦NAME-2⟧": "Beispiel" });
  t("Gelernter Name nur als ganzes Wort", gelernt.text.includes("Stadtwerke Beispielstadt") && gelernt.text.includes("Frau ⟦NAME-2⟧"), gelernt.text);
  // Gerätetest 29.11.2026 (erfundene Werte): Vorname allein, Straße aus der Texterkennung, Kfz-Kennzeichen.
  const ocr = "Stadtwerke Beispielstadt GmbH\nHerrn\nMara Testfeld\nÄ rmelweg 4b\n12345 Musterstadt\nKontoinhaber Mara Testfeld\nAuch Ä rmelweg14 und B ä renstraße 7 a.\nKennzeichen: XY AB 1234 XY C 1932, dazu XY-AB 77E.\nMit freundlichen Grüßen\nMara Testfeld\nMara ruft am 03.11.2026 an, offen 412,50 €.";
  const g = maskieren(p, ocr, { personen: [], stellen: [] });
  const noch = ["Mara", "Testfeld", "rmelweg", "Ärmelweg", "Bärenstraße", "XY AB 1234", "XY C 1932", "XY-AB 77E"].filter((x) => g.text.includes(x));
  t("Vorname allein, Straße aus der Texterkennung, Kennzeichen", noch.length === 0 && g.leck === null && /⟦KENNZEICHEN-\d+⟧/.test(g.text), noch.length ? `noch im Klartext: ${noch.join(", ")}` : g.text.replace(/\n/g, " / "));
  t("Firma, Datum, Betrag bleiben", g.text.includes("Stadtwerke Beispielstadt GmbH") && g.text.includes("03.11.2026") && g.text.includes("412,50 €"), "Firma mit Rechtsform, Datum, Betrag");
  // 2.28.115 (Probe „Mit KI einordnen“): Anschrift „Familie Vorname Nachname“ ging unverdeckt hinaus; „Familie & Personen“ bleibt.
  { const f = maskieren(p, "Stadtwerke Nordheim · Werkstraße 1\nFamilie Ilka Wendhaus\nBirkenweg 3\nAn Familie Sternrode\nBereich Familie & Personen, Familie gemeinsam.", { personen: [], stellen: [] });
    const noch = ["Ilka", "Wendhaus", "Sternrode"].filter((x) => f.text.includes(x));
    t("Anschrift „Familie …“", !noch.length && f.text.includes("Familie & Personen") && f.text.includes("Familie gemeinsam") && f.text.includes("Stadtwerke Nordheim"), noch.length ? `noch im Klartext: ${noch.join(", ")}` : f.text.replace(/\n/g, " / ")); }
  // Nachname aus einem früheren Text gelernt: der Vorname davor wurde nicht mehr erkannt („Herrn Klaus ⟦NAME-11⟧“).
  const frueher = maskieren(p, "Herrn Mara Testfeld\nGruß Mara", { personen: [], stellen: [] }, { "⟦NAME-11⟧": "Testfeld" });
  t("Vorname vor gelerntem Nachnamen", !frueher.text.includes("Mara") && frueher.text.includes("⟦NAME-11⟧"), frueher.text.replace(/\n/g, " / "));
  // Steuer-ID mit Feldwort, auch ohne stimmende Prüfziffer (Lesefehler, erfundene Bescheinigung) – ohne Feldwort weiter nur mit Prüfziffer
  const lst = maskieren(p, "Lohnsteuerbescheinigung 2025\nIdentifikationsnummer 12 345 678 901\nSteuer-ID: 98765432109\nAuftrag 12345678901", { personen: [], stellen: [] });
  t("Steuer-ID mit Feldwort (ohne Prüfziffer)", !lst.text.includes("12 345 678 901") && !lst.text.includes("98765432109") && lst.text.includes("Auftrag 12345678901") && /⟦STEUERID-\d+⟧/.test(lst.text), lst.text.replace(/\n/g, " / "));
  const nicht = maskieren(p, "Nach § 37 SGB V 12 Wochen, KW 12, DIN EN 1234, Kfz-Steuer 2026. Die Haus über Nacht. Frau Sonnig grüßt.", { personen: [], stellen: [], nieVerdecken: ["Frau Sonnig"] });
  t("Keine Fehlalarme", !/KENNZEICHEN|ADRESSE/.test(nicht.text) && nicht.text.includes("Haus über") && nicht.text.includes("Sonnig"), nicht.text);
  const gemein = maskieren(p, "Laborwerte vom 23.10.2026. Alle Werte im Referenzbereich, Rabatt auf alle Sofas. Post an mara.testfeld@example.org, Frau Mara Testfeld.", { personen: [], stellen: [] });
  t("Allerweltswort wird kein Namensteil", gemein.text.includes("auf alle Sofas") && !gemein.text.includes("Testfeld") && !Object.values(gemein.map).some((v) => /^(?:alle|Alle|Werte)$/.test(v)), gemein.text);
  const unsichText = "Ihr Versicherungsschein Hausrat am 03.12.2026. Anbei Ihren Versicherungsschein, Frau Lea Testfeld.";
  const unsich = maskieren(p, unsichText, { personen: [], stellen: [] });
  const unsich2 = maskieren(p, unsichText, { personen: [], stellen: [] }, unsich.map); // zweiter Durchgang mit gemerkter Zuordnung
  t("Unsichere Zwei-Wort-Namen werden nicht zerlegt", [unsich, unsich2].every((r) => r.text.includes("Ihren Versicherungsschein,") && !r.text.includes("Testfeld")), unsich2.text);
  t("Leck: nur als Wort, auch gebeugt", leckSuchen("Die Annahme liegt vor.", { "⟦NAME-1⟧": "Anna" }) === null && leckSuchen("Brief an Mara Testfelds Bank", { "⟦NAME-1⟧": "Mara Testfeld" }) === "Mara Testfeld" && leckSuchen("Gruß Anna", { "⟦NAME-1⟧": "Anna" }) === "Anna", "„Annahme“ ist kein Leck, „Testfelds“ schon");
  // Enge Maske (Klaus 01.12.2026): nur Angaben zu Personen; Bereiche, Titel, Betreff, Firmen und Behörden bleiben lesbar.
  const engText = "Bereiche: Arzt Befund / Nebenkosten Reparatur · Energie Versorgung\nTitel: Nebenkostenabrechnung Hausverwaltung 2025\nAbsender: Hausverwaltung Beispiel GmbH, Finanzamt Musterstadt\nBetreff: Termin Belegeinsicht Dezember\nMieterin: Mara Testfeld, Lindenweg 12, 12345 Musterstadt\nNachzahlung 184,20 € bis 15.12.2026, Rückruf 0170 1234567.";
  const eng = maskieren(p, engText, { personen: ["Mara Testfeld"], stellen: [] });
  const engBleibt = ["Arzt Befund", "Nebenkosten Reparatur", "Energie Versorgung", "Nebenkostenabrechnung Hausverwaltung 2025", "Hausverwaltung Beispiel GmbH", "Finanzamt Musterstadt", "Termin Belegeinsicht Dezember", "184,20 €", "15.12.2026"].filter((x) => !eng.text.includes(x));
  const engWeg = ["Mara", "Testfeld", "Lindenweg 12", "0170 1234567"].filter((x) => eng.text.includes(x));
  t("Enge Maske: Bereiche, Titel, Betreff, Firma, Behörde bleiben lesbar", engBleibt.length === 0, engBleibt.length ? `verdeckt: ${engBleibt.join(", ")}` : "neun Angaben lesbar");
  t("Enge Maske: Person, Anschrift, Telefon bleiben verdeckt", engWeg.length === 0 && eng.leck === null, engWeg.length ? `noch im Klartext: ${engWeg.join(", ")}` : eng.text.replace(/\n/g, " / "));
  const imTitel = maskieren(p, "Titel: Abrechnung Mara Testfeld 2025 · Testfeld Bau GmbH", { personen: ["Mara Testfeld"], stellen: [] });
  t("Enge Maske: im Titel und in einer Firma wird nur der bekannte Name verdeckt", !/Mara|Testfeld/.test(imTitel.text) && /Titel: Abrechnung ⟦[A-Z]+-\d+⟧ 2025/.test(imTitel.text) && imTitel.text.includes("Bau GmbH"), imTitel.text);
  const stelleName = maskieren(p, "Befund von Dr. med. Lena Vogel, Praxis am Markt.\nViele Grüße\nOle Brink\n\nGruß Tom Kiesel", { personen: [], stellen: [] });
  t("Enge Maske: Name nach Titel und unter der Grußformel wird verdeckt", !/Lena|Vogel|Ole|Brink|Tom|Kiesel/.test(stelleName.text) && stelleName.text.includes("Praxis am Markt"), stelleName.text.replace(/\n/g, " / "));
  const fremd = maskieren(p, "Gespräch mit Jonas Kiefer am 03.11.2026 wegen der Heizung.", { personen: [], stellen: [] });
  t("Enge Maske: fremder Name ohne Anrede bleibt lesbar und wird als „möglich“ gemeldet (benannte Grenze)", fremd.text.includes("Jonas Kiefer") && fremd.moeglich.includes("Jonas Kiefer") && fremd.unsicher.length === 0, `möglich: ${fremd.moeglich.join(", ")}`);
  // Ohne Akte-Profil (Datei-Organizer, Befund 10.12.2026): Namen nach Grußformel mit Komma, Empfängerzeile „An:“, Vertragsparteien
  // „zwischen … und …“ – vorher blieben sie lesbar (nur „möglich“). Erfundene Briefe; Firmen mit Rechtsform und Stellen bleiben lesbar.
  { const briefe = [
      "Sehr geehrte Damen und Herren,\nanbei die Abrechnung 2025, Nachzahlung 184,20 € bis 15.12.2026.\nMit freundlichen Grüßen Ole Brink, Hausverwaltung Pustelblume GmbH, Werkstraße 1",
      "An: Mara Testfeld, Lindenweg 12\nBetreff: Kündigung zum 31.01.2027\nViele Grüße Jens Holt; Stadtwerke Nordheim",
      "Mietvertrag zwischen Ole Brink und Mara Testfeld über die Wohnung im 2. OG.\nVereinbarung zwischen Herrn Jens Holt und Frau Ina Morr vom 03.11.2026.",
      "z. Hd.: Ina Morr\nGruß Tilo Saathoff.",
      "Liebe Kora Lindqvist,\nder Beitrag wird eingezogen.\nHallo Herr Bent Okafor!\nSehr geehrte Damen und Herren,",
    ];
    const namen = ["Ole", "Brink", "Mara", "Testfeld", "Jens", "Holt", "Ina", "Morr", "Tilo", "Saathoff", "Kora", "Lindqvist", "Bent", "Okafor"];
    const leer = { personen: [], stellen: [] };
    const aus = briefe.map((b) => maskieren(p, b, leer));
    const offen = namen.filter((n) => aus.some((r) => new RegExp(`(?<![\\p{L}])${n}(?![\\p{L}])`, "u").test(r.text)));
    t("Ohne Profil: Grußformel mit Komma, Anrede („Liebe …,“), „An:“, „zwischen … und …“ – kein Name bleibt lesbar", offen.length === 0 && aus.every((r) => r.leck === null), offen.length ? `noch im Klartext: ${offen.join(", ")}` : aus.map((r) => r.text.split("\n").slice(1).join(" / ")).join(" ‖ "));
    const bleib = ["Hausverwaltung Pustelblume GmbH", "Stadtwerke Nordheim", "184,20 €", "15.12.2026", "31.01.2027", "03.11.2026", "Mietvertrag zwischen", "Vereinbarung zwischen"].filter((x) => !aus.some((r) => r.text.includes(x)));
    t("Ohne Profil: Firmen, Beträge, Daten bleiben lesbar", bleib.length === 0, bleib.length ? `verdeckt: ${bleib.join(", ")}` : "Firma, Stelle, Beträge, Daten lesbar");
    const firmen = maskieren(p, "Vertrag zwischen Stadtwerke Nordheim und Mara Testfeld. Vertrag zwischen Hausverwaltung Pustelblume und Ilva Sandmoor. Vertrag zwischen Kiel Holz GmbH und Tore Wiek.\nMit freundlichen Grüßen Ole Brink GmbH, Werkstraße 1\nMit freundlichen Grüßen Ihre Stadtwerke Nordheim, Kundenservice", leer);
    const fBleibt = ["Stadtwerke Nordheim und", "Hausverwaltung Pustelblume und", "Kiel Holz GmbH", "Ole Brink GmbH", "Ihre Stadtwerke Nordheim", "Hausverwaltung"].filter((x) => !firmen.text.includes(x));
    const fWeg = ["Mara", "Testfeld", "Ilva", "Sandmoor", "Tore", "Wiek"].filter((x) => firmen.text.includes(x));
    t("Ohne Profil: Firma/Stelle als Vertragspartei oder mit Rechtsform nach dem Gruß bleibt lesbar", !fBleibt.length && !fWeg.length, fBleibt.length ? `verdeckt: ${fBleibt.join(", ")}` : fWeg.length ? `noch im Klartext: ${fWeg.join(", ")}` : firmen.text.replace(/\n/g, " / ")); }
  t("Umlaute der Texterkennung", ocrUmlauteZusammen("M ä rchenweg14, Ä rmelweg 4b, Haus über") === "Märchenweg14, Ärmelweg 4b, Haus über", ocrUmlauteZusammen("M ä rchenweg14, Ä rmelweg 4b"));
  // ── 2.28.123 Härtung (HS4/DO: Lecks aus einem echten Organizer-Auftrag) – nur erfundene Angaben; je Fall die Gegenprobe alter Stand ──
  {
    const leer              = { personen: [], stellen: [] };
    const faelle                                                                                                         = [
      { was: "NACHNAME, Vorname in GROSS", text: "Lohnsteuerbescheinigung 2025\nMUSTERMANN, Erika\nLindenweg 3\n24103 Kiel", profil: leer, weg: ["MUSTERMANN", "Erika"] },
      { was: "Formularfeld, Wert in der nächsten Zeile („01: Name“)", text: "01: Name\nWOLKENSTEIN\n02: Vorname\nIlka\n05: Geburtsort\nBeispielstadt", profil: leer, weg: ["WOLKENSTEIN", "Ilka", "Beispielstadt"] },
      { was: "Felder in einer Zeile, Geburtsdatum TT.MM.JJ und Geburtsort", text: "Name: Sandmoor  Vorname: Tore  geb. 12.03.61 in Musterdorf", profil: leer, weg: ["Sandmoor", "Tore", "12.03.61", "Musterdorf"] },
      { was: "Konto und BLZ", text: "Überweisung auf Konto-Nr. 1234567, BLZ 210 501 70, Sparkasse", profil: leer, weg: ["1234567", "210 501 70"] },
      { was: "IBAN mit Leerzeichen und Lesefehler", text: "IBAN: DE12 3456 789O 1234 5678 90", profil: leer, weg: ["DE12", "5678 90"] },
      { was: "alte Straßen (GROSS, ohne Straßenwort)", text: "früher wohnhaft Am Markt 5, 24937 Flensburg; davor HAUPTSTR. 12", profil: leer, weg: ["Am Markt 5", "HAUPTSTR. 12"] },
      { was: "nummerierte Felder ohne Feldwort („01:“ … „05:“)", text: "Mitteilung Steuer-Identifikationsnummer\n01: BRINKHOLM\n02: 15.08.1972\n05: Jesper\n06: 1234 Abschlag", profil: leer, weg: ["BRINKHOLM", "Jesper"] },
      { was: "Ort direkt hinter dem Geburtsdatum, Straße mit „E1“", text: "Geburtsdatum: 03.04.58 Musterhausen\nAnschrift Lindenweg E1, 24103 Kiel", profil: leer, weg: ["03.04.58", "Musterhausen", "Lindenweg E1"] },
      { was: "Konto/Bankleitzahl mit Leerzeichen vor dem Doppelpunkt", text: "Kontonummer : 1600123456\nBankleitzahl : 250 501 80", profil: leer, weg: ["1600123456", "250 501 80"] },
      { was: "Teil eines im selben Auftrag schon verdeckten Namens (anderer Text)", text: "Rückfrage zu BRINKHOLMS Antrag, Jesper ruft an.", profil: leer, weg: ["BRINKHOLM", "Jesper"], map: { "⟦NAME-1⟧": "Jesper Brinkholm" } },
      { was: "Versicherungsnummer mit Geburtsdatum und -ort dahinter (Lohnabrechnung)", text: "Versicherungsnummer 00 120368 M 000 08.11.68 Beispielhausen\nBrutto 3.000,00", profil: leer, weg: ["120368", "08.11.68", "Beispielhausen"] },
      { was: "Straßenname allein, nachdem die Anschrift erkannt ist", text: "Lindenweg E1\nfrüher:\nLindenweg\nWeg 30", profil: leer, weg: ["Lindenweg"] },
      { was: "Name aus der Akte in GROSS und mit Lesefehler", text: "WENDHAUS, OLE\nOle VVendhaus, Birkenweg 3", profil: { personen: ["Ole Wendhaus"], stellen: [] }, weg: ["WENDHAUS", "OLE", "VVendhaus"] },
    ];
    const alt = (globalThis                                    );
    for (const f of faelle) {
      const r = maskieren(p, f.text, f.profil, { ...(f.map || {}) });
      const noch = f.weg.filter((w) => r.text.toLowerCase().includes(w.toLowerCase()));
      alt.__maskeHaertungAus = true; const g = maskieren(p, f.text, f.profil, { ...(f.map || {}) }); delete alt.__maskeHaertungAus;
      const gNoch = f.weg.filter((w) => g.text.toLowerCase().includes(w.toLowerCase()));
      t(`Härtung: ${f.was}`, noch.length === 0 && r.leck === null && gNoch.length > 0, noch.length ? `noch im Klartext: ${noch.join(", ")}` : `verdeckt; Gegenprobe alter Stand: ${gNoch.join(", ")} lesbar`);
    }
    const bleibt = maskieren(p, "Name des Arbeitgebers: Stadtwerke Beispielstadt GmbH\nKiel, den 12.03.2026\nIm Jahr 2020 fällig: 412,50 € bis 30.12.2026. Kontoauszug folgt.", leer);
    t("Härtung: Firma, Ort mit Datum, Jahr, Betrag und Frist bleiben lesbar", ["Stadtwerke Beispielstadt GmbH", "Kiel, den 12.03.2026", "Im Jahr 2020", "412,50 €", "30.12.2026", "Kontoauszug"].every((w) => bleibt.text.includes(w)), bleibt.text.replace(/\n/g, " / "));
    // Wächter: ein Namensteil der Akte, den kein Muster fängt („Wendhaus-Stiftung“ in GROSS ohne Komma), blockiert das Hinausgehen.
    const w = leckAusProfil("Spende an WENDHAUSSTIFTUNG und WENDHAUS e.V.", { personen: ["Ole Wendhaus"], stellen: [] });
    t("Härtung: Leck-Wächter aus der Akte (ohne Groß-/Kleinschreibung)", w === "Wendhaus" && leckAusProfil("Spende an ⟦NAME-1⟧ e.V.", { personen: ["Ole Wendhaus"], stellen: [] }) === null, String(w));
  }
  // ── 2.28.123 zweite Härtung (unabhängige Prüfung, HS4): Rückschritte 8/9 und Lücken 7 – erfunden; Gegenprobe Stand #413 (__maske2Aus) ──
  {
    const leer              = { personen: [], stellen: [] }, tore              = { personen: ["Tore Sandmoor"], stellen: [] };
    const faelle                                                                                                                       = [
      { was: "BZSt: Beschriftung hinter „0n:“ ist kein Name, Wert in der Folgezeile", text: "01: Familienname\nDISTELKAMP\n02: Frühere Namen\n\n03: Doktorgrad\n\n04: Vorname\nTore\n05: Geschlecht\nmännlich", profil: leer, weg: ["DISTELKAMP", "Tore"], bleibt: ["Frühere Namen", "Doktorgrad", "Geschlecht"] },
      { was: "Tabellenkopf: Werte der Reihe nach unter den Beschriftungen", text: "Name\nVorname\nGeburtsdatum\nGeburtsort\nSandmoor\nTore\n12.03.1961\nBeispielhausen", profil: leer, weg: ["Sandmoor", "Tore", "12.03.1961", "Beispielhausen"], bleibt: ["Name", "Vorname", "Geburtsdatum", "Geburtsort"] },
      { was: "Kleingeschriebenes ist nie ein Name („wie oben“, „ja“)", text: "Name: wie oben\nKind: ja\nWie oben beschrieben, ja.", profil: leer, weg: [], bleibt: ["wie oben", "Wie oben beschrieben, ja", "Kind: ja"] },
      { was: "Leck-Wächter: „ernst“ klein ist kein Leck zu „Ernst Lange“", text: "Ihr Anliegen ist uns ernst und wichtig.", profil: { personen: ["Ernst Lange"], stellen: [] }, weg: [], bleibt: ["ernst und wichtig"] },
      { was: "Anschriftblock: Zeile mit Hausnummer über „PLZ Ort“ ist die Straße", text: "Herrn\nTore Sandmoor\nLerchenstieg 14\n24999 Beispielhausen", profil: leer, weg: ["Tore", "Sandmoor", "Lerchenstieg 14"], bleibt: [] },
      { was: "Feld „Straße, Hausnummer“", text: "Straße, Hausnummer: Lerchenstieg 14", profil: leer, weg: ["Lerchenstieg 14"], bleibt: [], ohneGegenprobe: true },
      { was: "GROSS nach „Herrn“ und „für“", text: "Herrn TORE SANDMOOR\nAuszahlung für KALLE DISTELKAMP", profil: leer, weg: ["TORE", "SANDMOOR", "KALLE", "DISTELKAMP"], bleibt: [] },
      { was: "Feld ohne Doppelpunkt, Titel nach „Herrn“", text: "Name, Vorname Sandmoor, Tore\nArbeitnehmer Kalle Distelkamp\nHerrn Amtsrat\nWendhaus", profil: leer, weg: ["Sandmoor", "Tore", "Kalle", "Distelkamp", "Wendhaus"], bleibt: ["Name, Vorname", "Arbeitnehmer", "Amtsrat"] },
      { was: "Lesefehler, Trennstrich, gesperrte Schrift (Name aus der Akte)", text: "SANDM00R · S a n d m o o r · Sand-\nmoor · Sandrnoor", profil: tore, weg: ["SANDM00R", "S a n d m o o r", "Sand-\nmoor", "Sandrnoor"], bleibt: [] },
      { was: "Geburt: Tag und Ort, Monatsname, „*“, „Geb.Dat. 120361“, „geb. Name“", text: "Tag und Ort der Geburt\n12.03.1961 Beispielhausen\ngeboren am 3. April 1958 in Musterdorf\n*12.03.1961\nGeb.Dat. 120361\ngeb. Distelkamp", profil: leer, weg: ["12.03.1961", "Beispielhausen", "3. April 1958", "Musterdorf", "120361", "Distelkamp"], bleibt: ["Tag und Ort der Geburt"] },
      { was: "Arzt: Titel in GROSS, „Dres. A und B“, „Arzt:/Ärztin:“", text: "Überweisung von DR. MED. ENNO DISTELKAMP, Facharzt\nGemeinschaftspraxis Dres. Rabenhorst und Quittenbach\nArzt: Brinkholm\nÄrztin: Wiebke Sandmoor", profil: leer, weg: ["ENNO", "DISTELKAMP", "Rabenhorst", "Quittenbach", "Brinkholm", "Wiebke", "Sandmoor"], bleibt: ["Facharzt", "Gemeinschaftspraxis", "Arzt:", "Ärztin:"] },
      { was: "BZSt-Schreiben: „0n: Beschriftung“ mit Wert darunter, fremde Beschriftung bleibt", text: "01: Familienname\nQUITTENBAUM\n02: Frühere Namen\nDISTELKAMP\n05: Ordensname/Künstlername\n09: Zuständige Finanzbehörden\nBeispielstadt", profil: leer, weg: ["QUITTENBAUM", "DISTELKAMP"], bleibt: ["Frühere Namen", "Zuständige Finanzbehörden", "Beispielstadt"] },
      { was: "Familie im Lebenslauf: „verheiratet mit …“, „Enno, geb. 1982“; „Sachbearbeiterin Lohnbuchhaltung“ bleibt", text: "Name: Ilka Wolkenstein\nverheiratet mit Tjark Wolkenstein, zwei Kinder (Enno, geb. 1982, und Friedlinde, geb. 1985)\n1980 – 1995 Sachbearbeiterin Lohnbuchhaltung", profil: leer, weg: ["Ilka", "Tjark", "Enno", "Friedlinde"], bleibt: ["Lohnbuchhaltung"] },
      { was: "„Verordnung Physiotherapie“ ist kein Name", text: "Verordnung Physiotherapie\n6x Krankengymnastik", profil: leer, weg: [], bleibt: ["Verordnung Physiotherapie"], ohneGegenprobe: true },
      { was: "Nummern mit Feldwort trotz Prüfziffer, Konto-Tabelle, IBAN mit O, Tel. (…)", text: "ID-Nr. 12 345 678 901\nVers.-Nr. 12 120361 S 004\nBankverbindung: 1234567\nBLZ Konto\n210 501 70 7654321\nDE89 37O4 0044 0532 O130 00\nTel. (04321) 123456", profil: leer, weg: ["12 345 678 901", "120361", "1234567", "7654321", "37O4", "O130", "123456"], bleibt: ["BLZ Konto"] },
    ];
    const alt = globalThis                             ;
    for (const f of faelle) {
      const r = maskieren(p, f.text, f.profil); const x = r.text.replace(/^⟦PSEUDONYMISIERT[^\n]*\n/, "");
      const noch = f.weg.filter((w) => x.toLowerCase().includes(w.toLowerCase())), zuViel = f.bleibt.filter((w) => !x.includes(w));
      alt.__maske2Aus = true; const g = maskieren(p, f.text, f.profil).text.replace(/^⟦PSEUDONYMISIERT[^\n]*\n/, ""); delete alt.__maske2Aus;
      const gRot = f.weg.some((w) => g.toLowerCase().includes(w.toLowerCase())) || f.bleibt.some((w) => !g.includes(w)) || (f.profil.personen[0] === "Ernst Lange");
      t(`Härtung 2: ${f.was}`, !noch.length && !zuViel.length && r.leck === null && (f.ohneGegenprobe || gRot), noch.length || zuViel.length ? `noch: ${noch.join(", ")} · zu viel: ${zuViel.join(", ")} · leck: ${r.leck}` : f.ohneGegenprobe ? "verdeckt" : "verdeckt; Gegenprobe Stand #413 rot");
    }
    alt.__maske2Aus = true; const lAlt = leckAusProfil("Ihr Anliegen ist uns ernst.", { personen: ["Ernst Lange"], stellen: [] }); delete alt.__maske2Aus;
    t("Härtung 2: Wächter ohne Fehlalarm bei Kleinschreibung, GROSS bleibt Leck", leckAusProfil("Ihr Anliegen ist uns ernst.", { personen: ["Ernst Lange"], stellen: [] }) === null && leckAusProfil("Zahlung an ERNST LANGE", { personen: ["Ernst Lange"], stellen: [] }) !== null && lAlt === "Ernst", `alt: ${lAlt}`);
  }
  // ── 2.28.123 Runde 3 (Prüfung Runde 2: die Maske verdeckte zu viel) – erfunden; Gegenprobe Stand c36510b (__maske3Aus) ──
  {
    const leer              = { personen: [], stellen: [] };
    const faelle                                                                                                                       = [
      { was: "H1 Beschriftung, Leerraum, Wert in einer Zeile", text: "Name    Sandmoor\nVorname   Tore\nGeburtsdatum  12.03.1961\nArbeitnehmer   Kalle Distelkamp\nSteuerklasse 3\nDie Steuerklasse wurde geändert.", profil: leer, weg: ["Sandmoor", "Tore", "Kalle", "Distelkamp"], bleibt: ["Geburtsdatum", "Steuerklasse 3", "Die Steuerklasse"] },
      { was: "H2 Formwörter sind keine Namen", text: "Steuerpflichtiger Arbeitslohn   48.312,40\nVersicherte Personen\nKontoinhaber\nKreditinstitut\nName\nBeruf\nArbeitgeber\nAngaben zur Person\nsteuerpflichtiger Erwerb 12.000", profil: leer, weg: [], bleibt: ["Arbeitslohn", "Personen", "Kreditinstitut", "Beruf", "Arbeitgeber", "Angaben zur Person", "Erwerb"] },
      { was: "M1 nur das Paar vor dem bekannten Nachnamen", text: "Name: Ilka Wolkenstein\nIhr Hausarzt Wolkenstein, verheiratet mit Tjark Wolkenstein.\nDer Hausarzt hat die Akte.", profil: leer, weg: ["Ilka", "Tjark"], bleibt: ["Der Hausarzt hat die Akte"] },
      { was: "M2 „für“ + GROSS, „geb.“ + Fachwort, Datum in der Zukunft", text: "Abrechnung für MONAT MÄRZ\nAnmeldung für LOHNSTEUER ANMELDUNG\nZinsbindung geb. Sollzins 3,1 %\n*01.01.2099 Änderung der Bedingungen", profil: leer, weg: [], bleibt: ["MONAT MÄRZ", "LOHNSTEUER ANMELDUNG", "Sollzins", "01.01.2099"] },
      { was: "M3 Hauptwort mit Artikel, „Kleines“ ist nicht „Klein“", text: "Kleines Blutbild unauffällig. Der Bauer liefert Milch.", profil: { personen: ["Rosa Klein", "Klaus Bauer"], stellen: [] }, weg: [], bleibt: ["Kleines Blutbild"], ohneGegenprobe: true }, // „Der Bauer liefert“: seit Runde 4 (N1) verdeckt – Familien-/Berufsname, im Zweifel verdecken
      { was: "Niedrig: Dipl.-Med., …praxis, Apotheke mit Namen", text: "Dipl.-Med. Wiebke Sandmoor\nZahnarztpraxis Rabenhorst\nApotheke Quittenbach", profil: leer, weg: ["Wiebke", "Sandmoor", "Rabenhorst", "Quittenbach"], bleibt: ["Zahnarztpraxis", "Apotheke"] },
      { was: "Übersicht (HS4): GROSS-Name unter Formularkopf, Versicherungsnehmer; Überschriften bleiben", text: "LOHNSTEUERKARTE 1988\nDISTELKAMP JOOST\nSteuerklasse III\nVersicherungsnehmer: Jonte Möwenfeld\nLETZTE MAHNUNG\nBITTE BEACHTEN\nWICHTIGE INFORMATION", profil: leer, weg: ["DISTELKAMP", "JOOST", "Jonte", "Möwenfeld"], bleibt: ["LOHNSTEUERKARTE 1988", "Steuerklasse III", "Versicherungsnehmer:", "LETZTE MAHNUNG", "BITTE BEACHTEN", "WICHTIGE INFORMATION"] },
    ];
    const alt = globalThis                             ;
    for (const f of faelle) {
      const x = maskieren(p, f.text, f.profil).text.replace(/^⟦PSEUDONYMISIERT[^\n]*\n/, "");
      const noch = f.weg.filter((w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, "u").test(x)), zuViel = f.bleibt.filter((w) => !x.includes(w));
      alt.__maske3Aus = true; const g = maskieren(p, f.text, f.profil).text.replace(/^⟦PSEUDONYMISIERT[^\n]*\n/, ""); delete alt.__maske3Aus;
      const gRot = f.ohneGegenprobe || f.weg.some((w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, "u").test(g)) || f.bleibt.some((w) => !g.includes(w));
      t(`Runde 3: ${f.was}`, !noch.length && !zuViel.length && gRot, noch.length || zuViel.length ? `noch: ${noch.join(", ")} · zu viel: ${zuViel.join(", ")}` : "richtig; Gegenprobe Stand c36510b rot");
    }
    // Fachwort-Probe des Organizers (15 Prüfungen, erfunden): zwei Briefe in EINEM Auftrag (gemeinsame Zuordnung), ohne und mit Profil.
    {
      const d1 = "Ausdruck der elektronischen Lohnsteuerbescheinigung für 2023\nWerbetechnik Sonnenschein GmbH, Industriestraße 4, 12345 Beispielstadt\nHerrn Jonas Feldmark\nAhornweg 7\n54321 Probehausen\nDauer des Dienstverhältnisses 01.01.-31.12.\nSteuerklasse Faktor\nKinderfreibeträge 1,0\nKirchensteuermerkmale rk\nBruttoarbeitslohn einschl. Sachbezüge 38.400,00\nEinbehaltene Lohnsteuer 4.812,00\nEinbehaltener Solidaritätszuschlag 0,00\nEinbehaltene Kirchensteuer des Arbeitnehmers 385,00\nArbeitslohn Steuerklasse\nArbeitgeberanteil zur Rentenversicherung 3.571,20\nFinanzamt Beispielstadt Mitte\nIdentifikationsnummer 12 345 678 901";
      const d2 = "Kunstwerk Werbetechnik GmbH\nEntgeltabrechnung November 2026\nHerrn Jonas Feldmark\nPersonalnummer 0815\nGesamtbrutto 3.210,00\nSteuerrechtliche Abzüge Lohnsteuer 312,00\nSozialversicherung Arbeitnehmer 588,10\nAuszahlungsbetrag 2.309,90\nMit freundlichen Grüßen Greta Holmquist, Personalabteilung";
      const lesbarF = ["Steuerklasse", "Kinderfreibeträge", "Lohnsteuer", "Kirchensteuer", "Arbeitslohn", "Solidaritätszuschlag", "Einbehaltene Lohnsteuer", "Arbeitgeberanteil zur Rentenversicherung", "Entgeltabrechnung", "Gesamtbrutto", "Sozialversicherung", "Werbetechnik Sonnenschein GmbH", "Kunstwerk Werbetechnik GmbH"];
      const wegF = ["Jonas", "Feldmark", "Ahornweg 7", "Industriestraße 4", "12 345 678 901", "Greta Holmquist", "Holmquist"];
      const personenF = new Set(["Jonas Feldmark", "Greta Holmquist", "Feldmark", "Holmquist", "Jonas", "Greta"]);
      const wortIn = (x        , w        ) => new RegExp(`(?<![\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "u").test(x);
      const fehler           = [];
      for (const prof of [leer, { personen: ["Jonas Feldmark"], stellen: [] }]) {
        const a1 = maskieren(p, d1, prof, {}), a2 = maskieren(p, d2, prof, a1.map), x = `${a1.text}\n${a2.text}`;
        for (const w of lesbarF) if (!wortIn(x, w)) fehler.push(`verdeckt: ${w}`);
        if (wegF.some((w) => x.includes(w))) fehler.push(`lesbar: ${wegF.filter((w) => x.includes(w)).join(", ")}`);
        const fremd = Object.entries(a2.map).filter(([k, v]) => /^⟦NAME-\d+⟧$/.test(k) && !personenF.has(v)).map(([, v]) => v);
        if (fremd.length) fehler.push(`⟦NAME⟧ für: ${fremd.join(", ")}`);
      }
      // Klassen: Eigenschaftswort + Fachwort lesbar, Name nach Rollenwort verdeckt
      const kl = maskieren(p, "Allgemeine Mietbedingungen gelten. Private Unfallversicherung kündigen. Neuer Tarifplan ab Januar.\nSteuerpflichtiger Jonte Wiekhoff\nPflegebedürftige Alma Quellmann", leer).text;
      for (const w of ["Allgemeine Mietbedingungen", "Private Unfallversicherung", "Neuer Tarifplan"]) if (!kl.includes(w)) fehler.push(`verdeckt: ${w}`);
      for (const w of ["Wiekhoff", "Alma", "Quellmann"]) if (kl.includes(w)) fehler.push(`lesbar: ${w}`);
      t("Fachwort-Probe des Organizers: 13 Fachwörter/Firmen lesbar, 7 Angaben verdeckt, ⟦NAME⟧ nur für Personen (ohne/mit Profil); Rollenwort + Name verdeckt", fehler.length === 0, fehler.length ? fehler.join(" · ") : "15 Prüfungen ×2 grün");
    }
    // Bindestrich-Wörter (HS4/Klaus 17.12.): „Frau Müller“ verdeckt, „Müller-Thurgau“/„Müller-Milch“ lesbar, auch für die Leck-Prüfung;
    // ein Doppelname „Müller-Lüdenscheidt“ bleibt im Zweifel verdeckt (benannte Grenze: nur die feste Liste FESTE_BEGRIFFE).
    {
      const mt = "Frau Müller trinkt gern Müller-Thurgau und Müller-Milch.\nAuch Frau Müller-Lüdenscheidt kommt. Gruß, Frau Müller";
      const fehler           = [];
      for (const prof of [leer, { personen: ["Erika Müller"], stellen: [] }]) {
        const r = maskieren(p, mt, prof);
        if (!r.text.includes("Müller-Thurgau") || !r.text.includes("Müller-Milch")) fehler.push("Wein/Milch verdeckt");
        if (/Frau Müller(?![-\p{L}])/u.test(r.text) || /(?<![\p{L}])Müller-Lüdenscheidt/u.test(r.text)) fehler.push("Frau Müller lesbar");
        if (r.leck) fehler.push(`Leck gemeldet: ${r.leck}`);
        if (leckAusProfil(r.text, prof)) fehler.push("Leck-Prüfung vor dem Senden schlägt an");
      }
      const alt = globalThis                                    ; alt.__festeBegriffeAus = true;
      const g = maskieren(p, mt, leer).text; delete alt.__festeBegriffeAus;
      t("Bindestrich: „Frau Müller“ verdeckt, Müller-Thurgau und Müller-Milch lesbar (ohne/mit Profil, keine Leck-Meldung), Doppelname verdeckt", fehler.length === 0 && !g.includes("Müller-Thurgau"), fehler.length ? fehler.join(" · ") : `richtig; Gegenprobe ohne Liste: ${g.split("\n")[1]}`);
    }
    // Runde 3 der Prüfung (HS4 17.12.): nach der STELLE entscheiden. Starker Zusammenhang (Feld mit Doppelpunkt, Herr/Frau/Herrn, „, geb.“)
    // verdeckt immer, das Allerweltswort aber nur dort; Beschriftung + EIN großes Wort ohne Doppelpunkt ist ein Name (Gegenprobe Stand 65279e1).
    {
      const wort4 = (x        , w        ) => new RegExp(`(?<![\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "u").test(x);
      const f4                                                   = [
        ["Name: Neuhaus\nVorname: Tore", leer, ["Neuhaus", "Tore"], []],
        ["Kontoinhaber: Malte Hartung\nIBAN folgt", leer, ["Malte", "Hartung"], []],
        ["Versicherter: Jesper Hornung", leer, ["Jesper", "Hornung"], []],
        ["Erika Sandmoor, geb. Neuhaus\nZinsbindung geb. Sollzins 3,1 %", leer, ["Erika", "Sandmoor", "Neuhaus"], ["Sollzins"]],
        ["Herrn TORE NEUHAUS\nLindenweg 4", leer, ["TORE", "NEUHAUS"], []],
        // Runde 6 (HS4, Angriffssatz): die Artikel-Ausnahme fällt nur weg, wenn das Wort in DERSELBEN Zeile nach Herr/Frau/Familie oder im
        // Namensfeld steht (sonst war ein Sachwort, das einmal fälschlich als Name galt, überall verdeckt)
        ["Name: Winter\nWir sehen uns im Winter wieder.", leer, ["Name: Winter"], ["im Winter"]],
        // R1 (Runde 7 Ergebnis): Berufsnamen stehen nicht mehr auf der festen Alltagsliste – „der Richter“ ist hier verdeckt
        ["Sehr geehrter Herr Malte Richter,\nder Richter hat entschieden.", leer, ["Malte", "Herr Malte Richter", "der Richter"], []],
        ["Liebe Wiebke Engel,\nein Engel kam vorbei.", { personen: ["Wiebke Engel"], stellen: [] }, ["Wiebke", "Wiebke Engel", "ein Engel"], []],
        ["Name Sandmoor\nVorname Tore", leer, ["Sandmoor", "Tore"], []],
        ["Arbeitnehmer Sandmoor\nKind Enno\nHausarzt Rabenhorst", leer, ["Sandmoor", "Enno", "Rabenhorst"], ["Arbeitnehmer", "Kind", "Hausarzt"]],
        ["Name Monat\nArbeitgeber Stadtwerke", leer, [], ["Monat", "Stadtwerke"]],
      ];
      const lauf4 = () => f4.flatMap(([text, prof, weg, bleibt]) => { const r = maskieren(p, text, prof); const x = r.text.replace(/^⟦PSEUDONYMISIERT[^\n]*\n/, "");
        const noch = weg.filter((w) => wort4(x, w)), zuViel = bleibt.filter((w) => !x.includes(w));
        return noch.length || zuViel.length || r.leck || leckAusProfil(r.text, prof) ? [`${text.split("\n")[0]}: noch ${noch.join(",")} zu viel ${zuViel.join(",")} leck ${r.leck || leckAusProfil(r.text, prof) || "-"}`] : []; });
      // über zwei Texte desselben Auftrags: „Name: Winter“ in T1 → in T2 bleibt „Im Winter“ (Zeitwort aus einer ANDEREN Unterlage);
      // steht in T2 „Frau Winter“, ist es dort ein Name → dann auch „Im Winter“ verdeckt (N1)
      const t1 = maskieren(p, "Name: Winter", leer), t2 = maskieren(p, "Im Winter kommt der Bus.", leer, t1.map), t3 = maskieren(p, "Im Winter kommt Frau Winter vorbei.", leer, t1.map);
      const zwei = /Im Winter kommt der Bus/.test(t2.text) && !t2.leck && /Im ⟦NAME-1⟧ kommt Frau ⟦NAME-1⟧/.test(t3.text) ? [] : [`zwei Texte: ${t2.text.split("\n")[1]} | ${t3.text.split("\n")[1]} leck ${t2.leck}`];
      const e4 = [...lauf4(), ...zwei];
      const g4 = globalThis                             ; g4.__maske4Aus = true; const rot4 = lauf4().length; delete g4.__maske4Aus;
      t("Runde 3 der Prüfung: Stelle statt Wort (Feld, Anrede, „, geb.“), Allerweltswort nur dort, Beschriftung + ein Wort, über zwei Texte", e4.length === 0 && rot4 >= 6, e4.length ? e4.join(" · ") : `11 Fälle + zwei Texte richtig; Gegenprobe Stand 65279e1: ${rot4} rot`);
    }
    // HS4/DO 17.12. nachmittags: M6 – Allerweltsnamen aus ANDEREN Unterlagen desselben Auftrags nur im Namenszusammenhang; Aktenzeichen
    // nach dem Feldwort ganz und gleich; PLZ + Ort nur in einer Zeile (Gegenproben Stand 52a7d71 bzw. `__ortZeileAlt`).
    {
      const lauf5 = () => {
        const a1 = maskieren(p, "Lohnabrechnung\nHerrn Tim Sommer\nName: Winter, Vorname: Lisa\nKontoinhaber: Rosa Kurz\nAz.: 3 C 1234/25", leer);
        const a2 = maskieren(p, "Stadtwerke Beispielstadt GmbH\nIm Sommer sinkt der Abschlag. Sommer 2026: neuer Tarif.\nKurz gesagt: weniger zahlen. Im Winter steigt er.\nIn Sachen Az. 3 C 1234/25\nAktenzeichen 12 O 345/26, Ihr Zeichen: KD 2024 118833 vom 03.11.2026", leer, a1.map);
        const a3 = maskieren(p, "Im Sommer kommt Herr Sommer vom Kundenservice vorbei.", leer, a1.map); // Runde 6: dieselbe Zeile
        const x = a2.text;
        const fehler           = [];
        for (const w of ["Im Sommer sinkt", "Sommer 2026", "Kurz gesagt", "Im Winter steigt", "vom 03.11.2026"]) if (!x.includes(w)) fehler.push(`verdeckt: ${w}`);
        // N1/Runde 6: steht „Herr Sommer“ in DERSELBEN Zeile, gibt es dort keine Ausnahme
        if (/Sommer/.test(a3.text)) fehler.push(`Sommer lesbar: ${a3.text.split("\n").slice(1).join(" / ")}`);
        for (const w of ["3 C 1234/25", "12 O 345/26", "KD 2024 118833"]) if (x.includes(w)) fehler.push(`lesbar: ${w}`);
        const az1 = Object.keys(a1.map).find((k) => a1.map[k] === "3 C 1234/25");
        if (!az1 || !/^⟦AKTENZEICHEN-\d+⟧$/.test(az1) || !x.includes(`Az. ${az1}`)) fehler.push(`Aktenzeichen nicht gleich: ${az1}`);
        if (a2.leck) fehler.push(`Leck gemeldet: ${a2.leck}`);
        return fehler;
      };
      const e5 = lauf5();
      const g5 = globalThis                                                      ; g5.__maske5Aus = true; const rot5 = lauf5().length; delete g5.__maske5Aus;
      const ort = (alt         ) => { if (alt) g5.__ortZeileAlt = true; const r = maskieren(p, "Postfach 10 20, 24103/12345\nMitgliedsnummer A123456789", leer).text; delete g5.__ortZeileAlt; return r; };
      const ortNeu = ort(false), ortAlt = ort(true);
      const ortOk = /Mitgliedsnummer ⟦NUMMER-\d+⟧/.test(ortNeu) && !/⟦ORT-\d+⟧ ⟦NUMMER/.test(ortNeu) && /⟦ORT-\d+⟧ ⟦NUMMER/.test(ortAlt);
      t("M6 + Aktenzeichen + PLZ/Ort: „Im Sommer“, „Sommer 2026“, „Kurz gesagt“ lesbar, „Herr Sommer“ verdeckt; Aktenzeichen als ⟦AKTENZEICHEN-n⟧ gleich über Texte; PLZ frisst keine Folgezeile",
        e5.length === 0 && rot5 >= 3 && ortOk, e5.length || !ortOk ? `${e5.join(" · ")} ${ortOk ? "" : `PLZ: ${ortNeu.replace(/\n/g, " / ")}`}` : `richtig; Gegenprobe Stand 52a7d71: ${rot5} Fehler, PLZ alt: ${ortAlt.split("\n").slice(1).join(" / ")}`);
    }
    // HS4 A1/A2: Aktenzeichen nur das Zeichen (Termin, Frist, Betrag dahinter bleiben), PLZ + Ort höchstens drei große Wörter in einer Zeile,
    // Anschriftblock über den Zeilenumbruch nur mit Zeile „nur PLZ“ (Gegenprobe Stand 52a7d71 + altes PLZ-Muster).
    {
      const fa                                      = [
        ["Az.: 3 C 1234/25 Termin am 12.01.2027 um 10 Uhr", ["3 C 1234/25"], ["Termin am 12.01.2027"]],
        ["Kassenzeichen 4711-0815-22 Betrag 125,00 €", ["4711-0815-22"], ["Betrag 125,00 €"]],
        ["Gz. II-4 512/2026 Zahlung bis 15.02.2027", ["II-4 512/2026"], ["Zahlung bis 15.02.2027"]],
        ["Ihr Zeichen\nKD 2024 118833\nAz 1 Js 445/26 Sie werden geladen", ["KD 2024 118833", "1 Js 445/26"], ["Sie werden geladen"]],
        // Fälle des Organizers (DO #181): Datum direkt dahinter bleibt, ohne Zeichen bleibt alles, Wert in der Folgezeile
        ["Az. 3 C 1234/25 15.01.2027 fällig", ["3 C 1234/25"], ["15.01.2027 fällig"]],
        ["Ihr Zeichen, Ihre Nachricht vom 03.11.2026\nUnser Zeichen der Qualität", [], ["Ihr Zeichen, Ihre Nachricht vom 03.11.2026", "Unser Zeichen der Qualität"]],
        ["Aktenzeichen: 501 Js 4455/26, Termin am 12.02.2027", ["501 Js 4455/26"], ["Termin am 12.02.2027"]],
        ["Kassenzeichen SAN-2026-0412  Betrag 45,00 EUR", ["SAN-2026-0412"], ["Betrag 45,00 EUR"]],
        ["Geschäftszeichen\nIV-2-4711/26\nSehr geehrte", ["IV-2-4711/26"], ["Sehr geehrte"]],
        ["Rechnungsnummer 24999\nZahlbar bis 15.01.2027", [], ["Zahlbar bis"]],
        ["Jahresbrutto 38400 Euro laut Bescheinigung", [], ["38400 Euro laut"]],
        ["40210 Senf mittelscharf 1,99", [], ["40210 Senf mittelscharf"]],
        ["Wir liefern in 24999 Beispielhausen und Umgebung sowie nach Kiel.", ["24999 Beispielhausen"], ["und Umgebung sowie"]],
        ["Herrn\nTore Sandmoor\nLerchenstieg 14\n24999\nBeispielhausen", ["Lerchenstieg 14", "24999", "Beispielhausen"], []],
        ["Postfach 10 20, 60311 Frankfurt am Main, Tel. 069 123456", ["60311 Frankfurt am Main"], []],
      ];
      const laufA = () => fa.flatMap(([text, weg, bleibt]) => { const x = maskieren(p, text, leer).text.replace(/^⟦PSEUDONYMISIERT[^\n]*\n/, "");
        const noch = weg.filter((w) => x.includes(w)), zuViel = bleibt.filter((w) => !x.includes(w)); return noch.length || zuViel.length ? [`${text.split("\n")[0]}: noch ${noch} zu viel ${zuViel}`] : []; });
      const eA = laufA();
      const gA = globalThis                                                      ; gA.__maske5Aus = true; gA.__ortZeileAlt = true; const rotA = laufA().length; delete gA.__maske5Aus; delete gA.__ortZeileAlt;
      t("Aktenzeichen nur das Zeichen, PLZ + Ort eng (A1/A2): Termin/Frist/Betrag, Zahlen und kleine Wörter bleiben lesbar, Anschriftblock über den Zeilenumbruch", eA.length === 0 && rotA >= 6, eA.length ? eA.join(" · ") : `${fa.length} Fälle richtig (davon 5 des Organizers); Gegenprobe: ${rotA} falsch`);
    }
    // Runde 4 der Prüfung (HS4 17.12.): im Zweifel verdecken. N1 Familien-/Berufsnamen aus anderen Unterlagen nie als gewöhnliches Wort,
    // N2 Profilnamen in Mail/Datei/Webadresse, N3 Leck-Prüfung ohne Groß/Klein für ganze Namen/Anschriften/Nummern, N4 PLZ + Ort vor „ - “,
    // „ · “, „|“, „(“ und nie Zahl + Einheit, „Datum“ nie als Wert (Gegenprobe Stand df5ce89).
    {
      const r4 = () => {
        const fehler           = [];
        const a1 = maskieren(p, "Herrn Klaus Müller\nKontoinhaber: Petra Schmidt\nName: Richter\nVersicherter: Jan Koch", leer);
        const a2 = maskieren(p, "Müller erklärte die Lage. Schmidt hat gekündigt.\nRichter ist seit 1995 bei uns. Der Koch kommt.\nIm Sommer 2026 sinkt der Abschlag.", leer, a1.map);
        for (const w of ["Müller erklärte", "Schmidt hat", "Richter ist", "Der Koch"]) if (a2.text.includes(w)) fehler.push(`N1 lesbar: ${w}`);
        if (!a2.text.includes("Im Sommer 2026")) fehler.push("N1 zu viel: Im Sommer 2026");
        const prof = { personen: ["Tore Sandmoor", "Ilka Wolkenstein"], stellen: [] };
        const n2 = maskieren(p, "Mail: ilka.wolkenstein(at)example.org, Datei scan_sandmoor_2026.pdf, www.example.org/tore-sandmoor\nDas ist klein. Tore kommt.", prof).text;
        for (const w of ["wolkenstein", "sandmoor", "ilka", "tore-"]) if (n2.toLowerCase().includes(w)) fehler.push(`N2 lesbar: ${w}`);
        if (!n2.includes("ist klein.")) fehler.push("N2 zu viel: klein.");
        const p3 = { personen: ["Tore Sandmoor", "Deichweg 12", "VS-2024-AB1234"], stellen: [] };
        for (const t3 of ["tore sandmoor kommt", "im DEICHWEG 12", "Vertrag vs-2024-ab1234", "tore.sandmoor@example.org"]) if (!leckAusProfil(t3, p3)) fehler.push(`N3 kein Leck: ${t3}`);
        if (leckAusProfil("Nehmen Sie das Anliegen ernst.", { personen: ["Ernst Lange"], stellen: [] })) fehler.push("N3 Fehlalarm: ernst");
        for (const t4 of ["Stadtwerke · 24103 Kiel - Tel. 0431 1234", "Praxis | 24999 Beispielhausen | Tel.", "Sitz: 60311 Frankfurt am Main (Amtsgericht)", "24103 Kiel – Ihre Stadtwerke"]) if (/\d{5} \p{Lu}/u.test(maskieren(p, t4, leer).text)) fehler.push(`N4 lesbar: ${t4}`);
        for (const [t4, w] of [["Strecke 12500 Kilometer lang", "12500 Kilometer"], ["Auflage 25000 Exemplare", "25000 Exemplare"], ["Stadt mit 24000 Einwohner", "24000 Einwohner"]]) if (!maskieren(p, t4, leer).text.includes(w)) fehler.push(`N4 zu viel: ${w}`);
        const d1 = maskieren(p, "geboren am 12.03.1961 in Datum\nTag und Ort der Geburt\nDatum Ort\n12.03.1961 Beispielhausen", leer), d2 = maskieren(p, "Ort, Datum, Unterschrift", leer, d1.map);
        if (!d2.text.includes("Ort, Datum, Unterschrift") || d1.text.includes("Beispielhausen")) fehler.push(`Datum: ${d1.text.split("\n").slice(1).join(" / ")} ‖ ${d2.text.split("\n")[1]}`);
        return fehler;
      };
      const e6 = r4();
      const g6 = globalThis                             ; g6.__maske6Aus = true; const rot6 = r4(); delete g6.__maske6Aus;
      t("Runde 4 der Prüfung: N1 Familien-/Berufsnamen, N2 Mail/Datei/Webadresse, N3 Leck ohne Groß/Klein, N4 PLZ + Ort, „Datum“ nie als Wert", e6.length === 0 && rot6.length >= 10, e6.length ? e6.join(" · ") : `richtig; Gegenprobe Stand df5ce89: ${rot6.length} Fehler`);
    }
    // Runde 5 (Hinweise der Prüf-Sitzung zur Mechanik): Formwort-Namen (Althaus) nie als Alltagswort, Profilname nach Artikel und klein im
    // Dateinamen verdeckt, PLZ + Ort nach einer Anschrift egal welches Folgewort, Geburtsort nicht „Rentner“/„Steuerklasse“, Aktenzeichen, das
    // wie ein Datum beginnt, ganz verdeckt, Uhrzeit dahinter lesbar (Gegenprobe Stand 027b53c).
    {
      const r5 = () => {
        const fehler           = [];
        const a1 = maskieren(p, "Herrn Udo Althaus", leer), a2 = maskieren(p, "1. Althaus erklärt: alles gut.\nAlthaus: Antwort folgt", leer, a1.map);
        if (/Althaus/.test(a2.text)) fehler.push("1 Althaus lesbar");
        const b = maskieren(p, "Die Brinkholms kommen. Ordner: brinkholm_fotos\nDer Brinkholm aus dem dritten Stock", { personen: ["Jesper Brinkholm"], stellen: [] }).text;
        if (/brinkholm/i.test(b)) fehler.push(`2 Brinkholm lesbar: ${b.split("\n").slice(1).join(" / ")}`);
        const c = maskieren(p, "Herrn Tore Sandmoor, Deichweg 3, 24999 Beispielhausen wegen Forderung\nLerchenstieg 14\n24103 Kiel z. Hd. Frau Muster\nwohnhaft in 60311 Frankfurt am Main seit 2001", leer).text;
        for (const w of ["Beispielhausen", "Kiel", "Frankfurt"]) if (c.includes(w)) fehler.push(`3 ${w} lesbar`);
        if (!c.includes("wegen Forderung") || !c.includes("seit 2001")) fehler.push("3 zu viel");
        const d = maskieren(p, "Versicherungsnummer 12 120361 S 513 Steuerklasse 1\ngeb. am 03.04.1950, Rentner\nVersicherungsnummer 12 120361 S 517 12.03.61 Beispielhausen", leer).text;
        for (const w of ["Steuerklasse 1", "Rentner"]) if (!d.includes(w)) fehler.push(`4 verdeckt: ${w}`);
        if (d.includes("Beispielhausen")) fehler.push("4 Geburtsort mit Datum lesbar");
        const e = maskieren(p, "Az.: 12.03.26-4471\nAz. 17.12.2026/Mü-118 Termin\nAz. 3 C 12/25 10:30 Uhr\nAz. 3 C 1234/25 15.01.2027 fällig", leer).text;
        for (const w of ["12.03.26-4471", "17.12.2026/Mü-118", "3 C 12/25", "3 C 1234/25"]) if (e.includes(w)) fehler.push(`5 lesbar: ${w}`);
        for (const w of ["10:30 Uhr", "15.01.2027 fällig", "Termin"]) if (!e.includes(w)) fehler.push(`5 verdeckt: ${w}`);
        return fehler;
      };
      const e7 = r5();
      const g7 = globalThis                             ; g7.__maske7Aus = true; const rot7 = r5(); delete g7.__maske7Aus;
      t("Runde 5: Formwort-Namen, Profilname nach Artikel/im Dateinamen, PLZ + Ort nach Anschrift, Geburtsort kein Stand/Feldwort, Aktenzeichen wie Datum", e7.length === 0 && rot7.length >= 4, e7.length ? e7.join(" · ") : `richtig; Gegenprobe Stand 027b53c: ${rot7.length} Fehler (${rot7.join(" · ").slice(0, 160)})`);
    }
    // Runde 6 (HS4): H1 Eigenschafts-/Zeitwort-Namen aus anderen Unterlagen nur in festen Fügungen/als Jahreszeit lesbar, H2 PLZ + Ort
    // (zwei Leerzeichen, „a. d.“, Fußzeile, „tel.“), H3 Feldwort als Familienname, Angriffssatz: Sachwort nach Artikel bleibt lesbar,
    // außer in derselben Zeile als Name (Gegenprobe Stand 97d399f).
    {
      const r6 = () => {
        const fehler           = [];
        const a1 = maskieren(p, "Herrn Ole Lange\nKontoinhaber: Rosa Kurz\nName: Jung, Vorname: Tim\nFrau Ute Klein, Herr Kai Stark, Frau Eva Winter", leer);
        const a2 = maskieren(p, "Lange hat die Miete nicht gezahlt. Kurz zieht aus. Jung kündigt. Klein ist umgezogen. Stark erklärt alles. Winter meldet sich.\nKurz gesagt: lange Zeit. Im Winter 2026 steigt der Abschlag. Groß und Klein.", leer, a1.map);
        for (const w of ["Lange hat", "Kurz zieht", "Jung kündigt", "Klein ist", "Stark erklärt", "Winter meldet"]) if (a2.text.includes(w)) fehler.push(`H1 lesbar: ${w}`);
        for (const w of ["Kurz gesagt", "Im Winter 2026", "Groß und Klein"]) if (!a2.text.includes(w)) fehler.push(`H1 zu viel: ${w}`);
        if (a2.leck) fehler.push(`H1 Leck-Fehlalarm: ${a2.leck}`);
        for (const [t2, w] of [["06999 Bernstadt a. d. Saale", "Bernstadt"], ["Musterweg 1 24999 Beispielhausen info@example.org", "Beispielhausen"], ["24999 Beispielhausen tel. 0461 123", "Beispielhausen"], ["24999 Beispielhausen z. Hd. Frau X", "Beispielhausen"]]) if (maskieren(p, t2, leer).text.includes(w)) fehler.push(`H2 lesbar: ${t2}`);
        if (!maskieren(p, "24999 Beispielhausen\tFax 0461", leer).text.includes("Fax")) fehler.push("H2 Fax im Ort");
        const h3 = maskieren(p, "Sehr geehrter Herr Bank, Familie Bank grüßt.\nFrau Ort kommt.", leer).text;
        if (/Herr Bank|Familie Bank|Frau Ort/.test(h3)) fehler.push(`H3 lesbar: ${h3.split("\n").slice(1).join(" / ")}`);
        if (/Bank/.test(maskieren(p, "Sehr geehrter Herr Jens Bank,", { personen: ["Jens Bank"], stellen: [] }).text)) fehler.push("H3 Profil lesbar");
        const an = maskieren(p, "Name: Steuerklasse\nDie Steuerklasse wurde geändert. Der Zeitraum ist lang.\nHerr Zeitraum", leer);
        if (!an.text.includes("Die Steuerklasse wurde") || !an.text.includes("Der Zeitraum ist") || an.leck) fehler.push(`Angriff: ${an.text.split("\n").slice(1).join(" / ")} ${an.leck || ""}`);
        if (/Herr Zeitraum/.test(an.text)) fehler.push("Angriff: Herr Zeitraum lesbar");
        return fehler;
      };
      const e8 = r6();
      const g8 = globalThis                             ; g8.__maske8Aus = true; const rot8 = r6(); delete g8.__maske8Aus;
      t("Runde 6: H1 Eigenschafts-/Zeitwort-Namen, H2 PLZ + Ort, H3 Feldwort als Familienname, Sachwort nach Artikel", e8.length === 0 && rot8.length >= 8, e8.length ? e8.join(" · ") : `richtig; Gegenprobe Stand 97d399f: ${rot8.length} Fehler`);
    }
    // Runde 6 Nachtrag (HS4 H2-Rest): Straße allgemein vor PLZ (Trennzeichen, zwei Leerzeichen), Formularzeile, „aus/in … geboren“
    {
      const r7 = () => {
        const fehler           = [];
        for (const [t7, weg] of [["Krähenwinkel 3  24999 Beispielhausen", ["Krähenwinkel 3", "Beispielhausen"]], ["Lerchenkoppel 12 • 24999 Beispielhausen", ["Lerchenkoppel 12", "Beispielhausen"]],
          ["24999 Beispielhausen   deutsch   ledig", ["Beispielhausen"]], ["aus 24999 Beispielhausen stammend, in 37999 Wiesenfeld geboren", ["Beispielhausen", "Wiesenfeld"]]]                             ) {
          const x = maskieren(p, t7, leer).text; for (const w of weg) if (x.includes(w)) fehler.push(`lesbar: ${w}`);
        }
        for (const [t7, w] of [["Seite 3  24999 Beispielhausen", "Seite 3"], ["24999 Beispielhausen   deutsch   ledig", "deutsch   ledig"], ["aus 24999 Beispielhausen stammend", "stammend"]]) if (!maskieren(p, t7, leer).text.includes(w)) fehler.push(`zu viel: ${w}`);
        return fehler;
      };
      const e9 = r7();
      const g9 = globalThis                             ; g9.__maske9Aus = true; const rot9 = r7(); delete g9.__maske9Aus;
      t("Runde 6 Nachtrag: Straße allgemein vor PLZ, Formularzeile, „aus/in … geboren“", e9.length === 0 && rot9.length >= 3, e9.length ? e9.join(" · ") : `richtig; Gegenprobe Stand 566b22e: ${rot9.length} Fehler`);
    }
    // Runde 7 (letzte Bau-Runde): F1 echter Name nach Artikel, wenn eine Zeile ihn als Namen führt (auch Plural „die Brinkholms“);
    // F3 „Familie/Fam./Eheleute/Ehepaar <Name>“ überall (Gegenprobe Stand 0efcab7)
    {
      const r10 = () => {
        const fehler           = [];
        for (const [t10, w] of [["Beschwerde über Herrn Sandmoor\nDer Sandmoor aus dem dritten Stock lärmt.", "Sandmoor"], ["Frau Windlicht schreibt.\nDie Windlicht will kommen.", "Windlicht"],
          ["Herr Hoffmann zahlt nicht.\nVom Hoffmann fehlt jede Spur.", "Hoffmann"], ["Familie Brinkholm, Lindenweg 3\nBei den Brinkholms ist es laut.", "Brinkholm"],
          ["Frau Erika Müller schreibt.\nDie Müller aus dem zweiten Stock beschwert sich.", "Müller"], ["Herrn Malte Richter,\nder Richter hat entschieden.", "Richter"],
          ["Sehr geehrte Familie Krähenwinkel,", "Krähenwinkel"], ["Mietvertrag mit Familie Möwenfeld über die Wohnung", "Möwenfeld"], ["Eheleute Tore und Ilka Sandmoor", "Sandmoor"], ["Ehepaar Wiekhoff zieht aus", "Wiekhoff"], ["Die Geschwister Distelkamp erben.", "Distelkamp"]]                           ) {
          const r = maskieren(p, t10, leer); if (r.text.includes(w)) fehler.push(`lesbar: ${w}`);
        }
        for (const [t10, w] of [["Vereinbarkeit von Familie und Beruf", "Familie und Beruf"], ["Name: Steuerklasse\nDie Steuerklasse wurde geändert. Der Zeitraum ist lang.\nHerr Zeitraum", "Der Zeitraum ist lang"]]) {
          const r = maskieren(p, t10, leer); if (!r.text.includes(w) || r.leck) fehler.push(`zu viel/Fehlalarm: ${w} ${r.leck || ""}`);
        }
        return fehler;
      };
      const e10 = r10();
      const g10 = globalThis                              ; g10.__maske10Aus = true; const rot10 = r10(); delete g10.__maske10Aus;
      t("Runde 7: F1 Name nach Artikel (auch Plural), F3 Familie/Eheleute/Ehepaar + Name; Sachwort nach Artikel bleibt", e10.length === 0 && rot10.length >= 5, e10.length ? e10.join(" · ") : `richtig; Gegenprobe Stand 0efcab7: ${rot10.length} Fehler`);
      // R1: Berufs-/Familiennamen (Müller, Richter …) sind keine festen Wendungen mehr – „Die Müller aus dem zweiten Stock“ wird verdeckt
      const r11 = () => [["Frau Erika Müller schreibt.\nDie Müller aus dem zweiten Stock beschwert sich.", "Die Müller"], ["Herrn Malte Richter,\nder Richter hat entschieden.", "der Richter"]]
        .filter(([t11, w]) => maskieren(p, t11, leer).text.includes(w)).map(([, w]) => w);
      const e11 = r11();
      const g11 = globalThis                              ; g11.__maske11Aus = true; const rot11 = r11(); delete g11.__maske11Aus;
      t("R1: Berufsname als Familienname nach Artikel verdeckt", e11.length === 0 && rot11.length === 2, e11.length ? `lesbar: ${e11.join(" · ")}` : `richtig; Gegenprobe alte Liste: ${rot11.length} lesbar`);
    }
    // H3: 20 Allerweltsnamen im Profil, Alltagstext → kein Alltagswort verdeckt; typische Lesefehler der Namen schon
    const namen = ["Dieter Becker", "Renate Weber", "Klaus Bauer", "Rosa Klein", "Ernst Lange", "Uwe Ott", "Ole Brink", "Ina Fischer", "Jan Schmidt", "Eva Meyer", "Karl Wolf", "Lisa Kurz", "Tim Sommer", "Anna Winter", "Paul Fuchs", "Lena Hahn", "Max Koch", "Sara Richter", "Ben Schulz", "Mia Wagner"];
    const alltag = "Dieser Brief betrifft Ihren Antrag auf Rente. Der Bäcker liefert weder heute noch morgen, wir bauen aus. Die Länge ist klein. In Ihrem Schreiben steht alles; der Richter und der Koch kommen im Winter, ein Fuchs und ein Hahn im Sommer.";
    const a = maskieren(p, alltag, { personen: namen, stellen: [] }).text.replace(/^⟦PSEUDONYMISIERT[^\n]*\n/, "");
    // Runde 4 (N1): „der Richter“, „der Koch“, „ein Fuchs“, „ein Hahn“ werden bei solchen Namen im Profil jetzt verdeckt (Familien-/Berufsname,
    // im Zweifel verdecken); Zeitwörter („im Winter“, „im Sommer“) und gewöhnliche Wörter bleiben
    const alltagsWorte = ["Dieser", "Ihren", "Rente", "Bäcker", "weder", "bauen", "Länge", "klein", "Ihrem", "Winter", "Sommer"];
    const verdeckt = alltagsWorte.filter((w) => !a.includes(w));
    alt.__maske3Aus = true; const ga = maskieren(p, alltag, { personen: namen, stellen: [] }).text; delete alt.__maske3Aus;
    const ocr = maskieren(p, "Herrn Dieter Beeker und Frau Renate VVeber", { personen: namen, stellen: [] }).text;
    t("Runde 3 H3: 20 Allerweltsnamen, Alltagstext – kein Alltagswort verdeckt; Lesefehler „Beeker“, „VVeber“ schon", !verdeckt.length && !/Beeker|VVeber/.test(ocr) && alltagsWorte.some((w) => !ga.includes(w)), verdeckt.length ? `verdeckt: ${verdeckt.join(", ")}` : `0 von ${alltagsWorte.length} verdeckt; Gegenprobe c36510b verdeckt ${alltagsWorte.filter((w) => !ga.includes(w)).length}`);
    t("Runde 3 M3: Wächter ohne Fehlalarm bei „Kleines“ und „Der Bauer“", leckAusProfil("Kleines Blutbild. Der Bauer liefert.", { personen: ["Rosa Klein", "Klaus Bauer"], stellen: [] }) === null && leckAusProfil("Rechnung für Klaus BAUER", { personen: ["Rosa Klein", "Klaus Bauer"], stellen: [] }) !== null, "ohne Fehlalarm, „BAUER“ bleibt Leck");
  }
  return tests;
}

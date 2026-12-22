                                               
import { vorzeichen } from "./vorzeichen.mjs";
import { KATEGORIE_WOERTER, UNKLAR } from "./kategorien.mjs";

/**
 * Regeln für Sieb 2 bis 5 – schnell, nachvollziehbar, ohne Sprachmodell. Jede Erkennung trägt ihren Grund.
 * „sicher“ heißt: ein eindeutiges Merkmal an einer starken Stelle (Betreff, Briefkopf). Sonst „bitte prüfen“.
 */
const w = (wert        , sicher         , grund        )       => ({ wert, sicher, grund, quelle: "regel" });
const klein = (s        ) => s.toLowerCase();

// ---------- Sieb 2: Art des Schriftstücks ----------
export const SCHRIFTSTUECKE = ["Mahnung", "Rechnung", "Bescheid", "Kündigung", "Vertrag", "Kontoauszug", "Abrechnung", "Befund", "Termin", "Aufforderung", "Angebot/Werbung", "Kassenbon", "Bescheinigung", "Brief", "Foto", "Unklar"]         ;

const ART_REGELN                                                       = [
  { art: "Mahnung", muster: /\b(\d\.\s*)?mahnung\b|zahlungserinnerung|letzte zahlungsaufforderung/, wort: "Mahnung" },
  { art: "Kontoauszug", muster: /kontoauszug/, wort: "Kontoauszug" },
  { art: "Abrechnung", muster: /\w*abrechnung\b/, wort: "Abrechnung" },
  { art: "Bescheid", muster: /\bbescheid\b|steuerbescheid|bewilligungsbescheid/, wort: "Bescheid" },
  { art: "Kündigung", muster: /\bkündigung\b|kündigungsbestätigung/, wort: "Kündigung" },
  { art: "Befund", muster: /\bbefund|arztbrief|laborwerte|laborbefund|entlassungsbrief/, wort: "Befund" },
  { art: "Rechnung", muster: /\brechnung\b|rechnungsnummer|rechnungsbetrag|beitragsrechnung|rechnungsdatum|zahlbar bis|your receipt|\binvoice\b|\breceipt (from|number|no\b|#)|amount (due|paid)|total due|bill to\b/, wort: "Rechnung" },
  { art: "Termin", muster: /terminbestätigung|\beinladung\b|ihr termin|terminvereinbarung|\btermin am\b/, wort: "Termin/Einladung" },
  { art: "Aufforderung", muster: /bitte teilen sie uns|aufforderung|wir bitten sie,? (uns|bis)|bitte reichen sie|bitte senden sie/, wort: "Aufforderung" },
  { art: "Vertrag", muster: /\b\w*vertrag\b|vertragsbestätigung|vertragsunterlagen|versicherungsschein/, wort: "Vertrag" },
  { art: "Bescheinigung", muster: /\bbescheinigung\b|meldebescheinigung|lohnsteuerbescheinigung|zuwendungsbestätigung|eheurkunde|geburtsurkunde|\burkunde\b|arbeitsunfähigkeitsbescheinigung/, wort: "Bescheinigung" },
  { art: "Kassenbon", muster: /kassenbon|\bbon-nr|summe eur|bar gegeben|kartenzahlung/, wort: "Kassenbon" },
  { art: "Angebot/Werbung", muster: /angebot der woche|nur für kurze zeit|jetzt bestellen|newsletter|rabatt|gutschein/, wort: "Werbung" },
];

/** kopf = Anfang des Textes (Betreff steht dort), betreff = E-Mail-Betreff falls vorhanden */
export function erkenneSchriftstueck(kopf        , betreff = "")       {
  const vorne = klein(`${betreff}\n${kopf.slice(0, 700)}`);
  const alles = klein(kopf);
  for (const r of ART_REGELN) if (r.muster.test(vorne)) return w(r.art, true, `„${r.wort}“ im Kopf oder Betreff`);
  for (const r of ART_REGELN) if (r.muster.test(alles)) return w(r.art, false, `„${r.wort}“ erst weiter unten im Text`);
  if (/sehr geehrte|liebe |hallo /.test(alles)) return w("Brief", false, "Anrede gefunden, aber kein klares Wort für die Art");
  return w(UNKLAR, false, "kein Merkmal für die Art gefunden");
}

// ---------- Datum ----------
const MONATE = ["januar", "februar", "märz", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "dezember"];

export function datumeImText(t        )                                      {
  const aus                                      = [];
  for (const m of t.matchAll(/\b(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4}|\d{2})\b/g)) {
    const j = m[3].length === 2 ? jahrVoll(Number(m[3])) : Number(m[3]);
    const iso = isoDatum(j, Number(m[2]), Number(m[1]));
    if (iso) aus.push({ iso, pos: m.index ?? 0 });
  }
  for (const m of klein(t).matchAll(/\b(\d{1,2})\.\s?(januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)\s(\d{4})\b/g)) {
    const iso = isoDatum(Number(m[3]), MONATE.indexOf(m[2]) + 1, Number(m[1]));
    if (iso) aus.push({ iso, pos: m.index ?? 0 });
  }
  return aus.sort((a, b) => a.pos - b.pos);
}

export function isoDatum(j        , m        , t        )                {
  if (j < 1990 || j > 2100 || m < 1 || m > 12 || t < 1 || t > 31) return null;
  const d = new Date(Date.UTC(j, m - 1, t));
  if (d.getUTCMonth() !== m - 1) return null;
  return d.toISOString().slice(0, 10);
}

/** 2.28.124 (Klaus' Versicherungsnachweis, Formular; wie Paket `benennen.ts` @ FA 702c08d): Datum in Kästchen „24 | 02 | 97“ gilt immer als Datum,
 *  nur mit Leerzeichen getrennt („24 02 97“, Texterkennung ohne Striche) nur in der Zeile eines Datumsworts oder direkt darunter. */
const DATUM_WORT = /\b(?:datum(?:\s+der\s+ausstellung)?|ausgestellt(?:\s+am)?|ausstellungsdatum|bescheiddatum|rechnungsdatum|druckdatum)\b/i;
export function kaestchenDatum(text        )         {
  const z = text.split("\n");
  return z.map((l, i) => {
    let x = l.replace(/(?<![\d|])(\d{1,2})\s*\|\s*(\d{1,2})\s*\|\s*(\d{4}|\d{2})(?![\d|])/g, "$1.$2.$3");
    if (DATUM_WORT.test(x) || (i > 0 && DATUM_WORT.test(z[i - 1]))) x = x.replace(/(?<![\d.])(\d{2})\s+(\d{2})\s+(\d{4}|\d{2})(?![\d.])/g, "$1.$2.$3");
    return x;
  }).join("\n");
}
export function erkenneDatum(kopf0        )                   {
  const kopf = kaestchenDatum(kopf0);
  // „Datum: 12.03.2026“ oder „Sellenbrück, (den) 12.03.2026“ – „den“/„vom“ allein (Termin „am Mittwoch, den …“, „Vertrag vom …“) zählen nicht
  const m = kopf.match(/(?:datum(?:\s+der\s+ausstellung)?|briefdatum)\s*:?\s*(\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4})/i) || kopf.match(/(?:^|\n)[^\n]{0,60}?[A-ZÄÖÜ][a-zäöüß-]+(?:\s[a-zäöüßA-ZÄÖÜ.-]+)?,\s*(?:den\s*)?(\d{1,2}\.\s?\d{1,2}\.\s?\d{4})\s*(?:\n|$)/) || kopf.match(/[A-ZÄÖÜ][a-zäöüß-]+,\s*(?:den\s*)?(\d{1,2}\.\s?\d{1,2}\.\s?\d{4})/);
  if (m) { const d = datumeImText(m[1])[0]; if (d) return w(d.iso, true, `Briefdatum „${m[0].trim()}“`); }
  // eine Zeile, die nur ein Datum trägt (rechtsbündig im Briefkopf)
  const zeile = kopf.slice(0, 1200).match(/(?:^|\n)[ \t]*(\d{1,2}\.\s?\d{1,2}\.\s?\d{4}|\d{1,2}\.\s?(?:januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)\s\d{4})[ \t]*(?:\n|$)/i);
  if (zeile) { const d = datumeImText(zeile[1])[0]; if (d) return w(d.iso, true, `Datumszeile „${zeile[1]}“`); }
  const kurz = kopf.slice(0, 900);
  const alle = datumeImText(kurz).filter((d) => !/(?:\bvom|\bv\.|\bbis|\bam|\bden|\bdem|\bab|\bzum|\bseit|\bper|\bgeb\.|geboren|geburtsdatum|eintritt|austritt|eintrittsdatum|austrittsdatum|\bum|anreise|abreise|beginn|termin|\bwann)\s*(?:\(?\w{2,10}\.?,?\s+)?$/i.test(kurz.slice(Math.max(0, d.pos - 25), d.pos)));
  // 2.28.124 (Klaus' Abrechnung: „Eintritt 19.08.2002“ als Briefdatum): Eintritt/Austritt/Geburt auch im Rückfall nie
  const hart = (d                 ) => /(?:eintritt|austritt|geburt|\bgeb\.|geboren)\w*\s*(?:am|datum)?\s*:?\s*$/i.test(kurz.slice(Math.max(0, d.pos - 25), d.pos));
  const erstes = alle[0] || datumeImText(kurz).filter((d) => !hart(d))[0];
  return erstes ? w(erstes.iso, false, "erstes Datum im Kopf") : undefined;
}

// ---------- Sieb 3: Nummern ----------
const NUMMER_REGELN                                         = [
  { art: "Kundennummer", muster: /(?:kunden(?:-?nr\.?|nummer)|kd\.?-?nr\.?)\s*[:.]?\s*([A-Z0-9][A-Z0-9\-/ ]{2,20}[A-Z0-9])/i },
  { art: "Rechnungsnummer", muster: /(?:rechnungs(?:-?nr\.?|nummer)|rg\.?-?nr\.?|beleg(?:-?nr\.?|nummer))\s*[:.]?\s*([A-Z0-9][A-Z0-9\-/]{2,24})/i },
  // 2.28.124 (Klaus' Abrechnung: „Vertragsnummer: Pers“ aus „Pers.-Nr.“): eine Nummer braucht mindestens eine Ziffer
  { art: "Vertragsnummer", muster: /(?:vertrags(?:-?nr\.?|nummer)|versicherungs(?:-?nr\.?|nummer|schein-?nr\.?)|police(?:n-?nr\.?|nummer)?)\s*[:.]?\s*((?=[A-Z0-9\-/ ]{0,20}\d)[A-Z0-9][A-Z0-9\-/ ]{2,20}[A-Z0-9])/i },
  // HS4/Klaus 17.12.: nur mit Feldwort und Wortgrenze – „Kennzeichen: HH-C 1932“ ist kein Aktenzeichen (vorher traf „…zeichen“ mitten im Wort)
  { art: "Aktenzeichen", muster: /(?<![\p{L}])(?:aktenzeichen|az\.?|gz\.?|geschäftszeichen|kassenzeichen|buchungszeichen|(?:ihr|unser|mein)\s+zeichen|^[ \t]*zeichen(?=[ \t]*:))(?![\p{L}])\s*[:.]?\s*([A-Z0-9][A-Z0-9\-/ .]{2,24}[A-Z0-9])/imu },
  { art: "Steuernummer", muster: /(?:steuer(?:-?nr\.?|nummer))\s*[:.]?\s*(\d{2,3}\/\d{3}\/\d{4,5})/i },
  { art: "Mitgliedsnummer", muster: /(?:mitglieds(?:-?nr\.?|nummer))\s*[:.]?\s*([A-Z0-9][A-Z0-9\-/]{2,20})/i },
  { art: "Auftragsnummer", muster: /(?:auftrags(?:-?nr\.?|nummer)|bestell(?:-?nr\.?|nummer)|order(?:-?nr\.?| number))\s*[:.]?\s*([A-Z0-9][A-Z0-9\-/]{2,24})/i },
  { art: "Personalnummer", muster: /(?:personal(?:-?nr\.?|nummer))\s*[:.]?\s*([A-Z0-9][A-Z0-9\-/]{1,15})/i },
  { art: "Zählernummer", muster: /(?:zähler(?:-?nr\.?|nummer))\s*[:.]?\s*([A-Z0-9][A-Z0-9\-/ ]{3,20}[A-Z0-9])/i },
  { art: "Sendungsnummer", muster: /(?:sendungs(?:-?nr\.?|nummer)|tracking)\s*[:.]?\s*([A-Z0-9]{8,30})/i },
];

/** 0.4.48 (HS5/Klaus 20.12., Gerätefund „Nummern: Personalnummer: Geburtsdatum“ aus dem Tabellenkopf „Personalnummer | Geburtsdatum“): ein Nummernwert
 *  ist nie ein Feldwort – er braucht eine Ziffer (Aktenzeichen: Ziffer oder Schrägstrich). Steht das Feldwort in einem Tabellenkopf, gilt der Wert in
 *  derselben Spalte der nächsten Zeile; sonst der nächste Treffer im Text, sonst keiner. Schalter `__nummerFeldwortAlt`. */
function nummerTaugt(art        , w        )          {
  if (art === "Aktenzeichen") return /[\d/]/.test(w);
  return /\d/.test(w);
}
function nummerWert(t        , r                                 )                {
  const g = new RegExp(r.muster.source, r.muster.flags.includes("g") ? r.muster.flags : r.muster.flags + "g");
  for (const m of t.matchAll(g)) {
    const w = m[1].trim().replace(/\s{2,}/g, " ");
    if (nummerTaugt(r.art, w)) return w;
    // Tabellenkopf: Spalte des Feldworts in seiner Zeile, Wert darunter
    const i = m.index ?? 0, za = t.lastIndexOf("\n", i) + 1, ze = t.indexOf("\n", i), naechste = ze < 0 ? "" : t.slice(ze + 1, (t.indexOf("\n", ze + 1) + 1 || t.length + 1) - 1);
    const spalte = i - za;
    for (const tok of naechste.matchAll(/\S+/g)) {
      const a = tok.index ?? 0, e = a + tok[0].length;
      if (e >= spalte && a <= spalte + 6) { const v = tok[0].replace(/[.,;:]$/, ""); if (/^[A-Z0-9][A-Z0-9\-/]{1,20}$/i.test(v) && /\d/.test(v) && !/^\d{1,2}\.\d{1,2}\.\d{2,4}$/.test(v)) return v; break; }
    }
  }
  return null;
}

export function erkenneNummern(t        )           {
  const aus           = [];
  const gesehen = new Set        ();
  const neu = (art        , wert        ) => { const k = `${art}|${wert}`; if (!gesehen.has(k)) { gesehen.add(k); aus.push({ art, wert }); } };
  for (const r of NUMMER_REGELN) {
    if ((globalThis                                     ).__nummerFeldwortAlt) { const m = t.match(r.muster); if (m) neu(r.art, m[1].trim().replace(/\s{2,}/g, " ")); continue; }
    const w = nummerWert(t, r);
    if (w) neu(r.art, w);
  }
  const iban = t.match(/\b([A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,3})?)\b/);
  if (iban) { const roh = iban[1].replace(/\s/g, ""); neu("IBAN", `${roh.slice(0, 4)} … ${roh.slice(-4)}`); }
  for (const k of kennzeichenImText(t)) neu("Kennzeichen", k);
  // ein Wert, der schon Kennzeichen ist, ist kein Aktenzeichen
  const kz = new Set(aus.filter((n) => n.art === "Kennzeichen").map((n) => n.wert.replace(/[\s-]/g, "").toUpperCase()));
  return aus.filter((n) => n.art !== "Aktenzeichen" || !kz.has(n.wert.replace(/[\s-]/g, "").toUpperCase()));
}

/** Deutsche Kennzeichen „HH-AB 1234“, „BSP-FA 12“ (mit Bindestrich oder Leerzeichen, optional E/H).
 *  `streng` (Prüf-Sitzung 17.12., Punkt 11): nur mit Feldwort in der Nähe (Kennzeichen, amtl., Kfz, Fahrzeug) – „DIN-A4“, „KV-AN 281“ sind keine. */
export function kennzeichenImText(t        , o                       = {})           {
  const aus = new Set        ();
  for (const m of t.matchAll(/\b([A-ZÄÖÜ]{1,3})[- ]([A-Z]{1,2})[ -]?(\d{1,4})([EH])?\b/g)) {
    if (o.streng && /^[-/.]\d/.test(t.slice((m.index ?? 0) + m[0].length))) continue; // „BV-F-26-08812“ ist eine Fund-/Aktennummer
    // „Kennzeichen“ in der Nähe oder typisches Format; vermeidet „IBAN DE12“ u. ä.
    const i = m.index ?? 0, umfeld = klein(t.slice(Math.max(0, i - 80), i)), danach = klein(t.slice(i + m[0].length, i + m[0].length + 30));
    // Feldwort (Kennzeichen, amtl., Kfz, Fahrzeug) oder ein Fahrzeug-Wort davor (Pkw, Auto, Wagen, Wohnmobil …)
    const feldwort = /kennz|kfz|fahrzeug|amtl|\bpkw|\bautos?\b|wagen\b|wohnmobil|transporter|motorrad|anhänger/.test(umfeld) || /^\s*[(,:–-]?\s*(amtl|kennz|kfz)/.test(danach);
    if (feldwort || (!o.streng && m[0].includes("-"))) aus.add(`${m[1]}-${m[2]} ${m[3]}${m[4] || ""}`);
  }
  return [...aus];
}

// ---------- Sieb 3: Kategorie ----------
const NACH_ART                         = { Kontoauszug: "Finanzen & Konten", Befund: "Gesundheit & Pflege", Kassenbon: "Einkäufe, Rechnungen & Garantien" };

/** Eindeutige Schriftstück-Namen schlagen einzelne Wörter (z. B. „Krankenversicherung“ auf jeder Gehaltsabrechnung). */
const STARKE_SIGNALE                          = [
  [/lohnsteuerbescheinigung/, "Steuern & Behörden"], [/umsatzsteuer-voranmeldung/, "Steuern & Behörden"], [/einnahmenüberschussrechnung|jahresabschluss|betriebswirtschaftliche auswertung/, "Steuern & Behörden"],
  [/zuwendungsbestätigung/, "Steuern & Behörden"], [/schenkungsteuer/, "Steuern & Behörden"], [/rundfunkbeitrag/, "Steuern & Behörden"],
  [/meldebescheinigung zur sozialversicherung|jahresmeldung/, "Rente, Arbeit & Sozialversicherung"], [/renteninformation|rentenanpassung|bezügemitteilung/, "Rente, Arbeit & Sozialversicherung"],
  [/schenkungsvertrag|vorsorgevollmacht|testament/, "Erbschaft, Vollmachten & Vorsorge"], [/arbeitsunfähigkeitsbescheinigung|befundbericht|arztbrief/, "Gesundheit & Pflege"],
  [/kindergeld|unterhaltsvorschuss|elterngeld/, "Familie & persönliche Dokumente"], [/medizinischen rehabilitation|\breha\b|mutter-kind/, "Gesundheit & Pflege"], [/wohngeld/, "Haus & Wohnung"], [/\bliter\b|eur\/l\b|zapfsäule|tankstelle/, "Auto & Mobilität"],
];
const WORT_ZEICHEN = /[a-zäöüß0-9]/;
function wortAnfang(text        , wort        )          {
  for (let i = text.indexOf(wort); i >= 0; i = text.indexOf(wort, i + 1)) if (i === 0 || !WORT_ZEICHEN.test(text[i - 1])) return true;
  return false;
}

export function erkenneKategorie(text        , absender = "", art = "")       {
  const t = ` ${klein(text)} `, a = ` ${klein(absender)} `;
  const punkte                                                   = [];
  for (const [k, worte] of Object.entries(KATEGORIE_WOERTER)) {
    let p = 0; const treffer           = [];
    for (const wort of worte) {
      // Wortanfang zählt (versicherung… trifft „Versicherungsnummer“), Wortmitte nicht („gas“ nicht in „Gast“, „abo“ nicht in „Labor“).
      if (a.includes(wort.trim())) { p += 3; treffer.push(wort); }
      else if (wortAnfang(t, wort)) { p += 1; treffer.push(wort); }
    }
    if (NACH_ART[art] === k) { p += 2; treffer.push(art); }
    for (const [signal, kat] of STARKE_SIGNALE) if (kat === k && signal.test(t)) { p += 6; treffer.unshift(signal.source.replace(/\\b|\\/g, "")); }
    if (p) punkte.push({ k, p, worte: treffer });
  }
  punkte.sort((x, y) => y.p - x.p);
  if (!punkte.length) return w(art === "Brief" || art === "Unklar" ? "Korrespondenz" : UNKLAR, false, "kein Wort eines Lebensbereichs gefunden");
  const [erster, zweiter] = punkte;
  const sicher = erster.p >= 3 && (!zweiter || erster.p - zweiter.p >= 2);
  return w(erster.k, sicher, `Wörter: ${erster.worte.slice(0, 3).join(", ")}${zweiter && !sicher ? ` – knapp vor „${zweiter.k}“` : ""}`);
}

// ---------- Sieb 4: Absender ----------
const FIRMA = /\b(gmbh|ag|kg|ggmbh|e\.\s?v\.|e\.\s?k\.|eg|ohg|mbh|ug|se|mvz|vvag|partg|a\.\s?g\.|stadtwerke|dr\.|zahnarzt|kita|hort|markt|stadt|gemeinde|landkreis|landesbetrieb|jobcenter|agentur|universität|hochschule|notariat|studierendenwerk|gewerkschaft|apotheke|optik|inkasso|auskunftei|tankstelle|bäckerei|drogerie|baumarkt|discount|frischmarkt|magistrat|rechtsanwälte|rechtsanwalt|elektro|physio)\b|(amt|kasse|schule|gymnasium|gericht|werke|versicherung|gesellschaft|zentrum|stelle|behörde|kammer|genossenschaft|service|praxis|klinik|klinikum|labor|verein|verband|büro|institut|kanzlei|beratung|verwaltung|bank|sparkasse|verlag|haus|therapie|rentenversicherung|stiftung|kolleg|bibliothek|stätte|betrieb|dienst|handel|versand|markt|technik|werkstatt|hotel|hostel|bahn|energie|assekuranz|gärtnerei|tischlerei|pflege|leasing)\b/i;
const RECHTSFORM = /\b(gmbh|ag|kg|ggmbh|e\.\s?v\.|e\.\s?k\.|eg|ohg|mbh|ug|se|vvag|partg|a\.\s?g\.|aps|s\.p\.a\.)(?=$|[\s,.·|)])/i;

/** Anschrift hinter dem Namen abschneiden (Texterkennung macht aus „·“ oft „.“, „-“ oder „'“). */
const STRASSE = /\s*[.,·•|'°:–-]?\s+[A-ZÄÖÜa-zäöüß][\wäöüß-]*(straße|strasse|str\.|weg|platz|ring|kai|allee|gasse|damm|hof|markt|chaussee|stieg|wall|fleet|passage)\s*\d+.*$/i;
const TITEL = /^(meldebescheinigung|gehaltsabrechnung|abrechnung|ausdruck|rechnung|bescheid|kontoauszug|bescheinigung|lohnsteuer|vertrag|befund|einladung|mahnung|angebot|invoice|receipt|statement|order confirmation)\b/i;
const kuerze = (z        ) => z.replace(STRASSE, "").replace(/\s*[.,·•|'°:–-]\s*$/, "").trim();

const ANREDE_ZEILE = /^(sehr geehrte|liebe|lieber|liebes|hallo|hi\b|hey\b|guten (tag|morgen|abend)|moin|servus|werte|mein(e)? liebe|grüß)/i;
const EMPFAENGER_ZEILE = /^(herrn|herr|frau|familie|eheleute|an|firma)\b|^(fam\.|z\.\s?hd)/i;
const ORT_DATUM = /^[A-ZÄÖÜ][\wäöüß.-]*(?:\s[\wäöüß.-]+){0,2},\s*(?:den\s+|im\s+|am\s+)?(?:\d|januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)/i;
const GRUSSFORMEL = /(mit (?:\w+ )?(?:grüßen|gruß|grüssen|gruss)|(?:freundliche|viele|herzliche|liebe|beste|sportliche|schöne|sonnige|kollegiale)[rn]? (?:grüße|grüsse|gruß)\b|^\s*(?:grüße|gruß|lg|vg|mfg)\b|hochachtungsvoll|in stillem gedenken|im namen (?:aller|der)|in dankbarkeit|^\s*herzlichst?\s*$|alles liebe|alles gute\s*$|sei(?:d)? (?:fest |lieb )?(?:gedrückt|umarmt|gegrüßt)|bis bald|in liebe|es grüßt|es grüßen|\b(?:dein|deine|euer|eure|ihr|ihre)\s*$)/i;
const DATUM_IN_ZEILE = /\b\d{1,2}\.\s?\d{1,2}\.\s?(\d{4}|\d{2})?\b|\b\d{1,2}\.\s?(januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)\b|\b(im|den|am)\s+(januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)\b|\d\.\s*advent/i;
const ADRESS_SPUR = /\b\d{5}\b|postfach|\btel\b|telefon|\bfax\b|[a-zäöüß.](straße|strasse|str\.|weg|platz|ring|allee|gasse|damm|chaussee)\s*\d|\s\d{1,3}[a-z]?\s*$/i;
/** Feld-Etiketten und Überschriften – das ist kein Name. */
const KEIN_NAME = /^(az\b|aktenzeichen|(kunden|vertrags|rechnungs|steuer|mitglieds?|versicherungs|versicherten|personal|buchungs|auftrags|bestell|beleg|vorgangs)[\s.-]*(nr|nummer|konto|id\b|zeichen)|vers\.|kassenzeichen|datum\b|seite\b|blatt\b|bon\b|beleg\b|kasse\b|tel\b|telefon|fax\b|ust\b|st\.?-?nr|iban\b|ihr zeichen|unser zeichen|betreff|betr\.|per einschreiben|einschreiben|einwurf|persönlich|vertraulich|kopie\b|abschrift\b|zwischen\b|und\b|nachrichtlich|(käufer|käuferin|mieter|mieterin|kunde|kundin|empfänger|auftraggeber|versicherungsnehmer|inhaber|inhalt|betreiber)\s*:|[-–—=*_#>•]+\s|\d+[.)]?\s)/i;
const SCHRIFTSTUECK_WORT = /(vertrag|urkunde|bescheinigung|bescheid|rechnung|abrechnung|mahnung|protokoll|vereinbarung|nachweis|vollmacht|erklärung|quittung|beleg|angebot|voranschlag|auszug|mitteilung|information|einladung|kündigung|antrag|zeugnis|erinnerung|bestätigung|schein|plan|liste|ordner|karton|kiste|ablage|bitte|achtung|wichtig|aushang|notiz)/i;
const GESPERRT = (s        ) => /^(?:[A-ZÄÖÜ]\s){3,}/.test(s + " ");
const GROSS = (s        ) => /[A-ZÄÖÜ]{3}/.test(s) && s === s.toUpperCase();
const WORT_ENDE = new RegExp(`${SCHRIFTSTUECK_WORT.source}$`, "i");
function istTitel(s        )          {
  if (TITEL.test(s) || GESPERRT(s) || /^\(/.test(s) || /^[*#=_-]{2,}/.test(s) || (GROSS(s) && SCHRIFTSTUECK_WORT.test(s))) return true;
  const worte = s.split(/\s+/), erstes = worte[0].replace(/[:.,]$/, "");
  // „Wohnungsgeberbestätigung“, „KAUFVERTRAG über …“, „Änderungsvereinbarung zum Arbeitsvertrag“, „Rechnung Nr. 5“
  return WORT_ENDE.test(erstes) && (worte.length === 1 || GROSS(erstes) || /^([a-zäöü]|nr\b|\d)/.test(worte[1]));
}
const GEBIET = /^(stadt|gemeinde|markt|landkreis|kreis|land|freistaat|magistrat|kreisverwaltung|stadtverwaltung|verbandsgemeinde|amt)\b|^\S*(amt|gericht|präsidium|ministerium|behörde)\b/i;
const EIGENE_STELLE = /^(amt\b|klinik|institut|eigenbetrieb|fachbereich|fakultät|zentrum)/i;

// Absender-Runde 14.11.2026 (an verbrauchten Stapeln gelernt, Regeln docs/PRUEFSTAPEL-TRAINING-WOCHENENDE-REGELN.md): Logos und Ränder werden von
// der Texterkennung als Zeichenreste vor und hinter dem Namen gelesen („Zn Beispiel Versicherung AG“, „® Inkasso GmbH“, „Firma GmbH BA“, „Amt rs |“).
const RAND_WORT = /^(an|am|im|in|zu|zum|zur|der|die|das|den|dem|des|dr|st|von|vom|und|bei|für|auf|aus|mit|per|ab|ob|so|da|wo|du|er|es|wir|ihr|sie)$/i;
const RECHTSFORM_KURZ = /^(ag|kg|se|ug|eg|ev|ek|kgaa|ohg|mbh|gbr|sa|ab|as|oy|bv|nv|ltd|inc|llc|plc|spa|srl|eu|de)$/i;
export function ocrRand(zeile        )         {
  if (/^\s*\[/.test(zeile)) return zeile;                                   // „[Scan Teil 1 von 3]“: Vermerk, bleibt wie er ist
  const zeichen = (zeile.match(/[^\p{L}\d\s]/gu) || []).length, buchst = (zeile.match(/\p{L}/gu) || []).length;
  if (zeichen >= 3 && buchst < zeichen) return "";                         // überwiegend Zeichenreste („= - BEE == —“)
  let s = zeile.replace(/^[^\p{L}\d"„(]+/u, "").replace(/^\d[a-z]?\s+(?=\p{L})/u, "");   // „7 Seniorenkreis …“, „7z Vorgangs-Nr.“
  if (/^[A-ZÄÖÜ]{2}\s+/.test(s) && GEBIET.test(s.replace(/^\S+\s+/, ""))) s = s.replace(/^\S+\s+/, "");   // „FB Finanzamt …“
  let wortRest = false;
  for (let k = 0; k < 2; k++) {
    const m = s.match(/^((?:[a-zäöü]{1,3}|[A-ZÄÖÜ][a-zäöü]?)[\]|)}>]?)\s+(?=[A-ZÄÖÜ][\wäöüß-]{2,})/);
    if (!m || RAND_WORT.test(m[1])) break;
    s = s.slice(m[0].length); wortRest = true;
  }
  if (wortRest && !/\s/.test(s.trim())) return "";                        // „een Peer“: vor einem einzelnen Wort ist meist alles Rest
  for (let k = 0; k < 3; k++) {
    const m = s.match(/\s+([a-zäöü]{1,2}|[A-ZÄÖÜ][a-zäöü]?|[A-ZÄÖÜ]{2}|\d|[a-z]\d|[|\]}=—–_~»«*]+|\((?:ex|e|x)\))\s*$/);
    if (!m || RECHTSFORM_KURZ.test(m[1])) break;
    if (/\d/.test(m[1]) && !(GEBIET.test(s) || RECHTSFORM.test(s))) break;   // Hausnummern bleiben; nur „Finanzamt Unistadt 7“
    s = s.slice(0, m.index);
  }
  return s.replace(/\s+[|\]}]+\s*$/, "").trim();
}
/** Name ist nur Straße mit Hausnummer, nur Postfach oder nur Zeichenreste (kein Wort mit drei Buchstaben). */
const OBERFLAECHE = /^(?:\S{1,3}\s+)?zeichen\b|^(vorname|nachname|name|versicherungsschein|vorgangs)\b|^(posteingang|mitteilungen|benachrichtigungen|nachrichten|neue nachricht|startseite|übersicht|menü|einstellungen|zurück|suche|profil|mein konto|meine daten|kassenbon|digitaler kassenbon|ihr schreiben|ihre nachricht|ihre anfrage|ihr antrag|unser zeichen|ihr zeichen)\b/i;
/** Englische Feldnamen auf Belegen von Online-Diensten (15.11.2026): „Date due“, „Bill to“, „Invoice number“ sind keine Absender. */
export const englischesFeld = (n        ) => /^(date|invoice|receipt|bill to|bill\b|ship to|sold to|amount|total|subtotal|payment|description|qty|quantity|summary|due|order)\b/i.test(n.trim());
const KEIN_ABSENDER = (n        ) => {
  const worte = n.split(/\s+/), kurz = worte.filter((x) => /^\p{L}{1,2}$/u.test(x) && !RECHTSFORM_KURZ.test(x) && !/^(dr|st|am|an|im|in|zu|zum|zur)$/i.test(x)).length;
  if (englischesFeld(n)) return true;
  return /^[A-ZÄÖÜ][\wäöüß.-]*(straße|strasse|str\.|weg|platz|ring|allee|gasse|damm|chaussee|ufer|steig|pfad)\s*\d/i.test(n) || /^postfach\b/i.test(n) || !/\p{L}{3}/u.test(n)
    || OBERFLAECHE.test(n) || /\bi{2,}\b|(?<![\p{L}])(\p{L})\1{2,}(?![\p{L}])/iu.test(n) || worte.length >= 3 && kurz * 2 >= worte.length;   // „iii ii 4428816“, „fr ee naeim er ren“
};

/** Aus einer Kopfzeile den Namen herausschälen: erste Spalte, ohne Anschrift, Abteilung, Werbespruch, Datum, Kürzel in Klammern, „Inh. …“. */
export function nameAusZeile(zeile        , fuss = false)         {
  const spalten = zeile.trim().split(/\s{2,}|\t+/).map((s) => s.trim()).filter(Boolean);
  const ETIKETT = /^(arbeitgeber|absender|von|aussteller|verkäufer|verkäuferin|vermieter|vermieterin|auftragnehmer|anbieter|lieferant|firma)\s*:\s*/i;
  if (spalten.length > 1 && ETIKETT.test(spalten[0] + " ")) spalten.shift();
  let s = spalten.find((x) => !istTitel(x) && !KEIN_NAME.test(x) && !/^[\d\s.,:/-]+$/.test(x)) || "";
  s = s.replace(/^(arbeitgeber|absender|von|aussteller|verkäufer|verkäuferin|vermieter|vermieterin|auftragnehmer|anbieter|lieferant|firma)\s*:\s*/i, "");
  s = s.split(/\s+[·•|]\s+|\s+\/\/\s+/)[0];
  s = s.replace(/\s+(inh\.|inhaber(in)?\b|c\/o\b).*$/i, "").replace(/\s*\([^)]*\)?\s*$/, "");
  s = s.replace(/[\s–—-]+$/, "");
  const strich = s.split(/\s+[–—-]\s+/);
  if (strich.length > 1) {
    const rest = strich.slice(1).join(" – ");
    // Behörden nennen die Stelle mit („Stadt X – Steueramt“); bei Firmen ist es Abteilung oder Werbespruch
    s = !fuss && (GEBIET.test(strich[0]) || EIGENE_STELLE.test(rest)) && !/^(ihr|ihre)\b/i.test(rest) && !istTitel(strich[1]) ? strich.filter((x, i) => i === 0 || !istTitel(x) && !/^team\b|(kasse|service|kundendienst)$/i.test(x)).join(" – ") : strich[0];
  }
  s = s.replace(/,\s*(?=[^,]*\d).*$/, "");                       // „, Straße 5, 12345 Ort“
  if (fuss) s = s.replace(/,.*$/, "");                            // Fußzeile: „Firma AG, Ort“
  s = s.replace(/\s+(D-|DK-|A-|CH-)?\d{5}\s+\S.*$/, "");
  s = kuerze(s);
  s = s.replace(/\s+(?:den\s+|vom\s+)?\d{1,2}\.\s?\d{1,2}\.\s?\d{2,4}$/, "").replace(/\s+\d{1,2}[./]\d{2,4}$/, "");
  // Hausnummer am Ende („Firma Am Markt 9“) – nur wenn davor noch ein Name aus zwei Wörtern bleibt
  const haus = s.match(/^(\S+\s+\S+.*?)\s+(?:(?:im|am|an der|auf dem|auf der|zum|zur|in der|unter(?:e|en)?|ober(?:e|en)?)\s+)?[A-ZÄÖÜ][\wäöüß.-]*\s+\d{1,4}[a-z]?$/);
  if (haus) s = haus[1];
  return s.replace(/\s*[.,;:·•|–—-]+\s*$/, "").replace(/\s{2,}/g, " ").trim();
}

const namensartig = (s        ) => s.length >= 3 && s.length <= 64 && s.split(/\s+/).length <= 8 && /^["„]?[A-ZÄÖÜ]|^\d+\S/.test(s) && !/[!?]$|[a-zäöüß]\.$/.test(s.replace(/(e\.\s?v|e\.\s?k|a\.\s?g|co|dr|str|inh)\.$/i, "")) && !ANREDE_ZEILE.test(s) && !EMPFAENGER_ZEILE.test(s) && !DATUM_IN_ZEILE.test(s) && !/\d,\d{2}|@|\b(ist|sind|wird|werden|haben|hat|bitte|wir|sie|ich)\b/i.test(s);
const istMailKopf = (zeilen          ) => { const k = zeilen.slice(0, 7); return k.some((z) => /^(von|from)\s*:.*@/i.test(z)) || k.some((z) => /^(von|from)\s*:/i.test(z)) && k.some((z) => /^(betreff|subject|datum|date|gesendet|an|to)\s*:/i.test(z)) || (/^(betreff|subject)\s*:/i.test(k[0] || "") && !k.some((z) => EMPFAENGER_ZEILE.test(z))); };

export function erkenneAbsender(kopf        )                   {
  const alle = kopf.split(/\r?\n/).map((z) => z.trim()).filter(Boolean);
  if (istMailKopf(alle)) return undefined; // gespeicherte Mail: Absender steht in „Von:“ und in der Fußzeile → absenderAusGruss (ganzer Text)
  const zeilen = alle.map(ocrRand).filter((z) => z && !TITEL.test(z)).slice(0, 18);
  // Briefkopf: die erste Zeile, die keine Überschrift, kein Etikett und kein Datum ist
  let i = 0;
  while (i < zeilen.length && i < 6) {
    const z = zeilen[i];
    if (ANREDE_ZEILE.test(z) || EMPFAENGER_ZEILE.test(z)) break;
    if (ORT_DATUM.test(z)) { i++; continue; }
    const n = nameAusZeile(z);
    if (n && namensartig(n) && !istTitel(n) && !KEIN_NAME.test(n) && !KEIN_ABSENDER(n)) {
      const firma = FIRMA.test(n);
      const spur = ADRESS_SPUR.test(z.slice(Math.min(z.length, n.length))) || zeilen.slice(i + 1, i + 4).some((x) => ADRESS_SPUR.test(x) && !EMPFAENGER_ZEILE.test(x));
      if (firma) return w(n, i === 0 || spur, i === 0 ? "Briefkopf oben" : "Briefkopf oben (nach der Überschrift)");
      if (spur) return w(n, i === 0, "erste Zeile mit Anschrift darunter");
      if (i === 0 && !GROSS(n)) return w(n, false, "erste Zeile, ohne Firmenmerkmal");
      if (i === 0 && GROSS(n) && !SCHRIFTSTUECK_WORT.test(n)) return w(n, false, "erste Zeile, ohne Firmenmerkmal");
    }
    i++;
  }
  // Absenderzeile über dem Anschriftfeld: „Firma · Straße · PLZ Ort“
  for (const z of zeilen) {
    const m = z.match(/^(.+?)\s+[·|•]\s+.+\d{5}\s/);
    if (m && FIRMA.test(m[1]) && !EMPFAENGER_ZEILE.test(z)) { const n = nameAusZeile(z); if (n.length >= 3) return w(n, true, "Absenderzeile über der Anschrift"); }
  }
  // Rückfall: eine Zeile mit Firmenmerkmal weiter unten im Kopf (vor der Anrede)
  for (const roh of zeilen.slice(0, 6)) {
    if (ANREDE_ZEILE.test(roh)) break;
    const z = nameAusZeile(roh);
    if (z && FIRMA.test(z) && z.length <= 70 && !EMPFAENGER_ZEILE.test(roh) && !istTitel(z) && namensartig(z) && !KEIN_ABSENDER(z)) return w(z, false, "Zeile mit Firmenmerkmal im Kopf");
  }
  return undefined;
}

const umschrift = (s        ) => s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]/g, "");
const ROLLE_VORNE = /^(?:(?:ihr|ihre|dein|deine|euer|eure|das|vom|von der|von)\s+)?(?:(?:team|serviceteam|kundenservice)\s+(?:von|der|des|vom)\s+)?(?:(?:leitung|geschäftsführung|sekretariat|vorstand|i\.\s?a\.|i\.\s?v\.)\s+)?/i;

/** Gespeicherte Mail („Von: …“ als Text): Name aus der Fußzeile, der zur Adresse passt; sonst der Anzeigename. */
function absenderAusMail(zeilen          )                   {
  const von = zeilen.slice(0, 7).find((z) => /^(von|from)\s*:/i.test(z))?.replace(/^(von|from)\s*:\s*/i, "") || "";
  const adr = von.match(/[\w.+-]+@([\w.-]+)/);
  const anzeige = von.replace(/<[^>]*>/, "").replace(/[\w.+-]+@[\w.-]+/, "").replace(/["']/g, "").trim();
  const koerper = zeilen.filter((z) => !/^(von|from|an|to|cc|betreff|subject|datum|date|gesendet)\s*:/i.test(z));
  const marken = adr ? adr[1].toLowerCase().split(/[.-]/).slice(0, -1).filter((t) => t.length >= 4 && !/^(mail|email|post|info|service|online|shop|news|kunden|portal)$/.test(t)) : [];
  const passt = (name        ) => { const u = umschrift(name); return marken.some((t) => u.includes(t) || name.split(/[\s-]+/).some((wort) => wort.length >= 6 && t.includes(umschrift(wort)) && umschrift(wort).length >= 6)); };
  const kandidat = (z        ) => { const n = nameAusZeile(z.replace(ROLLE_VORNE, ""), true); return n && namensartig(n) && n.split(/\s+/).length <= 6 && !/^\d/.test(n) ? n : ""; };
  if (anzeige && passt(anzeige) && namensartig(anzeige) && !/^(ihr|ihre|dein|deine)\b/i.test(anzeige)) return w(anzeige, true, "Anzeigename in „Von:“, passt zur Adresse");
  if (marken.length) for (const z of [...koerper].reverse()) { const n = kandidat(z); if (n && passt(n)) return w(n, true, "Fußzeile der Mail, passt zur Absenderadresse"); }
  for (const z of koerper.slice(-3).reverse()) { const n = kandidat(z); if (n && RECHTSFORM.test(n)) return w(n, true, "Fußzeile der Mail"); }
  if (anzeige && !/^(ihr|ihre|dein|deine)\b/i.test(anzeige) && namensartig(anzeige)) return w(anzeige, Boolean(adr), "Anzeigename in „Von:“");
  if (marken.length) { // Name irgendwo im Text (z. B. im Betreff), der zur Adresse passt
    for (const z of zeilen) for (const m of z.matchAll(/[A-ZÄÖÜ][\wäöüß-]+(?:\s+(?:(?:am|für|und|&|y)\s+)?[A-ZÄÖÜ][\wäöüß-]+){0,4}/g)) {
      const n = m[0].replace(/^(Ihr|Ihre|Dein|Deine|Sie|Wir|Der|Die|Das)\s+/, ""); if (passt(n) && n.split(/\s+/).length >= 2) return w(n.replace(/[.,]$/, ""), false, "Name im Text, passt zur Absenderadresse");
    }
  }
  return undefined;
}

/** Absender unter der Grußformel oder in der Fußzeile (wenn der Briefkopf fehlt): „Mit freundlichen Grüßen / Firma GmbH“, private Unterschrift. */
export function absenderAusGruss(text        )                   {
  const zeilen = text.split(/\r?\n/).map((z) => z.trim()).filter(Boolean);
  const mail = istMailKopf(zeilen);
  if (mail) { const m = absenderAusMail(zeilen); if (m) return m; }
  let g = -1;
  for (let i = zeilen.length - 1; i >= 0; i--) if (GRUSSFORMEL.test(zeilen[i]) && zeilen[i].length <= 60) { g = i; break; }
  if (g >= 0) {
    const nach = zeilen.slice(g + 1, g + 5).filter((z) => !/^(ps|p\.s\.|anlage|anlagen|tel|telefon|fax|mobil)\b/i.test(z));
    for (const z of nach) { const n = nameAusZeile(z.replace(ROLLE_VORNE, ""), true); if (n && FIRMA.test(n) && namensartig(n)) return w(n, true, "unter der Grußformel"); }
    // private Unterschrift: Name in derselben Zeile hinter der Grußformel oder in der nächsten
    const selbe = zeilen[g].match(/(?:grüße|gruß|grüsse|gedrückt|umarmt|liebe|bald)\s*,?\s+(?:von\s+)?(?:(?:dein|deine|deiner|deinem|euer|eure|eurer|ihr|ihre)\s+)?([A-ZÄÖÜ][\wäöüß-]+(?:\s+(?:&|und|u\.)?\s*[A-ZÄÖÜ][\wäöüß-]+){0,3})\s*$/);
    const roh = (nach[0] && !/^(i\.\s?a\.|i\.\s?v\.|im auftrag)\s*$/i.test(nach[0]) ? nach[0] : nach[1]) || "";
    const name = roh.replace(/^(?:(?:dein|deine|euer|eure|ihr|ihre)\s+)/i, "").replace(/^(i\.\s?a\.|i\.\s?v\.)\s*/i, "").replace(/,.*$/, "").replace(/\s*\(.*$/, "").trim();
    if (name && /^[A-ZÄÖÜ][\wäöüß.-]*(?:\s+(?:&|und|u\.|von|van|de)?\s*[A-ZÄÖÜ][\wäöüß.-]*){0,3}$/.test(name) && !DATUM_IN_ZEILE.test(name) && name.length <= 40) return w(name, false, "Unterschrift unter der Grußformel");
    if (selbe && !/^(Grüße|Gruß)$/.test(selbe[1])) return w(selbe[1], false, "Unterschrift in der Grußzeile");
  }
  // „Deine Hanne“, „Eure Tante Gerda“, „Ihr Max Beispiel“ als eigene Zeile am Schluss
  for (const z of zeilen.slice(-6).reverse()) { const m = z.match(/^(?:dein|deine|euer|eure|ihr|ihre)\s+([A-ZÄÖÜ][\wäöüß-]+(?:\s+[A-ZÄÖÜ][\wäöüß-]+){0,2})\s*(?:\(.*)?$/i); if (m && !/team|service|kunden/i.test(m[1])) return w(m[1], false, "Unterschrift am Schluss"); }
  for (const z of zeilen.slice(-3).reverse()) { const n = nameAusZeile(z.replace(ROLLE_VORNE, ""), true); if (n && RECHTSFORM.test(n) && namensartig(n) && n.split(/\s+/).length <= 6) return w(n, mail, "Fußzeile"); }
  return undefined;
}

// ---------- 2.28.128 (HS5/Klaus 19.12.): Absender bestätigt, wenn er an einer zweiten, unabhängigen Stelle steht ----------
// Klaus' Gerät (0.4.44 in FA 2.28.127): bei Gehaltsabrechnungen und Rechnungen fragte der Organizer „Absender?“, obwohl der Name im Kopf UND in der
// Rücksendezeile über dem Anschriftfeld bzw. in der Fußzeile (Geschäftsführung, Registergericht, USt-IdNr.) steht. Eine Stelle allein bleibt unsicher
// (Absender-Runde: „Briefkopf → sicher“ war in 44 von 93 Fällen falsch); zwei übereinstimmende Stellen sind die Bestätigung.
/** Buchstaben ohne Akzente, klein; Umlaute als a/o/u (Texterkennung liest „ü“ oft als „u“). */
const faltB = (s        ) => s.toLowerCase().replace(/ß/g, "ss").normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
const ABS_FUELL = new Set(["und", "der", "die", "das", "des", "den", "dem", "fur", "fuer", "von", "vom", "zum", "zur", "bei", "mbh", "gmbh", "ag", "kg", "eg", "ug", "se", "ohg", "co", "ev", "beispiel"]);
/** Tokens eines Namens, die ihn ausmachen (ab 3 Buchstaben, ohne Füllwörter und Rechtsform). */
const absTokens = (s        ) => faltB(s).split(/[^a-z0-9]+/).filter((x) => x.length >= 3 && !ABS_FUELL.has(x));
/** gleich bis auf einen Lesefehler (ab 5 Buchstaben ein Zeichen anders/fehlt) */
function fastGleich(a        , b        )          {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, fehler = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++fehler > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return fehler + (a.length - i) + (b.length - j) <= 1;
}
/** Steht der Name `wert` in `zeile`? Alle prägenden Tokens (bei einem Token: es selbst, ab 4 Buchstaben), je mit höchstens einem Lesefehler. */
export function nameInZeile(wert        , zeile        )          {
  const n = absTokens(wert), z = absTokens(zeile); if (!n.length || !z.length) return false;
  if (n.length === 1 && n[0].length < 4) return false;
  return n.every((t) => z.some((x) => fastGleich(t, x)));
}
const IMPRESSUM = /gesch(?:ä|ae|a)ftsf(?:ü|ue|u)hr|registergericht|amtsgericht|\bhrb?\s*\d|ust[.\s-]*id|umsatzsteuer|steuer-?nr|\bsitz\b|vorstand|inhaber|aufsichtsrat|handelsregister|gl(?:ä|ae|a)ubiger-?id/i;
/** Rücksendezeile über dem Anschriftfeld: „Firma · Straße 1 · 12345 Ort“ (auch „ - “, „ | “, „, “ als Trenner, Postfach) im Kopf, danach das Anschriftfeld. */
export function ruecksendeZeile(text        )                                              {
  const zeilen = text.split(/\r?\n/).map((z) => z.trim()).filter(Boolean).slice(0, 25);
  for (let i = 0; i < zeilen.length; i++) {
    const z = zeilen[i];
    if (EMPFAENGER_ZEILE.test(z) || ANREDE_ZEILE.test(z)) continue;
    const teile = z.split(/\s+[·•|–—-]\s+|\s*[·•|]\s*|,\s+/).map((x) => x.trim()).filter(Boolean);
    if (teile.length < 2 || teile.length > 5) continue;
    const rest = teile.slice(1).join(" ");
    if (!/\b\d{5}\b|postfach/i.test(rest)) continue;
    if (!/[a-zäöüß.](straße|strasse|str\.|weg|platz|ring|allee|gasse|damm|chaussee|ufer|markt)\s*\d|postfach|\b\d{1,4}[a-z]?\b/i.test(rest)) continue;
    // darunter (innerhalb von drei Zeilen) beginnt das Anschriftfeld: „Herrn/Frau/Firma …“ oder ein Name mit Straße/PLZ darunter
    const darunter = zeilen.slice(i + 1, i + 4), STR = /[a-zäöüß.](straße|strasse|str\.|weg|platz|ring|allee|gasse|damm|chaussee|ufer)\s*\d|^\d{5}\s+\S|postfach/i;
    const feld = darunter.some((x, k) => (EMPFAENGER_ZEILE.test(x) || /^[A-ZÄÖÜ][a-zäöüß.-]+(?:\s+[A-ZÄÖÜ][\wäöüß.-]+){1,3}$/.test(x)) && STR.test(darunter[k + 1] || "") || EMPFAENGER_ZEILE.test(x) && STR.test(x));
    if (!feld) continue;
    const name = nameAusZeile(teile[0]);
    if (darunter.some((x) => nameInZeile(name, x))) continue; // die Zeile nennt den Empfänger selbst
    if (name && namensartig(name) && !KEIN_ABSENDER(name) && !istTitel(name)) return { name, zeile: z };
  }
  return undefined;
}
/** Zweite Stelle für den Absender `wert` (außer der, an der er gefunden wurde): Rücksendezeile, Fußzeile mit Impressum/Rechtsform, Grußformel. */
export function absenderBestaetigt(wert        , text        )                     {
  if (!wert || wert === "unbekannt") return undefined;
  // ein Ortsname („12345 Beispielstadt“, „Beispielstadt, 04.09.2026“) ist kein Absender, auch wenn er oben und unten steht
  const wq = wert.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (new RegExp(`\\b\\d{5}\\s+${wq}\\b|(?:^|\\n)\\s*${wq}\\s*,\\s*(?:den\\s+)?\\d{1,2}\\.`, "i").test(text)) return undefined;
  const zeilen = text.split(/\r?\n/).map((z) => z.trim()).filter(Boolean);
  const r = ruecksendeZeile(text);
  const kopf = zeilen.slice(0, 8).some((z) => nameInZeile(wert, z) && z !== r?.zeile);
  if (r && nameInZeile(wert, r.name) && kopf) return "Briefkopf und Rücksendezeile über dem Anschriftfeld stimmen überein";
  const fuss = zeilen.slice(Math.max(8, zeilen.length - 10));
  // Fußzeile: die Zeile mit dem Namen trägt selbst Rechtsform/Impressum oder steht direkt neben einer Impressum-Zeile (nicht bloß ein Ortsname irgendwo unten)
  const fi = fuss.findIndex((z, k) => nameInZeile(wert, z) && (RECHTSFORM.test(z) || IMPRESSUM.test(z) || IMPRESSUM.test(fuss[k - 1] || "") || IMPRESSUM.test(fuss[k + 1] || "")));
  if (fi >= 0 && (kopf || (r && nameInZeile(wert, r.name))) && !/^(?:stadt|gemeinde)?\s*[a-zäöüß-]+$/i.test(absTokens(wert).length === 1 ? wert : "")) return r && nameInZeile(wert, r.name) ? "Rücksendezeile und Fußzeile stimmen überein" : "Briefkopf und Fußzeile (Impressum) stimmen überein";
  const g = absenderAusGruss(text);
  if (g && g.wert !== wert && nameInZeile(wert, g.wert) && kopf && g.sicher) return "Briefkopf und Grußformel stimmen überein";
  return undefined;
}

/** Absender aus der Rücksendezeile: sicher, wenn er dort UND an einer zweiten Stelle steht oder eine Firma/Stelle ist (FIRMA). */
export function absenderAusRuecksende(text        )                   {
  const r = ruecksendeZeile(text); if (!r) return undefined;
  const b = absenderBestaetigt(r.name, text);
  if (b) return w(r.name, true, b);
  return FIRMA.test(r.name) ? w(r.name, true, "Rücksendezeile über dem Anschriftfeld") : w(r.name, false, "Rücksendezeile über dem Anschriftfeld, ohne zweite Stelle");
}

// ---------- Sieb 5: wer ist gemeint, Frist, Betrag ----------
/** 2.28.129 (HS5/Klaus 19.12., Werkstattrechnung eines Vertragsbetriebs): das Anschriftfeld so, wie ein Brief es meint – die Zeile „Herrn/Frau“ und die
 *  drei Zeilen darunter ohne die rechte Spalte (ab drei Leerzeichen: Rechnungsdatum, Kundennummer …), „Nachname, Vorname“ als „Vorname Nachname“.
 *  Alle übrigen Zeilen bleiben, wie sie sind. */
export function anschriftText(text        )         {
  if ((globalThis                                ).__werkstattAlt) return text;
  const z = (text || "").split("\n"), links = (l        ) => l.replace(/^\s+/, "").split(/\s{3,}|\t/)[0].trimEnd();
  for (let i = 0; i < Math.min(z.length, 60); i++) {
    if (!/^(?:herrn?|frau)\b\.?$/i.test(links(z[i]))) continue;
    z[i] = links(z[i]);
    for (let k = 1; k <= 3 && i + k < z.length; k++) {
      const l = links(z[i + k]);
      const um = k === 1 ? /^((?:von\s+|van\s+|de\s+)?[A-ZÄÖÜ][\wäöüß-]+(?:-[A-ZÄÖÜ][\wäöüß-]+)?),\s*((?:dr\.\s+)?[A-ZÄÖÜ][\wäöüß-]+(?:[\s-][A-ZÄÖÜ][\wäöüß-]+)?)$/.exec(l) : null;
      z[i + k] = um ? `${um[2]} ${um[1]}` : l;
    }
    break;
  }
  return z.join("\n");
}
const nameKleinAlt = () => !!(globalThis                                ).__nameKleinAlt;
const KEIN_NAMENSWORT = /^(zus|zzgl|inkl|ggf|bzw|und|oder|von|zu|im|am|an|der|die|das|des|den|dem|vom|zur|zum|abs|abt|str|nr|tel|fax)\.?$/i;
/** 0.4.48: ein Namenswort beginnt mit einem Großbuchstaben, hat mindestens zwei Buchstaben und ist kein Kürzel („zus.“, „zzgl.“, „Nr.“). */
export const istNamensWort = (x        ) => /^[A-ZÄÖÜ][A-Za-zÄÖÜäöüß]+(?:-[A-ZÄÖÜ][A-Za-zÄÖÜäöüß]+)?$/.test(x) && !KEIN_NAMENSWORT.test(x);
export function erkenneBetrifft(text        )                   {
  const anrede = text.match(/sehr geehrte[r]?\s+(frau|herr)\s+((?:dr\.\s+)?[A-ZÄÖÜ][\wäöüß-]+(?:\s[A-ZÄÖÜ][\wäöüß-]+)?)/i);
  if (anrede && (nameKleinAlt() || istNamensWort(anrede[2].replace(/^dr\.\s+/i, "").split(/\s+/)[0]))) return w(`${anrede[1][0].toUpperCase()}${anrede[1].slice(1).toLowerCase()} ${anrede[2]}`, true, `Anrede „${anrede[0].trim()}“`);
  const anredeFamilie = text.match(/(?:sehr geehrte|liebe)\s+familie\s+([A-ZÄÖÜ][\wäöüß-]+)/i);
  if (anredeFamilie) return w(`Familie ${anredeFamilie[1]}`, true, `Anrede „${anredeFamilie[0].trim()}“`);
  // ausdrücklich genannte Person (Schüler, Kind, Patient) – vor dem Anschriftfeld, das bei Schulbriefen nur die Eltern nennt
  const rolle = text.match(/(?:patient(?:in)?|schüler(?:in)?|kind|versicherte[r]?)\s*:\s*([A-ZÄÖÜ][\wäöüß-]+(?:\s[A-ZÄÖÜ][\wäöüß-]+)?)/i);
  if (rolle) return w(rolle[1], true, `„${rolle[0].trim()}“`);
  const feld = text.match(/^(herrn|frau)\s*\n?\s*([A-ZÄÖÜ][\wäöüß-]+(?:\s[A-ZÄÖÜ][\wäöüß-]+)+)/im);
  // 0.4.45: der Name endet an der Zeile (vorher „Herr Feldmark\nAhornweg“ – die Straße der nächsten Zeile hing mit dran)
  // Prüf-Sitzung 17.12. (Punkt 15): „Herrn Amtsrat⏎Tore Sandmoor“ – ein Titel allein auf der Zeile ist nicht der Name
  if (feld) { const zeilen = feld[2].split("\n").map((x) => x.trim()).filter(Boolean);
    const titel = /^((ober|regierungs|amts|justiz|studien|stadt|bau)?(rat|rätin)|dr\.?|prof\.?|rechtsanwalt|rechtsanwältin|notar|notarin|steuerberater|steuerberaterin|pfarrer|pfarrerin)$/i;
    const zeile = titel.test(zeilen[0] || "") && zeilen[1] ? zeilen[1] : zeilen[0] || "";
    // 0.4.48 (Klaus' Abrechnungen 2005: Person „Herr zus“): der Nachname beginnt groß und ist kein Kürzel – die Suche ohne Groß-/Kleinschreibung nahm sonst „zus.“
    const woerter = zeile.split(/\s+/), name = nameKleinAlt() ? woerter.slice(-1)[0] : [...woerter].reverse().find(istNamensWort);
    if (name) return w(`${/herrn/i.test(feld[1]) ? "Herr" : "Frau"} ${name}`, true, "Anschriftfeld"); }
  const familie = text.match(/^familie\s+([A-ZÄÖÜ][\wäöüß-]+)/im);
  if (familie) return w(`Familie ${familie[1]}`, true, "Anschriftfeld „Familie …“");
  // 0.4.45 (HS4/Klaus 17.12.): ein Kennzeichen ist der Bezug „Fahrzeug“ (Datei.fahrzeug, Sieb 5), nicht die Person
  if (/sehr geehrte damen und herren|liebe eltern|liebe kundin|lieber kunde/i.test(text)) return w("allgemein", false, "allgemeine Anrede");
  return undefined;
}

// ---------- Frist ----------
const MONAT_RE = "januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember";
const MONAT_KURZ                         = { jan: 1, feb: 2, "mär": 3, mrz: 3, apr: 4, mai: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, okt: 10, nov: 11, dez: 12 };

/** Alle Datumsangaben mit Stelle und Länge – auch ohne Jahr („15.02.“, „12. Juni“); das Jahr kommt dann aus dem Briefdatum (nächstes Vorkommen ab dort). */
function datumsStellen(t        , bezug         )                                                                       {
  const aus                                                                       = [];
  const mitJahr = (tag        , monat        , jahr                    )                                            => {
    if (jahr) return { iso: isoDatum(jahr.length === 2 ? jahrVoll(Number(jahr)) : Number(jahr), monat, tag), ohneJahr: false };
    if (!bezug) return { iso: null, ohneJahr: true };
    const j = Number(bezug.slice(0, 4)); const dies = isoDatum(j, monat, tag);
    // bis zu drei Wochen vor dem Briefdatum gilt noch dasselbe Jahr (Brief nennt einen gerade vergangenen Tag), sonst das nächste
    const grenze = new Date(`${bezug}T12:00:00Z`); grenze.setUTCDate(grenze.getUTCDate() - 21);
    return { iso: dies && dies >= grenze.toISOString().slice(0, 10) ? dies : isoDatum(j + 1, monat, tag), ohneJahr: true };
  };
  const re = new RegExp(`\\b(\\d{1,2})\\.\\s?(?:(\\d{1,2})\\.(?:\\s?(\\d{4}|\\d{2})(?!\\d|[.,]\\d))?|(${MONAT_RE}|jan|feb|mär|mrz|apr|jun|jul|aug|sept?|okt|nov|dez)\\.?(?:\\s(\\d{4}))?(?![a-zäöü]))`, "gi");
  for (const m of t.matchAll(re)) {
    const tag = Number(m[1]);
    const monat = m[2] ? Number(m[2]) : (MONATE.indexOf(m[4].toLowerCase()) + 1 || MONAT_KURZ[m[4].toLowerCase()] || 0);
    const { iso, ohneJahr } = mitJahr(tag, monat, m[2] ? m[3] : m[5]);
    const pos = m.index ?? 0;
    // „17.01. – 16.03.2025“, Uhrzeiten „8.00–12.00“ und Beträge sind keine einzelnen Tage
    if (iso && !/[\d,]$/.test(t.slice(Math.max(0, pos - 1), pos))) aus.push({ iso, pos, ende: pos + m[0].length, ohneJahr });
  }
  return aus;
}

const WOCHENTAG = "(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag|mo|di|mi|do|fr|sa|so)\\.?,?\\s+(?:den\\s+|dem\\s+|der\\s+)?";
const HANDLUNG = /überw|zahl|begleich|ausgleich|ausgegl|entricht|einzureich|einreich|reichen sie|nachreich|nachzureich|zusend|senden|schick|zurück|vorleg|vorzuleg|melde|mitteil|mitzuteil|antwort|äußer|abgeb|abzugeb|abgabe|rückgabe|bescheid|vornehm|vorzunehm|erledig|erwarte|eingang|\bbitte|bitten|holen|abhol|teilen sie|beheb|gleichen|gebunden|übermitt|nachprüf|konto\b|iban|zurückzuführ|aufzuforder|fordere|fordern|eingehen|eingegangen sein|vorliegen|brauchen wir|benötigen wir|anmeld|nachhol|nachzuhol|unterschr|ausfüll|ausgefüllt|beseitig|entfern|herunter|kürzen|schneid|frist|fällig|restbetrag|restzahlung|anzahlung|erstatten|nachweis|buchen sie|sagen sie|geben sie|gebt|sagt|meldet/i;
const KEINE_FRIST = /kündig|widerspr|widerruf|einspruch|klage|gültig|garantie|gewährleist|umtausch|original|verlänger|laufzeit|befristet|bewillig|zeitraum|\bzeit\b|\bgilt\b|gelten|abgelaufen|versichert|preisbindung|abgebucht|eingezogen|ziehen wir|buchen wir|erhalten sie|überweisen wir|zahlen wir|erstatten wir|endet|ablauf|beginn|gebunden|zinsbindung|beitragszahlung|leistungsdauer|stichtag|\bläuft|\bhalte[nt]?\b|nur bis|bei (?:abschluss|zahlung|bestellung|buchung)\b|\bskonto|\d\.\s*(?:\([^)]*\)\s*)?(?:–|-|bis)\s*(?:zum\s+)?$|\d{1,2}\.\d{1,2}\.(?:\d{2,4})?\s*(?:–|-|bis)\s*(?:zum\s+)?(?:[a-z]{2}\.?,?\s+)?$|\b(?:19|20)\d{2}\s*(?:–|-|bis)\s*$/i;
const ohneVerneinung = (x        ) => x.replace(/rücklastschrift\w*/gi, "").replace(/(?:kein\w*|nicht|ohne)\b[^.]{0,60}?(?:lastschrift\w*|mandat|einzug\w*)/gi, "").replace(/(?:lastschrift\w*|mandat|einzug\w*)[^.]{0,50}?(?:nicht vor|nicht erteilt|nicht vorliegt|fehlt)/gi, "").replace(/(?:sofern|falls|wenn)\b[^.]{0,80}?(?:lastschrift\w*|mandat|einzug\w*|abbuch\w*)[^.]*/gi, "");
const ABBUCHUNG = /abbuch|abgebucht|buchen wir|ziehen wir|eingezogen|einzug|lastschrift|sepa-mandat|belasten wir|wird belastet/i;
const TERMIN_WORT = /termin|wann\s*:|tag\s*:|beginn\s*:|am\s*:|abfahrt|reserviert|gebucht|einladung|kommen sie|findet statt|bitte erscheinen|kommt am|kommt!?\s|vorbei/i;

function satzUm(t        , pos        , ende        )                                {
  const vorRoh = t.slice(Math.max(0, pos - 170), pos), nachRoh = t.slice(ende, ende + 110);
  const schnitt = Math.max(...[...vorRoh.matchAll(/[.!?]\s+(?=[A-ZÄÖÜ„"])|\s[•*]\s|\s-\s(?=[A-ZÄÖÜ])|-{3,}\s|(?:€|EUR)\s+(?=[A-ZÄÖÜ][a-zäöü])/g)].map((m) => (m.index ?? 0) + m[0].length), 0);
  const nachEnde = nachRoh.search(/[.!?](\s+[A-ZÄÖÜ„"]|\s*$)/);
  return { vor: vorRoh.slice(schnitt), nach: nachEnde >= 0 ? nachRoh.slice(0, nachEnde) : nachRoh };
}

/**
 * Frist = ein Tag, bis zu dem der Haushalt etwas tun muss, oder ein Termin, den er wahrnimmt.
 * Kein Briefdatum, kein Abbuchungstag, keine Laufzeit („gültig bis“, „Garantie bis“), keine bloße Widerspruchs- oder Kündigungsfrist.
 */
export function erkenneFrist(text        , dokumentDatum         , datumSicher = true)                   {
  const t = text.replace(/\s+/g, " ");
  const stellen = datumsStellen(t, dokumentDatum);
  const tun                                                     = [], faellig             = [], termin                                                                      = [];
  const zuFrueh = (iso        ) => datumSicher && !!dokumentDatum && iso < dokumentDatum, zuFern = (iso        ) => datumSicher && !!dokumentDatum && Date.parse(iso) - Date.parse(dokumentDatum) > 548 * 864e5;
  for (const s of stellen) {
    if (zuFrueh(s.iso) || zuFern(s.iso)) continue;
    const { vor, nach } = satzUm(t, s.pos, s.ende);
    if (/^\s*\S*\s*(?:\S+\s+){0,3}(?:\d+(?:,\d+)?\s*%\s*)?\bskonto/i.test(nach)) continue;
    // Ende eines Zeitraums („vom 11.04.2025 bis 31.12.2025“, „Sa 19.07. bis Sa 26.07.“, „2019 bis 31.12.2024“) ist keine Frist
    if (/\d{1,2}\.(?:\d{1,2}\.)?(?:\d{2,4})?\s*(?:\([^)]*\)\s*)?(?:–|-|bis)\s*(?:zum\s+)?(?:[a-z]{2}\.?,?\s+)?$|\b(?:19|20)\d{2}\s*(?:–|-|bis)\s*$/i.test(t.slice(Math.max(0, s.pos - 30), s.pos))) continue;
    const klein = (x        ) => x.toLowerCase();
    const zitat = `${vor.slice(-45)}${t.slice(s.pos, s.ende)}`.trim();
    const direkt = klein(vor.slice(-60));
    // nur der Teilsatz zählt: ab der letzten Bitte („Bitte …“, „Ich bitte Sie …“), sonst die letzten Wörter vor dem Datum
    const nah = klein(vor.slice(-90)); const bitte = Math.max(nah.lastIndexOf("bitte"), nah.lastIndexOf("fordere"), nah.lastIndexOf("fordern"));
    const teilsatz = (bitte >= 0 ? nah.slice(bitte) : nah.slice(-60)) + " " + klein(nach.split(/[,;(]/)[0].slice(0, 45));
    // 1. „bis (spätestens/zum) [Freitag,] 12.03.“ mit einer Handlung im selben Satz
    const bis = new RegExp(`(?:\\bbis|spätestens|\\balso|das ist der|das wäre der)\\s*(?:spätestens\\s+|zum\\s+|am\\s+|bis\\s+|zum\\s+ablauf\\s+des\\s+|einschließlich\\s+|ende\\s+\\S+\\s+|(?:[a-zäöü]+\\s+){1,4}(?=\\())?\\(?(?:${WOCHENTAG})?(?:den\\s+|dem\\s+)?$`, "i").test(direkt);
    if (bis && !KEINE_FRIST.test(teilsatz) && (/spätestens/.test(direkt) || HANDLUNG.test(klein(vor) + " " + klein(nach)))) { tun.push({ iso: s.iso, grund: `„${zitat}“`, pos: s.pos }); continue; }
    // 2. „zahlbar bis“, „fällig am“, „Zahlungsziel“, „Stichtag“, „Fälligkeiten:“ – nicht, wenn abgebucht wird
    const zahl = /(zahlbar\s+(?:bis|zum|bis zum|am)|fällig(?:keit(?:en)?)?\s*(?:am|zum|bis|:)?|zahlungsziel\s*:?|zahlungsziel[^.(]{0,20}\(|zahlungstermine?\s*:?|stichtag\s*:?|frist(?:ende)?\s*:|zahlungsfrist\s*:?|letzter\s+termin\s*:?)\s*(?:[a-zäöü]{2,4}\.?,?\s+)?$/i.test(direkt) && !/hauptfällig|jährlich|monatlich|quartal|jeweils/i.test(direkt) || /^\s*(?:\S+\s+){0,2}fällig\b/i.test(nach) && /\bam\s+$/i.test(direkt) && !/jeweils|jährlich/i.test(direkt) || /fällig\w*\b[^.]{0,45}\bam\s+$/i.test(direkt) && !/hauptfällig/i.test(direkt);
    if (zahl && !ABBUCHUNG.test(ohneVerneinung(klein(t.slice(Math.max(0, s.pos - 160), s.ende + 120)))) && !(dokumentDatum && Date.parse(s.iso) - Date.parse(dokumentDatum) > 400 * 864e5) && !/abgelaufen|verstrichen|\bwar\b|gewesen/.test(klein(nach.slice(0, 40)))) { faellig.push({ iso: s.iso, grund: `„${zitat}“`, pos: s.pos }); continue; }
    // 3. Termin: Wochentag oder Etikett davor, Uhrzeit dahinter – nicht die Datumszeile einer Mail
    const uhr = /^\)?[,;:]?\s*(?:zeit\s*:\s*)?(?:um\s*:?\s*|ab\s+|von\s+|bis\s+|zwischen\s+|zw\.\s+|gegen\s+|ca\.\s+)?\d{1,2}(?:[:.]\d{2})?(?:\s*(?:–|-|bis|und)\s*(?:ca\.\s*)?\d{1,2}(?:[:.]\d{2})?)?\s*uhr|^\)?[,;]?\s*(?:um|zwischen|zw\.)\s*:?\s*\d{1,2}[:.]\d{2}|^[,:]?\s+\d{1,2}:\d{2}\b/i.test(nach) || /^\s*[–-]\s*(?:bitte\s+)?(?:um|ab|bis|zwischen)\s*\d{1,2}[:.]\d{2}/i.test(nach);
    const tagDavor = new RegExp(`(?:^|[\\s:(])${WOCHENTAG}$`, "i").test(direkt);
    const etikett = /(?:termin|wann|tag|abfahrt|am|datum des termins|datum)\s*:\s*(?:\S+\s+)?$/i.test(direkt);
    const ohneUhr = /(?:(?:aufnahme\w*|anreise\w*)\s+ist\s+|(?:erster|nächster|ihr|neuer)\s+termin\s*:?\s*|(?:termin|wann|tag|beginn)\s*:\s*(?=\S+\s))(?:\S+\s+)?$/i.test(direkt) && (tagDavor || /termin\s*:?\s*$/i.test(direkt));
    const vermerk = /(?:gebucht|bestellt|angenommen|erstellt|gedruckt|eingegangen|erhalten|ausgestellt|endet|ablauf|beginn|versicherungsbeginn|lieferbeginn)\s*:?\s+(?:am\s+)?$/i.test(direkt);
    const mailkopf = /(?:datum|gesendet|date|sent|vom)\s*:\s*(?:\S+\s+)?$/i.test(direkt) || /(?:kasse|bon|beleg)\b/i.test(nach.slice(0, 30));
    if (!mailkopf && !vermerk && ohneUhr && !uhr) termin.push({ iso: s.iso, grund: `Termin „${zitat}“`, pos: s.pos, sicher: false });
    else if (!mailkopf && !vermerk && uhr && (tagDavor || etikett || /\b(?:am|auf)\s+(?:\S+\s+)?$/i.test(direkt)) && !KEINE_FRIST.test(klein(vor.replace(/\([^)]*\)/g, "").slice(-60)))) {
      termin.push({ iso: s.iso, grund: `Termin „${zitat}“`, pos: s.pos, sicher: TERMIN_WORT.test(vor.slice(-120)) && (tagDavor || etikett) });
    }
  }
  // mit sicherem Briefdatum sind vergangene Tage schon aussortiert: die nächste Frist gilt (Anzahlung vor Restzahlung); sonst die letzte (Mahnung nennt vorher die alte)
  if (tun.length) { const f = datumSicher && dokumentDatum ? tun[0] : tun[tun.length - 1]; return w(f.iso, !(dokumentDatum && Date.parse(f.iso) - Date.parse(dokumentDatum) > 400 * 864e5), f.grund); }       // die letzte genannte Frist gilt (Mahnung nennt vorher die alte)
  if (faellig.length) { const f = faellig[0]; return w(f.iso, true, f.grund); }           // bei mehreren Fälligkeiten die nächste
  if (termin.length) { const f = termin[0]; return w(f.iso, f.sicher, f.grund); }
  // gerechnete Zahlungsfrist („zahlbar innerhalb von 14 Tagen“) – nie sicher; Widerspruchs- und Rückgabefristen zählen nicht
  const tage = t.match(/(?:zahlbar|zahlen|zahlung|überweisen|begleichen|ausgleich)[^.]{0,60}?(?:innerhalb|binnen)\s+(?:von\s+)?(\d{1,3})\s+tagen/i);
  if (tage && dokumentDatum && !ABBUCHUNG.test(t)) {
    const d = new Date(`${dokumentDatum}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + Number(tage[1]));
    return w(d.toISOString().slice(0, 10), false, `„${tage[0].slice(-40)}“ ab Briefdatum gerechnet`);
  }
  return undefined;
}

// 2.28.121 B (Klaus 15.12.2026): der Betrag einer Rechnung ist der Gesamtbetrag (brutto, „zu zahlen“), nie Netto, MwSt, Zwischensumme oder ein
// Einzelposten. Vorher nahm der Kern das erste „…betrag“ – auch „Nettobetrag 5,04 €“ (5,04 / 106,72 / 1,00 statt 6,00 / 127,00 / 85,00).
// Regel wie in der Familienakte (lib/betrag-brutto.ts dort, FA-PR #383): Kandidaten je Zeile mit dem Text davor, Rangfolge der Wörter, Netto & Co. raus.
// 2.28.131: auch vierstellig ohne Tausenderpunkt („2940,95“ – vorher „940,95“)
const B_BETRAG = /(?<![\d.,])(\d{1,3}(?:[.\s]\d{3})+,\d{2}|\d+,\d{2})(?!\d)/;
const bCent = (s        ) => Math.round(Number(s.replace(/[.\s]/g, "").replace(",", ".")) * 100);
const B_NICHT = /(netto|mwst|ust\b|umsatzsteuer|mehrwertsteuer|steuer\b|steuerbetrag|zwischen\s?summe|rabatt|skonto|nachlass|einzelpreis|e-?preis|stückpreis|je stück|pro stück|anzahlung|bereits bezahlt|abschlag(?:s)?zahlung erhalten|gutschrift)/i;
const B_RANG           = [
  /(zu zahlen(?:der betrag)?|zahlbetrag|endbetrag|gesamtbetrag|rechnungsbetrag|bruttobetrag|gesamtsumme|brutto|offener betrag|noch zu zahlen)/i,
  /(gesamt|summe|total|betrag)/i,
];
/** 2.28.124 (Klaus, feste Regel – Herkunft des Betrags, 124 Punkt 4a): bei Gehalts-/Lohnabrechnungen, Bezügemitteilungen und Brutto-Netto-Abrechnungen
 *  zählt NUR die Auszahlung UNTER den Nettoabzügen („Summe Nettoabzüge … ⏎ Auszahlung/Auszahlungsbetrag/Überweisung …“, meist rechte Spalte). Eine
 *  „Auszahlung“ weiter oben (Brutto-Spalte alter Formulare), Gesamtbrutto, Steuer-/SV-Brutto, Verpflegungsmehraufwand und Zwischensummen nie.
 *  Probe: Auszahlung ≈ Netto − Nettoabzüge (stimmt es nicht, bleibt der Betrag unsicher). Kein Treffer → undefined (dann gilt die allgemeine Regel nicht). */
const LOHN_ART = /\b(gehalts|lohn|entgelt|verdienst|bezüge|bezuege)\s*-?\s*(abrechnung|mitteilung|nachweis)|bezügemitteilung|brutto\s*[-/]?\s*netto\s*-?\s*(abrechnung|bezüge|bezuege)|abrechnung\s+der\s+brutto/i;
const NETTO_ABZUG = /(summe\s+)?netto\s*-?\s*(be-?\s*\/\s*)?abz(ü|ue)ge|abz(ü|ue)ge\s+vom\s+netto|sonstige\s+abz(ü|ue)ge/i;
/** „Summe Netto Be-/Abzüge“ bzw. „Summe Nettoabzüge“ – der eigentliche Anker; nur wenn es keine Summe gibt, die erste Netto-Abzüge-Zeile. */
const NETTO_SUMME = /summe\s+netto\s*-?\s*(be-?\s*\/\s*)?abz(ü|ue)ge/i;
const AUSZAHLUNG = /(?<![\p{L}])(auszahlung(sbetrag)?|auszuzahlen(der\s+betrag)?|überweisung(sbetrag)?|ueberweisung(sbetrag)?|zahlbetrag)(?![\p{L}])/iu;
const jahrAlt = () => !!(globalThis                               ).__lohnJahrAlt;
/** Spaltenkopf einer Jahres-/kumulierten Spalte („Jahr“, „kumuliert“, „Jahressumme“, „lfd. Jahr“, „bis lfd. Monat“, „seit Jahresbeginn“). */
const JAHR_SPALTE = /(?<![\p{L}])(jahres(?:summe|wert|werte|betrag|betr(?:ä|ae)ge)|kumuliert|kumul\.|lfd\.?\s*jahr|bis\s+(?:lfd\.?\s*)?monat|seit\s+jahresbeginn|jahr)(?![\p{L}])/iu;
const MONAT_SPALTE = /(?<![\p{L}])(lfd\.?\s*monat|abrechnungsmonat|monat|aktuell|betrag)(?![\p{L}])/iu;
export function betragLohn(text        )                   {
  if (!text || !LOHN_ART.test(text.slice(0, 2500))) return undefined;
  const zeilen = text.replace(/\r/g, "").split("\n").map((z) => z.replace(/\s+/g, " ").trim()).filter(Boolean);
  const betraege = (z        ) => [...z.matchAll(new RegExp(B_BETRAG.source, "g"))].map((m) => m[1]);
  const summeIdx = zeilen.findIndex((z) => NETTO_SUMME.test(z)), abzugIdx = summeIdx >= 0 ? summeIdx : zeilen.findIndex((z) => NETTO_ABZUG.test(z));
  if (abzugIdx < 0) return ohneNettoAlt() || !/brutto|bezüge|bezuege/i.test(text) || !/lohnsteuer|rentenversicherung|krankenversicherung|sozialversicherung|\b(?:kv|rv|av|pv)\s*-?\s*an\b|steuerklasse/i.test(text) || /rechnung\s*(?:nr|nummer)|\bust\b|umsatzsteuer|bescheinigung|bescheid|bewilligung|kontoauszug|kontostand/i.test(zeilen.slice(0, 10).join("\n")) ? undefined : lohnOhneNettoBlock(zeilen, betraege);
  // Spalten der Tabelle: kommt eine Jahres-/kumulierte Spalte vor, welche Stelle ist der Monat? (Kopfzeile mit Monat/Betrag und Jahr, Reihenfolge entscheidet)
  const kopf = jahrAlt() ? undefined : zeilen.slice(0, abzugIdx + 1).find((z) => JAHR_SPALTE.test(z) && !/\d/.test(z));
  const jahrZuerst = !!kopf && MONAT_SPALTE.test(kopf) && (JAHR_SPALTE.exec(kopf) .index < MONAT_SPALTE.exec(kopf) .index);
  const spalte = (n        ) => (!kopf || n < 2 ? n - 1 : jahrZuerst ? n - 1 : n - 2);
  // Klaus' Abrechnung 2002: „Auszahlung 3.520,21 DM   Auszahlung 1.799,85 EUR“ – das Feld ganz rechts, bei DM und EUR das EUR-Feld; „Auszahlung **“ (Jahreswerte) nie
  const felder = (z        ) => [...z.matchAll(new RegExp(String.raw`(?<![\p{L}])(?:auszahlung(?:sbetrag)?|auszuzahlen(?:der\s+betrag)?|überweisung(?:sbetrag)?|ueberweisung(?:sbetrag)?|zahlbetrag)(?![\p{L}])\s*(\*+)?[^\d*]{0,25}?(${B_BETRAG.source})\s*(eur|€|dm)?`, "giu"))]
    .filter((m) => !m[1]).map((m) => ({ wert: m[2].replace(/\s/g, "."), waehrung: (m[4] || "").toLowerCase() }));
  // die Auszahlung UNTER den Nettoabzügen: dieselbe Zeile hinter dem Abzug-Wort oder eine der nächsten Zeilen; rechte Spalte = letzter Betrag der Zeile
  const kandidaten                                                             = [];
  for (let i = abzugIdx; i < Math.min(zeilen.length, abzugIdx + 12); i++) {
    const z = zeilen[i], m = AUSZAHLUNG.exec(z); if (!m) continue;
    if (i === abzugIdx && (m.index || 0) < (NETTO_ABZUG.exec(z)?.index || 0)) continue;
    let fs = felder(i === abzugIdx ? z.slice(m.index || 0) : z);
    // mit Spaltenkopf Monat/Jahr: alle Beträge der Zeile sind Spalten (das Wort „Auszahlung“ steht nur einmal davor)
    if (kopf && fs.length < 2) { const alle = betraege(z.slice(m.index || 0)); if (alle.length >= 2) fs = alle.map((x) => ({ wert: x.replace(/\s/g, "."), waehrung: "" })); }
    if (!fs.length && /\*\*/.test(z)) continue; // Jahreswerte
    if (!fs.length) { const b = betraege(z.slice(m.index || 0)).length ? betraege(z.slice(m.index || 0)) : (zeilen[i + 1] && !AUSZAHLUNG.test(zeilen[i + 1]) ? betraege(zeilen[i + 1]) : []); fs = b.map((x) => ({ wert: x.replace(/\s/g, "."), waehrung: "" })); }
    if (!fs.length) continue;
    // 0.4.48 (Klaus' Abrechnungen 2004: „Auszahlung“ stieg Monat für Monat – die Jahres-/kumulierte Spalte): steht über der Tabelle eine Spalte „Jahr/kumuliert/
    // Jahressumme“, zählt der Betrag der Monatsspalte, nie der der Jahresspalte
    const eur = fs.filter((f) => f.waehrung === "eur" || f.waehrung === "€");
    const reihe = eur.length ? eur : fs, f = reihe[spalte(reihe.length)];
    const wert = f.wert, cent = bCent(wert), dm = f.waehrung === "dm";
    // Logik-Probe: Netto-Verdienst ± Summe Netto Be-/Abzüge (Netto-Bezüge wie Verpflegungsmehraufwand werden addiert, Abzüge abgezogen)
    const nettoZ = zeilen.slice(0, abzugIdx + 1).reverse().find((x) => /(?<![\p{L}])netto\s*-?\s*(bezug|bezüge|verdienst|betrag|entgelt|lohn|gehalt)?(?![\p{L}])/iu.test(x) && !NETTO_ABZUG.test(x) && betraege(x).length);
    const nur = (x         ) => { if (!x) return 0; const b = betraege(x); return bCent(b[spalte(b.length)]); };
    const netto = nur(nettoZ), abz = betraege(zeilen[abzugIdx]).length ? nur(zeilen[abzugIdx]) : 0;
    const passt = !netto || !abz || Math.abs(netto - abz - cent) <= 100 || Math.abs(netto + abz - cent) <= 100;
    const wert1 = w(`${wert} ${dm ? "DM" : "€"}`, passt, passt ? `Auszahlung unter den Netto-Be-/Abzügen „${z.slice(0, 40)}“` : `Auszahlung unter den Nettoabzügen, passt nicht zu Netto ± Abzügen – bitte prüfen`);
    if (jahrblockAlt()) return wert1;
    kandidaten.push({ w: wert1, cent, zeile: z, i });
  }
  // 0.4.48 (Klaus' Lexware-Abrechnungen: „Auszahlung 11.781,89 EUR“ im Block „Aufgelaufene Jahreswerte“ wurde genommen, der Monat war 1.385,89 EUR):
  // eine Auszahlung in einer Zeile mit Jahres-/kumulierten Werten oder über dem Gesamt-Brutto des Monats (kleinster Gesamt-Brutto-Wert) ist nie der Betrag
  const bruttoMonat = Math.min(...zeilen.filter((z) => /gesamt\s*-?\s*brutto/i.test(z)).flatMap((z) => betraege(z).map(bCent)).filter((c) => c > 0));
  const gut = kandidaten.filter((k) => k.cent > 0 && !JAHR_ZEILE.test(k.zeile) && !(Number.isFinite(bruttoMonat) && k.cent > bruttoMonat + 100));
  // bleiben zwei, gilt die kleinere: eine aufgelaufene Summe ist nie kleiner als der Monat (DM/EUR: EUR ist kleiner)
  if (gut.length) return gut.reduce((a, b) => (b.cent < a.cent ? b : a)).w;
  return kandidaten.length ? { ...kandidaten[0].w, sicher: false, grund: "Auszahlung größer als das Gesamt-Brutto des Monats bzw. ein Jahreswert – bitte prüfen" } : undefined;
}
const ohneNettoAlt = () => !!(globalThis                                ).__ohneNettoAlt;
/** 0.4.48 (HS5/Klaus 20.12., Gerätefund: Gehaltsabrechnung August 2012 mit Betrag 9.000,00 € – ohne Block „Netto-Abzüge“ nahm der allgemeine Leser
 *  Brutto, einen Jahreswert oder den größten Betrag): auch ohne Netto-Block zählt nur eine Auszahlung/Überweisung/Netto-Zeile – nie in einer Zeile mit
 *  Jahreswerten, nie über dem Gesamt-Brutto des Monats, bei mehreren die unterste; Monatsspalte wie oben (erster Betrag der Zeile). Ohne Gesamt-Brutto
 *  zum Vergleich nur eine eindeutige Auszahlung/Zahlbetrag-Zeile sicher. Ohne solche Zeile bleibt der Betrag einer Gehaltsabrechnung unsicher (Brutto ist nie die Auszahlung). Schalter `__ohneNettoAlt`. */
function lohnOhneNettoBlock(zeilen          , betraege                         )       {
  const brutto = zeilen.filter((z) => !JAHR_ZEILE.test(z) && !/jahres/i.test(z)).flatMap((z) => [...z.matchAll(/(?<!steuer\s?-?\s?|sv\s?-?\s?)brutto[^\d\n]{0,30}/gi)].map((m) => betraege(z.slice((m.index || 0) + m[0].length))[0]).filter(Boolean).map((x) => bCent(x ))).filter((c) => c > 0);
  const bruttoMonat = brutto.length ? Math.max(...brutto) : NaN; // je Zeile die Monatsspalte (erster Betrag), Jahreszeilen schon aussortiert
  const NETTO_ZEILE = /(?<![\p{L}])(?:netto\s*-?\s*auszahlung|netto(?:betrag|verdienst|bezüge|bezuege|lohn|gehalt|entgelt)?|auszahlung(?:sbetrag)?|auszuzahlen(?:der\s+betrag)?|überweisung(?:sbetrag)?|ueberweisung(?:sbetrag)?|zahlbetrag)(?![\p{L}])/iu;
  const kand                                                                                 = [];
  zeilen.forEach((z0, i) => {
    const z = z0.replace(/\b[A-Z]{2}[0-9O]{2}(?:\s?[0-9O]{4}){3,7}(?:\s?[0-9O]{1,3})?\b/g, " "); // IBAN ist kein Betrag
    if (JAHR_ZEILE.test(z) || /jahres|\*\*|\bvwl\b|vermögenswirks/i.test(z) || NETTO_ABZUG.test(z)) return;
    const ms = [...z.matchAll(new RegExp(NETTO_ZEILE.source, "giu"))]; if (!ms.length) return;
    const m = ms[ms.length - 1], rest = z.slice((m.index || 0) + m[0].length);
    const b = betraege(rest); if (!b.length || /^[^\d]*-\s*\d/.test(rest)) return; // „-40,00“ ist ein Abzug
    const wert = b[0].replace(/\s/g, "."), cent = bCent(wert);
    if (cent > 0) kand.push({ wert, cent, zeile: z0, ausz: AUSZAHLUNG.test(m[0]), i });
  });
  const gut = kand.filter((k) => !Number.isFinite(bruttoMonat) || k.cent <= bruttoMonat + 100);
  // Auszahlung/Überweisung geht vor bloßem „Netto“ (Netto kann vor sonstigen Abzügen stehen)
  const reihe = gut.some((k) => k.ausz) ? gut.filter((k) => k.ausz) : gut;
  if (reihe.length) {
    const k = reihe[reihe.length - 1]; // die Auszahlung steht unten; Jahreswerte und Werte über dem Brutto sind schon aussortiert
    const sicher = Number.isFinite(bruttoMonat) ? k.cent <= bruttoMonat : k.ausz && reihe.length === 1; // ohne Brutto: nur eine eindeutige Auszahlung/Zahlbetrag
    return w(`${k.wert} €`, sicher, sicher ? `Auszahlung der Gehaltsabrechnung „${k.zeile.slice(0, 40)}“ (kleiner als das Gesamt-Brutto)` : `Auszahlung „${k.zeile.slice(0, 40)}“ – kein Gesamt-Brutto zum Vergleich, bitte prüfen`);
  }
  return w("", false, "Gehaltsabrechnung ohne Auszahlung oder Netto – Brutto und Jahreswerte sind nie der Betrag, bitte prüfen");
}
const jahrblockAlt = () => !!(globalThis                                ).__jahrblockAlt;
/** Zeile mit Jahres-/kumulierten Werten („Aufgelaufene Jahreswerte“, „kumuliert“, „lfd. Jahr“, „Jahressumme“). */
const JAHR_ZEILE = /(aufgelaufen|jahreswert|jahressumme|kumuliert|lfd\.?\s*jahr|seit\s+jahresbeginn)/i;
export function erkenneBetrag(text        )                   {
  if (!text) return undefined;
  const lohn = betragLohn(text); if (lohn?.wert) return lohn;
  const ohneAusz = lohn && !lohn.wert ? lohn.grund : ""; // Gehaltsabrechnung ohne Auszahlung: was der allgemeine Leser findet, bleibt unsicher
  const zeilen = text.replace(/\r/g, "").split("\n").map((z) => z.replace(/\s+/g, " ").trim()).filter(Boolean);
  const kand                                                                                = [];
  zeilen.forEach((z, idx) => {
    for (const m of z.matchAll(new RegExp(B_BETRAG.source, "g"))) {
      const vor = z.slice(Math.max(0, (m.index || 0) - 60), m.index || 0);
      const nachEuro = /^\s?(€|eur)/i.test(z.slice((m.index || 0) + m[0].length)) || /(€|eur)\s*$/i.test(vor);
      if (!nachEuro && !B_RANG.some((r) => r.test(vor))) continue;
      const nicht = B_NICHT.test(vor) && !B_RANG[0].test(vor.replace(/.*(netto|mwst|ust|steuer)/i, ""));
      const rang = nicht ? 99 : B_RANG.findIndex((r) => r.test(vor));
      // 2.28.131: Vorzeichen am Betrag („120,00-“, „S/H“, „Soll/Haben“, „DR/CR“, „-120,00“) – Gutschriften und Belastungen mit Minus
      const minus = !(globalThis                                 ).__vorzeichenAlt && vorzeichen(z, m.index || 0, (m.index || 0) + m[0].length) < 0;
      kand.push({ wert: (minus ? "-" : "") + m[1].replace(/\s/g, "."), cent: bCent(m[1]), vor, rang: rang < 0 ? 50 : rang, idx });
    }
  });
  const gut = kand.filter((k) => k.rang < 99 && k.cent > 0);
  if (!gut.length) return undefined;
  // bester Rang; bei Gleichstand der letzte (die Summe steht unten), ohne Wort davor der größte
  const best = Math.min(...gut.map((k) => k.rang));
  const wahl = best === 50 ? gut.filter((k) => k.rang === 50).sort((a, b) => b.cent - a.cent)[0] : gut.filter((k) => k.rang === best).sort((a, b) => b.idx - a.idx)[0];
  if (ohneAusz) return w(`${wahl.wert} €`, false, ohneAusz);
  return w(`${wahl.wert} €`, best < 50, best === 50 ? "größter Betrag im Text (ohne Netto/MwSt)" : `„${wahl.vor.trim().slice(-30)} ${wahl.wert}“`);
}

/** Dringlichkeit aus der Frist, bezogen auf heute (ISO). */
export function dringlichkeit(frist                    , heute        )                                                                   {
  if (!frist) return "keine Frist";
  if (frist < heute) return "Frist überschritten";
  const tage = (Date.parse(`${frist}T12:00:00Z`) - Date.parse(`${heute}T12:00:00Z`)) / 864e5;
  return tage <= 7 ? "diese Woche" : "später";
}

/** 0.4.45 (HS4/Klaus 17.12.): Absender ohne Reste wie „TAN 22198786“ oder lange Ziffernfolgen („Betriebsstätte West TAN 22198786“ → „Betriebsstätte West“). */
const absenderSchnittAlt = () => !!(globalThis                                      ).__absenderSchnittAlt;
const FORM_WORT = /^(einbehalten\w*|brutto\w*|netto\w*|lohnsteuer\w*|solidarit\w*|kirchensteuer\w*|steuerklasse|zeitraum|dauer|identifikationsnummer|steuer-?id\w*|personalnummer|etin|e-tin|bescheinigung\w*|arbeitslohn|versorgungsbez\w*|kurzarbeitergeld|datum|seite)\b/i;
const RECHTSFORM_ENDE = /(?:\b(?:GmbH|mbH|AG|KG|OHG|UG|SE|GbR|KGaA)|e\.\s?V\.|e\.\s?K\.|&\s?Co\.?(?:\s?KG)?)(?![\p{L}])/u;
/** 0.4.48: Absender an „*“, vor Feldnummern („ 5. Einbehaltener …“) und vor Formularwörtern hinter der Rechtsform abschneiden. */
export function absenderSchnitt(s        )         {
  let t = s;
  if (t.includes("*")) { const vorn = t.split("*")[0].trim(); if (vorn.length >= 3) t = vorn; }
  const nr = /\s+\d{1,2}[.)]\s+\p{Lu}/u.exec(t); if (nr && nr.index >= 3) t = t.slice(0, nr.index);
  const rf = RECHTSFORM_ENDE.exec(t);
  if (rf) { const ende = rf.index + rf[0].length, rest = t.slice(ende).trim(); if (rest && FORM_WORT.test(rest)) t = t.slice(0, ende); }
  return t.replace(/[\s,;:·|*–-]+$/, "").trim();
}
const tabellenkopfAlt = () => !!(globalThis                                   ).__tabellenkopfAlt;
const KOPF_WORT = /^(brutto|netto|steuerklasse|stkl\.?|anteil|anteile|tage|summe|betrag|beträge|lohnart|bezeichnung|menge|faktor|satz|abzüge|abzug|bezüge|monat|jahr|kumuliert|gesamt|arbeitgeber|arbeitnehmer|ag|an|kv|rv|av|pv|uv|sv|lst|kist|soli|solz|st|kirchensteuer|lohnsteuer|einheit|stunden|std\.?|zuschlag|zulage|freibetrag|kinder|kinderfreibetrag|konfession|gruppe|schlüssel|pgr|bgr)$/i;
/** 0.4.48 (Klaus' Abrechnungen 2004: „SV-Tage KV RV AV PV St-Tage SV-AG Anteil“ war der Absender): eine Zeile aus Spaltenköpfen und Abkürzungen der
 *  Abrechnungstabelle ist nie ein Absender – mindestens drei Wörter, davon mindestens drei Viertel Kürzel (bis 4 Großbuchstaben, „SV-Tage“, „St-Tage“)
 *  oder Spaltenwörter, keine Rechtsform. */
export function istTabellenkopf(s        )          {
  if (tabellenkopfAlt()) return false;
  const w = s.replace(/[|·:;,/]+/g, " ").trim().split(/\s+/).filter(Boolean);
  if (w.length < 3 || /(?<![-\p{L}])(?:GmbH|mbH|AG|KG|OHG|UG|SE|GbR|KGaA)(?![-\p{L}])|e\.\s?[VK]\./u.test(s)) return false; // „SV-AG“ ist keine Rechtsform
  const kurz = (x        ) => /^[A-ZÄÖÜ]{1,4}(?:-[A-Za-zÄÖÜäöüß]{1,8})?\.?$/.test(x) || /^[A-ZÄÖÜ][a-zäöü]?-[A-ZÄÖÜ][a-zäöüß]{1,8}$/.test(x) || KOPF_WORT.test(x.replace(/\.$/, ""));
  return w.filter(kurz).length >= Math.ceil(w.length * 0.75);
}
export function absenderSauber(s        )         {
  if (istTabellenkopf(s)) return "unbekannt";
  // Prüf-Sitzung 17.12. (Punkt 15): eine Überschrift ist kein Absender („Lohnsteuerkarte 1996“, „Lohnsteuerbescheinigung 2024“)
  if (/^(ausdruck der\s+)?(elektronischen?\s+)?lohn\s*steuer\s*-?\s*(karte|bescheinigung)\b/i.test(s.trim())) return "unbekannt";
  // 0.4.48 (HS5 20.12., Klaus' Bild – Lohnsteuerbescheinigungen): die ganze Anschriftzeile mit „*“-Trennern („Firma GmbH*Straße 6*PLZ Ort“) und
  // Folgetext aus dem Formular („Firma GmbH 5. Einbehaltener Solidaritätszuschlag“) gehören nicht zum Absender – abgeschnitten an „*“, vor einer
  // Feldnummer („5.“) und vor einem Formularwort hinter der Rechtsform
  if (!absenderSchnittAlt()) s = absenderSchnitt(s);
  const t = s.replace(/(?<![\p{L}\d-])TAN(?:-Nr\.?)?\s*:?\s*\d{4,}(?![\p{L}\d-])/gu, " ").replace(/(?<=\s)\d{6,}(?![\p{L}\d-])/gu, " ")
    .replace(/\s{2,}/g, " ").replace(/[\s,;:·|–-]+$/, "").trim();
  return t.length >= 3 ? t : s;
}

/** 0.4.45 (HS4/Klaus 17.12.): zweistelliges Jahr – liegt „20JJ“ mehr als ein Jahr in der Zukunft, ist „19JJ“ gemeint („29.02.96“ → 1996, nicht 2096). */
// Prüf-Sitzung 17.12. (Punkt 12): Fenster bis zum laufenden Jahr + 10 – „28“ ist 2028 (eine Frist), „96“ ist 1996
export function jahrVoll(jj        , jetzt = new Date().getFullYear())         { return 2000 + jj > jetzt + 10 ? 1900 + jj : 2000 + jj; }

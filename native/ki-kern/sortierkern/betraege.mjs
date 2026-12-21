/** 2.28.125 (HS5/Klaus 18.12., für BookLedger): mehrere Beträge eines Briefs mit Rolle. Hauptbetrag je Art: Gehaltsabrechnung = Auszahlung,
 *  Rechnung = Zu zahlen, Bescheid = Erstattung bzw. Nachzahlung, Mahnung = Offener Betrag; Nebenbeträge Brutto, Netto, Verpflegung, MwSt, Retoure …
 *  Das alte Feld `betrag` bleibt der Hauptbetrag (Rückwärtsverträglichkeit). Ohne Oberfläche, ohne Netz. */
import { vorzeichen, sollHabenSpalten, spalte } from "./vorzeichen.mjs";
/** Feste Kennwörter (Schnittstelle mit dem FA-Strang, HS5 18.12. 08:15) – Anzeige-Wörter macht jede App selbst (`ROLLE_ANZEIGE`). */
// 2.28.131 (HS5/Klaus 20.12.): Kontoauszug – nur die Kopfzahlen (alter/neuer Saldo, Summe Gutschriften/Belastungen), keine Einzelbuchungen
export const BETRAG_ROLLEN = ["auszahlung", "zu-zahlen", "erstattung", "nachzahlung", "offen", "brutto", "netto", "verpflegung", "retoure", "mwst", "gebuehr", "beitrag", "sonstiges", "saldo-alt", "saldo-neu", "gutschriften", "belastungen", "lohnsteuer", "soli", "kirchensteuer", "sv-an"]         ;
                                                       
/** Anzeige-Wörter des Organizers (Deutsch). */
export const ROLLE_ANZEIGE                         = { auszahlung: "Auszahlung", "zu-zahlen": "Zu zahlen", erstattung: "Erstattung", nachzahlung: "Nachzahlung", offen: "Offener Betrag",
  brutto: "Brutto", netto: "Netto", verpflegung: "Verpflegung", retoure: "Retoure", mwst: "MwSt", gebuehr: "Gebühr", beitrag: "Beitrag", sonstiges: "Sonstiges",
  "saldo-alt": "Alter Saldo", "saldo-neu": "Neuer Saldo", gutschriften: "Summe Gutschriften", belastungen: "Summe Belastungen",
  lohnsteuer: "Lohnsteuer", soli: "Solidaritätszuschlag", kirchensteuer: "Kirchensteuer", "sv-an": "SV-Anteil Arbeitnehmer" };
export const rolleAnzeige = (r        ) => ROLLE_ANZEIGE[r] || r;
/** Kennwort aus Kennwort oder Anzeige-Wort („Zu zahlen“, „Offener Betrag“ …); sonst null. */
export function rolleAus(v        )                     {
  const t = (v || "").trim().toLowerCase();
  const k = (BETRAG_ROLLEN                     ).find((r) => r === t) || Object.entries(ROLLE_ANZEIGE).find(([, a]) => a.toLowerCase() === t)?.[0];
  return (k               ) || null;
}
                                                                                                                          

/** Wort direkt vor dem Betrag → Rolle (Reihenfolge = Vorrang). „erste“ = die erste Fundstelle zählt (Brutto/Netto oben), sonst die letzte (Summe unten). */
const ROLLEN                                                                 = [
  { rolle: "verpflegung", muster: /verpflegung/i },
  { rolle: "retoure", muster: /retoure|gutschrift|erstattet\b|r(?:ü|ue)ckerstattung/i },
  { rolle: "erstattung", muster: /(?<!\p{L})(?:erstattung(?:sbetrag)?|zu erstatten|guthaben)(?!\p{L})/iu },
  { rolle: "nachzahlung", muster: /(?<!\p{L})(?:nachzahlung|nachzuzahlen|nachforderung)(?!\p{L})/iu },
  { rolle: "offen", muster: /offener betrag|noch offen|offen(?:er)? (?:posten|summe)|r(?:ü|ue)ckstand|f(?:ä|ae)lliger betrag/i },
  { rolle: "auszahlung", muster: /(?<!\p{L})(?:auszahlung(?:sbetrag)?|ausgezahlt)(?!\p{L}|\s+an\b)/iu },
  { rolle: "mwst", muster: /mwst|ust\b|umsatzsteuer|mehrwertsteuer/i },
  { rolle: "brutto", muster: /gesamt-?brutto|brutto-?bez(?:ü|ue)ge|brutto(?:betrag|lohn|gehalt)?\b/i, erste: true },
  { rolle: "netto", muster: /netto-?verdienst|netto-?bez(?:ü|ue)ge|netto(?:betrag|lohn|gehalt)?\b/i, erste: true },
  { rolle: "zu-zahlen", muster: /zu zahlen(?:der betrag)?|zahlbetrag|endbetrag|rechnungsbetrag|gesamtbetrag|gesamtsumme|noch zu zahlen/i },
];
/** Kontoauszug: nur diese Rollen (Kopf- und Summenzeilen); Buchungszeilen werden nie zerlegt. */
const KONTO_ROLLEN                                                                 = [
  { rolle: "saldo-alt", muster: /alt(?:er)?\s+(?:konto)?(?:stand|saldo)|saldo\s+alt|saldovortrag|(?<!\p{L})vortrag|anfangs(?:saldo|bestand)|(?<!\p{L})(?:ü|ue)bertrag/iu, erste: true },
  { rolle: "saldo-neu", muster: /neu(?:er)?\s+(?:konto)?(?:stand|saldo)|saldo\s+neu|end-?saldo|schluss-?saldo|endbestand/i },
  { rolle: "gutschriften", muster: /summe\s+(?:der\s+)?(?:gutschriften|haben|eing(?:ä|ae)nge|einnahmen)|(?:gutschriften|haben)\s+(?:gesamt|insgesamt|summe)/i },
  { rolle: "belastungen", muster: /summe\s+(?:der\s+)?(?:belastungen|lastschriften|soll|ausg(?:ä|ae)nge|ausgaben)|(?:belastungen|soll)\s+(?:gesamt|insgesamt|summe)/i },
];
// 2.28.131: auch vierstellig ohne Tausenderpunkt („2940,95“) – vorher las der Leser daraus „940,95“
const BETRAG = /(?<![\d.,])(\d{1,3}(?:[.\s]\d{3})+,\d{2}|\d+,\d{2})(?!\d)/g;
const cent = (s        ) => Math.round(Number(s.replace(/[.\s]/g, "").replace(",", ".")) * 100);
export const centText = (c        ) => `${(c / 100).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
/** „1.799,85 €“ → 179985, „-12,50 €“ → -1250 (für das alte Feld `betrag`). */
export const centAus = (wert                    )                => { const m = /([−–-]\s?)?(\d{1,3}(?:[.\s]\d{3})*,\d{2})/.exec(wert || ""); return m ? (m[1] ? -1 : 1) * cent(m[2]) : null; };

/** Hauptrolle je Art (Feld `schriftstueck`); `gehalt` = Gehaltsabrechnung erkannt. */
export function hauptRolle(art                    , betraege          , gehalt = false)                     {
  const hat = (r        ) => betraege.some((b) => b.rolle === r);
  const a = (art || "").toLowerCase();
  if (gehalt || /abrechnung/.test(a) && hat("auszahlung")) return hat("auszahlung") ? "auszahlung" : undefined;
  if (/mahnung|zahlungserinnerung/.test(a)) return hat("offen") ? "offen" : hat("zu-zahlen") ? "zu-zahlen" : undefined;
  if (/bescheid/.test(a)) return hat("erstattung") ? "erstattung" : hat("nachzahlung") ? "nachzahlung" : hat("zu-zahlen") ? "zu-zahlen" : undefined;
  if (/rechnung|beleg|quittung|kassenbon/.test(a)) return hat("zu-zahlen") ? "zu-zahlen" : undefined;
  if (/kontoauszug/.test(a) && !(globalThis                                  ).__kontoauszugAlt) return hat("saldo-neu") ? "saldo-neu" : undefined; // 2.28.131: neuer Saldo
  return undefined; // andere Arten (Vertrag …) haben keinen Hauptbetrag
}

/** Alle Beträge mit Rolle aus dem Text. Jahreswerte („Auszahlung ** …“) und DM-Beträge zählen nicht; ohne Rollenwort kein Eintrag.
 *  Vorzeichen (2.28.131): vor- oder nachgestelltes Minus, „S/H“, „Soll/Haben“, „DR/CR“ am Betrag oder die Spalte unter „Soll | Haben“.
 *  `art` = Feld `schriftstueck`: beim Kontoauszug nur die Kopf- und Summenzahlen (KONTO_ROLLEN), sonst die Rollen des Briefs. */
export function betraegeLesen(text        , art         )           {
  const funde = new Map                                                           ();
  const konto = /kontoauszug/i.test(art || "") && !(globalThis                                  ).__kontoauszugAlt;
  const rollen = konto ? KONTO_ROLLEN : ROLLEN, zeichen = !(globalThis                                 ).__vorzeichenAlt;
  let sp                                         = null;
  (text || "").replace(/\r/g, "").split("\n").forEach((z, idx) => {
    if (zeichen) { const k = sollHabenSpalten(z); if (k && !/\d,\d{2}/.test(z)) { sp = k; return; } }
    // Buchungszeilen eines Kontoauszugs („12.03. 12.03. Auszahlung Geldautomat 200,00“) tragen keine Rolle des Briefs
    if (/^\s*[|\s]*\d{1,2}\.\d{1,2}\.(?:\d{2,4})?\s/.test(z)) return;
    for (const m of z.matchAll(BETRAG)) {
      // Kontoauszug: Kopf-/Summenzeilen stehen oft weit links, der Betrag in der Spalte ganz rechts – lange Leerräume zählen dort als ein Abstand
      const vor = konto ? z.slice(0, m.index || 0).replace(/\s{3,}/g, "  ").slice(-45) : z.slice(Math.max(0, (m.index || 0) - 45), m.index || 0);
      const nach = z.slice((m.index || 0) + m[0].length, (m.index || 0) + m[0].length + 6);
      if (/\*\*/.test(vor.slice(-14)) || /^\s*DM\b/i.test(nach)) continue;
      // das Rollenwort, das am nächsten vor dem Betrag steht (mehrspaltige Zeilen: „Auszahlung ** 5.703,73   Mehraufwendung für Verpflegung 107,31“)
      let best                                                   = null;
      for (const r of rollen) { const all = [...vor.matchAll(new RegExp(r.muster.source, r.muster.flags.includes("u") ? "giu" : "gi"))]; const l = all[all.length - 1]; if (l && (!best || (l.index || 0) > best.pos)) best = { r, pos: l.index || 0 }; }
      if (!best) continue;
      // ein weiterer Betrag zwischen Rollenwort und diesem Betrag: das Wort gehört zu dem anderen
      if (/\d,\d{2}/.test(vor.slice(best.pos))) continue;
      const betragC = cent(m[1]); if (!betragC) continue;
      const s = zeichen ? (vorzeichen(z, m.index || 0, (m.index || 0) + m[0].length) || (sp ? spalte(sp, m.index || 0, (m.index || 0) + m[0].length) : 0)) : 0;
      const c = s < 0 ? -betragC : betragC;
      const alt = funde.get(best.r.rolle);
      if (!alt || !best.r.erste) funde.set(best.r.rolle, { cent: c, zeile: z.trim().slice(0, 80), idx });
    }
  });
  return [...funde.entries()].map(([rolle, f]) => ({ rolle, cent: f.cent, quelle: "regel"         , sicher: true, grund: `„${f.zeile}“` }));
}

// Copilot ✦ · Text für die Maske vorbereiten (WPP-B4, 22.12.2026). Reine Rechnung, kein Netz, kein DOM. WPP-eigen, vor dem gepinnten Maskenkern.
const R = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const LEER = /[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/g, NICHTS = /[\u00ad\u200b-\u200f\u2060-\u2064\ufeff](?!\p{Script=Arabic})/gu;
/** Gleiche Zeichen gleich schreiben: zerlegte Umlaute, besondere Leerzeichen, unsichtbare Trenner. */
export const ebnen = (t) => String(t ?? '').normalize('NFC').replace(NICHTS, '').replace(LEER, ' ');
/** Dateinamen: „Brief_Frau_Mara_Muster“ und „Brief-Frau-Mara-Muster.pdf“ lesen sich wie mit Leerzeichen. Mail- und Webadressen bleiben ganz. */
export const namenTrennen = (t) => t.replace(/[^\s„“"()<>‹›⟦⟧]+/gu, (w) => {
  if (/[@/\\]|^www\./i.test(w)) return w;
  if (/^[A-Z]+_\d+\p{P}*$/u.test(w)) return w;   // Schlüssel der App („FREI_1“)
  let x = /[\p{L}\p{N}]_+[\p{L}\p{N}]/u.test(w) ? w.replace(/_+/g, ' ') : w;
  if (/(?:^|[- ])(?:Frau|Herrn?|Familie|Fam|Eheleute)-\p{L}/iu.test(x)) x = x.replace(/-/g, ' ');
  return x;
});
/** Bekannte Namen auch zusammengeschrieben („BriefMaraMuster“, „MusterMara“, „mara.muster“ in Dateinamen). */
export function geklebteNamen(t, namen, merke) {
  for (const n of [...namen].sort((a, b) => b.length - a.length)) {
    const w = n.split(/[\s-]+/).filter((x) => x.length >= 2); if (w.length < 2 || w.join('').length < 7) continue;
    for (const f of [w, [...w].reverse()]) t = t.replace(new RegExp(f.map(R).join('[._-]?') + '(?![\\p{L}\\p{N}._-]*[@⟧])', 'giu'), (m) => merke(m, n));
    const nach = w[w.length - 1]; if (nach.length >= 4) t = t.replace(new RegExp(`(?<=\\p{Ll})${R(nach[0].toLocaleUpperCase('de') + nach.slice(1))}(?!\\p{Ll})`, 'gu'), (m) => merke(m, nach));
  }
  return t;
}
const luhn = (s) => { let n = 0; [...s.replace(/\D/g, '')].reverse().forEach((z, i) => { let d = +z; if (i % 2) { d *= 2; if (d > 9) d -= 9; } n += d; }); return n % 10 === 0; };
const G = '[ .\\n-]{0,2}', VOR = '(?<![\\p{L}\\p{N}])', NACH = '(?![\\p{L}\\p{N}]|[.,]\\d)';
const KVNR = new RegExp(`${VOR}[A-Za-z]${G}\\d{3}${G}\\d{3}${G}\\d{3}${NACH}`, 'gu'), KARTE = new RegExp(`(?<![\\p{L}\\p{N}]|\\d[.,/-])(?:\\d{4}${G}\\d{4}${G}\\d{4}${G}\\d{4}(?:${G}\\d{1,3})?|\\d{4}${G}\\d{6}${G}\\d{5})${NACH}`, 'gu');
/** Versicherten- und Kartennummern, die der Maskenkern nicht kennt (Leerzeichen, Punkt, Zeilenumbruch, Kleinbuchstabe; Karten nur mit Prüfziffer). */
export const nummernFinden = (t, merke) => t.replace(KVNR, (m) => merke(m, 'KVNR')).replace(KARTE, (m) => (luhn(m) ? merke(m, 'KARTE') : m));

const FIRMA = /(?<![\p{L}])(?:gmbh|ggmbh|mbh|ag|kg|kgaa|ohg|ug|eg|se|gbr|inc|ltd|llc|e\.\s?[vkg]\.?|&\s?co|team|kundenservice|service|center|zentrum|agentur|stadt|gemeinde|kreis|landkreis|land|bund|firma|praxis|kanzlei|büro|verein|schule|hochschule|universität|klinik|klinikum|krankenhaus|apotheke|gericht|ministerium|jobcenter|telekom|post|bahn)(?![\p{L}])/iu;
const FIRMA_TEIL = /(?:kasse|kassen|bank|banken|versicherung|versicherungen|versicherer|verwaltung|werke|werk|amt|ämter|behörde|gericht|klinik|praxis|schule|verein|verband|service|center|zentrum|agentur|verlag|gesellschaft|genossenschaft|betrieb|betriebe|kanzlei|energie|kammer|dienst|dienste|handel|markt|netz|druck|bau|technik|stiftung|institut|direktion|präsidium)$/iu;
/** Nur erkennbare Firmen und Behörden bleiben lesbar; nie, was einen bekannten Namen enthält. */
export function istFirma(name, personen = []) {
  const n = ebnen(name).trim(), klein = n.toLocaleLowerCase('de'); if (n.length < 3) return false;
  for (const p of personen) for (const w of ebnen(p).toLocaleLowerCase('de').split(/[\s,-]+/)) if (w.length >= 3 && new RegExp(`(?<![\\p{L}])${R(w)}(?![\\p{L}])`, 'u').test(klein)) return false;
  return FIRMA.test(n) || n.split(/[\s,·-]+/).some((w) => FIRMA_TEIL.test(w));
}

const RAND = 400;
/** Vor der Maske grob schneiden (Rechenzeit), an einer Lücke und mit Rand: was am Schnitt halb steht, fällt danach weg. → { text, hinten } */
export function vorSchnitt(text, max) { const t = String(text), grenze = max + 4000; if (t.length <= grenze) return { text: t, hinten: false }; const i = t.slice(0, grenze).search(/\s\S*$/); return { text: t.slice(0, i > max ? i : grenze), hinten: true }; }
/** Nach der Maske schneiden, nie in einem Platzhalter; vorne/hinten: dort war schon vor der Maske geschnitten. */
export function nachSchnitt(text, { max = 0, vorne = false, hinten = false } = {}) {
  let a = vorne ? Math.min(RAND, text.length) : 0, e = hinten ? Math.max(a, text.length - RAND) : text.length, kurz = vorne || hinten;
  if (max && e - a > max) { e = a + max; kurz = true; }
  if (!kurz) return text;
  const auf = text.lastIndexOf('⟦', a - 1), zu = text.lastIndexOf('⟧', a - 1); if (a && auf > zu) a = text.indexOf('⟧', a) + 1 || text.length;
  const auf2 = text.lastIndexOf('⟦', e - 1), zu2 = text.lastIndexOf('⟧', e - 1); if (e < text.length && auf2 > zu2) e = auf2;
  return text.slice(a, Math.max(a, e));
}

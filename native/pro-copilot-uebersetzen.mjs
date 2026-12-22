// Copilot ✦ · Maske für „Mit KI übersetzen“ des Kerns (WPP-B3, 22.12.2026, Schnittstelle WFP.kiMaske ab Kern 1.2.14, abgestimmt mit K1).
// Reine Rechnung über dem vorhandenen Tor (torBauen): kein Netz, kein DOM, keine Ablage. Hinaus gehen nur Texte mit Platzhaltern; im Zweifel
// gesperrt, dann geht nichts hinaus.
//   Zwei Durchgänge, weil der Kern Absätze einer Seite getrennt braucht, die Maske aber den Zusammenhang („Name:“ und darunter der Name):
//   1. lernen – das ganze Dokument im Zusammenhang durch die Maske; was sie verdeckt, ist ab da bekannt (nur im Speicher, je Dokument).
//   2. verdecken – jeder Absatz für sich, mit dem Gelernten. So findet sich ein Name auch allein in einem Absatz, auf einer anderen Seite und im
//      schon übersetzten Text (Gegenprobe), in dem kein deutsches Wort mehr davor steht.
import { torBauen } from './pro-copilot-maske.mjs';
import { fremdeFunde } from './pro-copilot-fremd.mjs';
import { ebnen, istAllgemein, istPersoenlich, nurHierWeg, suchform } from './pro-copilot-vorbereiten.mjs';

const STUECK = 12_000;                                   // Zeichen je Lern-Durchgang; geschnitten nur zwischen Zeilen
const TOKEN = /⟦[^⟦⟧\n]*⟧/g, PERSON = /^⟦(?:NAME|PERSON)-/;
const SATZ = {
  maske: ['Die Maske für Namen und Nummern ließ sich nicht laden. Es geht nichts hinaus.', 'The mask for names and numbers could not be loaded. Nothing is sent.', 'Не удалось загрузить маску для имён и номеров. Ничего не отправляется.', 'تعذّر تحميل قناع الأسماء والأرقام. لن يُرسل شيء.'],
  leck: ['Ein Name oder eine Nummer ließ sich nicht sicher verdecken. Es geht nichts hinaus.', 'A name or number could not be hidden safely. Nothing is sent.', 'Имя или номер не удалось надёжно скрыть. Ничего не отправляется.', 'تعذّر إخفاء اسم أو رقم بأمان. لن يُرسل شيء.'],
  felder: ['Die Einträge ließen sich nicht sicher zuordnen. Es geht nichts hinaus.', 'The entries could not be assigned safely. Nothing is sent.', 'Записи не удалось надёжно сопоставить. Ничего не отправляется.', 'تعذّر ربط الإدخالات بأمان. لن يُرسل شيء.'],
  antwort: ['Die Antwort enthält unbekannte Platzhalter und wurde nicht übernommen.', 'The answer contains unknown placeholders and was not used.', 'Ответ содержит неизвестные заполнители и не был принят.', 'تحتوي الإجابة على عناصر نائبة غير معروفة ولم تُستخدم.'],
};
/** Satz für die Person, in der Sprache der App. */
export const satz = (k, sprache = 'de') => SATZ[k][Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(String(sprache).slice(0, 2)))];

/** In Stücke bis STUECK Zeichen, mit den letzten Zeilen des Stücks davor als Zusammenhang. */
export function stuecke(text, max = STUECK) {
  const aus = []; let jetzt = [], n = 0;
  for (const z of String(text).split('\n')) { if (n + z.length > max && jetzt.length) { aus.push(jetzt.join('\n')); jetzt = jetzt.slice(-3); n = jetzt.reduce((s, x) => s + x.length + 1, 0); } jetzt.push(z); n += z.length + 1; }
  if (jetzt.length) aus.push(jetzt.join('\n'));
  return aus;
}
const nummer = (w) => w.replace(/[^\p{L}\p{N}]/gu, '').toLocaleLowerCase('de');

/** Was die Maske in diesen Texten verdeckt, als Wissen für den zweiten Durchgang. → { personen, werte } oder { leck } */
export async function lernen(p, profil, texte, docId, atem = async () => {}, von = '', frei = () => false) {
  const tor = torBauen(p, profil), personen = new Map(), werte = new Map();
  for (const t of texte) for (const x of fremdeFunde(ebnen(t), von)) if (!frei(x.wert, docId)) werte.set(x.wert, x.art);
  for (const t of texte) for (const s of stuecke(t)) {
    const v = tor.verdecken(s, {}, docId); if (v.leck) return { leck: true };
    for (const [k, roh] of Object.entries(v.map)) {
      const art = (/^⟦([A-Z][A-Z0-9_]*)-\d+⟧$/.exec(k) || [])[1]; if (!art || typeof roh !== 'string') continue;
      if (roh !== nurHierWeg(roh)) continue;                                   // galt nur an seiner Stelle („Li“, „3“)
      for (const teil of roh.split(/\n/)) { const w = teil.replace(/\s+/g, ' ').trim(); if (w.length < 3 || istAllgemein(w)) continue; if (PERSON.test(k)) personen.set(w, w); else werte.set(w, art); }
    }
    await atem();
  }
  return { personen: [...personen.keys()], werte: [...werte].map(([wert, art]) => ({ wert, art })) };
}

/** Steht etwas Gelerntes noch lesbar da? Ganze Namen und lange Nummern, ohne Rücksicht auf Gliederung. */
export function uebrig(texte, g) {
  const roh = texte.map((t) => suchform(ebnen(t)).replace(TOKEN, '⟦⟧')).join('\n'), wort = ' ' + roh.toLocaleLowerCase('de').replace(/[^\p{L}\p{N}⟦]+/gu, ' ') + ' ', eng = nummer(roh);
  return g.personen.filter((n) => /\s/.test(n.trim())).some((n) => wort.includes(' ' + suchform(n).toLocaleLowerCase('de').replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' '))
    || g.werte.some((x) => (x.wert.match(/\d/g) || []).length >= 7 && eng.includes(nummer(suchform(x.wert))));
}

/** umgebung: { pseudonym() → Kern der Maske, profil() → Profil des Tors, dokText(id) → Seitentexte, frei(wert, docId) → ohne Haken, sprache(), atem() } */
export function maskeBauen(umgebung) {
  const gelernt = new Map();                                                    // Kennung → { stand, personen, werte }; nur im Speicher
  async function wissen(p, profil, texte, docId, von) {
    const stand = JSON.stringify([von, profil.eintraege, profil.werte, profil.stellen]);
    let g = docId && gelernt.get(docId);
    if (!g || g.stand !== stand) {
      const ganz = docId ? await umgebung.dokText(docId) : null;
      const l = await lernen(p, profil, ganz && ganz.length ? [ganz.join('\n')] : [], docId, umgebung.atem, von, umgebung.frei); if (l.leck) return l;
      g = { stand, ...l }; if (docId) { gelernt.set(docId, g); if (gelernt.size > 20) gelernt.delete(gelernt.keys().next().value); }
    }
    // die Seite selbst: ihr Text kann anders gelesen sein (Texterkennung) als der gespeicherte
    const hier = await lernen(p, profil, [texte.join('\n')], docId, umgebung.atem, von, umgebung.frei); if (hier.leck) return hier;
    g.personen = [...new Set([...g.personen, ...hier.personen])]; const da = new Set(g.werte.map((x) => x.wert)); g.werte = [...g.werte, ...hier.werte.filter((x) => !da.has(x.wert))];
    return g;
  }
  async function verdecken(texte, info = {}) {
    const zu = (k) => ({ texte: [], zurueck: async () => { throw new Error(satz(k, umgebung.sprache())); }, sperre: satz(k, umgebung.sprache()) });
    try {
      const ein = Array.from(texte, (t) => String(t ?? '')), docId = info.dok || null, felder = Array.isArray(info.felder) && info.felder.length === ein.length ? info.felder : null;
      if (info.zweck === 'eintraege' && !felder) return zu('felder');
      const p = await umgebung.pseudonym(); if (!p) return zu('maske');
      const profil = await umgebung.profil(), g = await wissen(p, profil, ein, docId, info.von || ''); if (g.leck) return zu('leck');
      const tor = torBauen(p, { ...profil, personen: [...new Set([...(profil.personen || []), ...g.personen])], werte: [...(profil.werte || []), ...g.werte] });
      const eigene = new Set((profil.werte || []).map((x) => x.wert.toLocaleLowerCase('de')));
      let map = {}, feldNr = 0; const aus = [], feste = {};
      for (const [i, t] of ein.entries()) {
        const f = felder && felder[i];
        // Wert eines Feldes, der etwas über die Person sagt: ganz verdeckt, auch wenn man es ihm allein nicht ansieht
        if (f && f.teil !== 'label' && t.trim() && !umgebung.frei(t.trim(), docId) && (istPersoenlich(f.label, f.typ, t) || eigene.has(ebnen(t).trim().toLocaleLowerCase('de')))) { const k = `⟦FELD-${++feldNr}⟧`; feste[k] = t; aus.push(k); continue; }
        const v = tor.verdecken(t, map, docId); if (v.leck) return zu('leck');
        map = v.map; aus.push(v.text);
      }
      if (aus.length !== ein.length || uebrig(aus, g)) return zu('leck');
      return { texte: aus, sperre: '', zurueck: async (antworten) => Array.from(antworten, (a) => {
        let t = String(a ?? ''); const fest = []; t = t.replace(TOKEN, (m) => (Object.hasOwn(feste, m) ? `\uE020${fest.push(feste[m]) - 1}\uE021` : m));
        const r = tor.zurueck(t, map); if (r.offen.length) throw new Error(satz('antwort', umgebung.sprache()));
        return r.text.replace(/\uE020(\d+)\uE021/g, (m, n) => fest[+n]);
      }) };
    } catch (e) { console.warn('Maske', e && e.name); return zu('maske'); }     // nur die Art des Fehlers: eine Meldung könnte Text enthalten
  }
  return { verdecken, vergessen: () => gelernt.clear() };
}

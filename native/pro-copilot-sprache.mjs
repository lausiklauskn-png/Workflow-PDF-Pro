// Copilot ✦ und „Mit KI übersetzen“ · Muss vor dem Senden gefragt werden, weil die Maske die Sprache nicht sicher kennt? (WPP-B3, 22.12.2026; Regel HS-WPP)
// fremdsprachig (Familienakte, gepinnt) merkt fremden Text, auch mitten in deutschem, nennt aber keine Sprache. pro-copilot-fremd.mjs sagt, ob es sicher eine mit Regeln ist.
// Gefragt wird, wenn etwas fremd ist und nicht sicher abgedeckt.
import { fremdsprachig } from './ki-kern/fremdsprache.mjs';
import { spracheMitRegeln, spracheOhneRegeln } from './pro-copilot-fremd.mjs';

/** → '' = nicht fragen, sonst eine Kennung ('ar', 'nl', …, 'unklar'). */
export function spracheFragen(text) {
  const t = String(text || ''), ohne = spracheOhneRegeln(t); if (ohne) return ohne; if (!fremdsprachig(t)) return '';
  const ganz = spracheMitRegeln(t);
  for (const a of t.split(/\n[ \t]*\n/)) {
    const k = spracheOhneRegeln(a); if (k) return k; if (!fremdsprachig(a) || spracheMitRegeln(a)) continue;
    // ein kurzes Stück (Anschrift, Beschriftungen) gehört zum Brief darum herum – aber nur, wenn der sicher eine fremde Sprache mit Regeln ist
    const kyr = /\p{Script=Cyrillic}/u.test(a);
    if (!ganz || ganz === 'de' || kyr !== /^(?:ru|uk)$/.test(ganz) || (a.match(/\p{L}+/gu) || []).length > 25) return 'unklar';
  }
  return ganz ? '' : t.split(/\n[ \t]*\n/).some((a) => fremdsprachig(a) && spracheMitRegeln(a)) ? '' : 'unklar';
}

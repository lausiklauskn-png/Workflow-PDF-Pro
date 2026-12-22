/** 2.28.131 (HS5/Klaus 20.12.): Vorzeichen eines Betrags in seiner Zeile – im ganzen Betrags-Leser (Kontoauszüge, Gutschriften, Rechnungen).
 *  „-1.234,56“, „1.234,56-“ (nachgestelltes Minus), „1.234,56 S“/„Soll“/„DR“ → −1 (Belastung); „+1.234,56“, „1.234,56 H“/„Haben“/„CR“ → +1;
 *  sonst 0 (nichts gedruckt). Spalten „Soll | Haben“ ohne Zeichen am Betrag: `spalte` (Kopfzeile mit beiden Wörtern, Mitte des Betrags näher an „Soll“ → −1). */
export function vorzeichen(zeile: string, start: number, ende: number): -1 | 0 | 1 {
  const vor = zeile.slice(Math.max(0, start - 3), start), nach = zeile.slice(ende, ende + 10);
  if (/^-(?!\d)/.test(nach) || /^\s*-\s*(?:€|eur)?\s*$/i.test(nach)) return -1;
  if (/(?:^|[\s(])[−–-]\s?$/.test(vor)) return -1;
  if (/^\s?(?:€|eur)?\s*(?:s|soll|dr\.?)(?![\p{L}])/iu.test(nach)) return -1;
  if (/(?:^|\s)\+\s?$/.test(vor) || /^\s?\+(?!\d)/.test(nach)) return 1;
  if (/^\s?(?:€|eur)?\s*(?:h|haben|cr\.?)(?![\p{L}])/iu.test(nach)) return 1;
  return 0;
}
/** Kopfzeile mit „Soll“ und „Haben“ als Spalten: Mitte beider Wörter (Zeichenstelle), sonst null. */
export function sollHabenSpalten(zeile: string): { soll: number; haben: number } | null {
  const s = /(?<![\p{L}])soll(?![\p{L}])/iu.exec(zeile), h = /(?<![\p{L}])haben(?![\p{L}])/iu.exec(zeile);
  if (!s || !h || Math.abs((s.index || 0) - (h.index || 0)) < 6) return null;
  return { soll: (s.index || 0) + 2, haben: (h.index || 0) + 3 };
}
export function spalte(sp: { soll: number; haben: number }, start: number, ende: number): -1 | 1 {
  const mitte = (start + ende) / 2;
  return Math.abs(mitte - sp.soll) < Math.abs(mitte - sp.haben) ? -1 : 1;
}

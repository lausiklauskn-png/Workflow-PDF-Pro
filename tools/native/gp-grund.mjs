// Gemeinsam für die Gegenproben: warum war ein Lauf rot? Liest die TAP-Ausgabe (die Gegenprobe startet mit --test-reporter=tap; Node 24 schreibt
// sonst „spec“, dann stand in der CI gar kein Grund). Eine Sabotage, die nur an einer Wartezeit scheitert, ist kein klarer Fang: sie wird mit
// „ZEIT“ gekennzeichnet und am Ende gezählt.
let zeit = 0;
export const ZEIT = /Timeout \d+ ?ms exceeded|Frist von \d+ ms abgelaufen|timed out|ETIMEDOUT/i;
process.on('exit', () => { if (zeit) console.log(zeit + ' nur durch Zeitüberschreitung rot (mit ZEIT gekennzeichnet)'); });
/** lauf: Ergebnis von spawnSync, Fehler von execFileSync oder die Ausgabe als Text */
export function grundVon(lauf, laenge = 200) {
  const aus = typeof lauf === 'string' ? lauf : String((lauf && lauf.stdout) || '') + String((lauf && lauf.stderr) || '');
  let g = '';
  for (const m of aus.matchAll(/^( *)error: (?:\|-?\n((?:\1  .*\n?|\n)+)|(.*))/gm)) { const x = (m[2] || m[3] || '').replace(/\s+/g, ' ').trim().replace(/^'(.*)'$/, '$1'); if (x && !/^\d+ subtests? failed$/.test(x)) { g = x; break; } }
  // „spec“: die Meldung steht unter „✖ failing tests:“; „name: 'Error' }“ am Ende der Einzelheiten ist keine (29.12.2026: der Grund fehlte in der CI)
  if (!g) g = (/(?:AssertionError|TimeoutError|\w*Error)\b(?!')[^\n]*(?:\n[^\n]+)?/.exec(aus) || [''])[0].replace(/\s+/g, ' ').trim();
  if (!g) g = (/failing tests:[\s\S]*?\n✖ [^\n]*\n\s*([^\n]+)/.exec(aus) || ['', ''])[1].trim();
  if (!g && lauf && lauf.error) g = String(lauf.error.message || lauf.error);
  if (!g) g = 'ohne Meldung: ' + aus.trim().split('\n').slice(-3).join(' | ');
  g = g.slice(0, laenge); if (!ZEIT.test(g)) return g; zeit++; return 'ZEIT ' + g;
}

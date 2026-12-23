import assert from 'node:assert/strict';
/* Warten auf eine Bedingung, die ein Versprechen liefert (IndexedDB, Datei lesen).
   Playwrights waitForFunction kann das nicht: das Versprechen selbst gilt sofort als wahr, `async () => false` ist nach wenigen Millisekunden
   „erfüllt“ (nachgestellt mit 1.56.1, 22.12.2026). page.evaluate wartet das Versprechen dagegen ab – darum fragen wir damit wiederholt.
   Liefert den ersten wahren Wert, wirft nach der Frist. tools/native/warten-pruefen.mjs macht neue falsche Stellen rot. */
export async function warteBis(page, fn, arg, { frist = 20000, takt = 50 } = {}) {
  const ende = Date.now() + frist; let letzter = null;
  for (;;) {
    try { const v = await page.evaluate(fn, arg); if (v) return v; letzter = null; } catch (e) { letzter = e; } // Neuladen mitten in der Frage: noch einmal
    if (Date.now() >= ende) throw new Error('Frist von ' + frist + ' ms abgelaufen: ' + String(fn).slice(0, 160) + (letzter ? ' – ' + letzter.message : ''));
    await new Promise(r => setTimeout(r, takt));
  }
}
/* Warten mit benanntem Ausgang: `fn` liefert true (erreicht), einen Text (so steht es gerade, und von selbst wird daraus nichts mehr) oder
   false/null (noch unterwegs). Steht derselbe Text `mal` Fragen lang ununterbrochen da, ist das der Fehler, mit Namen und Zustand – statt am
   Ende nur „Zeit abgelaufen“. Der Text darf nur kommen, wenn die App ruht; solange sie arbeitet, gilt allein die lange Frist. Jede Frage läuft
   in der Seite: ist der Rechner langsam, dauern auch die Fragen länger. */
export async function warteOder(page, was, fn, arg, { frist = 60000, takt = 100, mal = 30 } = {}) {
  const ende = Date.now() + frist; let n = 0, alt = '';
  for (;;) {
    let v = null; try { v = await page.evaluate(fn, arg); } catch (e) { if (page.isClosed()) throw e; } // Neuladen mitten in der Frage
    if (v === true) return;
    if (typeof v === 'string' && v) { n = v === alt ? n + 1 : 1; alt = v; if (n >= mal) throw new assert.AssertionError({ message: was + ': ' + v }); } else { n = 0; alt = ''; }
    if (Date.now() >= ende) throw new Error('Frist von ' + frist + ' ms abgelaufen: ' + was + (alt ? ' (' + alt + ')' : ''));
    await new Promise((r) => setTimeout(r, takt));
  }
}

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

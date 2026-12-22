// Anschluss des Claude-Kerns an die Maske und die Prüfliste dieser Akte (Stufe K1).
// Dieselbe Maske wie im Pseudo-Fenster und in „Mit KI arbeiten“ (lib/ki-weg.ts): Namen, Anschriften, Nummern werden Platzhalter,
// Stellen der Akte bleiben lesbar; der Rückweg läuft über die Rückweg-Prüfung aus PseudoDoc. Kein Netzweg, kein DOM.
import { fremdeEntschaerfen, maskieren, zurueckfuehren,                  } from "./maske.mjs";
                                                        
import { firmenSchuetzen } from "./sortierkern/ki-sortieren.mjs";
import { rueckwegPruefen } from "./pseudokern/rueckweg.mjs";
/** Form der Maske, wie der Kern sie erwartet (gleich wie `Tor` in claudekern/lauf.ts). Steht hier selbst, damit eine andere App
 *  diese Datei mit Pin übernehmen kann, ohne den Kern der Familienakte mitzunehmen (Brief Familienbüro, 01.12.2026). */
                   
                                                                                                                               
                                                                                            
                                                                                                      
                                                                                                           
                     
  

/** Meldet die Maske „schon verdeckt“, hat sie nichts geprüft – hier kommt nur Klartext herein, also gilt das als Leck (2.28.136). */
const NICHT_VERDECKT = "nicht verdeckt";
const ohneMarke = (t        ) => t.replace(/^⟦PSEUDONYMISIERT[^⟧]*⟧\n?/, "");

const kern = (t        ) => t.toLocaleLowerCase("de").replace(/\s+/g, " ").trim();
/** „Darf Claude sehen“ (Klaus 01.12.2026): die freigegebenen Angaben und – bei Namen aus mehreren Wörtern – ihre einzelnen Wörter. */
export function freigabeSatz(frei          )              {
  const satz = new Set        ();
  for (const f of frei) { const k = kern(f); if (k.length < 2) continue; satz.add(k); if (/^[\p{L}' -]+$/u.test(k)) for (const w of k.split(" ")) if (w.length >= 3) satz.add(w); }
  return satz;
}
export const istFreigegeben = (wert        , satz             ) => satz.has(kern(wert));

/** `frei`: Angaben, die die Person für „Direkt mit Claude“ freigegeben hat. Sie gehen lesbar hinaus; ihr Platzhalter bleibt in der
 *  Zuordnung, damit ältere Antworten weiter zurückgeführt werden. Alles andere verdeckt die Maske wie überall. */
export function claudeTor(p                  , profil             , frei           = [])      {
  const satz = freigabeSatz(frei);
  const firmen = [...new Set(profil.stellen)];
  const fs = firmenSchuetzen(firmen);
  const p2              = { ...profil, nieVerdecken: [...(profil.nieVerdecken || []), ...firmen] };
  const bekannt = [...new Set([...profil.personen, ...(profil.zusatz || []), ...(profil.feste || []).flatMap((f) => f.werte)].flatMap((w) => [w, ...(/^[\p{L}' ,-]+$/u.test(w) ? w.split(/[ ,]+/) : [])]).map((w) => w.trim()).filter((w) => w.length >= 3 && !istFreigegeben(w, satz)))];
  return {
    ...((globalThis                                    ).__nachdeckenEinmal ? {} : { bekannt }),
    verdecken(text, map) {
      const r = maskieren(p, fs.schuetzen(fremdeEntschaerfen(text, map).text), p2, map, { firmen: true });
      let t = fs.zurueck(ohneMarke(r.text));
      if (satz.size) for (const [tok, wert] of Object.entries(r.map)) if (typeof wert === "string" && istFreigegeben(wert, satz)) t = t.split(tok).join(wert);
      return { text: t, map: r.map, leck: r.leck ?? (r.schonPseudonymisiert ? NICHT_VERDECKT : null) };
    },
    zurueck(text, map) { const r = zurueckfuehren(p, text, map); return { text: ohneMarke(r.text), offen: r.offen }; },
    pruefen(antwort, klar, map, gesendet) {
      return rueckwegPruefen(antwort, klar, map, gesendet).filter((x) => x.stufe !== "ok" && x.kennung !== "PLATZHALTER-UEBRIG" && x.kennung !== "PLATZHALTER-FEHLT").map((x) => x.satz);
    },
  };
}

/** Kennungen der Prüfliste (pruefer-mail.js, byte-gleich im Klon von Workflow PDF), bei denen ein Text nicht an eine KI geht.
 *  Dieselbe Liste wie in Private Brain Pro (modules/ki-reinigung.js). */
export const SPERRT = ["KI-ANWEISUNG", "UNSICHTBARE-ZEICHEN", "VERSTECKTER-TEXT"];
                                                                                                   

/** Text mit der Prüfliste prüfen. Ohne Liste oder bei einem Fehler: „UNGEPRUEFT“ – dann geht der Text nicht hinaus. */
export function anweisungPruefer(liste                               )                             {
  return (text) => {
    if (!liste || typeof liste.pruefeMail !== "function") return ["UNGEPRUEFT"];
    try { return [...new Set((liste.pruefeMail(`\n${text}`).stellen || []).map((s) => s.kennung).filter((k) => SPERRT.includes(k)))]; }
    catch { return ["UNGEPRUEFT"]; }
  };
}

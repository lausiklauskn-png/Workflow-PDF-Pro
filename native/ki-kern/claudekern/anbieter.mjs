// KI-Kern der Privaten Akte · Anbieter (Klaus 01.12.2026: „später sollen noch andere Anbieter, nicht nur Claude, über API
// angebunden werden können“). Eine Liste, eine Stelle: Schlüssel-Form, Schlüssel-Seite, Modelle und die Auskunft „EU oder
// nicht“ hängen am Anbieter, nicht am Fenster. Heute steht genau einer darin.
//
// Der Lauf (lauf.ts) spricht intern das Nachrichten-Format von Anthropic (Nachrichten, Werkzeug-Aufrufe, Werkzeug-Ergebnisse).
// Ein weiterer Anbieter bringt einen eigenen Boten mit (Typ `Bote` in lauf.ts), der dieses Format in seines übersetzt und die
// Antwort zurück – Fenster, Werkzeuge, Karten, Maske und Protokoll bleiben, wie sie sind. Seine Preise kommen in kosten.ts
// (PREISE, je Modell), seine Zeile hier in ANBIETER. Reine Daten: kein Netz, kein DOM.
import { SCHLUESSEL_SEITE, schluesselForm } from "./schluessel.mjs";
import { MODELL_VORGABE } from "./kosten.mjs";

                                                                                         
                        
             
                                                           
               
                                                                           
                
                                                                                                  
              
                                                   
                          
                                                                      
                                                    
                                                                
                                                
                  
  

export const ANBIETER             = [
  {
    id: "anthropic", name: "Claude", firma: "Anthropic", eu: false,
    schluesselSeite: SCHLUESSEL_SEITE, schluesselForm,
    modelle: [
      { id: "claude-opus-5-5", name: "Opus 5.5", hinweis: "gründlich" },
      { id: "claude-sonnet-5-5", name: "Sonnet 5.5", hinweis: "ausgewogen" },
      { id: "claude-haiku-5-5", name: "Haiku 5.5", hinweis: "günstig" },
    ],
    vorgabe: MODELL_VORGABE,
  },
];
export const ANBIETER_VORGABE = ANBIETER[0].id;
/** Der Anbieter zu einer Kennung; alles Unbekannte fällt auf den ersten (nie auf „keinen“). */
export const anbieterVon = (id         )           => ANBIETER.find((a) => a.id === id) || ANBIETER[0];
/** Beschriftung eines Modells in der Auswahl: „Opus 5.5 · gründlich“. */
export const modellText = (m                                   ) => `${m.name} · ${m.hinweis}`;

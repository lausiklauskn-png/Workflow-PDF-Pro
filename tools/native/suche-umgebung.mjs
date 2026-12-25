// Gemeinsames für die Proben der Bedeutungssuche: erfundene Unterlagen und ein gestelltes Sprachmodell. Mit MODELL=<Ordner> rechnet stattdessen das
// echte Modell der App (multilingual-e5-small): im Ordner liegen modell/Xenova/multilingual-e5-small/… und tf/transformers.min.js + ort-wasm*.wasm;
// beides wird statt der Netzadressen ausgeliefert, sonst verlässt nichts den Rechner. Nur erfundene Testdaten.
import {readFile} from 'node:fs/promises';
import {join,basename,extname} from 'node:path';
import {createServer} from 'node:http';
export const AU='Arbeitsunfähigkeitsbescheinigung März 2026',GEHALT='Gehaltsabrechnung März 2026';
export const UNTERLAGEN=[
  [GEHALT,['Muster GmbH, Lohnburo. Abrechnung der Bruttobezüge für März 2026.','Grundgehalt 3.100,00 EUR, Steuerklasse 1, Rentenversicherung 288,30 EUR.','Fehlzeit laut Krankschreibung: 5 Tage, Entgeltfortzahlung 100 Prozent.','Auszahlungsbetrag 2.041,17 EUR auf das bekannte Konto.']],
  [AU,['Arbeitsunfähigkeitsbescheinigung, Erstbescheinigung, Ausfertigung für Versicherte.','Arbeitsunfähig seit 02.03.2026, voraussichtlich arbeitsunfähig bis einschließlich 06.03.2026.','Festgestellt am 02.03.2026, Gemeinschaftspraxis Beispiel, Musterstadt.']],
  ['Mietvertrag Musterweg 5',['Mietvertrag über Wohnraum, drei Zimmer, Küche, Bad.','Die monatliche Miete beträgt 640,00 EUR zuzüglich Nebenkosten.']],
  ['Stromrechnung 2025',['Jahresabrechnung Strom, Zählerstand 18.204 kWh.','Der neue Abschlag beträgt 71,00 EUR im Monat.']],
  ['Zahnarztrechnung Januar',['Rechnung über zahnärztliche Leistungen, professionelle Zahnreinigung.','Bitte überweisen Sie 96,40 EUR innerhalb von 30 Tagen.']],
  ['Kfz-Versicherung Beitrag 2026',['Beitragsrechnung zur Haftpflicht für Ihr Fahrzeug.','Schadenfreiheitsklasse 12, Beitrag 312,80 EUR im Jahr.']],
  ['Bedienungsanleitung Waschmaschine',['Vor dem ersten Waschgang die Transportsicherung entfernen.','Flusensieb monatlich reinigen.']],
  ['Grundsteuerbescheid 2026',['Die Gemeinde Musterstadt setzt die Grundsteuer fest.','Fällig in vier Raten zu je 88,10 EUR.']]
];
/** Unterlagen als echte PDFs über den normalen Import des Kerns. mehr = so viele gewöhnliche Schreiben dazu. */
export async function unterlagenEinlesen(page,liste=UNTERLAGEN,mehr=0){
  await page.waitForFunction(()=>window.PDFLib&&window.__wfpdf);
  const alle=[...liste];for(let i=0;i<mehr;i++)alle.push(['Schreiben '+(i+1)+' der Hausverwaltung',['Rundschreiben Nummer '+(i+1)+' an alle Bewohner im Musterweg.','Der Aufzug wird am '+(1+i%28)+'.0'+(1+i%9)+'.2025 gewartet, Etage '+(i%12)+'.']]);
  await page.evaluate(async alle=>{
    const {PDFDocument,StandardFonts}=PDFLib,files=[];
    for(const [name,zeilen] of alle){const pdf=await PDFDocument.create(),f=await pdf.embedFont(StandardFonts.Helvetica),p=pdf.addPage([595,842]);
      zeilen.forEach((z,i)=>p.drawText(z,{x:50,y:760-i*24,size:10,font:f}));files.push(new File([await pdf.save()],name+'.pdf',{type:'application/pdf'}));}
    await window.__wfpdf.importDateien(files,null,{still:true});
  },alle);
  return alle.length;
}
/* Gestelltes Modell: jeder Begriff ist eine Richtung, dazu etwas Eigenes je Text. „Krankschreibung“ und „Arbeitsunfähigkeit“ zeigen in dieselbe Richtung.
   ⚠ Das prüft nur den Weg durch die App, nicht die Güte: beim echten Modell liegt die Bescheinigung beim einzelnen Wort „Krankschreibung“ NICHT vorn
   (docs/SUCHE-BEDEUTUNG.md). Güte nur mit MODELL=… messen. window.__emb zählt; __emb.ms = Rechenzeit je Aufruf (im Hintergrund). */
export function modellStellen(ms){
  window.__emb={batches:0,texte:0,fragen:0,init:0,ms};
  const BEGRIFFE=[/krank(?!enkasse)|arbeitsunf|attest|gelber schein/i,/gehalt|lohn|brutto/i,/miet|wohn/i,/strom|zähler/i,/zahn/i,/fahrzeug|kfz/i,/wasch|flusen/i,/steuer/i,/aufzug|rundschreiben/i];
  const vek=s=>{const v=new Float32Array(384);v[383]=2.2;BEGRIFFE.forEach((b,i)=>{const n=(s.match(new RegExp(b.source,'gi'))||[]).length;if(n)v[i]=1+Math.min(n-1,3)*.15;});
    let h=7;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;v[20+h%300]=.35;const l=Math.hypot(...v);return v.map(x=>x/l);};
  const warten=()=>new Promise(r=>setTimeout(r,window.__emb.ms));
  window.SbkimEmbedding={init:async()=>{__emb.init++;},isReady:()=>true,embedQuery:async s=>{__emb.fragen++;return vek(s);},embedQueryBatch:async a=>a.map(vek),embedPassage:async s=>vek(s),
    embedPassageBatch:async a=>{__emb.batches++;__emb.texte+=a.length;await warten();return a.map(vek);}};
}
/** Echtes Modell statt der Netzadressen (MODELL=<Ordner>): umgeleitet auf einen kleinen Server hier; gibt die abgerufenen Adressen zurück. */
export async function modellAusOrdner(page,ordner){
  const abrufe=[],server=createServer(async(q,r)=>{r.setHeader('Access-Control-Allow-Origin','*');
    try{const datei=join(ordner,decodeURIComponent(new URL(q.url,'http://x').pathname)),b=await readFile(datei);r.setHeader('Content-Type',{'.js':'text/javascript','.wasm':'application/wasm','.json':'application/json'}[extname(datei)]||'application/octet-stream');r.setHeader('Content-Length',b.length);r.end(b);}
    catch{r.statusCode=404;r.end();}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));server.unref();const basis='http://127.0.0.1:'+server.address().port;
  await page.context().route(/https:\/\/(cdn\.jsdelivr\.net|family-projekt\.de|huggingface\.co)\//,r=>{
    const u=new URL(r.request().url());abrufe.push(u.href);
    const pfad=u.hostname==='cdn.jsdelivr.net'?'/tf/'+(u.pathname.includes('/dist/')?basename(u.pathname):'transformers.min.js'):'/modell/'+u.pathname.replace(/^\/models\//,'').replace(/^\//,'').replace('/resolve/main','');
    return r.fulfill({status:302,headers:{location:basis+pfad,'access-control-allow-origin':'*'}});
  });
  return abrufe;
}
export const suchen=async(page,frage)=>{await page.fill('#bibSuche',frage);await page.press('#bibSuche','Enter');};
export const trefferNamen=page=>page.evaluate(()=>[...document.querySelectorAll('#dokGitter > .dok')].map(k=>__wfpdf.S.docs.find(d=>d.id===k.dataset.id)?.name));

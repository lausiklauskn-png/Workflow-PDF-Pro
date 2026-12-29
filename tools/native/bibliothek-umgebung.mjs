// Gemeinsame Umgebung der Proben zur neuen Bibliothek (Stufe 1–4, Entwurf Klaus 21.12.2026): Server über www,
// gestellte App-Brücke (WorkflowFiles/WorkflowVault/WorkflowUpdates), erfundene Dokumente. Nur erfundene Testdaten.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';
import {readFileSync} from 'node:fs';
import {root} from './prepare-web.mjs';
export const VERSION=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version;   // die gestellte App meldet den wirklichen Stand

export const WWW=resolve(process.env.WWW||join(root,'www'));
export async function umgebung(t,{www=WWW}={}){
  const server=createServer(async(req,res)=>{try{
    const path=resolve(www,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(path!==www&&!path.startsWith(www+'/'))throw Error();
    const file=path===www?join(path,'index.html'):path;
    res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.wasm':'application/wasm','.json':'application/json'})[extname(file)]||'application/octet-stream');
    res.end(await readFile(file));
  }catch{res.statusCode=404;res.end();}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const browser=await chromium.launch(process.env.WFP_CHROMIUM?{executablePath:process.env.WFP_CHROMIUM}:{});
  t?.after?.(()=>{browser.close();server.close();});
  const url='http://127.0.0.1:'+server.address().port+'/';
  const fx={records:new Map(),batch:null,tickets:new Map(),tresorOffen:true,gefragt:{}};const key=(s,i)=>JSON.stringify([s,i]);
  async function call(method,a={}){
    fx.gefragt[method]=(fx.gefragt[method]||0)+1;
    if(fx.ueber?.[method])return fx.ueber[method](a);   // eine Probe stellt eine Antwort um (z. B. „Update verfügbar“)
    const view=()=>fx.batch||fx.records;
    if(method==='state')return {configured:false,internal:true};
    if(method==='migration')return {location:null};
    if(method==='beginBatch'){fx.batch=new Map(fx.records);return {started:true};}
    if(method==='abortBatch'){fx.batch=null;return {aborted:true};}
    if(method==='commitBatch'){fx.records=fx.batch;fx.batch=null;return {saved:true};}
    if(method==='begin'){const ticket=randomUUID();fx.tickets.set(ticket,{store:a.store,id:a.id,data:Buffer.alloc(0)});return {ticket};}
    if(method==='append'){const it=fx.tickets.get(a.ticket);it.data=Buffer.concat([it.data,Buffer.from(a.data,'base64')]);return {ok:true};}
    if(method==='finish'){const it=fx.tickets.get(a.ticket);it.hash=createHash('sha256').update(it.data).digest('hex');view().set(key(it.store,it.id),it);fx.tickets.delete(a.ticket);return {saved:true,size:it.data.length,hash:it.hash};}
    if(method==='abort'){fx.tickets.delete(a.ticket);return {};}
    if(method==='info'){const it=view().get(key(a.store,a.id));return it?{exists:true,size:it.data.length,hash:it.hash}:{exists:false};}
    if(method==='read'){const it=view().get(key(a.store,a.id));return {data:it.data.subarray(a.offset,a.offset+262144).toString('base64')};}
    if(method==='list')return {ids:[...view().keys()].map(k=>JSON.parse(k)).filter(k=>k[0]===a.store).map(k=>k[1])};
    if(method==='remove'){view().delete(key(a.store,a.id));return {saved:true};}
    if(method==='recoveryInfo')return {exists:false};
    // Schlüssel des Zwischenplatzes (vault-zwischen.js), nur entsperrt
    if(method==='zwischenSchluessel'){const st=fx.ueber?.state?await fx.ueber.state(a):{unlocked:true};if(!st.unlocked)throw Error('VAULT_LOCKED');if(!fx.schluessel||a.neu)fx.schluessel=randomBytes(32).toString('base64');return {schluessel:fx.schluessel};}
    if(method==='zwischenSchluesselWeg'){fx.schluessel=null;return {weg:true};}
    if(method==='tresorZustand')return {gewaehlt:fx.tresorOffen,offen:fx.tresorOffen};
    if(method==='tresorFach')return {fach:a.fach,eintraege:a.fach==='bookledgerpro'?[{id:'b1',name:'Rechnung Muster 2026.pdf',auszug:'Rechnung Muster',schreiber:'bookledgerpro'}]:[]};
    if(method==='check')return {status:'current',version:VERSION,installiert:VERSION};
    return {};
  }
  const names=['zwischenSchluessel','zwischenSchluesselWeg','tresorFach','state','migration','choose','unlock','lock','prepareMigration','completeMigration','cancelMigration','beginBatch','abortBatch','commitBatch','begin','append','finish','abort','info','read','list','remove','recoveryInfo','createRecovery','ordnerOeffnen','tresorZustand','tresorEinziehen','tresorVerzeichnis','tresorSperren','tresorVerbinden'];
  async function seite({app=true,lang='de',breite=1280,hoehe=800,vorher=null,ohneWarten=false,locale,kontext=null}={}){
    const page=kontext?await kontext.newPage():await browser.newPage({viewport:{width:breite,height:hoehe},deviceScaleFactor:1,...(locale?{locale}:{})});/* locale: Sprache des Browsers (Datumsfelder tt.mm.jjjj) */const fehler=[];page.on('pageerror',e=>fehler.push(e.message));
    await page.exposeFunction('__vaultCall',call);
    await page.addInitScript(([app,names,lang,vorher,VERSION])=>{
      try{if(lang!=='de')localStorage.setItem('wfpdf_sprache_v1',JSON.stringify({lang}));if(vorher)for(const [k,v] of Object.entries(vorher))localStorage.setItem(k,v);}catch(_){}
      if(!app)return;
      const wrap=list=>Object.fromEntries(list.map(m=>[m,async a=>{try{return await __vaultCall(m,a);}catch(e){throw{code:'UNKNOWN'};}}]));
      const files={};for(const m of ['begin','append','finish','abort','save','share','print','openLink'])files[m]=async()=>({});
      files.appInfo=async()=>({version:VERSION});
      window.Capacitor={isNativePlatform:()=>true,Plugins:{WorkflowFiles:files,WorkflowVault:wrap(names),WorkflowUpdates:wrap(['check','openDownload'])}};
    },[app,names,lang,vorher,VERSION]);
    await page.goto(url);
    await page.waitForFunction(app=>window.__wfpdf&&(!app||window.WFPDemo?.aktiv||window.WFPNativeVault&&!WFPNativeVault.gate.blocked),app);
    if(!ohneWarten)await page.waitForSelector('#wppLeiste .wpp-k',{timeout:15000});
    await page.waitForTimeout(300);
    return {page,fehler};
  }
  return {browser,url,fx,seite};
}
/* Lange Arbeit in der Seite: die Seite hält das Versprechen selbst fest. Sonst räumt Chromium es unter Last manchmal weg, während die Arbeit weiterläuft
   („Promise was collected“; Playwright macht daraus „Execution context was destroyed, most likely because of a navigation“, 29.12.2026 zweimal in der CI). */
export const inDerSeite=(page,fn,arg)=>page.evaluate(([fn,arg])=>{const p=(0,eval)('('+fn+')')(arg);(window.__haelt??=new Set()).add(p);return p.finally(()=>window.__haelt.delete(p));},[String(fn),arg]);
/* Erfundene Dokumente (nur Text, eine Seite je PDF) über den normalen Import des Kerns. */
export async function dokumenteEinlesen(page,namen){
  await page.waitForFunction(()=>window.PDFLib);
  await inDerSeite(page,async namen=>{
    const {PDFDocument,StandardFonts}=PDFLib;const files=[];
    for(const n of namen){const pdf=await PDFDocument.create();const f=await pdf.embedFont(StandardFonts.Helvetica);const p=pdf.addPage([595,842]);
      p.drawText(n+' – erfundenes Musterschreiben aus Musterstadt',{x:50,y:780,size:14,font:f});files.push(new File([await pdf.save()],n+'.pdf',{type:'application/pdf'}));}
    await window.__wfpdf.importDateien(files,null,{});
  },namen);
  await page.waitForFunction(n=>document.querySelectorAll('#dokGitter .dok-karte, #dokGitter [data-id]').length>=n,namen.length,{timeout:30000}).catch(()=>{});
  await page.waitForTimeout(300);
}
export const NAMEN=['Grundsteuerbescheid 2026','Kfz-Versicherung Beitrag','Kontoauszug November','Nebenkosten Musterstadt','Lohnsteuerbescheinigung','Hausrat Police','Depotauszug Q3','Mietvertrag Anlage'];

/* 50 erfundene Dokumente, wie sie bei jemandem zu Hause liegen: 1–9 Seiten, Briefe mit Datum/Absender, Fristen, zwei verdächtige, einige ungeprüft. */
const ABSENDER=['Stadtwerke Musterstadt','Musterversicherung AG','Finanzamt Beispielhausen','Praxis Dr. Beispiel','Autohaus Muster GmbH','Hausverwaltung Beispiel & Partner'];
const ARTEN=['Jahresabrechnung Strom','Beitragsrechnung Hausrat','Einkommensteuerbescheid','Befundbericht','Rechnung Inspektion','Nebenkostenabrechnung','Kontoauszug','Mietvertrag Garage','Kündigungsbestätigung','Lohnabrechnung'];
export async function fuenfzig(page,n=50){
  await page.waitForFunction(()=>window.PDFLib&&window.WPPDocAendern);
  await inDerSeite(page,async([n,ABSENDER,ARTEN])=>{
    const {PDFDocument,StandardFonts,rgb}=PDFLib;const files=[];
    for(let i=0;i<n;i++){
      const pdf=await PDFDocument.create(),f=await pdf.embedFont(StandardFonts.Helvetica),fett=await pdf.embedFont(StandardFonts.HelveticaBold),seiten=1+(i*7)%9;
      for(let s=0;s<Math.min(seiten,3);s++){const p=pdf.addPage([595,842]);
        p.drawRectangle({x:50,y:770,width:130,height:26,color:rgb([.1,.5,.75,.2,.6,.3][i%6],[.35,.2,.3,.55,.35,.3][i%6],[.6,.2,.1,.35,.1,.55][i%6])});
        p.drawText(ABSENDER[i%6],{x:50,y:745,size:10,font:f});p.drawText(ARTEN[i%10]+' '+(i+1),{x:50,y:640,size:17,font:fett});
        for(let z=0;z<18+(i%5)*3;z++)p.drawText('Erfundener Beispieltext aus Musterstadt, Zeile '+(z+1)+'. Vielen Dank'.repeat(1+(z*3+i)%3),{x:50,y:605-z*17,size:10.5,font:f});}
      files.push(new File([await pdf.save()],ARTEN[i%10]+' '+(2020+i%7)+' – '+ABSENDER[i%6]+' '+(i+1)+'.pdf',{type:'application/pdf'}));}
    await window.__wfpdf.importDateien(files,null,{});
  },[n,ABSENDER,ARTEN]);
  await page.waitForFunction(n=>document.querySelectorAll('#dokGitter > .dok').length>=n,n,{timeout:120000});
  await page.waitForFunction(()=>!document.querySelector('#dokGitter .dok-pruefung.laeuft'),null,{timeout:120000}).catch(async e=>{   // 22.12.2026 einmal hängen geblieben (1 von über 80, nicht nachgestellt): beim nächsten Mal steht der Zustand dabei
    const z=await page.evaluate(()=>{const P=window.__wfpdf.eingang.PRUEF;return {laeuft:[...(P.laufend.keys?.()||[])].length,stand:[...P.stand.entries()].slice(0,4),marken:[...document.querySelectorAll('#dokGitter .dok-pruefung.laeuft')].map(x=>x.closest('.dok').dataset.id+' '+x.textContent.trim()).slice(0,4),toast:document.getElementById('toast')?.textContent};});
    throw new Error('Prüfung beim Einlesen hängt: '+JSON.stringify(z)+' – '+e.message);});
  await inDerSeite(page,async ABSENDER=>{
    const docs=[...window.__wfpdf.S.docs];
    for(const d of docs){const i=(+/(\d+)$/.exec(d.name)[1])-1,tag=new Date(Date.UTC(2026,11,20-i,10));
      await window.WPPDocAendern(d.id,x=>{x.createdAt=tag.toISOString();x.updatedAt=tag.toISOString();
        x.briefkopf={datum:{wert:new Date(Date.UTC(2026,10,28-i,10)).toISOString().slice(0,10),stufe:'sicher'},absender:{wert:ABSENDER[i%6],stufe:'sicher'},wichtigkeit:{stufe:[0,1,2,3][i%4]}};
        x.pruefung=i===3||i===20?{stand:'warnung',funde:[]}:i%9===4?null:{stand:'sauber',funde:[]};});}
    const w=window.__wfpdf;w.EINST.sortierung='erstellt';w.einstSpeichern();w.suche.zeichneBibliothek();
  },ABSENDER);
  await page.waitForTimeout(400);
}

// Pro-Umbau 4/5: Bildbeschreibung startet nicht von selbst; Prüfen, Einordnen und Beschreiben melden sich beim
// gemeinsamen Hintergrund-Dienst (pro-hintergrund.js → Android ProHintergrundDienst) an und wieder ab. Seit Pro-Umbau 5 tut
// das der Kern selbst (window.ProHintergrund) — die Pro-Schicht schaut nicht mehr je Sekunde nach.
// Die Android-Brücke ist gestellt (zählt beginnen/stand/ende); das Bildmodell ist nicht erreichbar (jsDelivr gesperrt) —
// gemessen wird, OB der Kern zu laden beginnt, nicht ob das Modell beschreibt. Gegenprobe als PWA (ohne App-Schicht).
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import {chromium} from 'playwright-core';
import {PDFDocument,StandardFonts} from 'pdf-lib';
import {root} from './prepare-web.mjs';

test('Bildbeschreibung wartet auf „Beschreiben“, lange Läufe melden sich beim Hintergrund-Dienst',async t=>{
  const base=join(root,'www');
  const server=createServer(async(req,res)=>{try{
    const path=resolve(base,'.'+new URL(req.url,'http://localhost').pathname);if(path!==base&&!path.startsWith(base+'/'))throw Error();
    const file=path===base?join(path,'index.html'):path;
    res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.wasm':'application/wasm'})[extname(file)]||'application/octet-stream');res.end(await readFile(file));
  }catch{res.statusCode=404;res.end();}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>server.close());
  const browser=await chromium.launch(process.env.WFP_CHROMIUM?{executablePath:process.env.WFP_CHROMIUM}:{});t.after(()=>browser.close());
  const pdf=await PDFDocument.create();const font=await pdf.embedFont(StandardFonts.Helvetica);
  for(let i=0;i<3;i++){const p=pdf.addPage([400,500]);p.drawText('Kündigung des Vertrags zum Monatsende, Seite '+(i+1)+'. Bitte bestätigen Sie den Eingang schriftlich.',{x:20,y:400,size:9,font});}
  const bytes=Buffer.from(await pdf.save()).toString('base64');
  async function seite(app){
    const ctx=await browser.newContext({viewport:{width:1000,height:900},hasTouch:true});
    // Bildmodell gestellt: transformers.js als kleines Modul, das langsam „lädt“ und „beschreibt“ (kein Netz).
    await ctx.route(/cdn\.jsdelivr\.net\/npm\/@xenova\/transformers/,r=>r.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},
      body:'export const env={};export async function pipeline(){await new Promise(r=>setTimeout(r,1500));return async()=>{await new Promise(r=>setTimeout(r,1500));return [{generated_text:"a blue square"}];};}'}));
    await ctx.route(/huggingface\.co|family-projekt\.de/,r=>r.abort());
    await ctx.route('**/models/Xenova/multilingual-e5-small/config.json',r=>r.fulfill({contentType:'application/json',body:'{}'}));   // „liegt bei der App“: der Kern sieht seit 1.2.21 nach
    const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(app=>{
      localStorage.setItem('wfpdf_einst_v1',JSON.stringify({bedeutung:true,bedAngehalten:true,bild:true}));
      window.SBKIM_MODEL_ROOT='/models/';   // das (gestellte) Modell liegt bei der App; fehlt es, startet der Kern seit 1.2.18 nichts
      window.__emb={batches:0};
      const vek=s=>{const v=new Float32Array(384);for(let i=0;i<s.length;i++)v[(s.charCodeAt(i)*7+i)%384]+=1;let n=Math.hypot(...v)||1;return v.map(x=>x/n);};
      // langsam genug, dass der Blick je Sekunde das Einordnen sieht
      window.SbkimEmbedding={init:async()=>{},isReady:()=>true,embedQuery:async s=>vek(s),embedQueryBatch:async a=>a.map(vek),embedPassageBatch:async a=>{window.__emb.batches++;await new Promise(r=>setTimeout(r,700));return a.map(vek);}};
      if(!app)return;
      const f={};for(const m of ['begin','append','finish','abort','save','share','print','openLink'])f[m]=async()=>({});f.appInfo=async()=>({version:'1.0.7'});
      const log=window.__hg=[];let hoerer=null;
      const H={aufraeumen:async()=>{log.push(['aufraeumen']);},erlauben:async()=>({mitteilung:true}),
        beginnen:async o=>{log.push(['beginnen',o.id.split('-')[0],o.titel]);return {geschuetzt:true};},
        stand:async o=>{log.push(['stand',o.id.split('-')[0],o.text]);},ende:async o=>{log.push(['ende',o.id.split('-')[0]]);},
        addListener:(n,fn)=>{hoerer=fn;return {remove(){}};}};
      window.__hgAbbruch=art=>{const e=[...log].reverse().find(x=>x[0]==='beginnen'&&x[1]===art);if(!e)return false;
        const id=window.__hgIds?.[art];hoerer&&id&&hoerer({id,grund:'mitteilung'});return !!id;};
      // Kennungen mitschreiben, damit die Probe „Abbrechen“ aus der Mitteilung nachstellen kann
      const beg=H.beginnen;H.beginnen=async o=>{(window.__hgIds??={})[o.id.split('-')[0]]=o.id;return beg(o);};
      window.Capacitor={isNativePlatform:()=>true,Plugins:{WorkflowFiles:f,ProHintergrund:H}};
    },app);
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    await page.waitForFunction(()=>window.__wfpdf&&window.PDFLib&&window.WFP?.Bild);
    return {page,errors};
  }
  // Neue Bibliothek (Klaus' Entwurf 21.12.2026): Prüfen-Leiste und Bildbeschreibung stehen nicht mehr in der Daueransicht –
  // die Kachel im Feld „Lange drücken und nach oben ziehen“ zeigt sie (so wie Klaus sie erreicht).
  const zeigen=async(page,k)=>{if(await page.evaluate(k=>document.documentElement.classList.contains('wpp-zeig-'+k),k))return;
    await page.tap('#wppMehr');await page.tap('#wppFeld [data-wpp-k="'+k+'"]');await page.waitForFunction(k=>document.documentElement.classList.contains('wpp-zeig-'+k),k);};
  const warte=ms=>new Promise(r=>setTimeout(r,ms));
  const foto=page=>page.evaluate(async()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.fillStyle='#38a';g.fillRect(0,0,64,64);g.fillStyle='#fd3';g.fillRect(10,10,20,20);
    const b=await new Promise(r=>c.toBlob(r,'image/png'));const [d]=await __wfpdf.importDateien([new File([b],'Urlaub.png',{type:'image/png'})],null,{still:true});return d.quelle;});

  // ---------- Gegenprobe PWA: ohne ProHintergrund läuft dasselbe einfach so, ohne Anmeldung ----------
  {const {page}=await seite(false);
   await page.waitForFunction(()=>window.WPPBibliothek);await zeigen(page,'bilder');await page.waitForSelector('#bildLeiste [data-bild-beschreiben]',{timeout:20000});
   assert.equal(await page.evaluate(()=>window.ProHintergrund?.verfuegbar?.()??false),false,'Gegenprobe: als PWA steht kein Android-Dienst dahinter');
   await page.context().close();}

  const {page,errors}=await seite(true);
  // 1 · Bildbeschreibung wartet auf den Knopf (Kern)
  await page.waitForFunction(()=>window.WPPBibliothek);await zeigen(page,'bilder');
  await page.waitForSelector('#bildLeiste [data-bild-beschreiben]',{timeout:20000});
  await warte(1500);
  assert.equal(await page.evaluate(()=>WFP.Bild.zustand().zustand),'wartet','beim Öffnen wird kein Bildmodell geladen');
  assert.equal(await foto(page),'foto');
  await page.waitForFunction(()=>/1 Foto\(s\) noch nicht beschrieben/.test(document.getElementById('bildLeiste').textContent),null,{timeout:10000});
  assert.equal(await page.evaluate(()=>WFP.Bild.zustand().zustand),'wartet','ein neues Foto startet es auch nicht');
  await page.tap('#bildLeiste [data-bild-beschreiben]');
  await page.waitForSelector('.dlg');
  assert.match(await page.textContent('.dlg'),/1 Foto\(s\) beschreiben\?/);
  assert.match(await page.textContent('.dlg'),/256 MB/);
  await page.tap('.dlg [data-n]');
  await warte(400);assert.equal(await page.evaluate(()=>WFP.Bild.zustand().zustand),'wartet','„Abbrechen“ in der Frage startet nichts');
  await page.tap('#bildLeiste [data-bild-beschreiben]');
  await page.tap('.dlg [data-j]');
  await page.waitForFunction(()=>__hg.some(e=>e[0]==='beginnen'&&e[1]==='beschreiben'&&e[2]==='Bildbeschreibung läuft'),null,{timeout:10000});
  await page.waitForFunction(()=>WFP.Bild.zustand().zustand==='bereit'&&__hg.some(e=>e[0]==='ende'&&e[1]==='beschreiben'),null,{timeout:20000});
  assert.ok(await page.evaluate(()=>__wfpdf.S.docs.some(d=>d.bild&&d.bild.modell==='a blue square')),'das Foto ist beschrieben');
  assert.ok(await page.evaluate(()=>__hg.some(e=>e[0]==='stand'&&e[1]==='beschreiben'&&/Foto 1 von 1/.test(e[2]))),'Stand je Foto');

  // 2 · Dienst beim Laden aufgeräumt; Prüfen meldet sich an, mit Stand, und ab
  assert.equal(await page.evaluate(()=>__hg[0][0]),'aufraeumen');
  await page.evaluate(async b64=>{const b=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));await __wfpdf.importDateien([new File([b],'Brief.pdf',{type:'application/pdf'})],null,{still:true});},bytes);
  await zeigen(page,'pruefen');await page.waitForSelector('[data-pruef-alle-los]');
  await page.tap('[data-pruef-alle-los]');
  await page.tap('.dlg [data-j]');
  await page.waitForFunction(()=>__hg.some(e=>e[0]==='beginnen'&&e[1]==='pruefen'),null,{timeout:10000});
  assert.ok(await page.evaluate(()=>__hg.some(e=>e[0]==='beginnen'&&e[1]==='pruefen'&&e[2]==='Prüfen läuft')),'Titel der Mitteilung „Prüfen läuft“');
  await page.waitForFunction(()=>!__wfpdf.eingang.ALLE.an&&__hg.some(e=>e[0]==='ende'&&e[1]==='pruefen'),null,{timeout:90000});
  assert.ok(await page.evaluate(()=>__hg.some(e=>e[0]==='stand'&&e[1]==='pruefen'&&/Dokument 1 von/.test(e[2]))),'Stand je Dokument');

  // 3 · Einordnen meldet sich an; „Abbrechen“ aus der Mitteilung hält es an (die Zeile sagt „Angehalten“)
  await page.waitForSelector('#pruefAlle [data-einordnen]',{timeout:20000});
  await page.tap('#pruefAlle [data-einordnen]');
  await page.tap('.dlg [data-j]');
  await page.waitForFunction(()=>__hg.some(e=>e[0]==='beginnen'&&e[1]==='einordnen'&&e[2]==='Einordnen läuft'),null,{timeout:15000});
  assert.ok(await page.evaluate(()=>__hgAbbruch('einordnen')),'Abbruch aus der Mitteilung nachgestellt');
  await page.waitForFunction(()=>!__wfpdf.bedeutung.BED.einLauf&&__hg.some(e=>e[0]==='ende'&&e[1]==='einordnen'),null,{timeout:15000});
  assert.ok(await page.evaluate(()=>__wfpdf.bedeutung.offeneEinordnen().length>0),'nach dem Abbruch bleibt etwas offen');
  assert.match(await page.textContent('#bedeutungLeiste'),/Angehalten/);
  assert.ok(await page.isVisible('#pruefAlle [data-einordnen]'),'„Einordnen“ steht wieder da');
  assert.equal(await page.evaluate(()=>__wfpdf.EINST.bedAngehalten),true,'angehalten bleibt gemerkt');
  // 4 · Stilles Nachordnen (Kern 1.2.18): läuft, aber ohne Mitteilung
  const vorher=await page.evaluate(()=>{__wfpdf.EINST.bedAngehalten=false;const n=__hg.filter(e=>e[0]==='beginnen'&&e[1]==='einordnen').length;for(const d of __wfpdf.S.docs)d.updatedAt=new Date().toISOString();__wfpdf.bedeutung.nachordnen();return n;});
  await page.waitForFunction(()=>__wfpdf.bedeutung.BED.still===true,null,{timeout:10000});
  await page.waitForFunction(()=>!__wfpdf.bedeutung.BED.einLauf&&__wfpdf.bedeutung.offeneEinordnen().length===0,null,{timeout:30000});
  assert.equal(await page.evaluate(()=>__hg.filter(e=>e[0]==='beginnen'&&e[1]==='einordnen').length),vorher,'keine Mitteilung beim stillen Nachordnen');
  // 5 · „Anhalten“ in der Mitteilung hält jede eigene Aufgabe wirklich an (sie meldet sich ab), und sie lässt sich danach neu starten oder fortsetzen (1.0.41)
  const zahl=(was,art)=>page.evaluate(([was,art])=>__hg.filter(e=>e[0]===was&&e[1]===art).length,[was,art]);
  const angehalten=async(art,name,fertig)=>{await page.waitForFunction(art=>__hg.filter(e=>e[0]==='beginnen'&&e[1]===art).length>__hg.filter(e=>e[0]==='ende'&&e[1]===art).length,art,{timeout:15000});
    assert.ok(await page.evaluate(art=>__hgAbbruch(art),art),name+': „Anhalten“ kommt an');
    await page.waitForFunction(art=>__hg.filter(e=>e[0]==='beginnen'&&e[1]===art).length===__hg.filter(e=>e[0]==='ende'&&e[1]===art).length,art,{timeout:20000}).catch(()=>assert.fail(name+': meldet sich nach „Anhalten“ nicht ab'));
    assert.ok(await page.evaluate(fertig),name+': steht wirklich');};
  // Beschreiben: ist das Modell geladen, beschreibt der Kern ein neues Foto gleich. „Anhalten“ schaltet das Beschreiben aus, „Fotos beschreiben lassen“ wieder ein
  await zeigen(page,'bilder');const vorN=await zahl('ende','beschreiben'),offenF=()=>page.evaluate(()=>__wfpdf.S.docs.filter(d=>d.quelle==='foto'&&!d.bild?.modell).length);assert.equal(await foto(page),'foto');
  await angehalten('beschreiben','Beschreiben','WFP.Bild.zustand().zustand==="aus"');await warte(2000);assert.equal(await offenF(),1,'Beschreiben: nach dem Anhalten kommt nichts mehr dazu');
  await page.tap('#bildLeiste [data-bild-an]');await page.tap('.dlg [data-bild-laden]');
  await page.waitForFunction(n=>__hg.filter(e=>e[0]==='ende'&&e[1]==='beschreiben').length>=n+2,vorN,{timeout:30000});assert.equal(await offenF(),0,'Beschreiben: danach fertig');
  // Prüfen
  await page.evaluate(async b64=>{const b=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));for(let i=0;i<6;i++)await __wfpdf.importDateien([new File([b,new TextEncoder().encode('\n%'+i)],'Stapelbrief '+i+'.pdf',{type:'application/pdf'})],null,{still:true});},bytes);
  await page.waitForSelector('[data-pruef-alle-los]');const pruefen=async()=>{await page.tap('[data-pruef-alle-los]');await page.tap('.dlg [data-j]');};
  await pruefen();await angehalten('pruefen','Prüfen','!__wfpdf.eingang.ALLE.an&&__wfpdf.S.docs.some(d=>/Stapelbrief/.test(d.name)&&!d.pruefung)');
  await page.waitForSelector('[data-pruef-alle-los]');await pruefen();
  await page.waitForFunction(()=>!__wfpdf.eingang.ALLE.an&&__wfpdf.S.docs.filter(d=>/Stapelbrief/.test(d.name)).every(d=>d.pruefung),null,{timeout:120000});
  // Stapel: hält nach der Seite an, „Fortsetzen“ liest den Rest
  await page.evaluate(async b64=>{window.__seiten=0;window.__wppStapelOcr=async()=>{window.__seiten++;await new Promise(r=>setTimeout(r,500));return [];};
    const {PDFDocument}=PDFLib,p=await PDFDocument.create();for(let i=0;i<5;i++){const q=p.addPage([400,500]);for(let k=0;k<9;k++)q.drawRectangle({x:40,y:440-k*40,width:200+10*i+k*9,height:9});}void WPPStapel.einreihen([{name:'Stapel.pdf',bytes:await p.save()}]);},bytes);
  await page.waitForFunction(()=>window.__seiten>=1,null,{timeout:30000});await angehalten('stapel','Stapel prüfen','!WPPStapel.laeuft()&&window.__seiten<5');
  await page.evaluate(()=>{void WPPStapel.fortsetzen();});await page.waitForFunction(()=>window.__seiten===5&&!WPPStapel.laeuft(),null,{timeout:60000});
  // Sichern: während der Schlüssel gerechnet wird; danach neu
  await page.evaluate(()=>__wfpdf.dlg.sicherungDialog());await page.waitForSelector('#siPw1');
  const sichern=async()=>{await page.fill('#siPw1','ein langes Probewort');await page.fill('#siPw2','ein langes Probewort');await page.click('#siErstellen');};
  await sichern();await angehalten('sichern','Sichern','/abgebrochen|angehalten/i.test(document.querySelector("#modals").textContent)');
  await page.waitForFunction(()=>!document.querySelector('#siErstellen').disabled);await sichern();await page.waitForFunction(()=>/gesichert|Gesichert/.test(document.querySelector('#modals').textContent),null,{timeout:60000});
  assert.deepEqual(errors,[]);
});

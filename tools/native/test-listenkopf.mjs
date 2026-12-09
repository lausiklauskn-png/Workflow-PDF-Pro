// Pro-App-Verbund (Vorschau, Klaus 2026-11-09): byte-gleiche Karte aus BookLedgerPro im App-Paket, Einstieg in den
// Einstellungen mit ⓘ, Tipp öffnet die Karte im Vollbild-Rahmen (kein neues Fenster), Schließen und Android-Zurück
// (WFPNativeNavigation.back) schließen ihn. Gegenprobe im Lauf: als PWA (ohne App-Brücke) gibt es den Eintrag nicht.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';
import {root,digest,nativeFiles} from './prepare-web.mjs';

test('Kompakter Listenkopf (Klaus 09.12.2026): schlanke Such-Zeile, Bedeutung in der Bildzeile, niedrige Pillen',async t=>{
  const base=join(root,'www'),kopf={rahmen:true};
  const server=createServer(async(req,res)=>{try{
    const path=resolve(base,'.'+new URL(req.url,'http://localhost').pathname);if(path!==base&&!path.startsWith(base+'/'))throw Error();
    const file=path===base?join(path,'index.html'):path;
    res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.wasm':'application/wasm'})[extname(file)]||'application/octet-stream');
    // Wie die App seit 1.0.21: die Hauptseite trägt COOP/COEP (Whisper auf mehreren Kernen). Isolation.java gibt dieselben Kopfzeilen
    // jeder eigenen HTML-Seite, auch im Rahmen (Klaus' Gerätetest 1.0.23: sonst ERR_BLOCKED_BY_RESPONSE). kopf.rahmen=false = alter Stand.
    if(extname(file)==='.html'&&(file===join(base,'index.html')||kopf.rahmen)){res.setHeader('Cross-Origin-Opener-Policy','same-origin');res.setHeader('Cross-Origin-Embedder-Policy','credentialless');}
    res.end(await readFile(file));
  }catch{res.statusCode=404;res.end();}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const browser=await chromium.launch(process.env.WFP_CHROMIUM?{executablePath:process.env.WFP_CHROMIUM}:{});
  t.after(()=>{browser.close();server.close();});
  const fx={records:new Map(),batch:null,tickets:new Map()};const key=(s,i)=>JSON.stringify([s,i]);
  async function call(method,a={}){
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
    if(method==='tresorZustand')return {gewaehlt:true,offen:true};
    if(method==='tresorFach')return {fach:a.fach,eintraege:a.fach==='bookledgerpro'?[{id:'b1',name:'Rechnung Muster 2026.pdf',auszug:'Rechnung Muster',schreiber:'bookledgerpro'}]:[]};
    if(method==='check')return {status:'current',version:'1.0.14',installiert:'1.0.14'};
    return {};
  }
  const names=['tresorFach','state','migration','choose','unlock','lock','prepareMigration','completeMigration','cancelMigration','beginBatch','abortBatch','commitBatch','begin','append','finish','abort','info','read','list','remove','recoveryInfo','createRecovery','ordnerOeffnen','tresorZustand','tresorEinziehen','tresorVerzeichnis','tresorSperren','tresorVerbinden'];
  async function seite(app,lang='de',groesse={width:1000,height:800}){
    const page=await browser.newPage({viewport:groesse});const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.exposeFunction('__vaultCall',call);
    await page.addInitScript(([app,names,lang])=>{
      if(lang!=='de')localStorage.setItem('wfpdf_sprache_v1',JSON.stringify({lang}));
      if(!app)return;
      const wrap=list=>Object.fromEntries(list.map(m=>[m,async a=>{try{return await __vaultCall(m,a);}catch(e){throw{code:'UNKNOWN'};}}]));
      const files={};for(const m of ['begin','append','finish','abort','save','share','print','openLink'])files[m]=async()=>({});
      files.appInfo=async()=>({version:'1.0.14'});
      window.Capacitor={isNativePlatform:()=>true,Plugins:{WorkflowFiles:files,WorkflowVault:wrap(names),WorkflowUpdates:wrap(['check','openDownload'])}};
    },[app,names,lang]);
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    await page.waitForFunction(app=>window.__wfpdf&&(!app||window.WFPNativeVault&&!WFPNativeVault.gate.blocked),app);
    await page.waitForSelector('#wppUeberall');await page.waitForTimeout(300);
    return {page,errors};
  }
  const lage=page=>page.evaluate(()=>{const r=id=>{const e=document.getElementById(id);const b=e.getBoundingClientRect();return {top:b.top,bottom:b.bottom,h:b.height};};
    return {form:r('bibForm'),ue:r('wppUeberall'),bild:r('bildFilterZeile'),bed:r('bedeutungLeiste'),gitter:r('dokGitter'),
      folgt:document.getElementById('bibForm').nextElementSibling?.id, bedIn:document.getElementById('bedeutungLeiste').parentElement.id,
      // sichtbar = Füllfläche (clientHeight, ohne den durchsichtigen Rand); Tippfläche = der ganze Knopf, an den Rändern geprüft
      pillen:[...document.querySelectorAll('#ordnerLeiste .ordner-chip')].map(b=>{const x=b.getBoundingClientRect();const mx=x.left+x.width/2;
        return {h:b.clientHeight,tipp:x.height,oben:document.elementFromPoint(mx,x.top+1)?.closest('.ordner-chip')===b,unten:document.elementFromPoint(mx,x.bottom-1)?.closest('.ordner-chip')===b};}),
      quer:document.documentElement.scrollWidth-innerWidth,
      ueber:[...document.querySelectorAll('#bibForm ~ *:not(#dokGitter) *, #ordnerLeiste *')].filter(e=>e.offsetParent&&e.getBoundingClientRect().right>innerWidth+1).map(e=>e.className||e.tagName)};});
  await t.test('Tablet 2000×1125: eine Zeile mit drei Haken und ⓘ unter dem Suchfeld, kein „Suchen“, Dokumente rücken hoch',async()=>{
    const {page,errors}=await seite(true,'de',{width:2000,height:1125});
    const l=await lage(page);
    assert.equal(l.folgt,'wppUeberall','die Zeile steht direkt unter dem Suchfeld');
    assert.deepEqual(await page.locator('#wppUeberall [data-pro-ue-quellen] label').allInnerTexts(),['Workflow PDF Pro','Tresorordner (alle Pro-Apps)','Netz (andere Arbeitsplätze)']);
    const ii=page.locator('#wppUeberall [data-pro-ue-quellen] > .pro-info');assert.equal(await ii.count(),1,'ⓘ in derselben Zeile');
    const ib=await ii.boundingBox(),hb=await page.locator('#wppUeberall [data-pro-ue-quellen] label').first().boundingBox();
    assert.ok(Math.abs((ib.y+ib.height/2)-(hb.y+hb.height/2))<6&&ib.x>hb.x,'ⓘ rechts in derselben Zeile');
    assert.equal(await page.locator('#wppUeberall [data-pro-knopf="ueberall-suchen"]').isVisible(),false,'kein großer „Suchen“-Knopf');
    assert.equal(await page.locator('#wppUeberall h3').isVisible(),false,'keine Überschrift');
    assert.ok(l.ue.h<=36,'Such-Zeile zu hoch: '+l.ue.h);
    assert.equal(l.bedIn,'bildZeilen','„Suche nach Bedeutung“ in der Zeile der Bildbeschreibung');
    assert.ok(Math.abs(l.bed.top-l.bild.top)<4,'Bedeutung nicht in derselben Zeile: '+l.bed.top+' / '+l.bild.top);
    for(const p of l.pillen){assert.ok(p.h<=34,'Pille zu dick: '+p.h);assert.ok(p.tipp>=44&&p.oben&&p.unten,'Tippfläche unter 44 px: '+JSON.stringify(p));}
    assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.ordner-chip.on')).borderTopColor),'rgba(0, 0, 0, 0)','gewählte Pille ohne dicken Farbrand');
    assert.ok(l.gitter.top<=320,'Dokumente stehen zu tief: '+l.gitter.top+' (vorher 457)');
    assert.equal(l.quer,0);assert.deepEqual(l.ueber,[]);
    if(process.env.WFP_BILD)await page.screenshot({path:process.env.WFP_BILD,clip:{x:380,y:60,width:1240,height:300}});
    // Suchen mit Enter über die angehakten Orte: der Tresor-Haken bringt die Zeile aus BookLedgerPro
    await page.locator('#wppUeberall [data-pro-ue-quelle="tresor"]').check();
    await page.fill('#bibSuche','Rechnung');await page.press('#bibSuche','Enter');
    await page.waitForFunction(()=>/Rechnung Muster 2026\.pdf/.test(document.querySelector('#wppUeberall [data-pro-ue-liste]')?.textContent||''));
    // nur „Workflow PDF Pro“: keine zusätzliche Liste (der Kern filtert die Karten)
    await page.locator('#wppUeberall [data-pro-ue-quelle="tresor"]').uncheck();await page.press('#bibSuche','Enter');
    await page.waitForFunction(()=>!document.querySelector('#wppUeberall [data-pro-ue-liste]')?.textContent);
    assert.deepEqual(errors,[]);await page.close();
  });
  await t.test('Handy 390 px: bricht um, nichts über den Rand, keine leeren Zeilen',async()=>{
    const {page,errors}=await seite(true,'de',{width:390,height:844});
    const l=await lage(page);
    assert.equal(l.quer,0,'Seite breiter als das Fenster');assert.deepEqual(l.ueber,[]);
    const leer=await page.evaluate(()=>[...document.querySelectorAll('#wppUeberall *, #bildZeilen > *')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height>4&&!e.textContent.trim()&&!e.querySelector('svg,input,img')&&e.tagName!=='INPUT'&&!/pro-info|ordner-chip/.test(e.className)).map(e=>e.className||e.tagName));
    assert.deepEqual(leer,[],'leere Zeilen: '+JSON.stringify(leer));
    for(const p of l.pillen)assert.ok(p.tipp>=44&&p.oben&&p.unten,'Tippfläche unter 44 px');
    assert.deepEqual(errors,[]);await page.close();
  });
});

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

test('Kompakter Listenkopf (Klaus 09.12.2026, neue Bibliothek 21.12.2026): Treffer unter der Suche, Quellen in den Einstellungen, niedrige Pillen',async t=>{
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
    await page.waitForSelector('#wppUeberall',{state:'attached'});await page.waitForSelector('#wppLeiste .wpp-k');await page.waitForTimeout(300);
    return {page,errors};
  }
  const lage=page=>page.evaluate(()=>{const r=id=>{const e=document.getElementById(id);const b=e.getBoundingClientRect();return {top:b.top,bottom:b.bottom,h:b.height};};
    return {form:r('bibForm'),ue:r('wppUeberall'),gitter:r('dokGitter'),
      folgt:document.getElementById('bibForm').nextElementSibling?.id, bedIn:document.getElementById('bedeutungLeiste').parentElement.id,
      // sichtbar = Füllfläche (clientHeight, ohne den durchsichtigen Rand); Tippfläche = der ganze Knopf, an den Rändern geprüft
      pillen:[...document.querySelectorAll('#wppOrdnerZeile .wpp-ordner-wahl')].map(b=>{const x=b.getBoundingClientRect();const mx=x.left+x.width/2;
        return {h:b.clientHeight,tipp:x.height,oben:document.elementFromPoint(mx,x.top+1)?.closest('.wpp-ordner-wahl')===b,unten:document.elementFromPoint(mx,x.bottom-1)?.closest('.wpp-ordner-wahl')===b};}),
      quer:document.documentElement.scrollWidth-innerWidth,
      ueber:[...document.querySelectorAll('#bibForm ~ *:not(#dokGitter) *, #ordnerLeiste *')].filter(e=>e.offsetParent&&e.getBoundingClientRect().right>innerWidth+1).map(e=>e.className||e.tagName)};});
  // Neue Bibliothek (Klaus' Entwurf 21.12.2026, native-bibliothek.js): die Haken-Reihe steht in den Einstellungen („Suchen auch in“),
  // die eigene Bibliothek wird immer durchsucht; unter der Suche steht nur, was „Überall suchen“ findet. Die Zeile „Suche nach Bedeutung“
  // steht wieder unter der Suche (sie zeigt sich nur beim Laden/Einordnen/Fehler). Pillen: schlank, Tippfläche 44 – unverändert.
  await t.test('Tablet 2000×1125: keine Haken-Reihe, Tresor-Treffer als kleine Gruppe unter den Karten, kein „Suchen“, Dokumente rücken hoch',async()=>{
    const {page,errors}=await seite(true,'de',{width:2000,height:1125});
    let l=await lage(page);
    assert.equal(await page.evaluate(()=>document.getElementById('dokGitter').nextElementSibling?.id),'wppUeberall','„Überall suchen“ steht unter den Karten (Ergebnisse nur einmal, 21.12.2026)');
    assert.equal(await page.locator('#wppUeberall [data-pro-ue-quellen]').isVisible(),false,'keine Haken-Reihe in der Daueransicht');
    assert.equal(await page.locator('#wppUeberall').isVisible(),false,'ohne Treffer nimmt „Überall suchen“ keinen Platz');
    assert.equal(l.bedIn,'sc-bib','„Suche nach Bedeutung“ unter der Suche, nicht in der Bildzeile');
    // Familienakte-Maße (Klaus 21.12.2026, WCAG 2.2 statt 44 px): Pille 28 hoch, ganz antippbar, keine unsichtbare Fangzone
    assert.ok(l.pillen.length>=1,'Auswahl-Chip der Ordner da');
    for(const p of l.pillen){assert.ok(p.h>=26&&p.h<=30,'Pille nicht 28 px: '+p.h);assert.ok(Math.abs(p.tipp-p.h)<=1&&p.oben&&p.unten,'Fangzone oder nicht antippbar: '+JSON.stringify(p));}
    assert.match(await page.evaluate(()=>getComputedStyle(document.getElementById('wppOrdnerWahl')).boxShadow),/0px 0px 0px 1\.5px inset$/,'gewählte Pille mit feinem Rand');
    assert.ok(l.gitter.top<=280,'Dokumente stehen zu tief: '+l.gitter.top+' (vorher 457, dann 303)');
    assert.equal(l.quer,0);assert.deepEqual(l.ueber,[]);
    // Suchen mit Enter über die Quellen der Einstellungen: der Tresor (ab Werk an) bringt die Zeile aus BookLedgerPro
    await page.fill('#bibSuche','Rechnung');await page.press('#bibSuche','Enter');
    await page.waitForFunction(()=>/Rechnung Muster 2026\.pdf/.test(document.querySelector('#wppUeberall [data-pro-ue-liste]')?.textContent||''));
    l=await lage(page);
    assert.ok(l.ue.top>=l.gitter.top,'Tresor-Treffer unter den Karten: '+l.ue.top+' / '+l.gitter.top);
    assert.equal(await page.locator('#wppUeberall [data-pro-ue-gruppe="app"]').count(),0,'die eigene Bibliothek nicht doppelt');
    assert.equal(await page.evaluate(()=>document.querySelector('#wppUeberall [data-pro-ue-quelle="app"]').checked),false,'„Überall suchen“ fragt die eigene Bibliothek nicht (sie sind die Karten)');
    assert.equal(await page.locator('#wppUeberall [data-pro-knopf="ueberall-suchen"]').isVisible(),false,'kein großer „Suchen“-Knopf');
    assert.equal(await page.locator('#wppUeberall h3').isVisible(),false,'keine Überschrift');
    if(process.env.WFP_BILD)await page.screenshot({path:process.env.WFP_BILD,clip:{x:380,y:60,width:1240,height:300}});
    // nur die eigene Bibliothek: keine zusätzliche Liste (der Kern filtert die Karten)
    await page.evaluate(()=>{const q=document.querySelector('#wppUeberall [data-pro-ue-quelle="tresor"]');q.checked=false;q.dispatchEvent(new Event('change'));});
    await page.press('#bibSuche','Enter');
    await page.waitForFunction(()=>!document.querySelector('#wppUeberall [data-pro-ue-liste]')?.textContent);
    assert.deepEqual(errors,[]);await page.close();
  });
  await t.test('Handy 390 px: nichts über den Rand, keine leeren Zeilen',async()=>{
    const {page,errors}=await seite(true,'de',{width:390,height:844});
    const l=await lage(page);
    assert.equal(l.quer,0,'Seite breiter als das Fenster');assert.deepEqual(l.ueber,[]);
    const leer=await page.evaluate(()=>[...document.querySelectorAll('#wppUeberall *, #bildZeilen > *, #wppOrdnerZeile > *')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height>4&&!e.textContent.trim()&&!e.querySelector('svg,input,img')&&e.tagName!=='INPUT'&&!/pro-info|ordner-chip|wfsch/.test(e.className)).map(e=>e.className||e.tagName));
    assert.deepEqual(leer,[],'leere Zeilen: '+JSON.stringify(leer));
    for(const p of l.pillen)assert.ok(p.h>=26&&p.h<=30&&p.oben&&p.unten,'Pille 28 px, ganz antippbar: '+JSON.stringify(p));
    assert.deepEqual(errors,[]);await page.close();
  });
});
